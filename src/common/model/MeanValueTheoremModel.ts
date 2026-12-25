import { BooleanProperty, DerivedProperty, NumberProperty, Property, type TReadOnlyProperty } from "scenerystack/axon";
import { dotRandom, roundSymmetric, toFixedNumber } from "scenerystack/dot";
import type { TModel } from "scenerystack/joist";
import { TimeSpeed } from "scenerystack/scenery-phet";
import {
  BOUND_STEP as boundStep,
  DEFAULT_KNOTS as defaultKnots,
  FLAT_TOLERANCE,
  MATCH_HALF_STEP as halfStep,
  KNOT_SPACING as knotSpacing,
  MATCH_SAMPLES,
  MINIMUM_GAP as minimumGap,
  MATCH_TOLERANCE as tolerance,
  tripDuration,
  tripLength,
} from "../../MeanValueTheoremConstants.js";
import type { MeanValueTheoremPreferencesModel } from "../../preferences/MeanValueTheoremPreferencesModel.js";
import { TimeModel } from "../TimeModel.js";

export {
  knotTimes,
  tripDuration,
  tripLength,
} from "../../MeanValueTheoremConstants.js";

/** The car routes of the Drive screen, as position against time. */
export const routes = ["accelerating", "changing", "constant", "custom"] as const;
/** The functions of the When It Applies screen: two that satisfy the theorem's hypotheses, and failures. */
export const functions = ["cubic", "sine", "root", "corner", "cusp", "jump", "pole"] as const;
export type GraphId = (typeof routes)[number] | (typeof functions)[number];
/** Which hypothesis of the theorem fails on [a, b], or none. */
export type Hypothesis = "applies" | "continuity" | "differentiability";

/** A point where f is not differentiable: a jump or pole breaks continuity too; a corner or cusp does not. */
type Break = { readonly x: number; readonly kind: "jump" | "pole" | "corner" | "cusp" };

/**
 * One graph: f and f′ (null where undefined), the window it is drawn in, the interval [a, b]
 * it starts on, and its breaks.
 */
export type Graph = {
  readonly id: GraphId;
  readonly label: string;
  readonly f: (x: number) => number | null;
  readonly df: (x: number) => number | null;
  readonly domain: readonly [number, number];
  readonly bounds: readonly [number, number];
  readonly breaks: readonly Break[];
  /** Values off the 0.05 grid where a checkpoint may also rest, such as π. */
  readonly snaps?: readonly number[];
};

/**
 * Tangents for a cubic Hermite curve through the knots (Fritsch–Butland): a harmonic mean of
 * neighbouring slopes, or zero at a turning knot, so the route never overshoots a knot and
 * its velocity stays continuous. The car may turn back, which makes Rolle's case possible.
 */
function tangents(knots: readonly number[]): number[] {
  const slopes = knots.slice(1).map((y, i) => (y - (knots[i] ?? 0)) / knotSpacing);
  return knots.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before === undefined || after === undefined) {
      return before ?? after ?? 0;
    }
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

// Tangents depend only on the knots; keep the last set so sampling a route stays cheap.
let cachedKnots: readonly number[] | null = null;
let cachedTangents: number[] = [];

function hermite(knots: readonly number[], time: number, derivative: boolean): number {
  if (knots !== cachedKnots) {
    cachedKnots = knots;
    cachedTangents = tangents(knots);
  }
  const m = cachedTangents;
  const clamped = Math.max(0, Math.min(tripDuration, time));
  const i = Math.max(0, Math.min(knots.length - 2, Math.floor(clamped / knotSpacing)));
  const t = clamped / knotSpacing - i;
  const a = knots[i] ?? 0;
  const b = knots[i + 1] ?? 0;
  const ma = (m[i] ?? 0) * knotSpacing;
  const mb = (m[i + 1] ?? 0) * knotSpacing;
  if (derivative) {
    return ((6 * t * t - 6 * t) * (a - b) + (3 * t * t - 4 * t + 1) * ma + (3 * t * t - 2 * t) * mb) / knotSpacing;
  }
  return (
    (2 * t ** 3 - 3 * t * t + 1) * a +
    (t ** 3 - 2 * t * t + t) * ma +
    (-2 * t ** 3 + 3 * t * t) * b +
    (t ** 3 - t * t) * mb
  );
}

const trip = { domain: [0, tripDuration], bounds: [0, tripDuration], breaks: [] } as const;

/** The library; the custom route is rebuilt from the knots by `graphFor`. */
const library: Readonly<Record<Exclude<GraphId, "custom">, Graph>> = {
  accelerating: {
    id: "accelerating",
    label: "s(t) = t<sup>2</sup>",
    f: (t) => t * t,
    df: (t) => 2 * t,
    ...trip,
  },
  changing: {
    id: "changing",
    label: "s(t) = 10t + (50/π) sin(πt/5)",
    f: (t) => 10 * t + (50 / Math.PI) * Math.sin((Math.PI * t) / 5),
    df: (t) => 10 + 10 * Math.cos((Math.PI * t) / 5),
    ...trip,
  },
  constant: { id: "constant", label: "s(t) = 10t", f: (t) => 10 * t, df: () => 10, ...trip },
  cubic: {
    id: "cubic",
    label: "f(x) = x<sup>3</sup> − 3x",
    f: (x) => x ** 3 - 3 * x,
    df: (x) => 3 * x * x - 3,
    domain: [-2.3, 2.3],
    bounds: [-2, 2],
    breaks: [],
  },
  sine: {
    id: "sine",
    label: "f(x) = sin x",
    f: Math.sin,
    df: Math.cos,
    domain: [-0.4, 6.7],
    bounds: [0, Math.PI],
    breaks: [],
    snaps: [Math.PI, 2 * Math.PI],
  },
  root: {
    id: "root",
    label: "f(x) = √x",
    f: (x) => (x < 0 ? null : Math.sqrt(x)),
    // The slope is infinite at 0; the theorem only needs differentiability inside (a, b).
    df: (x) => (x <= 0 ? null : 0.5 / Math.sqrt(x)),
    domain: [0, 4.5],
    bounds: [0, 4],
    breaks: [],
  },
  corner: {
    id: "corner",
    label: "f(x) = |x|",
    f: Math.abs,
    df: (x) => (x === 0 ? null : Math.sign(x)),
    domain: [-1.6, 2.6],
    bounds: [-1, 2],
    breaks: [{ x: 0, kind: "corner" }],
  },
  cusp: {
    id: "cusp",
    label: "f(x) = x<sup>2/3</sup>",
    f: (x) => Math.cbrt(x) ** 2,
    df: (x) => (x === 0 ? null : 2 / (3 * Math.cbrt(x))),
    domain: [-1.5, 8.5],
    bounds: [-1, 8],
    breaks: [{ x: 0, kind: "cusp" }],
  },
  jump: {
    id: "jump",
    label: "f(x) = x (x &lt; 1),  x + 1 (x ≥ 1)",
    f: (x) => (x < 1 ? x : x + 1),
    df: (x) => (x === 1 ? null : 1),
    domain: [-0.3, 2.3],
    bounds: [0, 2],
    breaks: [{ x: 1, kind: "jump" }],
  },
  pole: {
    id: "pole",
    label: "f(x) = 1/x",
    f: (x) => (x === 0 ? null : 1 / x),
    df: (x) => (x === 0 ? null : -1 / (x * x)),
    domain: [-1.6, 1.6],
    bounds: [-1, 1],
    breaks: [{ x: 0, kind: "pole" }],
  },
};

export function graphFor(id: GraphId, knots: readonly number[] = defaultKnots): Graph {
  if (id !== "custom") {
    return library[id];
  }
  return {
    id,
    label: "",
    f: (t) => hermite(knots, t, false),
    df: (t) => hermite(knots, t, true),
    ...trip,
  };
}

/** The slope of the secant over [a, b], or null when f is undefined at an end.
 *
 * @internal Exported for unit tests; not part of the application API.
 */
export function secantSlope(graph: Graph, a: number, b: number): number | null {
  const fa = graph.f(a);
  const fb = graph.f(b);
  return fa === null || fb === null ? null : (fb - fa) / (b - a);
}

/** Which hypothesis fails on [a, b]: continuity on the closed interval, then differentiability inside it.
 *
 * @internal Exported for unit tests; not part of the application API.
 */
export function hypothesisOn(graph: Graph, a: number, b: number): Hypothesis {
  // The jump example takes its right-hand value at the break, so continuity
  // on the interval is lost only when the interval also approaches it from the left.
  if (
    graph.breaks.some(({ x, kind }) => (kind === "jump" && a < x && x <= b) || (kind === "pole" && a <= x && x <= b))
  ) {
    return "continuity";
  }
  return graph.breaks.some(({ x }) => a < x && x < b) ? "differentiability" : "applies";
}

function bisectMatch(gap: (x: number) => number | null, low: number, high: number, initialGap: number): number {
  let left = low;
  let right = high;
  for (let k = 0; k < 50; k++) {
    const middle = left + (right - left) / 2;
    const gMiddle = gap(middle) ?? 0;
    if (initialGap * gMiddle <= 0) {
      right = middle;
    } else {
      left = middle;
    }
  }
  return left + (right - left) / 2;
}

/** A stretch of (a, b) where every point is a c. */
type MatchRun = { readonly from: number; readonly to: number };
/** One value of c, or a whole stretch of them. */
type Match = number | MatchRun;
/** f′ minus the secant slope, or null where f′ is undefined. */
type Gap = (x: number) => number | null;

const isFlat = (g: number | null | undefined) => typeof g === "number" && Math.abs(g) < FLAT_TOLERANCE;

/** Where a flat run ends, between a flat point and the first sample beyond it. */
function runEdge(gap: Gap, inside: number, outside: number): number {
  let flat = inside;
  let curved = outside;
  for (let k = 0; k < 50; k++) {
    const middle = (flat + curved) / 2;
    if (isFlat(gap(middle))) {
      flat = middle;
    } else {
      curved = middle;
    }
  }
  return flat;
}

/** The root in the cell [low, high): at its start, or where the gap changes sign inside it. */
function rootInCell(gap: Gap, low: number, high: number): number | null {
  const gLow = gap(low);
  const gHigh = gap(high);
  if (gLow === 0) {
    return low;
  }
  return gLow !== null && gHigh !== null && gLow * gHigh < 0 ? bisectMatch(gap, low, high, gLow) : null;
}

/** The matches in (from, to), which has no break inside it, on a grid of `count` cells. */
function matchesBetweenBreaks(gap: Gap, from: number, to: number, count: number): Match[] {
  // An end where f′ is undefined is nudged inward by one rounding unit.
  const toward = (x: number, interior: number) =>
    gap(x) === null ? x + Math.sign(interior - x) * Number.EPSILON * Math.max(1, Math.abs(x)) : x;
  const start = toward(from, to);
  const end = toward(to, from);
  const sample = (i: number) => (i >= count ? end : start + ((end - start) * i) / count);
  const flat = Array.from({ length: count + 1 }, (_, i) => isFlat(gap(sample(i))));
  const flatCell = (i: number) => flat[i] === true && flat[i + 1] === true;
  const found: Match[] = [];
  for (let i = 0; i < count; i++) {
    if (flatCell(i)) {
      let last = i + 1;
      while (flatCell(last)) {
        last++;
      }
      found.push({
        from: i === 0 ? from : runEdge(gap, sample(i), sample(i - 1)),
        to: last === count ? to : runEdge(gap, sample(last), sample(last + 1)),
      });
      // Skip the cell after the run, which only leaves it: rounding there is not another root.
      i = last;
    } else if (!flatCell(i + 1)) {
      // (A cell that leads into a run is skipped too.)
      const root = rootInCell(gap, sample(i), sample(i + 1));
      if (root !== null && from < root && root < to) {
        found.push(root);
      }
    }
  }
  return found;
}

/**
 * The points c in (a, b) where f′(c) equals the secant slope, by sign changes on a fine grid,
 * skipping grid cells where f′ is undefined. A stretch where f′ stays at the slope is returned as
 * one run; "all" when that stretch is the whole interval.
 *
 * @internal Exported for unit tests; not part of the application API.
 */
export function matches(graph: Graph, a: number, b: number): "all" | readonly Match[] {
  const slope = secantSlope(graph, a, b);
  if (slope === null || a >= b) {
    return [];
  }
  const gap: Gap = (x) => {
    const value = graph.df(x);
    return value === null || !Number.isFinite(value) ? null : value - slope;
  };
  const split = [a, ...graph.breaks.map(({ x }) => x).filter((x) => a < x && x < b), b].sort((x, y) => x - y);
  const found = split.slice(1).flatMap((to, i) => {
    const from = split[i] ?? a;
    return matchesBetweenBreaks(gap, from, to, Math.max(2, Math.ceil((MATCH_SAMPLES * (to - from)) / (b - a))));
  });
  const everywhere = found.some((match) => typeof match !== "number" && match.from === a && match.to === b);
  return everywhere ? "all" : found;
}

/** The end of a checkpoint's allowed range nearest `limit` that is on the grid and not beyond it. */
function gridLimit(limit: number, side: 0 | 1): number {
  const steps = limit / boundStep;
  return (side === 0 ? Math.floor(steps + 1e-9) : Math.ceil(steps - 1e-9)) * boundStep;
}

export class MeanValueTheoremModel implements TModel {
  public readonly timer = new TimeModel({
    timeSpeedMultipliers: new Map([
      [TimeSpeed.FAST, 2],
      [TimeSpeed.NORMAL, 1],
      [TimeSpeed.SLOW, 0.25],
    ]),
  });
  public readonly graph: Property<GraphId>;
  /** The checkpoints a < b. */
  public readonly interval: Property<readonly [number, number]>;
  /** Where the tangent is drawn: the time on Drive, x on When It Applies. */
  public readonly point: NumberProperty;
  public readonly prediction = new Property<number | null>(null);
  public readonly reveal = new BooleanProperty(false);
  /** The student's answer to "which hypothesis fails?". */
  public readonly hypothesis = new Property<Hypothesis | null>(null);
  public readonly knots = new Property<readonly number[]>(defaultKnots);
  public readonly challenge = new BooleanProperty(false);
  /**
   * True once the student has committed on this function: a marked time on Drive, an answer
   * on When It Applies. The derivative graph and Reveal open then, and stay open while they
   * move a and b; a new function or challenge closes them again.
   */
  public readonly explored = new BooleanProperty(false);
  /**
   * True when the derivative graph and Reveal are open: once the student has explored, or
   * always when the predict-first preference is off.
   */
  public readonly evidenceShownProperty: TReadOnlyProperty<boolean>;
  private readonly ownsEvidenceShown: boolean;

  public readonly mode: "drive" | "when-it-applies";

  public constructor(mode: "drive" | "when-it-applies", preferences?: MeanValueTheoremPreferencesModel) {
    this.mode = mode;
    this.ownsEvidenceShown = preferences !== undefined;
    this.evidenceShownProperty = preferences
      ? new DerivedProperty(
          [this.explored, preferences.predictFirstProperty],
          (explored, predictFirst) => explored || !predictFirst,
        )
      : this.explored;
    // Closing the gate hides the c values too, since Reveal is behind it.
    this.evidenceShownProperty.lazyLink((shown) => {
      if (!shown) {
        this.reveal.value = false;
      }
    });
    const first = mode === "drive" ? "accelerating" : "cubic";
    this.graph = new Property<GraphId>(first);
    this.interval = new Property<readonly [number, number]>(graphFor(first).bounds);
    this.point = mode === "drive" ? this.timer.timeProperty : new NumberProperty(0.5);
    this.graph.lazyLink(() => {
      this.interval.value = this.current.bounds;
      this.prediction.reset();
      this.reveal.reset();
      this.hypothesis.reset();
      this.explored.reset();
      this.challenge.reset();
      this.timer.isPlayingProperty.value = false;
      const [a, b] = this.interval.value;
      // Off-centre, so the point does not start on a break in the middle of [a, b].
      this.point.value = this.mode === "drive" ? 0 : roundSymmetric((a + 0.3 * (b - a)) * 20) / 20;
    });
    // Play at the end of the trip starts it over.
    this.timer.isPlayingProperty.lazyLink((playing) => {
      if (playing && this.mode === "drive" && this.timer.timeProperty.value >= tripDuration) {
        this.timer.timeProperty.value = 0;
      }
    });
    for (const answer of [this.prediction, this.hypothesis] as const) {
      answer.link((value) => {
        if (value !== null) {
          this.explored.value = true;
        }
      });
    }
    // A new interval asks a new question.
    this.interval.lazyLink(() => {
      this.prediction.reset();
      this.hypothesis.reset();
    });
    this.reset();
  }

  public get current(): Graph {
    return graphFor(this.graph.value, this.knots.value);
  }

  public get average(): number | null {
    const [a, b] = this.interval.value;
    return secantSlope(this.current, a, b);
  }

  /** The hypothesis that actually fails on the current interval. */
  public get failing(): Hypothesis {
    const [a, b] = this.interval.value;
    return hypothesisOn(this.current, a, b);
  }

  public get solutions(): "all" | readonly Match[] {
    const [a, b] = this.interval.value;
    return matches(this.current, a, b);
  }

  /**
   * "close" when f′ is within the tolerance of the secant slope at the mark; "near" when it
   * is not, but an exact match lies within half a time step (a steep custom route can jump past
   * the average between steps); otherwise "retry".
   */
  public predictionResult(): "close" | "near" | "retry" | null {
    const t = this.prediction.value;
    if (t === null) {
      return null;
    }
    const [a, b] = this.interval.value;
    const value = this.current.df(t);
    const average = this.average;
    if (t <= a || t >= b || value === null || average === null) {
      return "retry";
    }
    if (Math.abs(value - average) <= tolerance + 1e-10) {
      return "close";
    }
    const exact = this.solutions;
    return exact !== "all" &&
      exact.some((match) => {
        const { from, to } = typeof match === "number" ? { from: match, to: match } : match;
        return from - halfStep - 1e-9 <= t && t <= to + halfStep + 1e-9;
      })
      ? "near"
      : "retry";
  }

  /** Moves an interior point of the custom route, kept on the road. */
  public moveKnot(index: number, value: number): void {
    const knots = this.knots.value;
    if (index < 1 || index > knots.length - 2) {
      return;
    }
    const next = Math.max(0, Math.min(tripLength, roundSymmetric(value)));
    if (next !== knots[index]) {
      this.knots.value = knots.map((knot, i) => (i === index ? next : knot));
    }
  }

  /** Moves checkpoint a (side 0) or b (side 1), snapped and kept in the window and apart. */
  public moveBound(side: 0 | 1, x: number): void {
    const [low, high] = this.current.domain;
    const [a, b] = this.interval.value;
    const onGrid = roundSymmetric(x / boundStep) * boundStep;
    const clamped =
      side === 0
        ? Math.max(low, Math.min(gridLimit(b - minimumGap, side), onGrid))
        : Math.min(high, Math.max(gridLimit(a + minimumGap, side), onGrid));
    // Round before comparing: 7 × 0.05 is not exactly 0.35, and an unmoved checkpoint keeps the answer.
    let next = toFixedNumber(clamped, 2);
    for (const snap of this.current.snaps ?? []) {
      const allowed = side === 0 ? snap <= b - minimumGap : snap >= a + minimumGap;
      if (allowed && Math.abs(snap - x) < Math.abs(next - x)) {
        next = snap;
      }
    }
    if (next !== this.interval.value[side]) {
      this.interval.value = side === 0 ? [next, b] : [a, next];
    }
  }

  /** Moves a checkpoint by a key press: at least one grid step, stopping at a snap value on the way. */
  public stepBound(side: 0 | 1, change: number): void {
    const from = this.interval.value[side];
    const to = from + Math.sign(change) * Math.max(boundStep, Math.abs(change));
    const passed = (this.current.snaps ?? []).filter((snap) => (snap - from) * (snap - to) < 0);
    const nearest = passed.sort((p, q) => Math.abs(p - from) - Math.abs(q - from))[0];
    this.moveBound(side, nearest ?? to);
  }

  /** A random, visibly curved route: find a time when the velocity equals the average. */
  public newChallenge(): void {
    let knots: number[];
    // A straight stretch at the average speed would make every time in it a match.
    const hasRun = () => {
      const found = matches(graphFor("custom", knots), 0, tripDuration);
      return found === "all" || found.some((match) => typeof match !== "number");
    };
    do {
      const inner = [0, 0, 0].map(() => 5 * dotRandom.nextIntBetween(1, 19)).sort((a, b) => a - b);
      knots = [0, ...inner, tripLength];
    } while (Math.max(...knots.map((knot, i) => Math.abs(knot - 25 * i))) < 15 || hasRun());
    this.graph.value = "custom";
    this.knots.value = knots;
    this.interval.value = [0, tripDuration];
    this.prediction.reset();
    this.reveal.reset();
    this.explored.reset();
    this.timer.isPlayingProperty.value = false;
    this.timer.timeProperty.value = 0;
    // Last, because changing the graph clears it.
    this.challenge.value = true;
  }

  /** Moves the clock by dt (negative steps back), clamped to the trip. Stops at the end. */
  public stepOnce(dt: number): void {
    const time = Math.max(0, Math.min(tripDuration, this.timer.timeProperty.value + dt));
    this.timer.timeProperty.value = time;
    if (time === tripDuration) {
      this.timer.isPlayingProperty.value = false;
    }
  }

  public step(dt: number): void {
    if (this.mode === "drive" && this.timer.isPlayingProperty.value) {
      this.stepOnce(dt * this.timer.speedMultiplier);
    }
  }

  public reset(): void {
    this.timer.reset();
    this.graph.reset();
    this.interval.value = this.current.bounds;
    if (this.mode !== "drive") {
      this.point.value = 0.5;
    }
    this.prediction.reset();
    this.reveal.reset();
    this.hypothesis.reset();
    this.knots.reset();
    this.challenge.reset();
    this.explored.reset();
  }

  public dispose(): void {
    if (this.ownsEvidenceShown) {
      this.evidenceShownProperty.dispose();
    }
    this.timer.dispose();
    this.graph.dispose();
    this.interval.dispose();
    if (this.point !== this.timer.timeProperty) {
      this.point.dispose();
    }
    this.prediction.dispose();
    this.reveal.dispose();
    this.hypothesis.dispose();
    this.knots.dispose();
    this.challenge.dispose();
    this.explored.dispose();
  }
}

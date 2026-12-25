import { DerivedProperty, Multilink } from "scenerystack/axon";
import { Bounds2, Range, roundSymmetric, toFixedNumber } from "scenerystack/dot";
import { localeProperty } from "scenerystack/joist";
import { Shape } from "scenerystack/kite";
import { StringUtils } from "scenerystack/phetcommon";
import { Circle, DragListener, KeyboardDragListener, Line, Node, Rectangle } from "scenerystack/scenery";
import { TimeControlNode } from "scenerystack/scenery-phet";
import { Utterance } from "scenerystack/utterance-queue";
import { StringManager } from "../i18n/StringManager.js";
import Colors from "../MeanValueTheoremColors.js";
import { MAIN_PLOT_HEIGHT, ROAD_WIDTH, SPEED_PLOT_HEIGHT, TIME_STEP } from "../MeanValueTheoremConstants.js";
import { GatedNode } from "./GatedNode.js";
import {
  button,
  type Choice,
  column,
  comboBox,
  computed,
  format,
  LessonView,
  MOVE_RESPONSE_DELAY,
  niceTicks,
  Plot,
  richText,
  row,
  slider,
  text,
} from "./LessonView.js";
import {
  FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
  TIME_CONTROL_SPEED_RADIO_OPTIONS,
} from "./MeanValueTheoremButtonOptions.js";
import { createCarDrag } from "./model/carDrag.js";
import {
  functions,
  type Graph,
  type GraphId,
  graphFor,
  type Hypothesis,
  knotTimes,
  type MeanValueTheoremModel,
  routes,
  tripDuration,
  tripLength,
} from "./model/MeanValueTheoremModel.js";

// Each arrow-key press moves a custom route point by this many metres (Shift: a quarter).
const KNOT_KEY_STEP = 4;
// Each step button moves the clock this many seconds.
const STEP_SECONDS = 0.1;
// Each arrow-key press moves the car this many seconds along its trip (Shift: one time step).
const CAR_KEY_SECONDS = 0.25;
// Each arrow-key press moves a checkpoint by this fraction of the window (Shift: a quarter), and at least one grid step.
const BOUND_KEY_FRACTION = 0.025;
type Handle = ReturnType<LessonView["plot"]["handle"]>;
type Point = [number, number];

/**
 * Samples g (f or f′) across the window as polylines, broken at undefined values, at `breaks` and
 * at jumps larger than `jump` (poles). `vertices` are sampled exactly, for the tip of a corner or cusp.
 */
function pieces(
  g: (x: number) => number | null,
  graph: Graph,
  jump: number,
  breaks: Graph["breaks"],
  vertices: readonly number[] = [],
): Point[][] {
  const [low, high] = graph.domain;
  const count = 600;
  const result: Point[][] = [];
  let current: Point[] = [];
  const xs = Array.from({ length: count + 1 }, (_, i) => low + ((high - low) * i) / count);
  xs.push(...vertices);
  xs.sort((p, q) => p - q);
  for (const x of xs) {
    const previous = current[current.length - 1];
    const y = g(x);
    const crossed = previous && breaks.some((b) => previous[0] < b.x && b.x <= x);
    if (y === null || !Number.isFinite(y) || crossed || (previous && Math.abs(y - previous[1]) > jump)) {
      if (current.length > 1) {
        result.push(current);
      }
      current = y === null || !Number.isFinite(y) ? [] : [[x, y]];
      continue;
    }
    current.push([x, y]);
  }
  if (current.length > 1) {
    result.push(current);
  }
  return result;
}

/** A y-range that holds the curve, cutting off the far ends of a pole, and the given extra values. */
function yRange(values: readonly number[], extra: readonly number[], robust: boolean): [number, number] {
  const sorted = values.filter(Number.isFinite).sort((p, q) => p - q);
  const pick = (q: number) => sorted[Math.floor(q * (sorted.length - 1))] ?? 0;
  let low = robust ? pick(0.06) : (sorted[0] ?? 0);
  let high = robust ? pick(0.94) : (sorted[sorted.length - 1] ?? 0);
  for (const value of extra) {
    if (Number.isFinite(value)) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  const pad = Math.max((high - low) * 0.1, 0.5);
  return [low - pad, high + pad];
}

export class MeanValueTheoremView extends LessonView {
  public constructor(model: MeanValueTheoremModel) {
    const manager = StringManager.getInstance();
    const names = manager.getScreenNames();
    const strings = manager.getLessonStrings();
    const drive = model.mode === "drive";
    const driveA11y = manager.getDriveA11yStrings();
    const appliesA11y = manager.getWhenItAppliesA11yStrings();
    const summary = (drive ? driveA11y : appliesA11y).screenSummary;
    const point = model.point;
    const dependencies = [
      model.graph,
      model.interval,
      point,
      model.prediction,
      model.reveal,
      model.explored,
      model.evidenceShownProperty,
      model.hypothesis,
      model.knots,
      model.challenge,
    ] as const;
    const v = drive ? "t" : "x";
    const unit = (value: string, suffix: string) => (drive ? `${value} ${suffix}` : value);
    const intervalReadout = computed([...dependencies], () => {
      const [a, b] = model.interval.value;
      // Where the decimal mark is a comma, a comma between the endpoints would be ambiguous.
      const separator = format(0.5).includes(",") ? "; " : ", ";
      return `[a, b] = [${unit(format(a), "s")}${separator}${unit(format(b), "s")}]`;
    });
    const valueReadout = computed([...dependencies], () => {
      const y = model.current.f(point.value);
      const shown = y === null ? strings.undefinedStringProperty.value : unit(format(y), "m");
      return `${v} = ${unit(format(point.value), "s")}   ${drive ? "s" : "f"}(${v}) = ${shown}`;
    });
    const averageReadout = computed([...dependencies], () => {
      const average = model.average;
      const label = drive ? strings.averageStringProperty : strings.secantStringProperty;
      return `${label.value}  ${average === null ? strings.undefinedStringProperty.value : unit(format(average), "m/s")}`;
    });
    const slopeReadout = computed([...dependencies], () => {
      const slope = model.current.df(point.value);
      const label = drive ? strings.speedStringProperty : strings.tangentStringProperty;
      return `${label.value}  ${slope === null ? strings.undefinedStringProperty.value : unit(format(slope), "m/s")}`;
    });
    const feedback = computed([...dependencies], () => {
      const mark = model.prediction.value;
      if (drive && mark !== null) {
        return `t = ${format(mark)} s  ·  ${strings[`${model.predictionResult() ?? "retry"}StringProperty`].value}`;
      }
      if (drive && model.challenge.value) {
        return strings.challengePromptStringProperty.value;
      }
      const guess = model.hypothesis.value;
      if (!drive && guess) {
        const actual = model.failing;
        const breakPoint = model.current.breaks[0];
        const explanation = StringUtils.fillIn(strings[`${actual}ExplanationStringProperty`].value, {
          x: format(breakPoint?.x ?? 0),
          kind: breakPoint ? strings[`${breakPoint.kind}StringProperty`].value : "",
        });
        return `${guess === actual ? strings.rightStringProperty.value : strings.wrongStringProperty.value} ${explanation}`;
      }
      return "";
    });
    const solutions = computed([...dependencies], () => {
      if (!model.reveal.value) {
        return "";
      }
      const result = model.solutions;
      if (result === "all") {
        return strings.allStringProperty.value;
      }
      if (result.length === 0) {
        return strings.noneStringProperty.value;
      }
      return `${strings.matchesStringProperty.value}  ${result
        .map((match) =>
          typeof match === "number"
            ? unit(format(match), "s")
            : StringUtils.fillIn(strings.matchRunStringProperty.value, {
                from: format(match.from),
                to: unit(format(match.to), "s"),
              }),
        )
        .join(" · ")}`;
    });
    // Functions are written with markup on screen, and named in words for a screen reader.
    const graphName = (id: GraphId) =>
      drive
        ? strings[`${id as (typeof routes)[number]}StringProperty`]
        : appliesA11y.functionNames[`${id as (typeof functions)[number]}StringProperty`];
    super({
      title: drive ? names.driveStringProperty : names.whenItAppliesStringProperty,
      hint: summary.interactionHintStringProperty,
      playDescription: summary.playAreaStringProperty,
      controlDescription: summary.controlAreaStringProperty,
      plotHeight: MAIN_PLOT_HEIGHT,
      details: computed([...dependencies, feedback, solutions], () =>
        [
          graphName(model.graph.value).value,
          intervalReadout.value,
          valueReadout.value,
          averageReadout.value,
          slopeReadout.value,
          feedback.value,
          solutions.value,
        ]
          .filter(Boolean)
          .join(". "),
      ),
    });

    const choices: Choice<GraphId>[] = (drive ? routes : functions).map((id) => ({
      value: id,
      label: drive ? strings[`${id as (typeof routes)[number]}StringProperty`] : graphFor(id).label,
      name: graphName(id),
    }));
    const graphBox = comboBox(
      model.graph,
      choices,
      this.listParent,
      drive ? strings.routeStringProperty : strings.functionStringProperty,
      292,
    );
    graphBox.accessibleHelpText = drive
      ? driveA11y.controls.routeHelpTextStringProperty
      : appliesA11y.controls.functionHelpTextStringProperty;
    const reveal = computed([model.reveal], () =>
      model.reveal.value ? strings.hideStringProperty.value : strings.revealStringProperty.value,
    );
    const revealUtterance = new Utterance();
    const revealButton = button(reveal, () => {
      model.reveal.value = !model.reveal.value;
      const responses = drive ? driveA11y.responses : appliesA11y.responses;
      revealUtterance.alert = model.reveal.value
        ? responses.matchesRevealedStringProperty
        : responses.matchesHiddenStringProperty;
      revealButton.addAccessibleContextResponse(revealUtterance);
    });
    // The c values answer the question, so Reveal opens only after the student commits.
    model.evidenceShownProperty.link((shown) => {
      revealButton.enabled = shown;
    });
    revealButton.accessibleHelpText = drive
      ? driveA11y.controls.revealHelpTextStringProperty
      : appliesA11y.controls.revealHelpTextStringProperty;
    let controls: Node;
    if (drive) {
      // Step buttons move by the same 0.1 s as before; the speed only scales Play.
      const timeControl = new TimeControlNode(model.timer.isPlayingProperty, {
        timeSpeedProperty: model.timer.timeSpeedProperty,
        timeSpeeds: [...model.timer.timeSpeeds],
        ...TIME_CONTROL_SPEED_RADIO_OPTIONS,
        playPauseStepButtonOptions: {
          ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
          includeStepBackwardButton: true,
          stepForwardButtonOptions: {
            ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS.stepForwardButtonOptions,
            listener: () => model.stepOnce(STEP_SECONDS),
          },
          stepBackwardButtonOptions: {
            ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS.stepBackwardButtonOptions,
            listener: () => model.stepOnce(-STEP_SECONDS),
          },
        },
      });
      const markUtterance = new Utterance();
      const markButton = button(strings.markStringProperty, () => {
        model.timer.isPlayingProperty.value = false;
        model.prediction.value = point.value;
        markUtterance.alert = feedback.value;
        markButton.addAccessibleContextResponse(markUtterance);
      });
      markButton.accessibleHelpText = driveA11y.controls.markHelpTextStringProperty;
      const challengeUtterance = new Utterance({ alert: driveA11y.responses.newChallengeStringProperty });
      const challengeButton = button(strings.newChallengeStringProperty, () => {
        model.newChallenge();
        challengeButton.addAccessibleContextResponse(challengeUtterance);
      });
      challengeButton.accessibleHelpText = driveA11y.controls.newChallengeHelpTextStringProperty;
      controls = column(
        graphBox,
        text(intervalReadout, 15, 292),
        slider(
          strings.timeStringProperty,
          point,
          0,
          tripDuration,
          2,
          undefined,
          TIME_STEP,
          undefined,
          driveA11y.controls.timeHelpTextStringProperty,
        ),
        timeControl,
        text(valueReadout, 15),
        text(averageReadout, 16, 292, true),
        text(slopeReadout, 15),
        row(markButton, challengeButton),
        revealButton,
      );
    } else {
      // One slider serves every function: its track spans all windows, and the current one is enabled.
      const [low, high] = [-2.5, 8.5];
      const enabledRangeProperty = new DerivedProperty([model.graph], () => new Range(...model.current.domain));
      const hypothesisUtterance = new Utterance();
      const guesses = (["applies", "continuity", "differentiability"] as const satisfies readonly Hypothesis[]).map(
        (guess) => {
          const guessButton = button(strings[`${guess}StringProperty`], () => {
            model.hypothesis.value = guess;
            hypothesisUtterance.alert = feedback.value;
            guessButton.addAccessibleContextResponse(hypothesisUtterance);
          });
          guessButton.accessibleHelpText = appliesA11y.controls.hypothesisHelpTextStringProperty;
          return guessButton;
        },
      );
      const xSlider = slider(
        strings.xStringProperty,
        point,
        low,
        high,
        2,
        undefined,
        TIME_STEP,
        enabledRangeProperty,
        appliesA11y.controls.xHelpTextStringProperty,
      );
      controls = column(
        graphBox,
        text(intervalReadout, 15, 292),
        xSlider,
        text(valueReadout, 15),
        text(averageReadout, 15, 292, true),
        text(slopeReadout, 15),
        richText(strings.conditionsStringProperty, 13, 292, false, true),
        text(strings.whichStringProperty, 14, 292, true),
        row(...guesses.slice(0, 2)),
        row(...guesses.slice(2), revealButton),
      );
    }
    const secantLegend = text(drive ? strings.averageLineStringProperty : strings.secantStringProperty, 14, 200);
    secantLegend.fill = Colors.secondaryColorProperty;
    const tangentLegend = text(strings.tangentLineStringProperty, 14, 200);
    tangentLegend.fill = Colors.tertiaryColorProperty;
    const matchLegend = text(strings.matchesStringProperty, 14, 200);
    matchLegend.fill = Colors.quaternaryColorProperty;
    this.speedPlot = new Plot(this.notesWidth, SPEED_PLOT_HEIGHT);
    this.finish(
      controls,
      column(
        new GatedNode(
          this.speedPlot,
          model.evidenceShownProperty,
          drive ? strings.gateSpeedStringProperty : strings.gateSlopeStringProperty,
        ),
        ...(drive ? [this.makeRoad(model, () => `${valueReadout.value}. ${slopeReadout.value}`)] : []),
        row(secantLegend, tangentLegend, matchLegend),
        text(feedback, 15, this.notesWidth, true),
        text(solutions, 15, this.notesWidth),
      ),
      () => model.reset(),
    );

    const setPoint = (x: number) => {
      model.timer.isPlayingProperty.value = false;
      const [low, high] = model.current.domain;
      point.value = Math.max(drive ? 0 : low, Math.min(drive ? tripDuration : high, roundSymmetric(20 * x) / 20));
    };
    this.plot.onDrag((x) => setPoint(x));
    this.pointHandle = this.plot.handle({
      cursor: "ew-resize",
      start: () => {
        model.timer.isPlayingProperty.value = false;
      },
      drag: (x) => setPoint(this.plot.modelX(x)),
      readout: () => valueReadout.value,
    });
    const clearedUtterance = new Utterance({
      alert: drive ? driveA11y.responses.markClearedStringProperty : appliesA11y.responses.answerClearedStringProperty,
    });
    this.boundHandles = ([0, 1] as const).map((side) => {
      // A new interval clears the mark or answer, which is only visible, so say it too.
      const moving = (move: () => void) => {
        const committed = () => model.prediction.value !== null || model.hypothesis.value !== null;
        const before = committed();
        move();
        if (before && !committed()) {
          handle.addAccessibleContextResponse(clearedUtterance);
        }
      };
      const readout = () => `${side === 0 ? "a" : "b"} = ${format(model.interval.value[side])}`;
      const handle = this.plot.handle({
        fill: Colors.secondaryColorProperty,
        cursor: "ew-resize",
        drag: (x) => moving(() => model.moveBound(side, this.plot.modelX(x))),
        readout,
        response: () => `${readout()}. ${averageReadout.value}`,
        keyboard: {
          name: side === 0 ? strings.boundAStringProperty : strings.boundBStringProperty,
          direction: "leftRight",
          step: (dx) => {
            const [low, high] = model.current.domain;
            moving(() => model.stepBound(side, dx * BOUND_KEY_FRACTION * (high - low)));
          },
        },
      });
      handle.accessibleHelpText = drive
        ? driveA11y.controls.boundHelpTextStringProperty
        : appliesA11y.controls.boundHelpTextStringProperty;
      return handle;
    });
    // The custom route's interior points have no slider, so these grips take the keyboard too.
    this.knotHandles = drive
      ? knotTimes.slice(1, -1).map((knotTime, i) => {
          const readout = () => `s(${format(knotTime)}) = ${format(model.knots.value[i + 1] ?? 0)} m`;
          const handle = this.plot.handle({
            fill: Colors.textColorProperty,
            cursor: "ns-resize",
            start: () => {
              model.timer.isPlayingProperty.value = false;
            },
            drag: (_x, y) => model.moveKnot(i + 1, this.plot.modelY(y)),
            readout,
            response: () => `${readout()}. ${averageReadout.value}`,
            keyboard: {
              name: computed(
                [strings.routePointStringProperty],
                () => `${strings.routePointStringProperty.value} ${format(knotTime)} s`,
              ),
              direction: "upDown",
              step: (_dx, dy) => model.moveKnot(i + 1, (model.knots.value[i + 1] ?? 0) + dy * KNOT_KEY_STEP),
            },
          });
          handle.accessibleHelpText = driveA11y.controls.knotHelpTextStringProperty;
          return handle;
        })
      : [];
    Multilink.multilink([localeProperty, ...dependencies], () => this.draw(model));
  }

  private readonly speedPlot: Plot;
  private readonly pointHandle: Handle;
  private readonly boundHandles: Handle[];
  private readonly knotHandles: Handle[];

  /** The car on its road, dragged by distance or moved through time with the arrow keys. */
  private makeRoad(model: MeanValueTheoremModel, response: () => string): Node {
    const strings = StringManager.getInstance().getLessonStrings();
    const road = new Node();
    const width = ROAD_WIDTH;
    road.addChild(new Rectangle(7, 7, width, 24, { fill: Colors.panelBackgroundColorProperty, cornerRadius: 6 }));
    road.addChild(new Line(8, 19, width + 7, 19, { stroke: Colors.textColorProperty, lineDash: [7, 7] }));
    const flags = [0, 1].map(() => new Line(0, 2, 0, 37, { stroke: Colors.secondaryColorProperty, lineWidth: 3 }));
    for (const flag of flags) {
      road.addChild(flag);
    }
    const roadX = (distance: number) => 12 + ((width - 10) * distance) / tripLength;
    const vehicle = new Node({
      y: 13,
      tagName: "div",
      focusable: true,
      accessibleName: strings.carHandleStringProperty,
      accessibleHelpText: strings.moveCarHelpStringProperty,
      accessibleRoleDescription: "movable",
      children: [
        new Rectangle(-11, -6, 23, 16, { fill: Colors.accentColorProperty, cornerRadius: 3 }),
        new Rectangle(-5, -11, 13, 9, { fill: Colors.accentColorProperty, cornerRadius: 3 }),
        new Circle(3.5, { x: -6, y: 10, fill: Colors.textColorProperty }),
        new Circle(3.5, { x: 7, y: 10, fill: Colors.textColorProperty }),
      ],
    });
    road.addChild(vehicle);
    // Fixed, so the car sticking out past an end of the road does not shift the layout.
    road.localBounds = new Bounds2(7, 2, width + 7, 37);
    vehicle.cursor = "ew-resize";
    vehicle.touchArea = Shape.rect(-22, -20, 44, 44);
    vehicle.mouseArea = Shape.rect(-14, -13, 28, 28);
    const utterance = new Utterance({ alertStableDelay: MOVE_RESPONSE_DELAY });
    const announce = () => {
      utterance.alert = response();
      vehicle.addAccessibleContextResponse(utterance);
    };
    // Replaced at each grab: it follows the pointer along the route from the current time.
    let timeAt = (_distance: number) => model.timer.timeProperty.value;
    let grabOffset = 0;
    const localX = (pointer: Parameters<Node["globalToLocalPoint"]>[0]) => road.globalToLocalPoint(pointer).x;
    const vehicleListener = new DragListener({
      start: (event) => {
        model.timer.isPlayingProperty.value = false;
        grabOffset = vehicle.x - localX(event.pointer.point);
        const route = model.current;
        timeAt = createCarDrag((t) => route.f(t) ?? 0, model.timer.timeProperty.value);
      },
      drag: (event) => {
        const distance = ((localX(event.pointer.point) + grabOffset - 12) * tripLength) / (width - 10);
        model.timer.timeProperty.value = timeAt(distance);
      },
      end: announce,
    });
    // The arrow keys step time, not distance, so they carry the car through a reversal.
    const keyboardListener = new KeyboardDragListener({
      keyboardDragDirection: "leftRight",
      dragDelta: CAR_KEY_SECONDS,
      shiftDragDelta: TIME_STEP,
      drag: (_event, listener) => {
        model.timer.isPlayingProperty.value = false;
        const time = model.timer.timeProperty.value + listener.modelDelta.x;
        const snapped = toFixedNumber(roundSymmetric(time / TIME_STEP) * TIME_STEP, 2);
        model.timer.timeProperty.value = Math.max(0, Math.min(tripDuration, snapped));
        announce();
      },
    });
    vehicle.addInputListener(vehicleListener);
    vehicle.addInputListener(keyboardListener);
    vehicle.addDisposable({
      dispose: () => {
        vehicle.removeInputListener(keyboardListener);
        vehicle.removeInputListener(vehicleListener);
        keyboardListener.dispose();
        vehicleListener.dispose();
      },
    });
    vehicle.addDisposable(
      Multilink.multilink([model.graph, model.timer.timeProperty, model.knots, model.interval], () => {
        const f = model.current.f;
        vehicle.x = roadX(Math.max(0, Math.min(tripLength, f(model.timer.timeProperty.value) ?? 0)));
        model.interval.value.forEach((checkpoint, i) => {
          const flag = flags[i];
          if (flag) {
            flag.x = roadX(Math.max(0, Math.min(tripLength, f(checkpoint) ?? 0)));
          }
        });
      }),
    );
    return road;
  }

  private draw(model: MeanValueTheoremModel): void {
    const plot = this.plot;
    const strings = StringManager.getInstance().getLessonStrings();
    const drive = model.mode === "drive";
    const graph = model.current;
    const [low, high] = graph.domain;
    const [a, b] = model.interval.value;
    const x = model.point.value;
    const y = graph.f(x);
    const slope = graph.df(x);
    const average = model.average;
    const fa = graph.f(a);
    const fb = graph.f(b);
    const robust = graph.breaks.some((point) => point.kind === "pole");
    const samples = Array.from({ length: 401 }, (_, i) => graph.f(low + ((high - low) * i) / 400) ?? Number.NaN);
    const [bottom, top] = drive ? [-7, 111] : yRange(samples, [0, fa ?? Number.NaN, fb ?? Number.NaN], robust);
    const pad = (high - low) * 0.03;
    plot.setDomain(
      [low - pad, high + pad, bottom, top],
      drive ? strings.timeStringProperty : "x",
      drive ? strings.positionStringProperty : "f(x)",
      niceTicks(low, high, 8),
      niceTicks(bottom, top, 4),
    );
    plot.clear();
    // Checkpoints and the secant through them.
    for (const bound of [a, b]) {
      plot.line(
        [
          [bound, bottom],
          [bound, top],
        ],
        Colors.secondaryColorProperty,
        1,
        [3, 4],
      );
    }
    if (average !== null && fa !== null) {
      plot.line(
        [
          [low - pad, fa + average * (low - pad - a)],
          [high + pad, fa + average * (high + pad - a)],
        ],
        Colors.secondaryColorProperty,
        2,
        [8, 5],
      );
    }
    // f is continuous at a corner or cusp, so its curve runs through the tip.
    const gaps = graph.breaks.filter(({ kind }) => kind === "jump" || kind === "pole");
    const vertices = graph.breaks.filter(({ kind }) => kind === "corner" || kind === "cusp").map((tip) => tip.x);
    for (const piece of pieces(graph.f, graph, (top - bottom) * 0.6, gaps, vertices)) {
      plot.line(piece);
    }
    this.markBreaks(graph, bottom, top);
    this.drawMatches(model, graph);
    if (y !== null) {
      plot.line(
        [
          [x, bottom],
          [x, y],
        ],
        Colors.textColorProperty,
        1,
        [4, 4],
      );
      if (slope !== null) {
        plot.line(
          [
            [low - pad, y + slope * (low - pad - x)],
            [high + pad, y + slope * (high + pad - x)],
          ],
          Colors.tertiaryColorProperty,
          2,
        );
      }
    }
    const mark = model.prediction.value;
    if (mark !== null) {
      plot.point(mark, graph.f(mark) ?? 0, Colors.secondaryColorProperty, true, 7);
    }
    this.pointHandle.place(plot.plotX(x), plot.plotY(y ?? 0));
    this.boundHandles.forEach((handle, side) => {
      const bound = model.interval.value[side as 0 | 1];
      const value = graph.f(bound);
      handle.place(plot.plotX(bound), plot.plotY(value === null ? bottom : Math.max(bottom, Math.min(top, value))));
    });
    this.knotHandles.forEach((handle, i) => {
      handle.place(plot.plotX(knotTimes[i + 1] ?? 0), plot.plotY(model.knots.value[i + 1] ?? 0));
      handle.visible &&= model.graph.value === "custom";
    });
    this.drawSpeed(model);
  }

  /** Once revealed, a short tangent and dot at each c, and a thick line along a stretch of them. */
  private drawMatches(model: MeanValueTheoremModel, graph: Graph): void {
    const plot = this.plot;
    const average = model.average;
    const result = model.reveal.value ? model.solutions : [];
    if (average === null || result === "all") {
      return;
    }
    const [low, high] = graph.domain;
    const span = (high - low) * 0.12;
    for (const c of result) {
      const isRun = typeof c !== "number";
      const [from, to] = isRun ? [c.from, c.to] : [c - span, c + span];
      const touching = isRun ? c.from : c;
      const y = graph.f(touching) ?? 0;
      plot.line(
        [
          [from, y + average * (from - touching)],
          [to, y + average * (to - touching)],
        ],
        Colors.quaternaryColorProperty,
        isRun ? 6 : 3,
      );
      if (!isRun) {
        plot.point(c, y, Colors.quaternaryColorProperty, false, 6);
      }
    }
  }

  /** Open and filled dots at a jump, and a dashed asymptote at a pole. */
  private markBreaks(graph: Graph, bottom: number, top: number): void {
    const plot = this.plot;
    for (const { x, kind } of graph.breaks) {
      if (kind === "pole") {
        plot.line(
          [
            [x, bottom],
            [x, top],
          ],
          Colors.textColorProperty,
          1,
          [6, 5],
        );
      } else if (kind === "jump") {
        const left = graph.f(x - 1e-9) ?? 0;
        plot.point(x, left, Colors.accentColorProperty, true);
        plot.point(x, graph.f(x) ?? 0, Colors.accentColorProperty);
      }
    }
  }

  /** f′ (or speed) with the secant slope as a level line: the c values are where they meet. */
  private drawSpeed(model: MeanValueTheoremModel): void {
    const plot = this.speedPlot;
    const strings = StringManager.getInstance().getLessonStrings();
    const drive = model.mode === "drive";
    const graph = model.current;
    const [low, high] = graph.domain;
    const [a, b] = model.interval.value;
    const average = model.average;
    const robust = graph.breaks.some((point) => point.kind === "pole" || point.kind === "cusp");
    const samples = Array.from({ length: 401 }, (_, i) => graph.df(low + ((high - low) * i) / 400) ?? Number.NaN);
    const [bottom, top] = yRange(samples, [0, average ?? Number.NaN], robust);
    const pad = (high - low) * 0.03;
    plot.setDomain(
      [low - pad, high + pad, bottom, top],
      "",
      drive ? strings.speedAxisStringProperty : "f′(x)",
      niceTicks(low, high, 8),
      niceTicks(bottom, top, 3),
      { x: () => "" },
    );
    plot.clear();
    if (average !== null) {
      plot.region(
        [
          [a, bottom],
          [b, bottom],
          [b, top],
          [a, top],
        ],
        Colors.positiveFillColorProperty,
      );
      plot.line(
        [
          [low - pad, average],
          [high + pad, average],
        ],
        Colors.secondaryColorProperty,
        1,
        [8, 5],
      );
    }
    for (const piece of pieces(graph.df, graph, (top - bottom) * 0.6, graph.breaks)) {
      plot.line(piece, Colors.tertiaryColorProperty);
    }
    const x = model.point.value;
    plot.line(
      [
        [x, bottom],
        [x, top],
      ],
      Colors.textColorProperty,
      1,
      [4, 4],
    );
    const slope = graph.df(x);
    if (slope !== null) {
      plot.point(x, slope, Colors.tertiaryColorProperty, false, 4);
    }
    if (model.reveal.value && average !== null) {
      const result = model.solutions;
      if (result !== "all") {
        for (const c of result) {
          if (typeof c === "number") {
            plot.point(c, average, Colors.quaternaryColorProperty, false, 5);
          } else {
            plot.line(
              [
                [c.from, average],
                [c.to, average],
              ],
              Colors.quaternaryColorProperty,
              6,
            );
          }
        }
      }
    }
  }
}

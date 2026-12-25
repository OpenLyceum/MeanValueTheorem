import { TimeSpeed } from "scenerystack/scenery-phet";
import { describe, expect, it } from "vitest";
import {
  functions,
  graphFor,
  hypothesisOn,
  MeanValueTheoremModel,
  matches,
  routes,
  secantSlope,
} from "../src/common/model/MeanValueTheoremModel.js";
import { MeanValueTheoremPreferencesModel } from "../src/preferences/MeanValueTheoremPreferencesModel.js";

describe("graphs", () => {
  it("pairs every f with its derivative away from the breaks", () => {
    for (const id of [...routes, ...functions]) {
      const graph = graphFor(id);
      const [low, high] = graph.domain;
      for (let i = 1; i < 20; i++) {
        const x = low + ((high - low) * i) / 20;
        const h = 1e-6;
        const left = graph.f(x - h);
        const right = graph.f(x + h);
        const slope = graph.df(x);
        const nearBreak = graph.breaks.some((point) => Math.abs(point.x - x) < 1e-3);
        if (left === null || right === null || slope === null || nearBreak) {
          continue;
        }
        expect(slope).toBeCloseTo((right - left) / (2 * h), 4);
      }
    }
  });
});

describe("mean value theorem", () => {
  it("finds every c where the tangent is parallel to the secant", () => {
    // x³ − 3x on [−2, 2]: the secant slope is 1, and 3c² − 3 = 1 at c = ±2/√3.
    const cubic = graphFor("cubic");
    expect(secantSlope(cubic, -2, 2)).toBeCloseTo(1, 12);
    const found = matches(cubic, -2, 2);
    expect(found).not.toBe("all");
    const expected = [-2 / Math.sqrt(3), 2 / Math.sqrt(3)];
    expect(found).toHaveLength(2);
    for (const [i, c] of (found as readonly number[]).entries()) {
      expect(c).toBeCloseTo(expected[i] ?? 0, 6);
    }
    // Rolle: sin x on [0, π] has a flat secant and c = π/2.
    const sine = matches(graphFor("sine"), 0, Math.PI) as readonly number[];
    expect(sine).toHaveLength(1);
    expect(sine[0]).toBeCloseTo(Math.PI / 2, 6);
    // Constant speed matches everywhere; the accelerating car only at the midpoint of [a, b].
    expect(matches(graphFor("constant"), 0, 10)).toBe("all");
    expect((matches(graphFor("accelerating"), 2, 8) as readonly number[])[0]).toBeCloseTo(5, 6);
  });

  it("names the failing hypothesis and finds no c when it fails", () => {
    expect(hypothesisOn(graphFor("cubic"), -2, 2)).toBe("applies");
    // √x has an infinite slope only at the endpoint 0, which the theorem allows.
    expect(hypothesisOn(graphFor("root"), 0, 4)).toBe("applies");
    expect(matches(graphFor("root"), 0, 4)).toHaveLength(1);
    for (const [id, a, b, failing] of [
      ["corner", -1, 2, "differentiability"],
      ["cusp", -1, 8, "differentiability"],
      ["jump", 0, 2, "continuity"],
      ["pole", -1, 1, "continuity"],
    ] as const) {
      expect(hypothesisOn(graphFor(id), a, b)).toBe(failing);
      expect(matches(graphFor(id), a, b)).toEqual([]);
    }
    // Moving the interval off the break restores the theorem.
    expect(hypothesisOn(graphFor("corner"), 0.5, 2)).toBe("applies");
    // A jump at the right end still breaks continuity on the closed interval.
    expect(hypothesisOn(graphFor("jump"), 0, 1)).toBe("continuity");
    expect(hypothesisOn(graphFor("jump"), 1, 2)).toBe("applies");
    expect(matches(graphFor("jump"), 1, 2)).toBe("all");
  });
});

it("finds sine matches within the first and last search cells", () => {
  for (const [a, b] of [
    [1.35, 4],
    [6.1, 6.65],
  ] as const) {
    const c = Math.acos((Math.sin(b) - Math.sin(a)) / (b - a));
    const expected = [c, 2 * Math.PI - c, 2 * Math.PI + c].filter((x) => a < x && x < b);
    const solutions = matches(graphFor("sine"), a, b);
    expect(solutions).toHaveLength(2);
    for (const [i, x] of expected.entries()) {
      expect(solutions[i]).toBeCloseTo(x, 10);
    }
  }
});

describe("model", () => {
  it("moves the checkpoints, keeps them apart, and judges a marked time", () => {
    const model = new MeanValueTheoremModel("drive");
    model.moveBound(0, 2.02);
    model.moveBound(1, 8);
    expect(model.interval.value).toEqual([2, 8]);
    model.moveBound(0, 9);
    expect(model.interval.value).toEqual([7.5, 8]);
    model.moveBound(0, 2);
    model.prediction.value = 5;
    expect(model.predictionResult()).toBe("close");
    model.prediction.value = 1;
    expect(model.predictionResult()).toBe("retry");
    model.dispose();
  });

  it("lets the custom route turn back so a Rolle case can be built", () => {
    const model = new MeanValueTheoremModel("drive");
    model.graph.value = "custom";
    model.moveKnot(2, 90);
    model.moveKnot(3, 20);
    expect(model.knots.value).toEqual([0, 15, 90, 20, 100]);
    model.dispose();
  });

  it("asks a fresh question when the function or the interval changes", () => {
    const model = new MeanValueTheoremModel("when-it-applies");
    model.hypothesis.value = "continuity";
    model.graph.value = "corner";
    expect(model.hypothesis.value).toBeNull();
    expect(model.interval.value).toEqual([-1, 2]);
    expect(model.failing).toBe("differentiability");
    model.hypothesis.value = "applies";
    model.moveBound(0, 0.5);
    expect(model.hypothesis.value).toBeNull();
    expect(model.failing).toBe("applies");
    model.dispose();
  });

  it("sets up a challenge on a curved custom route", () => {
    const model = new MeanValueTheoremModel("drive");
    model.newChallenge();
    expect(model.graph.value).toBe("custom");
    expect(model.challenge.value).toBe(true);
    expect(model.solutions).not.toBe("all");
    model.dispose();
  });
});

describe("custom routes", () => {
  it("keeps position and velocity continuous and never overshoots a knot", () => {
    for (const knots of [
      [0, 15, 35, 80, 100],
      [0, 35, 75, 20, 100],
      [0, 90, 90, 5, 100],
    ]) {
      const graph = graphFor("custom", knots);
      for (const [i, knot] of knots.entries()) {
        const time = 2.5 * i;
        expect(graph.f(time)).toBeCloseTo(knot, 9);
        if (i > 0 && i < knots.length - 1) {
          expect(graph.f(time - 1e-7)).toBeCloseTo(knot, 4);
          expect(graph.df(time - 1e-7)).toBeCloseTo(graph.df(time) ?? Number.NaN, 4);
        }
        const next = knots[i + 1];
        for (let k = 0; next !== undefined && k <= 50; k++) {
          const y = graph.f(time + 0.05 * k) ?? Number.NaN;
          expect(y).toBeGreaterThanOrEqual(Math.min(knot, next) - 1e-9);
          expect(y).toBeLessThanOrEqual(Math.max(knot, next) + 1e-9);
        }
      }
    }
  });

  it("reports a straight stretch at the average velocity as one run", () => {
    const found = matches(graphFor("custom", [0, 25, 50, 90, 100]), 0, 10);
    expect(found).not.toBe("all");
    const runs = (found as readonly unknown[]).filter((match) => typeof match !== "number");
    expect(runs).toEqual([{ from: 0, to: expect.closeTo(2.5, 3) }]);
    expect(found.length).toBeLessThan(5);
    // A stop is a run too, when the average is zero.
    const rolle = matches(graphFor("custom", [0, 40, 40, 40, 100]), 2, 8.05);
    expect(rolle.length).toBeLessThan(5);
    expect(matches(graphFor("custom", [0, 40, 40, 40, 100]), 2.5, 7.5)).toBe("all");
  });

  it("gives every possible challenge route a short list of matches", () => {
    for (let p = 5; p <= 95; p += 5) {
      for (let q = p; q <= 95; q += 5) {
        for (let r = q; r <= 95; r += 5) {
          const found = matches(graphFor("custom", [0, p, q, r, 100]), 0, 10);
          if (found !== "all") {
            expect(found.length).toBeGreaterThan(0);
            expect(found.length).toBeLessThan(6);
          }
        }
      }
    }
  });

  it("accepts a mark within half a time step of a match on a steep route", () => {
    const model = new MeanValueTheoremModel("drive");
    model.graph.value = "custom";
    model.knots.value = [0, 5, 95, 95, 100];
    const c = (model.solutions as readonly number[])[0] ?? Number.NaN;
    model.prediction.value = c + 0.024;
    expect(model.predictionResult()).toBe("near");
    model.prediction.value = c + 0.05;
    expect(model.predictionResult()).toBe("retry");
    model.dispose();
  });
});

describe("new challenge", () => {
  it("starts each route from rest at zero, with no straight stretch at the average", () => {
    const model = new MeanValueTheoremModel("drive");
    for (let i = 0; i < 300; i++) {
      model.timer.timeProperty.value = 7;
      model.timer.isPlayingProperty.value = true;
      model.newChallenge();
      expect(model.timer.timeProperty.value).toBe(0);
      expect(model.timer.isPlayingProperty.value).toBe(false);
      expect((model.solutions as readonly unknown[]).every((match) => typeof match === "number")).toBe(true);
    }
    model.dispose();
  });

  it("ends when another route is chosen", () => {
    const model = new MeanValueTheoremModel("drive");
    model.newChallenge();
    model.graph.value = "accelerating";
    expect(model.challenge.value).toBe(false);
    model.dispose();
  });
});

describe("checkpoints", () => {
  it("keep the answer when they are moved to where they already are", () => {
    const model = new MeanValueTheoremModel("drive");
    for (let i = 0; i <= 189; i++) {
      model.moveBound(0, i * 0.05);
      model.prediction.value = 9.9;
      model.moveBound(0, model.interval.value[0]);
      model.moveBound(0, i * 0.05 + 0.01);
      expect(model.prediction.value).toBe(9.9);
    }
    model.dispose();
  });

  it("can return to π and reach 2π on the sine graph", () => {
    const model = new MeanValueTheoremModel("when-it-applies");
    model.graph.value = "sine";
    model.moveBound(1, 3.5);
    model.moveBound(1, Math.PI + 0.002);
    expect(model.interval.value).toEqual([0, Math.PI]);
    expect(model.average).toBeCloseTo(0, 12);
    model.stepBound(1, 0.05);
    expect(model.interval.value[1]).toBe(3.2);
    model.stepBound(1, -0.05);
    model.stepBound(1, -0.05);
    expect(model.interval.value[1]).toBe(Math.PI);
    model.stepBound(1, -0.01);
    expect(model.interval.value[1]).toBe(3.1);
    model.stepBound(1, 0.2);
    expect(model.interval.value[1]).toBe(Math.PI);
    model.moveBound(1, 6.28);
    expect(model.interval.value[1]).toBe(2 * Math.PI);
    expect(model.solutions).toHaveLength(2);
    model.dispose();
  });

  it("move by every key press, and stay on the grid and apart", () => {
    const model = new MeanValueTheoremModel("when-it-applies");
    for (const id of functions) {
      model.graph.value = id;
      const [a, b] = model.interval.value;
      model.stepBound(0, 0.01);
      model.stepBound(1, -0.01);
      expect(model.interval.value[0]).toBeGreaterThan(a);
      expect(model.interval.value[1]).toBeLessThan(b);
      model.stepBound(0, 100);
      const [nextA, nextB] = model.interval.value;
      expect(nextB - nextA).toBeGreaterThanOrEqual(0.5 - 1e-9);
    }
    model.dispose();
  });
});

describe("drive clock", () => {
  it("steps back to zero, scales Play by the speed, and restarts at the end", () => {
    const model = new MeanValueTheoremModel("drive");
    try {
      model.stepOnce(-0.1);
      expect(model.timer.timeProperty.value).toBe(0);
      model.timer.timeSpeedProperty.value = TimeSpeed.SLOW;
      model.timer.isPlayingProperty.value = true;
      model.step(1);
      expect(model.timer.timeProperty.value).toBeCloseTo(0.25);
      model.stepOnce(1e6);
      expect(model.timer.isPlayingProperty.value).toBe(false);
      model.timer.isPlayingProperty.value = true;
      expect(model.timer.timeProperty.value).toBe(0);
    } finally {
      model.dispose();
    }
  });
});

describe("predict, then reveal", () => {
  it("opens the derivative graph once the student commits, and keeps it open while a and b move", () => {
    const model = new MeanValueTheoremModel("when-it-applies");
    expect(model.explored.value).toBe(false);
    model.hypothesis.value = "applies";
    expect(model.explored.value).toBe(true);
    model.moveBound(1, model.interval.value[1] - 0.5);
    expect(model.hypothesis.value).toBeNull();
    expect(model.explored.value).toBe(true);
    model.graph.value = "corner";
    expect(model.explored.value).toBe(false);
    model.dispose();
  });

  it("asks again for each new Drive challenge", () => {
    const model = new MeanValueTheoremModel("drive");
    model.prediction.value = 3;
    expect(model.explored.value).toBe(true);
    model.newChallenge();
    expect(model.explored.value).toBe(false);
    model.dispose();
  });
  it("opens the evidence without a commitment when predictFirst is off, and closes it live", () => {
    const preferences = new MeanValueTheoremPreferencesModel();
    preferences.predictFirstProperty.value = false;
    const model = new MeanValueTheoremModel("drive", preferences);
    expect(model.explored.value).toBe(false);
    expect(model.evidenceShownProperty.value).toBe(true);
    model.reveal.value = true;
    model.graph.value = "constant";
    expect(model.evidenceShownProperty.value).toBe(true);
    model.reveal.value = true;
    preferences.predictFirstProperty.value = true;
    expect(model.evidenceShownProperty.value).toBe(false);
    expect(model.reveal.value).toBe(false);
    model.prediction.value = 3;
    expect(model.evidenceShownProperty.value).toBe(true);
    model.dispose();
    preferences.reset();
    expect(preferences.predictFirstProperty.value).toBe(true);
  });
});

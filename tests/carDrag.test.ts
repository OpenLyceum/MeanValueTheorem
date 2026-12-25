import { describe, expect, it } from "vitest";
import { createCarDrag } from "../src/common/model/carDrag.js";
import { type GraphId, graphFor } from "../src/common/model/MeanValueTheoremModel.js";

const positionOn = (id: GraphId, knots?: readonly number[]) => {
  const graph = graphFor(id, knots);
  return (time: number) => graph.f(time) ?? 0;
};

/** Drags through each distance in turn, in 1 m moves, and returns every time on the way. */
function sweep(drag: (distance: number) => number, ...stops: number[]): number[] {
  const times: number[] = [];
  for (let i = 1; i < stops.length; i++) {
    const [from, to] = [stops[i - 1] ?? 0, stops[i] ?? 0];
    for (let d = from; d !== to; d += Math.sign(to - from)) {
      times.push(drag(d));
    }
    times.push(drag(to));
  }
  return times;
}

describe("dragging the car", () => {
  // Up to 75 m at t = 5 s, back to 20 m at 7.5 s, then on to 100 m.
  const turning = positionOn("custom", [0, 35, 75, 20, 100]);

  it("goes through both reversals without skipping a leg", () => {
    const times = sweep(createCarDrag(turning, 0), 0, 80, 15, 105);
    let previous = 0;
    for (const time of times) {
      expect(time).toBeGreaterThanOrEqual(previous);
      expect(Math.abs(turning(time) - turning(previous))).toBeLessThan(4);
      previous = time;
    }
    expect(times).toContain(5);
    expect(times).toContain(7.5);
    expect(previous).toBe(10);
  });

  it("waits at a turning point while the pointer is past it", () => {
    const drag = createCarDrag(turning, 4);
    expect([90, 100, 80, 76].map(drag)).toEqual([5, 5, 5, 5]);
    expect(drag(60)).toBeGreaterThan(5);
  });

  it("comes back the way it went", () => {
    const drag = createCarDrag(turning, 6);
    expect(drag(80)).toBe(5);
    expect(drag(60)).toBeLessThan(5);
    expect(drag(-5)).toBe(0);
  });

  it("stays put when it is grabbed without moving, even where the car is stopped", () => {
    const stopped = positionOn("custom", [0, 40, 40, 60, 100]);
    expect(createCarDrag(stopped, 3.2)(40)).toBe(3.2);
    expect(createCarDrag(turning, 5)(75)).toBe(5);
  });

  it("follows a route that never turns back", () => {
    const drag = createCarDrag(positionOn("accelerating"), 0);
    expect(drag(25)).toBe(5);
    expect(drag(200)).toBe(10);
    expect(drag(16)).toBe(4);
  });
});

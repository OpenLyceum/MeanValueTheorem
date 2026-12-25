import { roundSymmetric, toFixedNumber } from "scenerystack/dot";
import { knotTimes, TIME_STEP } from "../../MeanValueTheoremConstants.js";

/** A stretch of the trip over which the car never reverses. */
type Leg = { from: number; to: number };

/** Distances closer than this (m) count as the same place. */
const SAME_PLACE = 1e-6;

/** Splits the trip where the car turns back. Every route reverses only at a knot time, if at all. */
function legsOf(position: (time: number) => number): Leg[] {
  const legs: Leg[] = [];
  let direction = 0;
  for (let i = 1; i < knotTimes.length; i++) {
    const from = knotTimes[i - 1] ?? 0;
    const to = knotTimes[i] ?? 0;
    const change = Math.sign(position(to) - position(from));
    const leg = legs[legs.length - 1];
    // A stop joins the leg before it.
    if (leg && (change === 0 || direction === 0 || change === direction)) {
      leg.to = to;
    } else {
      legs.push({ from, to });
    }
    direction = change || direction;
  }
  return legs;
}

/** The time on a leg when the car is at `distance`, on the grid of the time slider. */
function timeOnLeg(position: (time: number) => number, leg: Leg, distance: number): number {
  const direction = Math.sign(position(leg.to) - position(leg.from));
  let low = leg.from;
  let high = leg.to;
  for (let k = 0; k < 40; k++) {
    const middle = (low + high) / 2;
    if ((position(middle) - distance) * direction < 0) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return toFixedNumber(roundSymmetric(high / TIME_STEP) * TIME_STEP, 2);
}

/**
 * Follows a pointer that drags the car along the road. A route that turns back passes the same
 * place more than once, so distance alone does not give the time: the car stays on its current leg,
 * waits at a turning point while the pointer is past it, and takes the next leg when the pointer
 * comes back. Returns a function from the pointer's distance (m) to the new time (s).
 */
export function createCarDrag(position: (time: number) => number, startTime: number): (distance: number) => number {
  const legs = legsOf(position);
  let index = Math.max(
    0,
    legs.findLastIndex((leg) => leg.from <= startTime),
  );
  let time = startTime;
  // The end of the current leg where the car waits for the pointer to come back, if any.
  let waitingAt: "from" | "to" | null = index > 0 && legs[index]?.from === startTime ? "from" : null;

  return (distance) => {
    const leg = legs[index];
    if (!leg || Math.abs(position(time) - distance) < SAME_PLACE) {
      return time;
    }
    const start = position(leg.from);
    const direction = Math.sign(position(leg.to) - start);
    const beforeStart = (distance - start) * direction <= 0;
    const pastEnd = (distance - position(leg.to)) * direction >= 0;
    if ((waitingAt === "from" && beforeStart) || (waitingAt === "to" && pastEnd)) {
      return time;
    }
    waitingAt = null;
    if (pastEnd) {
      time = leg.to;
      if (index < legs.length - 1) {
        index++;
        waitingAt = "from";
      }
    } else if (beforeStart) {
      time = leg.from;
      if (index > 0) {
        index--;
        waitingAt = "to";
      }
    } else {
      time = timeOnLeg(position, leg, distance);
    }
    return time;
  };
}

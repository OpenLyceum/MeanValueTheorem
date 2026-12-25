# Mean Value Theorem — Model

The mathematics behind Mean Value Theorem: the secant over \([a, b]\), the tangents parallel to it, and the hypotheses the theorem needs. How the code is organised is in [implementation-notes.md](implementation-notes.md).

## Overview

If \(f\) is continuous on \([a, b]\) and differentiable on \((a, b)\), there is at least one \(c \in (a, b)\) with

\[
f'(c) = \frac{f(b) - f(a)}{b - a}.
\]

- **Drive:** a car's position \(s(t)\) over a 10 s, 100 m trip. Students drag the checkpoints \(a\) and \(b\), move through time, and **mark** a moment when the speedometer reads the average speed; **New challenge** builds a curved route to try.
- **When It Applies:** seven functions with a draggable \([a, b]\). Students say which hypothesis fails — **Neither**, **Continuity** or **Differentiability** — and watch where \(c\) exists.

On both screens a lower graph of \(f'\) (on Drive, the velocity \(v = s'\)) shows the secant slope as a level line over \([a, b]\), so every \(c\) is where \(f'\) meets that line. **Reveal** marks the values of \(c\).

**Predict, then reveal:** the lower graph and the Reveal button stay hidden until the student commits — a marked time on Drive, a hypothesis answer on When It Applies. Once open they stay open while \(a\) and \(b\) move; a new function, route or challenge closes them again. Moving \(a\) or \(b\) clears the marked time or answer so it can be judged against the new interval.

## Drive

| Route | \(s(t)\) (m) | \(v(t)\) (m/s) | Values of \(c\) |
|---|---|---|---|
| `accelerating` (default) | \(t^2\) | \(2t\) | one, the midpoint \((a + b)/2\) |
| `changing` | \(10t + \frac{50}{\pi}\sin\frac{\pi t}{5}\) | \(10 + 10\cos\frac{\pi t}{5}\) | depends on \([a, b]\); two over the whole trip |
| `constant` | \(10t\) | \(10\) | every \(c \in (a, b)\) |
| `custom` | cubic Hermite spline through knots at \(t = 0, 2.5, 5, 7.5, 10\) s | its derivative (continuous) | depends on the route |

**The student's route.** The ends are fixed at 0 m and 100 m; the three inner knots (default 15, 35 and 80 m) are dragged between 0 and 100 m in whole metres. Knot slopes are the harmonic mean of the neighbouring secant slopes when these share a sign, and 0 at a turning knot (Fritsch–Butland), so the velocity is continuous and the route does not overshoot between knots. Knots may go down, so the car can turn back and a Rolle case \(s(a) = s(b)\) can be built.

**Mark and check** judges the marked time \(t\) against the average velocity \(\bar v\) over \([a, b]\):

- *close*: \(a < t < b\) and \(|v(t) - \bar v| \le 0.1\) m/s;
- *near*: not within 0.1 m/s, but an exact \(c\) is within 0.025 s (half a time step) of \(t\) — on a steep custom route the velocity changes a lot between 0.05 s steps;
- *retry*: otherwise, including a mark at or outside \(a\) or \(b\).

**New challenge** switches to the student's route with three random inner knots from 5, 10, …, 95 m (sorted, so the car never turns back), redrawn until at least one knot is 15 m or more off the straight route \(25i\) m and no stretch runs straight at the average velocity, sets \([a, b] = [0, 10]\) s, and returns the clock to 0, stopped. Choosing another route ends the challenge.

**Time:** slider in 0.05 s steps; play/pause, step back or forward 0.1 s, and Slow (0.25×), Normal (1×) or Fast (2×). Play at the end of the trip starts over. Dragging the car along the road sets the time: it waits at a turning point while the pointer is past it, and takes the next leg of the trip when the pointer comes back.

## When It Applies

| Function | \(f'(x)\) | Window | Default \([a, b]\) | On the default interval |
|---|---|---|---|---|
| \(x^3 - 3x\) (default) | \(3x^2 - 3\) | \([-2.3, 2.3]\) | \([-2, 2]\) | applies; \(c = \pm 2/\sqrt{3}\) |
| \(\sin x\) | \(\cos x\) | \([-0.4, 6.7]\) | \([0, \pi]\) | applies (Rolle); \(c = \pi/2\) |
| \(\sqrt{x}\) | \(1/(2\sqrt{x})\), \(x > 0\) | \([0, 4.5]\) | \([0, 4]\) | applies: the slope is infinite only at the endpoint 0 |
| \(|x|\) | \(\operatorname{sign} x\), \(x \ne 0\) | \([-1.6, 2.6]\) | \([-1, 2]\) | fails differentiability (corner at 0) |
| \(x^{2/3}\) | \(\frac{2}{3}x^{-1/3}\), \(x \ne 0\) | \([-1.5, 8.5]\) | \([-1, 8]\) | fails differentiability (cusp at 0) |
| \(x\) for \(x < 1\), \(x + 1\) for \(x \ge 1\) | \(1\), \(x \ne 1\) | \([-0.3, 2.3]\) | \([0, 2]\) | fails continuity (jump at 1) |
| \(1/x\) | \(-1/x^2\) | \([-1.6, 1.6]\) | \([-1, 1]\) | fails continuity (pole at 0) |

The answer is judged against the current interval, so moving \(a\) or \(b\) past a break changes it:

- continuity on \([a, b]\) fails if the pole is in \([a, b]\), or the jump is in \((a, b]\) (the jump function takes its right-hand value at 1, so an interval starting at 1 is continuous);
- otherwise differentiability on \((a, b)\) fails if a corner, cusp or jump lies strictly inside;
- otherwise the theorem applies.

## Controls, ranges and defaults

| Control | Screen | Range | Default | Step |
|---|---|---|---|---|
| Route / function | Drive / When It Applies | 4 / 7 | `accelerating` / \(x^3 - 3x\) | — |
| \(a\), \(b\) | both | the window, \(b - a \ge 0.5\) | per graph | snapped to 0.05, and to \(\pi\) and \(2\pi\) for \(\sin x\); arrow keys 2.5 % of the window (Shift a quarter of that), at least 0.05, stopping at \(\pi\) and \(2\pi\) |
| Time \(t\) | Drive | \([0, 10]\) s | 0 | 0.05 s |
| \(x\) | When It Applies | the window | 0.5; after a function change \(a + 0.3(b - a)\), rounded to 0.05 | 0.05 |
| Inner knots | Drive (custom) | \([0, 100]\) m | 15, 35, 80 m | 1 m; arrow keys 4 m (Shift 1 m) |
| Car on the road | Drive | the route | — | arrow keys 0.25 s (Shift 0.05 s) |

## Finding every c

\((a, b)\) is split at any break inside it; ends where \(f'\) is undefined (such as 0 for \(\sqrt{x}\)) are nudged inward by one rounding unit. \(g(x) = f'(x) - \text{slope}\) is sampled on 2000 subintervals in all, and each sign change is refined by 50 bisection steps. Where \(|g| < 10^{-9}\) at neighbouring samples, the whole stretch is one run of \(c\) values, with its ends found by bisection (a custom route with a straight stretch at the average velocity). If the run is all of \((a, b)\), every point is a \(c\) (the constant route).

## Simplifications and assumptions

- The values of \(c\) are found numerically; a tangency where \(g\) touches zero without changing sign between samples could be missed (none of the library functions has one).
- Velocity is signed: on a route that turns back, the "speed" graph goes negative.
- When the car is dragged on a route that passes the same point twice, the time chosen is the one nearest the current time (401 samples, snapped to 0.05 s), so motion stays continuous through a reversal.
- Near the pole (and near the cusp, on the \(f'\) graph) the vertical range uses the 6th–94th percentiles of the samples plus the endpoint values and the secant slope, so the spike does not flatten the rest.

## References

- No external data. The Mean Value Theorem and Rolle's theorem as in a first calculus course, e.g. OpenStax *Calculus Volume 1*, section *The Mean Value Theorem*.

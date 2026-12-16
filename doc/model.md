# Model — Mean Value Theorem

Mean Value Theorem models the geometric and kinematic statement of the theorem across two screens: **Drive** (a car trip linking average velocity to instantaneous velocity) and **When It Applies** (testing continuity on \([a, b]\) and differentiability on \((a, b)\) across smooth functions and classic counterexamples).

## Governing Equations

For a function \(f\) continuous on \([a, b]\) and differentiable on \((a, b)\), the Mean Value Theorem guarantees at least one \(c \in (a, b)\) such that
\[
f'(c) = \frac{f(b) - f(a)}{b - a}.
\]
Both screens plot \(f\) (or position \(s(t)\)) above a synchronized derivative graph \(f'\) (or signed velocity \(v(t)\)). On the lower graph, the secant slope / average velocity appears as a horizontal dashed line over the shaded interval \([a, b]\), so every guaranteed point \(c\) appears directly as an intersection of \(f'\) with that line.

---

## 1. Drive (`Position, Velocity & Custom Routes`)

Models a car traveling along a \(100\text{ m}\) road (`tripLength = 100`) over \(10\text{ s}\) (`tripDuration = 10`), with movable time checkpoints \(a < b\) (`MINIMUM_GAP = 0.5 s`, snapped to `BOUND_STEP = 0.05 s`).

### Route Library

| Key | Formula \(s(t)\) | Signed velocity \(v(t) = s'(t)\) | Behavior on \([0, 10]\text{ s}\) |
|---|---|---|---|
| `accelerating` (default) | \(t^2\) | \(2t\) | Constant acceleration; unique match at midpoint \(c = (a + b)/2\) |
| `changing` | \(10t + \frac{50}{\pi}\sin(\frac{\pi t}{5})\) | \(10 + 10\cos(\frac{\pi t}{5})\) | Speeds up and slows down; two matches on \([0, 10]\text{ s}\) |
| `constant` | \(10t\) | \(10\) | Constant velocity; every \(c \in (a, b)\) matches (`"all"`) |
| `custom` | Fritsch–Butland cubic Hermite spline through 5 knots | Analytic piecewise-quadratic \(C^1\) derivative | Interior knots at \(t = 2.5, 5, 7.5\text{ s}\) movable in \([0, 100]\text{ m}\) |

- **Custom Hermite spline:** Fixed endpoints at \((0\text{ s}, 0\text{ m})\) and \((10\text{ s}, 100\text{ m})\) and three movable interior knots at \(t = 2.5, 5, 7.5\text{ s}\) (default `[0, 15, 35, 80, 100]` m, `KNOT_SPACING = 2.5 s`). Interior knot tangents use the Fritsch–Butland harmonic mean of neighboring secant slopes when slopes share sign and \(0\) at turning knots, ensuring continuous velocity without overshoot. Because interior knots may decrease, the car can turn back and create Rolle’s Theorem cases (\(s(a) = s(b)\)).
- **Playback (`TimeModel`):** Play/Pause (restarting at \(t = 0\) if started at \(t = 10\text{ s}\)), step forward/backward by \(0.1\text{ s}\), and playback speed multipliers Slow (\(0.25\times\)), Normal (\(1\times\)), and Fast (\(2\times\)).
- **Mark and check:** Marks the current time \(t\) and grades it against the average velocity over \([a, b]\):
  - `close`: \(t \in (a, b)\) and \(|v(t) - v_{\text{avg}}| \le 0.1\text{ m/s}\) (`MATCH_TOLERANCE = 0.1`).
  - `near`: outside the velocity tolerance, but an exact match \(c\) lies within half a time step (`MATCH_HALF_STEP = 0.025 s`) of \(t\) (handling steep custom routes where velocity changes rapidly between \(0.05\text{ s}\) steps).
  - `retry`: otherwise (including marks at or outside the endpoints \(a, b\)).
- **New challenge:** Switches to `custom`, generates a visibly curved monotonic route (three sorted interior knots in \(\{5, 10, \dots, 95\}\text{ m}\) deviating by at least \(15\text{ m}\) from the linear path \(25i\)), resets \([a, b] = [0, 10]\text{ s}\), and prompts the student to mark a matching time.

---

## 2. When It Applies (`Hypotheses & Counterexamples`)

Explores seven functions with movable endpoints \([a, b]\), contrasting functions where both hypotheses hold (including an endpoint-only vertical tangent) against continuity and differentiability failures:

| Key | Formula \(f(x)\) | Derivative \(f'(x)\) | Window | Default \([a, b]\) | Breaks & theorem status on default \([a, b]\) |
|---|---|---|---|---|---|
| `cubic` (default) | \(x^3 - 3x\) | \(3x^2 - 3\) | \([-2.3, 2.3]\) | \([-2, 2]\) | None — applies (two matches at \(c = \pm 2/\sqrt{3}\)) |
| `sine` | \(\sin x\) | \(\cos x\) | \([-0.4, 6.7]\) | \([0, \pi]\) | None — applies (Rolle’s case, \(c = \pi/2\)) |
| `root` | \(\sqrt{x}\) | \(\frac{1}{2\sqrt{x}}\) (\(x > 0\)) | \([0, 4.5]\) | \([0, 4]\) | None — applies (slope is infinite only at endpoint \(x = 0\), outside \((a, b)\)) |
| `corner` | \(|x|\) | \(\operatorname{sign}(x)\) (\(x \ne 0\)) | \([-1.6, 2.6]\) | \([-1, 2]\) | Corner at \(x = 0\) — fails differentiability when \(a < 0 < b\) |
| `cusp` | \(x^{2/3}\) | \(\frac{2}{3\sqrt[3]{x}}\) (\(x \ne 0\)) | \([-1.5, 8.5]\) | \([-1, 8]\) | Cusp at \(x = 0\) — fails differentiability when \(a < 0 < b\) |
| `jump` | \(x\;(x < 1),\; x + 1\;(x \ge 1)\) | \(1\) (\(x \ne 1\)) | \([-0.3, 2.3]\) | \([0, 2]\) | Jump at \(x = 1\) (right-continuous) — fails continuity when \(a < 1 \le b\) |
| `pole` | \(1/x\) | \(-1/x^2\) (\(x \ne 0\)) | \([-1.6, 1.6]\) | \([-1, 1]\) | Pole at \(x = 0\) — fails continuity when \(a \le 0 \le b\) |

- **Dynamic hypothesis testing (`hypothesisOn`):** Students choose **Neither** (`applies`), **Continuity** (`continuity`), or **Differentiability** (`differentiability`). The answer is checked dynamically against the current interval \([a, b]\):
  - Continuity on \([a, b]\) fails if a `pole` lies in \([a, b]\) or a right-continuous `jump` lies in \((a, b]\).
  - Otherwise, differentiability on \((a, b)\) fails if any break lies strictly inside \((a, b)\).
  - Moving \([a, b]\) clear of a break restores the hypotheses and updates the required answer.

---

## Controls, Ranges & Defaults

| Control | Screen(s) | Range | Default | Step |
|---|---|---|---|---|
| Route / Function | Drive / When It Applies | 4 routes / 7 functions | `accelerating` / `cubic` | — |
| Checkpoints \(a, b\) | Both | Graph domain, \(b - a \ge 0.5\) | Graph default `[a, b]` | \(0.05\) (keyboard: \(2.5\%\) of domain) |
| Time \(t\) / Position \(x\) | Drive / When It Applies | \([0, 10]\text{ s}\) / active domain | \(0\text{ s}\) / \(0.5\) (then \(a + 0.3(b-a)\) on graph switch) | \(0.05\) |
| Playback speed | Drive | Slow (\(0.25\times\)), Normal (\(1\times\)), Fast (\(2\times\)) | Normal | — |
| Step buttons | Drive | \([0, 10]\text{ s}\) | — | \(\pm 0.1\text{ s}\) |
| Custom knot heights | Drive (`custom`) | \([0, 100]\text{ m}\) | `[0, 15, 35, 80, 100]` m | \(1\text{ m}\) (keyboard: \(4\text{ m}\) / Shift \(1\text{ m}\)) |
| Reveal \(c\) | Both | toggle button | `false` | — |

---

## Numerical Algorithms & Simplifications

- **Finding all \(c \in (a, b)\) (`matches`):** Splits \((a, b)\) at any interior breaks, nudges split/endpoints inward by `Number.EPSILON` where \(f'\) is undefined (such as \(x = 0\) on \(\sqrt{x}\)), evaluates \(g(x) = f'(x) - \text{slope}\) across `MATCH_SAMPLES = 2000` subintervals, and refines each sign change with \(50\) iterations of bisection. If there are no interior breaks and \(|g(x)| < 10^{-9}\) at every sample, `matches` returns `"all"`.
- **Car-on-road inversion (`timeAt`):** Because a custom route can reverse direction and visit the same road position multiple times, dragging or nudging the car selects the time \(t \in [0, 10]\text{ s}\) (sampled at \(401\) points, snapped to \(0.05\text{ s}\)) minimizing \(|s(t) - d| + 0.5|t - t_{\text{now}}|\), keeping motion continuous through reversals.
- **Plot clipping near poles/cusps:** On graphs with a pole (and on the derivative plot for a pole or cusp), vertical axis limits use the 6th–94th sample quantiles plus the endpoint values and secant slope so unbounded spikes do not compress the curve.

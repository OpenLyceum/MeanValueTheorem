# Mean Value Theorem — Implementation Notes

How the two screens share one model and lesson view, synchronise the position/function plot with
the velocity/derivative plot, and gate evidence behind a student commitment. The mathematics,
routes, functions and tolerances are in [model.md](./model.md).

## Architecture

| Folder | Screen | Model | View |
|---|---|---|---|
| `src/drive/` | Drive | `DriveModel` (`MeanValueTheoremModel("drive")`) | `DriveScreenView` → `MeanValueTheoremView` |
| `src/when-it-applies/` | When It Applies | `WhenItAppliesModel` (`MeanValueTheoremModel("when-it-applies")`) | `WhenItAppliesScreenView` → `MeanValueTheoremView` |

- `src/common/model/MeanValueTheoremModel.ts`: route and function catalogs (`routes`, `functions`,
  `graphFor`), Fritsch–Butland monotone piecewise cubic Hermite spline with memoized knot slopes,
  `secantSlope`, `hypothesisOn`, `matches` (2000-subinterval scan + 50-step bisection, straight stretches as runs),
  `MeanValueTheoremModel` (`explored`, `predictionResult`, `moveKnot`, `moveBound`,
  `newChallenge`, `stepOnce`, `step`) and composed `TimeModel` (`0.25×` / `1×` / `2×`).
- `src/common/MeanValueTheoremView.ts`: shared `LessonView` subclass building the route/function
  combo box, `TimeControlNode` (Drive), dynamic-range `x` slider (When It Applies), upper `f`
  `Plot` (`610 × 225`), lower `f′` `Plot` (`610 × 118`), road and car (`makeRoad`), break markers
  (`markBreaks`) and plot handles.
- `src/common/LessonView.ts` and `src/common/GatedNode.ts`: shared Calculus I lesson shell and
  predict-then-reveal evidence gate, kept in sync across `LimitExplorer`, `MeanValueTheorem`,
  `RiemannSumBuilder`, `RelatedRates` and `SlopeFields`.

## Key design decisions

- **`LessonView.ts` and `GatedNode.ts` stay aligned across the Calculus I sims.** `LessonView`
  accepts a configurable `plotHeight` (`MAIN_PLOT_HEIGHT = 225`) specifically so this sim can fit
  the lower `f′` `Plot` (`SPEED_PLOT_HEIGHT = 118`) and road graphic underneath. Propagate edits to
  either shared file across all five sims.
- **Predict before revealing (`model.explored` + `GatedNode`).** The lower velocity/`f′` plot and
  the **Reveal** button stay hidden (both visually and in the PDOM) behind a same-size dashed
  placeholder until the student marks a time on Drive or picks a hypothesis on When It Applies.
  Once opened, `explored` stays true while `[a, b]` is dragged so the student can test neighboring
  intervals; changing the route/function or starting a new challenge closes the gate again.
- **`predictFirst` can open the gate up front.** `model.evidenceShownProperty` is `explored`, or-ed
  with the inverse of the predict-first preference when the screen passes the preferences model in.
  The view gates the lower plot and **Reveal** on it, not on `explored`. Turning the preference back
  on closes an unexplored gate live and clears `reveal`, since the c values sit behind it.
- **Two grading tolerances on Drive (`MATCH_TOLERANCE = 0.1`, `MATCH_HALF_STEP = 0.025`).** On a
  steep custom spline `v(t)` can jump by more than `0.1 m/s` across a single `0.05 s` slider step,
  so a mark within half a time step (`0.025 s`) of an exact `c` still earns a `near` verdict when
  `|v(t) − v̄| > 0.1`.
- **Interval-dependent hypothesis grading (`hypothesisOn`).** Continuity and differentiability are
  checked on the *current* `[a, b]` rather than hard-coded per function: moving `[a, b]` clear of
  a jump, pole, corner or cusp turns the function into a valid MVT case (and `[1, b]` on the
  right-continuous jump function is continuous).
- **Continuous car dragging across reversals (`carDrag.ts`).** A route that turns back passes the
  same place more than once, so distance alone does not give the time. `createCarDrag` splits the
  trip into legs at the turning knots and tracks the leg the car is on: past a turning point the car
  waits there, and it takes the next leg when the pointer comes back. The arrow keys step time
  instead, which passes through a reversal unaided.
- **Spoken moves.** Checkpoints, route points and the car announce their new value and the average
  (or instantaneous) velocity `MOVE_RESPONSE_DELAY` after they come to rest. Moving a checkpoint also
  says when it cleared a mark or an answer.

## Query parameters and preferences

Declared in `src/preferences/meanValueTheoremQueryParameters.ts`; the live copy is a Property on
`MeanValueTheoremPreferencesModel`, with its control in Preferences → Simulation. `main.ts` passes
the one preferences model to both screens, which hand it to their models.

| Parameter | Type | Default | Effect |
|---|---|---|---|
| `predictFirst` | boolean | `true` | The speed (or `f′`) graph and **Reveal** wait for a marked time or a hypothesis answer. `?predictFirst=false` opens them from the start for a lecture demo or review; marking and answering still give feedback. Live. |

## Rendering

- **Vertically aligned dual plots.** Both `Plot` instances share the horizontal domain
  `[low − pad, high + pad]` and tick positions so `[a, b]`, the cursor at `t` or `x`, and revealed
  `c` markers line up between `f` and `f′`.
- **Discontinuity splitting and outlier clamping.** `pieces()` breaks a 600-sample curve at
  `null`/non-finite values, declared `Break` points (for `f`, only jumps and poles, since it is
  continuous at a corner or cusp), or jumps exceeding `60 %` of the vertical
  span; `markBreaks()` adds dashed pole asymptotes and open/filled jump dots. Near poles and cusps,
  vertical bounds use the 6th–94th sample percentiles (expanded to include endpoint values and the
  secant slope) so spikes do not flatten the rest of the curve.

## Accessibility

| Screen | Pointer | Keyboard |
|---|---|---|
| Drive | Drag on plot or `pointHandle` to scrub `t`; drag checkpoints `a`, `b`; drag 3 custom inner knots; drag car on road | Checkpoints `a`, `b` (`2.5 %` window, Shift quarter); custom knots (`4 m`, Shift `1 m`); focusable car (`0.25 s`, Shift `0.05 s`, documented by `CarKeyboardHelpSection`); Time slider, `TimeControlNode`, Mark & check, New challenge, Reveal |
| When It Applies | Drag on plot or `pointHandle` to move `x`; drag checkpoints `a`, `b` | Checkpoints `a`, `b`; dynamic-domain `x` slider (`enabledRangeProperty`); `Neither` / `Continuity` / `Differentiability` and Reveal buttons |

`MeanValueTheoremScreenSummaryContent` announces live state and verdict feedback; `GatedNode`
removes gated evidence from the PDOM until unlocked.

## Testing

- `tests/routes.test.ts` — analytic `f′` vs finite differences, `matches` (two-root cubic, Rolle's
  case, constant `"all"`, endpoint-only infinite slope on `√x`), interval-dependent `hypothesisOn`,
  Fritsch–Butland spline continuity/no-overshoot, straight stretches, the `near` verdict,
  checkpoint snapping and key steps, `newChallenge` and `explored` gating, and the
  gate with `predictFirst` off and switched back on.
- `tests/carDrag.test.ts` — dragging the car through reversals, both ways.
- `tests/TimeModel.test.ts` — playback, speed multipliers, `advance`, `reset` and `dispose`.
- `tests/memory-leak.test.ts` — WeakRef/GC disposal for `MeanValueTheoremModel`, `TimeModel`,
  `DriveModel` and `WhenItAppliesModel` (verifying `point === timer.timeProperty` on Drive is not
  double-disposed), and no listener growth on the long-lived `predictFirstProperty`.
- `tests/browser/car-keyboard.spec.ts` and `tests/browser/when-it-applies.spec.ts`
  (`npm run test:browser`, enabled in CI) — car keyboard path and reversal, preferences focus,
  interval-aware hypothesis feedback, Shift+arrow steps, spoken handle moves, plot drawing order, and
  the French and Spanish readouts.

# AGENTS.md — Mean Value Theorem

Sim-specific context for AI assistants. General SceneryStack guidance: [OpenLyceum/.github/AGENTS.md](https://github.com/OpenLyceum/.github/blob/main/AGENTS.md).

## Project

Mean Value Theorem (`mean-value-theorem`) connects the secant over [a, b] with tangents inside it.

- **Drive:** a car's position against time, chosen from the route list: steady acceleration, speed-up and slow-down, constant speed, or the student's route.
  - Drag the checkpoints a and b. They take the arrow keys.
  - The time slider, the time control (play/pause, step back and forward by 0.1 s, slow/normal/fast) or the car on its road set the moment. Play at the end of the trip starts over.
  - A speed graph under the position graph draws the average speed as a level line over [a, b]; every c is where the speed curve meets it.
  - "Mark and check" judges a marked time, and "New challenge" builds a curved route.
  - The student's route may turn back, so a Rolle case (s(a) = s(b)) can be built.
- **When It Applies:** functions with a draggable [a, b].
  - Both hypotheses hold for x³ − 3x (two c values), sin x on [0, π] (Rolle) and √x (infinite slope only at the endpoint).
  - The rest each break one hypothesis: |x| (corner), x^(2/3) (cusp), a jump, and 1/x (pole).
  - The student answers which hypothesis fails: Neither, Continuity or Differentiability. The answer is judged against `hypothesisOn(graph, a, b)`, so moving a or b across a break changes it.

## Key files

| File | Purpose |
|---|---|
| `src/common/model/MeanValueTheoremModel.ts` | `Graph` library (f, f′, window, default [a, b], breaks), `secantSlope`, `hypothesisOn`, `matches` (every c, by sign changes of f′ − slope, with straight stretches returned as `{ from, to }` runs), the custom Hermite route, model state |
| `src/common/model/carDrag.ts` | Turns the pointer's distance along the road into a time, one leg at a time, so the car can be dragged through a reversal |
| `src/common/MeanValueTheoremView.ts` | Both screens: combo box, readouts, hypothesis buttons, main and f′ plots, road and car, handles |
| `src/preferences/meanValueTheoremQueryParameters.ts` | Sim query parameters (`predictFirst`), the initial values of the Preferences → Simulation Properties |
| `src/common/LessonView.ts` | Canonical Calculus I scaffold, kept identical with Limit Explorer, Riemann Sum Builder and Related Rates apart from the sim prefix. Its `Plot` takes a size, so this sim adds the f′ graph as a second `Plot`. |
| `tests/routes.test.ts` | f′ against f, c values (two-root cubic, Rolle, constant), failing hypotheses, checkpoints, the custom route, the challenge |
| `tests/carDrag.test.ts` | Dragging the car through a reversal |
| `tests/browser/*.spec.ts` | Car keyboard path, preferences focus, hypothesis feedback following the interval, Shift+arrow steps, spoken handle moves, French and Spanish text |

## Predict, then reveal

The lower speed (or f′) graph and Reveal open once the student commits: a marked time on Drive, an answer on When It Applies (`model.explored`). They stay open while a and b move, until the function changes or a new challenge starts.

The `predictFirst` query parameter (default `true`) seeds `MeanValueTheoremPreferencesModel.predictFirstProperty`, a Preferences → Simulation checkbox. The view gates on `model.evidenceShownProperty` (`explored`, or always open when the preference is off), not on `explored` directly. Both screens take the preferences model as their first argument and pass it to their models.

`src/common/GatedNode.ts` (hides the evidence, on screen and in the PDOM, behind a dashed placeholder of the same size) is shared by the math sims. Keep the copies identical apart from the Colors import, and copy a fix to every sim that has it.

## Compliance carve-outs

- `.github/workflows/ci.yml` enables Baton's browser regression job for the Chromium pilot.

## Testing

`tests/routes.test.ts` covers derivatives, `matches`, interval-aware `hypothesisOn`, custom Hermite splines and challenges; `tests/browser/*.spec.ts` (`npm run test:browser`, run in CI) covers car keyboard control and hypothesis feedback; `tests/memory-leak.test.ts` covers disposal. Details in [`doc/implementation-notes.md`](doc/implementation-notes.md).

## Accessibility

Follow [Baton/ACCESSIBILITY.md](https://github.com/OpenLyceum/Baton/blob/main/ACCESSIBILITY.md): PDOM names, per-screen `*ScreenSummaryContent`, and keyboard-help content. Document any intentional deviations under Compliance carve-outs.

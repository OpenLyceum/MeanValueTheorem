# Implementation Notes — Mean Value Theorem

## Architecture & File Map

The simulation follows the standard SceneryStack bootstrap chain (`src/main.ts` imports `src/brand.ts` → `src/splash.ts` → `src/assert.ts` → `src/init.ts` first) and registers two screens sharing `MeanValueTheoremModel` and `MeanValueTheoremView`:

| Screen package | Model | View | Keyboard help |
|---|---|---|---|
| `src/drive/` | `DriveModel.ts` | `DriveScreenView.ts` | `DriveKeyboardHelpContent.ts` |
| `src/when-it-applies/` | `WhenItAppliesModel.ts` | `WhenItAppliesScreenView.ts` | `WhenItAppliesKeyboardHelpContent.ts` |

Each screen directory also contains its `*Screen.ts` entry point (`DriveScreen.ts`, `WhenItAppliesScreen.ts`).

### Core & Shared Modules

- `src/MeanValueTheoremConstants.ts`: Hoisted layout dimensions (`SCREEN_VIEW_MARGIN`, `PANEL_CORNER_RADIUS`, `LAYOUT`, `MAIN_PLOT_HEIGHT = 225`, `SPEED_PLOT_HEIGHT = 118`, `ROAD_WIDTH = 596`) and model/numerics constants (`tripDuration = 10`, `tripLength = 100`, `MATCH_TOLERANCE = 0.1`, `MATCH_HALF_STEP = 0.025`, `MATCH_SAMPLES = 2000`, `MINIMUM_GAP = 0.5`, `BOUND_STEP = 0.05`, `knotTimes`, `KNOT_SPACING = 2.5`, `DEFAULT_KNOTS`).
- `src/MeanValueTheoremColors.ts`: `ProfileColorProperty` color definitions supporting default and Projector Mode profiles.
- `src/MeanValueTheoremNamespace.ts`: Simulation namespace registration.
- `src/common/TimeModel.ts`: Template-owned composable playback model (`isPlayingProperty`, `timeProperty`, `timeSpeedProperty`, `timeSpeeds`, `step`, `advance`, `reset`, `dispose`) composed into `MeanValueTheoremModel` with Slow (\(0.25\times\)), Normal (\(1\times\)), and Fast (\(2\times\)) multipliers.
- `src/common/model/MeanValueTheoremModel.ts`: Route and function library (`routes`, `functions`, `graphFor`), Fritsch–Butland Hermite spline (with memoized knot tangents), `secantSlope`, `hypothesisOn`, `matches`, and `MeanValueTheoremModel` (`predictionResult`, `moveKnot`, `moveBound`, `newChallenge`, `stepOnce`, `step`).
- `src/common/MeanValueTheoremView.ts`: Shared `LessonView` subclass building both screens—combo box, `TimeControlNode` (Drive), dynamic `enabledRangeProperty` `x` slider (When It Applies), primary `Plot` (`MAIN_PLOT_HEIGHT = 225`) + secondary derivative `Plot` (`SPEED_PLOT_HEIGHT = 118`), interactive road and car (`makeRoad`), break markers (`markBreaks`), and plot handles.
- `src/common/LessonView.ts`: Canonical Calculus I lesson scaffold kept identical (apart from sim prefix imports) across `LimitExplorer`, `MeanValueTheorem`, `RiemannSumBuilder`, `RelatedRates`, and `SlopeFields`. Note `LessonView` accepts `plotHeight` so `MeanValueTheoremView` can stack the `f′` `Plot` and road graphic inside the `notes` area underneath the main graph.
- `src/common/MeanValueTheoremScreenSummaryContent.ts`: Shared `ScreenSummaryContent` subclass used by `LessonView`.
- `src/common/CarKeyboardHelpSection.ts`: Custom `KeyboardHelpSection` documenting left/right and Shift+left/right car movement, included in both `*KeyboardHelpContent.ts` files.
- `src/common/MeanValueTheoremButtonOptions.ts`, `src/common/MeanValueTheoremPanel.ts`, `src/common/MeanValueTheoremScreenIcons.ts`: Shared button/time-control styling, panel wrapper, and screen icons.

## Rendering & Layout Details

- **Dual synchronized plots:** The main graph (`this.plot`, `610 × 225`) and derivative/velocity graph (`this.speedPlot`, `610 × 118`) share the same horizontal domain (`[low - pad, high + pad]`) and tick positions so checkpoints `[a, b]`, the vertical cursor line at `t`/`x`, and revealed `c` points align vertically.
- **Discontinuity rendering:** `pieces()` splits sampled curves (`600` intervals) whenever `g(x)` is `null`/non-finite, crosses a declared `Break`, or jumps by more than `0.6` of the vertical span. `markBreaks()` adds dashed vertical asymptotes at poles and open/filled endpoint dots at jumps.
- **Dynamic slider domain (When It Applies):** A single `HSlider` spans `[-2.5, 8.5]` while `enabledRangeProperty` (a `DerivedProperty` on `model.graph`) restricts the thumb to the active function’s exact `domain`.

## Interactive Handles & Keyboard Navigation

| Screen | Direct pointer interaction | Keyboard interaction |
|---|---|---|
| **Drive** | Drag on the main plot or drag the tangent `pointHandle` to scrub `t`; drag checkpoints `a` and `b` (`boundHandles`); on `custom`, drag the 3 interior knot handles vertically; drag the car along the road graphic | Tab to checkpoints `a`/`b` (`leftRight`, `2.5%` domain step / Shift quarter), custom knot handles (`upDown`, `4 m` / Shift `1 m`), or the focusable car (`KeyboardDragListener`, `4 m` / Shift `1 m`); use Time slider, `TimeControlNode` (Play/Pause, `±0.1 s` step buttons, speed radio buttons), Mark & check, New challenge, and Reveal buttons |
| **When It Applies** | Drag on the main plot or drag `pointHandle` to move `x`; drag checkpoints `a` and `b` (`boundHandles`) | Tab to checkpoints `a`/`b` (`leftRight`) or use the `x` slider, hypothesis quiz buttons (`Neither`, `Continuity`, `Differentiability`), and Reveal button |

## Accessibility, Localization & Preferences

- **PDOM order:** `LessonView.finish()` sets `pdomOrder: [this.plot, controls, notes, resetButton]` on an inner wrapper `Node` rather than directly on `ScreenView`.
- **Summaries & keyboard help:** Live screen descriptions flow through `MeanValueTheoremScreenSummaryContent`. Both screens pair with dedicated `*KeyboardHelpContent.ts` classes incorporating `CarKeyboardHelpSection` (plus `TimeControlsKeyboardHelpSection` and `MoveDraggableItemsKeyboardHelpSection` on Drive).
- **Localization:** Dynamic locale switching via `src/i18n/StringManager.ts` and `src/i18n/strings_en.json`, `src/i18n/strings_es.json`, and `src/i18n/strings_fr.json`.
- **Preferences & query parameters:** `src/main.ts` enables Projector Mode, Interactive Highlights, and Dynamic Locale. Simulation-specific scaffolding lives in `src/preferences/MeanValueTheoremPreferencesModel.ts`, `src/preferences/MeanValueTheoremPreferencesNode.ts`, and `src/preferences/meanValueTheoremQueryParameters.ts` (currently no custom preferences or public query parameters).

## Disposal & Memory Management

- `MeanValueTheoremModel.dispose()` disposes its composed `TimeModel` (`timer`) and all Axon properties (avoiding double-disposal of `point` on Drive, where `point === timer.timeProperty`).
- On the road graphic (`makeRoad`), `vehicle` removes and disposes its `DragListener`, `KeyboardDragListener`, and positioning `Multilink`.
- `Plot.clear()` disposes redrawn nodes; `PlotHandle.dispose()` removes and disposes its input listeners. (Compliance carve-out in `AGENTS.md`: `PlotHandle` is file-private inside `LessonView.ts`.)

## Tooling & Testing

- **Runtime & stack:** Node `>=26`, TypeScript 7, Biome, Vite 8, SceneryStack 3, Knip (`npm run check:unused`), and dependency-cruiser (`npm run check:architecture`).
- **Unit & model tests (Vitest + happy-dom):**
  - `tests/setup.ts`: test environment setup.
  - `tests/routes.test.ts`: verifies analytic derivatives against finite differences, `matches` (two-root cubic, Rolle’s case, constant `"all"`, endpoint-only infinite slope on `√x`), dynamic `hypothesisOn` across movable checkpoints, custom Hermite route continuity/no-overshoot, and challenge generation.
  - `tests/TimeModel.test.ts`: unit tests for `TimeModel` playback, speed multipliers, `advance`, `reset`, and `dispose`.
  - `tests/memory-leak.test.ts` (with `tests/helpers/memoryLeak.ts`): verifies GC reclamation and disposal idempotency for `MeanValueTheoremModel`, `TimeModel`, `DriveModel`, and `WhenItAppliesModel`, plus explicit verification that screen models dispose their owned `timer`.
- **Policy & architecture tests:** `tests/architecture.node-test.ts` and `tests/biome-plugins.node-test.ts` (`npm run test:architecture`).
- **Browser, soak & fuzz tests (Playwright / Vitest):**
  - `tests/browser/car-keyboard.spec.ts` and `tests/browser/when-it-applies.spec.ts` (`npm run test:browser`, enabled in CI for the Chromium browser regression pilot): verifies car keyboard interaction, preferences focus, and dynamic hypothesis feedback as `[a, b]` moves.
  - `tests/soak/headless.soak.ts` (with `tests/helpers/headlessSoak.ts`) and `tests/soak/browser.spec.ts` (`npm run test:soak`).
  - `tests/fuzz/fuzz.spec.ts` (`npm run test:fuzz`, `test:fuzz:quick`, `test:fuzz:long`).

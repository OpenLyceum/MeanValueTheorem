/**
 * MeanValueTheoremScreenSummaryContent.ts
 *
 * The accessible screen summary shared by every lesson screen through LessonView.
 * Each lesson supplies its own play-area, control-area and hint strings plus a live
 * current-details Property built from its model, so the summary is one class rather
 * than a file per screen. Keep it identical across the Calculus sims apart from the
 * sim prefix, like LessonView.
 */
import type { ReadOnlyProperty } from "scenerystack/axon";
import { ScreenSummaryContent } from "scenerystack/sim";

export type MeanValueTheoremScreenSummaryOptions = {
  playDescription: ReadOnlyProperty<string>;
  controlDescription: ReadOnlyProperty<string>;
  details: ReadOnlyProperty<string>;
  hint: ReadOnlyProperty<string>;
};

export class MeanValueTheoremScreenSummaryContent extends ScreenSummaryContent {
  public constructor(options: MeanValueTheoremScreenSummaryOptions) {
    super({
      playAreaContent: options.playDescription,
      controlAreaContent: options.controlDescription,
      currentDetailsContent: options.details,
      interactionHintContent: options.hint,
    });
  }
}

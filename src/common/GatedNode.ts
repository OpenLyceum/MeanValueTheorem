/**
 * GatedNode.ts
 *
 * Predict, then reveal: the view half of model/Prediction.ts. Shared by the math
 * sims; keep the copies identical apart from the sim prefix in the Colors import.
 *
 * Wraps evidence that would settle the student's prediction (a table of values,
 * an exact value, a graph). Until `revealedProperty` is true the evidence is
 * hidden, from the screen and from the PDOM, and a dashed box of the same size
 * says what to do to see it, so the layout does not jump when it appears.
 */

import type { TReadOnlyProperty } from "scenerystack/axon";
import { Bounds2 } from "scenerystack/dot";
import { Node, Rectangle, RichText } from "scenerystack/scenery";
import Colors from "../MeanValueTheoremColors.js";

const MIN_WIDTH = 240;
const MIN_HEIGHT = 36;
const PADDING = 8;

export class GatedNode extends Node {
  private readonly disposeGatedNode: () => void;

  /**
   * @param evidence - what stays hidden until the student predicts; laid out by the caller
   * @param revealedProperty - true once the student has committed to a prediction
   * @param message - shown (and read) in place of the evidence
   * @param area - fixed placeholder area in this node's frame, for evidence that is redrawn
   *   (and may be empty) while hidden, such as a graph drawn into a layer
   */
  public constructor(
    evidence: Node,
    revealedProperty: TReadOnlyProperty<boolean>,
    message: TReadOnlyProperty<string>,
    area?: Bounds2,
  ) {
    const box = new Rectangle(0, 0, MIN_WIDTH, MIN_HEIGHT, 6, 6, {
      stroke: Colors.textColorProperty,
      lineDash: [5, 4],
      lineWidth: 1,
      opacity: 0.6,
      pickable: false,
    });
    const label = new RichText(message, {
      font: "italic 14px sans-serif",
      align: "center",
      fill: Colors.textColorProperty,
      pickable: false,
    });
    const placeholder = new Node({
      children: [box, label],
      tagName: "p",
      innerContent: message,
    });
    super({ children: [evidence, placeholder] });

    const resize = () => {
      const bounds =
        area !== undefined
          ? area
          : evidence.bounds.isFinite() && evidence.bounds.width > 0
            ? evidence.bounds
            : new Bounds2(0, 0, MIN_WIDTH, MIN_HEIGHT);
      const width = Math.max(MIN_WIDTH, bounds.width);
      label.lineWrap = width - 2 * PADDING;
      // Short evidence still gets a box tall enough for the whole message.
      const height = Math.max(MIN_HEIGHT, bounds.height, label.height + 2 * PADDING);
      box.setRect(bounds.minX, bounds.minY, width, height);
      label.center = box.center;
    };
    const show = (revealed: boolean) => {
      evidence.visible = revealed;
      placeholder.visible = !revealed;
      resize();
    };
    evidence.boundsProperty.lazyLink(resize);
    label.boundsProperty.lazyLink(() => {
      label.center = box.center;
    });
    revealedProperty.link(show);
    this.disposeGatedNode = () => {
      revealedProperty.unlink(show);
      evidence.boundsProperty.unlink(resize);
      placeholder.dispose();
      label.dispose();
      box.dispose();
    };
  }

  public override dispose(): void {
    this.disposeGatedNode();
    super.dispose();
  }
}

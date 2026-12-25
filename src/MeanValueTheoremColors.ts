/**
 * MeanValueTheoremColors.ts
 *
 * Defines all dynamic colors for the simulation using ProfileColorProperty.
 *
 * Each color has two profiles:
 *   - "default"   — used in standard (dark) mode
 *   - "projector" — used when the user enables Projector Mode in Preferences
 *
 * SceneryStack switches profiles automatically; no manual toggling is needed.
 *
 * ── Usage ─────────────────────────────────────────────────────────────────────
 * Import MeanValueTheoremColors and pass properties directly to Node's fillProperty or
 * strokeProperty options:
 *
 *   import MeanValueTheoremColors from "../../MeanValueTheoremColors.js";
 *
 *   new Rectangle( 0, 0, 100, 50, {
 *     fillProperty: MeanValueTheoremColors.backgroundColorProperty,
 *   });
 *
 * ── How to add a color ────────────────────────────────────────────────────────
 * Add a new ProfileColorProperty entry to the MeanValueTheoremColors object below.
 * Always provide both "default" and "projector" values.
 */
import { ProfileColorProperty } from "scenerystack/scenery";
import MeanValueTheoremNamespace from "./MeanValueTheoremNamespace.js";

const MeanValueTheoremColors = {
  secondaryColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "secondary", {
    default: "#fdbb74",
    projector: "#9a3412",
  }),
  tertiaryColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "tertiary", {
    default: "#9ee5ba",
    projector: "#166534",
  }),
  quaternaryColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "quaternary", {
    default: "#d7adfa",
    projector: "#6b21a8",
  }),
  /** Band over [a, b] on the lower graph. Translucent, so the grid, axis and title show through. */
  positiveFillColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "positiveFill", {
    default: "rgba(79, 195, 247, 0.22)",
    projector: "rgba(0, 130, 200, 0.18)",
  }),
  negativeFillColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "negativeFill", {
    default: "#594152",
    projector: "#f4d4df",
  }),
  /**
   * Background color for the simulation screen.
   * Deep navy in default mode; white in projector mode.
   */
  backgroundColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "background", {
    default: "#1a1a2e",
    projector: "#ffffff",
  }),

  /**
   * Primary accent color for highlights, selected items, and key UI elements.
   * Sky blue in default mode; dark navy in projector mode.
   */
  accentColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "accent", {
    default: "#4fc3f7",
    projector: "#1a1a2e",
  }),

  /**
   * Background fill for control panels and dialogs.
   * Deep blue in default mode; light gray in projector mode.
   */
  panelBackgroundColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "panelBackground", {
    default: "#16213e",
    projector: "#f5f5f5",
  }),

  /**
   * Border/stroke color for control panels and dialogs.
   * Teal-navy in default mode; medium gray in projector mode.
   */
  panelBorderColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "panelBorder", {
    default: "#0f3460",
    projector: "#999999",
  }),

  /**
   * Text color for labels, readouts, and general UI text.
   * Near-white in default mode; near-black in projector mode.
   */
  textColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "text", {
    default: "#e0e0e0",
    projector: "#1a1a1a",
  }),

  // ── Light control surfaces ───────────────────────────────────────────────────
  // White chrome (combo boxes, flat push buttons, editable input fields) stays light
  // in both profiles; its text stays dark. Same values in default and projector mode,
  // but defined here so every color lives in one themeable place.

  /** Fill of light control surfaces: combo-box button/list, editable input fields. */
  controlSurfaceColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "controlSurface", {
    default: "#ffffff",
    projector: "#ffffff",
  }),

  /** Fill of a disabled control surface (grayed-out editable input field). */
  controlSurfaceDisabledColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "controlSurfaceDisabled", {
    default: "#cccccc",
    projector: "#cccccc",
  }),

  /** Text on light control surfaces: combo items, flat-button labels, field values, preferences. */
  controlSurfaceTextColorProperty: new ProfileColorProperty(MeanValueTheoremNamespace, "controlSurfaceText", {
    default: "#1a1a1a",
    projector: "#1a1a1a",
  }),
};

export default MeanValueTheoremColors;

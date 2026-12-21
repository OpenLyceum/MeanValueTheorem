/**
 * Memory-leak regression suite (fleet standard).
 *
 * List every model/view object that links Properties, adds listeners, or owns child
 * nodes, with a factory that builds a fresh instance. The shared harness in
 * tests/helpers/memoryLeak.ts (template-owned) checks that each one is garbage
 * collected after dispose() and leaves no survivors across repeated cycles
 * (idempotentDispose: true also checks a second dispose()). Add sim-specific leak
 * tests below using forceGC().
 */

import { BooleanProperty, StringProperty } from "scenerystack/axon";
import { Rectangle } from "scenerystack/scenery";
import { describe, expect, it, vi } from "vitest";
import { GatedNode } from "../src/common/GatedNode.js";
import { Plot } from "../src/common/LessonView.js";
import { MeanValueTheoremModel } from "../src/common/model/MeanValueTheoremModel.js";
import { TimeModel } from "../src/common/TimeModel.js";
import { DriveModel } from "../src/drive/model/DriveModel.js";
import MeanValueTheoremColors from "../src/MeanValueTheoremColors.js";
import { MeanValueTheoremPreferencesModel } from "../src/preferences/MeanValueTheoremPreferencesModel.js";
import { WhenItAppliesModel } from "../src/when-it-applies/model/WhenItAppliesModel.js";
import { describeDisposalLeaks, expectNoListenerGrowth } from "./helpers/memoryLeak.js";

/** Outlive every GatedNode instance, as scene and localized Properties do in the sim. */
const gatedRevealedProperty = new BooleanProperty(false);
const gatedMessageProperty = new StringProperty("Commit to a prediction first.");
const gatedEvidenceNode = new Rectangle(0, 0, 120, 40);
/** Outlives every screen model, as the sim's single preferences model does. */
const preferences = new MeanValueTheoremPreferencesModel();

describeDisposalLeaks([
  { name: "MeanValueTheoremModel", create: () => new MeanValueTheoremModel("drive") },
  { name: "TimeModel", create: () => new TimeModel(), idempotentDispose: true },
  { name: "DriveModel", create: () => new DriveModel() },
  { name: "WhenItAppliesModel", create: () => new WhenItAppliesModel() },
  {
    name: "DriveModel with preferences",
    create: () => new DriveModel(preferences),
    keepAlive: () => [preferences],
  },
  // PlotHandle is file-private in LessonView: Plot.handle() builds it (with the keyboard
  // drag path) and dispose() detaches it from the plot.
  {
    name: "PlotHandle (via Plot.handle)",
    create: () =>
      new Plot(200, 150).handle({
        drag: () => undefined,
        keyboard: { name: new StringProperty("handle"), step: () => undefined },
      }),
  },
  {
    name: "GatedNode",
    create: () => new GatedNode(gatedEvidenceNode, gatedRevealedProperty, gatedMessageProperty),
    keepAlive: () => [gatedEvidenceNode, gatedRevealedProperty, gatedMessageProperty],
  },
]);

describe("GatedNode listener cleanup", () => {
  it("disposes internal placeholder, label, and border listeners on shared Properties", async () => {
    await expectNoListenerGrowth(
      [
        gatedRevealedProperty,
        gatedMessageProperty,
        MeanValueTheoremColors.textColorProperty,
        gatedEvidenceNode.boundsProperty,
      ],
      () => {
        const node = new GatedNode(gatedEvidenceNode, gatedRevealedProperty, gatedMessageProperty);
        node.dispose();
      },
    );
  });
});

describe("composed TimeModel disposal", () => {
  it("screen models dispose their owned timer", () => {
    {
      const model = new DriveModel();
      const spy = vi.spyOn(model.timer, "dispose");
      model.dispose();
      expect(spy).toHaveBeenCalledOnce();
    }
    {
      const model = new WhenItAppliesModel();
      const spy = vi.spyOn(model.timer, "dispose");
      model.dispose();
      expect(spy).toHaveBeenCalledOnce();
    }
  });
});

describe("Preferences listener cleanup", () => {
  it("unlinks the gate from the long-lived predictFirst preference", async () => {
    await expectNoListenerGrowth([preferences.predictFirstProperty], () => {
      new WhenItAppliesModel(preferences).dispose();
    });
  });
});

/**
 * MeanValueTheoremPreferencesModel.ts
 *
 * Model for the simulation-specific preferences shown in Preferences →
 * Simulation. Each preference Property takes its initial value from the
 * corresponding query parameter in meanValueTheoremQueryParameters.
 *
 * The sim's one preference is whether the speed (or f′) graph and Reveal wait
 * for the student to commit first.
 */
import { BooleanProperty } from "scenerystack/axon";
import type { Tandem } from "scenerystack/tandem";
import MeanValueTheoremNamespace from "../MeanValueTheoremNamespace.js";
import meanValueTheoremQueryParameters from "./meanValueTheoremQueryParameters.js";

export class MeanValueTheoremPreferencesModel {
  /** Whether gated evidence waits for the student's prediction. */
  public readonly predictFirstProperty: BooleanProperty;

  public constructor(tandem?: Tandem) {
    this.predictFirstProperty = new BooleanProperty(
      meanValueTheoremQueryParameters.predictFirst,
      tandem ? { tandem: tandem.createTandem("predictFirstProperty") } : undefined,
    );
  }

  public reset(): void {
    this.predictFirstProperty.reset();
  }
}

MeanValueTheoremNamespace.register("MeanValueTheoremPreferencesModel", MeanValueTheoremPreferencesModel);

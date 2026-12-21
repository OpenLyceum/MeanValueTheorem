import { MeanValueTheoremModel } from "../../common/model/MeanValueTheoremModel.js";
import type { MeanValueTheoremPreferencesModel } from "../../preferences/MeanValueTheoremPreferencesModel.js";

export class WhenItAppliesModel extends MeanValueTheoremModel {
  public constructor(preferences?: MeanValueTheoremPreferencesModel) {
    super("when-it-applies", preferences);
  }
}

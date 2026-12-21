import { MeanValueTheoremModel } from "../../common/model/MeanValueTheoremModel.js";
import type { MeanValueTheoremPreferencesModel } from "../../preferences/MeanValueTheoremPreferencesModel.js";

export class DriveModel extends MeanValueTheoremModel {
  public constructor(preferences?: MeanValueTheoremPreferencesModel) {
    super("drive", preferences);
  }
}

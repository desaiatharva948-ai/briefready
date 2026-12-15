import fs from "fs";
import path from "path";
import type { EvalSet } from "./types";
import { validateEvalSet } from "./validate";

/** eval/requests.json at the root of the repository. */
export const DEFAULT_EVAL_PATH = path.resolve(__dirname, "../../../eval/requests.json");

/** Reads and checks the evaluation set. Throws with every problem listed if it is not valid. */
export function loadEvalSet(file: string = DEFAULT_EVAL_PATH): EvalSet {
  const data: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
  const { errors } = validateEvalSet(data);
  if (errors.length > 0) {
    throw new Error(`Evaluation set is not valid:\n- ${errors.join("\n- ")}`);
  }
  return data as EvalSet;
}
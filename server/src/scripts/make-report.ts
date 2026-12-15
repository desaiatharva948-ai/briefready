import fs from "fs";
import path from "path";
import { RESULTS_DIR } from "../eval/results";
import type { EvalResultsFile } from "../eval/results";
import { buildMarkdown, buildSummary } from "../eval/report";
import type { FixEntry } from "../eval/report";

const root = path.resolve(__dirname, "../../..");

function readJson<T>(file: string): T | null {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as T) : null;
}

const baseline = readJson<EvalResultsFile>(path.join(RESULTS_DIR, "baseline.json"));
const after = readJson<EvalResultsFile>(path.join(RESULTS_DIR, "after.json"));
const fixes = readJson<{ fixes: FixEntry[] }>(path.join(root, "eval", "fixes.json"))?.fixes ?? [];

if (!baseline) console.warn("No eval/results/baseline.json yet. Run: npm run eval:run -- --label baseline");
if (!after) console.warn("No eval/results/after.json yet. Run: npm run eval:run -- --label after");

fs.mkdirSync(path.join(root, "docs"), { recursive: true });
fs.mkdirSync(path.join(root, "client", "public"), { recursive: true });
fs.writeFileSync(path.join(root, "docs", "EVALUATION.md"), buildMarkdown(baseline, after, fixes));
fs.writeFileSync(path.join(root, "client", "public", "evaluation.json"), JSON.stringify(buildSummary(baseline, after, fixes), null, 2) + "\n");
console.log("Wrote docs/EVALUATION.md and client/public/evaluation.json");
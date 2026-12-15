import fs from "fs";
import { DEFAULT_EVAL_PATH } from "../eval/load";
import { summarize, validateEvalSet } from "../eval/validate";
import type { EvalSet } from "../eval/types";

const file = process.argv[2] ?? DEFAULT_EVAL_PATH;
const data: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
const { errors, warnings } = validateEvalSet(data);

if (errors.length === 0) {
  const s = summarize(data as EvalSet);
  console.log(`Evaluation set: ${s.total} requests (${s.bySplit.dev ?? 0} dev, ${s.bySplit.holdout ?? 0} holdout)`);
  console.log("By kind:    ", JSON.stringify(s.byKind));
  console.log("By language:", JSON.stringify(s.byLanguage));
  console.log(`Expected items: ${s.expectedItems} (${s.borderlineItems} borderline)`);
  console.log(`Source: ${s.written} written, ${s.collected} collected. Reviewed: ${s.reviewed} of ${s.total}.`);
}
for (const w of warnings) console.warn("WARNING:", w);
if (errors.length > 0) {
  console.error(`\n${errors.length} problem(s):`);
  for (const e of errors) console.error("-", e);
  process.exit(1);
}
console.log("\nOK: every label is consistent with its text.");
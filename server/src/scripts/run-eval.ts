import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import { config } from "../config";
import { createProvider } from "../llm/gemini";
import { buildSystemPrompt } from "../pipeline/prompt";
import { loadEvalSet } from "../eval/load";
import { CachingProvider } from "../eval/cachingProvider";
import type { Cache } from "../eval/cachingProvider";
import { runEvaluation } from "../eval/runner";
import { buildResultsFile, RESULTS_DIR } from "../eval/results";
import { fmtPct } from "../eval/report";
import type { Metrics } from "../eval/metrics";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const label = arg("label");
  if (!label || !/^[a-z0-9-]+$/i.test(label)) {
    console.error('Give the run a name, for example: npm run eval:run -- --label baseline');
    process.exit(1);
  }
  if (!config.geminiApiKey) {
    console.error("GEMINI_API_KEY is not set in server/.env. The evaluation needs the real AI.");
    process.exit(1);
  }

  const delayMs = Number(arg("delay") ?? 6500);
  const limit = arg("limit") ? Number(arg("limit")) : undefined;
  const useCache = !process.argv.includes("--no-cache");

  const all = loadEvalSet().requests;
  const requests = limit ? all.slice(0, limit) : all;
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const cacheFile = path.join(RESULTS_DIR, "ai-cache.json");
  const cache: Cache = useCache && fs.existsSync(cacheFile) ? (JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Cache) : {};

  const provider = new CachingProvider(createProvider(), cache, {
    model: config.geminiModel,
    delayMs,
    onSave: (c) => {
      if (useCache) fs.writeFileSync(cacheFile, JSON.stringify(c, null, 1));
    },
  });

  console.log(`Running ${requests.length} requests with ${config.geminiModel} (label "${label}")`);
  console.log(`Answers already in the cache are reused. New calls wait ${delayMs} ms between each.\n`);

  const records = await runEvaluation(requests, provider, {
    onProgress: (done, total, req) => console.log(`  ${String(done).padStart(2)}/${total}  ${req.id}  (${req.kind})`),
  });

  const promptHash = createHash("sha256").update(buildSystemPrompt()).digest("hex").slice(0, 8);
  const file = buildResultsFile({ label, model: config.geminiModel, promptHash, records });
  const out = path.join(RESULTS_DIR, `${label}.json`);
  fs.writeFileSync(out, JSON.stringify(file, null, 2));

  console.log(`\nReal AI calls: ${provider.realCalls}. Answered from cache: ${provider.cacheHits}.`);
  const show = (name: string, m: Metrics) =>
    console.log(
      `${name.padEnd(8)} AI quotes ${fmtPct(m.aiQuoteValidity)} | shown quotes ${fmtPct(m.displayedQuoteValidity)} | ` +
        `precision ${fmtPct(m.categoryPrecision)} | recall ${fmtPct(m.categoryRecall)} | wrongly Confirmed ${fmtPct(m.falseConfirmedRate)}`
    );
  console.log("");
  show("all", file.metrics.all);
  show("dev", file.metrics.dev);
  show("holdout", file.metrics.holdout);
  if (file.aiFailures > 0) console.warn(`\nWARNING: the AI did not answer for ${file.aiFailures} request(s). Run again before trusting these numbers.`);

  console.log("\nWhere the tool and the labels disagree:");
  for (const r of file.requests) {
    for (const m of r.mismatches) {
      console.log(`  ${r.id} (${r.kind}): ${m.category} should be ${m.expected}, got ${m.predicted}${m.borderline ? " [borderline]" : ""}`);
    }
  }
  console.log(`\nSaved ${path.relative(process.cwd(), out)}`);
}

main().catch((e) => {
  console.error("Evaluation failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
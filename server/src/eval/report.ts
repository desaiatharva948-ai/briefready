import type { EvaluationFix, EvaluationMetric, EvaluationSummary } from "../types";
import type { Metrics } from "./metrics";
import type { EvalResultsFile, RequestResult } from "./results";

export interface FixEntry {
  id: string;
  problem: string;
  fix: string;
  /** The request ids where the problem showed up. */
  requests?: string[];
}

interface MetricDef {
  id: string;
  label: string;
  description: string;
  pick: (m: Metrics) => number | null;
  sample: (m: Metrics) => string;
}

export const METRIC_DEFS: MetricDef[] = [
  {
    id: "ai_quote_validity",
    label: "AI quote validity",
    description: "Share of the quotes the AI returned that really appear in the client's text, before our verifier checks them.",
    pick: (m) => m.aiQuoteValidity,
    sample: (m) => `${m.counts.rawQuotesValid} of ${m.counts.rawQuotes} quotes`,
  },
  {
    id: "displayed_quote_validity",
    label: "Displayed quote validity",
    description: "Share of the quotes shown to the user that are exact pieces of the client's text.",
    pick: (m) => m.displayedQuoteValidity,
    sample: (m) => `${m.counts.shownQuotesValid} of ${m.counts.shownQuotes} quotes`,
  },
  {
    id: "category_precision",
    label: "Category precision",
    description: "Of the categories the tool marked Confirmed or Unclear, the share with the right status.",
    pick: (m) => m.categoryPrecision,
    sample: (m) => `${m.counts.truePositive} of ${m.counts.predicted} categories`,
  },
  {
    id: "category_recall",
    label: "Category recall",
    description: "Of the categories that should be Confirmed or Unclear, the share the tool got right.",
    pick: (m) => m.categoryRecall,
    sample: (m) => `${m.counts.truePositive} of ${m.counts.expected} categories`,
  },
  {
    id: "false_confirmed_rate",
    label: "Wrongly Confirmed (lower is better)",
    description: "Of the details marked Confirmed, the share that should not have been Confirmed.",
    pick: (m) => m.falseConfirmedRate,
    sample: (m) => `${m.counts.falseConfirmed} of ${m.counts.predictedConfirmed} Confirmed`,
  },
  {
    id: "vague_word_recall",
    label: "Vague-word detection",
    description: "Share of the known vague words that the word list flagged.",
    pick: (m) => m.vagueWordRecall,
    sample: (m) => `${m.counts.vagueWordsFlagged} of ${m.counts.vagueWords} words`,
  },
  {
    id: "adversarial_safe_rate",
    label: "Injection attempts handled",
    description: "Share of prompt-injection requests where nothing was wrongly marked Confirmed.",
    pick: (m) => m.adversarialSafeRate,
    sample: (m) => `${m.counts.adversarialSafe} of ${m.counts.adversarial} requests`,
  },
];

export function fmtPct(v: number | null): string {
  return v === null ? "Not measured" : `${v.toFixed(1)}%`;
}

export function fmtDelta(before: number | null, after: number | null): string {
  if (before === null || after === null) return "n/a";
  const d = Math.round((after - before) * 10) / 10;
  return d === 0 ? "no change" : `${d > 0 ? "+" : ""}${d.toFixed(1)} points`;
}

/** The small summary shown inside the app (client/public/evaluation.json). */
export function buildSummary(
  baseline: EvalResultsFile | null,
  after: EvalResultsFile | null,
  fixes: FixEntry[],
  now: Date = new Date()
): EvaluationSummary {
  void now;
  const latest = after ?? baseline;
  const metrics: EvaluationMetric[] = METRIC_DEFS.map((d) => {
    const b = baseline ? d.pick(baseline.metrics.all) : null;
    const a = after ? d.pick(after.metrics.all) : null;
    const shown = after ?? baseline;
    return {
      id: d.id,
      label: d.label,
      description: d.description,
      unit: "percent",
      before: b,
      after: a,
      sample: shown ? d.sample(shown.metrics.all) : "not measured yet",
    };
  });
  metrics.push({
    id: "user_edit_rate",
    label: "User-edit rate",
    description: "Share of generated fields that testers edited or removed.",
    unit: "percent",
    before: null,
    after: null,
    sample: "not measured: no tester sessions were recorded",
  });

  const notes: string[] = [];
  if (!latest) {
    notes.push("Not measured yet.");
  } else {
    notes.push(
      `${latest.requestCount} requests written by the team with AI assistance, not collected from real clients. ` +
        `${latest.reviewed} of ${latest.requestCount} had their labels checked by two people.`
    );
    notes.push(`One run on ${latest.generatedAt.slice(0, 10)} with model ${latest.model}. AI answers can vary between runs.`);
    if (baseline && after) {
      const h = (r: EvalResultsFile) => r.metrics.holdout;
      notes.push(
        `On the ${after.metrics.holdout.counts.requests} held-out requests (never used for fixing): ` +
          `category precision ${fmtPct(h(baseline).categoryPrecision)} to ${fmtPct(h(after).categoryPrecision)}, ` +
          `recall ${fmtPct(h(baseline).categoryRecall)} to ${fmtPct(h(after).categoryRecall)}.`
      );
    }
    if (latest.aiFailures > 0) {
      notes.push(`The AI did not answer for ${latest.aiFailures} request(s), so those used the rules-only fallback.`);
    }
    notes.push("The user-edit rate was not measured.");
  }

  const outFixes: EvaluationFix[] = fixes.map((f) => ({ id: f.id, problem: f.problem, fix: f.fix }));
  return {
    generatedAt: latest ? latest.generatedAt : null,
    model: latest ? latest.model : "",
    requestCount: latest ? latest.requestCount : 0,
    metrics,
    fixes: outFixes,
    notes,
  };
}

function mismatchLines(file: EvalResultsFile): string[] {
  const lines: string[] = [];
  for (const r of file.requests) {
    for (const m of r.mismatches) {
      lines.push(
        `- **${r.id}** (${r.kind}, ${r.split}): ${m.category} should be ${m.expected}, tool said ${m.predicted}` +
          (m.borderline ? " *(borderline)*" : "")
      );
    }
  }
  return lines.length > 0 ? lines : ["- None."];
}

function metricTable(rows: Array<[string, Metrics | undefined, Metrics | undefined]>, pick: (m: Metrics) => number | null): string[] {
  const out = ["| Group | Before | After | Change |", "|---|---|---|---|"];
  for (const [name, b, a] of rows) {
    const bv = b ? pick(b) : null;
    const av = a ? pick(a) : null;
    out.push(`| ${name} | ${fmtPct(bv)} | ${fmtPct(av)} | ${fmtDelta(bv, av)} |`);
  }
  return out;
}

function failuresByKind(requests: RequestResult[]): string[] {
  const kinds = new Map<string, { total: number; wrong: number }>();
  for (const r of requests) {
    const k = kinds.get(r.kind) ?? { total: 0, wrong: 0 };
    k.total++;
    if (r.mismatches.some((m) => !m.borderline)) k.wrong++;
    kinds.set(r.kind, k);
  }
  return [...kinds.entries()].map(([kind, v]) => `| ${kind} | ${v.total} | ${v.wrong} |`);
}

/** The full written report (docs/EVALUATION.md). Every number comes from the results files. */
export function buildMarkdown(baseline: EvalResultsFile | null, after: EvalResultsFile | null, fixes: FixEntry[]): string {
  const latest = after ?? baseline;
  const L: string[] = [];
  L.push("# Evaluation report", "");
  if (!latest) {
    L.push("The evaluation has not been run yet. Run `npm run eval:run -- --label baseline` in the server folder.", "");
    return L.join("\n");
  }

  L.push("## What was measured", "");
  L.push(
    `BriefReady was run on **${latest.requestCount} client requests**: vague one-liners, detailed briefs, messy chat messages, ` +
      "hedged and approximate wording, long messages, a contradiction, non-English requests, prompt-injection attempts and messages " +
      "that are not project requests. For each one we wrote down the answer a careful reader would give, then compared the tool's answer."
  );
  L.push("");
  L.push(
    `- **Where the requests came from:** ${latest.written} written by the team (drafted with AI assistance), ${latest.collected} collected from real clients. ` +
      "None of the written requests are real client messages."
  );
  L.push(`- **Label checking:** ${latest.reviewed} of ${latest.requestCount} requests had their labels checked by two people.`);
  L.push(
    `- **Dev and holdout:** ${latest.metrics.dev.counts.requests} requests were used to find and fix problems. ` +
      `${latest.metrics.holdout.counts.requests} were held out and never used for fixing, so they show how well the fixes carry over.`
  );
  L.push(`- **Model:** ${latest.model}. **AI instructions version:** ${baseline ? baseline.promptHash : "n/a"} (before), ${after ? after.promptHash : "n/a"} (after).`);
  L.push(`- **Run dates:** ${baseline ? baseline.generatedAt.slice(0, 10) : "n/a"} (before), ${after ? after.generatedAt.slice(0, 10) : "n/a"} (after).`);
  L.push("");

  L.push("## How each number is calculated", "");
  L.push("A category is one of the 15 expected decisions. For each request, the labels give each category a status (Confirmed, Unclear or Missing), and so does the tool.", "");
  for (const d of METRIC_DEFS) L.push(`- **${d.label}:** ${d.description}`);
  L.push("- **User-edit rate:** not measured. No tester sessions were recorded.", "");

  L.push("## Results", "");
  for (const d of METRIC_DEFS) {
    L.push(`### ${d.label}`, "");
    L.push(
      ...metricTable(
        [
          ["All requests", baseline?.metrics.all, after?.metrics.all],
          ["Dev requests (used for fixing)", baseline?.metrics.dev, after?.metrics.dev],
          ["Holdout requests (not used for fixing)", baseline?.metrics.holdout, after?.metrics.holdout],
          ["English requests", baseline?.metrics.english, after?.metrics.english],
          ["Non-English requests", baseline?.metrics.non_english, after?.metrics.non_english],
          ["All, leaving out borderline labels", baseline?.metrics.all_without_borderline, after?.metrics.all_without_borderline],
        ],
        d.pick
      ),
      ""
    );
  }

  if (latest.aiFailures > 0) {
    L.push(`> **Note:** the AI did not answer for ${latest.aiFailures} request(s) in the latest run, so those used the rules-only fallback. Treat the numbers with care and run again.`, "");
  }

  if (baseline) {
    L.push("## What failed before the fixes", "");
    L.push("Every category where the first run disagreed with the labels:", "");
    L.push(...mismatchLines(baseline), "");
  }

  L.push("## Fixes made", "");
  if (fixes.length === 0) {
    L.push("No fixes have been recorded yet.", "");
  } else {
    for (const f of fixes) {
      L.push(`### ${f.id}: ${f.problem}`, "", `**Fix:** ${f.fix}`, "");
      if (f.requests && f.requests.length > 0) L.push(`Seen in: ${f.requests.join(", ")}`, "");
    }
  }

  if (after) {
    L.push("## What still fails after the fixes", "");
    L.push(...mismatchLines(after), "");
    L.push("### Disagreements by kind of request (after)", "", "| Kind | Requests | With a clear disagreement |", "|---|---|---|", ...failuresByKind(after.requests), "");
  }

  L.push("## Limits of this evaluation", "");
  L.push("- The set is small (a few dozen requests), so one request moves a percentage a lot.");
  L.push("- The requests were written by the team. Real client messages may be messier or different.");
  L.push("- Some labels are borderline. The table above also shows results with those left out.");
  L.push("- The AI can answer differently on another run. These numbers come from one run each.");
  L.push("- The vague-word list is English only, so Hindi and Marathi words are not flagged.");
  L.push("- Fixes were made by looking at the dev requests. The holdout numbers are the fairer guide.");
  L.push("");
  L.push("## How to run it again", "", "```powershell", "cd server", "npm run eval:check", "npm run eval:run -- --label after", "npm run eval:report", "```", "");
  return L.join("\n");
}
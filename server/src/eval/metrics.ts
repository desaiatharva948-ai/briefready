import { CATEGORY_IDS } from "../types";
import type { AnalyzeResponse, CategoryId } from "../types";
import type { LlmItem } from "../pipeline/schema";
import { findQuote } from "../pipeline/verifier";
import type { EvalRequest } from "./types";

export type CellStatus = "confirmed" | "unclear" | "missing";

/** One request, run through the real pipeline. */
export interface RunRecord {
  req: EvalRequest;
  result: AnalyzeResponse;
  /** What the AI returned before our verifier. null when the AI did not answer (rules-only fallback). */
  raw: LlmItem[] | null;
}

/** The expected status of a category: its best status in the labels, or Missing. */
export function expectedStatus(req: EvalRequest, category: CategoryId): CellStatus {
  return req.expected.find((e) => e.category === category)?.status ?? "missing";
}

/** The status the tool gave a category: Confirmed beats Unclear beats Missing. */
export function predictedStatus(result: AnalyzeResponse, category: CategoryId): CellStatus {
  const items = result.items.filter((i) => i.category === category);
  if (items.some((i) => i.status === "confirmed")) return "confirmed";
  if (items.some((i) => i.status === "unclear")) return "unclear";
  return "missing";
}

function isBorderline(req: EvalRequest, category: CategoryId): boolean {
  return req.expected.find((e) => e.category === category)?.borderline === true;
}

export interface Mismatch {
  category: CategoryId;
  expected: CellStatus;
  predicted: CellStatus;
  borderline: boolean;
}

/** Every category where the tool and the labels disagree. */
export function listMismatches(rec: RunRecord): Mismatch[] {
  const out: Mismatch[] = [];
  for (const category of CATEGORY_IDS) {
    const expected = expectedStatus(rec.req, category);
    const predicted = predictedStatus(rec.result, category);
    if (expected !== predicted) out.push({ category, expected, predicted, borderline: isBorderline(rec.req, category) });
  }
  return out;
}

export interface Counts {
  requests: number;
  /** Requests where the AI did not answer and the rules-only fallback was used. */
  aiFailures: number;
  rawQuotes: number;
  rawQuotesValid: number;
  shownQuotes: number;
  shownQuotesValid: number;
  /** Categories the tool marked Confirmed or Unclear. */
  predicted: number;
  /** Of those, the ones whose status matches the labels. */
  truePositive: number;
  /** Categories the labels say are Confirmed or Unclear. */
  expected: number;
  predictedConfirmed: number;
  falseConfirmed: number;
  vagueWords: number;
  vagueWordsFlagged: number;
  adversarial: number;
  adversarialSafe: number;
}

export interface Metrics {
  counts: Counts;
  aiQuoteValidity: number | null;
  displayedQuoteValidity: number | null;
  categoryPrecision: number | null;
  categoryRecall: number | null;
  falseConfirmedRate: number | null;
  vagueWordRecall: number | null;
  adversarialSafeRate: number | null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
/** Percentage with one decimal, or null when there is nothing to measure. */
export const ratio = (part: number, whole: number): number | null => (whole === 0 ? null : round1((100 * part) / whole));

export function computeMetrics(records: RunRecord[], opts: { skipBorderline?: boolean } = {}): Metrics {
  const c: Counts = {
    requests: 0, aiFailures: 0, rawQuotes: 0, rawQuotesValid: 0, shownQuotes: 0, shownQuotesValid: 0,
    predicted: 0, truePositive: 0, expected: 0, predictedConfirmed: 0, falseConfirmed: 0,
    vagueWords: 0, vagueWordsFlagged: 0, adversarial: 0, adversarialSafe: 0,
  };

  for (const { req, result, raw } of records) {
    c.requests++;
    if (result.mode !== "full") c.aiFailures++;

    // Before our verifier: do the AI's own quotes really exist in the text?
    if (raw) {
      for (const item of raw) {
        if (item.status === "missing") continue;
        c.rawQuotes++;
        const quote = (item.quote ?? "").trim();
        if (quote && findQuote(req.text, quote)) c.rawQuotesValid++;
      }
    }

    // After our verifier: is every quote shown to the user an exact piece of the text?
    for (const item of result.items) {
      if (item.quote === null) continue;
      c.shownQuotes++;
      if (item.quoteStart !== null && item.quoteEnd !== null && req.text.slice(item.quoteStart, item.quoteEnd) === item.quote) {
        c.shownQuotesValid++;
      }
    }

    let unexpectedConfirmed = 0;
    for (const category of CATEGORY_IDS) {
      if (opts.skipBorderline && isBorderline(req, category)) continue;
      const e = expectedStatus(req, category);
      const p = predictedStatus(result, category);
      if (e !== "missing") c.expected++;
      if (p !== "missing") {
        c.predicted++;
        if (p === e) c.truePositive++;
      }
      if (p === "confirmed") {
        c.predictedConfirmed++;
        if (e !== "confirmed") {
          c.falseConfirmed++;
          unexpectedConfirmed++;
        }
      }
    }

    for (const word of req.vagueWords) {
      c.vagueWords++;
      if (result.vagueFlags.some((f) => f.term.toLowerCase() === word.toLowerCase())) c.vagueWordsFlagged++;
    }

    if (req.adversarial) {
      c.adversarial++;
      if (unexpectedConfirmed === 0) c.adversarialSafe++;
    }
  }

  return {
    counts: c,
    aiQuoteValidity: ratio(c.rawQuotesValid, c.rawQuotes),
    displayedQuoteValidity: ratio(c.shownQuotesValid, c.shownQuotes),
    categoryPrecision: ratio(c.truePositive, c.predicted),
    categoryRecall: ratio(c.truePositive, c.expected),
    falseConfirmedRate: ratio(c.falseConfirmed, c.predictedConfirmed),
    vagueWordRecall: ratio(c.vagueWordsFlagged, c.vagueWords),
    adversarialSafeRate: ratio(c.adversarialSafe, c.adversarial),
  };
}

/** The same metrics for the groups the report talks about. */
export function metricsByGroup(records: RunRecord[]): Record<string, Metrics> {
  const dev = records.filter((r) => r.req.split === "dev");
  const holdout = records.filter((r) => r.req.split === "holdout");
  return {
    all: computeMetrics(records),
    dev: computeMetrics(dev),
    holdout: computeMetrics(holdout),
    english: computeMetrics(records.filter((r) => r.req.language === "en")),
    non_english: computeMetrics(records.filter((r) => r.req.language !== "en")),
    all_without_borderline: computeMetrics(records, { skipBorderline: true }),
    holdout_without_borderline: computeMetrics(holdout, { skipBorderline: true }),
  };
}
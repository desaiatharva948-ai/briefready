import type { EvaluationSummary } from "../types";

const isStr = (x: unknown): x is string => typeof x === "string";
const isNumOrNull = (x: unknown): x is number | null => x === null || (typeof x === "number" && Number.isFinite(x));
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Checks the shape of evaluation.json. Returns null if anything is wrong, so the app simply shows nothing. */
export function parseSummary(x: unknown): EvaluationSummary | null {
  if (!isObj(x)) return null;
  if (!(x.generatedAt === null || isStr(x.generatedAt))) return null;
  if (!isStr(x.model) || typeof x.requestCount !== "number") return null;
  if (!Array.isArray(x.metrics) || !Array.isArray(x.fixes) || !Array.isArray(x.notes)) return null;

  for (const m of x.metrics) {
    if (!isObj(m) || !isStr(m.id) || !isStr(m.label) || !isStr(m.description) || !isStr(m.sample)) return null;
    if (m.unit !== "percent" && m.unit !== "count") return null;
    if (!isNumOrNull(m.before) || !isNumOrNull(m.after)) return null;
  }
  for (const f of x.fixes) {
    if (!isObj(f) || !isStr(f.id) || !isStr(f.problem) || !isStr(f.fix)) return null;
  }
  if (!x.notes.every(isStr)) return null;
  return x as unknown as EvaluationSummary;
}

export function formatMetric(value: number | null, unit: "percent" | "count"): string {
  if (value === null) return "Not measured";
  return unit === "percent" ? `${value.toFixed(1)}%` : String(value);
}
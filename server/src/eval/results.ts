import path from "path";
import { listMismatches, metricsByGroup } from "./metrics";
import type { Metrics, Mismatch, RunRecord } from "./metrics";

/** eval/results at the root of the repository. */
export const RESULTS_DIR = path.resolve(__dirname, "../../../eval/results");

export interface RequestResult {
  id: string;
  kind: string;
  split: string;
  language: string;
  mode: "full" | "rules_only";
  mismatches: Mismatch[];
  /** AI claims the verifier removed. */
  rejected: number;
  /** Confirmed items the verifier downgraded to Unclear. */
  downgraded: number;
}

export interface EvalResultsFile {
  label: string;
  generatedAt: string;
  model: string;
  /** First 8 characters of a hash of the AI instructions, to tell prompt versions apart. */
  promptHash: string;
  requestCount: number;
  aiFailures: number;
  reviewed: number;
  written: number;
  collected: number;
  metrics: Record<string, Metrics>;
  requests: RequestResult[];
}

export function buildResultsFile(args: {
  label: string;
  model: string;
  promptHash: string;
  records: RunRecord[];
  now?: Date;
}): EvalResultsFile {
  const { records } = args;
  const metrics = metricsByGroup(records);
  return {
    label: args.label,
    generatedAt: (args.now ?? new Date()).toISOString(),
    model: args.model,
    promptHash: args.promptHash,
    requestCount: records.length,
    aiFailures: metrics.all.counts.aiFailures,
    reviewed: records.filter((r) => r.req.reviewed).length,
    written: records.filter((r) => r.req.source === "written").length,
    collected: records.filter((r) => r.req.source === "collected").length,
    metrics,
    requests: records.map((r) => ({
      id: r.req.id,
      kind: r.req.kind,
      split: r.req.split,
      language: r.req.language,
      mode: r.result.mode,
      mismatches: listMismatches(r),
      rejected: r.result.rejected.length,
      downgraded: r.result.items.filter((i) => i.downgraded).length,
    })),
  };
}
import type { LlmProvider } from "../llm/provider";
import { analyzeRequest } from "../pipeline/analyze";
import { parseLlmOutput } from "../pipeline/schema";
import type { EvalRequest } from "./types";
import type { RunRecord } from "./metrics";

/** Remembers the last raw answer, so we can measure the AI's own quotes without a second call. */
class RecordingProvider implements LlmProvider {
  readonly name: string;
  last: string | null = null;
  constructor(private inner: LlmProvider) {
    this.name = inner.name;
  }
  async generateJson(system: string, user: string): Promise<string> {
    const raw = await this.inner.generateJson(system, user);
    this.last = raw;
    return raw;
  }
}

export interface RunOptions {
  retryDelayMs?: number;
  onProgress?: (done: number, total: number, req: EvalRequest) => void;
}

/** Runs every request through the real pipeline, one after another. */
export async function runEvaluation(
  requests: EvalRequest[],
  provider: LlmProvider,
  opts: RunOptions = {}
): Promise<RunRecord[]> {
  const records: RunRecord[] = [];
  for (let i = 0; i < requests.length; i++) {
    const req = requests[i];
    const recorder = new RecordingProvider(provider);
    const result = await analyzeRequest(req.text, recorder, opts.retryDelayMs ?? 800);
    const parsed = recorder.last ? parseLlmOutput(recorder.last) : null;
    records.push({ req, result, raw: parsed && parsed.ok ? parsed.items : null });
    opts.onProgress?.(i + 1, requests.length, req);
  }
  return records;
}
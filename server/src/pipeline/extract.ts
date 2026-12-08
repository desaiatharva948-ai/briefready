import type { LlmProvider } from "../llm/provider";
import { buildSystemPrompt, buildUserPrompt } from "./prompt";
import { parseLlmOutput } from "./schema";
import type { LlmItem } from "./schema";

export type ExtractResult =
  | { ok: true; items: LlmItem[]; invalidCount: number; attempts: number }
  | { ok: false; error: string; attempts: number };

const MAX_ATTEMPTS = 2; // first try + one retry

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Calls the LLM and parses its output. Retries once if the call fails or the output
 * is not valid JSON. Never throws: failure is returned as { ok: false } so the
 * caller can switch to the rules-only fallback.
 */
export async function extractItems(
  provider: LlmProvider,
  requestText: string,
  retryDelayMs = 800
): Promise<ExtractResult> {
  const system = buildSystemPrompt();
  const user = buildUserPrompt(requestText);
  let lastError = "Unknown error";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await provider.generateJson(system, user);
      const parsed = parseLlmOutput(raw);
      if (parsed.ok) {
        return { ok: true, items: parsed.items, invalidCount: parsed.invalidCount, attempts: attempt };
      }
      lastError = parsed.error;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    if (attempt < MAX_ATTEMPTS) await sleep(retryDelayMs);
  }

  return { ok: false, error: lastError, attempts: MAX_ATTEMPTS };
}
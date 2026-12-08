import { config } from "./config";
import { createApp } from "./app";
import { createProvider } from "./llm/gemini";
import type { LlmProvider } from "./llm/provider";

let cached: LlmProvider | null | undefined;

/** Creates the Gemini provider once. Returns null if no key is set (rules-only mode). */
function getProvider(): LlmProvider | null {
  if (cached === undefined) {
    try {
      cached = createProvider();
      console.log(`LLM provider ready: ${cached.name}`);
    } catch (err) {
      console.warn(`LLM disabled: ${err instanceof Error ? err.message : err}`);
      cached = null;
    }
  }
  return cached;
}

const app = createApp({
  getProvider,
  rateLimitPerMinute: config.rateLimitPerMinute,
});

app.listen(config.port, () => {
  console.log(`BriefReady server on :${config.port}`);
});
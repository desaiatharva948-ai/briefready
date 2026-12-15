import { createHash } from "crypto";
import type { LlmProvider } from "../llm/provider";
import { parseLlmOutput } from "../pipeline/schema";

export type Cache = Record<string, string>;

export interface CachingOptions {
  model: string;
  /** Minimum time between two real calls. The free Gemini tier allows about 10 per minute. */
  delayMs: number;
  /** Waits (ms) before each retry after a quota error. */
  backoffMs?: number[];
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  /** Called after every new answer is stored, so progress survives a crash. */
  onSave?: (cache: Cache) => void;
}

/** Same model, same prompt, same text gives the same key. Changing any of them gives a new key. */
export function cacheKey(model: string, system: string, user: string): string {
  return createHash("sha256").update(`${model}\n${system}\n${user}`).digest("hex");
}

const isQuotaError = (err: unknown) =>
  /429|RESOURCE_EXHAUSTED|quota|rate limit|too many/i.test(err instanceof Error ? err.message : String(err));

/**
 * Wraps a real provider for the evaluation:
 *  - answers it has seen before come from the cache, so re-running costs no quota
 *  - real calls are spaced out, and a quota error waits and tries again
 *  - an answer that is not valid JSON is never cached, so the normal retry still works
 */
export class CachingProvider implements LlmProvider {
  readonly name: string;
  realCalls = 0;
  cacheHits = 0;
  private lastCallAt = 0;

  constructor(
    private inner: LlmProvider,
    private cache: Cache,
    private opts: CachingOptions
  ) {
    this.name = `cached:${inner.name}`;
  }

  private sleep(ms: number): Promise<void> {
    return (this.opts.sleep ?? ((n) => new Promise<void>((r) => setTimeout(r, n))))(ms);
  }
  private now(): number {
    return (this.opts.now ?? Date.now)();
  }

  async generateJson(system: string, user: string): Promise<string> {
    const key = cacheKey(this.opts.model, system, user);
    const hit = this.cache[key];
    if (hit !== undefined) {
      this.cacheHits++;
      return hit;
    }

    const waits = this.opts.backoffMs ?? [20_000, 40_000];
    for (let attempt = 0; ; attempt++) {
      if (this.lastCallAt > 0) {
        const wait = this.lastCallAt + this.opts.delayMs - this.now();
        if (wait > 0) await this.sleep(wait);
      }
      this.lastCallAt = this.now();
      try {
        this.realCalls++;
        const raw = await this.inner.generateJson(system, user);
        if (parseLlmOutput(raw).ok) {
          this.cache[key] = raw;
          this.opts.onSave?.(this.cache);
        }
        return raw;
      } catch (err) {
        if (!isQuotaError(err) || attempt >= waits.length) throw err;
        await this.sleep(waits[attempt]);
      }
    }
  }
}
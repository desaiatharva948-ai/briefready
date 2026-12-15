import { describe, it, expect } from "vitest";
import type { LlmProvider } from "../llm/provider";
import { CachingProvider, cacheKey } from "../eval/cachingProvider";
import type { Cache } from "../eval/cachingProvider";

const GOOD = JSON.stringify({ items: [] });

function inner(...answers: Array<string | Error>): LlmProvider & { calls: number } {
  let i = 0;
  const p = {
    name: "fake",
    calls: 0,
    async generateJson() {
      p.calls++;
      const a = answers[Math.min(i++, answers.length - 1)];
      if (a instanceof Error) throw a;
      return a;
    },
  };
  return p;
}

function make(p: LlmProvider, cache: Cache = {}, delayMs = 1000) {
  const sleeps: number[] = [];
  let t = 1_000_000;
  const provider = new CachingProvider(p, cache, {
    model: "m1",
    delayMs,
    backoffMs: [100, 200],
    sleep: async (ms) => {
      sleeps.push(ms);
      t += ms;
    },
    now: () => t,
  });
  return { provider, sleeps, cache };
}

describe("CachingProvider", () => {
  it("answers a repeat from the cache without calling the AI", async () => {
    const real = inner(GOOD);
    const { provider } = make(real);
    await provider.generateJson("sys", "user");
    await provider.generateJson("sys", "user");
    expect(real.calls).toBe(1);
    expect(provider.realCalls).toBe(1);
    expect(provider.cacheHits).toBe(1);
  });

  it("uses an existing cache from an earlier run", async () => {
    const real = inner(GOOD);
    const cache: Cache = { [cacheKey("m1", "sys", "user")]: GOOD };
    const { provider } = make(real, cache);
    expect(await provider.generateJson("sys", "user")).toBe(GOOD);
    expect(real.calls).toBe(0);
  });

  it("asks again when the model, the instructions or the text change", () => {
    const base = cacheKey("m1", "sys", "user");
    expect(cacheKey("m2", "sys", "user")).not.toBe(base);
    expect(cacheKey("m1", "sys2", "user")).not.toBe(base);
    expect(cacheKey("m1", "sys", "user2")).not.toBe(base);
  });

  it("never stores an answer that is not valid JSON", async () => {
    const real = inner("not json", GOOD);
    const { provider, cache } = make(real);
    expect(await provider.generateJson("s", "u")).toBe("not json");
    expect(Object.keys(cache)).toHaveLength(0);
    expect(await provider.generateJson("s", "u")).toBe(GOOD);
    expect(real.calls).toBe(2);
    expect(Object.keys(cache)).toHaveLength(1);
  });

  it("spaces real calls apart, but not cached ones", async () => {
    const real = inner(GOOD);
    const { provider, sleeps } = make(real, {}, 5000);
    await provider.generateJson("s", "a");
    await provider.generateJson("s", "b");
    await provider.generateJson("s", "a");
    expect(real.calls).toBe(2);
    expect(sleeps).toEqual([5000]);
  });

  it("waits and tries again after a quota error", async () => {
    const real = inner(new Error("429 RESOURCE_EXHAUSTED"), new Error("quota exceeded"), GOOD);
    const { provider, sleeps } = make(real, {}, 0);
    expect(await provider.generateJson("s", "u")).toBe(GOOD);
    expect(real.calls).toBe(3);
    expect(sleeps).toEqual([100, 200]);
  });

  it("gives up after the last wait", async () => {
    const real = inner(new Error("429 quota"));
    const { provider } = make(real, {}, 0);
    await expect(provider.generateJson("s", "u")).rejects.toThrow("429");
    expect(real.calls).toBe(3);
  });

  it("does not retry other errors", async () => {
    const real = inner(new Error("model not found"));
    const { provider, sleeps } = make(real, {}, 0);
    await expect(provider.generateJson("s", "u")).rejects.toThrow("model not found");
    expect(real.calls).toBe(1);
    expect(sleeps).toEqual([]);
  });

  it("reports each new answer so progress is saved", async () => {
    const saved: number[] = [];
    const real = inner(GOOD);
    const provider = new CachingProvider(real, {}, { model: "m", delayMs: 0, onSave: (c) => saved.push(Object.keys(c).length) });
    await provider.generateJson("s", "a");
    await provider.generateJson("s", "b");
    expect(saved).toEqual([1, 2]);
  });
});
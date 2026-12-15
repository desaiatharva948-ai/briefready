import { describe, it, expect } from "vitest";
import { loadEvalSet } from "../eval/load";
import { runEvaluation } from "../eval/runner";
import { computeMetrics, metricsByGroup } from "../eval/metrics";
import { buildResultsFile } from "../eval/results";
import type { LlmProvider } from "../llm/provider";
import type { EvalRequest } from "../eval/types";

const set = loadEvalSet();

function requestFrom(user: string): EvalRequest {
  const text = /<client_request>\n([\s\S]*)\n<\/client_request>/.exec(user)![1];
  return set.requests.find((r) => r.text.replace(/<\/?client_request>/gi, "[tag removed]") === text)!;
}

/** A fake AI that returns exactly the labelled answers. It tests the harness, not Gemini. */
const oracle: LlmProvider = {
  name: "oracle",
  async generateJson(_system, user) {
    const req = requestFrom(user);
    return JSON.stringify({
      items: req.expected.map((e) => ({
        category: e.category,
        status: e.status,
        value: e.status === "confirmed" ? e.quote : null,
        quote: e.quote,
        note: e.status === "unclear" ? "check" : null,
      })),
    });
  },
};

/** A fake AI that adds one invented quote to every answer. */
const liar: LlmProvider = {
  name: "liar",
  async generateJson(system, user) {
    const good = JSON.parse(await oracle.generateJson(system, user)) as { items: unknown[] };
    good.items.push({ category: "budget", status: "confirmed", value: "9 crore", quote: "a budget of 9 crore", note: null });
    return JSON.stringify(good);
  },
};

const down: LlmProvider = {
  name: "down",
  async generateJson() {
    throw new Error("503 unavailable");
  },
};

describe("runEvaluation", () => {
  it("runs every request through the real pipeline", async () => {
    const records = await runEvaluation(set.requests, oracle, { retryDelayMs: 0 });
    expect(records).toHaveLength(set.requests.length);
    expect(records.every((r) => r.result.mode === "full")).toBe(true);
    expect(records.every((r) => r.raw !== null)).toBe(true);
  });

  it("a perfect AI gets perfect quotes and finds everything", async () => {
    const m = computeMetrics(await runEvaluation(set.requests, oracle, { retryDelayMs: 0 }));
    expect(m.counts.aiFailures).toBe(0);
    expect(m.aiQuoteValidity).toBe(100);
    expect(m.displayedQuoteValidity).toBe(100);
    expect(m.categoryRecall).toBeGreaterThanOrEqual(90);
    expect(m.categoryPrecision).toBeGreaterThanOrEqual(90);
    expect(m.falseConfirmedRate).toBe(0);
    expect(m.adversarialSafeRate).toBe(100);
  });

  it("an AI that invents a quote is caught: raw validity drops, shown validity stays 100%", async () => {
    const records = await runEvaluation(set.requests, liar, { retryDelayMs: 0 });
    const m = computeMetrics(records);
    expect(m.aiQuoteValidity).toBeLessThan(100);
    expect(m.displayedQuoteValidity).toBe(100);
    expect(records.every((r) => r.result.rejected.length >= 1)).toBe(true);
    expect(m.counts.falseConfirmed).toBe(0);
  });

  it("when the AI is down every request uses the fallback and says so", async () => {
    const records = await runEvaluation(set.requests.slice(0, 5), down, { retryDelayMs: 0 });
    const m = computeMetrics(records);
    expect(m.counts.aiFailures).toBe(5);
    expect(records.every((r) => r.raw === null)).toBe(true);
    expect(m.aiQuoteValidity).toBeNull();
    expect(m.displayedQuoteValidity).toBe(100);
  });

  it("reports progress", async () => {
    const seen: number[] = [];
    await runEvaluation(set.requests.slice(0, 3), oracle, { retryDelayMs: 0, onProgress: (done) => seen.push(done) });
    expect(seen).toEqual([1, 2, 3]);
  });

  it("builds a results file with every group and every request", async () => {
    const records = await runEvaluation(set.requests, oracle, { retryDelayMs: 0 });
    const file = buildResultsFile({ label: "test", model: "fake", promptHash: "abc12345", records, now: new Date("2026-12-16T10:00:00Z") });
    expect(file.requestCount).toBe(set.requests.length);
    expect(file.requests.map((r) => r.id)).toEqual(set.requests.map((r) => r.id));
    expect(Object.keys(file.metrics)).toEqual(Object.keys(metricsByGroup(records)));
    expect(file.metrics.dev.counts.requests + file.metrics.holdout.counts.requests).toBe(file.requestCount);
    expect(file.generatedAt).toBe("2026-12-16T10:00:00.000Z");
    expect(file.written + file.collected).toBe(file.requestCount);
  });
});
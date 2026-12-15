import { describe, it, expect } from "vitest";
import { loadEvalSet } from "../eval/load";
import { runEvaluation } from "../eval/runner";
import { buildResultsFile } from "../eval/results";
import { buildMarkdown, buildSummary, fmtDelta, fmtPct, METRIC_DEFS } from "../eval/report";
import type { EvalResultsFile } from "../eval/results";
import type { LlmProvider } from "../llm/provider";

const set = loadEvalSet();

const empty: LlmProvider = { name: "empty", async generateJson() { return JSON.stringify({ items: [] }); } };
const first = { name: "oracle", async generateJson(_s: string, user: string) {
  const text = /<client_request>\n([\s\S]*)\n<\/client_request>/.exec(user)![1];
  const req = set.requests.find((r) => r.text.replace(/<\/?client_request>/gi, "[tag removed]") === text)!;
  return JSON.stringify({ items: req.expected.map((e) => ({ category: e.category, status: e.status, value: e.quote, quote: e.quote, note: null })) });
} } satisfies LlmProvider;

async function results(label: string, provider: LlmProvider, model = "m"): Promise<EvalResultsFile> {
  const records = await runEvaluation(set.requests, provider, { retryDelayMs: 0 });
  return buildResultsFile({ label, model, promptHash: label.slice(0, 8), records, now: new Date("2026-12-16T09:00:00Z") });
}

describe("formatting", () => {
  it("formats percentages, and says so when nothing was measured", () => {
    expect(fmtPct(83.333)).toBe("83.3%");
    expect(fmtPct(null)).toBe("Not measured");
  });
  it("formats changes", () => {
    expect(fmtDelta(50, 75)).toBe("+25.0 points");
    expect(fmtDelta(80, 70)).toBe("-10.0 points");
    expect(fmtDelta(60, 60)).toBe("no change");
    expect(fmtDelta(null, 60)).toBe("n/a");
  });
});

describe("buildSummary", () => {
  it("shows before and after, and never invents the user-edit rate", async () => {
    const baseline = await results("baseline", empty);
    const after = await results("after", first);
    const s = buildSummary(baseline, after, [{ id: "f1", problem: "p", fix: "f" }], new Date());
    expect(s.metrics.map((m) => m.id)).toEqual([...METRIC_DEFS.map((d) => d.id), "user_edit_rate"]);
    const recall = s.metrics.find((m) => m.id === "category_recall")!;
    // With no AI answer, only the word list works, so recall is low but not zero.
    expect(recall.before).not.toBeNull();
    expect(recall.before!).toBeLessThan(recall.after!);
    expect(recall.after).toBeGreaterThan(90);
    const edit = s.metrics.find((m) => m.id === "user_edit_rate")!;
    expect(edit.before).toBeNull();
    expect(edit.after).toBeNull();
    expect(s.fixes).toEqual([{ id: "f1", problem: "p", fix: "f" }]);
    expect(s.requestCount).toBe(set.requests.length);
    expect(s.notes.join(" ")).toContain("written by the team with AI assistance");
    expect(s.notes.join(" ")).toContain("held-out");
    expect(s.notes.join(" ")).toContain("user-edit rate was not measured");
  });

  it("says nothing has been measured when there are no results", () => {
    const s = buildSummary(null, null, []);
    expect(s.generatedAt).toBeNull();
    expect(s.requestCount).toBe(0);
    expect(s.metrics.every((m) => m.before === null && m.after === null)).toBe(true);
    expect(s.notes).toEqual(["Not measured yet."]);
  });

  it("uses only the one run when there is no baseline", async () => {
    const after = await results("after", first);
    const s = buildSummary(null, after, []);
    expect(s.metrics.find((m) => m.id === "category_recall")!.before).toBeNull();
    expect(s.metrics.find((m) => m.id === "category_recall")!.after).not.toBeNull();
  });
});

describe("buildMarkdown", () => {
  it("writes an honest report with every section", async () => {
    const baseline = await results("baseline", empty);
    const after = await results("after", first);
    const md = buildMarkdown(baseline, after, [{ id: "f1", problem: "Broken thing", fix: "Fixed it", requests: ["r20"] }]);
    for (const h of [
      "# Evaluation report", "## What was measured", "## How each number is calculated", "## Results",
      "## What failed before the fixes", "## Fixes made", "## What still fails after the fixes", "## Limits of this evaluation", "## How to run it again",
    ]) expect(md).toContain(h);
    expect(md).toContain("None of the written requests are real client messages.");
    expect(md).toContain("Holdout requests (not used for fixing)");
    expect(md).toContain("### f1: Broken thing");
    expect(md).toContain("Seen in: r20");
    expect(md).toContain("**User-edit rate:** not measured");
  });

  it("explains how to start when nothing has been run", () => {
    expect(buildMarkdown(null, null, [])).toContain("has not been run yet");
  });

  it("warns when the AI did not answer", async () => {
    const down: LlmProvider = { name: "down", async generateJson() { throw new Error("503"); } };
    const bad = await results("baseline", down);
    expect(buildMarkdown(bad, null, [])).toContain("did not answer");
  });
});
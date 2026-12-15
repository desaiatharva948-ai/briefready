import { describe, it, expect } from "vitest";
import { formatMetric, parseSummary } from "./evaluation";

const good = {
  generatedAt: "2026-12-16T09:00:00.000Z",
  model: "m",
  requestCount: 30,
  metrics: [{ id: "a", label: "A", description: "d", unit: "percent", before: 50, after: null, sample: "s" }],
  fixes: [{ id: "f1", problem: "p", fix: "f" }],
  notes: ["n"],
};

describe("parseSummary", () => {
  it("accepts a well-formed summary, including one that was never measured", () => {
    expect(parseSummary(good)).not.toBeNull();
    expect(parseSummary({ ...good, generatedAt: null, requestCount: 0, metrics: [], fixes: [] })).not.toBeNull();
  });

  it("rejects anything malformed", () => {
    expect(parseSummary(null)).toBeNull();
    expect(parseSummary("text")).toBeNull();
    expect(parseSummary({})).toBeNull();
    expect(parseSummary({ ...good, metrics: "x" })).toBeNull();
    expect(parseSummary({ ...good, metrics: [{ ...good.metrics[0], before: "50" }] })).toBeNull();
    expect(parseSummary({ ...good, metrics: [{ ...good.metrics[0], unit: "ratio" }] })).toBeNull();
    expect(parseSummary({ ...good, fixes: [{ id: "f" }] })).toBeNull();
    expect(parseSummary({ ...good, notes: [1] })).toBeNull();
    expect(parseSummary({ ...good, requestCount: "30" })).toBeNull();
  });
});

describe("formatMetric", () => {
  it("never shows a number that was not measured", () => {
    expect(formatMetric(null, "percent")).toBe("Not measured");
    expect(formatMetric(83.33, "percent")).toBe("83.3%");
    expect(formatMetric(4, "count")).toBe("4");
  });
});
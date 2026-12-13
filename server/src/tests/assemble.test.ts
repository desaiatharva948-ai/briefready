import { describe, it, expect } from "vitest";
import type { ReviewItem } from "../types";
import { CATEGORIES } from "../pipeline/taxonomy";
import { detectVagueTerms, vagueFlagsToItems } from "../pipeline/rules";
import { verifyItems, groundValue } from "../pipeline/verifier";
import { mergeCoverage, countByStatus } from "../pipeline/merge";
import { buildBrief, buildChecklist } from "../pipeline/brief";
import { buildQuestions } from "../pipeline/questions";

function mk(p: Partial<ReviewItem> & Pick<ReviewItem, "category" | "status">): ReviewItem {
  return {
    id: "x",
    label: "L",
    value: null,
    quote: null,
    quoteStart: null,
    quoteEnd: null,
    note: null,
    source: "llm",
    downgraded: false,
    downgradeReason: null,
    ...p,
  };
}

// ---------- The demo case ----------
const text = "Build a modern website quickly.";
const llmItems = verifyItems(text, [
  { category: "deliverable_type", status: "confirmed", value: "Website", quote: "website", note: null },
  { category: "brand_assets", status: "unclear", value: null, quote: "modern", note: "What style?" },
  { category: "deadline", status: "unclear", value: null, quote: "quickly", note: "What date?" },
]).items;
const ruleItems = vagueFlagsToItems(detectVagueTerms(text));
const merged = mergeCoverage(llmItems, ruleItems);

describe("groundValue", () => {
  it("keeps a value made only of words from the quote", () => {
    expect(groundValue("Website", "website")).toBe("Website");
    expect(groundValue("Before 1 March", "before 1 March")).toBe("Before 1 March");
  });

  it("falls back to the quote when the value adds words", () => {
    expect(groundValue("Website with 5 pages", "website")).toBe("website");
  });

  it("uses the quote when the value is empty", () => {
    expect(groundValue(null, "website")).toBe("website");
    expect(groundValue("   ", "x")).toBe("x");
  });
});

describe("mergeCoverage", () => {
  it("returns all 15 categories for the demo request", () => {
    expect(new Set(merged.map((i) => i.category)).size).toBe(15);
    expect(merged).toHaveLength(15);
    expect(countByStatus(merged)).toEqual({ confirmed: 1, unclear: 2, missing: 12 });
  });

  it("does not duplicate vague words the LLM already flagged", () => {
    expect(merged.some((i) => i.source === "rules")).toBe(false);
  });

  it("adds Missing items with no quote and no value", () => {
    for (const i of merged.filter((m) => m.status === "missing")) {
      expect(i.quote).toBeNull();
      expect(i.value).toBeNull();
      expect(i.source).toBe("taxonomy");
    }
  });

  it("keeps rules items when the LLM missed them (the fallback case)", () => {
    const fallback = mergeCoverage([], ruleItems);
    expect(countByStatus(fallback)).toEqual({ confirmed: 0, unclear: 2, missing: 13 });
  });

  it("keeps a rules flag that sits inside a confirmed item of another category", () => {
    const wide = verifyItems(text, [
      { category: "deliverable_type", status: "confirmed", value: "Modern website", quote: "modern website", note: null },
    ]).items;
    const m = mergeCoverage(wide, ruleItems);
    expect(m.some((i) => i.source === "rules" && i.quote === "modern")).toBe(true);
  });

  it("drops exact duplicates", () => {
    const dup = verifyItems(text, [
      { category: "deliverable_type", status: "confirmed", value: "Website", quote: "website", note: null },
      { category: "deliverable_type", status: "confirmed", value: "Website", quote: "website", note: null },
    ]).items;
    const m = mergeCoverage(dup, []);
    expect(m.filter((i) => i.category === "deliverable_type")).toHaveLength(1);
  });

  it("is sorted in taxonomy order", () => {
    const order = new Map(CATEGORIES.map((c, i) => [c.id, i]));
    const idx = merged.map((i) => order.get(i.category)!);
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
  });
});

describe("buildBrief", () => {
  it("has 15 rows and fills only confirmed details", () => {
    const brief = buildBrief(merged);
    expect(brief).toHaveLength(15);
    expect(brief.find((b) => b.category === "deliverable_type")?.value).toBe("Website");
    expect(brief.find((b) => b.category === "deadline")?.value).toBeNull();
    expect(brief.find((b) => b.category === "brand_assets")?.value).toBeNull();
    expect(brief.filter((b) => b.value !== null)).toHaveLength(1);
  });

  it("ignores unclear and missing items even if they carry a value", () => {
    const brief = buildBrief([
      mk({ category: "budget", status: "unclear", value: "1000" }),
      mk({ category: "goal", status: "missing", value: "Sell more" }),
    ]);
    expect(brief.every((b) => b.value === null)).toBe(true);
  });

  it("joins several confirmed values in the same category", () => {
    const t = "Must have member login and class booking. Launch before 1 March.";
    const items = mergeCoverage(
      verifyItems(t, [
        { category: "features", status: "confirmed", value: "Member login", quote: "member login", note: null },
        { category: "features", status: "confirmed", value: "Class booking", quote: "class booking", note: null },
        { category: "deadline", status: "confirmed", value: "Before 1 March", quote: "before 1 March", note: null },
      ]).items,
      []
    );
    const brief = buildBrief(items);
    expect(brief.find((b) => b.category === "features")?.value).toBe("Member login; Class booking");
    expect(brief.find((b) => b.category === "deadline")?.value).toBe("Before 1 March");

    const checklist = buildChecklist(items);
    expect(checklist.map((c) => c.text)).toEqual([
      "Build feature: Member login",
      "Build feature: Class booking",
      "Deadline: Before 1 March",
    ]);
  });
});

describe("buildChecklist", () => {
  it("builds from confirmed items only", () => {
    const checklist = buildChecklist(merged);
    expect(checklist).toHaveLength(1);
    expect(checklist[0].text).toBe("Deliver: Website");
    expect(checklist[0].done).toBe(false);
  });

  it("is empty when nothing is confirmed", () => {
    expect(buildChecklist([mk({ category: "goal", status: "unclear", quote: "x" })])).toEqual([]);
    expect(buildChecklist(mergeCoverage([], []))).toEqual([]);
  });
});

describe("buildQuestions", () => {
  const questions = buildQuestions(merged);

  it("asks deadline, scope and definition of done first", () => {
    expect(questions.slice(0, 4).map((q) => q.category)).toEqual([
      "deadline",
      "pages_or_screens",
      "features",
      "definition_of_done",
    ]);
    expect(questions.slice(0, 4).every((q) => q.priority === 1)).toBe(true);
  });

  it("quotes the client's words for unclear items", () => {
    const deadline = questions.find((q) => q.category === "deadline")!;
    expect(deadline.text).toContain('"quickly"');
    const style = questions.find((q) => q.category === "brand_assets")!;
    expect(style.text).toContain('"modern"');
    expect(style.priority).toBe(2);
  });

  it("does not ask about confirmed categories", () => {
    expect(questions.some((q) => q.category === "deliverable_type")).toBe(false);
  });

  it("keeps the list short, sorted, with unique ids", () => {
    expect(questions).toHaveLength(8);
    const priorities = questions.map((q) => q.priority);
    expect(priorities).toEqual([...priorities].sort((a, b) => a - b));
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
  });

  it("respects a custom limit", () => {
    expect(buildQuestions(merged, 3)).toHaveLength(3);
  });

  it("returns nothing when every category is confirmed", () => {
    const all = CATEGORIES.map((c) =>
      mk({ category: c.id, status: "confirmed", value: "x", quote: "x" })
    );
    expect(buildQuestions(all)).toEqual([]);
  });

  it("still works in rules-only fallback mode", () => {
    const fallback = mergeCoverage([], ruleItems);
    expect(buildBrief(fallback).every((b) => b.value === null)).toBe(true);
    const q = buildQuestions(fallback);
    expect(q.some((x) => x.category === "deadline" && x.text.includes('"quickly"'))).toBe(true);
    expect(q.some((x) => x.category === "brand_assets" && x.text.includes('"modern"'))).toBe(true);
  });
});
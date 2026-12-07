import { describe, it, expect } from "vitest";
import { parseLlmOutput } from "../pipeline/schema";
import type { LlmItem } from "../pipeline/schema";
import { normalise, findQuote, verifyItems } from "../pipeline/verifier";

describe("parseLlmOutput", () => {
  it("parses valid JSON", () => {
    const raw = JSON.stringify({
      items: [{ category: "deliverable_type", status: "confirmed", value: "Website", quote: "website" }],
    });
    const r = parseLlmOutput(raw);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.items).toHaveLength(1);
      expect(r.invalidCount).toBe(0);
    }
  });

  it("accepts JSON wrapped in code fences", () => {
    const raw = '```json\n{"items": []}\n```';
    const r = parseLlmOutput(raw);
    expect(r.ok).toBe(true);
  });

  it("rejects text that is not JSON", () => {
    const r = parseLlmOutput("Sure! Here is your analysis:");
    expect(r.ok).toBe(false);
  });

  it("rejects JSON without an items array", () => {
    expect(parseLlmOutput('{"foo": 1}').ok).toBe(false);
    expect(parseLlmOutput('{"items": "nope"}').ok).toBe(false);
  });

  it("drops invalid items and counts them", () => {
    const raw = JSON.stringify({
      items: [
        { category: "deadline", status: "unclear", quote: "quickly" },
        { category: "timeline", status: "unclear", quote: "x" },
        { category: "goal", status: "maybe", quote: "y" },
        "garbage",
      ],
    });
    const r = parseLlmOutput(raw);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.items).toHaveLength(1);
      expect(r.invalidCount).toBe(3);
    }
  });

  it("ignores extra fields", () => {
    const raw = JSON.stringify({
      items: [{ category: "goal", status: "unclear", quote: "grow", extra: true }],
    });
    const r = parseLlmOutput(raw);
    expect(r.ok).toBe(true);
  });
});

describe("normalise", () => {
  it("lowercases, unifies quotes and collapses whitespace", () => {
    expect(normalise("  Hello   \u201CWorld\u201D\n").text).toBe('hello "world"');
  });

  it("keeps one offset entry per output character", () => {
    const n = normalise("A  b");
    expect(n.text).toBe("a b");
    expect(n.start).toHaveLength(n.text.length);
    expect(n.end).toHaveLength(n.text.length);
  });
});

describe("findQuote", () => {
  const text = "Build a modern website quickly.";

  it("finds an exact quote with correct offsets", () => {
    const hit = findQuote(text, "website");
    expect(hit).not.toBeNull();
    expect(text.slice(hit!.start, hit!.end)).toBe("website");
  });

  it("matches ignoring case and returns the original casing", () => {
    const hit = findQuote("Need it ASAP", "asap");
    expect(hit).not.toBeNull();
    expect("Need it ASAP".slice(hit!.start, hit!.end)).toBe("ASAP");
  });

  it("matches across extra whitespace and newlines", () => {
    const original = "Build  a\n modern site";
    const hit = findQuote(original, "a modern site");
    expect(hit).not.toBeNull();
    expect(original.slice(hit!.start, hit!.end)).toBe("a\n modern site");
  });

  it("matches curly vs straight apostrophes", () => {
    const original = "It\u2019s for kids";
    const hit = findQuote(original, "It's for kids");
    expect(hit).not.toBeNull();
    expect(original.slice(hit!.start, hit!.end)).toBe(original);
  });

  it("ignores quote marks the model wrapped around the quote", () => {
    const original = "He said \u201Cmake it pop\u201D today";
    const hit = findQuote(original, '"make it pop"');
    expect(hit).not.toBeNull();
    expect(original.slice(hit!.start, hit!.end)).toBe("make it pop");
  });

  it("returns correct offsets after an emoji", () => {
    const original = "\uD83D\uDE80 Build a website";
    const hit = findQuote(original, "website");
    expect(hit).not.toBeNull();
    expect(original.slice(hit!.start, hit!.end)).toBe("website");
  });

  it("rejects quotes that are not in the text", () => {
    expect(findQuote(text, "within 2 weeks")).toBeNull();
  });

  it("rejects quotes that skip words with an ellipsis", () => {
    expect(findQuote(text, "Build ... website")).toBeNull();
  });

  it("rejects empty and whitespace-only quotes", () => {
    expect(findQuote(text, "")).toBeNull();
    expect(findQuote(text, "   ")).toBeNull();
  });
});

describe("verifyItems", () => {
  const original = "Build a modern website quickly.";

  it("keeps real quotes and removes invented ones (the demo case)", () => {
    const llm: LlmItem[] = [
      { category: "deliverable_type", status: "confirmed", value: "Website", quote: "website" },
      { category: "brand_assets", status: "unclear", quote: "modern", note: "What style?" },
      { category: "deadline", status: "unclear", quote: "quickly", note: "What date?" },
      { category: "deadline", status: "confirmed", value: "2 weeks", quote: "within 2 weeks" },
      { category: "budget", status: "confirmed", value: "$500", quote: "$500" },
    ];
    const { items, stats } = verifyItems(original, llm);
    expect(items).toHaveLength(3);
    expect(stats).toEqual({ checked: 5, passed: 3, downgraded: 0, removed: 2 });
    expect(items.some((i) => i.category === "budget")).toBe(false);
  });

  it("replaces the model's quote with the exact slice and sets offsets", () => {
    const text = "Need it ASAP";
    const { items } = verifyItems(text, [
      { category: "deadline", status: "unclear", quote: "asap" },
    ]);
    expect(items[0].quote).toBe("ASAP");
    expect(items[0].quoteStart).toBe(8);
    expect(items[0].quoteEnd).toBe(12);
  });

  it("every returned quote is an exact slice of the original", () => {
    const { items } = verifyItems(original, [
      { category: "deliverable_type", status: "confirmed", quote: "WEBSITE" },
      { category: "deadline", status: "unclear", quote: "Quickly" },
    ]);
    for (const item of items) {
      expect(original.slice(item.quoteStart!, item.quoteEnd!)).toBe(item.quote);
    }
  });

  it("downgrades a confirmed item whose quote is vague for that category", () => {
    const text = "Need it ASAP";
    const { items, stats } = verifyItems(text, [
      { category: "deadline", status: "confirmed", value: "ASAP", quote: "ASAP" },
    ]);
    expect(items[0].status).toBe("unclear");
    expect(items[0].downgraded).toBe(true);
    expect(items[0].value).toBeNull();
    expect(items[0].note).toBeTruthy();
    expect(stats.downgraded).toBe(1);
    expect(stats.passed).toBe(1);
  });

  it("does not downgrade when the vague word belongs to another category", () => {
    const { items } = verifyItems(original, [
      { category: "deliverable_type", status: "confirmed", value: "Website", quote: "modern website" },
    ]);
    expect(items[0].status).toBe("confirmed");
    expect(items[0].downgraded).toBe(false);
  });

  it("uses the quote as the value when a confirmed item has none", () => {
    const { items } = verifyItems("Build a website", [
      { category: "deliverable_type", status: "confirmed", value: null, quote: "website" },
    ]);
    expect(items[0].value).toBe("website");
  });

  it("gives unclear items a default note and no value", () => {
    const { items } = verifyItems(original, [
      { category: "brand_assets", status: "unclear", quote: "modern", note: null },
    ]);
    expect(items[0].value).toBeNull();
    expect(items[0].note).toBe("Needs clarification.");
  });

  it("removes items with no quote at all", () => {
    const { items, stats } = verifyItems(original, [
      { category: "goal", status: "confirmed", value: "Sell more", quote: null },
    ]);
    expect(items).toHaveLength(0);
    expect(stats.removed).toBe(1);
  });

  it("ignores missing items from the LLM", () => {
    const { items, stats } = verifyItems(original, [
      { category: "deadline", status: "missing" },
    ]);
    expect(items).toHaveLength(0);
    expect(stats.checked).toBe(0);
  });

  it("handles an empty list", () => {
    const { items, stats } = verifyItems(original, []);
    expect(items).toEqual([]);
    expect(stats).toEqual({ checked: 0, passed: 0, downgraded: 0, removed: 0 });
  });
});
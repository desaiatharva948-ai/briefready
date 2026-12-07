import { describe, it, expect } from "vitest";
import { detectVagueTerms, detectSignals, vagueFlagsToItems } from "../pipeline/rules";
import { CATEGORIES, getCategory, taxonomyMatchesContract } from "../pipeline/taxonomy";
import { CATEGORY_IDS } from "../types";

describe("taxonomy", () => {
  it("has exactly 15 categories matching the contract", () => {
    expect(CATEGORIES).toHaveLength(15);
    expect(taxonomyMatchesContract()).toBe(true);
  });

  it("has unique ids and a question for each", () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    expect(ids.size).toBe(15);
    for (const id of CATEGORY_IDS) {
      expect(getCategory(id).question.length).toBeGreaterThan(5);
    }
  });

  it("ranks deadline, scope and definition of done as priority 1", () => {
    expect(getCategory("deadline").priority).toBe(1);
    expect(getCategory("pages_or_screens").priority).toBe(1);
    expect(getCategory("features").priority).toBe(1);
    expect(getCategory("definition_of_done").priority).toBe(1);
  });
});

describe("detectVagueTerms", () => {
  const text = "Build a modern website quickly.";

  it("finds modern and quickly with correct offsets", () => {
    const found = detectVagueTerms(text);
    expect(found.map((f) => f.term.toLowerCase())).toEqual(["modern", "quickly"]);
    for (const f of found) {
      expect(text.slice(f.start, f.end)).toBe(f.term);
    }
  });

  it("is case-insensitive and keeps the original casing", () => {
    const found = detectVagueTerms("Need it ASAP please");
    expect(found).toHaveLength(1);
    expect(found[0].term).toBe("ASAP");
  });

  it("does not match inside longer words", () => {
    expect(detectVagueTerms("A modernist, quickest website")).toEqual([]);
  });

  it("prefers the longest phrase over its parts", () => {
    const found = detectVagueTerms("Finish this as soon as possible");
    expect(found).toHaveLength(1);
    expect(found[0].term.toLowerCase()).toBe("as soon as possible");
  });

  it("handles hyphenated and spaced variants", () => {
    const found = detectVagueTerms("Make it user-friendly and user friendly");
    expect(found).toHaveLength(2);
  });

  it("returns nothing for empty or clear text", () => {
    expect(detectVagueTerms("")).toEqual([]);
    expect(detectVagueTerms("Deliver 5 pages by 2026-12-25")).toEqual([]);
  });

  it("maps vague words to sensible categories", () => {
    const found = detectVagueTerms("modern site, quickly, cheap");
    const byTerm = Object.fromEntries(found.map((f) => [f.term, f.category]));
    expect(byTerm["quickly"]).toBe("deadline");
    expect(byTerm["cheap"]).toBe("budget");
    expect(byTerm["modern"]).toBe("brand_assets");
  });
});

describe("vagueFlagsToItems", () => {
  it("creates Unclear items whose quotes are exact slices", () => {
    const text = "Build a modern website quickly.";
    const items = vagueFlagsToItems(detectVagueTerms(text));
    expect(items).toHaveLength(2);
    for (const item of items) {
      expect(item.status).toBe("unclear");
      expect(item.source).toBe("rules");
      expect(text.slice(item.quoteStart!, item.quoteEnd!)).toBe(item.quote);
    }
  });
});

describe("detectSignals", () => {
  it("finds dates and numbers", () => {
    const signals = detectSignals("I need 5 pages by 15 January");
    expect(signals.find((s) => s.kind === "number")?.text).toBe("5");
    expect(signals.find((s) => s.kind === "date")?.text).toBe("15 January");
  });

  it("finds ISO dates without also reporting their parts as numbers", () => {
    const signals = detectSignals("Due 2026-12-25");
    expect(signals).toHaveLength(1);
    expect(signals[0].kind).toBe("date");
  });

  it("finds relative dates", () => {
    const signals = detectSignals("Send it tomorrow");
    expect(signals[0].text).toBe("tomorrow");
  });

  it("returns nothing for plain text", () => {
    expect(detectSignals("Build a website")).toEqual([]);
  });
});
import { describe, it, expect } from "vitest";
import type { CategoryId, ReviewItem } from "../types";
import { CATEGORY_IDS, THEME_BY_CATEGORY, QUESTION_THEMES } from "../types";
import { CATEGORIES, getCategory } from "../pipeline/taxonomy";
import {
  buildQuestions,
  questionText,
  shortenQuote,
  MAX_QUESTIONS,
  MAX_QUOTE_CHARS_IN_TEXT,
} from "../pipeline/questions";

interface Unclear {
  category: CategoryId;
  quote: string;
  hedged?: boolean;
}

/** All 15 categories: some confirmed, some unclear (with quotes), the rest missing. */
function scenario(confirmed: CategoryId[], unclear: Unclear[] = []): ReviewItem[] {
  const base = (category: CategoryId, n: number): ReviewItem => ({
    id: `i-${n}`,
    category,
    status: "missing",
    label: getCategory(category).label,
    value: null,
    quote: null,
    quoteStart: null,
    quoteEnd: null,
    note: null,
    source: "taxonomy",
    downgraded: false,
    downgradeReason: null,
  });
  const items: ReviewItem[] = [];
  let n = 0;
  for (const c of CATEGORY_IDS) {
    const u = unclear.filter((x) => x.category === c);
    if (confirmed.includes(c)) {
      items.push({ ...base(c, ++n), status: "confirmed", value: "x", quote: "x", source: "llm" });
    } else if (u.length > 0) {
      for (const x of u) {
        items.push({
          ...base(c, ++n),
          status: "unclear",
          quote: x.quote,
          source: "llm",
          downgraded: x.hedged === true,
          downgradeReason: x.hedged ? "hedged" : null,
        });
      }
    } else {
      items.push(base(c, ++n));
    }
  }
  return items;
}

const demo = () =>
  scenario(["deliverable_type"], [
    { category: "brand_assets", quote: "modern" },
    { category: "deadline", quote: "quickly" },
  ]);

describe("taxonomy question wording", () => {
  it("every question and follow-up is a polite question", () => {
    for (const c of CATEGORIES) {
      for (const q of [c.question, c.followUp]) {
        expect(q.trim().endsWith("?")).toBe(true);
        expect(q[0]).toBe(q[0].toUpperCase());
        expect(q).not.toContain("undefined");
      }
    }
  });

  it("priority 1 is deliverable, scope, deadline and definition of done", () => {
    const p1 = CATEGORIES.filter((c) => c.priority === 1).map((c) => c.id);
    expect(p1).toEqual(["deliverable_type", "pages_or_screens", "features", "deadline", "definition_of_done"]);
  });
});

describe("buildQuestions: ranking by impact", () => {
  it("asks deadline, scope and definition of done first (demo request)", () => {
    const qs = buildQuestions(demo());
    expect(qs.slice(0, 4).map((q) => q.category)).toEqual([
      "deadline",
      "pages_or_screens",
      "features",
      "definition_of_done",
    ]);
    expect(qs.slice(0, 4).every((q) => q.priority === 1)).toBe(true);
  });

  it("asks what is being built first when the client never said", () => {
    const qs = buildQuestions(scenario([]));
    expect(qs[0].category).toBe("deliverable_type");
    expect(qs[0].priority).toBe(1);
  });

  it("puts vague answers before silence at the same priority", () => {
    const qs = buildQuestions(scenario([], [{ category: "deadline", quote: "ASAP" }]));
    expect(qs[0].category).toBe("deadline");
    expect(qs[1].category).toBe("deliverable_type");
  });

  it("never ranks a vague category below priority 2", () => {
    const qs = buildQuestions(scenario(["deliverable_type"], [{ category: "brand_assets", quote: "modern" }]), 15);
    const style = qs.find((q) => q.category === "brand_assets")!;
    expect(style.priority).toBe(2);
  });

  it("is sorted by priority, has unique ids and respects the limit", () => {
    const qs = buildQuestions(demo());
    expect(qs).toHaveLength(MAX_QUESTIONS);
    const p = qs.map((q) => q.priority);
    expect(p).toEqual([...p].sort((a, b) => a - b));
    expect(qs.map((q) => q.id)).toEqual(qs.map((_, i) => `q-${i + 1}`));
    expect(buildQuestions(demo(), 3)).toHaveLength(3);
    expect(buildQuestions(demo(), 0)).toEqual([]);
  });

  it("does not ask about confirmed categories and returns nothing when all are confirmed", () => {
    expect(buildQuestions(demo()).some((q) => q.category === "deliverable_type")).toBe(false);
    expect(buildQuestions(scenario([...CATEGORY_IDS]))).toEqual([]);
  });
});

describe("buildQuestions: themes", () => {
  it("every question carries the theme of its category", () => {
    for (const q of buildQuestions(scenario([]), 15)) {
      expect(q.theme).toBe(THEME_BY_CATEGORY[q.category]);
    }
  });

  it("covers all six themes when everything is missing", () => {
    const themes = new Set(buildQuestions(scenario([]), 15).map((q) => q.theme));
    expect(themes.size).toBe(QUESTION_THEMES.length);
  });

  it("asks one question per category, with different wording each", () => {
    const qs = buildQuestions(scenario([]), 15);
    expect(qs).toHaveLength(15);
    expect(new Set(qs.map((q) => q.text)).size).toBe(15);
    expect(new Set(qs.map((q) => q.category)).size).toBe(15);
  });
});

describe("buildQuestions: polite wording that quotes the client", () => {
  it("quotes vague words back, then asks the follow-up", () => {
    const qs = buildQuestions(demo());
    const deadline = qs.find((q) => q.category === "deadline")!;
    expect(deadline.text).toBe('You mentioned "quickly". Could you tell me the exact date you need this by?');
    expect(deadline.quotes).toEqual(["quickly"]);
    const style = qs.find((q) => q.category === "brand_assets")!;
    expect(style.text).toBe(
      'You mentioned "modern". Could you share a few examples you like, so I can see what that means to you?'
    );
  });

  it("uses the standard question and no quotes when the client said nothing", () => {
    const qs = buildQuestions(demo());
    const pages = qs.find((q) => q.category === "pages_or_screens")!;
    expect(pages.text).toBe(getCategory("pages_or_screens").question);
    expect(pages.quotes).toEqual([]);
  });

  it("acknowledges that the client sounded unsure, when every quote was hedged", () => {
    const qs = buildQuestions(
      scenario(["deliverable_type"], [{ category: "deadline", quote: "Maybe launch before 1 March, not sure", hedged: true }])
    );
    const deadline = qs.find((q) => q.category === "deadline")!;
    expect(deadline.text).toBe(
      'You mentioned "Maybe launch before 1 March, not sure", but it sounded like you are not sure yet. Could you tell me the exact date you need this by?'
    );
  });

  it("uses the plain lead when the quotes are a mix of hedged and vague", () => {
    const qs = buildQuestions(
      scenario(["deliverable_type"], [
        { category: "deadline", quote: "ASAP" },
        { category: "deadline", quote: "maybe March", hedged: true },
      ])
    );
    const deadline = qs.find((q) => q.category === "deadline")!;
    expect(deadline.text.startsWith('You mentioned "ASAP" and "maybe March". ')).toBe(true);
    expect(deadline.text).not.toContain("not sure yet");
  });

  it("quotes at most three phrases, without repeats, and keeps them exact", () => {
    const qs = buildQuestions(
      scenario(["deliverable_type"], [
        { category: "features", quote: "simple" },
        { category: "features", quote: "Simple" },
        { category: "features", quote: "easy" },
        { category: "features", quote: "robust" },
        { category: "features", quote: "secure" },
      ])
    );
    const f = qs.find((q) => q.category === "features")!;
    expect(f.quotes).toEqual(["simple", "easy", "robust"]);
    expect(f.text.startsWith('You mentioned "simple", "easy" and "robust". ')).toBe(true);
  });

  it("shortens a very long quote in the text but keeps the full quote in `quotes`", () => {
    const long = "we would like it to be modern and clean and professional and also friendly to everyone who visits it often";
    const qs = buildQuestions(scenario(["deliverable_type"], [{ category: "brand_assets", quote: long }]));
    const q = qs.find((x) => x.category === "brand_assets")!;
    expect(q.quotes).toEqual([long]);
    expect(q.text).toContain("\u2026");
    expect(q.text).not.toContain(long);
    const shown = /"([^"]*)"/.exec(q.text)![1];
    expect(Array.from(shown).length).toBeLessThanOrEqual(MAX_QUOTE_CHARS_IN_TEXT);
    expect(long.startsWith(shown.replace("\u2026", ""))).toBe(true);
  });

  it("never uses the old blunt wording", () => {
    for (const q of buildQuestions(demo(), 15)) {
      expect(q.text).not.toContain("You wrote");
      expect(q.text[0]).toBe(q.text[0].toUpperCase());
    }
  });
});

describe("shortenQuote and questionText", () => {
  it("leaves short quotes alone", () => {
    expect(shortenQuote("by Friday")).toBe("by Friday");
  });

  it("cuts at a word boundary and marks the cut", () => {
    const s = shortenQuote("word ".repeat(40).trim());
    expect(s.endsWith("\u2026")).toBe(true);
    expect(s.endsWith(" \u2026")).toBe(false);
    expect(Array.from(s).length).toBeLessThanOrEqual(MAX_QUOTE_CHARS_IN_TEXT);
  });

  it("does not split an emoji", () => {
    const s = shortenQuote("\uD83D\uDE80".repeat(200));
    expect(() => encodeURIComponent(s)).not.toThrow();
  });

  it("falls back to the standard question with no quotes", () => {
    expect(questionText(getCategory("budget"), [], false)).toBe(getCategory("budget").question);
  });
});
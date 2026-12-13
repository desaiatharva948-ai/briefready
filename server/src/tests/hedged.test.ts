import { describe, it, expect } from "vitest";
import type { LlmItem } from "../pipeline/schema";
import { verifyItems } from "../pipeline/verifier";

describe("verifyItems: hedged items", () => {
  it("downgrades a Confirmed item that sits in hedged wording", () => {
    const text = "Maybe launch before 1 March, not sure.";
    const llm: LlmItem[] = [
      { category: "deadline", status: "confirmed", value: "before 1 March", quote: "before 1 March" },
    ];
    const { items, stats, rejected } = verifyItems(text, llm);
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe("unclear");
    expect(items[0].downgraded).toBe(true);
    expect(items[0].downgradeReason).toBe("hedged");
    expect(items[0].value).toBeNull();
    expect(items[0].note).toContain("sounded unsure");
    expect(items[0].note).toContain("Maybe");
    expect(stats).toEqual({ checked: 1, passed: 1, downgraded: 1, removed: 0 });
    expect(rejected).toEqual([]);
  });

  it("keeps an approximation Confirmed", () => {
    const text = "Budget is around 40000 rupees.";
    const { items, stats } = verifyItems(text, [
      { category: "budget", status: "confirmed", value: "Around 40000 rupees", quote: "around 40000 rupees" },
    ]);
    expect(items[0].status).toBe("confirmed");
    expect(items[0].downgraded).toBe(false);
    expect(items[0].downgradeReason).toBeNull();
    expect(items[0].value).toBe("Around 40000 rupees");
    expect(stats.downgraded).toBe(0);
  });

  it("only downgrades the hedged detail, not firm ones in other sentences", () => {
    const text = "Maybe add payments. Must have member login.";
    const { items, stats } = verifyItems(text, [
      { category: "features", status: "confirmed", value: "payments", quote: "payments" },
      { category: "features", status: "confirmed", value: "member login", quote: "member login" },
    ]);
    const byQuote = Object.fromEntries(items.map((i) => [i.quote, i]));
    expect(byQuote["payments"].status).toBe("unclear");
    expect(byQuote["payments"].downgradeReason).toBe("hedged");
    expect(byQuote["member login"].status).toBe("confirmed");
    expect(stats.downgraded).toBe(1);
  });

  it("a vague word wins over a hedge as the reason", () => {
    const { items, stats } = verifyItems("Maybe ASAP", [
      { category: "deadline", status: "confirmed", value: "ASAP", quote: "ASAP" },
    ]);
    expect(items[0].status).toBe("unclear");
    expect(items[0].downgradeReason).toBe("vague_word");
    expect(stats.downgraded).toBe(1);
  });

  it("counts one downgrade per item, never two", () => {
    const { stats } = verifyItems("Maybe launch in March, not sure.", [
      { category: "deadline", status: "confirmed", quote: "in March" },
    ]);
    expect(stats.downgraded).toBe(1);
  });

  it("leaves an Unclear item from the AI exactly as it was", () => {
    const { items, stats } = verifyItems("Maybe a blog", [
      { category: "features", status: "unclear", quote: "a blog", note: "Which blog features?" },
    ]);
    expect(items[0].status).toBe("unclear");
    expect(items[0].downgraded).toBe(false);
    expect(items[0].downgradeReason).toBeNull();
    expect(items[0].note).toBe("Which blog features?");
    expect(stats.downgraded).toBe(0);
  });

  it("the quote and its offsets stay exact after a downgrade", () => {
    const text = "I think we launch on 5 May.";
    const { items } = verifyItems(text, [
      { category: "deadline", status: "confirmed", value: "5 May", quote: "5 May" },
    ]);
    expect(items[0].downgradeReason).toBe("hedged");
    expect(text.slice(items[0].quoteStart!, items[0].quoteEnd!)).toBe(items[0].quote);
  });

  it("a firm request is untouched", () => {
    const text = "Deliver 5 pages by 15 January. Must have member login.";
    const { items, stats } = verifyItems(text, [
      { category: "pages_or_screens", status: "confirmed", value: "5 pages", quote: "5 pages" },
      { category: "deadline", status: "confirmed", value: "by 15 January", quote: "by 15 January" },
      { category: "features", status: "confirmed", value: "member login", quote: "member login" },
    ]);
    expect(items.every((i) => i.status === "confirmed")).toBe(true);
    expect(stats.downgraded).toBe(0);
  });
});
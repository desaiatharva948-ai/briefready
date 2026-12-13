import { describe, it, expect } from "vitest";
import type { LlmItem } from "../pipeline/schema";
import { verifyItems, MAX_CLAIM_TEXT } from "../pipeline/verifier";

const text = "Build a modern website quickly.";

describe("verifyItems: rejected claims", () => {
  it("records an invented quote with the reason and what the AI claimed", () => {
    const llm: LlmItem[] = [
      { category: "deadline", status: "confirmed", value: "2 weeks", quote: "within 2 weeks" },
    ];
    const { items, rejected, stats } = verifyItems(text, llm);
    expect(items).toHaveLength(0);
    expect(stats.removed).toBe(1);
    expect(rejected).toEqual([
      {
        id: "rej-1",
        category: "deadline",
        claimedStatus: "confirmed",
        claimedQuote: "within 2 weeks",
        claimedValue: "2 weeks",
        reason: "quote_not_found",
      },
    ]);
  });

  it("uses no_quote when the AI gave no quote at all (null, empty or blank)", () => {
    const llm: LlmItem[] = [
      { category: "goal", status: "confirmed", value: "Sell more", quote: null },
      { category: "audience", status: "unclear", quote: "" },
      { category: "budget", status: "confirmed", value: "$500", quote: "   " },
      { category: "platform", status: "confirmed", value: "Web" },
    ];
    const { rejected } = verifyItems(text, llm);
    expect(rejected).toHaveLength(4);
    expect(rejected.every((r) => r.reason === "no_quote")).toBe(true);
    expect(rejected.every((r) => r.claimedQuote === null)).toBe(true);
    expect(rejected[0].claimedValue).toBe("Sell more");
    expect(rejected[3].claimedValue).toBe("Web");
  });

  it("keeps the claimed status (confirmed or unclear)", () => {
    const { rejected } = verifyItems(text, [
      { category: "audience", status: "unclear", quote: "for teenagers", note: "Who?" },
    ]);
    expect(rejected[0].claimedStatus).toBe("unclear");
    expect(rejected[0].claimedValue).toBeNull();
  });

  it("rejected.length always equals stats.removed", () => {
    const llm: LlmItem[] = [
      { category: "deliverable_type", status: "confirmed", value: "Website", quote: "website" },
      { category: "deadline", status: "confirmed", value: "soon", quote: "by Friday" },
      { category: "goal", status: "confirmed", value: "Grow", quote: null },
      { category: "brand_assets", status: "unclear", quote: "modern", note: "Style?" },
      { category: "budget", status: "confirmed", value: "$5", quote: "$5" },
    ];
    const { items, rejected, stats } = verifyItems(text, llm);
    expect(items).toHaveLength(2);
    expect(rejected).toHaveLength(3);
    expect(rejected.length).toBe(stats.removed);
    expect(stats.checked).toBe(stats.passed + stats.removed);
  });

  it("does not report items that passed, or missing items from the AI", () => {
    const { rejected, stats } = verifyItems(text, [
      { category: "deliverable_type", status: "confirmed", value: "Website", quote: "website" },
      { category: "deadline", status: "missing" },
    ]);
    expect(rejected).toEqual([]);
    expect(stats.checked).toBe(1);
  });

  it("does not report a downgrade as a rejection", () => {
    const { items, rejected, stats } = verifyItems("Need it ASAP", [
      { category: "deadline", status: "confirmed", value: "ASAP", quote: "ASAP" },
    ]);
    expect(items[0].status).toBe("unclear");
    expect(items[0].downgradeReason).toBe("vague_word");
    expect(stats.downgraded).toBe(1);
    expect(rejected).toEqual([]);
  });

  it("numbers rejections in order, with unique ids", () => {
    const { rejected } = verifyItems(text, [
      { category: "goal", status: "confirmed", quote: "to win" },
      { category: "audience", status: "confirmed", quote: "for kids" },
      { category: "budget", status: "confirmed", quote: "cheap" },
    ]);
    expect(rejected.map((r) => r.id)).toEqual(["rej-1", "rej-2", "rej-3"]);
  });

  it("shortens very long claimed text, so a bad AI answer cannot bloat the response", () => {
    const long = "x".repeat(5000);
    const { rejected } = verifyItems(text, [
      { category: "goal", status: "confirmed", value: long, quote: long },
    ]);
    expect(Array.from(rejected[0].claimedQuote!).length).toBe(MAX_CLAIM_TEXT);
    expect(rejected[0].claimedQuote!.endsWith("\u2026")).toBe(true);
    expect(Array.from(rejected[0].claimedValue!).length).toBe(MAX_CLAIM_TEXT);
  });

  it("never cuts an emoji in half when shortening", () => {
    const emoji = "\uD83D\uDE80".repeat(300);
    const { rejected } = verifyItems(text, [{ category: "goal", status: "confirmed", quote: emoji }]);
    const q = rejected[0].claimedQuote!;
    expect(Array.from(q).length).toBe(MAX_CLAIM_TEXT);
    expect(() => encodeURIComponent(q)).not.toThrow();
  });

  it("an empty AI list gives an empty rejected list", () => {
    expect(verifyItems(text, []).rejected).toEqual([]);
  });
});
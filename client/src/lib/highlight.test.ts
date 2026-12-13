import { describe, it, expect } from "vitest";
import type { ReviewItem } from "../types";
import { buildSegments } from "./highlight";

const TEXT = "Build a modern website quickly.";

function mk(
  id: string,
  status: ReviewItem["status"],
  quote: string | null,
  from = 0
): ReviewItem {
  const start = quote === null ? null : TEXT.indexOf(quote, from);
  return {
    id,
    category: "features",
    status,
    label: "L",
    value: null,
    quote,
    quoteStart: start,
    quoteEnd: start === null ? null : start + (quote as string).length,
    note: null,
    source: "llm",
    downgraded: false,
    downgradeReason: null,
  };
}

describe("buildSegments", () => {
  it("returns nothing for empty text", () => {
    expect(buildSegments("", [])).toEqual([]);
  });

  it("returns one plain segment when nothing is highlighted", () => {
    expect(buildSegments(TEXT, [])).toEqual([{ text: TEXT, status: null, itemIds: [], primaryId: null }]);
  });

  it("splits around a highlighted quote and remembers its item", () => {
    const segs = buildSegments(TEXT, [mk("a", "confirmed", "website")]);
    expect(segs.map((s) => s.text)).toEqual(["Build a modern ", "website", " quickly."]);
    expect(segs[1]).toMatchObject({ status: "confirmed", itemIds: ["a"], primaryId: "a" });
    expect(segs[0]).toMatchObject({ status: null, itemIds: [], primaryId: null });
  });

  it("segments always join back into the original text", () => {
    const items = [mk("a", "confirmed", "modern website"), mk("b", "unclear", "modern"), mk("c", "unclear", "quickly")];
    expect(buildSegments(TEXT, items).map((s) => s.text).join("")).toBe(TEXT);
  });

  it("an Unclear quote inside a Confirmed one wins the overlap and is the primary item", () => {
    const items = [mk("conf", "confirmed", "modern website"), mk("unc", "unclear", "modern")];
    const segs = buildSegments(TEXT, items);
    const modern = segs.find((s) => s.text === "modern")!;
    expect(modern.status).toBe("unclear");
    expect(modern.itemIds).toEqual(["unc", "conf"]);
    expect(modern.primaryId).toBe("unc");
    const rest = segs.find((s) => s.text === " website")!;
    expect(rest.status).toBe("confirmed");
    expect(rest.primaryId).toBe("conf");
  });

  it("of two overlapping Confirmed quotes, the shorter one is primary", () => {
    const items = [mk("long", "confirmed", "modern website"), mk("short", "confirmed", "website")];
    const seg = buildSegments(TEXT, items).find((s) => s.text === "website")!;
    expect(seg.primaryId).toBe("short");
    expect(seg.itemIds).toEqual(["short", "long"]);
  });

  it("ignores Missing items and items without offsets", () => {
    const missing = mk("m", "missing", null);
    const noOffsets: ReviewItem = { ...mk("x", "unclear", "modern"), quoteStart: null, quoteEnd: null };
    expect(buildSegments(TEXT, [missing, noOffsets])).toHaveLength(1);
  });

  it("clamps offsets that run past the text", () => {
    const item: ReviewItem = { ...mk("a", "unclear", "quickly."), quoteEnd: 999 };
    const segs = buildSegments(TEXT, [item]);
    expect(segs.map((s) => s.text).join("")).toBe(TEXT);
    expect(segs[segs.length - 1].status).toBe("unclear");
  });

  it("keeps touching quotes from different items as separate segments", () => {
    const items = [mk("a", "unclear", "modern"), mk("b", "unclear", " website")];
    const segs = buildSegments(TEXT, items).filter((s) => s.status === "unclear");
    expect(segs.map((s) => s.primaryId)).toEqual(["a", "b"]);
  });

  it("two items on the exact same words share one segment", () => {
    const items = [mk("a", "confirmed", "website"), mk("b", "unclear", "website")];
    const seg = buildSegments(TEXT, items).find((s) => s.text === "website")!;
    expect(seg.itemIds).toEqual(["b", "a"]);
    expect(seg.primaryId).toBe("b");
  });
});
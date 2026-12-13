import type { ReviewItem } from "../types";

export interface Segment {
  text: string;
  status: "confirmed" | "unclear" | null;
  /** Ids of every item whose quote covers this segment. Empty for plain text. */
  itemIds: string[];
  /** The item a click on this segment selects: Unclear first, then the shortest quote. */
  primaryId: string | null;
}

interface Span {
  id: string;
  start: number;
  end: number;
  status: "confirmed" | "unclear";
}

/**
 * Splits `text` into plain and highlighted segments using the verified quote offsets.
 * Overlapping quotes are split at their boundaries. Where an Unclear quote overlaps a Confirmed one,
 * the segment is shown as Unclear, because vague words matter most.
 * Every segment remembers which items cover it, so a click can select the right one.
 */
export function buildSegments(text: string, items: ReviewItem[]): Segment[] {
  if (!text) return [];

  const spans: Span[] = [];
  for (const item of items) {
    if (item.status === "missing") continue;
    if (item.quoteStart === null || item.quoteEnd === null) continue;
    const start = Math.max(0, item.quoteStart);
    const end = Math.min(text.length, item.quoteEnd);
    if (end > start) spans.push({ id: item.id, start, end, status: item.status });
  }

  if (spans.length === 0) return [{ text, status: null, itemIds: [], primaryId: null }];

  const points = new Set<number>([0, text.length]);
  for (const s of spans) {
    points.add(s.start);
    points.add(s.end);
  }
  const sorted = Array.from(points).sort((a, b) => a - b);

  const segments: Segment[] = [];
  for (let k = 0; k < sorted.length - 1; k++) {
    const a = sorted[k];
    const b = sorted[k + 1];
    const covering = spans
      .filter((s) => s.start <= a && s.end >= b)
      .sort(
        (x, y) =>
          (x.status === y.status ? 0 : x.status === "unclear" ? -1 : 1) || x.end - x.start - (y.end - y.start)
      );

    const status = covering.some((s) => s.status === "unclear")
      ? "unclear"
      : covering.length > 0
        ? "confirmed"
        : null;
    const itemIds = covering.map((s) => s.id);

    const last = segments[segments.length - 1];
    if (last && last.status === status && last.itemIds.join(" ") === itemIds.join(" ")) {
      last.text += text.slice(a, b);
    } else {
      segments.push({ text: text.slice(a, b), status, itemIds, primaryId: itemIds[0] ?? null });
    }
  }
  return segments;
}
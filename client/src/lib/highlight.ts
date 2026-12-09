import type { ReviewItem } from "../types";

export interface Segment {
  text: string;
  status: "confirmed" | "unclear" | null;
}

interface Span {
  start: number;
  end: number;
  status: "confirmed" | "unclear";
}

/** Splits `text` into plain and highlighted segments using the verified quote offsets. */
export function buildSegments(text: string, items: ReviewItem[]): Segment[] {
  const spans: Span[] = [];
  for (const item of items) {
    if (item.status === "missing") continue;
    if (item.quoteStart === null || item.quoteEnd === null) continue;
    const start = Math.max(0, item.quoteStart);
    const end = Math.min(text.length, item.quoteEnd);
    if (end > start) spans.push({ start, end, status: item.status });
  }

  if (!text) return [];
  if (spans.length === 0) return [{ text, status: null }];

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
    const covering = spans.filter((s) => s.start <= a && s.end >= b);
    const status = covering.some((s) => s.status === "unclear")
      ? "unclear"
      : covering.length > 0
        ? "confirmed"
        : null;

    const last = segments[segments.length - 1];
    if (last && last.status === status) {
      last.text += text.slice(a, b);
    } else {
      segments.push({ text: text.slice(a, b), status });
    }
  }
  return segments;
}
import type { ReviewItem, Status } from "../types";
import { CATEGORIES } from "./taxonomy";

const ORDER = new Map(CATEGORIES.map((c, i) => [c.id, i]));

function spansOverlap(a: ReviewItem, b: ReviewItem): boolean {
  if (a.quoteStart === null || a.quoteEnd === null) return false;
  if (b.quoteStart === null || b.quoteEnd === null) return false;
  return a.quoteStart < b.quoteEnd && b.quoteStart < a.quoteEnd;
}

function key(i: ReviewItem): string {
  return `${i.category}|${i.status}|${i.quoteStart}|${i.quoteEnd}`;
}

/**
 * Combines verified LLM items and rules-layer items, then guarantees coverage:
 * every one of the 15 categories appears at least once. Categories with no evidence
 * are added as Missing (no quote, no value).
 *
 * Duplicate handling:
 * - exact duplicates (same category, status and text span) are dropped
 * - a rules item is dropped if an LLM item already covers the same words
 *   (any non-confirmed LLM item, or a confirmed one in the same category)
 */
export function mergeCoverage(llmItems: ReviewItem[], ruleItems: ReviewItem[]): ReviewItem[] {
  const merged: ReviewItem[] = [];
  const seen = new Set<string>();

  const add = (item: ReviewItem) => {
    if (item.quote !== null) {
      const k = key(item);
      if (seen.has(k)) return;
      seen.add(k);
    }
    merged.push(item);
  };

  const llm = llmItems.filter((i) => i.status !== "missing");
  llm.forEach(add);

  for (const rule of ruleItems) {
    const covered = llm.some(
      (l) => spansOverlap(l, rule) && (l.status !== "confirmed" || l.category === rule.category)
    );
    if (!covered) add(rule);
  }

  const present = new Set(merged.map((i) => i.category));
  for (const def of CATEGORIES) {
    if (present.has(def.id)) continue;
    merged.push({
      id: `missing-${def.id}`,
      category: def.id,
      status: "missing",
      label: def.label,
      value: null,
      quote: null,
      quoteStart: null,
      quoteEnd: null,
      note: null,
      source: "taxonomy",
      downgraded: false,
      downgradeReason: null,
    });
  }

  return merged.sort(
    (a, b) =>
      (ORDER.get(a.category) ?? 0) - (ORDER.get(b.category) ?? 0) ||
      (a.quoteStart ?? Number.MAX_SAFE_INTEGER) - (b.quoteStart ?? Number.MAX_SAFE_INTEGER)
  );
}

export function countByStatus(items: ReviewItem[]): Record<Status, number> {
  const counts: Record<Status, number> = { confirmed: 0, unclear: 0, missing: 0 };
  for (const i of items) counts[i.status]++;
  return counts;
}
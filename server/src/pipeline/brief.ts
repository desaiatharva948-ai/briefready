import type { BriefField, CategoryId, ChecklistItem, ReviewItem } from "../types";
import { CATEGORIES } from "./taxonomy";

/**
 * One row per category, in taxonomy order. Built from CONFIRMED items only.
 * value === null means "To be confirmed".
 */
export function buildBrief(items: ReviewItem[]): BriefField[] {
  return CATEGORIES.map((def) => {
    const values: string[] = [];
    const seen = new Set<string>();

    for (const item of items) {
      if (item.category !== def.id || item.status !== "confirmed") continue;
      const v = (item.value ?? item.quote ?? "").trim();
      if (!v) continue;
      const k = v.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      values.push(v);
    }

    return { category: def.id, label: def.label, value: values.length ? values.join("; ") : null };
  });
}

const PREFIX: Partial<Record<CategoryId, string>> = {
  deliverable_type: "Deliver",
  features: "Build feature",
  deadline: "Deadline",
  content_owner: "Content provided by",
  definition_of_done: "Done when",
};

/** One checklist line per confirmed detail. Nothing is added that the client did not say. */
export function buildChecklist(items: ReviewItem[]): ChecklistItem[] {
  const out: ChecklistItem[] = [];
  const seen = new Set<string>();

  for (const def of CATEGORIES) {
    for (const item of items) {
      if (item.category !== def.id || item.status !== "confirmed") continue;
      const v = (item.value ?? item.quote ?? "").trim();
      if (!v) continue;
      const text = `${PREFIX[def.id] ?? def.label}: ${v}`;
      const k = text.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ id: `check-${out.length + 1}`, text, done: false });
    }
  }
  return out;
}
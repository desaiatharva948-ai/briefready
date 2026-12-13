import { THEME_BY_CATEGORY } from "../types";
import type { ClientQuestion, ReviewItem } from "../types";
import { CATEGORIES } from "./taxonomy";

/** Keeps the list short and usable. */
export const MAX_QUESTIONS = 8;

function joinQuotes(quotes: string[]): string {
  const q = quotes.map((s) => `"${s}"`);
  if (q.length <= 1) return q.join("");
  return `${q.slice(0, -1).join(", ")} and ${q[q.length - 1]}`;
}

/**
 * One question per category that has no confirmed detail.
 * - Unclear categories quote the client's own words back.
 * - Order: priority (deadline, scope, definition of done first), then unclear before missing,
 *   then taxonomy order. Unclear items are never lower than priority 2.
 */
export function buildQuestions(items: ReviewItem[], max = MAX_QUESTIONS): ClientQuestion[] {
  const candidates: Array<{
    question: Omit<ClientQuestion, "id">;
    unclear: boolean;
    order: number;
  }> = [];

  CATEGORIES.forEach((def, order) => {
    const inCategory = items.filter((i) => i.category === def.id);
    if (inCategory.some((i) => i.status === "confirmed")) return;

    const quotes: string[] = [];
    const seen = new Set<string>();
    for (const i of inCategory) {
      if (i.status !== "unclear" || !i.quote) continue;
      const k = i.quote.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      quotes.push(i.quote);
    }

    const unclear = quotes.length > 0;
    candidates.push({
      question: {
        text: unclear ? `You wrote ${joinQuotes(quotes.slice(0, 3))}. ${def.question}` : def.question,
        priority: (unclear ? Math.min(def.priority, 2) : def.priority) as 1 | 2 | 3,
        category: def.id,
        theme: THEME_BY_CATEGORY[def.id],
        quotes: unclear ? quotes.slice(0, 3) : [],
      },
      unclear,
      order,
    });
  });

  candidates.sort(
    (a, b) =>
      a.question.priority - b.question.priority ||
      Number(b.unclear) - Number(a.unclear) ||
      a.order - b.order
  );

  return candidates
    .slice(0, Math.max(0, max))
    .map((c, i) => ({ id: `q-${i + 1}`, ...c.question }));
}
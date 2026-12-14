import type { ClientQuestion, ReviewItem } from "../types";
import { THEME_BY_CATEGORY } from "../types";
import { CATEGORIES } from "./taxonomy";
import type { CategoryDef } from "./taxonomy";

/** Keeps the list short and usable. */
export const MAX_QUESTIONS = 8;
/** At most this many of the client's phrases are quoted back in one question. */
export const MAX_QUOTES_PER_QUESTION = 3;
/** A very long quote is shortened in the question text (the full quote stays in `quotes`). */
export const MAX_QUOTE_CHARS_IN_TEXT = 80;

/** Shortens at a word boundary and marks the cut, so the text never claims more than the client wrote. */
export function shortenQuote(quote: string): string {
  const chars = Array.from(quote);
  if (chars.length <= MAX_QUOTE_CHARS_IN_TEXT) return quote;
  const cut = chars.slice(0, MAX_QUOTE_CHARS_IN_TEXT - 1).join("");
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trimEnd() + "\u2026";
}

function joinQuotes(quotes: string[]): string {
  const q = quotes.map((s) => `"${s}"`);
  if (q.length <= 1) return q.join("");
  return `${q.slice(0, -1).join(", ")} and ${q[q.length - 1]}`;
}

/**
 * The polite, client-facing text of one question.
 * - Nothing was said: the category's standard question.
 * - Vague wording was said: quote it back, then ask the category's follow-up.
 * - The client sounded unsure about it: say so gently, then ask the follow-up.
 */
export function questionText(def: CategoryDef, quotes: string[], hedged: boolean): string {
  if (quotes.length === 0) return def.question;
  const lead = `You mentioned ${joinQuotes(quotes.map(shortenQuote))}`;
  return hedged
    ? `${lead}, but it sounded like you are not sure yet. ${def.followUp}`
    : `${lead}. ${def.followUp}`;
}

/**
 * One question per category that has no confirmed detail, ranked by impact:
 *  1. priority (deliverable, deadline, scope and definition of done first),
 *  2. then categories where the client was vague before categories where they said nothing,
 *  3. then taxonomy order.
 * An Unclear category is never ranked below priority 2: the client already touched on it.
 * Each question carries its theme (scope, timeline, money, content, design, handover) so the
 * interface can group them, and the exact client phrases it refers to.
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
    let allHedged = true;
    for (const i of inCategory) {
      if (i.status !== "unclear" || !i.quote) continue;
      const k = i.quote.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      quotes.push(i.quote);
      if (i.downgradeReason !== "hedged") allHedged = false;
    }

    const unclear = quotes.length > 0;
    const used = quotes.slice(0, MAX_QUOTES_PER_QUESTION);
    candidates.push({
      question: {
        text: questionText(def, used, unclear && allHedged),
        priority: (unclear ? Math.min(def.priority, 2) : def.priority) as 1 | 2 | 3,
        category: def.id,
        theme: THEME_BY_CATEGORY[def.id],
        quotes: used,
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
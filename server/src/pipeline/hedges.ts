/**
 * Hedge detection (Improvement 1).
 *
 * A "hedge" is wording where the client signals they are not sure or not committed:
 * "maybe", "not sure", "if possible", "something like", "I guess".
 * A detail that sits inside a hedge is not firm, so it must not be Confirmed.
 *
 * Approximations such as "around 40000", "about 5 pages", "roughly 10 screens" or "2 weeks or so"
 * are NOT hedges. They give a usable number, so those items stay Confirmed.
 *
 * Pure functions, no network. Rules are deliberately simple and explainable:
 *  - a leading hedge ("maybe launch before 1 March") covers the words after it, up to the end of the clause
 *  - a trailing hedge ("add dark mode if possible", "launch in March, not sure") covers the words just before it
 *  - a hedge inside the quote covers the quote
 */

export type HedgeDirection = "lead" | "trail" | "both";

export interface HedgeMatch {
  /** Exactly as written in the text. */
  term: string;
  start: number;
  end: number;
  direction: HedgeDirection;
}

interface HedgeDef {
  term: string;
  direction: HedgeDirection;
  /**
   * "not sure about hosting" is about something else. For these trailing hedges, a topic word
   * right after the hedge means it does not describe the words before it.
   */
  scopedByTopic?: boolean;
}

const DEFS: HedgeDef[] = [
  // Leading: they cover what comes after them.
  { term: "maybe", direction: "lead" },
  { term: "perhaps", direction: "lead" },
  { term: "possibly", direction: "lead" },
  { term: "probably", direction: "lead" },
  { term: "might", direction: "lead" },
  { term: "hopefully", direction: "lead" },
  { term: "ideally", direction: "lead" },
  { term: "tentatively", direction: "lead" },
  { term: "something like", direction: "lead" },
  { term: "something along the lines of", direction: "lead" },
  // Either side.
  { term: "i think", direction: "both" },
  { term: "i guess", direction: "both" },
  { term: "i suppose", direction: "both" },
  // Trailing: they cover what comes just before them.
  { term: "not sure", direction: "trail", scopedByTopic: true },
  { term: "not sure yet", direction: "trail" },
  { term: "i'm not sure", direction: "trail", scopedByTopic: true },
  { term: "im not sure", direction: "trail", scopedByTopic: true },
  { term: "not certain", direction: "trail", scopedByTopic: true },
  { term: "unsure", direction: "trail", scopedByTopic: true },
  { term: "don't know", direction: "trail", scopedByTopic: true },
  { term: "do not know", direction: "trail", scopedByTopic: true },
  { term: "dunno", direction: "trail", scopedByTopic: true },
  { term: "to be decided", direction: "trail" },
  { term: "tbd", direction: "trail" },
  { term: "tbc", direction: "trail" },
  { term: "undecided", direction: "trail", scopedByTopic: true },
  { term: "haven't decided", direction: "trail", scopedByTopic: true },
  { term: "have not decided", direction: "trail", scopedByTopic: true },
  { term: "not decided", direction: "trail", scopedByTopic: true },
  { term: "not final", direction: "trail" },
  { term: "not fixed", direction: "trail" },
  { term: "subject to change", direction: "trail" },
  { term: "if possible", direction: "trail" },
  { term: "if we can", direction: "trail" },
  { term: "if you can", direction: "trail" },
  { term: "if time permits", direction: "trail" },
  { term: "if time allows", direction: "trail" },
  { term: "if budget allows", direction: "trail" },
  { term: "if budget permits", direction: "trail" },
  { term: "or something", direction: "trail" },
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toPattern(term: string): string {
  return escapeRegex(term).replace(/'/g, "['\u2019]").replace(/ /g, "\\s+");
}

// Longest terms first, so "i'm not sure" wins over "not sure".
const COMPILED = [...DEFS]
  .sort((a, b) => b.term.length - a.term.length)
  .map((def) => ({
    def,
    re: new RegExp(`(?<![\\p{L}\\p{N}])${toPattern(def.term)}(?![\\p{L}\\p{N}])`, "giu"),
  }));

/** Words after the hedge that show it is about another topic ("not sure about hosting"). */
const TOPIC_AFTER = /^\s*(?:about|on|whether|if|regarding|what|which|how|who|where|when|why)\b(?!\s+(?:that|this|it|these|those)\b)/i;

/** Where a leading hedge stops: punctuation, a dash, or a contrast word. */
const LEAD_BREAK = /[.!?;:,\n\u2014]|\b(?:but|however|although)\b/i;
/** Where a trailing hedge stops: sentence end or contrast word. Commas are allowed ("launch in March, not sure"). */
const TRAIL_BREAK = /[.!?;\n\u2014]|\b(?:but|however|although)\b/i;

export const MAX_LEAD_GAP_WORDS = 8;
export const MAX_TRAIL_GAP_WORDS = 3;

function countWords(s: string): number {
  return s.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
}

function overlaps(taken: Array<[number, number]>, start: number, end: number): boolean {
  return taken.some(([s, e]) => start < e && end > s);
}

interface InternalMatch extends HedgeMatch {
  scopedByTopic: boolean;
}

function scan(text: string): InternalMatch[] {
  const taken: Array<[number, number]> = [];
  const out: InternalMatch[] = [];
  for (const { def, re } of COMPILED) {
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (overlaps(taken, start, end)) continue;
      taken.push([start, end]);
      out.push({ term: m[0], start, end, direction: def.direction, scopedByTopic: def.scopedByTopic === true });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** All hedging phrases in the text, in order. */
export function detectHedges(text: string): HedgeMatch[] {
  return scan(text).map(({ term, start, end, direction }) => ({ term, start, end, direction }));
}

/**
 * Is the text at [quoteStart, quoteEnd) hedged? Returns the hedge that covers it, or null.
 * Order of checks: a hedge inside the quote, then the nearest leading hedge, then the nearest trailing hedge.
 */
export function findHedgeFor(text: string, quoteStart: number, quoteEnd: number): HedgeMatch | null {
  const hedges = scan(text);

  const strip = ({ term, start, end, direction }: InternalMatch): HedgeMatch => ({ term, start, end, direction });

  // 1. Inside the quote.
  for (const h of hedges) {
    if (h.start < quoteEnd && h.end > quoteStart) return strip(h);
  }

  // 2. Leading hedge before the quote, in the same clause and close by (nearest first).
  for (let i = hedges.length - 1; i >= 0; i--) {
    const h = hedges[i];
    if (h.direction === "trail" || h.end > quoteStart) continue;
    const gap = text.slice(h.end, quoteStart);
    if (LEAD_BREAK.test(gap)) continue;
    if (countWords(gap) > MAX_LEAD_GAP_WORDS) continue;
    return strip(h);
  }

  // 3. Trailing hedge right after the quote, in the same sentence (nearest first).
  for (const h of hedges) {
    if (h.direction === "lead" || h.start < quoteEnd) continue;
    if (h.scopedByTopic && TOPIC_AFTER.test(text.slice(h.end))) continue;
    const gap = text.slice(quoteEnd, h.start);
    if (TRAIL_BREAK.test(gap)) continue;
    if (countWords(gap) > MAX_TRAIL_GAP_WORDS) continue;
    return strip(h);
  }

  return null;
}
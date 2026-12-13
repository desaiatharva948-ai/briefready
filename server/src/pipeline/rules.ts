import type { CategoryId, ReviewItem, VagueFlag } from "../types";

// ---------- Vague-term lexicon ----------

interface VagueGroup {
  category: CategoryId;
  note: string;
  terms: string[];
}

const GROUPS: VagueGroup[] = [
  {
    category: "brand_assets",
    note: "Subjective style word. Ask what it means to the client and for example sites.",
    terms: [
      "modern", "clean", "sleek", "minimal", "minimalist", "professional",
      "beautiful", "attractive", "nice", "stylish", "elegant", "good looking",
      "eye-catching", "eye catching", "premium", "polished",
    ],
  },
  {
    category: "features",
    note: "Vague quality or scope word. Ask for concrete features or examples.",
    terms: [
      "simple", "easy", "easy to use", "user-friendly", "user friendly",
      "intuitive", "robust", "scalable", "secure", "fully functional",
      "basic", "standard", "etc", "and so on", "and more",
    ],
  },
  {
    category: "deadline",
    note: "Vague timing word. Ask for an exact date.",
    terms: [
      "quickly", "quick", "asap", "as soon as possible", "soon", "urgent",
      "urgently", "immediately", "fast", "right away", "in no time",
    ],
  },
  {
    category: "budget",
    note: "Vague money word. Ask for a number or range.",
    terms: ["cheap", "affordable", "low cost", "low-cost", "reasonable", "budget-friendly"],
  },
  {
    category: "pages_or_screens",
    note: "Vague quantity. Ask for an actual number.",
    terms: ["a few", "a couple", "several", "many"],
  },
];

interface VagueEntry {
  term: string;
  category: CategoryId;
  note: string;
}

const LEXICON: VagueEntry[] = GROUPS.flatMap((g) =>
  g.terms.map((term) => ({ term, category: g.category, note: g.note }))
);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Longest terms first so "as soon as possible" wins over "soon".
const PATTERNS = [...LEXICON]
  .sort((a, b) => b.term.length - a.term.length)
  .map((entry) => ({
    entry,
    // Not part of a longer word or hyphenated word.
    re: new RegExp(`(?<![\\w-])${escapeRegex(entry.term)}(?![\\w-])`, "gi"),
  }));

function overlaps(taken: Array<[number, number]>, start: number, end: number): boolean {
  return taken.some(([s, e]) => start < e && end > s);
}

/** A VagueFlag plus the category and note, used to build Unclear items. */
export interface VagueMatch extends VagueFlag {
  category: CategoryId;
  note: string;
}

/** Finds vague words. `term` is exactly as written in the text; offsets point into `text`. */
export function detectVagueTerms(text: string): VagueMatch[] {
  const taken: Array<[number, number]> = [];
  const out: VagueMatch[] = [];

  for (const { entry, re } of PATTERNS) {
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (overlaps(taken, start, end)) continue;
      taken.push([start, end]);
      out.push({ term: m[0], start, end, category: entry.category, note: entry.note });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Turns vague matches into Unclear items. Quotes are exact slices, so they always verify. */
export function vagueFlagsToItems(matches: VagueMatch[]): ReviewItem[] {
  return matches.map((m, i) => ({
    id: `rule-${i + 1}`,
    category: m.category,
    status: "unclear" as const,
    label: `Vague: "${m.term}"`,
    value: null,
    quote: m.term,
    quoteStart: m.start,
    quoteEnd: m.end,
    note: m.note,
    source: "rules" as const,
    downgraded: false,
    downgradeReason: null,
  }));
}

// ---------- Dates and numbers (hints only, never treated as Confirmed) ----------

export interface Signal {
  kind: "date" | "number";
  text: string;
  start: number;
  end: number;
}

const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const DATE_PATTERNS: RegExp[] = [
  /\b\d{4}-\d{2}-\d{2}\b/g,
  /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g,
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:,?\\s+\\d{4})?`, "gi"),
  new RegExp(`\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`, "gi"),
  /\b(?:today|tonight|tomorrow|next (?:week|month)|this (?:week|month)|end of (?:the )?(?:week|month|year)|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/gi,
];

const NUMBER_PATTERN = /\b\d+(?:[.,]\d+)?\b/g;

/** Finds date-like phrases and numbers. These are hints for the LLM prompt and UI, not evidence. */
export function detectSignals(text: string): Signal[] {
  const taken: Array<[number, number]> = [];
  const out: Signal[] = [];

  for (const re of DATE_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (overlaps(taken, start, end)) continue;
      taken.push([start, end]);
      out.push({ kind: "date", text: m[0], start, end });
    }
  }

  for (const m of text.matchAll(NUMBER_PATTERN)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (overlaps(taken, start, end)) continue; // number is part of a date
    out.push({ kind: "number", text: m[0], start, end });
  }

  return out.sort((a, b) => a.start - b.start);
}
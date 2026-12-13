import type { DowngradeReason, RejectedClaim, ReviewItem, VerificationStats } from "../types";
import type { LlmItem } from "./schema";
import { getCategory } from "./taxonomy";
import { detectVagueTerms } from "./rules";
import { findHedgeFor } from "./hedges";

// ---------- Normalisation with offset mapping ----------

export interface Normalised {
  text: string;
  /** For each char in `text`, the start offset of the source char in the original. */
  start: number[];
  /** For each char in `text`, the end offset (exclusive) of the source char in the original. */
  end: number[];
}

const ZERO_WIDTH = /[\u200B-\u200D\uFEFF\u2060]/;
const WHITESPACE = /\s/;

function mapChar(ch: string): string {
  if (/[\u2018\u2019\u201A\u201B\u2032\u00B4`]/.test(ch)) return "'";
  if (/[\u201C\u201D\u201E\u201F\u2033]/.test(ch)) return '"';
  if (/[\u2010-\u2015\u2212]/.test(ch)) return "-";
  return ch;
}

/**
 * Lowercases, unifies quote and dash characters, drops zero-width characters,
 * and collapses whitespace. Keeps a map back to offsets in the original text.
 */
export function normalise(input: string): Normalised {
  let text = "";
  const start: number[] = [];
  const end: number[] = [];
  let offset = 0;
  let prevSpace = true; // drops leading whitespace

  for (const ch of input) {
    const from = offset;
    offset += ch.length;

    if (ZERO_WIDTH.test(ch)) continue;

    if (WHITESPACE.test(ch)) {
      if (prevSpace) continue;
      text += " ";
      start.push(from);
      end.push(offset);
      prevSpace = true;
      continue;
    }

    prevSpace = false;
    const mapped = mapChar(ch).toLowerCase();
    for (let k = 0; k < mapped.length; k++) {
      text += mapped[k];
      start.push(from);
      end.push(offset);
    }
  }

  if (text.endsWith(" ")) {
    text = text.slice(0, -1);
    start.pop();
    end.pop();
  }

  return { text, start, end };
}

function stripWrappingQuotes(s: string): string {
  let out = s.trim();
  while (
    out.length >= 3 &&
    ((out.startsWith('"') && out.endsWith('"')) ||
      (out.startsWith("'") && out.endsWith("'")))
  ) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

/**
 * Finds `quote` inside `original` (normalised match).
 * Returns offsets into the ORIGINAL text, or null if the quote is not there.
 */
export function findQuote(
  original: string,
  quote: string
): { start: number; end: number } | null {
  const hay = normalise(original);
  const needle = stripWrappingQuotes(normalise(quote).text);
  if (!needle) return null;

  const idx = hay.text.indexOf(needle);
  if (idx === -1) return null;

  return { start: hay.start[idx], end: hay.end[idx + needle.length - 1] };
}

// ---------- Verification ----------

/** Lowercase letter/number tokens of a string (any language). */
function tokens(s: string): string[] {
  return normalise(s).text.match(/[\p{L}\p{N}]+/gu) ?? [];
}

function clean(s: string | null | undefined): string | null {
  const t = (s ?? "").trim();
  return t ? t : null;
}

/**
 * The model writes `value`, but only the quote is verified. Keep the model's value only if
 * every word in it also appears in the quote. Otherwise use the verified quote itself.
 */
export function groundValue(value: string | null | undefined, quote: string): string {
  const v = clean(value);
  if (!v) return quote;
  const allowed = new Set(tokens(quote));
  return tokens(v).every((t) => allowed.has(t)) ? v : quote;
}

export interface VerifyResult {
  items: ReviewItem[];
  stats: VerificationStats;
  /** Claims removed by the verifier. Invariant: rejected.length === stats.removed. */
  rejected: RejectedClaim[];
}

/** Model output can be arbitrarily long. Keep what we send to the browser short. */
export const MAX_CLAIM_TEXT = 200;

function shorten(s: string | null): string | null {
  if (s === null) return null;
  const chars = Array.from(s);
  return chars.length > MAX_CLAIM_TEXT ? chars.slice(0, MAX_CLAIM_TEXT - 1).join("") + "\u2026" : s;
}

/**
 * Verifies LLM items against the original text.
 * - "missing" items from the LLM are ignored (the taxonomy merge decides coverage).
 * - Quote not found, or no quote at all: item removed AND recorded in `rejected` with the reason.
 * - Quote found: quote replaced by the exact slice of the original text.
 * - Confirmed item whose quote is a vague word for the same category: downgraded to unclear.
 */
export function verifyItems(original: string, llmItems: LlmItem[]): VerifyResult {
  const stats: VerificationStats = { checked: 0, passed: 0, downgraded: 0, removed: 0 };
  const items: ReviewItem[] = [];
  const rejected: RejectedClaim[] = [];
  let n = 0;

  for (const raw of llmItems) {
    if (raw.status === "missing") continue;

    stats.checked++;
    const claimed = clean(raw.quote);
    const hit = claimed ? findQuote(original, claimed) : null;

    if (!hit) {
      stats.removed++;
      rejected.push({
        id: `rej-${rejected.length + 1}`,
        category: raw.category,
        claimedStatus: raw.status,
        claimedQuote: shorten(claimed),
        claimedValue: shorten(clean(raw.value)),
        reason: claimed ? "quote_not_found" : "no_quote",
      });
      continue;
    }

    stats.passed++;
    const exact = original.slice(hit.start, hit.end);
    let status: "confirmed" | "unclear" = raw.status;
    let note = clean(raw.note);
    let downgraded = false;
    let downgradeReason: DowngradeReason | null = null;

    if (status === "confirmed") {
      const clash = detectVagueTerms(exact).find((v) => v.category === raw.category);
      if (clash) {
        // The quote itself is a vague word for this category (for example a deadline of "ASAP").
        status = "unclear";
        downgraded = true;
        downgradeReason = "vague_word";
        stats.downgraded++;
        note = clash.note;
      } else {
        // The client hedged ("maybe", "not sure", "if possible"), so the detail is not firm.
        const hedge = findHedgeFor(original, hit.start, hit.end);
        if (hedge) {
          status = "unclear";
          downgraded = true;
          downgradeReason = "hedged";
          stats.downgraded++;
          note = `The client sounded unsure ("${original.slice(hedge.start, hedge.end)}"), so this is not firm yet. Ask them to confirm.`;
        }
      }
    }

    items.push({
      id: `llm-${++n}`,
      category: raw.category,
      status,
      label: getCategory(raw.category).label,
      value: status === "confirmed" ? groundValue(raw.value, exact) : null,
      quote: exact,
      quoteStart: hit.start,
      quoteEnd: hit.end,
      note: status === "unclear" ? note ?? "Needs clarification." : null,
      source: "llm",
      downgraded,
      downgradeReason,
    });
  }

  return { items, stats, rejected };
}
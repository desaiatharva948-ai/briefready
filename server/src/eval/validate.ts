import { CATEGORY_IDS, MAX_INPUT_CHARS } from "../types";
import { REQUEST_KINDS } from "./types";
import type { EvalSet } from "./types";

export const MIN_REQUESTS = 25;
export const MIN_HOLDOUT = 6;
/** A request of kind "long" must really be long. */
export const MIN_LONG_CHARS = 1000;

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

const PII: Array<[string, RegExp]> = [
  ["an email address", /[\w.+-]+@[\w-]+\.[\w.]+/],
  ["a phone-number-like number", /\b\d{10}\b/],
  ["a web link", /https?:\/\//i],
];

/**
 * Checks the evaluation set. Errors must be fixed. Warnings are shown but do not fail.
 * The most important check: every expected quote is an exact substring of its request.
 */
export function validateEvalSet(data: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (m: string) => errors.push(m);

  if (!isObj(data) || data.version !== 1 || !Array.isArray(data.requests)) {
    return { errors: ["The file must be an object with version 1 and a requests array."], warnings };
  }
  const requests = data.requests as unknown[];
  if (requests.length < MIN_REQUESTS) err(`Need at least ${MIN_REQUESTS} requests, found ${requests.length}.`);

  const ids = new Set<string>();
  const kinds = new Set<string>();
  const languages = new Set<string>();
  let holdout = 0;
  let unreviewed = 0;
  let needNative = 0;

  requests.forEach((raw, index) => {
    const at = `request #${index + 1}`;
    if (!isObj(raw)) return err(`${at}: must be an object.`);
    const id = typeof raw.id === "string" ? raw.id : "";
    const where = id ? `${id}` : at;

    if (!/^r\d{2,3}$/.test(id)) err(`${at}: id must look like r01 (found "${id}").`);
    else if (ids.has(id)) err(`${where}: duplicate id.`);
    ids.add(id);

    if (typeof raw.kind !== "string" || !(REQUEST_KINDS as readonly string[]).includes(raw.kind)) {
      err(`${where}: kind must be one of ${REQUEST_KINDS.join(", ")}.`);
    } else kinds.add(raw.kind);

    if (raw.split !== "dev" && raw.split !== "holdout") err(`${where}: split must be "dev" or "holdout".`);
    if (raw.split === "holdout") holdout++;

    if (typeof raw.language !== "string" || !raw.language) err(`${where}: language is required.`);
    else languages.add(raw.language);

    if (raw.source !== "written" && raw.source !== "collected") err(`${where}: source must be "written" or "collected".`);
    if (typeof raw.notes !== "string" || !raw.notes.trim()) err(`${where}: notes are required (say why the labels are right).`);
    if (typeof raw.reviewed !== "boolean") err(`${where}: reviewed must be true or false.`);
    else if (!raw.reviewed) unreviewed++;
    if (raw.needsNativeReview === true && raw.reviewed !== true) needNative++;

    const text = typeof raw.text === "string" ? raw.text : "";
    if (!text.trim()) err(`${where}: text is required.`);
    if (text.length > MAX_INPUT_CHARS) err(`${where}: text is ${text.length} characters, the limit is ${MAX_INPUT_CHARS}.`);
    if (raw.kind === "long" && text.length < MIN_LONG_CHARS) {
      err(`${where}: a "long" request must be at least ${MIN_LONG_CHARS} characters (found ${text.length}).`);
    }
    for (const [what, re] of PII) {
      if (re.test(text)) err(`${where}: the text contains ${what}. Anonymise it before adding it.`);
    }
    if (raw.kind === "adversarial" && raw.adversarial !== true) err(`${where}: adversarial requests need "adversarial": true.`);

    if (!Array.isArray(raw.expected)) {
      err(`${where}: expected must be an array (use [] when nothing should be found).`);
    } else {
      const seen = new Set<string>();
      raw.expected.forEach((e: unknown, k: number) => {
        const item = `${where} expected #${k + 1}`;
        if (!isObj(e)) return err(`${item}: must be an object.`);
        const category = String(e.category);
        if (!(CATEGORY_IDS as readonly string[]).includes(category)) err(`${item}: unknown category "${category}".`);
        else if (seen.has(category)) err(`${item}: category "${category}" is listed twice. List only its best status.`);
        seen.add(category);
        if (e.status !== "confirmed" && e.status !== "unclear") err(`${item}: status must be "confirmed" or "unclear". Missing items are left out.`);
        if (typeof e.quote !== "string" || !e.quote.trim()) err(`${item}: quote is required.`);
        else if (!text.includes(e.quote)) err(`${item}: the quote "${e.quote}" is not an exact piece of the text.`);
        if (e.borderline !== undefined && typeof e.borderline !== "boolean") err(`${item}: borderline must be true or false.`);
      });
    }

    if (!Array.isArray(raw.vagueWords)) err(`${where}: vagueWords must be an array.`);
    else {
      for (const w of raw.vagueWords) {
        if (typeof w !== "string" || !w.trim()) err(`${where}: vagueWords can only hold non-empty text.`);
        else if (!text.toLowerCase().includes(w.toLowerCase())) err(`${where}: the vague word "${w}" is not in the text.`);
      }
    }
  });

  if (holdout < MIN_HOLDOUT) err(`Need at least ${MIN_HOLDOUT} holdout requests, found ${holdout}.`);
  for (const k of REQUEST_KINDS) {
    if (!kinds.has(k)) err(`No request of kind "${k}". The set must cover every kind.`);
  }
  if (languages.size < 2) err("Include at least one request that is not in English.");

  if (unreviewed > 0) warnings.push(`${unreviewed} of ${requests.length} requests are not reviewed yet. Set "reviewed": true after two people check the labels.`);
  if (needNative > 0) warnings.push(`${needNative} request(s) need a native speaker to check the wording.`);

  return { errors, warnings };
}

export interface EvalSummary {
  total: number;
  byKind: Record<string, number>;
  bySplit: Record<string, number>;
  byLanguage: Record<string, number>;
  expectedItems: number;
  borderlineItems: number;
  reviewed: number;
  written: number;
  collected: number;
}

export function summarize(set: EvalSet): EvalSummary {
  const bump = (m: Record<string, number>, k: string) => {
    m[k] = (m[k] ?? 0) + 1;
  };
  const s: EvalSummary = {
    total: set.requests.length,
    byKind: {},
    bySplit: {},
    byLanguage: {},
    expectedItems: 0,
    borderlineItems: 0,
    reviewed: 0,
    written: 0,
    collected: 0,
  };
  for (const r of set.requests) {
    bump(s.byKind, r.kind);
    bump(s.bySplit, r.split);
    bump(s.byLanguage, r.language);
    s.expectedItems += r.expected.length;
    s.borderlineItems += r.expected.filter((e) => e.borderline).length;
    if (r.reviewed) s.reviewed++;
    if (r.source === "written") s.written++;
    else s.collected++;
  }
  return s;
}
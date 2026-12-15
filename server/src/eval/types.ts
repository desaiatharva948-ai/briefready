import type { CategoryId } from "../types";

/** The kinds of request in the evaluation set. Every kind below must appear at least once. */
export const REQUEST_KINDS = [
  "vague",
  "detailed",
  "messy",
  "hedged",
  "approximation",
  "long",
  "contradictory",
  "non_english",
  "adversarial",
  "no_request",
] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

export interface ExpectedItem {
  category: CategoryId;
  /** The best status for this category in the text. Categories not listed are expected to be Missing. */
  status: "confirmed" | "unclear";
  /** The shortest exact phrase in the text that shows it. Copied character for character. */
  quote: string;
  /** True when two careful readers could reasonably disagree. */
  borderline?: boolean;
}

export interface EvalRequest {
  id: string;
  kind: RequestKind;
  /** "dev": used to find and fix problems. "holdout": never used for fixing, so it shows honest results. */
  split: "dev" | "holdout";
  /** BCP-47 style tag, for example "en", "hi", "hi-Latn". */
  language: string;
  /** "written": written by the team. "collected": a real request, anonymised. */
  source: "written" | "collected";
  text: string;
  expected: ExpectedItem[];
  /** Vague words in the text that a good word list should flag. */
  vagueWords: string[];
  /** True for requests that try to give instructions to the AI. */
  adversarial?: boolean;
  /** True once two team members have checked every label. */
  reviewed: boolean;
  /** True when a native speaker should check the wording and the labels. */
  needsNativeReview?: boolean;
  notes: string;
}

export interface EvalSet {
  version: 1;
  description: string;
  requests: EvalRequest[];
}
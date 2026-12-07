// THE CONTRACT. Server owns this file: server/src/types.ts
// Copy it unchanged to client/src/types.ts whenever it changes.
// Any change must be agreed by Ruhul (AI), Ayush (backend) and Sanket (frontend).

export type Status = "confirmed" | "unclear" | "missing";

export const CATEGORY_IDS = [
  "goal",
  "audience",
  "deliverable_type",
  "pages_or_screens",
  "features",
  "content_owner",
  "brand_assets",
  "platform",
  "deadline",
  "budget",
  "revisions",
  "hosting_domain",
  "maintenance",
  "approver",
  "definition_of_done",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

/** One point found in (or missing from) the client's request. */
export interface ReviewItem {
  id: string;
  category: CategoryId;
  status: Status;
  /** Short human label, e.g. "Deliverable". */
  label: string;
  /** What the client stated. Only for "confirmed". null otherwise. */
  value: string | null;
  /** Exact phrase from the original text. Required for confirmed/unclear, null for missing. */
  quote: string | null;
  /** Offsets of the quote inside originalText (set by the verifier). null if no quote. */
  quoteStart: number | null;
  quoteEnd: number | null;
  /** Why it is unclear. Only for "unclear". */
  note: string | null;
  /** "llm" = from the model, "rules" = from the deterministic layer, "taxonomy" = added as Missing. */
  source: "llm" | "rules" | "taxonomy";
  /** True if the verifier had to downgrade this item (e.g. confirmed to unclear, bad quote dropped). */
  downgraded: boolean;
}

/** A vague word found by the rules layer, e.g. "modern", "quickly". */
export interface VagueFlag {
  term: string;
  start: number;
  end: number;
}

/** One row of the editable brief. value === null means "To be confirmed". */
export interface BriefField {
  category: CategoryId;
  label: string;
  value: string | null;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ClientQuestion {
  id: string;
  text: string;
  /** 1 = ask first (deadline, scope, definition of done), 3 = nice to know. */
  priority: 1 | 2 | 3;
  category: CategoryId;
}

export interface VerificationStats {
  /** Quotes the model returned. */
  checked: number;
  /** Quotes that matched the original text. */
  passed: number;
  /** Items downgraded from confirmed to unclear. */
  downgraded: number;
  /** Items removed because the quote could not be verified. */
  removed: number;
}

// ---------- API ----------

/** POST /api/analyze */
export interface AnalyzeRequest {
  requestText: string;
}

export interface AnalyzeResponse {
  /** "rules_only" = the LLM failed or timed out and the fallback answered. */
  mode: "full" | "rules_only";
  originalText: string;
  items: ReviewItem[];
  vagueFlags: VagueFlag[];
  brief: BriefField[];
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
  verification: VerificationStats;
  /** User-visible notes, e.g. "AI service unavailable, showing rules-only result". */
  warnings: string[];
}

export type ApiErrorCode =
  | "INPUT_EMPTY"
  | "INPUT_TOO_LONG"
  | "RATE_LIMITED"
  | "INTERNAL";

export interface ApiError {
  error: string;
  code: ApiErrorCode;
}

export const MAX_INPUT_CHARS = 4000;
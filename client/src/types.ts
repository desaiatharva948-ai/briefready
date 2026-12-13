// THE CONTRACT (Round 3). Server owns this file: server/src/types.ts
// Copy it unchanged to client/src/types.ts whenever it changes:
//   copy server\src\types.ts client\src\types.ts
// Only Ruhul or Ayush edits this file. Tell the whole team when it changes.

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

/** Single source of truth for labels. Must match server taxonomy (checked by contract.test.ts). */
export const CATEGORY_LABELS: Record<CategoryId, string> = {
  goal: "Goal",
  audience: "Audience",
  deliverable_type: "Deliverable",
  pages_or_screens: "Pages or screens",
  features: "Features",
  content_owner: "Content provider",
  brand_assets: "Brand assets and style",
  platform: "Platform",
  deadline: "Deadline",
  budget: "Budget",
  revisions: "Revisions",
  hosting_domain: "Hosting and domain",
  maintenance: "Maintenance",
  approver: "Approver",
  definition_of_done: "Definition of done",
};

// ---------- Improvement 2: question themes ----------

export const QUESTION_THEMES = [
  "scope",
  "timeline",
  "money",
  "content",
  "design",
  "handover",
] as const;

export type QuestionTheme = (typeof QUESTION_THEMES)[number];

export const THEME_LABELS: Record<QuestionTheme, string> = {
  scope: "Scope",
  timeline: "Timeline",
  money: "Budget",
  content: "Content",
  design: "Look and feel",
  handover: "Delivery and handover",
};

export const THEME_BY_CATEGORY: Record<CategoryId, QuestionTheme> = {
  goal: "scope",
  audience: "scope",
  deliverable_type: "scope",
  pages_or_screens: "scope",
  features: "scope",
  platform: "scope",
  definition_of_done: "scope",
  deadline: "timeline",
  budget: "money",
  content_owner: "content",
  brand_assets: "design",
  revisions: "handover",
  hosting_domain: "handover",
  maintenance: "handover",
  approver: "handover",
};

// ---------- Review items ----------

/** Why a Confirmed item was downgraded to Unclear (Improvement 1). */
export type DowngradeReason = "vague_word" | "hedged";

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
  /** True if the verifier downgraded this item from Confirmed to Unclear. */
  downgraded: boolean;
  /** Set when downgraded is true, otherwise null. */
  downgradeReason: DowngradeReason | null;
}

/**
 * An AI claim the verifier removed (Improvement 1).
 * claimedQuote and claimedValue are MODEL OUTPUT, not client text: show them as plain text,
 * labelled "the AI claimed", and never highlight them in the original text.
 */
export type RejectReason = "quote_not_found" | "no_quote";

export interface RejectedClaim {
  id: string;
  category: CategoryId;
  claimedStatus: "confirmed" | "unclear";
  claimedQuote: string | null;
  claimedValue: string | null;
  reason: RejectReason;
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

/** Client-facing question. `text` is already written politely, as it will be sent. */
export interface ClientQuestion {
  id: string;
  text: string;
  /** 1 = ask first (deadline, scope, definition of done), 3 = nice to know. */
  priority: 1 | 2 | 3;
  category: CategoryId;
  theme: QuestionTheme;
  /** The client's own words this question refers to (exact quotes). Empty if none. */
  quotes: string[];
}

export interface VerificationStats {
  /** Quotes the model returned. */
  checked: number;
  /** Quotes that matched the original text. */
  passed: number;
  /** Items downgraded from confirmed to unclear (vague word or hedged). */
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
  /** Claims removed by the verifier. Empty in rules_only mode. Length equals verification.removed. */
  rejected: RejectedClaim[];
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

// ---------- Client-only: editing and the message to the client (Improvement 2) ----------

/** A question the user can edit and mark as asked. */
export interface EditableQuestion {
  id: string;
  text: string;
  /** null = added by the user. */
  priority: 1 | 2 | 3 | null;
  /** null = added by the user. */
  category: CategoryId | null;
  /** "custom" = added by the user. */
  theme: QuestionTheme | "custom";
  resolved: boolean;
}

export type MessageTone = "friendly" | "formal";
export type MessageFormat = "chat" | "email";
export type MessageScope = "all" | "top3";

export interface MessageOptions {
  tone: MessageTone;
  format: MessageFormat;
  scope: MessageScope;
}

export const DEFAULT_MESSAGE_OPTIONS: MessageOptions = {
  tone: "friendly",
  format: "chat",
  scope: "all",
};

/**
 * Input for composeMessage(input: ComposeInput): string  (client/src/lib/message.ts).
 * Pure function, no network. It may use ONLY these inputs, so it can never invent a detail:
 * non-null brief values (what we understood so far) and the open question texts.
 */
export interface ComposeInput {
  questions: EditableQuestion[];
  brief: BriefField[];
  options: MessageOptions;
}

// ---------- Improvement 3: evaluation summary shown in the app ----------

export interface EvaluationMetric {
  id: string;
  label: string;
  description: string;
  unit: "percent" | "count";
  /** null = not measured. Never fill with an estimate. */
  before: number | null;
  after: number | null;
  /** e.g. "26 requests, 94 quotes" */
  sample: string;
}

export interface EvaluationFix {
  id: string;
  problem: string;
  fix: string;
}

/** Served as a static file: client/public/evaluation.json (written by the evaluation script). */
export interface EvaluationSummary {
  generatedAt: string | null;
  model: string;
  requestCount: number;
  metrics: EvaluationMetric[];
  fixes: EvaluationFix[];
  notes: string[];
}
import type {
  AnalyzeResponse,
  RejectedClaim,
  ReviewItem,
  VagueFlag,
  VerificationStats,
} from "../types";
import type { LlmProvider } from "../llm/provider";
import { detectVagueTerms, vagueFlagsToItems } from "./rules";
import { extractItems } from "./extract";
import { verifyItems } from "./verifier";
import { mergeCoverage } from "./merge";
import { buildBrief, buildChecklist } from "./brief";
import { buildQuestions } from "./questions";

const ZERO_STATS: VerificationStats = { checked: 0, passed: 0, downgraded: 0, removed: 0 };

const FALLBACK_WARNING =
  "The AI service is unavailable, so this is a rules-only result: vague words are flagged, " +
  "and details cannot be confirmed without the AI, so they appear as Missing. Try again in a minute.";

function assemble(
  mode: AnalyzeResponse["mode"],
  originalText: string,
  items: ReviewItem[],
  vagueFlags: VagueFlag[],
  verification: VerificationStats,
  rejected: RejectedClaim[],
  warnings: string[]
): AnalyzeResponse {
  return {
    mode,
    originalText,
    items,
    vagueFlags,
    brief: buildBrief(items),
    checklist: buildChecklist(items),
    questions: buildQuestions(items),
    verification,
    rejected,
    warnings,
  };
}

/**
 * The whole pipeline. Never throws for LLM problems: it falls back to the rules-only result.
 * `provider` is null when no API key is configured.
 */
export async function analyzeRequest(
  requestText: string,
  provider: LlmProvider | null,
  retryDelayMs = 800
): Promise<AnalyzeResponse> {
  // Step 2: rules layer (always runs, needs no network).
  const matches = detectVagueTerms(requestText);
  const vagueFlags: VagueFlag[] = matches.map(({ term, start, end }) => ({ term, start, end }));
  const ruleItems = vagueFlagsToItems(matches);

  const fallback = (reason: string): AnalyzeResponse => {
    console.warn(`[analyze] rules-only fallback: ${reason}`);
    return assemble(
      "rules_only",
      requestText,
      mergeCoverage([], ruleItems),
      vagueFlags,
      ZERO_STATS,
      [], // no AI claims were made, so nothing was rejected
      [FALLBACK_WARNING]
    );
  };

  if (!provider) return fallback("no provider configured");

  // Step 3 and 4a: LLM extraction + schema validation (one retry inside).
  const extracted = await extractItems(provider, requestText, retryDelayMs);
  if (!extracted.ok) return fallback(extracted.error);

  // Step 4b: exact quote verification. Rejected claims are kept so the user can see them.
  const { items: verified, stats, rejected } = verifyItems(requestText, extracted.items);

  // Step 5 to 8: merge, brief, checklist, questions.
  const items = mergeCoverage(verified, ruleItems);

  const warnings: string[] = [];
  if (stats.removed > 0) {
    warnings.push(
      `${stats.removed} AI-suggested item${stats.removed === 1 ? "" : "s"} removed because the quote could not be verified in your text.`
    );
  }
  if (extracted.invalidCount > 0) {
    warnings.push(
      `${extracted.invalidCount} malformed AI item${extracted.invalidCount === 1 ? " was" : "s were"} ignored.`
    );
  }

  return assemble("full", requestText, items, vagueFlags, stats, rejected, warnings);
}
import type { AnalyzeResponse, DowngradeReason, RejectReason } from "../types";
import { CATEGORY_LABELS } from "../types";

const REJECT_TEXT: Record<RejectReason, string> = {
  quote_not_found: "That phrase does not appear in the client’s text.",
  no_quote: "The AI gave no quote to back it up.",
};

const DOWNGRADE_TEXT: Record<DowngradeReason, string> = {
  hedged: "The client sounded unsure, so this is not firm yet.",
  vague_word: "The wording is too vague to rely on.",
};

const STATUS_WORD = { confirmed: "Confirmed", unclear: "Unclear" } as const;

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`rounded-full px-3 py-1 text-sm font-medium ${tone}`}>{children}</span>;
}

interface Props {
  result: AnalyzeResponse;
  /** Jump to the item's quote in the original text. */
  onShowInText: (id: string) => void;
}

/**
 * Shows the guardrail working: how many AI quotes were checked, which AI claims were removed,
 * and which Confirmed items were downgraded. Claimed quotes and values are AI output, so they
 * are shown as plain text and clearly labelled. They are never highlighted in the client's text.
 */
export default function VerifierPanel({ result, onShowInText }: Props) {
  if (result.mode !== "full") return null;

  const { verification, rejected } = result;
  const downgraded = result.items.filter((i) => i.downgraded);

  return (
    <section aria-labelledby="verifier-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 id="verifier-heading" className="text-lg font-semibold text-slate-900">
        What the verifier checked
      </h3>
      <p className="mt-1 text-sm text-slate-600">
        The AI must back every claim with an exact quote from the client’s text. Our code checks each one. Claims
        without a real quote are removed, and they never reach the brief.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Chip tone="bg-slate-100 text-slate-800">{verification.checked} AI quotes checked</Chip>
        <Chip tone="bg-green-100 text-green-900">✓ {verification.passed} found in the text</Chip>
        <Chip tone="bg-red-100 text-red-900">✕ {verification.removed} removed</Chip>
        <Chip tone="bg-amber-100 text-amber-900">? {verification.downgraded} downgraded to Unclear</Chip>
      </div>

      <details open={rejected.length > 0} className="mt-4 rounded-lg border border-slate-200">
        <summary className="cursor-pointer select-none px-3 py-2 font-medium text-slate-900">
          Removed by the verifier ({rejected.length})
        </summary>
        <div className="border-t border-slate-200 p-3">
          {rejected.length === 0 ? (
            <p className="text-sm text-slate-600">
              Nothing was removed. Every quote the AI gave was found in the client’s text.
            </p>
          ) : (
            <ul className="space-y-2">
              {rejected.map((c) => (
                <li key={c.id} className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-slate-900">
                  <p className="font-medium">
                    {CATEGORY_LABELS[c.category]}{" "}
                    <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                      AI said: {STATUS_WORD[c.claimedStatus]}
                    </span>
                  </p>
                  {c.claimedQuote !== null ? (
                    <p className="mt-1">
                      The AI quoted: <span className="italic">“{c.claimedQuote}”</span>
                    </p>
                  ) : (
                    <p className="mt-1">The AI gave no quote.</p>
                  )}
                  {c.claimedValue !== null && (
                    <p className="mt-1">
                      The AI’s value: <span className="italic">{c.claimedValue}</span>
                    </p>
                  )}
                  <p className="mt-1 font-medium text-red-900">Why removed: {REJECT_TEXT[c.reason]}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    This is AI output, not the client’s words. It was left out of the review, the brief, the
                    checklist and the questions.
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>

      <details open={downgraded.length > 0} className="mt-3 rounded-lg border border-slate-200">
        <summary className="cursor-pointer select-none px-3 py-2 font-medium text-slate-900">
          Downgraded to Unclear ({downgraded.length})
        </summary>
        <div className="border-t border-slate-200 p-3">
          {downgraded.length === 0 ? (
            <p className="text-sm text-slate-600">No Confirmed item needed to be downgraded.</p>
          ) : (
            <ul className="space-y-2">
              {downgraded.map((i) => (
                <li key={i.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-slate-900">
                  <p className="font-medium">{i.label}</p>
                  {i.quote && (
                    <p className="mt-1">
                      Client wrote: <span className="font-medium">“{i.quote}”</span>
                    </p>
                  )}
                  <p className="mt-1 font-medium text-amber-900">
                    Why: {i.downgradeReason ? DOWNGRADE_TEXT[i.downgradeReason] : "It needs clarification."}
                  </p>
                  {i.quote && (
                    <button
                      type="button"
                      onClick={() => onShowInText(i.id)}
                      aria-label={`Show “${i.quote}” in the original text`}
                      className="mt-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Show in text
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </section>
  );
}
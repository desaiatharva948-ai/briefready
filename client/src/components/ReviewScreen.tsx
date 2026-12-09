import type { AnalyzeResponse } from "../types";
import OriginalText from "./OriginalText";
import StatusList from "./StatusList";
import { WarningBox } from "./States";

interface Props {
  result: AnalyzeResponse;
  onBack: () => void;
}

export default function ReviewScreen({ result, onBack }: Props) {
  const { items, verification } = result;
  const counts = {
    confirmed: items.filter((i) => i.status === "confirmed").length,
    unclear: items.filter((i) => i.status === "unclear").length,
    missing: items.filter((i) => i.status === "missing").length,
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-slate-900">Review</h2>
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          ← Edit request
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm font-medium">
        <span className="rounded-full bg-green-100 px-3 py-1 text-green-900">✓ {counts.confirmed} Confirmed</span>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">? {counts.unclear} Unclear</span>
        <span className="rounded-full bg-red-100 px-3 py-1 text-red-900">✕ {counts.missing} Missing</span>
      </div>

      <div className="mt-4 space-y-2">
        {result.mode === "rules_only" && (
          <WarningBox>
            <span className="font-semibold">Rules-only result. </span>
            {result.warnings[0]}
          </WarningBox>
        )}
        {result.mode === "full" &&
          result.warnings.map((w) => <WarningBox key={w}>{w}</WarningBox>)}
      </div>

      {result.mode === "full" && (
        <p className="mt-3 text-sm text-slate-600">
          Quote check: {verification.passed} of {verification.checked} AI quotes found in the original text
          {verification.removed > 0 ? `, ${verification.removed} removed` : ""}
          {verification.downgraded > 0 ? `, ${verification.downgraded} downgraded to Unclear` : ""}.
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="lg:sticky lg:top-4 lg:self-start">
          <OriginalText text={result.originalText} items={items} />
        </div>
        <div>
          <h3 className="mb-3 text-lg font-semibold text-slate-900">What the request says</h3>
          <StatusList items={items} />
        </div>
      </div>
    </section>
  );
}
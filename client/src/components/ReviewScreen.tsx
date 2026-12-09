import { useState } from "react";
import type { AnalyzeResponse, CategoryId } from "../types";
import { fullText, newId, toEditableQuestions } from "../lib/export";
import type { EditableQuestion } from "../lib/export";
import OriginalText from "./OriginalText";
import StatusList from "./StatusList";
import BriefEditor from "./BriefEditor";
import Checklist from "./Checklist";
import QuestionList from "./QuestionList";
import CopyButton from "./CopyButton";
import { WarningBox } from "./States";

interface Props {
  result: AnalyzeResponse;
  onBack: () => void;
}

type Tab = "review" | "brief" | "questions";

export default function ReviewScreen({ result, onBack }: Props) {
  const { items, verification } = result;

  const [tab, setTab] = useState<Tab>("review");
  const [brief, setBrief] = useState(result.brief);
  const [checklist, setChecklist] = useState(result.checklist);
  const [questions, setQuestions] = useState<EditableQuestion[]>(() => toEditableQuestions(result.questions));

  const counts = {
    confirmed: items.filter((i) => i.status === "confirmed").length,
    unclear: items.filter((i) => i.status === "unclear").length,
    missing: items.filter((i) => i.status === "missing").length,
  };
  const openQuestions = questions.filter((q) => !q.resolved && q.text.trim()).length;

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "review", label: "Review" },
    { id: "brief", label: "Brief and checklist" },
    { id: "questions", label: `Questions (${openQuestions})` },
  ];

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
        {result.mode === "full" && result.warnings.map((w) => <WarningBox key={w}>{w}</WarningBox>)}
      </div>

      {result.mode === "full" && (
        <p className="mt-3 text-sm text-slate-600">
          Quote check: {verification.passed} of {verification.checked} AI quotes found in the original text
          {verification.removed > 0 ? `, ${verification.removed} removed` : ""}
          {verification.downgraded > 0 ? `, ${verification.downgraded} downgraded to Unclear` : ""}.
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div role="tablist" aria-label="Sections" className="-mb-px flex overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold ${
                tab === t.id
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 pb-2">
          <CopyButton primary label="Copy all (Markdown)" getText={() => fullText(brief, checklist, questions, "md")} />
          <CopyButton label="Copy all (plain text)" getText={() => fullText(brief, checklist, questions, "txt")} />
        </div>
      </div>

      {tab === "review" && (
        <div role="tabpanel" id="panel-review" aria-labelledby="tab-review" className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="lg:sticky lg:top-4 lg:self-start">
            <OriginalText text={result.originalText} items={items} />
          </div>
          <div>
            <h3 className="mb-3 text-lg font-semibold text-slate-900">What the request says</h3>
            <StatusList items={items} />
          </div>
        </div>
      )}

      {tab === "brief" && (
        <div role="tabpanel" id="panel-brief" aria-labelledby="tab-brief" className="mt-6 space-y-8">
          <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
            {result.mode === "full"
              ? "AI-assisted draft. Every field is editable. Nothing here has been sent to the client."
              : "Generated by rules only, without the AI. Every field is editable. Nothing here has been sent to the client."}
          </p>
          <BriefEditor
            brief={brief}
            original={result.brief}
            onChange={(category: CategoryId, value: string) =>
              setBrief((prev) => prev.map((f) => (f.category === category ? { ...f, value } : f)))
            }
            onReset={() => setBrief(result.brief)}
          />
          <Checklist
            items={checklist}
            onToggle={(id) => setChecklist((prev) => prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c)))}
            onEdit={(id, text) => setChecklist((prev) => prev.map((c) => (c.id === id ? { ...c, text } : c)))}
            onRemove={(id) => setChecklist((prev) => prev.filter((c) => c.id !== id))}
            onAdd={(text) => setChecklist((prev) => [...prev, { id: newId("check"), text, done: false }])}
            onReset={() => setChecklist(result.checklist)}
          />
        </div>
      )}

      {tab === "questions" && (
        <div role="tabpanel" id="panel-questions" aria-labelledby="tab-questions" className="mt-6">
          <QuestionList
            questions={questions}
            onEdit={(id, text) => setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, text } : q)))}
            onToggle={(id) => setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, resolved: !q.resolved } : q)))}
            onRemove={(id) => setQuestions((prev) => prev.filter((q) => q.id !== id))}
            onAdd={(text) =>
              setQuestions((prev) => [...prev, { id: newId("q"), text, priority: null, resolved: false }])
            }
            onReset={() => setQuestions(toEditableQuestions(result.questions))}
          />
        </div>
      )}
    </section>
  );
}
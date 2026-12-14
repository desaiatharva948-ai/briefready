import { useEffect, useState } from "react";
import type { AnalyzeResponse, CategoryId } from "../types";
import { fullText, newId, toEditableQuestions } from "../lib/export";
import { jumpToItem } from "../lib/jump";
import type { JumpTarget } from "../lib/jump";
import type { Edits } from "../lib/storage";
import OriginalText from "./OriginalText";
import StatusList from "./StatusList";
import VerifierPanel from "./VerifierPanel";
import BriefEditor from "./BriefEditor";
import Checklist from "./Checklist";
import QuestionList from "./QuestionList";
import MessagePanel from "./MessagePanel";
import { DEFAULT_MESSAGE_OPTIONS } from "../types";
import type { MessageOptions } from "../types";
import CopyButton from "./CopyButton";
import { WarningBox } from "./States";

interface Props {
  result: AnalyzeResponse;
  edits: Edits;
  onEditsChange: (edits: Edits) => void;
  onBack: () => void;
}

type Tab = "review" | "brief" | "questions";

export default function ReviewScreen({ result, edits, onEditsChange, onBack }: Props) {
  const { items } = result;
  const { brief, checklist, questions } = edits;
  const [tab, setTab] = useState<Tab>("review");
  const [messageOptions, setMessageOptions] = useState<MessageOptions>(DEFAULT_MESSAGE_OPTIONS);

  // Which item is selected, and where the page should jump to. `nonce` makes a repeat click jump again.
  const [selection, setSelection] = useState<{ id: string; target: JumpTarget; nonce: number } | null>(null);
  const select = (id: string, target: JumpTarget) =>
    setSelection((prev) => ({ id, target, nonce: (prev?.nonce ?? 0) + 1 }));

  useEffect(() => {
    if (selection) jumpToItem(selection.id, selection.target);
  }, [selection]);

  // Escape clears the selection.
  useEffect(() => {
    if (!selection) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelection(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selection]);

  const update = (patch: Partial<Edits>) => onEditsChange({ ...edits, ...patch });

  const counts = {
    confirmed: items.filter((i) => i.status === "confirmed").length,
    unclear: items.filter((i) => i.status === "unclear").length,
    missing: items.filter((i) => i.status === "missing").length,
  };
  const openQuestions = questions.filter((q) => !q.resolved && q.text.trim()).length;
  const nothingFound = result.mode === "full" && counts.confirmed === 0 && counts.unclear === 0;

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
        {nothingFound && (
          <WarningBox>
            <span className="font-semibold">Nothing specific found. </span>
            This text does not state any project details we could quote. If it is not a project request, go back and
            paste the client’s message. If it is, the Questions tab lists what to ask.
          </WarningBox>
        )}
      </div>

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
              onClick={() => {
                setTab(t.id);
                setSelection(null);
              }}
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
          <div className="lg:col-span-2">
            <VerifierPanel result={result} onShowInText={(id) => select(id, "text")} />
          </div>
          <div className="lg:sticky lg:top-4 lg:self-start">
            <OriginalText
              text={result.originalText}
              items={items}
              selectedId={selection?.id ?? null}
              onSelect={(id) => select(id, "card")}
              onClear={() => setSelection(null)}
            />
          </div>
          <div>
            <h3 className="mb-3 text-lg font-semibold text-slate-900">What the request says</h3>
            <StatusList
              items={items}
              selectedId={selection?.id ?? null}
              onSelect={(id) => select(id, "text")}
            />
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
              update({ brief: brief.map((f) => (f.category === category ? { ...f, value } : f)) })
            }
            onReset={() => update({ brief: result.brief })}
          />
          <Checklist
            items={checklist}
            onToggle={(id) => update({ checklist: checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)) })}
            onEdit={(id, text) => update({ checklist: checklist.map((c) => (c.id === id ? { ...c, text } : c)) })}
            onRemove={(id) => update({ checklist: checklist.filter((c) => c.id !== id) })}
            onAdd={(text) => update({ checklist: [...checklist, { id: newId("check"), text, done: false }] })}
            onReset={() => update({ checklist: result.checklist })}
          />
        </div>
      )}

      {tab === "questions" && (
        <div role="tabpanel" id="panel-questions" aria-labelledby="tab-questions" className="mt-6">
          <QuestionList
            questions={questions}
            onEdit={(id, text) => update({ questions: questions.map((q) => (q.id === id ? { ...q, text } : q)) })}
            onToggle={(id) =>
              update({ questions: questions.map((q) => (q.id === id ? { ...q, resolved: !q.resolved } : q)) })
            }
            onRemove={(id) => update({ questions: questions.filter((q) => q.id !== id) })}
            onAdd={(text) =>
              update({
                questions: [
                  ...questions,
                  { id: newId("q"), text, priority: null, category: null, theme: "custom", resolved: false },
                ],
              })
            }
            onReset={() => update({ questions: toEditableQuestions(result.questions) })}
            aside={
              <MessagePanel
                questions={questions}
                brief={brief}
                options={messageOptions}
                onOptionsChange={setMessageOptions}
                onMarkAsked={(ids) =>
                  update({ questions: questions.map((q) => (ids.includes(q.id) ? { ...q, resolved: true } : q)) })
                }
              />
            }
          />
        </div>
      )}
    </section>
  );
}
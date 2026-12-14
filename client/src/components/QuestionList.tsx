import { useState } from "react";
import type { ReactNode } from "react";
import { questionsText } from "../lib/export";
import { groupQuestions } from "../lib/group";
import { selectQuestions } from "../lib/message";
import type { EditableQuestion } from "../types";
import CopyButton from "./CopyButton";

interface Props {
  questions: EditableQuestion[];
  onEdit: (id: string, text: string) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: (text: string) => void;
  onReset: () => void;
  /** Shown beside the questions on wide screens, below them on phones (the message panel). */
  aside?: ReactNode;
}

const PRIORITY_LABEL: Record<number, string> = {
  1: "1 · Ask first",
  2: "2 · Important",
  3: "3 · Nice to know",
};

export default function QuestionList({ questions, onEdit, onToggle, onRemove, onAdd, onReset, aside }: Props) {
  const [draft, setDraft] = useState("");
  const open = questions.filter((q) => !q.resolved && q.text.trim()).length;
  const groups = groupQuestions(questions);
  // The questions a "Top 3 first" message would contain.
  const topIds = new Set(selectQuestions(questions, "top3").map((q) => q.id));

  function add() {
    const t = draft.trim();
    if (!t) return;
    onAdd(t);
    setDraft("");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <section aria-label="Questions for the client">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-slate-900">
            Questions for the client <span className="text-sm font-normal text-slate-600">({open} open)</span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton label="Copy open questions" getText={() => questionsText(questions)} />
            <button
              type="button"
              onClick={onReset}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 underline hover:text-slate-900"
            >
              Reset
            </button>
          </div>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Grouped by topic and ranked by impact: the most important question is first. Tick a question once it has been
          asked, and it will be left out of the message.
        </p>

        {questions.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
            Every expected decision is already confirmed, so there are no questions to ask.
          </p>
        ) : (
          groups.map((g) => {
            const openInGroup = g.questions.filter((q) => !q.resolved && q.text.trim()).length;
            return (
              <section key={g.key} aria-labelledby={`qgroup-${g.key}`} className="mt-5">
                <h4 id={`qgroup-${g.key}`} className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  {g.label}
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {openInGroup} open
                  </span>
                </h4>
                <ul className="mt-2 space-y-2">
                  {g.questions.map((q) => (
                    <li
                      key={q.id}
                      className={`rounded-lg border p-3 ${
                        q.resolved ? "border-slate-200 bg-slate-50 opacity-70" : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {q.priority === null ? "Added by you" : PRIORITY_LABEL[q.priority]}
                        </span>
                        {!q.resolved && topIds.has(q.id) && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 font-medium text-blue-900">
                            ★ In the top 3
                          </span>
                        )}
                        <label className="inline-flex items-center gap-1.5 text-slate-700">
                          <input type="checkbox" checked={q.resolved} onChange={() => onToggle(q.id)} className="h-4 w-4" />
                          {q.resolved ? "✓ Asked / resolved" : "Mark asked / resolved"}
                        </label>
                        <button
                          type="button"
                          onClick={() => onRemove(q.id)}
                          aria-label={`Remove question: ${q.text}`}
                          className="ml-auto rounded px-2 py-0.5 text-slate-600 hover:bg-slate-100"
                        >
                          ✕ Remove
                        </button>
                      </div>
                      <textarea
                        value={q.text}
                        onChange={(e) => onEdit(q.id, e.target.value)}
                        rows={2}
                        aria-label={`Question text, ${g.label}`}
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}

        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
            }}
            placeholder="Add your own question"
            aria-label="New question"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          <button
            type="button"
            onClick={add}
            disabled={!draft.trim()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Add
          </button>
        </div>
      </section>

      {aside && <div className="lg:sticky lg:top-4">{aside}</div>}
    </div>
  );
}
import { useState } from "react";
import { questionsText } from "../lib/export";
import type { EditableQuestion } from "../lib/export";
import CopyButton from "./CopyButton";

interface Props {
  questions: EditableQuestion[];
  onEdit: (id: string, text: string) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: (text: string) => void;
  onReset: () => void;
}

const PRIORITY_LABEL: Record<number, string> = {
  1: "1 · Ask first",
  2: "2 · Important",
  3: "3 · Nice to know",
};

export default function QuestionList({ questions, onEdit, onToggle, onRemove, onAdd, onReset }: Props) {
  const [draft, setDraft] = useState("");
  const open = questions.filter((q) => !q.resolved && q.text.trim()).length;

  function add() {
    const t = draft.trim();
    if (!t) return;
    onAdd(t);
    setDraft("");
  }

  return (
    <section aria-label="Questions for the client">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-900">
          Questions for the client <span className="text-sm font-normal text-slate-600">({open} open)</span>
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton primary label="Copy open questions" getText={() => questionsText(questions)} />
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
        Ranked by impact. Paste them into the same chat or email. Tick a question once it is answered or asked: it will
        be left out of the copy.
      </p>

      {questions.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
          Every expected decision is already confirmed, so there are no questions to ask.
        </p>
      ) : (
        <ol className="mt-3 space-y-2">
          {questions.map((q) => (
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
                aria-label="Question text"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </li>
          ))}
        </ol>
      )}

      <div className="mt-3 flex gap-2">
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
  );
}
import { useState } from "react";
import type { ChecklistItem } from "../types";
import { checklistText } from "../lib/export";
import CopyButton from "./CopyButton";

interface Props {
  items: ChecklistItem[];
  onToggle: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onRemove: (id: string) => void;
  onAdd: (text: string) => void;
  onReset: () => void;
}

export default function Checklist({ items, onToggle, onEdit, onRemove, onAdd, onReset }: Props) {
  const [draft, setDraft] = useState("");

  function add() {
    const t = draft.trim();
    if (!t) return;
    onAdd(t);
    setDraft("");
  }

  return (
    <section aria-label="Deliverables checklist">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-900">Deliverables checklist</h3>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton label="Copy (Markdown)" getText={() => checklistText(items, "md")} />
          <CopyButton label="Copy (plain text)" getText={() => checklistText(items, "txt")} />
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 underline hover:text-slate-900"
          >
            Reset
          </button>
        </div>
      </div>
      <p className="mt-1 text-sm text-slate-600">Built from confirmed details only.</p>

      {items.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
          Nothing was confirmed, so there is nothing to check off yet. You can add your own items below.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => onToggle(item.id)}
                aria-label={`Mark done: ${item.text}`}
                className="h-5 w-5 shrink-0"
              />
              <input
                type="text"
                value={item.text}
                onChange={(e) => onEdit(item.id, e.target.value)}
                aria-label="Checklist item"
                className={`min-w-0 flex-1 rounded border border-transparent px-2 py-1 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 ${
                  item.done ? "text-slate-500 line-through" : "text-slate-900"
                }`}
              />
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove: ${item.text}`}
                className="rounded px-2 py-1 text-sm text-slate-600 hover:bg-slate-100"
              >
                ✕ Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
          placeholder="Add your own item"
          aria-label="New checklist item"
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
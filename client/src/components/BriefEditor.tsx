import type { BriefField, CategoryId } from "../types";
import { TBC, briefText } from "../lib/export";
import CopyButton from "./CopyButton";

interface Props {
  brief: BriefField[];
  original: BriefField[];
  onChange: (category: CategoryId, value: string) => void;
  onReset: () => void;
}

export default function BriefEditor({ brief, original, onChange, onReset }: Props) {
  return (
    <section aria-label="Project brief">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-900">Project brief</h3>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton label="Copy (Markdown)" getText={() => briefText(brief, "md")} />
          <CopyButton label="Copy (plain text)" getText={() => briefText(brief, "txt")} />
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
        Only details the client stated clearly are filled in. Everything else stays “{TBC}”. Edit any field.
      </p>

      <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {brief.map((f) => {
          const current = (f.value ?? "").trim();
          const generated = (original.find((o) => o.category === f.category)?.value ?? "").trim();
          const empty = current === "";
          const edited = !empty && current !== generated;

          return (
            <li key={f.category} className="grid gap-2 p-3 sm:grid-cols-[11rem_1fr_9.5rem] sm:items-center">
              <label htmlFor={`brief-${f.category}`} className="font-medium text-slate-900">
                {f.label}
              </label>
              <input
                id={`brief-${f.category}`}
                type="text"
                value={f.value ?? ""}
                placeholder={TBC}
                onChange={(e) => onChange(f.category, e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
              {empty ? (
                <span className="text-sm font-medium text-amber-800">? To be confirmed</span>
              ) : edited ? (
                <span className="text-sm font-medium text-blue-800">✎ Edited by you</span>
              ) : (
                <span className="text-sm font-medium text-green-800">✓ From client</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
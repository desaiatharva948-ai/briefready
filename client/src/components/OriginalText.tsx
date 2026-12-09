import { buildSegments } from "../lib/highlight";
import type { ReviewItem } from "../types";

export default function OriginalText({ text, items }: { text: string; items: ReviewItem[] }) {
  const segments = buildSegments(text, items);

  return (
    <div>
      <h3 className="text-lg font-semibold text-slate-900">Original request</h3>
      <p className="mt-1 text-sm text-slate-600">Highlighted phrases are exact words from the client.</p>

      <p className="mt-3 whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-4 leading-8 text-slate-900">
        {segments.map((seg, i) =>
          seg.status === null ? (
            <span key={i}>{seg.text}</span>
          ) : seg.status === "confirmed" ? (
            <mark
              key={i}
              className="rounded bg-green-100 px-0.5 text-slate-900 underline decoration-green-600 decoration-2 underline-offset-4"
              title="Confirmed"
            >
              {seg.text}
            </mark>
          ) : (
            <mark
              key={i}
              className="rounded bg-amber-100 px-0.5 text-slate-900 underline decoration-amber-600 decoration-dashed decoration-2 underline-offset-4"
              title="Unclear"
            >
              {seg.text}
            </mark>
          )
        )}
      </p>

      <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-700">
        <span>
          <mark className="rounded bg-green-100 px-1 underline decoration-green-600 decoration-2 underline-offset-4">
            solid underline
          </mark>{" "}
          = Confirmed
        </span>
        <span>
          <mark className="rounded bg-amber-100 px-1 underline decoration-amber-600 decoration-dashed decoration-2 underline-offset-4">
            dashed underline
          </mark>{" "}
          = Unclear
        </span>
      </div>
    </div>
  );
}
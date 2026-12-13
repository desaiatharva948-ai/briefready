
import { buildSegments } from "../lib/highlight";
import type { ReviewItem } from "../types";

interface Props {
  text: string;
  items: ReviewItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClear: () => void;
}

export default function OriginalText({
  text,
  items,
  selectedId,
  onSelect,
  onClear,
}: Props) {
  const segments = buildSegments(text, items);

  return (
    <div>
      <h3 className="text-lg font-semibold text-slate-900">
        Original request
      </h3>

      <p className="mt-1 text-sm text-slate-600">
        Highlighted phrases are exact words from the client.
      </p>

      <p className="mt-3 whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-4 leading-8 text-slate-900">
        {segments.map((seg, i) => {
          if (seg.status === null) {
            return <span key={i}>{seg.text}</span>;
          }

          // Find the review item associated with this segment.
          const item = items.find(
            (item) =>
              item.quote === seg.text
          );

          if (!item) {
            return <span key={i}>{seg.text}</span>;
          }

          const isSelected = selectedId === item.id;

          return (
            <mark
              key={i}
              onClick={() => onSelect(item.id)}
              className={`cursor-pointer rounded px-0.5 text-slate-900 ${
                seg.status === "confirmed"
                  ? "bg-green-100 underline decoration-green-600 decoration-2 underline-offset-4"
                  : "bg-amber-100 underline decoration-amber-600 decoration-dashed decoration-2 underline-offset-4"
              } ${
                isSelected
                  ? "ring-2 ring-blue-500"
                  : ""
              }`}
              title={`${seg.status} - Click to select`}
            >
              {seg.text}
            </mark>
          );
        })}
      </p>

      {selectedId && (
        <button
          type="button"
          onClick={onClear}
          className="mt-2 text-sm font-medium text-blue-700 hover:underline"
        >
          Clear selection
        </button>
      )}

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

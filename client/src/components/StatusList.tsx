import type { ReviewItem } from "../types";

function Quote({ text }: { text: string }) {
  return (
    <p className="mt-1 text-sm text-slate-600">
      Client wrote: <span className="font-medium text-slate-800">“{text}”</span>
    </p>
  );
}

function Heading({
  icon,
  label,
  count,
  tone,
}: {
  icon: string;
  label: string;
  count: number;
  tone: string;
}) {
  return (
    <h4 className={`flex items-center gap-2 text-base font-semibold ${tone}`}>
      <span aria-hidden="true" className="text-lg">
        {icon}
      </span>
      {label}
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{count}</span>
    </h4>
  );
}

function ShowInText({ item, onSelect }: { item: ReviewItem; onSelect: (id: string) => void }) {
  if (!item.quote) return null;
  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      aria-label={`Show “${item.quote}” in the original text`}
      className="mt-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
    >
      Show in text
    </button>
  );
}

interface Props {
  items: ReviewItem[];
  selectedId: string | null;
  /** Called with the id of the item whose "Show in text" button was pressed. */
  onSelect: (id: string) => void;
}

export default function StatusList({ items, selectedId, onSelect }: Props) {
  const confirmed = items.filter((i) => i.status === "confirmed");
  const unclear = items.filter((i) => i.status === "unclear");
  const missing = items.filter((i) => i.status === "missing");
  const ring = (id: string) => (selectedId === id ? "ring-2 ring-blue-600" : "");

  return (
    <div className="space-y-6">
      <section aria-label="Confirmed items">
        <Heading icon="✓" label="Confirmed" count={confirmed.length} tone="text-green-800" />
        {confirmed.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Nothing was stated clearly enough to confirm.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {confirmed.map((i) => (
              <li
                key={i.id}
                id={`item-${i.id}`}
                aria-current={selectedId === i.id ? "true" : undefined}
                className={`rounded-lg border border-green-200 bg-green-50 p-3 ${ring(i.id)}`}
              >
                <p className="font-medium text-slate-900">
                  {i.label}: <span className="font-normal">{i.value}</span>
                </p>
                {i.quote && <Quote text={i.quote} />}
                <ShowInText item={i} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Unclear items">
        <Heading icon="?" label="Unclear" count={unclear.length} tone="text-amber-800" />
        {unclear.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No vague wording found.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {unclear.map((i) => (
              <li
                key={i.id}
                id={`item-${i.id}`}
                aria-current={selectedId === i.id ? "true" : undefined}
                className={`rounded-lg border border-amber-200 bg-amber-50 p-3 ${ring(i.id)}`}
              >
                <p className="font-medium text-slate-900">{i.label}</p>
                {i.quote && <Quote text={i.quote} />}
                {i.note && <p className="mt-1 text-sm text-amber-900">{i.note}</p>}
                {i.downgraded && (
                  <p className="mt-1 text-xs font-medium text-amber-800">
                    {i.downgradeReason === "hedged"
                      ? "Downgraded from Confirmed: the client sounded unsure, so this is not firm yet."
                      : "Downgraded from Confirmed: this wording is too vague to rely on."}
                  </p>
                )}
                <ShowInText item={i} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Missing items">
        <Heading icon="✕" label="Missing" count={missing.length} tone="text-red-800" />
        {missing.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Every expected decision is at least mentioned.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-600">
              The client did not say anything about these. They stay “To be confirmed”.
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {missing.map((i) => (
                <li
                  key={i.id}
                  className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-sm text-red-900"
                >
                  <span aria-hidden="true">✕ </span>
                  {i.label}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
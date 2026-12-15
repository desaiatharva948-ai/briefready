import { MAX_INPUT_CHARS } from "../types";
import { useElapsed } from "../hooks/useElapsed";
import { ErrorBox, Spinner } from "./States";

const EXAMPLES: Array<{ title: string; text: string }> = [
  { title: "Website", text: "Build a modern website quickly." },
  {
    title: "Gym app",
    text: "I need a simple app for my gym. Must have member login and class booking. Launch before 1 March. Budget is around 40000 rupees.",
  },
  {
    title: "Bakery logo",
    text: "Hi, we need a logo and brand colours for our bakery. Something clean and professional. Can you do it by next week?",
  },
];

interface Props {
  text: string;
  onTextChange: (value: string) => void;
  onAnalyze: () => void;
  onCancel: () => void;
  /** Present when a previous review exists, so the user can return to it. */
  onBackToReview?: () => void;
  loading: boolean;
  error: string | null;
}

function waitMessage(seconds: number): string {
  if (seconds < 8) return "Analysing your request…";
  if (seconds < 20) return "Still working. The AI can take a few seconds.";
  return "Still working. The server may be waking up after a quiet period. This can take up to a minute.";
}

export default function PasteScreen({
  text,
  onTextChange,
  onAnalyze,
  onCancel,
  onBackToReview,
  loading,
  error,
}: Props) {
  const elapsed = useElapsed(loading);
  const length = text.length;
  const tooLong = length > MAX_INPUT_CHARS;
  const empty = text.trim().length === 0;
  const disabled = loading || empty || tooLong;

  return (
    <section className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Paste a client request</h2>
          <p className="mt-1 text-slate-600">
            We show what is confirmed, what is unclear and what is missing, using only the client’s own words.
          </p>
          <p className="mt-1 text-sm font-medium text-green-800">
            No account or login needed. Paste a request, or click an example below.
          </p>
        </div>
        {onBackToReview && (
          <button
            type="button"
            onClick={onBackToReview}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Back to previous review →
          </button>
        )}
      </div>

      <div className="mt-5">
        <label htmlFor="request" className="mb-1 block text-sm font-medium text-slate-700">
          Client message
        </label>
        <textarea
          id="request"
          value={text}
          readOnly={loading}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !disabled) onAnalyze();
          }}
          rows={9}
          placeholder="Paste the message you received, for example: Build a modern website quickly."
          className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 read-only:bg-slate-50"
        />
        <div className="mt-1 flex items-center justify-between text-sm">
          <span className="text-slate-500">Tip: press Ctrl + Enter to analyse.</span>
          <span className={tooLong ? "font-semibold text-red-700" : "text-slate-500"}>
            {length} / {MAX_INPUT_CHARS}
            {tooLong ? " (too long)" : ""}
          </span>
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-slate-700">No request handy? Try an example:</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.title}
              type="button"
              disabled={loading}
              onClick={() => onTextChange(ex.text)}
              className="rounded-full border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {ex.title}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
        Do not paste passwords, financial data or other people’s personal information. Your text is sent to an AI
        service (Google Gemini) to be analysed. We do not store it on our server. A draft is kept only in this browser.
      </p>

      {onBackToReview && !loading && (
        <p className="mt-3 text-sm text-slate-600">Analysing again replaces your previous review and any edits to it.</p>
      )}

      {error && (
        <div className="mt-4">
          <ErrorBox message={error} />
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onAnalyze}
          disabled={disabled}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {loading && <Spinner />}
          {loading ? "Analysing…" : "Analyse request"}
        </button>

        {loading && (
          <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <span>{waitMessage(elapsed)}</span>
            <button type="button" onClick={onCancel} className="font-medium text-slate-700 underline hover:text-slate-900">
              Cancel
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
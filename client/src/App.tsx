import { EvaluationSection } from "./components/EvaluationPanel";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyze, ApiRequestError } from "./lib/api";
import { clearDraft, loadDraft, makeEdits } from "./lib/storage";
import type { Draft, Edits } from "./lib/storage";
import { useDraftSaver } from "./hooks/useDraft";
import type { AnalyzeResponse } from "./types";
import PasteScreen from "./components/PasteScreen";
import ReviewScreen from "./components/ReviewScreen";

type View = "paste" | "review";

export default function App() {
  // Restore the saved draft once, on first load.
  const [initial] = useState(loadDraft);
  const [text, setText] = useState(initial?.text ?? "");
  const [result, setResult] = useState<AnalyzeResponse | null>(initial?.result ?? null);
  const [edits, setEdits] = useState<Edits | null>(
    initial?.edits ?? (initial?.result ? makeEdits(initial.result) : null)
  );
  const [view, setView] = useState<View>(initial?.result ? "review" : "paste");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  // Wake the server (Render's free tier sleeps) while the user reads the page.
  useEffect(() => {
    fetch("/api/health").catch(() => undefined);
  }, []);

  const draft = useMemo<Draft>(() => ({ v: 1, text, result, edits }), [text, result, edits]);
  const saveState = useDraftSaver(draft);

  async function handleAnalyze() {
    const id = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const data = await analyze(text.trim());
      if (id !== latest.current) return; // cancelled or replaced
      setResult(data);
      setEdits(makeEdits(data));
      setView("review");
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (id !== latest.current) return;
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong. Please try again.");
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }

  function handleCancel() {
    latest.current++; // any answer still in flight is ignored
    setLoading(false);
  }

  function handleClear() {
    latest.current++;
    clearDraft();
    setText("");
    setResult(null);
    setEdits(null);
    setError(null);
    setLoading(false);
    setView("paste");
  }

  const showReview = view === "review" && result !== null && edits !== null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main"
        className="sr-only rounded bg-white px-3 py-2 font-medium text-blue-700 focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10"
      >
        Skip to content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-baseline gap-3 px-4 py-4">
          <h1 className="text-xl font-extrabold">
            Brief<span className="text-blue-600">Ready</span>
          </h1>
          <p className="hidden text-sm text-slate-500 sm:block">
            Turn unclear project requests into clear, actionable briefs.
          </p>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {showReview ? (
          <ReviewScreen result={result} edits={edits} onEditsChange={setEdits} onBack={() => setView("paste")} />
        ) : (
          <PasteScreen
            text={text}
            onTextChange={setText}
            onAnalyze={handleAnalyze}
            onCancel={handleCancel}
            onBackToReview={result && edits ? () => setView("review") : undefined}
            loading={loading}
            error={error}
          />
        )}
      </main>
      <div className="mx-auto w-full max-w-6xl px-4 pb-6">
        <EvaluationSection />
      </div>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-sm text-slate-600">
          <p>
            AI-assisted analysis using Google Gemini. Every quote is checked in code against your text. Drafts stay in
            this browser.
            {saveState === "saved" && <span className="ml-2 text-green-800">✓ Draft saved</span>}
            {saveState === "failed" && (
              <span className="ml-2 text-amber-800">? Could not save the draft (browser storage is unavailable)</span>
            )}
          </p>
          <button type="button" onClick={handleClear} className="font-medium text-slate-700 underline hover:text-slate-900">
            Clear saved draft
          </button>
        </div>
      </footer>
    </div>
  );
}
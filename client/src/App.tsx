import { useRef, useState } from "react";
import { analyze, ApiRequestError } from "./lib/api";
import type { AnalyzeResponse } from "./types";
import PasteScreen from "./components/PasteScreen";
import ReviewScreen from "./components/ReviewScreen";

export default function App() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  async function handleAnalyze() {
    const id = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const data = await analyze(text.trim());
      if (id !== latest.current) return; // a newer request replaced this one
      setResult(data);
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (id !== latest.current) return;
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong. Please try again.");
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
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

      <main className="mx-auto max-w-6xl px-4 py-8">
        {result ? (
          <ReviewScreen result={result} onBack={() => setResult(null)} />
        ) : (
          <PasteScreen
            text={text}
            onTextChange={setText}
            onAnalyze={handleAnalyze}
            loading={loading}
            error={error}
          />
        )}
      </main>
    </div>
  );
}
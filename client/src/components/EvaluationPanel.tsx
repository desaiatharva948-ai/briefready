import { useEffect, useState } from "react";
import { formatMetric, parseSummary } from "../lib/evaluation";
import type { EvaluationSummary } from "../types";

export default function EvaluationPanel({ summary }: { summary: EvaluationSummary }) {
  const measured = summary.generatedAt !== null;

  return (
    <details className="rounded-lg border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer select-none font-semibold text-slate-900">How reliable is BriefReady?</summary>

      {!measured ? (
        <p className="mt-3 text-sm text-slate-600">Not measured yet.</p>
      ) : (
        <>
          <p className="mt-3 text-sm text-slate-600">
            Measured on {summary.requestCount} test requests with the model {summary.model}, on{" "}
            {(summary.generatedAt as string).slice(0, 10)}. “Before” is the first run. “After” is the run after the fixes
            listed below.
          </p>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
              <caption className="sr-only">Measured results before and after the fixes</caption>
              <thead>
                <tr className="border-b border-slate-300 text-slate-700">
                  <th scope="col" className="py-2 pr-3 font-semibold">Measure</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Before</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">After</th>
                  <th scope="col" className="py-2 font-semibold">Based on</th>
                </tr>
              </thead>
              <tbody>
                {summary.metrics.map((m) => (
                  <tr key={m.id} className="border-b border-slate-200 align-top">
                    <th scope="row" className="py-2 pr-3 font-medium text-slate-900">
                      {m.label}
                      <span className="block text-xs font-normal text-slate-600">{m.description}</span>
                    </th>
                    <td className="py-2 pr-3 text-slate-900">{formatMetric(m.before, m.unit)}</td>
                    <td className="py-2 pr-3 font-semibold text-slate-900">{formatMetric(m.after, m.unit)}</td>
                    <td className="py-2 text-slate-600">{m.sample}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {summary.fixes.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-semibold text-slate-900">Problems found and fixed</h4>
              <ul className="mt-1 space-y-2 text-sm text-slate-800">
                {summary.fixes.map((f) => (
                  <li key={f.id} className="rounded-lg bg-slate-50 p-2">
                    <span className="font-medium">{f.problem}</span>
                    <span className="block text-slate-700">Fix: {f.fix}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h4 className="mt-4 text-sm font-semibold text-slate-900">Please note</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {summary.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

/** Loads evaluation.json and shows the panel. Shows nothing if the file is missing or malformed. */
export function EvaluationSection() {
  const [summary, setSummary] = useState<EvaluationSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/evaluation.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: unknown) => {
        if (!cancelled) setSummary(parseSummary(json));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return summary ? <EvaluationPanel summary={summary} /> : null;
}
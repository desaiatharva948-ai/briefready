import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { clearDraft } from "../lib/storage";

interface State {
  failed: boolean;
}

/** Catches rendering crashes so the user never sees a blank page. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Technical details only. Never the user's pasted text.
    console.error("UI error:", error.message, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="mx-auto mt-16 max-w-lg rounded-lg border border-red-200 bg-red-50 p-6 text-slate-900">
        <h1 className="text-xl font-bold text-red-900">✕ Something went wrong</h1>
        <p className="mt-2 text-sm">
          The page hit an unexpected problem. Reloading usually fixes it. If it keeps happening, clear the saved draft
          (your pasted text and edits in this browser) and reload.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
          >
            Reload
          </button>
          <button
            type="button"
            onClick={() => {
              clearDraft();
              window.location.reload();
            }}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-100"
          >
            Clear saved draft and reload
          </button>
        </div>
      </div>
    );
  }
}
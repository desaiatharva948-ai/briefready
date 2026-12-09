import { useEffect, useState } from "react";
import { clearDraft, saveDraft } from "../lib/storage";
import type { Draft } from "../lib/storage";

export type SaveState = "idle" | "saved" | "failed";

/** Saves the draft to this browser shortly after it changes. Empty drafts are removed. */
export function useDraftSaver(draft: Draft, delayMs = 400): SaveState {
  const [state, setState] = useState<SaveState>("idle");

  useEffect(() => {
    if (!draft.text && !draft.result) {
      clearDraft();
      setState("idle");
      return;
    }
    const timer = window.setTimeout(() => {
      setState(saveDraft(draft) ? "saved" : "failed");
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [draft, delayMs]);

  return state;
}
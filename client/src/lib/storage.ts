import type { AnalyzeResponse, BriefField, ChecklistItem } from "../types";
import { toEditableQuestions } from "./export";
import type { EditableQuestion } from "./export";

export interface Edits {
  brief: BriefField[];
  checklist: ChecklistItem[];
  questions: EditableQuestion[];
}

export interface Draft {
  v: 1;
  text: string;
  result: AnalyzeResponse | null;
  edits: Edits | null;
}

const KEY = "briefready:draft:v2";

/** Starting point for the editable parts of a fresh analysis. */
export function makeEdits(result: AnalyzeResponse): Edits {
  return {
    brief: result.brief,
    checklist: result.checklist,
    questions: toEditableQuestions(result.questions),
  };
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null;
}

function isResult(x: unknown): x is AnalyzeResponse {
  return (
    isObj(x) &&
    typeof x.originalText === "string" &&
    (x.mode === "full" || x.mode === "rules_only") &&
    Array.isArray(x.items) &&
    Array.isArray(x.brief) &&
    Array.isArray(x.checklist) &&
    Array.isArray(x.questions) &&
    Array.isArray(x.warnings) &&
    Array.isArray(x.rejected) &&
    isObj(x.verification)
  );
}

function isEdits(x: unknown): x is Edits {
  return isObj(x) && Array.isArray(x.brief) && Array.isArray(x.checklist) && Array.isArray(x.questions);
}

/** Never throws. Returns null if nothing usable is saved (or storage is blocked). */
export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d: unknown = JSON.parse(raw);
    if (!isObj(d) || d.v !== 1 || typeof d.text !== "string") return null;
    const result = isResult(d.result) ? d.result : null;
    const edits = result && isEdits(d.edits) ? d.edits : null;
    return { v: 1, text: d.text, result, edits };
  } catch {
    return null;
  }
}

/** Returns false if the browser refused (private mode, quota, blocked storage). */
export function saveDraft(draft: Draft): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // storage blocked: nothing to clear
  }
}
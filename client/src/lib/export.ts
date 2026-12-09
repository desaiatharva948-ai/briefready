import type { BriefField, ChecklistItem, ClientQuestion } from "../types";

export const TBC = "To be confirmed";

export type Format = "md" | "txt";

/** A question the user can edit and mark as asked. priority null = added by the user. */
export interface EditableQuestion {
  id: string;
  text: string;
  priority: ClientQuestion["priority"] | null;
  resolved: boolean;
}

export function toEditableQuestions(questions: ClientQuestion[]): EditableQuestion[] {
  return questions.map((q) => ({ id: q.id, text: q.text, priority: q.priority, resolved: false }));
}

let counter = 0;
/** Unique id for items the user adds. */
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-new-${counter}`;
}

function value(f: BriefField): string {
  const v = (f.value ?? "").trim();
  return v ? v : TBC;
}

export function briefText(brief: BriefField[], format: Format): string {
  return brief
    .map((f) => (format === "md" ? `- **${f.label}:** ${value(f)}` : `${f.label}: ${value(f)}`))
    .join("\n");
}

export function checklistText(items: ChecklistItem[], format: Format): string {
  const rows = items.filter((i) => i.text.trim());
  if (rows.length === 0) {
    return format === "md" ? "_No confirmed details yet._" : "No confirmed details yet.";
  }
  return rows
    .map((i) =>
      format === "md" ? `- [${i.done ? "x" : " "}] ${i.text.trim()}` : `[${i.done ? "x" : " "}] ${i.text.trim()}`
    )
    .join("\n");
}

/** Only questions that are not marked as asked, numbered. */
export function questionsText(questions: EditableQuestion[]): string {
  const open = questions.filter((q) => !q.resolved && q.text.trim());
  if (open.length === 0) return "No open questions.";
  return open.map((q, i) => `${i + 1}. ${q.text.trim()}`).join("\n");
}

export function fullText(
  brief: BriefField[],
  checklist: ChecklistItem[],
  questions: EditableQuestion[],
  format: Format
): string {
  const note =
    "Only details the client stated clearly are filled in. Everything else is marked To be confirmed.";
  if (format === "md") {
    return [
      "# Project brief",
      "",
      `_${note}_`,
      "",
      "## Brief",
      briefText(brief, "md"),
      "",
      "## Checklist",
      checklistText(checklist, "md"),
      "",
      "## Questions for the client",
      questionsText(questions),
      "",
    ].join("\n");
  }
  return [
    "PROJECT BRIEF",
    note,
    "",
    "BRIEF",
    briefText(brief, "txt"),
    "",
    "CHECKLIST",
    checklistText(checklist, "txt"),
    "",
    "QUESTIONS FOR THE CLIENT",
    questionsText(questions),
    "",
  ].join("\n");
}

/** Copies text to the clipboard. Falls back to a hidden textarea on older browsers or plain http. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the fallback
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
import type { EditableQuestion } from "../types";
import { THEME_LABELS } from "../types";

export interface QuestionGroup {
  /** The theme id, or "custom" for questions the user added. */
  key: string;
  label: string;
  questions: EditableQuestion[];
}

/**
 * Groups questions by theme. Groups appear in the order of their first question, and the questions
 * inside a group keep their order. Because the list is ranked by impact, the group holding the most
 * important question comes first. This is for display only: the message composer uses the original order.
 */
export function groupQuestions(questions: EditableQuestion[]): QuestionGroup[] {
  const order: string[] = [];
  const groups = new Map<string, QuestionGroup>();
  for (const q of questions) {
    let g = groups.get(q.theme);
    if (!g) {
      g = {
        key: q.theme,
        label: q.theme === "custom" ? "Your own questions" : THEME_LABELS[q.theme],
        questions: [],
      };
      groups.set(q.theme, g);
      order.push(q.theme);
    }
    g.questions.push(q);
  }
  return order.map((k) => groups.get(k)!);
}
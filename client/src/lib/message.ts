// client/src/lib/message.ts
// Builds the message a freelancer sends to the client (Improvement 2).
//
// Pure functions, no network, so it also works when the AI is down.
// It can NEVER invent a detail: the output is made only of
//   1. fixed template sentences,
//   2. the non-empty values of the brief (what we understood so far),
//   3. the text of the open questions.
// `templateLines()` exposes the fixed sentences so a test can check every line of every message.
import type { BriefField, ComposeInput, EditableQuestion, MessageScope, MessageTone } from "../types";
import { THEME_LABELS } from "../types";

/** "Top 3 first" sends only the highest-ranked open questions. */
export const TOP_N = 3;
/** Email groups questions under theme headings only when there are enough of them. */
const MIN_QUESTIONS_FOR_HEADINGS = 4;

interface Words {
  greetingChat: string;
  greetingEmail: string;
  understoodIntro: string;
  confirm: string;
  askWith: (n: number) => string;
  askWithout: (n: number) => string;
  more: string;
  closeChat: string;
  closeEmail: string;
  subjectAsk: string;
  subjectConfirm: string;
}

const WORDS: Record<MessageTone, Words> = {
  friendly: {
    greetingChat: "Hi, thanks for your message!",
    greetingEmail: "Hi,\n\nThanks for your message.",
    understoodIntro: "Here is what I understood so far:",
    confirm: "Please tell me if I got anything wrong.",
    askWith: (n) => (n === 1 ? "To get started, could you help me with this question?" : "To get started, could you help me with these questions?"),
    askWithout: (n) =>
      n === 1
        ? "I want to make sure I get everything right. Could you help me with this question?"
        : "I want to make sure I get everything right. Could you help me with these questions?",
    more: "I have a few more questions after that, but these will help me get started.",
    closeChat: "Thanks!",
    closeEmail: "Best wishes,",
    subjectAsk: "Quick questions about your project",
    subjectConfirm: "Checking I understood your project",
  },
  formal: {
    greetingChat: "Hello, thank you for your message.",
    greetingEmail: "Hello,\n\nThank you for your message.",
    understoodIntro: "This is my understanding of your request so far:",
    confirm: "Please let me know if anything is incorrect.",
    askWith: (n) =>
      n === 1
        ? "To proceed, I would appreciate your answer to the following question:"
        : "To proceed, I would appreciate your answers to the following questions:",
    askWithout: (n) =>
      n === 1
        ? "To make sure I understand your requirements correctly, I would appreciate your answer to the following question:"
        : "To make sure I understand your requirements correctly, I would appreciate your answers to the following questions:",
    more: "I will follow up with a few further questions once these are clarified.",
    closeChat: "Thank you.",
    closeEmail: "Kind regards,",
    subjectAsk: "Questions regarding your project",
    subjectConfirm: "Confirming my understanding of your project",
  },
};

function tidy(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** Questions that still need asking: not marked as asked, and not empty. */
export function openQuestions(questions: EditableQuestion[]): EditableQuestion[] {
  return questions.filter((q) => !q.resolved && tidy(q.text) !== "");
}

/** The questions a message with this scope will contain. List order is the ranking. */
export function selectQuestions(questions: EditableQuestion[], scope: MessageScope): EditableQuestion[] {
  const open = openQuestions(questions);
  return scope === "top3" ? open.slice(0, TOP_N) : open;
}

/** "Label: value" lines for every brief field that has a value. Fields still to be confirmed are left out. */
export function understoodSoFar(brief: BriefField[]): string[] {
  return brief
    .filter((f) => tidy(f.value ?? "") !== "")
    .map((f) => `${f.label}: ${tidy(f.value as string)}`);
}

function groupLabel(q: EditableQuestion): string {
  return q.theme === "custom" ? "Other" : THEME_LABELS[q.theme];
}

function renderQuestions(asked: EditableQuestion[], grouped: boolean): string {
  if (!grouped) return asked.map((q, i) => `${i + 1}. ${tidy(q.text)}`).join("\n");

  const order: string[] = [];
  const groups = new Map<string, EditableQuestion[]>();
  for (const q of asked) {
    const label = groupLabel(q);
    if (!groups.has(label)) {
      groups.set(label, []);
      order.push(label);
    }
    groups.get(label)!.push(q);
  }

  let n = 0;
  return order
    .map((label) => [label, ...groups.get(label)!.map((q) => `${++n}. ${tidy(q.text)}`)].join("\n"))
    .join("\n\n");
}

/**
 * The finished message, as plain text ready to paste into a chat or an email.
 * Returns "" when there is nothing to say (no open questions and nothing understood yet).
 */
export function composeMessage({ questions, brief, options }: ComposeInput): string {
  const w = WORDS[options.tone];
  const email = options.format === "email";
  const open = openQuestions(questions);
  const asked = options.scope === "top3" ? open.slice(0, TOP_N) : open;
  const understood = understoodSoFar(brief);

  if (asked.length === 0 && understood.length === 0) return "";

  const parts: string[] = [];
  if (email) parts.push(`Subject: ${asked.length > 0 ? w.subjectAsk : w.subjectConfirm}`);
  parts.push(email ? w.greetingEmail : w.greetingChat);

  if (understood.length > 0) {
    parts.push(`${w.understoodIntro}\n${understood.map((u) => `- ${u}`).join("\n")}`);
    parts.push(w.confirm);
  }

  if (asked.length > 0) {
    const labels = new Set(asked.map(groupLabel));
    const grouped =
      email && options.scope === "all" && asked.length >= MIN_QUESTIONS_FOR_HEADINGS && labels.size >= 2;
    const lead = understood.length > 0 ? w.askWith(asked.length) : w.askWithout(asked.length);
    parts.push(`${lead}${grouped ? "\n\n" : "\n"}${renderQuestions(asked, grouped)}`);
    if (open.length > asked.length) parts.push(w.more);
  }

  parts.push(email ? w.closeEmail : w.closeChat);
  return parts.join("\n\n");
}

/** Every fixed sentence the composer can output, one per line. Used by tests to prove nothing is invented. */
export function templateLines(): string[] {
  const out = new Set<string>();
  for (const w of Object.values(WORDS)) {
    const fixed = [
      w.greetingChat,
      w.greetingEmail,
      w.understoodIntro,
      w.confirm,
      w.askWith(1),
      w.askWith(2),
      w.askWithout(1),
      w.askWithout(2),
      w.more,
      w.closeChat,
      w.closeEmail,
      `Subject: ${w.subjectAsk}`,
      `Subject: ${w.subjectConfirm}`,
    ];
    for (const text of fixed) for (const line of text.split("\n")) if (line.trim()) out.add(line);
  }
  return [...out];
}
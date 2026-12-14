import { describe, it, expect } from "vitest";
import type { BriefField, CategoryId, ComposeInput, EditableQuestion, MessageOptions, QuestionTheme } from "../types";
import { CATEGORY_LABELS, DEFAULT_MESSAGE_OPTIONS, THEME_LABELS } from "../types";
import {
  composeMessage,
  openQuestions,
  selectQuestions,
  templateLines,
  understoodSoFar,
  TOP_N,
} from "./message";

function q(
  id: string,
  text: string,
  theme: QuestionTheme | "custom" = "scope",
  extra: Partial<EditableQuestion> = {}
): EditableQuestion {
  return { id, text, priority: 1, category: null, theme, resolved: false, ...extra };
}

function field(category: CategoryId, value: string | null): BriefField {
  return { category, label: CATEGORY_LABELS[category], value };
}

const BRIEF: BriefField[] = [
  field("deliverable_type", "App"),
  field("features", "Member login; Class booking"),
  field("deadline", null),
  field("budget", null),
];

const THREE: EditableQuestion[] = [
  q("q1", "Could you tell me the exact date you need this by?", "timeline"),
  q("q2", "Roughly how many screens do you need, and what should each one contain?", "scope"),
  q("q3", "Who will provide the text and images, you or me?", "content"),
];

const opts = (o: Partial<MessageOptions> = {}): MessageOptions => ({ ...DEFAULT_MESSAGE_OPTIONS, ...o });
const compose = (questions: EditableQuestion[], brief: BriefField[], o: Partial<MessageOptions> = {}) =>
  composeMessage({ questions, brief, options: opts(o) });

describe("composeMessage: exact output", () => {
  it("chat, friendly, all questions", () => {
    expect(compose(THREE, BRIEF)).toBe(
      [
        "Hi, thanks for your message!",
        "",
        "Here is what I understood so far:",
        "- Deliverable: App",
        "- Features: Member login; Class booking",
        "",
        "Please tell me if I got anything wrong.",
        "",
        "To get started, could you help me with these questions?",
        "1. Could you tell me the exact date you need this by?",
        "2. Roughly how many screens do you need, and what should each one contain?",
        "3. Who will provide the text and images, you or me?",
        "",
        "Thanks!",
      ].join("\n")
    );
  });

  it("chat, formal", () => {
    expect(compose(THREE, BRIEF, { tone: "formal" })).toBe(
      [
        "Hello, thank you for your message.",
        "",
        "This is my understanding of your request so far:",
        "- Deliverable: App",
        "- Features: Member login; Class booking",
        "",
        "Please let me know if anything is incorrect.",
        "",
        "To proceed, I would appreciate your answers to the following questions:",
        "1. Could you tell me the exact date you need this by?",
        "2. Roughly how many screens do you need, and what should each one contain?",
        "3. Who will provide the text and images, you or me?",
        "",
        "Thank you.",
      ].join("\n")
    );
  });

  it("email, friendly: subject first, sign-off last, no invented name", () => {
    const m = compose(THREE, BRIEF, { format: "email" });
    expect(m.startsWith("Subject: Quick questions about your project\n\nHi,\n\nThanks for your message.\n\n")).toBe(true);
    expect(m.endsWith("\n\nBest wishes,")).toBe(true);
  });

  it("email, formal", () => {
    const m = compose(THREE, BRIEF, { format: "email", tone: "formal" });
    expect(m.startsWith("Subject: Questions regarding your project\n\nHello,\n\nThank you for your message.")).toBe(true);
    expect(m.endsWith("\n\nKind regards,")).toBe(true);
  });
});

describe("composeMessage: what it includes", () => {
  it("includes only brief fields that have a value", () => {
    const m = compose(THREE, [...BRIEF, field("goal", "   "), field("audience", "")]);
    expect(m).toContain("- Deliverable: App");
    expect(m).toContain("- Features: Member login; Class booking");
    expect(m).not.toContain("Deadline");
    expect(m).not.toContain("Budget");
    expect(m).not.toContain("Goal");
    expect(m).not.toContain("Audience");
  });

  it("uses the edited brief and edited question text", () => {
    const m = compose([q("q1", "  What   date\nis best for you?  ")], [field("budget", "Around 40000 rupees")]);
    expect(m).toContain("- Budget: Around 40000 rupees");
    expect(m).toContain("1. What date is best for you?");
  });

  it("leaves out questions marked as asked and empty ones", () => {
    const qs = [
      q("q1", "Asked already?", "scope", { resolved: true }),
      q("q2", "   ", "scope"),
      q("q3", "Still open?", "scope"),
    ];
    const m = compose(qs, BRIEF);
    expect(m).not.toContain("Asked already?");
    expect(m).toContain("1. Still open?");
    expect(m).toContain("this question?");
  });

  it("asks without 'what I understood' when nothing is confirmed", () => {
    const m = compose(THREE, [field("deadline", null)]);
    expect(m).not.toContain("understood so far");
    expect(m).not.toContain("got anything wrong");
    expect(m).toContain("I want to make sure I get everything right. Could you help me with these questions?");
  });

  it("when no question is left, it just confirms what was understood", () => {
    const m = compose([q("q1", "Done?", "scope", { resolved: true })], BRIEF, { format: "email" });
    expect(m).toContain("Subject: Checking I understood your project");
    expect(m).toContain("- Deliverable: App");
    expect(m).toContain("Please tell me if I got anything wrong.");
    expect(m).not.toContain("questions?");
    expect(m).not.toContain("1.");
  });

  it("returns an empty string when there is nothing to say", () => {
    expect(compose([], [field("deadline", null)])).toBe("");
    expect(compose([q("q1", "x", "scope", { resolved: true })], [])).toBe("");
  });

  it("uses singular and plural wording correctly", () => {
    expect(compose([THREE[0]], BRIEF)).toContain("help me with this question?");
    expect(compose(THREE, BRIEF)).toContain("help me with these questions?");
    expect(compose([THREE[0]], BRIEF, { tone: "formal" })).toContain("your answer to the following question:");
  });

  it("is deterministic", () => {
    expect(compose(THREE, BRIEF)).toBe(compose(THREE, BRIEF));
  });

  it("never prints undefined or null", () => {
    for (const format of ["chat", "email"] as const) {
      for (const tone of ["friendly", "formal"] as const) {
        const m = compose(THREE, BRIEF, { format, tone });
        expect(m).not.toContain("undefined");
        expect(m).not.toContain("null");
      }
    }
  });
});

describe("composeMessage: top 3 first", () => {
  const FIVE = [
    q("q1", "First?"),
    q("q2", "Second?"),
    q("q3", "Third?"),
    q("q4", "Fourth?"),
    q("q5", "Fifth?"),
  ];

  it("sends only the first three open questions and says more will follow", () => {
    const m = compose(FIVE, BRIEF, { scope: "top3" });
    expect(m).toContain("1. First?");
    expect(m).toContain("3. Third?");
    expect(m).not.toContain("Fourth?");
    expect(m).not.toContain("Fifth?");
    expect(m).toContain("I have a few more questions after that, but these will help me get started.");
  });

  it("formal wording for the follow-up promise", () => {
    expect(compose(FIVE, BRIEF, { scope: "top3", tone: "formal" })).toContain(
      "I will follow up with a few further questions once these are clarified."
    );
  });

  it("counts only open questions, so answered ones do not use up a slot", () => {
    const qs = [q("a", "A?", "scope", { resolved: true }), ...FIVE];
    const m = compose(qs, BRIEF, { scope: "top3" });
    expect(m).not.toContain("A?");
    expect(m).toContain("3. Third?");
    expect(m).not.toContain("Fourth?");
  });

  it("does not promise more questions when there are no more", () => {
    expect(compose(THREE, BRIEF, { scope: "top3" })).not.toContain("a few more questions");
    expect(compose(FIVE.slice(0, 2), BRIEF, { scope: "top3" })).not.toContain("few more");
  });

  it("all questions means all, with no promise of more", () => {
    const m = compose(FIVE, BRIEF, { scope: "all" });
    expect(m).toContain("5. Fifth?");
    expect(m).not.toContain("few more");
  });
});

describe("composeMessage: email headings", () => {
  const MANY: EditableQuestion[] = [
    q("q1", "When?", "timeline"),
    q("q2", "How many screens?", "scope"),
    q("q3", "Which features?", "scope"),
    q("q4", "Who writes the text?", "content"),
    q("q5", "Anything of your own?", "custom"),
  ];

  it("groups by theme in order of first appearance, with continuous numbering", () => {
    const m = compose(MANY, BRIEF, { format: "email" });
    expect(m).toContain(
      [
        THEME_LABELS.timeline,
        "1. When?",
        "",
        THEME_LABELS.scope,
        "2. How many screens?",
        "3. Which features?",
        "",
        THEME_LABELS.content,
        "4. Who writes the text?",
        "",
        "Other",
        "5. Anything of your own?",
      ].join("\n")
    );
  });

  it("puts a blank line between the lead-in and the first heading", () => {
    const m = compose(MANY, BRIEF, { format: "email" });
    expect(m).toContain("questions?\n\n" + THEME_LABELS.timeline + "\n1. When?");
  });

  it("does not use headings in chat", () => {
    const m = compose(MANY, BRIEF, { format: "chat" });
    expect(m).not.toContain(THEME_LABELS.scope + "\n");
    expect(m).toContain("1. When?\n2. How many screens?");
  });

  it("does not use headings for top 3 or for a short list", () => {
    expect(compose(MANY, BRIEF, { format: "email", scope: "top3" })).not.toContain(THEME_LABELS.timeline + "\n");
    expect(compose(MANY.slice(0, 3), BRIEF, { format: "email" })).not.toContain(THEME_LABELS.scope + "\n");
  });

  it("does not use headings when every question has the same theme", () => {
    const same = [q("a", "A?"), q("b", "B?"), q("c", "C?"), q("d", "D?")];
    expect(compose(same, BRIEF, { format: "email" })).not.toContain(THEME_LABELS.scope + "\n");
  });
});

describe("composeMessage: it cannot invent anything", () => {
  it("every line is a template line, a brief line, or a question", () => {
    const templates = new Set(templateLines());
    const questions: EditableQuestion[] = [
      q("q1", "When do you need this by?", "timeline"),
      q("q2", "Which features?", "scope"),
      q("q3", "Who writes the text?", "content"),
      q("q4", "Any examples?", "design"),
      q("q5", "My own question?", "custom"),
    ];
    const briefs: BriefField[][] = [BRIEF, [], [field("budget", "50000")]];
    const headings = new Set([...Object.values(THEME_LABELS), "Other"]);

    for (const brief of briefs) {
      const understood = new Set(understoodSoFar(brief).map((u) => `- ${u}`));
      for (const format of ["chat", "email"] as const) {
        for (const tone of ["friendly", "formal"] as const) {
          for (const scope of ["all", "top3"] as const) {
            const input: ComposeInput = { questions, brief, options: { format, tone, scope } };
            const message = composeMessage(input);
            if (!message) continue;
            for (const line of message.split("\n")) {
              if (line.trim() === "") continue;
              const ok =
                templates.has(line) ||
                understood.has(line) ||
                headings.has(line) ||
                questions.some((x, i) => line.endsWith(x.text) && /^\d+\. /.test(line) && i >= 0);
              expect(ok, `unexpected line: "${line}" (${format}/${tone}/${scope})`).toBe(true);
            }
          }
        }
      }
    }
  });
});

describe("helpers", () => {
  it("openQuestions drops answered and empty questions", () => {
    const qs = [q("a", "A?"), q("b", "B?", "scope", { resolved: true }), q("c", "  ")];
    expect(openQuestions(qs).map((x) => x.id)).toEqual(["a"]);
  });

  it("selectQuestions respects the scope and keeps the ranking order", () => {
    const qs = ["1", "2", "3", "4"].map((n) => q(n, `Q${n}?`));
    expect(selectQuestions(qs, "all")).toHaveLength(4);
    expect(selectQuestions(qs, "top3").map((x) => x.id)).toEqual(["1", "2", "3"]);
    expect(TOP_N).toBe(3);
  });

  it("understoodSoFar skips empty values", () => {
    expect(understoodSoFar(BRIEF)).toEqual(["Deliverable: App", "Features: Member login; Class booking"]);
  });
});
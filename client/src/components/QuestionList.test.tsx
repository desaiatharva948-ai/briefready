import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import QuestionList from "./QuestionList";
import { toEditableQuestions } from "../lib/export";
import { MOCK_GYM } from "../mock/mockResponse";
import type { EditableQuestion } from "../types";

const noop = () => undefined;
const render = (questions: EditableQuestion[], aside?: React.ReactNode) =>
  renderToStaticMarkup(
    <QuestionList questions={questions} onEdit={noop} onToggle={noop} onRemove={noop} onAdd={noop} onReset={noop} aside={aside} />
  );

const mock = () => toEditableQuestions(MOCK_GYM.questions);
const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("QuestionList", () => {
  it("groups by theme, most important group first", () => {
    const html = render(mock());
    const order = ["Timeline", "Scope", "Content", "Look and feel"].map((label) => html.indexOf(`>${label}<`));
    expect(order.every((i) => i > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("shows how many questions are open in each group", () => {
    const html = render(mock());
    expect(html).toContain("5 open"); // Scope holds five of the eight questions
    expect(html).toContain("(8 open)");
  });

  it("keeps all eight questions, each in exactly one group", () => {
    const html = render(mock());
    expect(count(html, "<textarea")).toBe(8);
  });

  it("marks exactly the three highest-ranked open questions", () => {
    expect(count(render(mock()), "In the top 3")).toBe(3);
  });

  it("moves the top-3 marker on when a question is marked as asked", () => {
    const qs = mock();
    qs[0] = { ...qs[0], resolved: true };
    const html = render(qs);
    expect(count(html, "In the top 3")).toBe(3);
    expect(html).toContain("Asked / resolved");
  });

  it("puts the user's own questions in their own group", () => {
    const qs = [...mock(), { id: "q-new-1", text: "My own?", priority: null, category: null, theme: "custom", resolved: false } as EditableQuestion];
    const html = render(qs);
    expect(html).toContain("Your own questions");
    expect(html).toContain("Added by you");
  });

  it("shows the empty state when there are no questions", () => {
    expect(render([])).toContain("no questions to ask");
  });

  it("renders the message panel slot beside the list", () => {
    expect(render(mock(), <p>ASIDE-CONTENT</p>)).toContain("ASIDE-CONTENT");
    expect(render(mock())).not.toContain("ASIDE-CONTENT");
  });

  it("shows question text as plain text, never as HTML", () => {
    const evil: EditableQuestion = { id: "x", text: "<img src=x onerror=alert(1)>", priority: 1, category: null, theme: "scope", resolved: false };
    const html = render([evil]);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
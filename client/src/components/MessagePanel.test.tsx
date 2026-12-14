import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import MessagePanel from "./MessagePanel";
import { toEditableQuestions } from "../lib/export";
import { MOCK_GYM } from "../mock/mockResponse";
import { DEFAULT_MESSAGE_OPTIONS } from "../types";
import type { BriefField, EditableQuestion, MessageOptions } from "../types";

const noop = () => undefined;
const mock = () => toEditableQuestions(MOCK_GYM.questions);

function render(
  questions: EditableQuestion[] = mock(),
  options: Partial<MessageOptions> = {},
  brief: BriefField[] = MOCK_GYM.brief
) {
  return renderToStaticMarkup(
    <MessagePanel
      questions={questions}
      brief={brief}
      options={{ ...DEFAULT_MESSAGE_OPTIONS, ...options }}
      onOptionsChange={noop}
      onMarkAsked={noop}
    />
  );
}

/** True when the radio with this name and value is checked, whatever order the attributes come in. */
function isChecked(html: string, name: string, value: string): boolean {
  const inputs = html.match(/<input[^>]*>/g) ?? [];
  const tag = inputs.find((t) => t.includes(`name="${name}"`) && t.includes(`value="${value}"`));
  return !!tag && tag.includes('checked=""');
}

describe("MessagePanel", () => {
  it("previews a message built from the brief and the open questions", () => {
    const html = render();
    expect(html).toContain("Hi, thanks for your message!");
    expect(html).toContain("Deliverable: App");
    expect(html).toContain("Features: Member login; Class booking");
    expect(html).toContain("Roughly how many screens do you need");
    expect(html).not.toContain("Goal:");
  });

  it("starts on Chat, Friendly and All questions", () => {
    const html = render();
    expect(isChecked(html, "msg-format", "chat")).toBe(true);
    expect(isChecked(html, "msg-format", "email")).toBe(false);
    expect(isChecked(html, "msg-tone", "friendly")).toBe(true);
    expect(isChecked(html, "msg-scope", "all")).toBe(true);
    expect(isChecked(html, "msg-scope", "top3")).toBe(false);
    expect(html).toContain("All (8)");
  });

  it("shows the chosen options as selected", () => {
    const html = render(mock(), { format: "email", tone: "formal", scope: "top3" });
    expect(isChecked(html, "msg-format", "email")).toBe(true);
    expect(isChecked(html, "msg-tone", "formal")).toBe(true);
    expect(isChecked(html, "msg-scope", "top3")).toBe(true);
    expect(isChecked(html, "msg-format", "chat")).toBe(false);
  });

  it("shows email copy buttons only for email", () => {
    const email = render(mock(), { format: "email" });
    expect(email).toContain("Copy email");
    expect(email).toContain("Copy subject");
    expect(email).toContain("Copy body");
    expect(email).toContain("Subject: Quick questions about your project");
    const chat = render();
    expect(chat).toContain("Copy message");
    expect(chat).not.toContain("Copy subject");
    expect(chat).not.toContain("Subject:");
  });

  it("formal tone changes the wording", () => {
    expect(render(mock(), { tone: "formal" })).toContain("Hello, thank you for your message.");
  });

  it("top 3 first sends three questions and says more will follow", () => {
    const html = render(mock(), { scope: "top3" });
    expect(html).toContain("How will we both know the project is finished");
    expect(html).not.toContain("What is the main goal of the app");
    expect(html).toContain("I have a few more questions after that");
    expect(html).toContain("mark these 3 as asked");
  });

  it("warns about a long list, and only when sending all of it", () => {
    expect(render()).toContain("That is a long list");
    expect(render(mock(), { scope: "top3" })).not.toContain("That is a long list");
    expect(render(mock().slice(0, 3))).not.toContain("That is a long list");
  });

  it("offers to mark everything in the message as asked", () => {
    expect(render()).toContain("mark these 8 as asked");
  });

  it("explains itself when there is nothing to send, and disables copying", () => {
    const emptyBrief = MOCK_GYM.brief.map((f) => ({ ...f, value: null }));
    const html = render([], {}, emptyBrief);
    expect(html).toContain("Nothing to send yet.");
    const copyButton = (html.match(/<button[^>]*>Copy message<\/button>/) ?? [""])[0];
    expect(copyButton).toContain('disabled=""');
    expect(html).not.toContain("message-preview");
  });

  it("leaves out questions already marked as asked", () => {
    const qs = mock();
    qs[1] = { ...qs[1], resolved: true };
    expect(render(qs)).not.toContain("Roughly how many screens do you need");
  });

  it("shows the message as plain text, never as HTML", () => {
    const evil: EditableQuestion = { id: "x", text: "<script>alert(1)</script>", priority: 1, category: null, theme: "scope", resolved: false };
    const html = render([evil]);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("says that nothing is added beyond the brief and the questions", () => {
    expect(render()).toContain("Nothing is added that is not there.");
  });
});
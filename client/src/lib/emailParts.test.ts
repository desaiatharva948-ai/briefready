import { describe, it, expect } from "vitest";
import { splitEmail } from "./emailParts";
import { composeMessage } from "./message";
import type { EditableQuestion } from "../types";

const qs: EditableQuestion[] = [
  { id: "q1", text: "When do you need this by?", priority: 1, category: null, theme: "timeline", resolved: false },
];

describe("splitEmail", () => {
  it("splits a composed email into subject and body", () => {
    const m = composeMessage({ questions: qs, brief: [], options: { tone: "friendly", format: "email", scope: "all" } });
    const parts = splitEmail(m)!;
    expect(parts.subject).toBe("Quick questions about your project");
    expect(parts.body.startsWith("Hi,")).toBe(true);
    expect(parts.body).toContain("1. When do you need this by?");
    expect(parts.body.endsWith("Best wishes,")).toBe(true);
    expect(parts.body).not.toContain("Subject:");
  });

  it("returns null for a chat message and for an empty string", () => {
    const chat = composeMessage({ questions: qs, brief: [], options: { tone: "friendly", format: "chat", scope: "all" } });
    expect(splitEmail(chat)).toBeNull();
    expect(splitEmail("")).toBeNull();
  });

  it("keeps a colon inside the subject", () => {
    expect(splitEmail("Subject: Re: your project\n\nBody")).toEqual({ subject: "Re: your project", body: "Body" });
  });
});
import { describe, it, expect } from "vitest";
import type { EditableQuestion, QuestionTheme } from "../types";
import { groupQuestions } from "./group";

function q(id: string, theme: QuestionTheme | "custom"): EditableQuestion {
  return { id, text: `Question ${id}?`, priority: 1, category: null, theme, resolved: false };
}

describe("groupQuestions", () => {
  it("returns nothing for no questions", () => {
    expect(groupQuestions([])).toEqual([]);
  });

  it("groups by theme in order of first appearance", () => {
    const groups = groupQuestions([q("1", "timeline"), q("2", "scope"), q("3", "scope"), q("4", "content")]);
    expect(groups.map((g) => g.key)).toEqual(["timeline", "scope", "content"]);
    expect(groups.map((g) => g.label)).toEqual(["Timeline", "Scope", "Content"]);
  });

  it("keeps the order inside a group, even when other themes sit between", () => {
    const groups = groupQuestions([q("1", "scope"), q("2", "timeline"), q("3", "scope"), q("4", "scope")]);
    expect(groups[0].questions.map((x) => x.id)).toEqual(["1", "3", "4"]);
  });

  it("puts the user's own questions in their own group", () => {
    const groups = groupQuestions([q("1", "scope"), q("2", "custom"), q("3", "custom")]);
    expect(groups[1]).toMatchObject({ key: "custom", label: "Your own questions" });
    expect(groups[1].questions).toHaveLength(2);
  });

  it("never loses or repeats a question", () => {
    const input = [q("1", "money"), q("2", "design"), q("3", "money"), q("4", "handover"), q("5", "custom")];
    const ids = groupQuestions(input).flatMap((g) => g.questions.map((x) => x.id));
    expect([...ids].sort()).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("does not change the list it was given", () => {
    const input = [q("1", "scope"), q("2", "timeline")];
    const copy = [...input];
    groupQuestions(input);
    expect(input).toEqual(copy);
  });
});
import { describe, it, expect } from "vitest";
import { CATEGORY_IDS, CATEGORY_LABELS, QUESTION_THEMES, THEME_BY_CATEGORY } from "../types";
import { CATEGORIES } from "../pipeline/taxonomy";

describe("contract", () => {
  it("has 15 categories", () => {
    expect(CATEGORY_IDS).toHaveLength(15);
  });

  it("category labels match the server taxonomy", () => {
    for (const c of CATEGORIES) {
      expect(CATEGORY_LABELS[c.id]).toBe(c.label);
    }
  });

  it("every category maps to a valid theme, and every theme is used", () => {
    const used = new Set<string>();
    for (const id of CATEGORY_IDS) {
      const theme = THEME_BY_CATEGORY[id];
      expect(QUESTION_THEMES as readonly string[]).toContain(theme);
      used.add(theme);
    }
    expect(used.size).toBe(QUESTION_THEMES.length);
  });
});
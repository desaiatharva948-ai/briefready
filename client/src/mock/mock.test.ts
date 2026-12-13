import { describe, it, expect } from "vitest";
import { MOCK_GYM, MOCK_TEXT } from "./mockResponse";

describe("mock response", () => {
  it("every quote is an exact slice of the text", () => {
    for (const i of MOCK_GYM.items) {
      if (i.quote !== null) {
        expect(MOCK_TEXT.slice(i.quoteStart!, i.quoteEnd!)).toBe(i.quote);
      }
    }
  });

  it("covers all 15 categories and stays consistent", () => {
    expect(new Set(MOCK_GYM.items.map((i) => i.category)).size).toBe(15);
    expect(MOCK_GYM.rejected).toHaveLength(MOCK_GYM.verification.removed);
    expect(MOCK_GYM.verification.checked).toBe(
      MOCK_GYM.verification.passed + MOCK_GYM.verification.removed
    );
  });
});
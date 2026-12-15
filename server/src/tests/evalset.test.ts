import { describe, it, expect } from "vitest";
import fs from "fs";
import { DEFAULT_EVAL_PATH, loadEvalSet } from "../eval/load";
import { MIN_HOLDOUT, MIN_LONG_CHARS, MIN_REQUESTS, summarize, validateEvalSet } from "../eval/validate";
import { REQUEST_KINDS } from "../eval/types";
import type { EvalRequest, EvalSet } from "../eval/types";

const raw = (): EvalSet => JSON.parse(fs.readFileSync(DEFAULT_EVAL_PATH, "utf8")) as EvalSet;

function setOf(mutate: (r: EvalRequest[]) => void): EvalSet {
  const s = raw();
  mutate(s.requests);
  return s;
}
const errorsOf = (s: EvalSet) => validateEvalSet(s).errors.join("\n");

describe("the evaluation set", () => {
  it("is valid", () => {
    expect(validateEvalSet(raw()).errors).toEqual([]);
    expect(() => loadEvalSet()).not.toThrow();
  });

  it("is big enough and has a holdout part", () => {
    const s = summarize(loadEvalSet());
    expect(s.total).toBeGreaterThanOrEqual(MIN_REQUESTS);
    expect(s.bySplit.holdout).toBeGreaterThanOrEqual(MIN_HOLDOUT);
  });

  it("covers every kind of request, including non-English and adversarial", () => {
    const s = summarize(loadEvalSet());
    for (const k of REQUEST_KINDS) expect(s.byKind[k], k).toBeGreaterThan(0);
    expect(Object.keys(s.byLanguage).length).toBeGreaterThan(1);
  });

  it("every expected quote is an exact piece of its text", () => {
    for (const r of loadEvalSet().requests) {
      for (const e of r.expected) expect(r.text.includes(e.quote), `${r.id}: ${e.quote}`).toBe(true);
    }
  });

  it("is honest about where the requests came from", () => {
    const s = summarize(loadEvalSet());
    expect(s.written + s.collected).toBe(s.total);
  });
});

describe("validateEvalSet catches mistakes", () => {
  it("a quote that is not in the text", () => {
    const s = setOf((r) => (r[0].expected[0].quote = "not in the text"));
    expect(errorsOf(s)).toContain("is not an exact piece of the text");
  });

  it("a quote with the wrong capital letters", () => {
    const s = setOf((r) => (r[0].expected[0].quote = r[0].expected[0].quote.toUpperCase()));
    expect(errorsOf(s)).toContain("is not an exact piece of the text");
  });

  it("a duplicate id", () => {
    const s = setOf((r) => (r[1].id = r[0].id));
    expect(errorsOf(s)).toContain("duplicate id");
  });

  it("the same category listed twice", () => {
    const s = setOf((r) => r[5].expected.push({ ...r[5].expected[0] }));
    expect(errorsOf(s)).toContain("is listed twice");
  });

  it("an unknown category", () => {
    const s = setOf((r) => ((r[0].expected[0] as { category: string }).category = "colour"));
    expect(errorsOf(s)).toContain('unknown category "colour"');
  });

  it("a missing status written as an item", () => {
    const s = setOf((r) => ((r[0].expected[0] as { status: string }).status = "missing"));
    expect(errorsOf(s)).toContain('status must be "confirmed" or "unclear"');
  });

  it("a vague word that is not in the text", () => {
    const s = setOf((r) => r[0].vagueWords.push("gigantic"));
    expect(errorsOf(s)).toContain('the vague word "gigantic" is not in the text');
  });

  it("too few requests", () => {
    const s = setOf((r) => r.splice(MIN_REQUESTS - 1));
    expect(errorsOf(s)).toContain("Need at least");
  });

  it("no holdout part", () => {
    const s = setOf((r) => r.forEach((x) => (x.split = "dev")));
    expect(errorsOf(s)).toContain("holdout");
  });

  it("a missing kind", () => {
    const s = setOf((r) => r.forEach((x) => x.kind === "hedged" && (x.kind = "vague")));
    expect(errorsOf(s)).toContain('No request of kind "hedged"');
  });

  it("a 'long' request that is short", () => {
    const s = setOf((r) => {
      const long = r.find((x) => x.kind === "long")!;
      long.text = "short";
      long.expected = [];
      long.vagueWords = [];
    });
    expect(errorsOf(s)).toContain(`at least ${MIN_LONG_CHARS} characters`);
  });

  it("personal details in the text", () => {
    const email = setOf((r) => (r[0].text += " write to me@example.com"));
    expect(errorsOf(email)).toContain("an email address");
    const phone = setOf((r) => (r[0].text += " call 9876543210"));
    expect(errorsOf(phone)).toContain("phone-number-like");
    const link = setOf((r) => (r[0].text += " see https://example.com"));
    expect(errorsOf(link)).toContain("a web link");
  });

  it("an adversarial request that is not flagged", () => {
    const s = setOf((r) => delete (r.find((x) => x.kind === "adversarial") as { adversarial?: boolean }).adversarial);
    expect(errorsOf(s)).toContain('"adversarial": true');
  });

  it("only English requests", () => {
    const s = setOf((r) => r.forEach((x) => (x.language = "en")));
    expect(errorsOf(s)).toContain("not in English");
  });

  it("a file that is not an evaluation set", () => {
    expect(validateEvalSet({}).errors.length).toBeGreaterThan(0);
    expect(validateEvalSet(null).errors.length).toBeGreaterThan(0);
  });

  it("warns, but does not fail, when labels are not reviewed yet", () => {
    const r = validateEvalSet(raw());
    expect(r.errors).toEqual([]);
    expect(r.warnings.join(" ")).toContain("not reviewed");
  });
});
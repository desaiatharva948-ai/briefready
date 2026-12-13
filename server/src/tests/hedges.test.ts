import { describe, it, expect } from "vitest";
import { detectHedges, findHedgeFor, MAX_LEAD_GAP_WORDS } from "../pipeline/hedges";

/** Finds `quote` in `text` and asks whether it is hedged. Returns the hedge text or null. */
function hedgeOf(text: string, quote: string): string | null {
  const start = text.indexOf(quote);
  if (start === -1) throw new Error(`quote not in text: ${quote}`);
  const h = findHedgeFor(text, start, start + quote.length);
  return h ? text.slice(h.start, h.end) : null;
}

describe("detectHedges", () => {
  it("finds hedges with exact positions and original casing", () => {
    const text = "Maybe launch in March, not sure.";
    const found = detectHedges(text);
    expect(found.map((h) => h.term)).toEqual(["Maybe", "not sure"]);
    for (const h of found) expect(text.slice(h.start, h.end)).toBe(h.term);
  });

  it("is case-insensitive", () => {
    expect(detectHedges("PERHAPS we could")[0].term).toBe("PERHAPS");
  });

  it("does not match inside longer words", () => {
    expect(detectHedges("A mighty fine maybeline site")).toEqual([]);
  });

  it("matches curly and straight apostrophes", () => {
    expect(detectHedges("I don\u2019t know yet")).toHaveLength(1);
    expect(detectHedges("I don't know yet")).toHaveLength(1);
  });

  it("prefers the longest phrase", () => {
    const found = detectHedges("Honestly I'm not sure");
    expect(found).toHaveLength(1);
    expect(found[0].term.toLowerCase()).toBe("i'm not sure");
  });

  it("allows extra spaces and line breaks inside a phrase", () => {
    expect(detectHedges("if   possible")).toHaveLength(1);
    expect(detectHedges("not\nsure")).toHaveLength(1);
  });

  it("finds nothing in firm wording", () => {
    expect(detectHedges("Deliver 5 pages by 15 January. Must have login.")).toEqual([]);
    expect(detectHedges("")).toEqual([]);
  });
});

describe("findHedgeFor: hedged", () => {
  it("a hedge inside the quote", () => {
    expect(hedgeOf("We want maybe five pages.", "maybe five pages")).toBe("maybe");
  });

  it("a leading hedge in the same clause", () => {
    expect(hedgeOf("Maybe launch before 1 March, not sure.", "before 1 March")).toBe("Maybe");
  });

  it("a trailing hedge right after the quote, after a comma", () => {
    expect(hedgeOf("We launch in March, not sure.", "in March")).toBe("not sure");
  });

  it("a trailing 'if possible'", () => {
    expect(hedgeOf("Add dark mode if possible.", "dark mode")).toBe("if possible");
  });

  it("'something like' before the detail", () => {
    expect(hedgeOf("Something like a blog.", "a blog")).toBe("Something like");
  });

  it("'I guess' on either side", () => {
    expect(hedgeOf("Launch in March I guess.", "March")).toBe("I guess");
    expect(hedgeOf("I guess March works.", "March")).toBe("I guess");
  });

  it("'ideally' and 'might'", () => {
    expect(hedgeOf("Ideally launch by 5 May.", "by 5 May")).toBe("Ideally");
    expect(hedgeOf("We might need payments.", "payments")).toBe("might");
  });

  it("'not sure about that' still refers back to the quote", () => {
    expect(hedgeOf("Launch 1 March, not sure about that.", "1 March")).toBe("not sure");
  });

  it("'to be decided' and 'tbd'", () => {
    expect(hedgeOf("The deadline is tbd.", "deadline")).toBe("tbd");
    expect(hedgeOf("Deadline 5 May tbd.", "5 May")).toBe("tbd");
  });
});

describe("findHedgeFor: not hedged", () => {
  it("approximations are not hedges", () => {
    expect(hedgeOf("Budget is around 40000 rupees.", "around 40000 rupees")).toBeNull();
    expect(hedgeOf("We need about 5 pages.", "about 5 pages")).toBeNull();
    expect(hedgeOf("Roughly 10 screens.", "Roughly 10 screens")).toBeNull();
    expect(hedgeOf("Done in 2 weeks or so.", "2 weeks")).toBeNull();
  });

  it("a hedge in another sentence does not count", () => {
    expect(hedgeOf("Maybe. Launch by 5 May.", "5 May")).toBeNull();
    expect(hedgeOf("Launch before 1 March. Not sure about hosting.", "1 March")).toBeNull();
  });

  it("a comma stops a leading hedge", () => {
    expect(hedgeOf("Maybe add a blog, must have login.", "login")).toBeNull();
  });

  it("a contrast word stops a leading hedge", () => {
    expect(hedgeOf("Maybe a blog but must have login", "login")).toBeNull();
  });

  it("a leading hedge too far away does not count", () => {
    const filler = Array(MAX_LEAD_GAP_WORDS + 2).fill("word").join(" ");
    expect(hedgeOf(`Maybe ${filler} launch by 5 May`, "5 May")).toBeNull();
  });

  it("a trailing hedge too far away does not count", () => {
    expect(
      hedgeOf("Must have member login and class booking and payments, not sure.", "member login")
    ).toBeNull();
  });

  it("'not sure about <other topic>' does not hedge earlier items", () => {
    expect(hedgeOf("Must have login, not sure about hosting.", "login")).toBeNull();
    expect(hedgeOf("Launch 5 May, I don't know whether we need a blog.", "5 May")).toBeNull();
  });

  it("firm wording has no hedge", () => {
    expect(hedgeOf("Deliver 5 pages by 15 January.", "by 15 January")).toBeNull();
  });

  it("a hedge before the quote on a different side of a full stop", () => {
    expect(hedgeOf("I think so. Must have member login.", "member login")).toBeNull();
  });
});
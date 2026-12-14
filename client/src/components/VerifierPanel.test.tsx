import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import VerifierPanel from "./VerifierPanel";
import { MOCK_GYM } from "../mock/mockResponse";
import type { AnalyzeResponse } from "../types";

const noop = () => undefined;
const render = (r: AnalyzeResponse) => renderToStaticMarkup(<VerifierPanel result={r} onShowInText={noop} />);

describe("VerifierPanel", () => {
  it("lists every removed AI claim with its reason", () => {
    const html = render(MOCK_GYM);
    expect(html).toContain("Removed by the verifier (2)");
    expect(html).toContain("within 2 weeks");
    expect(html).toContain("That phrase does not appear in the client’s text.");
    expect(html).toContain("The AI gave no quote.");
    expect(html).toContain("The AI gave no quote to back it up.");
    expect(html).toContain("AI said: Confirmed");
    expect(html).toContain("Deadline");
    expect(html).toContain("Platform");
  });

  it("labels removed claims as AI output, not client words", () => {
    expect(render(MOCK_GYM)).toContain("This is AI output, not the client’s words.");
  });

  it("shows the counts", () => {
    const html = render(MOCK_GYM);
    expect(html).toContain("8 AI quotes checked");
    expect(html).toContain("6 found in the text");
    expect(html).toContain("2 removed");
    expect(html).toContain("1 downgraded to Unclear");
  });

  it("lists downgraded items with the reason and a Show in text button", () => {
    const html = render(MOCK_GYM);
    expect(html).toContain("Downgraded to Unclear (1)");
    expect(html).toContain("Maybe launch before 1 March, not sure");
    expect(html).toContain("The client sounded unsure, so this is not firm yet.");
    expect(html).toContain("Show in text");
  });

  it("says so when nothing was removed or downgraded", () => {
    const clean: AnalyzeResponse = {
      ...MOCK_GYM,
      rejected: [],
      items: MOCK_GYM.items.map((i) => ({ ...i, downgraded: false, downgradeReason: null })),
      verification: { checked: 6, passed: 6, downgraded: 0, removed: 0 },
    };
    const html = render(clean);
    expect(html).toContain("Removed by the verifier (0)");
    expect(html).toContain("Nothing was removed.");
    expect(html).toContain("No Confirmed item needed to be downgraded.");
  });

  it("shows nothing in rules-only mode, where no AI claims were made", () => {
    expect(render({ ...MOCK_GYM, mode: "rules_only", rejected: [] })).toBe("");
  });

  it("renders AI text as plain text, never as HTML", () => {
    const evil: AnalyzeResponse = {
      ...MOCK_GYM,
      rejected: [
        {
          id: "rej-1",
          category: "goal",
          claimedStatus: "confirmed",
          claimedQuote: "<script>alert(1)</script>",
          claimedValue: "<img src=x onerror=alert(1)>",
          reason: "quote_not_found",
        },
      ],
    };
    const html = render(evil);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
  });

  it("never shows raw escape sequences", () => {
    expect(render(MOCK_GYM)).not.toContain("\\u");
  });
});
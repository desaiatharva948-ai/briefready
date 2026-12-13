
import { describe, it, expect } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import { createApp } from "../app";
import type { AppOptions } from "../app";
import type { LlmProvider } from "../llm/provider";
import type { AnalyzeResponse, ApiError } from "../types";
import { MAX_INPUT_CHARS } from "../types";

function fake(response: string | Error): LlmProvider {
  return {
    name: "fake",
    async generateJson() {
      if (response instanceof Error) throw response;
      return response;
    },
  };
}

const demoJson = JSON.stringify({
  items: [
    {
      category: "deliverable_type",
      status: "confirmed",
      value: "Website",
      quote: "website",
      note: null,
    },
    {
      category: "brand_assets",
      status: "unclear",
      value: null,
      quote: "modern",
      note: "What style?",
    },
    {
      category: "deadline",
      status: "unclear",
      value: null,
      quote: "quickly",
      note: "What date?",
    },
  ],
});

async function withServer(
  opts: Partial<AppOptions>,
  fn: (base: string) => Promise<void>
): Promise<void> {
  const app = createApp({
    getProvider: () => fake(demoJson),
    rateLimitPerMinute: 100,
    retryDelayMs: 0,
    ...opts,
  });

  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  const { port } = server.address() as AddressInfo;

  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}

function post(base: string, body: unknown, raw = false) {
  return fetch(`${base}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: raw ? (body as string) : JSON.stringify(body),
  });
}

describe("GET /api/health", () => {
  it("returns ok", async () => {
    await withServer({}, async (base) => {
      const res = await fetch(`${base}/api/health`);

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    });
  });
});

describe("POST /api/analyze: success", () => {
  it("returns the full analysis for the demo request", async () => {
    await withServer({}, async (base) => {
      const text = "Build a modern website quickly.";
      const res = await post(base, { requestText: text });

      expect(res.status).toBe(200);

      const data = (await res.json()) as AnalyzeResponse;

      expect(data.mode).toBe("full");
      expect(data.originalText).toBe(text);
      expect(data.items).toHaveLength(15);

      expect(
        data.items.filter((i) => i.status === "confirmed")
      ).toHaveLength(1);

      expect(
        data.items.filter((i) => i.status === "unclear")
      ).toHaveLength(2);

      expect(
        data.items.filter((i) => i.status === "missing")
      ).toHaveLength(12);

      expect(data.verification).toEqual({
        checked: 3,
        passed: 3,
        downgraded: 0,
        removed: 0,
      });

      expect(
        data.brief.find((b) => b.category === "deliverable_type")?.value
      ).toBe("Website");

      expect(
        data.brief.find((b) => b.category === "deadline")?.value
      ).toBeNull();

      expect(data.checklist).toHaveLength(1);
      expect(data.questions[0].category).toBe("deadline");

      expect(data.vagueFlags.map((f) => f.term)).toEqual([
        "modern",
        "quickly",
      ]);

      expect(data.warnings).toEqual([]);
      expect(data.rejected).toEqual([]);

      // Every quote is an exact slice of the original text.
      for (const item of data.items.filter((i) => i.quote !== null)) {
        expect(text.slice(item.quoteStart!, item.quoteEnd!)).toBe(item.quote);
      }
    });
  });

  it("removes an invented quote and tells the user", async () => {
    const lying = JSON.stringify({
      items: [
        {
          category: "deliverable_type",
          status: "confirmed",
          value: "Website",
          quote: "website",
          note: null,
        },
        {
          category: "deadline",
          status: "confirmed",
          value: "2 weeks",
          quote: "within 2 weeks",
          note: null,
        },
      ],
    });

    await withServer({ getProvider: () => fake(lying) }, async (base) => {
      const res = await post(base, {
        requestText: "Build a modern website quickly.",
      });

      const data = (await res.json()) as AnalyzeResponse;

      expect(data.mode).toBe("full");
      expect(data.verification.removed).toBe(1);
      expect(data.rejected).toHaveLength(1);

      expect(data.rejected[0]).toMatchObject({
        category: "deadline",
        claimedQuote: "within 2 weeks",
        reason: "quote_not_found",
      });

      expect(
        data.brief.find((b) => b.category === "deadline")?.value
      ).toBeNull();

      expect(data.warnings.join(" ")).toContain("removed");
    });
  });

  // NEW TEST: Step 6 (Ruhul)
  it("downgrades a hedged Confirmed item to Unclear", async () => {
    const hedged = JSON.stringify({
      items: [
        {
          category: "deadline",
          status: "confirmed",
          value: "before 1 March",
          quote: "before 1 March",
          note: null,
        },
      ],
    });

    await withServer({ getProvider: () => fake(hedged) }, async (base) => {
      const res = await post(base, {
        requestText: "Maybe launch before 1 March, not sure.",
      });

      const data = (await res.json()) as AnalyzeResponse;

      const deadline = data.items.find(
        (i) => i.category === "deadline" && i.quote !== null
      )!;

      expect(deadline.status).toBe("unclear");
      expect(deadline.downgraded).toBe(true);
      expect(deadline.downgradeReason).toBe("hedged");

      expect(
        data.brief.find((b) => b.category === "deadline")?.value
      ).toBeNull();

      expect(data.verification.downgraded).toBe(1);
    });
  });
});

describe("POST /api/analyze: fallback", () => {
  it("returns a rules-only result when the AI keeps failing", async () => {
    await withServer(
      { getProvider: () => fake(new Error("503 unavailable")) },
      async (base) => {
        const res = await post(base, {
          requestText: "Build a modern website quickly.",
        });

        expect(res.status).toBe(200);

        const data = (await res.json()) as AnalyzeResponse;

        expect(data.mode).toBe("rules_only");
        expect(data.items).toHaveLength(15);

        expect(
          data.items.filter((i) => i.status === "unclear")
        ).toHaveLength(2);

        expect(
          data.items.filter((i) => i.status === "confirmed")
        ).toHaveLength(0);

        expect(data.warnings).toHaveLength(1);
        expect(data.rejected).toEqual([]);
        expect(data.questions.length).toBeGreaterThan(0);
      }
    );
  });

  it("returns a rules-only result when the AI answers with garbage", async () => {
    await withServer(
      { getProvider: () => fake("I am not JSON") },
      async (base) => {
        const res = await post(base, {
          requestText: "Need it ASAP",
        });

        const data = (await res.json()) as AnalyzeResponse;

        expect(data.mode).toBe("rules_only");
        expect(data.vagueFlags.map((f) => f.term)).toEqual(["ASAP"]);
      }
    );
  });

  it("returns a rules-only result when no API key is configured", async () => {
    await withServer({ getProvider: () => null }, async (base) => {
      const res = await post(base, {
        requestText: "Build a modern website quickly.",
      });

      const data = (await res.json()) as AnalyzeResponse;

      expect(data.mode).toBe("rules_only");
    });
  });
});

describe("POST /api/analyze: input validation", () => {
  it("rejects empty text", async () => {
    await withServer({}, async (base) => {
      const res = await post(base, { requestText: "   " });

      expect(res.status).toBe(400);
      expect(((await res.json()) as ApiError).code).toBe("INPUT_EMPTY");
    });
  });

  it("rejects a missing or non-string field", async () => {
    await withServer({}, async (base) => {
      expect((await post(base, {})).status).toBe(400);

      const res = await post(base, { requestText: 123 });

      expect(res.status).toBe(400);
      expect(((await res.json()) as ApiError).code).toBe("INPUT_EMPTY");
    });
  });

  it("rejects text over the limit", async () => {
    await withServer({}, async (base) => {
      const res = await post(base, {
        requestText: "a".repeat(MAX_INPUT_CHARS + 1),
      });

      expect(res.status).toBe(400);
      expect(((await res.json()) as ApiError).code).toBe("INPUT_TOO_LONG");
    });
  });

  it("accepts text exactly at the limit", async () => {
    await withServer({}, async (base) => {
      const res = await post(base, {
        requestText: "a".repeat(MAX_INPUT_CHARS),
      });

      expect(res.status).toBe(200);
    });
  });

  it("rejects invalid JSON", async () => {
    await withServer({}, async (base) => {
      const res = await post(base, "{not json", true);

      expect(res.status).toBe(400);
    });
  });

  it("returns 404 JSON for unknown API routes", async () => {
    await withServer({}, async (base) => {
      const res = await fetch(`${base}/api/nope`);

      expect(res.status).toBe(404);
    });
  });
});

describe("rate limiting", () => {
  it("returns 429 after the limit is exceeded", async () => {
    await withServer({ rateLimitPerMinute: 2 }, async (base) => {
      const body = { requestText: "Build a website" };

      expect((await post(base, body)).status).toBe(200);
      expect((await post(base, body)).status).toBe(200);

      const res = await post(base, body);

      expect(res.status).toBe(429);
      expect(((await res.json()) as ApiError).code).toBe("RATE_LIMITED");
    });
  });
});
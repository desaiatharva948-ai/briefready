import { Router } from "express";
import type { LlmProvider } from "../llm/provider";
import { analyzeRequest } from "../pipeline/analyze";
import { createRateLimiter } from "../middleware/rateLimit";
import { validateInput } from "../middleware/inputLimit";
import type { ApiError } from "../types";

export function createAnalyzeRouter(
  getProvider: () => LlmProvider | null,
  limitPerMinute: number,
  retryDelayMs = 800
) {
  const router = Router();

  router.post("/analyze", createRateLimiter(limitPerMinute), validateInput, async (_req, res) => {
    const started = Date.now();
    try {
      const result = await analyzeRequest(res.locals.requestText as string, getProvider(), retryDelayMs);
      // Log metadata only. Never log the pasted content.
      console.log(`[analyze] mode=${result.mode} ms=${Date.now() - started}`);
      res.json(result);
    } catch (err) {
      console.error("[analyze] unexpected error:", err instanceof Error ? err.message : err);
      const body: ApiError = { error: "Something went wrong. Please try again.", code: "INTERNAL" };
      res.status(500).json(body);
    }
  });

  return router;
}
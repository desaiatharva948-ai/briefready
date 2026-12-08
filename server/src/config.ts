import "dotenv/config";

export const config = {
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  /** Max time to wait for one model call. Two attempts in the worst case. */
  llmTimeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 15000,
  /** Requests allowed per IP per minute on /api/analyze. */
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE) || 10,
  port: Number(process.env.PORT) || 3000,
};
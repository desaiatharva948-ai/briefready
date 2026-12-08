
import "dotenv/config";

export const config = {
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
    geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",

  /** Max time to wait for one model call. */
  llmTimeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 25000,

  port: Number(process.env.PORT) || 3000,
};

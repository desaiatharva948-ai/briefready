import type { AnalyzeResponse, ApiError } from "../types";

/** The backend can take two AI attempts (about 15 s each). Render's free tier can also be waking up. */
const TIMEOUT_MS = 50_000;

export class ApiRequestError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

export async function analyze(requestText: string): Promise<AnalyzeResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestText }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiRequestError("The server took too long to answer. Please try again.", "TIMEOUT");
    }
    throw new ApiRequestError("Could not reach the server. Check your connection and try again.", "NETWORK");
  } finally {
    clearTimeout(timer);
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new ApiRequestError("The server sent an unexpected response. Please try again.", "BAD_RESPONSE");
  }

  if (!res.ok) {
    const apiErr = data as Partial<ApiError>;
    throw new ApiRequestError(apiErr.error ?? "Something went wrong. Please try again.", apiErr.code ?? "INTERNAL");
  }

  return data as AnalyzeResponse;
}
import { rateLimit } from "express-rate-limit";
import type { ApiError } from "../types";

/** Per-IP limit. A new limiter per call keeps tests isolated. */
export function createRateLimiter(limitPerMinute: number) {
  return rateLimit({
    windowMs: 60_000,
    limit: limitPerMinute,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      const err: ApiError = {
        error: "Too many requests. Please wait a minute and try again.",
        code: "RATE_LIMITED",
      };
      res.status(429).json(err);
    },
  });
}
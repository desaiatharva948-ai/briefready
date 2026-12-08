import path from "path";
import express from "express";
import type { ErrorRequestHandler } from "express";
import type { LlmProvider } from "./llm/provider";
import { createAnalyzeRouter } from "./routes/analyze";
import type { ApiError } from "./types";

export interface AppOptions {
  getProvider: () => LlmProvider | null;
  rateLimitPerMinute: number;
  retryDelayMs?: number;
}

export function createApp(opts: AppOptions) {
  const app = express();

  // Render sits behind a proxy: needed for correct per-IP rate limiting.
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "20kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api", createAnalyzeRouter(opts.getProvider, opts.rateLimitPerMinute, opts.retryDelayMs));

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found", code: "INTERNAL" } satisfies ApiError);
  });

  // Serve the built React app (one service, one link, no CORS).
  const clientDist = path.resolve(__dirname, "../../client/dist");
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    res.sendFile(path.join(clientDist, "index.html"), (err) => {
      if (err) next(err);
    });
  });

  // Body parsing errors and anything unexpected.
  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const type = (err as { type?: string }).type;
    if (type === "entity.too.large") {
      res.status(413).json({ error: "Request is too large.", code: "INPUT_TOO_LONG" } satisfies ApiError);
      return;
    }
    if (type === "entity.parse.failed") {
      res.status(400).json({ error: "Request body must be valid JSON.", code: "INPUT_EMPTY" } satisfies ApiError);
      return;
    }
    console.error("[app] unexpected error:", err instanceof Error ? err.message : err);
    res.status(500).json({ error: "Something went wrong. Please try again.", code: "INTERNAL" } satisfies ApiError);
  };
  app.use(onError);

  return app;
}
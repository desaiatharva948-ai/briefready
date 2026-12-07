
import "dotenv/config";
import path from "path";
import express from "express";
import type { AnalyzeRequest, AnalyzeResponse } from "./types";

const app = express();

app.use(express.json({ limit: "20kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/analyze", (req, res) => {
  const { requestText } = req.body as AnalyzeRequest;

  const body: AnalyzeResponse = {
    mode: "rules_only",
    originalText: requestText ?? "",
    items: [],
    vagueFlags: [],
    brief: [],
    checklist: [],
    questions: [],
    verification: {
      checked: 0,
      passed: 0,
      downgraded: 0,
      removed: 0
    },
    warnings: ["Stub endpoint: pipeline not built yet."]
  };

  res.json(body);
});

const clientDist = path.resolve(__dirname, "../../client/dist");

app.use(express.static(clientDist));

app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`BriefReady server on :${port}`);
});

# PROJECT_CONTEXT: BriefReady (Round 3 build)

Paste this at the top of every new Claude chat, with server/src/types.ts. Update STATUS after each finished piece.

## What this is
BriefReady turns an unclear client request into a verified review: Confirmed / Unclear / Missing items with
exact quotes, an editable confirmed-only brief, a checklist and prioritised client questions.
An LLM (Gemini, model in GEMINI_MODEL) extracts items; OUR CODE verifies every quote. Never invent details.
Round 2 is done and tagged `round2`. Live app: https://briefready-y3gn.onrender.com

## Round 3 goal: score 95+. Judging: completeness 25, three improvements 20, reliability 20, usability 20, docs 15.
Deliver EXACTLY these three improvements, and finish or declare every loose end.

1. Verified Evidence Upgrade
   - Click an item -> scroll to and flash its quote. Click highlighted text -> show its item.
   - "Removed by the verifier" panel: rejected AI claims with reason (quote_not_found, no_quote).
   - Hedge detection: a Confirmed item whose quote is hedged ("maybe", "not sure", "if possible",
     "something like") becomes Unclear with downgradeReason "hedged". Approximations like "around 40000" stay Confirmed.
2. Smarter Prioritised Questions
   - Questions grouped by theme (scope, timeline, money, content, design, handover) and ranked by impact.
   - Question text is polite and client-facing, and quotes the client's words.
   - Message composer: chat or email, friendly or formal, all or top 3. Pure function composeMessage(ComposeInput)
     in client/src/lib/message.ts. It may use ONLY non-null brief values and open question texts. No network.
3. Measured Reliability
   - 25+ anonymised requests with expected answers in eval/. Script runs the real pipeline, paced and cached.
   - Metrics: AI quote validity (raw), displayed quote validity, category precision and recall, vague-word recall,
     user-edit rate (from tester sessions). Baseline run BEFORE fixes, run AFTER, log of fixes.
   - Output: docs/EVALUATION.md and client/public/evaluation.json (type EvaluationSummary). Never fill a number by estimate.

## Hardening and quality (not optional)
Bad input, empty states, refresh, double-click: nothing breaks or hangs. Accessibility audit, security checks,
4 to 5 real user testers, end-to-end tests, README that works on a fresh clone.

## Stack (unchanged)
Client: React + Vite + TypeScript + Tailwind v4. Server: Node + Express (CommonJS, TypeScript), Zod, express-rate-limit,
@google/genai (loaded with dynamic import). Tests: Vitest on server AND client. One Render service serves both.

## Git rules
- Round 2 is tagged `round2`. Work on branch `round3`. Render deploys from `main`.
- Ayush merges round3 into main at checkpoints (end of Day 1, then Day 2 before the freeze).
- Small commits under your own name. Always `git pull --rebase` before `git push`.
- Only Ruhul or Ayush edits server/src/types.ts. After any change: copy server\src\types.ts client\src\types.ts, tell the team.
- Everyone builds in their own folders. Ask before editing someone else's files.

## Commands
Server: cd server; npm run dev | npm test | npm run build | npm run try
Client: cd client; npm run dev | npm test | npm run build
Live check: powershell -ExecutionPolicy Bypass -File .\scripts\smoke.ps1 -Base <url>

## Owners
- Ayush: R0 branch and merges, I2b message composer, H1 backend hardening, Q2 security, H3 e2e tests, D1 README, D4 deploy
- Ruhul: I1a rejected claims, I1b hedge detection, I2a themes and polite questions, I3b/I3c evaluation
- Sanket: I1c click-to-jump, I1d removed panel, I2c grouped questions and message panel, H2 robustness, Q1 accessibility
- Atharva: I3a test set, Q3 user testing, D2 docs, D3 Round 3 PDF and demo script, contribution details

## Mock data
client/src/mock/mockResponse.ts exports MOCK_GYM (a full AnalyzeResponse). Build UI against it, then switch to the API.

## STATUS
- [x] R0 contract, branch, mock
- [x] I1a rejected claims (server)
- [ ] I1b hedge detection (server)
- [ ] I1c click-to-jump (client)
- [ ] I1d removed-claims panel (client)
- [ ] I2a themes + polite questions (server)
- [ ] I2b message composer + tests (client lib)
- [ ] I2c grouped questions + message panel (client)
- [ ] I3a test set (25+)
- [ ] I3b evaluation script
- [ ] I3c baseline, fixes, after-run, EVALUATION.md, evaluation.json, in-app summary
- [ ] H1 backend hardening
- [ ] H2 frontend robustness
- [ ] H3 end-to-end tests
- [ ] Q1 accessibility audit and fixes
- [ ] Q2 security checks
- [ ] Q3 user testing (4 to 5 testers) and fixes
- [ ] D1 README tested on a fresh clone
- [ ] D2 docs (architecture, evaluation, responsible design, limitations and roadmap)
- [ ] D3 Round 3 PDF, screenshots, demo script, contribution details
- [ ] D4 final deploy, smoke test, freeze
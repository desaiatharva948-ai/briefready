# PROJECT_CONTEXT: BriefReady (Round 2 build)

Paste this at the top of every new Claude chat. Update the STATUS section after each finished piece.

## What we are building
BriefReady turns an unclear client request (e.g. "Build a modern website quickly.") into a verified review.
User pastes text. An LLM extracts items. OUR CODE verifies every quote against the original text.
Output: side-by-side review (Confirmed / Unclear / Missing), editable brief (confirmed details only, rest
"To be confirmed"), checklist, prioritised client questions, copy as Markdown / plain text.
Core rule: NEVER invent missing requirements. Only verified quotes count as evidence.

## Constraints
- 2-day hackathon build. Must-have only. No auth, no database, no integrations.
- A judge must be able to open one link and use it with no walkthrough.
- Only external service: Gemini API (free tier). Key stays server-side in .env, never committed.
- Windows laptops. Node 20/22. TypeScript everywhere.
- Output code only, complete files, no long explanations.

## Stack
- Client: React + Vite + TypeScript + Tailwind CSS v4
- Server: Node + Express (TypeScript, CommonJS), Zod, express-rate-limit, @google/genai, dotenv
- Tests: Vitest (server)
- Deploy: one Render web service. Express serves client/dist and /api/*.
- Dev: client on :5173 proxies /api to server on :3000.

## Pipeline (server/src/pipeline/analyze.ts)
1. Input length check + rate limit (middleware)
2. Rules layer: vague terms (modern, simple, ASAP, quickly, clean, user-friendly...), dates, numbers
3. LLM extraction: strict prompt, JSON only, quote exactly, never infer (Gemini, JSON schema output)
4. Zod validation of LLM output, then quote verification (normalised substring match;
   fail = remove or downgrade to unclear; verifier returns offsets in the ORIGINAL text)
5. Coverage merge: 15-category taxonomy, any skipped category is added as Missing
6. Brief + checklist + questions generated from CONFIRMED items only
7. If LLM fails or times out (retry once): rules-only fallback (vague flags + Missing checklist)

## 15 taxonomy categories (ids in types.ts)
goal, audience, deliverable_type, pages_or_screens, features, content_owner, brand_assets,
platform, deadline, budget, revisions, hosting_domain, maintenance, approver, definition_of_done
Question priority 1 = deadline, pages_or_screens/features (scope), definition_of_done.

## Folder structure
briefready/
  README.md, PROJECT_CONTEXT.md, docs/, eval/requests.json
  server/src/: index.ts, config.ts, types.ts (CONTRACT), routes/analyze.ts, middleware/,
    pipeline/{analyze,rules,taxonomy,prompt,schema,verifier,merge,brief,questions}.ts,
    llm/{provider,gemini}.ts, tests/
  client/src/: App.tsx, types.ts (COPY of server types.ts), lib/{api,highlight,export}.ts,
    hooks/useDraft.ts, components/{PasteScreen,ReviewScreen,OriginalText,StatusList,
    BriefEditor,Checklist,QuestionList,States}.tsx

## The contract
The full contract is server/src/types.ts. Paste it into the chat when the task touches the API shape.
Do not change it without telling the whole team.

## Team ownership
- Atharva Desai: research, test set, QA, user testing (3+ people), docs
- Ayush Pawar: backend skeleton, route, validation, rate limit, deployment
- Sanket Galave: all frontend
- Ruhul Ameen Khatik: prompt, schema, verifier, taxonomy, fallback, evaluation

## Three named improvements (for README, Round 3 delivery)
1. Verified Evidence Upgrade (click-to-highlight quotes + failed-verification count)
2. Smarter Prioritised Questions (grouped, polite, "copy as message to client")
3. Measured Reliability (20+ request eval, metrics, documented fixes)
Round 2 already includes basic quote highlighting and the verification stats in the response.

## STATUS (update this)
- [x] SP0 repo + stub deployed on Render
- [x] SP1 types.ts agreed
- [x] SP2 taxonomy + rules
- [x] SP3 Gemini wrapper + prompt
- [x] SP4 Zod schema + verifier + tests
- [x] SP5 merge, brief, checklist, questions
- [x] SP6 route, limits, retry, fallback
- [x] SP7 paste + review screen
- [ ] SP8 editing + copy
- [ ] SP9 states, responsive, drafts
- [ ] SP10 deployed + smoke test
- [ ] SP11 user tests + docs
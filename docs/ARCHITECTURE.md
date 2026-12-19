# Architecture

BriefReady is one web app. A React front end and a Node/Express API are built together and served by a single Render web service, so there is one link, one deployment and no cross-site (CORS) setup.

This document describes the final Round 3 product. Decisions and plan changes across the rounds are in `TECH_DECISIONS.md`.

## 1. The idea in one paragraph

The user pastes a client request. An AI model (Google Gemini) reads it and returns structured items, each with a category, a status and a quote. **Our code then checks every quote against the pasted text** and removes any it cannot find. Categories nobody mentioned are added as Missing from a fixed list of 15 expected decisions. The brief, checklist, questions and the message to the client are all built from the verified, confirmed details only. If the AI is unavailable, a rule-based layer still returns a useful result.

## 2. System overview

```
BROWSER  (React + Vite + TypeScript + Tailwind)
  Paste screen -> Review tab -> Brief and checklist tab -> Questions tab
  Review:    original text beside Confirmed / Unclear / Missing items, clickable quotes,
             "What the verifier checked" panel
  Questions: grouped by theme, ranked by impact, "Message to the client" panel
  Footer:    "How reliable is BriefReady?" (reads /evaluation.json)
  Drafts and edits: browser storage only
        |
        |  POST /api/analyze  { requestText }
        v
EXPRESS API  (Node + TypeScript)
  1  Rate limit (per IP) and input checks (type, empty, length)
  2  Rules layer ........ vague words; always runs; no network
  3  LLM extraction ..... Gemini, JSON only, timeout, one retry        ---> Google Gemini API
  4  Zod validation ..... malformed items dropped and counted
  5  Quote verification . exact match in the original text; hedge and vague-word downgrades;
                          removed claims are kept with a reason
  6  Coverage merge ..... 15 categories; anything unmentioned becomes Missing
  7  Brief, checklist, questions (Confirmed items only; polite wording; themes)
        |
        v
  JSON response (AnalyzeResponse, defined in types.ts)

  If step 3 fails twice (error, timeout, bad JSON, no key):
  the rules-only result is returned (steps 2, 6 and 7 still run), mode = "rules_only"
```

Express also serves the built React app (`client/dist`) and one static file, `/evaluation.json`.

## 3. The contract

`server/src/types.ts` is the single definition of every request and response. The client keeps an identical copy (`client/src/types.ts`). The main response, `AnalyzeResponse`, holds:

| Field | Meaning |
|---|---|
| `mode` | `full` or `rules_only` |
| `items` | Review items: category, status, label, value, exact `quote` with `quoteStart` and `quoteEnd`, note, source, `downgraded` and `downgradeReason` (`vague_word` or `hedged`) |
| `rejected` | AI claims the verifier removed, each with the reason (`quote_not_found` or `no_quote`) |
| `vagueFlags` | Vague words found by the rules layer |
| `brief`, `checklist` | Built from Confirmed items only |
| `questions` | Polite question text, priority, category, `theme`, and the client's `quotes` it refers to |
| `verification` | Counts: checked, passed, downgraded, removed |
| `warnings` | Messages shown to the user |

The same file defines the 15 categories, their labels, the six question themes, the message options and the shape of `evaluation.json`.

## 4. Server modules

`server/src/pipeline/`

| Module | Job |
|---|---|
| `taxonomy` | The 15 expected decisions with label, description, a polite standard question, a polite follow-up and a priority |
| `rules` | Vague-word list; always runs, needs no network |
| `prompt` | Strict instructions: quote exactly, never infer, treat hedged wording as Unclear, keep approximations Confirmed. The client text is wrapped as data |
| `extract` | Calls the AI, parses the output, retries once, never throws |
| `schema` | Zod validation of the AI output; each item is checked on its own |
| `verifier` | Normalised quote matching with offset mapping; downgrade rules; value grounding; records removed claims |
| `hedges` | Detects hedged wording ("maybe", "not sure", "if possible", "I think", "something like") with simple scoping rules |
| `merge` | Combines AI and rules items, removes duplicates, adds Missing items |
| `brief` | Brief and checklist from Confirmed items |
| `questions` | One question per category without a Confirmed detail; ranked by impact; grouped by theme |
| `analyze` | Runs the steps above and switches to the rules-only result when the AI is unavailable |

Other server folders: `routes/` and `middleware/` (the endpoint, input limit, rate limit), `llm/` (a small provider interface and the Gemini implementation), `eval/` and `scripts/` (the evaluation harness), `tests/`.

## 5. Front-end structure

`client/src/`

| Area | Contents |
|---|---|
| Screens | `PasteScreen`, `ReviewScreen` (three tabs) |
| Review | `OriginalText` (clickable highlights), `StatusList` (cards with "Show in text"), `VerifierPanel` (removed claims and downgrades) |
| Brief | `BriefEditor`, `Checklist` |
| Questions | `QuestionList` (grouped by theme), `MessagePanel` (chat or email, friendly or formal, all or top 3, preview, copy) |
| Reliability | `EvaluationPanel` (before and after results), `ErrorBoundary`, `States` |
| Logic (`lib/`) | `api`, `highlight` (turns quote offsets into text segments), `jump` (scroll and pulse), `export` (Markdown and plain-text copy), `storage` (browser drafts), `group` (questions by theme), `message` (the message composer), `emailParts`, `evaluation` |
| Hooks | Draft saving, elapsed-time display |

## 6. Main design decisions

1. **Never trust the model; verify in code.** Every quote must be found in the text. A found quote is replaced by the exact slice of the original text, with offsets, so only real client wording is ever highlighted.
2. **Show the guardrail working.** Removed claims and downgrades are returned to the browser and listed in the "What the verifier checked" panel. Removed AI text is shown as plain text and labelled as AI output.
3. **Hedges are caught twice.** The prompt tells the model to mark hedged wording Unclear, and a deterministic detector in the verifier downgrades any Confirmed item that sits inside hedged wording. Approximations such as "around 40000" stay Confirmed.
4. **The model never decides what is Missing.** Coverage comes from the fixed list of 15 categories, so every request gets the same checks.
5. **Confirmed-only output.** The brief, checklist, questions and the message are generated from Confirmed items. Unclear and Missing items cannot enter the brief.
6. **Questions are templates plus the client's own words.** Polite wording is fixed and reviewable. Vague phrases are quoted back. The model does not write questions, so they cannot invent anything.
7. **The message composer is a pure function.** It builds the message only from fixed sentences, non-empty brief values and open question texts. A test checks every line of every possible message against those three sources.
8. **Deterministic fallback.** The rules layer needs no network. If the AI fails, the same endpoint returns a useful rules-only result with a clear warning.
9. **Provider-agnostic wrapper.** The pipeline only knows a small interface (send a prompt, get JSON back). Changing provider means adding one file.
10. **One deployable service.** Express serves the API and the built app. There is no database.
11. **Privacy by default.** Nothing is stored on the server. Server logs contain the result mode and timing. Drafts live in the browser and can be cleared.

## 7. Reliability controls

| Risk | Control |
|---|---|
| The AI invents a quote | The verifier removes it, records it, and the user can see it |
| The AI returns invalid JSON | Zod validation drops bad items; one retry; then the rules-only fallback |
| The AI is down, slow or out of free quota | Timeout per call, one retry, rules-only fallback with a visible warning |
| Oversized input or floods | Character limit, request-body limit, per-IP rate limit |
| Text inside the request tries to instruct the AI | The text is wrapped as data and a fake closing tag is neutralised; the output is schema-validated and quote-verified |
| The free server is asleep | The page wakes it on load, shows waiting messages and offers Cancel |
| A refresh or a double click | Drafts are restored; a newer request replaces an older one |
| The interface crashes | Error boundary with Reload and Clear saved draft |
| Browser storage is blocked or damaged | The app works normally; stored drafts are checked before use |

## 8. Evaluation harness

`server/src/eval/` and `server/src/scripts/` measure the product on `eval/requests.json` (30 labelled requests, split into dev and holdout).

```
requests.json --> runner --> real pipeline (through a caching, rate-paced provider) --> metrics
                                                                                    |
                    eval/results/baseline.json  and  after.json  <------------------+
                                  |
                          make-report --> docs/EVALUATION.md  and  client/public/evaluation.json
```

- A **cache** stores each AI answer, so repeat runs cost no quota and fixes to our own code can be compared against identical AI answers.
- Calls are **spaced out** and wait and retry on a quota error.
- Metrics: AI quote validity (before our verifier), displayed quote validity (after), category precision and recall, wrongly-Confirmed rate, vague-word detection, and injection attempts handled. Definitions are in `TESTING_AND_EVALUATION.md`.
- `evaluation.json` is read by the app and shown in the "How reliable is BriefReady?" panel.

## 9. Deployment

One Render web service built from the GitHub repository.

- Build: install and build the client, then install and build the server.
- Start: `node server/dist/index.js`.
- Environment: `GEMINI_API_KEY`, `GEMINI_MODEL` (and optionally `LLM_TIMEOUT_MS`, `RATE_LIMIT_PER_MINUTE`). Without a key, the app runs in rules-only mode.
- A smoke-test script (`scripts/smoke.ps1`) checks the deployed link.

## 10. Testing architecture

Tests use a fake AI provider, so they need no key or network. They cover the rules layer, schema parsing, the verifier (matching, downgrades, removed claims), hedge detection, retry and fallback, coverage merge, the brief, question ranking and wording, the API endpoint on a real server (success, fallback, validation, rate limiting), the evaluation harness, and on the client the highlighting logic, the panels, the message composer and the grouping helpers. Details are in `TESTING_AND_EVALUATION.md`.

## 11. Technology and external services

| Layer | Choice |
|---|---|
| Front end | React, Vite, TypeScript, Tailwind CSS |
| Back end | Node.js, Express, TypeScript, Zod, express-rate-limit |
| AI | Google Gemini API (free tier), model set by `GEMINI_MODEL` |
| Tests | Vitest |
| Hosting | Render (free web service) |
| Source | GitHub |

The Gemini API is the only external service the running product calls. There are no analytics, trackers, advertisements or third-party scripts. The full list of libraries and the AI tools used to build the project is in `AI_AND_LIBRARIES.md`.

## 12. Known limits of the design

See `LIMITATIONS_AND_ROADMAP.md`. In short: the verifier proves that quoted words exist, not that the AI interpreted them correctly; the vague-word list and the hedge detector are English only; the rate limiter is in memory on one server; and the free tiers are slow on first load and limited in quota.
# BriefReady

**Turn unclear project requests into clear, actionable briefs.**

Team **Stark Industries 2.0** · Hackathon Round 2: The Build

- **Live app:** [PASTE YOUR RENDER LINK HERE]
- **Repository:** [PASTE YOUR GITHUB LINK HERE]

> The first load can take up to a minute because the free hosting tier sleeps when idle. Please wait for it, then it is fast.

## Try it in 30 seconds

1. Open the live link.
2. Click the **Website** example, then **Analyse request**.
3. In **Review**, the original text appears beside Confirmed, Unclear and Missing items, with the client's exact words highlighted.
4. Open **Brief and checklist** to see the editable brief: only confirmed details are filled in, everything else says "To be confirmed".
5. Open **Questions** for a prioritised list to send to the client, then use any **Copy** button.

No account, no setup, no walkthrough needed.

## The problem

A client writes "Build a modern website quickly." That sentence leaves out the pages, features, content, deadline and what "done" means. The builder guesses, and the gap shows up after work has been done.

BriefReady does **not** fill the gaps with plausible guesses. It shows what the client actually said, what is vague, and what is missing.

## How it works

1. **Rules layer.** Finds vague words ("modern", "quickly", "ASAP", "simple") with no AI involved.
2. **AI extraction.** Gemini returns structured JSON: items, each with a category, a status and a quote.
3. **Schema validation.** Zod checks the shape of the AI output. Invalid items are dropped.
4. **Quote verification (the key feature).** Our code checks that every quote really appears in the pasted text. Invented quotes are removed. A "Confirmed" item whose quote is just a vague word is downgraded to Unclear.
5. **Coverage merge.** 15 expected decisions (goal, audience, pages, deadline, budget, definition of done and so on) are always checked. Anything not mentioned becomes **Missing**.
6. **Confirmed-only output.** The brief, checklist and questions are built only from verified, confirmed details.
7. **Fallback.** If the AI fails, times out, or has no key, the rules layer still returns vague-word flags and the Missing checklist.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## What works in Round 2

| Plan item | Status |
|---|---|
| Paste input beside the review | Done |
| Confirmed / Unclear / Missing with icon + text labels | Done |
| Quote verification in code, with highlighting in the original text | Done |
| Vague-term detector | Done |
| Fixed 15-category missing-decision taxonomy | Done |
| Editable brief and checklist (confirmed only) | Done |
| Prioritised client questions | Done |
| Edit and copy (Markdown and plain text) | Done |
| Rules-only fallback | Done |
| Loading, error and empty states, responsive layout | Done |
| Draft saved in the browser only | Done |

## The three named improvements

These are our named improvements from Round 1. Round 3 delivers them in full. Here is exactly where each stands today.

| # | Improvement | Started in Round 2 | Still to do in Round 3 |
|---|---|---|---|
| 1 | **Verified Evidence Upgrade** | Quotes are highlighted in the original text, and a summary line shows how many AI quotes passed, were removed or were downgraded | Click-to-highlight interaction, and a per-item view of what failed verification |
| 2 | **Smarter Prioritised Questions** | Questions are ranked by impact (deadline, scope, definition of done first) and quote the client's own words back | Grouping, polite client-facing wording, one-click "copy as message to client" |
| 3 | **Measured Reliability** | Automated tests for the rules, verifier, pipeline and API, including a test where the AI invents a quote and the verifier removes it | A 20+ request evaluation set, the four metrics from our plan, and a log of fixes |

No evaluation numbers are claimed yet.

## Tech stack

React, Vite, TypeScript and Tailwind CSS on the front end. Node.js, Express, TypeScript and Zod on the back end. Google Gemini for AI. Vitest for tests. One Render web service serves both. Full list with versions and disclosures: [docs/AI_AND_LIBRARIES.md](docs/AI_AND_LIBRARIES.md).

## Run it locally

You need Node.js 20 or 22 and a Gemini API key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey).

```powershell
git clone [YOUR REPO URL]
cd briefready

cd server
npm install
copy .env.example .env      # then put your key in .env
npm run dev                 # http://localhost:3000

# in a second terminal
cd client
npm install
npm run dev                 # http://localhost:5173
```

Without a key, the app still runs in rules-only mode.

## Tests

```powershell
cd server
npm test
```

Tests use a fake AI provider, so they need no API key and no internet. There is also a live smoke test: `.\scripts\smoke.ps1 -Base https://YOUR-LIVE-LINK`.

## Project structure

```
server/src/
  types.ts            the API contract (copied to client/src/types.ts)
  app.ts, index.ts    Express app and server start
  routes/ middleware/ the /api/analyze route, input limit, rate limit
  pipeline/           rules, taxonomy, prompt, extract, schema, verifier, merge, brief, questions, analyze
  llm/                provider interface and the Gemini provider
  tests/              Vitest tests
client/src/
  components/         paste screen, review, brief editor, checklist, questions, copy
  lib/ hooks/         API client, highlighting, export, browser draft storage
docs/                 architecture, decisions, AI and libraries, user testing, contributions
```

## Honest limitations

- AI output can still be wrong in its *judgement* (for example, calling something Confirmed that a human would call vague). The verifier proves the quoted words exist in the text. It cannot prove the AI interpreted them correctly. That is why every field is editable.
- The vague-word list is English only.
- The free hosting tier is slow on first load, and the free Gemini tier has usage limits. When the AI is unavailable, the app says so and shows the rules-only result.
- Rate limiting is in memory, per server instance.

## Privacy

Pasted text is sent to Google Gemini for analysis and is not stored on our server. Server logs contain only the result mode and timing, never the pasted content. Drafts stay in your browser and can be cleared from the footer. See [docs/AI_AND_LIBRARIES.md](docs/AI_AND_LIBRARIES.md) for the provider data-handling note.

## Documents

- [Architecture and technical decisions](docs/ARCHITECTURE.md)
- [Decision log: plan vs actual](docs/TECH_DECISIONS.md)
- [AI models, APIs, libraries and tools used](docs/AI_AND_LIBRARIES.md)
- [User testing](docs/USER_TESTING.md)
- [Team contributions](docs/CONTRIBUTIONS.md)

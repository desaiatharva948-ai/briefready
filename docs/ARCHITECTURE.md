# Architecture

BriefReady is one web app: a React front end and a Node/Express API, deployed as a single Render web service.

## System overview

```
BROWSER (React + Vite + TypeScript + Tailwind)
  Paste screen  ->  Review screen (original text + 3 statuses)  ->  Brief / Checklist / Questions
  Drafts kept in localStorage only
        |
        |  POST /api/analyze  { requestText }
        v
EXPRESS API (Node + TypeScript)
  1. Rate limit (10 per minute per IP)
  2. Input validation (non-empty string, max 4000 characters)
  3. Rules layer .......... vague words, always runs, no network
  4. LLM extraction ....... Gemini, JSON output, one retry          ---> Google Gemini API
  5. Zod validation ....... drop malformed items
  6. Quote verification ... normalised exact-substring match
  7. Coverage merge ....... 15-category taxonomy, unmentioned -> Missing
  8. Brief, checklist, questions (confirmed items only)
        |
        v
  JSON response (AnalyzeResponse)

  If step 4 fails twice (error, timeout, bad JSON, no key):
  rules-only result (steps 3, 7, 8 still run), mode = "rules_only"
```

Express also serves the built React app (`client/dist`), so there is one deployment, one link and no CORS.

## The API contract

`server/src/types.ts` defines every request and response type. The client has an identical copy. The main response is `AnalyzeResponse`:

- `mode`: `"full"` or `"rules_only"`
- `items`: `ReviewItem[]` with `category`, `status` (confirmed, unclear, missing), `quote`, `quoteStart`, `quoteEnd`, `value`, `note`, `source`, `downgraded`
- `vagueFlags`, `brief`, `checklist`, `questions`
- `verification`: counts of quotes checked, passed, downgraded and removed
- `warnings`: messages shown to the user

## Pipeline modules (`server/src/pipeline/`)

| Module | Job |
|---|---|
| `taxonomy.ts` | The 15 expected decisions, with labels, descriptions, client-facing questions and priority |
| `rules.ts` | Vague-term lexicon, date and number hints. Quotes are exact slices, so they always verify |
| `prompt.ts` | Strict system prompt: quote exactly, never infer, never output Missing. Client text is wrapped in `<client_request>` tags and treated as data |
| `extract.ts` | Calls the provider, parses the output, retries once, never throws |
| `schema.ts` | Zod validation. Each item is validated alone, so one bad item does not discard the rest |
| `verifier.ts` | Normalised substring match with offset mapping, downgrade rule, value grounding |
| `merge.ts` | Removes duplicates, adds Missing items for uncovered categories |
| `brief.ts` | Brief and checklist from confirmed items only |
| `questions.ts` | Prioritised questions, quoting the client's words for unclear items |
| `analyze.ts` | Orchestrates the steps above and the fallback |

## Main technical decisions

**1. Never trust the model; verify in code.** The AI returns quotes, and our verifier checks each one against the original text after normalising case, curly vs straight quotes, dashes, zero-width characters and whitespace. A quote that is not found removes its item. A found quote is replaced by the exact slice of the original text, with offsets used for highlighting. So the UI can only highlight text that really exists.

**2. Downgrade rule.** A "Confirmed" item whose quote is itself a vague word for that category (for example a confirmed deadline of "ASAP") becomes Unclear.

**3. Value grounding.** The model also writes a `value` for confirmed items, but only the quote is verified. If the value contains words that are not in the quote, the verified quote is used instead. This stops the model from adding details such as "Website with 5 pages" to a quote of "website".

**4. The model never decides what is Missing.** Any "missing" item the model returns is ignored. Coverage comes from the fixed taxonomy, so every request is checked against the same 15 decisions.

**5. Confirmed-only output.** The brief, checklist and questions are generated from confirmed items. Unclear and Missing items cannot enter the brief.

**6. Deterministic fallback.** The rules layer needs no network. If Gemini fails, the same endpoint returns a useful rules-only result with a clear warning, instead of an error page.

**7. Provider-agnostic wrapper.** The pipeline only knows the `LlmProvider` interface (`generateJson(system, user)`). Gemini is one implementation. Swapping in another provider means adding one file.

**8. Prompt-injection awareness.** Client text is delimited as data, a fake closing tag inside it is neutralised, and model output is schema-validated and rendered as plain text by React, never as raw HTML.

**9. One deployable service.** Express serves both the API and the built client. This removes CORS, a second host and a second link.

**10. Privacy by default.** No database. The server logs only the result mode and timing. Drafts live in the browser's localStorage and can be cleared in the footer.

## Safeguards

| Risk | Safeguard |
|---|---|
| AI invents a quote | Verifier removes it; the user sees how many were removed |
| AI returns invalid JSON | Zod validation; retry once; then rules-only fallback |
| AI service down, slow or out of quota | 15 second timeout per call, one retry, rules-only fallback |
| Oversized input or request floods | 4000 character limit, 20 KB body limit, 10 requests per minute per IP |
| Text inside the request tries to give instructions to the AI | Wrapped as data; output validated and verified in code |
| Server asleep (free tier) | Page pings `/api/health` on load; clear loading messages; cancel button |
| UI crash | Error boundary with reload and clear-draft options |

## Testing

Vitest, in `server/src/tests/`. Tests use a fake AI provider, so they need no key or network.

- `rules.test.ts`: taxonomy and vague-term detection
- `verifier.test.ts`: schema parsing, normalisation, quote matching, downgrade rule
- `extract.test.ts`: prompt contents, retry behaviour, an AI that invents a quote
- `assemble.test.ts`: coverage merge, confirmed-only brief, checklist and question ordering
- `api.test.ts`: the real Express app on a random port: success, fallback, validation, rate limit

A live smoke test (`scripts/smoke.ps1`) checks the deployed link.

## Deployment

One Render web service from the GitHub repo.

- Build: installs and builds the client, then installs and builds the server
- Start: `node server/dist/index.js`
- Environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL`

## Known limitations

See the README. In short: the verifier proves the quoted words exist, not that the AI judged them correctly; the vague-word list is English only; free tiers are slower and limited.

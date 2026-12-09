# Technical decisions and plan vs actual

This log records what changed between the Round 1 plan and the Round 2 build, and why.

## Plan vs actual

| Round 1 plan | Round 2 actual | Why |
|---|---|---|
| Four-person team with ownership areas | Built by all four members following the plan (see [CONTRIBUTIONS.md](CONTRIBUTIONS.md)) | As planned |
| Primary LLM: Anthropic Claude behind a provider-agnostic wrapper | Gemini (free tier) behind the provider-agnostic wrapper | No paid API budget for the build. The wrapper keeps the swap to Claude to one new file |
| Frontend on Vercel, backend on Render, or a single host | Single Render web service serving both | One link for judges, no CORS, one deployment to debug |
| TipTap or controlled inputs for editing | Controlled inputs | Simpler and enough for the brief, checklist and questions |
| Stub deployed first, then features | Stub deployed first, then each phase pushed and redeployed | As planned |
| Quote verifier, Zod, taxonomy, fallback | All built and tested | As planned |
| Basic quote highlighting in Round 2; click-to-highlight in Round 3 | Highlighting and a verification summary line in Round 2; click-to-highlight still planned | As planned. The summary line is an early start on Improvement 1 |
| 20+ request evaluation set | Not run yet | Scheduled for Round 3 as planned |
| 3+ user tests | See [USER_TESTING.md](USER_TESTING.md) | |

## Decisions made during the build

**Gemini model name changed.** The first model we configured was retired for new accounts. Google's error named the replacement. We moved the model name to an environment variable (`GEMINI_MODEL`), so it can change without a code change. The "no thinking" setting is applied only to 2.5-family models.

**Gemini SDK is ES-module only, and the server is CommonJS.** A normal import failed to compile. We load the SDK with a dynamic `import()` and set the server's TypeScript module setting to `NodeNext` so the compiler keeps it.

**Rules items fill gaps, not duplicates.** When the AI already flagged a vague word, the rules layer's flag for the same words is dropped. When the AI missed it, the rules flag stays. In fallback mode, only rules flags exist.

**Value grounding added after the verifier.** Only quotes were verified at first. The model's free-text `value` could add details that were not in the quote, so values are now kept only if every word appears in the quote.

**Questions limited to eight, ranked.** A long list of questions makes users look difficult. We keep the highest-impact eight: priority first, then unclear before missing, then taxonomy order.

**Where the server logs stay.** Logs contain the result mode and duration only, never pasted text or model output.

**Draft saving is client-side only.** The text, the analysis and the user's edits are stored in localStorage. The server stores nothing.

## Things we chose not to build in Round 2

Accounts, a database, email or chat integrations, PDF or Word export, other languages, and a client answer loop. These stay as future scope from the Round 1 plan.

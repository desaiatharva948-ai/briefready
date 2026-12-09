# Team contributions

Team: **Stark Industries 2.0**

Round 2 was built by all four members, following the ownership plan from Round 1. Each member owned a set of sub-problems, and the work can be checked in the commit history.

## Per-member contributions

| Member | Role | Sub-problems owned in Round 2 |
|---|---|---|
| **Ayush Pawar** | Backend Developer | Repository, scaffolding, environment setup and the stub endpoint deployed first (SP0). Shared the API contract (SP1). Coverage merge, brief and questions integration (SP5, shared). The `/api/analyze` route: input limit, rate limit, retry and fallback (SP6). Deployment on Render and the smoke test (SP10) |
| **Ruhul Ameen Khatik** | AI Engineer | API contract with Ayush (SP1). Taxonomy of 15 categories and the rules layer for vague terms (SP2). Gemini wrapper and extraction prompt (SP3). Zod schema and quote verifier with unit tests (SP4). Coverage merge, confirmed-only brief, checklist and questions (SP5, shared) |
| **Sanket Galave** | Frontend Developer | Paste screen and side-by-side review with quote highlighting (SP7). Editable brief, questions and Markdown / plain-text copy (SP8). Loading, error and empty states, responsive layout and draft storage (SP9) |
| **Atharva Desai** | Product Research and QA Lead | User testing with 3 or more people, documentation and contribution records (SP11). Test requests and bug tracking |

Ownership shows who led each area. It is not a workload percentage.

## Use of AI tools

Claude (Anthropic), through the claude.ai chat on one shared account, was used to plan the build and to generate first drafts of code, tests and documents. Each owner ran, tested, fixed and committed the pieces in their own area (for example, the retired Gemini model name and the ES-module import error were found and fixed while running the code). See [AI_AND_LIBRARIES.md](AI_AND_LIBRARIES.md).

## How to verify

Per-member commits in the public repository show who committed what and when:

```
git shortlog -sne --all
git log --format="%h %an %ad %s" --date=short
```

## Plan vs actual for the team

The Round 2 build followed the Round 1 ownership plan. See [TECH_DECISIONS.md](TECH_DECISIONS.md) for the other changes from the plan.

# AI models, APIs, libraries and tools used

## AI in the product (runtime)

| Item | Detail |
|---|---|
| Provider | Google Gemini API (free tier) |
| Model | `gemini-3.5-flash-lite` (set by the `GEMINI_MODEL` environment variable) |
| What it does | Reads one pasted client request and returns JSON items, each with a category, status, quote, short value and note |
| What it does NOT do | It does not decide what is Missing, does not write the brief, checklist or questions, and its quotes are not trusted until our code verifies them |
| Settings | Temperature 0, JSON output, 15 second timeout, one retry |
| Where the key lives | Server-side environment variable only. Never in the browser or the repository |

**Data handling:** pasted text is sent to Google Gemini. We store nothing on our server and log no pasted content. Google's free API tier may use submitted content to improve its products. **[CHECK THE CURRENT TERMS AT ai.google.dev/gemini-api/terms AND CONFIRM OR CORRECT THIS SENTENCE BEFORE SUBMITTING.]** The app tells users not to paste passwords, financial data or other people's personal information.

**Other AI-like components:** none. The rules layer is plain code with a fixed word list.

## AI tools used to build the project

| Tool | How it was used |
|---|---|
| Claude (Anthropic), via the claude.ai chat interface | Planning, and generating first drafts of the code, tests and documents for this repository. All code was run, tested and reviewed by the team member who owns that area before being committed |

No other AI coding tools were used. [CORRECT THIS LINE IF THAT IS NOT TRUE.]

## Datasets

None. The app analyses only the text the user pastes. Example requests on the paste screen were written by us. The evaluation set planned for Round 3 will be collected or written by us and anonymised.

## Boilerplate, templates and generators

| Item | Used for |
|---|---|
| `npm create vite@latest` with the `react-ts` template | Initial client scaffold. The template's demo code, styles and assets were deleted |
| `npm init` and `tsc` configuration | Initial server scaffold |

Everything else was written for this project.

## Libraries

Exact versions are in `server/package.json`, `client/package.json` and the lock files.

**Server**

| Library | Purpose |
|---|---|
| express | HTTP server and static file serving |
| zod | Schema validation of AI output |
| express-rate-limit | Per-IP rate limiting |
| @google/genai | Gemini API client (loaded with a dynamic import) |
| dotenv | Local environment variables |
| typescript, tsx | Language, build, and local dev runner |
| vitest | Tests |
| @types/express, @types/node | Type definitions |

**Client**

| Library | Purpose |
|---|---|
| react, react-dom | UI |
| vite, @vitejs/plugin-react | Build and dev server |
| tailwindcss, @tailwindcss/vite | Styling |
| typescript | Language |

## External services

| Service | Purpose |
|---|---|
| Google Gemini API | AI extraction (the only external service called at runtime) |
| Render | Hosting (free web service) |
| GitHub | Source repository |
| UptimeRobot (optional) | Pings `/api/health` to reduce cold starts. [REMOVE IF NOT USED] |

No analytics, tracking, ads, databases or third-party scripts.

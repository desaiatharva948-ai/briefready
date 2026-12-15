# BriefReady

**Turn unclear project requests into clear, evidence-backed, actionable briefs.**

Team **Stark Industries 2.0** · Hackathon Round 3: The Build

- **Live app:** https://briefready-y3gn.onrender.com
- **Repository:** https://github.com/desaiatharva948-ai/briefready

> The first load can take up to a minute because the free hosting tier sleeps when idle. Please wait for it; subsequent requests should be faster.

## Try it in 30 seconds

1. Open the live application.
2. Click the **Website** example, then **Analyse request**.
3. In **Review**, inspect Confirmed, Unclear and Missing items alongside the original client text.
4. Click an evidence quote to jump to its location in the original request.
5. Expand the verification details to inspect rejected or downgraded claims.
6. Open **Brief and checklist** to see the editable brief. Only verified, confirmed details are filled in; everything else says "To be confirmed".
7. Open **Questions** to see prioritised, grouped and politely worded questions.
8. Use **Copy as message to client** to prepare a complete client-facing message.

No account, setup or walkthrough needed.

## The problem

A client writes:

"Build a modern website quickly."

But that sentence leaves important decisions unanswered:

- What is the website's goal?
- Who is the target audience?
- Which pages and features are required?
- What is the budget?
- What is the deadline?
- What does successful completion look like?

When developers guess these details, misunderstandings appear later, causing rework, delays and unnecessary costs.

BriefReady solves this problem by turning unclear project requests into structured, evidence-backed requirements.

**Our core principle: Never turn an assumption into a confirmed requirement.**

## How BriefReady works

1. **Rules layer:** Detects vague language such as "modern", "quickly", "ASAP" and "simple" without requiring AI.

2. **AI extraction:** Google Gemini analyses the request and returns structured JSON containing requirement categories, statuses and exact supporting quotes.

3. **Schema validation:** Zod validates the AI response. Invalid items are rejected.

4. **Evidence verification:** Our verification pipeline checks whether every supporting quote actually exists in the original client request. Invented quotes are rejected, unsupported claims are downgraded, and vague evidence cannot establish a confirmed requirement.

5. **Coverage merge:** A fixed taxonomy of 15 expected project decisions checks what has been addressed and identifies missing information.

6. **Confirmed-only output:** The brief, checklist and client questions are generated using verified, confirmed information rather than assumptions.

7. **Fallback:** If AI is unavailable, times out or fails, the rules-only pipeline still identifies vague language and missing decisions.

## Round 3: What we've improved

Round 3 builds on our Round 2 foundation with three major improvements.

### 1. Verified Evidence Upgrade

**Goal:** Make every requirement traceable to the client's original words.

Improvements:
- Click-to-highlight evidence: clicking a requirement takes the user directly to its supporting text.
- Rejected claims panel: inspect claims that failed verification.
- Downgraded claims: identify requirements that were marked Confirmed by AI but lacked sufficiently strong evidence.
- Improved evidence verification and claim handling.
- Original text remains the source of truth.

The system does not simply trust the AI response. It independently verifies the evidence before using a claim.

### 2. Smarter Prioritised Questions

**Goal:** Make it easier to get the right answers from clients.

Improvements:
- Questions grouped by project decision areas.
- Impact-based prioritisation.
- Deadline, scope and definition-of-done questions receive particular attention.
- Polite, professional, client-facing wording.
- Questions use relevant context from the client's original request.
- Question composer for preparing a complete message.
- One-click copying of the message to send to the client.

Instead of presenting developers with a long list of disconnected questions, BriefReady helps them communicate professionally and efficiently.

### 3. Measured Reliability

**Goal:** Evaluate how reliably BriefReady extracts requirements instead of relying on demonstrations alone.

Improvements:
- A 30-request evaluation dataset.
- Automated evaluation harness.
- Baseline evaluation results.
- Evaluation report and reliability summary in the application.
- Tracking of fixes and evaluation runs.
- Separate development and holdout results.

**Baseline evaluation snapshot**

The initial 30-request baseline produced the following results:

| Metric | Baseline |
|---|---:|
| Evidence precision | 80.6% |
| Evidence recall | 75.2% |
| Wrongly confirmed rate | 16.4% |
| Real AI calls | 37 |
| Cached calls | 3 |

Split-level baseline:

| Dataset | Precision | Recall | Wrongly confirmed |
|---|---:|---:|---:|
| Development | 78.9% | 91.8% | 19.2% |
| Holdout | 85.2% | 52.3% | 9.5% |

These are baseline measurements, not final post-improvement scores. We distinguish initial performance from results obtained after fixes rather than presenting unverified improvements as achievements.

## What works in Round 3

| Feature | Status |
|---|---|
| Original request alongside the review | Done |
| Confirmed / Unclear / Missing classification | Done |
| Exact evidence quote verification | Done |
| Click-to-highlight evidence interaction | Done |
| Rejected claims panel | Done |
| Downgraded claims detection | Done |
| Vague-term detection | Done |
| Fixed 15-category missing-decision taxonomy | Done |
| Editable confirmed-only brief | Done |
| Editable checklist | Done |
| Prioritised client questions | Done |
| Grouped questions | Done |
| Polite client-facing question wording | Done |
| Question composer | Done |
| Copy as message to client | Done |
| Rules-only fallback | Done |
| 30-request evaluation dataset | Done |
| Evaluation harness and baseline report | Done |
| In-app reliability summary | Done |
| Automated frontend and backend tests | Done |
| Responsive interface and application states | Done |
| Browser-only draft storage | Done |

## Testing

We use Vitest for automated testing.

Latest confirmed test results:

| Area | Result |
|---|---|
| Frontend | 80/80 tests passed |
| Backend | 210/210 tests passed |
| Frontend production build | Successful |
| Backend TypeScript build | Successful |

The tests cover important functionality, including:
- Evidence verification.
- Rejected and downgraded claims.
- Vague-term detection.
- Requirement extraction.
- Missing-decision coverage.
- Question prioritisation.
- API behaviour.
- Rules-only fallback.
- Evaluation functionality.

Tests use a fake AI provider where appropriate, so automated tests do not require a live Gemini API key or internet access.

## Tech stack

**Frontend**
- React
- Vite
- TypeScript
- Tailwind CSS

**Backend**
- Node.js
- Express
- TypeScript
- Zod

**AI**
- Google Gemini (`gemini-2.5-flash`)

**Testing and evaluation**
- Vitest
- Automated evaluation harness
- Evidence verification tests

**Deployment**
- Render

One Render web service serves the application.

Full technical details and disclosures: `docs/AI_AND_LIBRARIES.md`.

## Run it locally

Requirements:
- Node.js 20 or 22.
- Gemini API key from https://aistudio.google.com/apikey.

```powershell
git clone [YOUR REPOSITORY URL]
cd briefready

cd server
npm install
copy .env.example .env
# Add your Gemini API key to .env

npm run dev
# http://localhost:3000
```

Open a second terminal:

```powershell
cd briefready/client
npm install
npm run dev
# http://localhost:5173
```

Without a Gemini API key, the application still works in rules-only mode.

## Run tests

Backend:

```powershell
cd server
npm test
npm run build
```

Frontend:

```powershell
cd client
npm test
npm run build
```

## Evaluation

The evaluation dataset and supporting files are maintained separately from the application.

Important files:

```text
eval/
  requests.json
  baseline.json
  ai-cache.json
  fixes.json
```

The evaluation process is designed to:
1. Run a consistent set of project requests.
2. Compare extracted requirements against expected results.
3. Measure evidence precision and recall.
4. Track incorrectly confirmed requirements.
5. Separate development and holdout performance.
6. Record fixes and compare subsequent results.

We report measured results separately from planned improvements to keep the reliability claims transparent.

## Project structure

```text
briefready/
│
├── server/
│   └── src/
│       ├── types.ts
│       ├── app.ts
│       ├── index.ts
│       ├── routes/
│       ├── middleware/
│       ├── pipeline/
│       ├── llm/
│       └── tests/
│
├── client/
│   └── src/
│       ├── components/
│       ├── lib/
│       ├── hooks/
│       └── types.ts
│
├── eval/
│   ├── requests.json
│   ├── baseline.json
│   ├── ai-cache.json
│   └── fixes.json
│
└── docs/
    ├── ARCHITECTURE.md
    ├── TECH_DECISIONS.md
    ├── AI_AND_LIBRARIES.md
    ├── USER_TESTING.md
    └── CONTRIBUTIONS.md
```

## Honest limitations

- **AI judgement:** AI can still misinterpret the client's intentions. Evidence verification confirms that quoted words exist, but cannot independently prove that the interpretation is correct.
- **Human review:** Requirements remain editable because the final decision should be reviewed by the developer or project owner.
- **Language support:** The vague-word detection system currently focuses on English.
- **AI availability:** Gemini free-tier usage limits can affect availability. Rules-only mode provides a fallback.
- **Hosting:** The free Render hosting tier may sleep when idle, resulting in a slower first load.
- **Rate limiting:** Rate limits are maintained in memory per server instance.

## Privacy

Pasted project requests are sent to Google Gemini for analysis and are not stored on our application server.

- Server logs contain result mode and timing, not pasted request content.
- Drafts are stored in the user's browser.
- Users can clear their saved browser draft from the application footer.
- AI provider data handling is described in `docs/AI_AND_LIBRARIES.md`.

## Documents

- [Architecture and technical decisions](docs/ARCHITECTURE.md)
- [Decision log: plan vs actual](docs/TECH_DECISIONS.md)
- [AI models, APIs, libraries and tools used](docs/AI_AND_LIBRARIES.md)
- [User testing](docs/USER_TESTING.md)
- [Team contributions](docs/CONTRIBUTIONS.md)

---

**Team Stark Industries 2.0**

Built for Hackathon Round 3.

**BriefReady — Because a good project starts with clear requirements.**
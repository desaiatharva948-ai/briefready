# Known limitations and roadmap

This document lists what BriefReady does not do well yet, what it means for a user, and what we would do next, in order. The aim is that nothing a judge or a user finds is a surprise.

## 1. Known limitations

### Accuracy and trust

| Limitation | What it means for a user |
|---|---|
| The verifier proves that a quote exists in the text. It cannot prove the AI **understood** it | The AI may call something Confirmed that a person would call vague, or the other way round. Every field is editable for this reason |
| Hedge detection is **rule-based**, with a fixed list of English hedges and simple scoping | A hedge phrased in an unusual way can be missed. A hedge about something else can occasionally downgrade an item (for example "Must have login, not sure." marks the login Unclear). That mistake is the safe direction: it asks one extra question |
| **One question per category.** A category that has any Confirmed detail gets no question | A vague word in a category that already has a firm detail stays visible as Unclear but does not raise a second question |
| A client who **corrects themselves** or contradicts earlier text | Which statement wins depends on the AI. The tool does not detect contradictions itself |
| Instruction-like text **inside** a client's message | Quotes taken from it still verify, because they are real text. The tool does not warn about such text yet |
| Results can **vary between runs** | The AI is not deterministic. Our own checks around it are |

### Language

| Limitation | What it means |
|---|---|
| The vague-word list, hedge detector, question wording and messages are **English only** | Hindi and Marathi requests can be analysed by the AI but vague words in them are not flagged, and the questions and message are in English |

### Interface

| Limitation | What it means |
|---|---|
| Editing the brief does not update the checklist or the questions | Each section is edited on its own. **Reset** restores the generated version |
| The **message options** (chat or email, tone, how many questions) are not saved across a refresh | They return to their defaults. The question and brief edits are saved |
| The message has **no names** | The user adds their own name at the end. This is deliberate, because the tool never guesses a name |
| Copy depends on the browser's **clipboard permission** | If copy fails, the app says so and asks the user to select and copy by hand |
| No PDF or Word export | Copy as Markdown or plain text only |

### Infrastructure and security

| Limitation | What it means |
|---|---|
| The app runs on a **free hosting tier** | After a quiet period the first load can take up to a minute. The page wakes the server and shows waiting messages |
| The **free Gemini tier has a quota** | When it runs out, or the AI is slow, the app shows a clear warning and a rules-only result with far fewer details |
| The **rate limiter is in memory** on one server | It is correct for one server only |
| A **timeout does not cancel** the call to the AI service | Timed-out calls may still use quota in the background |
| The **AI response size is not capped** beyond schema checks | A very large answer is handled but not prevented |
| **No Content-Security-Policy** | It must be tested against the production build first |

### Privacy

| Limitation | What it means |
|---|---|
| Text is sent to **Google Gemini** on a free tier | Do not paste confidential or personal information. Drafts are also kept in the browser, so clear them on a shared computer |

### Evaluation and process

| Limitation | What it means |
|---|---|
| The evaluation set is **small and written by the team** | One request moves a percentage a lot. Real client messages may differ. See `TESTING_AND_EVALUATION.md` |
| Fixes were found on the **dev** requests | The holdout results are the fairer guide |
| The **user-edit rate was not measured** | We have no number for how often users change the output |
| A **formal accessibility audit was not completed** | We do not claim conformance with any standard |
| **User testing was limited** to three testers who focused on security | We have little evidence yet on how freelancers use it over time |

### Out of scope on purpose

Accounts, a database, email or chat integrations, a way for the client to answer online, and change tracking. The problem statement allowed no integrations, and each of these needs the privacy work described in `RESPONSIBLE_DESIGN.md` first.

## 2. Roadmap

Each step is chosen to remove a limitation above. **Nothing ships until it has been run against the evaluation set**, and the holdout results are checked, so changes are measured rather than assumed.

### Next (about two weeks)

| # | Work | Removes |
|---|---|---|
| 1 | **Accessibility audit** (Lighthouse, axe, keyboard-only and screen-reader walkthroughs, measured contrast) and fixes | The biggest honesty gap |
| 2 | **Shared rate limiting** (for example Redis) and **cancelling timed-out AI calls** | Two tester recommendations and the in-memory limit |
| 3 | **Cap the AI response size** and the length of every value and note | The unbounded-output gap |
| 4 | **Deeper browser-storage validation**, with a size limit and a version migration path | Damaged or oversized drafts |
| 5 | **Stronger injection checks:** flag instruction-like text in the request and warn the user; add a second verification pass | The injection limit |
| 6 | **Security headers and a tested Content-Security-Policy**, plus `npm audit` in the release routine | The CSP gap |
| 7 | **Collect 30 or more real, consented, anonymised requests** and re-run the evaluation | The "written, not real" limit |
| 8 | **Save the message options** and **sync brief edits** to the checklist and questions | Two interface limits |

### Later (one to three months)

| # | Work | Removes |
|---|---|---|
| 9 | **User testing with freelancers**, measuring task success, time and the **user-edit rate** | The missing usability evidence |
| 10 | **Hindi and Marathi support:** word lists, hedge detection, question wording and messages, checked by native speakers and measured on the evaluation set | The English-only limit |
| 11 | A **paid or self-hosted AI option** for confidential requests | The privacy limit |
| 12 | **Client answer loop:** a shareable link where the client answers the questions and the brief updates | The biggest gap between "ask" and "done" |
| 13 | **PDF and Word export** | The export limit |

### Vision (three to twelve months)

- **Change-request tracking:** compare a new request with the existing brief and flag scope changes.
- **Project-type templates** (website, app, branding, content and video) with a tailored list of expected decisions.
- **Version history** for briefs, and a **team workspace** for small agencies.
- **Optional email and chat integrations**, once privacy is solid.
- An **open evaluation benchmark** that other tools can be measured on.

## 3. How we will know it is working

| Question | Measure |
|---|---|
| Does it still avoid inventing details? | Displayed quote validity stays at 100%, and wrongly-Confirmed stays low on the holdout |
| Does it find what a careful reader finds? | Category precision and recall on the holdout and on real requests |
| Do people trust and use it? | Task completion without help, time to a sent message, and the user-edit rate in tester sessions |
| Is it safe to scale? | A clean security checklist, and shared rate limiting under a simple load test |
| Is it usable by everyone? | A clean accessibility audit and a screen-reader walkthrough |

## 4. Risks to the roadmap

- **AI cost and quota.** A free tier cannot support real traffic. A paid or self-hosted option is a prerequisite for scale.
- **Evaluation drift.** If fixes are tuned only on the dev requests, the product can look better than it is. The holdout split, and later real requests, protect against this.
- **Privacy before features.** Integrations and a client answer loop send more data around. They wait until the privacy work is done.

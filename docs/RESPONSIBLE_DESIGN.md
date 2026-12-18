# Responsible design: privacy, security, accessibility and honest AI

BriefReady helps a person understand a client's request. It works with other people's words and sends them to an AI service, so privacy, safety, accessibility and honesty are design requirements. This document says what the product does today, where it stops, and what we have not checked.

## 1. Principles

1. **Nothing is invented.** Every detail shown as Confirmed is traced to the client's own words and verified by code. What is missing stays "To be confirmed".
2. **The person stays in charge.** Every field is editable and resettable. The tool never contacts the client. The user decides what to send.
3. **Say what the tool did.** Removed AI claims, downgrades, fallback modes and measured results are shown, not hidden.
4. **Collect as little as possible.** Nothing is stored on our server. There are no accounts.
5. **Be honest about limits.** What is not done or not measured is written down (see `LIMITATIONS_AND_ROADMAP.md`).

## 2. Privacy

### 2.1 Where the data goes

| Data | Where it goes | Kept? |
|---|---|---|
| The pasted request | Browser, then our server, then the **Google Gemini API** for analysis, then the result back to the browser | **Not stored on our server.** Google handles it under its own terms (see 2.2) |
| The analysis, the user's edits, the message options | Browser storage on the user's own device | Until the user clears it ("Clear saved draft") or clears the browser |
| Server logs | Our server's output | Only the result mode (full or rules-only) and how long it took. Provider error messages are logged when the AI fails. The pasted text is never logged |
| Standard web server logs (address, path, status) | The hosting provider (Render) | Under the host's own terms |
| The AI key | Server environment variable only | Never sent to the browser, never in the repository |

There are **no accounts, cookies, analytics, advertisements, trackers or third-party scripts**. There is no database.

### 2.2 The AI provider

The pasted text is sent to Google Gemini. We use the free API tier. Terms for free API tiers can allow the provider to use submitted content to improve its products, so **the app warns users on the paste screen** that their text is sent to Google Gemini and asks them not to paste passwords, financial data or other people's personal information. Anyone who needs to analyse confidential requests should not use this free-tier setup. Moving to a paid tier with stricter data terms, or to a self-hosted model, is on the roadmap. The provider is isolated behind one small interface, so this is a change to one file.

### 2.3 User controls and data minimisation

- The text limit is 4000 characters.
- **Clear saved draft** removes the stored text, analysis and edits from the browser. The app also works when browser storage is blocked.
- **Cancel** stops a waiting request from being used.
- A saved draft stays on that browser profile, so on a **shared computer** the next person could see it. Use Clear saved draft before leaving.

### 2.4 The evaluation data

The 30 evaluation requests are **written by the team**, not collected from real clients. A checker rejects any request that contains an email address, a phone-number-like number or a web link, so the set stays anonymous. The stored AI answers in `eval/results` belong to those written requests only.

## 3. Security

### 3.1 Controls in place

| Risk | Control |
|---|---|
| Leaked API key | The key lives in a server environment variable. The `.env` file is not committed. The browser never receives it |
| Abuse and cost | Text length limit (checked in the browser and on the server), a request-body size limit, a per-IP rate limit |
| Malformed or hostile requests | The server checks the type, emptiness and length of the input. Broken JSON gets a clear 400 error. Unknown API routes get a JSON 404. Unexpected errors return a generic message without internal details |
| Prompt injection | The client text is wrapped as data inside tags, a fake closing tag in the text is neutralised, the instructions tell the model to ignore commands in the text, the AI output is schema-validated, and every quote is verified against the text. The evaluation includes injection requests |
| Cross-site scripting | React shows every value as text. The app never inserts raw HTML. Tests feed script tags into the panels and check they are escaped |
| Bad AI output | Invalid JSON, unknown categories and oversized item lists are dropped. Removed claims are cut to a short length before being sent to the browser |
| Damaged browser storage | A saved draft is checked for the right shape before use, and ignored if it is damaged. The storage key is versioned |
| Account takeover and data breaches | There are no accounts and no stored user data to take |
| Eavesdropping | The hosting provider serves the app over HTTPS |

The team also ran a hardening pass and security checks in Round 3, and three testers reviewed the live app (see `TESTING_AND_EVALUATION.md`, section 4).

### 3.2 Known gaps (not yet done)

- The rate limiter is **in memory on one server**. It would need shared storage if the app ran on several servers.
- A request that times out stops being waited for, but **the call to the AI service is not cancelled**.
- The **size of the AI's response is not capped** beyond the item limit and schema checks.
- Browser-storage validation checks the overall shape, not every field.
- **Prompt-injection protection has limits.** If a client's message itself contains instruction-like text, a quote taken from it is still a real quote and will verify. The tool does not yet warn about instruction-like text.
- No **Content-Security-Policy** is set. It has to be tested against the production build before it is switched on.
- Dependencies should be checked with `npm audit` in both folders before every release.

Each gap is on the roadmap.

## 4. Accessibility

### 4.1 What is built in

| Area | What the product does |
|---|---|
| Meaning without colour | Every status has an icon and a text label (check, question mark, cross). Highlights also use a solid or a dashed underline, so colour is never the only signal |
| Keyboard | Every control can be reached and used from the keyboard. Highlighted phrases are focusable buttons. A "Skip to content" link comes first. Focus is always visible. Escape clears a selection |
| Names and structure | Form fields have labels. Option groups use a fieldset and legend. Tabs use tab roles with selected state. The selected card is marked as current. Tables have captions and header cells. Collapsible panels use the native details element |
| Announcements | Waiting, copy, "marked as asked" and rules-only messages use polite live regions, so screen readers announce them without stealing focus |
| Motion | Jumping to a quote and the highlight pulse are instant and still when the user prefers reduced motion |
| Small screens | Layouts stack, tabs scroll sideways inside their own bar, tap targets are at least 44 pixels high, inputs use 16-pixel text so phones do not zoom, and scrollable areas can be focused |
| Plain language | Short sentences, plain-language errors, and explanations next to every number |
| Errors | Problems are announced in text with a clear next step, never a blank page |

### 4.2 What has not been done

A **formal accessibility audit** (an automated scan with Lighthouse or axe, a screen-reader walkthrough, and a measured colour-contrast check) was **not completed**. We therefore do **not** claim conformance with any accessibility standard. Colours were chosen as dark text on light backgrounds, but contrast was not measured with a tool.

Specific things an audit should look at: whether many clickable highlights inside a long text are noisy for screen-reader users; how the grouped question list reads aloud; and the Hindi and Marathi text in the evaluation examples.

### 4.3 How to check it

1. Run Lighthouse (Accessibility) in Chrome on the Review and Questions screens and fix what it reports.
2. Run the axe browser extension on the same screens.
3. Walk through the whole journey with the keyboard only.
4. Walk through it with a screen reader (for example NVDA on Windows).
5. Zoom the page to 200% and check nothing is cut off.

## 5. Human oversight and transparency

- AI-assisted drafts are labelled as such. Nothing is final: every brief field, checklist item and question can be edited, removed or reset.
- Unresolved items stay "To be confirmed". The system never fills them in.
- The message to the client is built only from the brief and the questions the user can see and edit. It adds no names. The user adds their own name before sending.
- When the AI is unavailable, a warning explains that the result is rules-only.
- The AI tools used to **build** the project (Claude, through the chat interface) and the AI used **in** the product (Gemini) are disclosed in `AI_AND_LIBRARIES.md`.

## 6. Fairness, language and appropriate use

- **Language.** The word list, the hedge detector, the question wording and the message are in English. Requests in Hindi, Hindi written in English letters, or Marathi can still be analysed by the AI, but the word list will not flag vague words in them. The evaluation reports non-English requests separately, so this limit is measured.
- **Over-trust.** A tidy brief can look more certain than it is. The tool counters this by showing Unclear and Missing items first and by labelling AI drafts. The verifier proves that quoted words exist. It does not prove the AI read them correctly, which is why everything is editable.
- **Appropriate use.** BriefReady is meant for scoping conversations between a freelancer or small team and a client. It is not legal, medical or financial advice and not a substitute for a contract.
- **Misuse.** Rate limiting and input limits make bulk abuse harder. The tool does not store requests, so it does not build profiles of clients or freelancers.

## 7. Before wider use

1. Use a paid or self-hosted AI service for confidential requests.
2. Complete the accessibility audit and fix what it finds.
3. Close the security gaps in 3.2, starting with shared rate limiting and cancelling timed-out AI calls.
4. Measure results on real, consented, anonymised client requests.
5. Test with freelancers over time, including the user-edit rate.

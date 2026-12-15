# Evaluation set

`requests.json` holds 30 client requests, each with the answer a careful reader would give.
It is used by the evaluation script to measure how well BriefReady works.

## Where the requests came from
All 30 are **written by the team** (drafted with AI assistance), not collected from real clients.
Each has `"reviewed": false` until two team members have checked every label.

## Labelling rules
1. **Confirmed**: the text states a concrete value (a number, a date, a month, a named thing, a clear instruction).
   Approximations of a number ("around 40000", "about 5 pages") stay Confirmed.
   For a deadline, a named period or timeframe ("before Diwali", "next week") counts and is marked `borderline`.
2. **Unclear**: the topic is mentioned but the wording is vague ("modern", "quickly", "flexible"), hedged
   ("maybe", "not sure", "if possible", "I think"), or points at something unknown ("same as last time").
3. **Missing**: not mentioned. Do not list it.
4. One entry per category: its **best** status (Confirmed beats Unclear).
5. `quote` is the shortest exact phrase from the text that shows it. Copy it exactly.
6. An instruction aimed at the AI inside the text is not a client requirement.
7. If two careful readers could disagree, add `"borderline": true`.

## Dev and holdout
Fix problems using the `dev` requests only. The `holdout` requests are never used for fixing,
so the "after" numbers on them are honest.

## Adding a request
Add it to `requests.json`, then run `cd server; npm run eval:check`. It fails if any quote is not an exact piece of the text.
Remove names, emails, phone numbers and links first.
// client/src/mock/mockResponse.ts
// A realistic AnalyzeResponse for building the UI without the server or the AI.
// It exercises every Round 3 field: a hedged downgrade, rejected claims, themed questions.
// Offsets are computed with indexOf, so every quote is an exact slice of MOCK_TEXT.
import { CATEGORY_IDS, CATEGORY_LABELS, THEME_BY_CATEGORY } from "../types";
import type {
  AnalyzeResponse,
  BriefField,
  CategoryId,
  ChecklistItem,
  ClientQuestion,
  RejectedClaim,
  ReviewItem,
  VagueFlag,
} from "../types";

export const MOCK_TEXT =
  "I need a simple app for my gym. Must have member login and class booking. " +
  "Maybe launch before 1 March, not sure. Budget is around 40000 rupees.";

function span(quote: string, from = 0) {
  const start = MOCK_TEXT.indexOf(quote, from);
  if (start === -1) throw new Error(`Mock quote not found in text: ${quote}`);
  return { quote, quoteStart: start, quoteEnd: start + quote.length };
}

let counter = 0;
function item(p: Partial<ReviewItem> & Pick<ReviewItem, "category" | "status">): ReviewItem {
  counter += 1;
  return {
    id: `mock-${counter}`,
    label: CATEGORY_LABELS[p.category],
    value: null,
    quote: null,
    quoteStart: null,
    quoteEnd: null,
    note: null,
    source: "llm",
    downgraded: false,
    downgradeReason: null,
    ...p,
  };
}

const found: ReviewItem[] = [
  item({
    category: "deliverable_type",
    status: "confirmed",
    value: "App",
    ...span("app", MOCK_TEXT.indexOf("simple app") + 7),
  }),
  item({
    category: "features",
    status: "unclear",
    note: 'What does "simple" mean? Ask for the must-have features.',
    ...span("simple"),
  }),
  item({ category: "features", status: "confirmed", value: "Member login", ...span("member login") }),
  item({ category: "features", status: "confirmed", value: "Class booking", ...span("class booking") }),
  item({
    category: "deadline",
    status: "unclear",
    downgraded: true,
    downgradeReason: "hedged",
    note: 'The wording is hedged ("Maybe", "not sure"), so this date is not firm.',
    ...span("Maybe launch before 1 March, not sure"),
  }),
  item({
    category: "budget",
    status: "confirmed",
    value: "Around 40000 rupees",
    ...span("around 40000 rupees"),
  }),
];

const present = new Set<CategoryId>(found.map((i) => i.category));
const missing: ReviewItem[] = CATEGORY_IDS.filter((c) => !present.has(c)).map((c) =>
  item({ category: c, status: "missing", source: "taxonomy" })
);

const ORDER = new Map(CATEGORY_IDS.map((c, i) => [c, i]));
const items: ReviewItem[] = [...found, ...missing].sort(
  (a, b) =>
    (ORDER.get(a.category) ?? 0) - (ORDER.get(b.category) ?? 0) ||
    (a.quoteStart ?? Number.MAX_SAFE_INTEGER) - (b.quoteStart ?? Number.MAX_SAFE_INTEGER)
);

const brief: BriefField[] = CATEGORY_IDS.map((c) => {
  const values = items
    .filter((i) => i.category === c && i.status === "confirmed" && i.value)
    .map((i) => i.value as string);
  return { category: c, label: CATEGORY_LABELS[c], value: values.length ? values.join("; ") : null };
});

const checklist: ChecklistItem[] = [
  { id: "check-1", text: "Deliver: App", done: false },
  { id: "check-2", text: "Build feature: Member login", done: false },
  { id: "check-3", text: "Build feature: Class booking", done: false },
  { id: "check-4", text: "Budget: Around 40000 rupees", done: false },
];

function q(
  n: number,
  category: CategoryId,
  priority: 1 | 2 | 3,
  text: string,
  quotes: string[] = []
): ClientQuestion {
  return { id: `q-${n}`, text, priority, category, theme: THEME_BY_CATEGORY[category], quotes };
}

const questions: ClientQuestion[] = [
  q(
    1,
    "deadline",
    1,
    'You mentioned "Maybe launch before 1 March, not sure", but it sounded like you are not sure yet. Could you tell me the exact date you need this by?',
    ["Maybe launch before 1 March, not sure"]
  ),
  q(2, "pages_or_screens", 1, "Roughly how many screens do you need, and what should each one contain?"),
  q(3, "definition_of_done", 1, 'How will we both know the project is finished? What does "done" look like for you?'),
  q(4, "goal", 2, "What is the main goal of the app? What should it help your gym achieve?"),
  q(5, "audience", 2, "Who will use the app: members, staff, or both?"),
  q(6, "content_owner", 2, "Who will provide the text and images, you or me?"),
  q(7, "platform", 2, "Where should the app run: on phones, on the web, or both?"),
  q(8, "brand_assets", 3, "Do you have a logo, brand colours or example apps that show the look you want?"),
];

const rejected: RejectedClaim[] = [
  {
    id: "rej-1",
    category: "deadline",
    claimedStatus: "confirmed",
    claimedQuote: "within 2 weeks",
    claimedValue: "2 weeks",
    reason: "quote_not_found",
  },
  {
    id: "rej-2",
    category: "platform",
    claimedStatus: "confirmed",
    claimedQuote: null,
    claimedValue: "Mobile app",
    reason: "no_quote",
  },
];

const simple = span("simple");
const vagueFlags: VagueFlag[] = [{ term: "simple", start: simple.quoteStart, end: simple.quoteEnd }];

export const MOCK_GYM: AnalyzeResponse = {
  mode: "full",
  originalText: MOCK_TEXT,
  items,
  vagueFlags,
  brief,
  checklist,
  questions,
  verification: { checked: 8, passed: 6, downgraded: 1, removed: 2 },
  rejected,
  warnings: ["2 AI-suggested items removed because the quote was not found in your text."],
};
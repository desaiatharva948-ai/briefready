import { CATEGORY_IDS } from "../types";
import type { CategoryId } from "../types";

export interface CategoryDef {
  id: CategoryId;
  /** Short label shown in the UI and brief. Must match CATEGORY_LABELS in types.ts. */
  label: string;
  /** What this decision means, in plain words (also used in the LLM prompt). */
  description: string;
  /** Polite, client-facing question used when the client said nothing about this. */
  question: string;
  /**
   * Polite follow-up used after quoting the client's own vague words,
   * for example: You mentioned "quickly". Could you tell me the exact date you need this by?
   */
  followUp: string;
  /**
   * 1 = ask first, 2 = important, 3 = nice to know.
   * Impact rule: nothing else can be scoped until we know what is being built, when it is due,
   * how big it is, and how we will know it is finished, so those are priority 1.
   */
  priority: 1 | 2 | 3;
}

export const CATEGORIES: CategoryDef[] = [
  {
    id: "goal",
    label: "Goal",
    description: "What the project should achieve or why it is needed.",
    question: "What is the main goal of this project? What should it help you achieve?",
    followUp: "Could you tell me more about what you want this to achieve?",
    priority: 2,
  },
  {
    id: "audience",
    label: "Audience",
    description: "Who the end users or customers are.",
    question: "Who is this for? Who will be using it?",
    followUp: "Could you tell me who it is meant for?",
    priority: 2,
  },
  {
    id: "deliverable_type",
    label: "Deliverable",
    description: "What exactly is to be built or produced (website, app, logo, video, etc.).",
    question: "What exactly would you like me to deliver, for example a website, an app or a design?",
    followUp: "Could you tell me exactly what you would like me to deliver?",
    priority: 1,
  },
  {
    id: "pages_or_screens",
    label: "Pages or screens",
    description: "How many pages or screens, and what each contains.",
    question: "Roughly how many pages or screens do you need, and what should each one contain?",
    followUp: "Could you give me a rough number of pages or screens, and what each should contain?",
    priority: 1,
  },
  {
    id: "features",
    label: "Features",
    description: "Specific functions the product must have.",
    question: "Which features are must-haves, for example a contact form, a login or online payments?",
    followUp: "Could you give me a short list of the features you must have?",
    priority: 1,
  },
  {
    id: "content_owner",
    label: "Content provider",
    description: "Who supplies the text, images and other content.",
    question: "Who will provide the text and images, you or me?",
    followUp: "Could you let me know who will supply the text and images?",
    priority: 2,
  },
  {
    id: "brand_assets",
    label: "Brand assets and style",
    description: "Logo, colours, fonts, look and feel, reference sites.",
    question: "Do you have a logo, brand colours or example sites that show the look you have in mind?",
    followUp: "Could you share a few examples you like, so I can see what that means to you?",
    priority: 3,
  },
  {
    id: "platform",
    label: "Platform",
    description: "Where it must run (web, mobile, specific tools or frameworks).",
    question: "Where should it run: on the web, on phones, or both?",
    followUp: "Could you tell me where it should run: on the web, on phones, or both?",
    priority: 2,
  },
  {
    id: "deadline",
    label: "Deadline",
    description: "The date or timeframe by which it must be done.",
    question: "What date do you need this by?",
    followUp: "Could you tell me the exact date you need this by?",
    priority: 1,
  },
  {
    id: "budget",
    label: "Budget",
    description: "The money available or the price expectation.",
    question: "What budget do you have in mind for this project?",
    followUp: "Could you share a budget figure or range?",
    priority: 2,
  },
  {
    id: "revisions",
    label: "Revisions",
    description: "How many rounds of changes are included.",
    question: "How many rounds of changes would you like included?",
    followUp: "How many rounds of changes would you like included?",
    priority: 3,
  },
  {
    id: "hosting_domain",
    label: "Hosting and domain",
    description: "Where it will be hosted and which domain name is used.",
    question: "Do you already have hosting and a domain name, or would you like me to arrange them?",
    followUp: "Do you already have hosting and a domain name, or would you like me to arrange them?",
    priority: 3,
  },
  {
    id: "maintenance",
    label: "Maintenance",
    description: "Support or updates needed after delivery.",
    question: "Will you need support or updates after the project is delivered?",
    followUp: "Will you need support or updates after the project is delivered?",
    priority: 3,
  },
  {
    id: "approver",
    label: "Approver",
    description: "Who signs off on the work.",
    question: "Who will review and approve the finished work?",
    followUp: "Who will review and approve the finished work?",
    priority: 3,
  },
  {
    id: "definition_of_done",
    label: "Definition of done",
    description: "How both sides will know the project is finished.",
    question: 'How will we both know the project is finished? What does "done" look like for you?',
    followUp: "Could you tell me how we will know the project is finished?",
    priority: 1,
  },
];

const MAP = new Map<CategoryId, CategoryDef>(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: CategoryId): CategoryDef {
  const def = MAP.get(id);
  if (!def) throw new Error(`Unknown category: ${id}`);
  return def;
}

/** Guard used by tests: taxonomy must cover every id in the contract. */
export function taxonomyMatchesContract(): boolean {
  return (
    CATEGORIES.length === CATEGORY_IDS.length &&
    CATEGORY_IDS.every((id) => MAP.has(id))
  );
}
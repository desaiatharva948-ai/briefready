import { CATEGORY_IDS } from "../types";
import type { CategoryId } from "../types";

export interface CategoryDef {
  id: CategoryId;
  /** Short label shown in the UI and brief. */
  label: string;
  /** What this decision means, in plain words (also used in the LLM prompt). */
  description: string;
  /** Client-facing question used when this category is Missing or Unclear. */
  question: string;
  /** 1 = ask first, 2 = important, 3 = nice to know. */
  priority: 1 | 2 | 3;
}

export const CATEGORIES: CategoryDef[] = [
  {
    id: "goal",
    label: "Goal",
    description: "What the project should achieve or why it is needed.",
    question: "What is the main goal of this project? What should it help you achieve?",
    priority: 2,
  },
  {
    id: "audience",
    label: "Audience",
    description: "Who the end users or customers are.",
    question: "Who is this for? Who will use it?",
    priority: 2,
  },
  {
    id: "deliverable_type",
    label: "Deliverable",
    description: "What exactly is to be built or produced (website, app, logo, video, etc.).",
    question: "What exactly do you want me to deliver (for example a website, an app, a design)?",
    priority: 2,
  },
  {
    id: "pages_or_screens",
    label: "Pages or screens",
    description: "How many pages or screens, and what each contains.",
    question: "Roughly how many pages or screens do you need, and what should each contain?",
    priority: 1,
  },
  {
    id: "features",
    label: "Features",
    description: "Specific functions the product must have.",
    question: "Which features are must-haves (for example contact form, login, payments)?",
    priority: 1,
  },
  {
    id: "content_owner",
    label: "Content provider",
    description: "Who supplies the text, images and other content.",
    question: "Who will provide the text and images, you or me?",
    priority: 2,
  },
  {
    id: "brand_assets",
    label: "Brand assets and style",
    description: "Logo, colours, fonts, look and feel, reference sites.",
    question: "Do you have a logo, brand colours or example sites that show the look you want?",
    priority: 3,
  },
  {
    id: "platform",
    label: "Platform",
    description: "Where it must run (web, mobile, specific tools or frameworks).",
    question: "Where should it run (web, mobile, a specific platform or tool)?",
    priority: 2,
  },
  {
    id: "deadline",
    label: "Deadline",
    description: "The date or timeframe by which it must be done.",
    question: "What date do you need this by?",
    priority: 1,
  },
  {
    id: "budget",
    label: "Budget",
    description: "The money available or the price expectation.",
    question: "What budget do you have in mind for this project?",
    priority: 2,
  },
  {
    id: "revisions",
    label: "Revisions",
    description: "How many rounds of changes are included.",
    question: "How many rounds of revisions do you expect to be included?",
    priority: 3,
  },
  {
    id: "hosting_domain",
    label: "Hosting and domain",
    description: "Where it will be hosted and which domain name is used.",
    question: "Do you already have hosting and a domain name, or should I arrange them?",
    priority: 3,
  },
  {
    id: "maintenance",
    label: "Maintenance",
    description: "Support or updates needed after delivery.",
    question: "Do you need support or updates after the project is delivered?",
    priority: 3,
  },
  {
    id: "approver",
    label: "Approver",
    description: "Who signs off on the work.",
    question: "Who will review and approve the final work?",
    priority: 3,
  },
  {
    id: "definition_of_done",
    label: "Definition of done",
    description: "How both sides will know the project is finished.",
    question: "What does \"done\" look like for this project? How will we know it is finished?",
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
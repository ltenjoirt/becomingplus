// ─────────────────────────────────────────────────────────────────────────────
// Before+ core content areas — the nine dimensions of personal preparation.
//
// This is the product's spine. Every lesson, reflection, challenge, check-in
// question, and journey should declare which area it belongs to, so that a
// user's answers across the whole app can later roll up into a single
// Marriage Readiness picture.
//
// That roll-up is NOT built yet (Phase 2 establishes the foundation only).
// What exists here is the vocabulary: a stable id per area, the prompts that
// define what each area is actually asking, and helpers to look them up.
//
// Every area is answerable by ONE person who is not dating anyone. If a future
// feature can only be completed with a partner, it does not belong in an area.
// ─────────────────────────────────────────────────────────────────────────────

export type CoreAreaId =
  | "faith"
  | "know_yourself"
  | "communication"
  | "conflict"
  | "money"
  | "love_intimacy"
  | "family_background"
  | "future"
  | "becoming";

export type CoreArea = {
  id:    CoreAreaId;
  title: string;
  /** One line, shown under the title. Speaks to the individual. */
  blurb: string;
  /** The question this area exists to help the user answer. */
  question: string;
  /** Ionicons name — matches the icon set already used across the app. */
  icon:  string;
  /** Accent colour, drawn from the existing palette. */
  tint:  string;
  /** What this area covers. Drives future content tagging and the readiness profile. */
  covers: string[];
};

export const CORE_AREAS: CoreArea[] = [
  {
    id: "faith",
    title: "Faith",
    blurb: "Growing your relationship with God and the role faith will have in your future marriage.",
    question: "What do I actually believe, and how will it shape my marriage?",
    icon: "book-outline",
    tint: "#567276",
    covers: ["prayer", "scripture", "convictions", "spiritual habits", "shared faith expectations", "purity"],
  },
  {
    id: "know_yourself",
    title: "Know Yourself",
    blurb: "Identity, personality, habits, strengths, weaknesses, and personal responsibility.",
    question: "Who am I, honestly — including the parts I avoid looking at?",
    icon: "person-outline",
    tint: "#5D6798",
    covers: ["identity", "personality", "strengths", "weaknesses", "emotional awareness",
             "past experiences", "personal responsibility", "habits"],
  },
  {
    id: "communication",
    title: "Communication",
    blurb: "Listening, expressing needs, difficult conversations, honesty, and vulnerability.",
    question: "Can I say what I mean and hear what I'd rather not?",
    icon: "chatbubbles-outline",
    tint: "#597791",
    covers: ["listening", "expressing needs", "difficult conversations", "honesty",
             "vulnerability", "assumptions"],
  },
  {
    id: "conflict",
    title: "Conflict",
    blurb: "Conflict styles, emotional regulation, forgiveness, repair, and compromise.",
    question: "What do I do when things go wrong — and is it working?",
    icon: "git-compare-outline",
    tint: "#517585",
    covers: ["conflict style", "emotional regulation", "forgiveness", "repair",
             "compromise", "disagreement", "apology"],
  },
  {
    id: "money",
    title: "Money",
    blurb: "Budgeting, debt, spending habits, saving, generosity, and combining finances someday.",
    question: "Would I want to marry someone who handles money the way I do?",
    icon: "wallet-outline",
    tint: "#3F67AB",
    covers: ["budgeting", "debt", "spending habits", "saving", "financial expectations",
             "generosity", "combining finances"],
  },
  {
    id: "love_intimacy",
    title: "Love & Intimacy",
    blurb: "Love languages, affection, emotional intimacy, expectations, boundaries, and sex.",
    question: "What do I believe about love, and where did I learn it?",
    icon: "heart-outline",
    tint: "#67718E",
    covers: ["love languages", "affection", "emotional intimacy", "expectations",
             "boundaries", "sex", "healthy views of intimacy"],
  },
  {
    id: "family_background",
    title: "Family & Background",
    blurb: "Upbringing, traditions, childhood, learned behaviours, and extended-family expectations.",
    question: "What did my family teach me that I haven't chosen for myself yet?",
    icon: "home-outline",
    tint: "#4A6E96",
    covers: ["upbringing", "traditions", "childhood experiences", "learned behaviours",
             "family boundaries", "extended family expectations"],
  },
  {
    id: "future",
    title: "Future",
    blurb: "Marriage expectations, children, career, lifestyle, goals, and long-term vision.",
    question: "What am I actually building toward?",
    icon: "telescope-outline",
    tint: "#4E757E",
    covers: ["marriage expectations", "children", "parenting", "career", "lifestyle",
             "where to live", "goals", "responsibilities", "long-term vision"],
  },
  {
    id: "becoming",
    title: "Becoming",
    blurb: "The through-line: the person you are turning into while you wait.",
    question: "What kind of spouse am I becoming?",
    icon: "sparkles-outline",
    tint: "#55778B",
    covers: ["character", "growth", "consistency", "self-discipline", "readiness"],
  },
];

/** The area every other area eventually rolls up into. */
export const BECOMING_AREA_ID: CoreAreaId = "becoming";

export const CORE_AREA_IDS: CoreAreaId[] = CORE_AREAS.map(a => a.id);

export function coreArea(id: CoreAreaId): CoreArea | undefined {
  return CORE_AREAS.find(a => a.id === id);
}

export function isCoreAreaId(v: string): v is CoreAreaId {
  return CORE_AREA_IDS.includes(v as CoreAreaId);
}

/**
 * Tag applied to any piece of Before+ content so it can be attributed to an
 * area later. Deliberately minimal — Phase 3+ decides what else content needs.
 */
export type AreaTagged = { area: CoreAreaId };

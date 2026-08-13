// ─────────────────────────────────────────────────────────────────────────────
// Journey catalog — the Explore library.
//
// ONE source of truth for every journey a couple can browse and start from the
// Grow tab. Each entry powers both the Explore row (icon / title / one-line
// blurb / chevron) and the journey detail screen (overview / duration / daily
// commitment / benefits / preview / Start Journey).
//
// `start` describes how "Start Journey" launches it — every path funnels back
// through the existing start flow in app/grow-together-category.tsx so the
// one-active-journey gate (lib/journeys.ts) and each journey's own setup are
// reused, never duplicated:
//   • marriageTopic — start that exact Marriage Journey topic (?startTopic=…)
//   • categoryFocus — open a category option's setup (?category=…&focus=…)
//   • route         — a standalone experience that isn't a grow_together
//                     challenge (e.g. Fitness lives at /fitness)
//
// Adding a journey = one more entry here; the Explore list and detail screen
// pick it up automatically.
// ─────────────────────────────────────────────────────────────────────────────

import type { LifeCategory } from "./../lib/growTogetherCategories";
import { MARRIAGE_TOPICS, MARRIAGE_JOURNEY_TOTAL_DAYS, MarriageTopic } from "./marriagePrepTopics";

export type JourneyStart =
  | { kind: "marriageTopic"; topic: MarriageTopic }
  | { kind: "categoryFocus"; category: LifeCategory; focus: string }
  | { kind: "route"; route: string };

export type JourneyCatalogEntry = {
  id:              string;
  title:           string;
  blurb:           string;        // one sentence, shown in the Explore row
  icon:            string;        // Ionicons name
  category:        LifeCategory;  // drives the accent tint + grouping
  overview:        string;
  duration:        string;
  dailyCommitment: string;
  benefits:        string[];
  preview:         string[];      // a taste of what the journey covers
  start:           JourneyStart;
};

// ── Marriage Journey topics (7-day guided courses) ───────────────────────────
// Per-topic detail content, keyed by topic id. Title / blurb / icon are reused
// from MARRIAGE_TOPICS so they never drift.
const MARRIAGE_DETAIL: Record<MarriageTopic, { overview: string; benefits: string[]; preview: string[] }> = {
  communication: {
    overview: "A week of short, guided lessons and exercises to help you speak and listen with intention — so you feel truly heard by each other.",
    benefits: ["Fewer misunderstandings", "Calmer, clearer conversations", "A shared language for hard topics"],
    preview: ["Day 1 · Listening to understand", "Day 3 · Saying the hard thing kindly", "Day 6 · Weekly check-in ritual"],
  },
  trust: {
    overview: "Rebuild and deepen the security between you with daily practices in honesty, reliability, and follow-through.",
    benefits: ["More safety and openness", "Consistency you can count on", "Space to be fully yourselves"],
    preview: ["Day 1 · What trust means to us", "Day 4 · Keeping small promises", "Day 7 · A trust we're rebuilding"],
  },
  conflict_resolution: {
    overview: "Learn to move through disagreements as teammates, not opponents — with tools to stay calm, fair, and connected.",
    benefits: ["Fights that resolve, not linger", "A fair-fight framework", "Repair after rupture"],
    preview: ["Day 2 · Your conflict styles", "Day 4 · The 20-minute pause", "Day 6 · Repair attempts"],
  },
  forgiveness: {
    overview: "A gentle path to release resentment and choose grace — for old hurts and everyday friction alike.",
    benefits: ["Lighter emotional load", "Freedom from keeping score", "A softer, warmer bond"],
    preview: ["Day 1 · What we're still carrying", "Day 3 · Apology and amends", "Day 7 · Choosing grace daily"],
  },
  intimacy: {
    overview: "Deepen your emotional and physical closeness with daily prompts that rebuild connection, affection, and desire.",
    benefits: ["More closeness and warmth", "Honest talk about needs", "Everyday affection habits"],
    preview: ["Day 2 · What makes us feel close", "Day 4 · Speaking desire kindly", "Day 6 · A weekly closeness ritual"],
  },
  parenting: {
    overview: "Lead your family as a united team — align on values, discipline, and support so you parent from the same page.",
    benefits: ["A united front", "Shared values and rules", "Support instead of second-guessing"],
    preview: ["Day 1 · Our shared values", "Day 3 · The same page on discipline", "Day 6 · Protecting us as a couple"],
  },
  finances: {
    overview: "Align your values and habits around money — from spending styles to shared goals — without the tension.",
    benefits: ["Money talks without fights", "Shared goals and a plan", "Understanding each other's money story"],
    preview: ["Day 2 · Your money stories", "Day 4 · A budget you both own", "Day 7 · Our next money goal"],
  },
  expectations: {
    overview: "Surface the unspoken expectations you each carry — about roles, time, and love — and gently align them.",
    benefits: ["Fewer silent letdowns", "Clear, shared expectations", "Roles that feel fair"],
    preview: ["Day 1 · Unspoken expectations", "Day 3 · Fair division of labor", "Day 6 · What we each need"],
  },
  serving: {
    overview: "Practice selfless love in daily life — small acts of service that make each other feel cherished.",
    benefits: ["Feeling seen and cared for", "A giving, generous rhythm", "Love shown, not just said"],
    preview: ["Day 1 · How you feel loved", "Day 4 · A secret act of service", "Day 7 · Serving as a habit"],
  },
};

const marriageEntries: JourneyCatalogEntry[] = MARRIAGE_TOPICS.map(t => ({
  id:              `marriage-${t.id}`,
  title:           t.label,
  blurb:           t.description,
  icon:            t.icon,
  category:        "Marriage" as LifeCategory,
  overview:        MARRIAGE_DETAIL[t.id].overview,
  duration:        `${MARRIAGE_JOURNEY_TOTAL_DAYS} days`,
  dailyCommitment: "5–10 min/day",
  benefits:        MARRIAGE_DETAIL[t.id].benefits,
  preview:         MARRIAGE_DETAIL[t.id].preview,
  start:           { kind: "marriageTopic", topic: t.id },
}));

// ── Everything else (habits, quests, tools) ──────────────────────────────────
const otherEntries: JourneyCatalogEntry[] = [
  {
    id: "devotional", title: "Daily Devotional", blurb: "Read scripture together, one day at a time.",
    icon: "book-outline", category: "Faith",
    overview: "A shared daily devotional — a few minutes in scripture together, with reflection prompts to talk about what it stirs up.",
    duration: "Ongoing", dailyCommitment: "5 min/day",
    benefits: ["A shared spiritual rhythm", "Meaningful daily conversation", "Grow closer to God, together"],
    preview: ["Today's passage + reflection", "A question to discuss", "Track your streak together"],
    start: { kind: "categoryFocus", category: "Faith", focus: "devotional" },
  },
  {
    id: "gratitude", title: "Gratitude Journey", blurb: "Share what you're thankful for, every day.",
    icon: "sunny-outline", category: "Faith",
    overview: "A daily gratitude journal you keep together — each of you names one thing you're thankful for, revealed to each other.",
    duration: "Ongoing", dailyCommitment: "1 min/day",
    benefits: ["A more positive daily mindset", "See what fills your partner's heart", "A gentle daily connection point"],
    preview: ["Add today's gratitude", "See your partner's once you've both shared", "Build a shared streak"],
    start: { kind: "categoryFocus", category: "Faith", focus: "gratitude" },
  },
  {
    id: "datenight", title: "Date Night Quest", blurb: "Intentional time together, on repeat.",
    icon: "wine-outline", category: "Date Night",
    overview: "A recurring quest that keeps intentional dates on the calendar — pick your rhythm, budget, and style, and Becoming+ keeps the ideas coming.",
    duration: "Ongoing", dailyCommitment: "One date per cycle",
    benefits: ["Dates that actually happen", "Fresh ideas, no planning fatigue", "Protected time for just the two of you"],
    preview: ["Choose your date rhythm", "Get matched date ideas", "Log each date and build a streak"],
    start: { kind: "categoryFocus", category: "Date Night", focus: "datenight" },
  },
  {
    id: "fitness", title: "Fitness", blurb: "Build healthy habits together, side by side.",
    icon: "barbell-outline", category: "Fitness",
    overview: "A personalized workout plan for the two of you, with daily workouts, a shared streak, partner comparison, and step tracking through Apple Health.",
    duration: "Ongoing", dailyCommitment: "20–40 min/session",
    benefits: ["Stay accountable together", "A plan tailored to your goals", "Celebrate streaks and wins as a team"],
    preview: ["Today's guided workout", "Weekly streak + partner comparison", "Step tracking via Apple Health"],
    start: { kind: "route", route: "/fitness" },
  },
  {
    id: "home", title: "Home Project", blurb: "Tackle your next home project as a team.",
    icon: "construct-outline", category: "Home",
    overview: "Describe a project and Becoming+ builds a phased, step-by-step roadmap you can work through together — checking off tasks as you go.",
    duration: "Varies", dailyCommitment: "Your pace",
    benefits: ["A clear plan, not overwhelm", "Shared ownership of the work", "Visible progress you both see"],
    preview: ["Name your project", "Get an AI-built task roadmap", "Check off tasks together"],
    start: { kind: "categoryFocus", category: "Home", focus: "home" },
  },
  {
    id: "custom", title: "Build Your Own Journey", blurb: "Your own journey, your way.",
    icon: "sparkles-outline", category: "Custom",
    overview: "Create a custom shared journey around anything you want to build together — name it, set a goal, and log progress side by side.",
    duration: "You choose", dailyCommitment: "Your pace",
    benefits: ["Grow in whatever matters most", "A shared goal and tracker", "Total flexibility"],
    preview: ["Name your journey", "Set a session goal", "Log progress together"],
    start: { kind: "categoryFocus", category: "Custom", focus: "custom_gt" },
  },
];

export const JOURNEY_CATALOG: JourneyCatalogEntry[] = [...otherEntries, ...marriageEntries];

export function getJourneyById(id?: string): JourneyCatalogEntry | undefined {
  return JOURNEY_CATALOG.find(j => j.id === id);
}

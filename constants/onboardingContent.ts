// ─────────────────────────────────────────────────────────────────────────────
// Before+ onboarding content — every question, option, and piece of copy.
//
// Kept out of the screen so the flow file stays about behaviour, and so the
// wording can be revised without touching layout or navigation logic.
//
// Two rules hold for everything in here:
//   1. It must make complete sense to someone who is entirely single. No
//      question assumes a partner, and no answer unlocks partner functionality.
//   2. Growth areas map 1:1 onto the nine core areas from constants/coreAreas —
//      that is the tie between what a user says they want and how content will
//      later be attributed to them.
// ─────────────────────────────────────────────────────────────────────────────

import type { CoreAreaId } from "./coreAreas";

// ── Screen 2 — what should we call you? ──────────────────────────────────────
// The one free-text field in the flow, and deliberately the smallest possible
// one: a first name, nothing else. No last name, birthday, address, phone, or
// gender — none of it is needed to personalise a preparation journey.
export const FIRST_NAME_MAX = 40;

/**
 * Best first-name guess from an authenticated account's display name, used to
 * PREFILL the field (never to skip the question — the user can always edit it).
 * Apple and email sign-up may supply a full name; only the first token is a
 * first name, and anything else would be presumptuous.
 */
export function firstNameFromDisplayName(displayName?: string | null): string {
  const first = (displayName ?? "").trim().split(/\s+/)[0] ?? "";
  return first.slice(0, FIRST_NAME_MAX);
}

// ── Screen 3 — where are you right now? ──────────────────────────────────────
// PERSONALIZATION ONLY. Nothing downstream may branch on this to introduce a
// second user; it exists to shape tone and content emphasis, nothing else.
export type RelationshipStage =
  | "single" | "dating" | "serious" | "engaged" | "prefer_not_to_say";

export const RELATIONSHIP_STAGES: { id: RelationshipStage; label: string }[] = [
  { id: "single",             label: "Single" },
  { id: "dating",             label: "Dating" },
  { id: "serious",            label: "In a serious relationship" },
  { id: "engaged",            label: "Engaged" },
  { id: "prefer_not_to_say",  label: "Prefer not to say" },
];

/**
 * Map the onboarding stage onto the coarser `relationshipType` that existing
 * content personalization already keys off (lib/relationshipContent's
 * effectiveRelStatus, and the Faith Journey track).
 *
 * This is one-way and purely about which CONTENT SET to show. It never grants
 * partner functionality: "engaged" changes the emphasis of what a person reads,
 * not whether a second account exists.
 */
export function relationshipTypeForStage(
  stage: RelationshipStage | null | undefined,
): "single" | "dating" | "engaged" | "solo" {
  switch (stage) {
    case "single":  return "single";
    case "dating":  return "dating";
    case "serious": return "dating";   // same preparation content as dating
    case "engaged": return "engaged";
    default:        return "solo";     // prefer-not-to-say / unset → broadest set
  }
}

// ── Screen 3 — what brought you here? (multi-select) ─────────────────────────
export type BeforePlusReason =
  | "prepare_for_marriage" | "grow_personally" | "strengthen_faith"
  | "understand_myself" | "healthier_relationships" | "break_patterns"
  | "better_future_spouse" | "exploring";

export const BEFORE_PLUS_REASONS: { id: BeforePlusReason; label: string }[] = [
  { id: "prepare_for_marriage",    label: "I want to prepare for marriage" },
  { id: "grow_personally",         label: "I want to grow personally" },
  { id: "strengthen_faith",        label: "I want to strengthen my faith" },
  { id: "understand_myself",       label: "I want to understand myself better" },
  { id: "healthier_relationships", label: "I want healthier future relationships" },
  { id: "break_patterns",          label: "I want to break unhealthy patterns" },
  { id: "better_future_spouse",    label: "I want to become a better future spouse" },
  { id: "exploring",               label: "I'm just exploring" },
];

// ── Screen 4 — where would you most like to grow? (multi-select) ─────────────
// Ids ARE CoreAreaId values, deliberately: a user's stated growth areas and the
// app's content taxonomy are the same vocabulary, so nothing has to be mapped
// between them later.
export const GROWTH_AREA_OPTIONS: { id: CoreAreaId; label: string }[] = [
  { id: "faith",              label: "Faith" },
  { id: "know_yourself",      label: "Knowing Myself" },
  { id: "communication",      label: "Communication" },
  { id: "conflict",           label: "Handling Conflict" },
  { id: "money",              label: "Money" },
  { id: "love_intimacy",      label: "Love & Intimacy" },
  { id: "family_background",  label: "Family & Background" },
  { id: "future",             label: "Future Goals" },
  { id: "becoming",           label: "Personal Growth" },
];

// ── Screen 5 — what matters most in a future marriage? (pick up to 3) ────────
export type MarriageValue =
  | "shared_faith" | "trust" | "communication" | "friendship" | "loyalty"
  | "emotional_safety" | "financial_stability" | "healthy_conflict"
  | "family" | "intimacy" | "shared_goals" | "fun";

export const MAX_MARRIAGE_VALUES = 3;

export const FUTURE_MARRIAGE_VALUES: { id: MarriageValue; label: string }[] = [
  { id: "shared_faith",        label: "Shared faith" },
  { id: "trust",               label: "Trust" },
  { id: "communication",       label: "Communication" },
  { id: "friendship",          label: "Friendship" },
  { id: "loyalty",             label: "Loyalty" },
  { id: "emotional_safety",    label: "Emotional safety" },
  { id: "financial_stability", label: "Financial stability" },
  { id: "healthy_conflict",    label: "Healthy conflict" },
  { id: "family",              label: "Family" },
  { id: "intimacy",            label: "Intimacy" },
  { id: "shared_goals",        label: "Shared goals" },
  { id: "fun",                 label: "Fun & adventure" },
];

// ── Screen 6 — how prepared do you feel today? ───────────────────────────────
// The user's OWN perception. This is never shown as a Before+ readiness score,
// and nothing computes from it — it is stored so a future assessment can be
// compared against where they thought they were on day one.
export const READINESS_SCALE: { value: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { value: 1, label: "Not prepared yet" },
  { value: 2, label: "A little prepared" },
  { value: 3, label: "Somewhat prepared" },
  { value: 4, label: "Mostly prepared" },
  { value: 5, label: "Very prepared" },
];

// ── Screen 7 — faith personalization ─────────────────────────────────────────
// Deliberately NOT a denomination question and never a theological assessment.
// It decides how prominently devotionals, Scripture and prayer appear later.
export type FaithPreference = "yes" | "sometimes" | "no";

export const FAITH_OPTIONS: { id: FaithPreference; label: string; sub: string }[] = [
  { id: "yes",       label: "Yes",       sub: "Make faith part of my journey" },
  { id: "sometimes", label: "Sometimes", sub: "Include it when it's relevant" },
  { id: "no",        label: "No",        sub: "Keep my journey focused elsewhere" },
];

/** True when faith content should appear at all. */
export function faithEnabled(p?: FaithPreference | null): boolean {
  return p === "yes" || p === "sometimes";
}

/** True only when faith should lead — the difference between "yes" and "sometimes". */
export function faithProminent(p?: FaithPreference | null): boolean {
  return p === "yes";
}

// ── Static copy ──────────────────────────────────────────────────────────────
export const ONBOARDING_COPY = {
  welcome: {
    brand:    "Before+",
    headline: "Prepare for marriage before marriage.",
    body:
      "Marriage preparation shouldn't start after you find someone.\n\n" +
      "Before+ helps you understand yourself, strengthen the areas that matter, " +
      "and intentionally prepare for the relationship you hope to build someday.",
    cta:      "Get Started",
  },
  name: {
    question: "What should we call you?",
    sub:      "We'll use this to make your Before+ journey feel more personal.",
    placeholder: "First name",
  },
  stage: {
    question: "Where are you right now?",
    sub:      "This only shapes what we show you. Before+ works the same either way.",
  },
  reasons: {
    question: "What brought you to Before+?",
    sub:      "Choose as many as you like.",
  },
  growth: {
    question: "Where would you most like to grow?",
    sub:      "Choose as many as you like. You can change this later.",
  },
  values: {
    question: "When you think about your future marriage, what matters most to you?",
    sub:      `Choose up to ${MAX_MARRIAGE_VALUES}.`,
  },
  readiness: {
    question: "How prepared do you feel for marriage today?",
    sub:      "There's no wrong answer. This is just where you're starting from.",
  },
  faith: {
    question: "Would you like faith to be part of your Before+ journey?",
    sub:      "You can change this any time.",
  },
  commitment: {
    headline: "You're not waiting to become ready.",
    body:
      "Every lesson, reflection, challenge, and decision you make here is an " +
      "opportunity to become more intentional about the person you bring into " +
      "your future marriage.",
    question: "What kind of spouse am I becoming?",
    cta:      "Start My Journey",
  },
} as const;

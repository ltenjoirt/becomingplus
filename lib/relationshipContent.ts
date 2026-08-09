// ─────────────────────────────────────────────────────────────────────────────
// Relationship-status personalization — the single source of truth for how Grow
// content changes for someone who is Single vs Dating vs Engaged.
//
// Every set is written for ONE person preparing themselves. Nothing here assumes
// a partner is present, reading along, or has an account. Relationship status
// comes from onboarding (UserContext.relationshipType); nothing new is collected
// here. `effectiveRelStatus` normalizes the broader RelationshipType down to the
// three the Grow experience personalizes for, defaulting to "single" (the
// broadest preparation-focused set).
//
// Navigation is identical across statuses — ONLY the content (journey names +
// emphasis) changes. Consumed by the Grow tab now (the recommended flagship
// journey) and by the category screens in later phases (Relationships / Faith).
// Nothing is hardcoded at the call site — screens read from here.
// ─────────────────────────────────────────────────────────────────────────────

import type { RelationshipType } from "../context/UserContext";

export type RelStatus = "single" | "dating" | "engaged";

export function effectiveRelStatus(t?: RelationshipType | null): RelStatus {
  if (t === "dating" || t === "engaged" || t === "single") return t;
  // solo / other / unset → the broad self-preparation set.
  return "single";
}

export type FlagshipJourney = { title: string; blurb: string };

export type RelContent = {
  // The primary recommended relationship journey for this status. Dating gets
  // "Preparing for Marriage"; Married gets "Marriage Foundations" — never both.
  flagship: FlagshipJourney;
  // Faith content emphasis (Phase 4 — Faith category personalization).
  faithEmphasis: string[];
  // Relationships category topics (Phase 3). The status-specific flagship is
  // spliced in (Dating → Preparing for Marriage, Married → Marriage Foundations)
  // so the two are never both shown.
  relationshipTopics: string[];
};

export const RELATIONSHIP_CONTENT: Record<RelStatus, RelContent> = {
  single: {
    flagship: {
      title: "Becoming Ready",
      blurb: "Do the work now — character, clarity, and healing — so you're ready when it matters.",
    },
    faithEmphasis: [
      "Identity in Christ", "Contentment While Waiting", "Purity",
      "Healing from the Past", "Becoming the Right Person",
    ],
    relationshipTopics: [
      "Knowing Yourself", "Emotional Maturity", "Boundaries", "Standards & Expectations",
      "Family & Background", "Financial Readiness", "Becoming Ready",
    ],
  },
  dating: {
    flagship: {
      title: "Preparing for Marriage",
      blurb: "Build a Christ-centered foundation for the marriage you're moving toward.",
    },
    faithEmphasis: [
      "Christ-Centered Dating", "Communication", "Trust", "Purity",
      "Building Healthy Habits", "Preparing for Marriage",
    ],
    relationshipTopics: [
      "Communication", "Conflict Resolution", "Trust", "Love Languages", "Preparing for Marriage",
    ],
  },
  engaged: {
    flagship: {
      title: "Marriage Preparation",
      blurb: "Get ready for marriage together — money, expectations, conflict, and rhythms.",
    },
    faithEmphasis: [
      "Marriage Preparation", "Communication", "Expectations", "Building Your Future Together",
    ],
    relationshipTopics: [
      "Marriage Preparation", "Finances Before Marriage", "Expectations",
      "Conflict", "Communication", "Building Rhythms",
    ],
  },
};

export function relContentFor(t?: RelationshipType | null): RelContent {
  return RELATIONSHIP_CONTENT[effectiveRelStatus(t)];
}

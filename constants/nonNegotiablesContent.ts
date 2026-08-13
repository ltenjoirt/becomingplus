// ─────────────────────────────────────────────────────────────────────────────
// My Non-Negotiables — content.
//
// Separate from My Standards on purpose. My Standards teaches the whole
// spectrum (preference → value → conviction → boundary → dealbreaker). This is
// the narrow, deliberate end of it: the short list a person decides BEFORE
// attraction and attachment make the deciding harder.
//
// Two rules govern everything here:
//
//   1. Before+ never decides anyone's non-negotiables. Examples are labelled as
//      examples, and the list belongs to the user.
//   2. Safety is not compatibility. Abuse, coercion, stalking, and threats are
//      never presented as items on a preference list — see SAFETY_* below.
//
// Pure data. Logic lives in lib/nonNegotiables.ts.
// ─────────────────────────────────────────────────────────────────────────────

export type NonNegotiableCategoryId =
  | "faith" | "character" | "purity" | "family" | "children" | "money"
  | "lifestyle" | "communication" | "conflict" | "boundaries" | "health"
  | "substances" | "career" | "future" | "other";

export const NN_CATEGORIES: {
  id: NonNegotiableCategoryId; label: string; icon: string; color: string;
}[] = [
  { id: "faith",         label: "Faith",         icon: "book",           color: "#8B5CF6" },
  { id: "character",     label: "Character",     icon: "ribbon",         color: "#2E9E7A" },
  { id: "purity",        label: "Purity",        icon: "shield",         color: "#6366F1" },
  { id: "family",        label: "Family",        icon: "home",           color: "#EC4899" },
  { id: "children",      label: "Children",      icon: "happy",          color: "#F0427A" },
  { id: "money",         label: "Money",         icon: "wallet",         color: "#0EA5A5" },
  { id: "lifestyle",     label: "Lifestyle",     icon: "sunny",          color: "#F97316" },
  { id: "communication", label: "Communication", icon: "chatbubbles",    color: "#3B82F6" },
  { id: "conflict",      label: "Conflict",      icon: "flash",          color: "#EAB308" },
  { id: "boundaries",    label: "Boundaries",    icon: "hand-left",      color: "#E0417A" },
  { id: "health",        label: "Health",        icon: "fitness",        color: "#22A45D" },
  { id: "substances",    label: "Substance use", icon: "warning",        color: "#DC2626" },
  { id: "career",        label: "Career",        icon: "briefcase",      color: "#A855F7" },
  { id: "future",        label: "Future",        icon: "flag",           color: "#FF8A3D" },
  { id: "other",         label: "Other",         icon: "ellipse",        color: "#64748B" },
];

// ── First-time education ─────────────────────────────────────────────────────

export const NN_TITLE = "My Non-Negotiables";

export const NN_EDUCATION = {
  lead: "A non-negotiable isn't simply something you prefer.",
  body: "It's a conviction, value, boundary, or life direction that you believe must be present — or absent — for you to continue toward marriage with someone.",
  caution: "Be careful not to turn every preference into a requirement. A long list isn't a high standard; it's usually an unexamined one.",
  cta: "Define My Non-Negotiables",
};

export const NN_EMPTY = {
  title: NN_TITLE,
  body:  "Decide what truly matters before emotions make the decision for you.",
  cta:   "Define Mine",
};

/** Shown once the list is getting long. Gentle, never a block. */
export const NN_KEEP_INTENTIONAL =
  "Keep this list intentional. Not everything important has to be non-negotiable.";

/** The list length at which the note above starts appearing. */
export const NN_SOFT_CAP = 7;

// ── Examples ─────────────────────────────────────────────────────────────────
// Labelled EXAMPLES everywhere they appear. Tapping one prefills the text so it
// can be edited — it is never adopted as-is without the user's involvement.

export const NN_EXAMPLES_LABEL = "Examples — not a recommended list";
export const NN_EXAMPLES_NOTE =
  "These are here to help you think, not to tell you what your list should be. Tap one to start from it, then make it yours.";

export const NN_EXAMPLES: { text: string; category: NonNegotiableCategoryId }[] = [
  { text: "Shares my core faith convictions.",                    category: "faith" },
  { text: "Is actively growing in their faith, not just claiming it.", category: "faith" },
  { text: "Wants children.",                                      category: "children" },
  { text: "Respects my physical and sexual boundaries.",          category: "boundaries" },
  { text: "Is honest even when the truth is uncomfortable.",      category: "character" },
  { text: "Does not use recreational drugs.",                     category: "substances" },
  { text: "Is willing to communicate through conflict.",          category: "conflict" },
  { text: "Is financially honest.",                               category: "money" },
  { text: "Takes responsibility rather than assigning blame.",    category: "character" },
  { text: "Is willing to go to counselling if we need it.",       category: "communication" },
  { text: "Wants marriage, not an indefinite relationship.",      category: "future" },
  { text: "Treats their own family with respect.",                category: "family" },
];

// ── Non-negotiable or preference? ────────────────────────────────────────────
// The challenge shown when something is added. Neither answer is wrong, and
// the copy must not shame either one.

export const NN_CHALLENGE = {
  heading:  "Is this truly a non-negotiable?",
  preference:      "PREFERENCE",
  preferenceBody:  "\"I'd really like this.\"",
  nonNegotiable:      "NON-NEGOTIABLE",
  nonNegotiableBody:  "\"I believe compromising on this would violate an important conviction, boundary, or life direction.\"",
  test: "If an otherwise healthy person didn't meet this, would I genuinely walk away?",
  yes:      "Yes — keep as a non-negotiable",
  notSure:  "I'm not sure",
  no:       "No",
  notSureNote: "Moved to My Standards, where you can sit with it.",
  noNote:      "Saved as a preference. That's a real answer, not a lesser one.",
};

// ── Why does this matter? ────────────────────────────────────────────────────

export const NN_WHY_PROMPT = "Why this matters to me";
export const NN_WHY_HINT =
  "Optional, but worth doing. A requirement you can't explain is usually one you haven't examined.";
export const NN_WHY_PLACEHOLDER =
  "e.g. My relationship with God shapes how I want to live, raise children, handle money, and approach marriage.";

// ── The mirror ───────────────────────────────────────────────────────────────

export const NN_MIRROR_HEADING = "Am I holding myself to this too?";
export const NN_MIRROR_NOTE =
  "Don't only build a list of who someone else needs to become. Look at who you're becoming.";

// ── Safety ───────────────────────────────────────────────────────────────────
// §9. These are NOT compatibility preferences and are never stored as list
// items. They get their own panel, their own framing, and no scoring.

export const SAFETY_HEADING = "Some things aren't preferences";

export const SAFETY_BODY =
  "The list below isn't about compatibility, and it doesn't belong on a list you weigh against someone's good qualities. These are safety concerns. They don't require a pattern, a second opinion, or a reason that would satisfy anyone else.";

export const SAFETY_ITEMS = [
  "Physical violence, or the threat of it",
  "Sexual coercion, or pressure that doesn't stop when you say no",
  "Threats — toward you, themselves, or anyone else",
  "Stalking, tracking, or monitoring where you are",
  "Controlling your money, your movement, or who you see",
];

export const SAFETY_CLOSING =
  "If any of this is happening, it isn't a compatibility question and it isn't yours to fix. Talk to someone you trust outside the relationship.";

/**
 * Words that suggest someone is writing a safety concern into their list. Used
 * only to SURFACE the safety framing alongside what they wrote — never to
 * block, rewrite, or reject their entry.
 */
export const SAFETY_KEYWORDS = [
  "abuse", "abusive", "violent", "violence", "hits", "hitting", "hit me",
  "threat", "threaten", "coerce", "coercion", "stalk", "controlling",
  "control me", "assault", "force",
];

export const SAFETY_INLINE_NOTE =
  "What you've written sounds like a safety issue rather than a compatibility one. It's fine to keep it on your list — but it belongs in a different category than the rest, and it doesn't need to earn its place there.";

// ── Review ───────────────────────────────────────────────────────────────────

export const NN_REVIEW_INTRO =
  "Revisit these whenever you want. Change them, remove them, or move one to your standards — deciding something isn't a non-negotiable after all is progress, not failure.";

// ── Before We Get Serious connection (§8) ────────────────────────────────────

export const NN_SERIOUS_HEADING = "Before moving toward serious commitment";
export const NN_SERIOUS_BODY =
  "Revisit the things you decided mattered most, back when it was easier to think clearly.";
/**
 * Deliberately does NOT evaluate anyone. The user reads their own list and
 * draws their own conclusion; Before+ makes no judgement about another person.
 */
export const NN_SERIOUS_NOTE =
  "Becoming+ won't tell you whether someone meets these. That's yours to decide.";

// ── Future connection (§12) ──────────────────────────────────────────────────
// The record keeps the ORIGINAL wording and the date it was established so a
// later feature can honestly say "this is what you said, back then". No
// automated relationship judgement or alert is built here.

export const NN_ESTABLISHED_PREFIX = "When you wrote this";

export const NN_TEXT_MAX = 160;
export const NN_WHY_MAX  = 800;

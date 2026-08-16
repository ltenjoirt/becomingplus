import type { BecomingAreaId } from "./becomingAreas";

// ─────────────────────────────────────────────────────────────────────────────
// Becoming+ onboarding — all of its words, in one place.
//
// The copy lives here rather than in the screen so the flow can be reordered,
// reworded or tested without touching the pager, and so the whole argument the
// onboarding makes can be read in one sitting.
//
// It is not a feature tour. It makes ONE claim — your days are shaping who you
// become — and then teaches ONE loop:
//
//   BECOME → RECEIVE → CARRY → LIVE → REFLECT → repeat
//
// Screens 4–8 are that loop, one stage at a time, each shown by example rather
// than described. The user chooses WHO at BECOME and Becoming+ builds the rest
// around it, which is the whole model and the reason BECOME comes first.
// ─────────────────────────────────────────────────────────────────────────────

export type OnboardingStepId =
  | "welcome" | "name" | "idea" | "system"
  | "become" | "receive" | "carry" | "live" | "reflect"
  | "calendar" | "reflectionTime" | "ready";

export const ONBOARDING_STEPS: OnboardingStepId[] = [
  // "name" sits second, right after the welcome: it is the only thing the app
  // asks the user to TYPE, and asking it before the tour means every screen
  // after it — and the whole daily loop — can greet them by name.
  "welcome", "name", "idea", "system",
  "become", "receive", "carry", "live", "reflect",
  // "personalize" was removed: it asked what the user wanted to become
  // better at, which the daily "Who do you need to be today?" screen now asks
  // directly and per-day. See FOCUS_OPTIONS below, which survives for the
  // stored answers of users who went through the old flow.
  "calendar", "reflectionTime", "ready",
];

export const TOTAL_ONBOARDING_STEPS = ONBOARDING_STEPS.length;

/**
 * "What should we call you?" — asked once, then never again.
 *
 * Lives here as data so the onboarding step and the one-time gate for existing
 * users (see lib/startupRouting) cannot drift apart in wording.
 */
export const NAME_COPY = {
  title:       "What should we call you?",
  lead:        "We'll use this to make Becoming+ feel a little more personal.",
  placeholder: "First name",
  cta:         "Continue",
  /** Long enough for any real first name, short enough to fit a greeting. */
  maxLength:   24,
} as const;

/**
 * The stored form of whatever was typed.
 *
 * FIRST NAME ONLY, deliberately: the brief asks for one and the greeting has
 * room for one, so "Andrew McKenzie" is stored as "Andrew" rather than being
 * rejected or greeted in full. Collapses whitespace and keeps the first token.
 */
export function cleanFirstName(input?: string | null): string {
  return (input ?? "").trim().split(/\s+/)[0]?.slice(0, NAME_COPY.maxLength) ?? "";
}

/** Whether what has been typed is enough to continue on. */
export function isUsableFirstName(input?: string | null): boolean {
  return cleanFirstName(input).length > 0;
}


/**
 * The four stages, as introduced on screen 3 and demonstrated on 4–7.
 *
 * ONE decision, then a day built around it. BECOME is the only line written in
 * the second person for that reason — the other three are things Becoming+
 * does, which is the whole model in four lines.
 */
export const SYSTEM_STAGES: { name: string; line: string }[] = [
  { name: "BECOME",  line: "Choose who you want to practice being." },
  { name: "RECEIVE", line: "Receive Scripture connected to it." },
  { name: "CARRY",   line: "Take one truth with you." },
  { name: "LIVE",    line: "Put it into practice." },
];

/**
 * The identities offered on the demo's FIRST screen.
 *
 * Six, not ten: enough to show that the choice is real without turning the
 * tutorial into a configuration screen. Every word is one the real BECOME step
 * offers (constants/todayContent's IDENTITY_OPTIONS) — a tutorial must not
 * demonstrate a choice the app cannot honour — and every one has a full demo
 * Foundation behind it. A test holds both.
 */
export const EXAMPLE_IDENTITIES = [
  "Patient", "Present", "Honest", "Disciplined", "Courageous", "Generous",
] as const;

/** Selected when the demo opens. Every screen after it follows this word. */
export const HIGHLIGHTED_IDENTITY = "Patient";

// ── One thought, in four steps ───────────────────────────────────────────────
//
// The demo is a CHAIN, and the shape of this object is the chain:
//
//   BECOME → RECEIVE → CARRY → LIVE
//
// The user picks the identity; everything after it is looked up FROM that pick.
// Choosing Patient and Generous produce different Scripture, a different truth
// and a different action, which is the one thing these four screens exist to
// teach. Nothing is written beside anything else.
//
// ── Scripture comes from the library, by id ─────────────────────────────────
//
// `scriptureId` points at `constants/proverbs`, so the demo shows the exact
// wording the app already ships and proofreads — no verse is retyped here, and
// none can drift from the library. Proverbs throughout, matching the real flow.
//
// ── This is a DEMONSTRATION and it is fixed ─────────────────────────────────
//
// No date is consulted and no engine is called: every new user sees the same
// example whenever they install. Onboarding teaches the loop, it does not run
// one — the first real Foundation begins after BUILD TODAY'S FOUNDATION, and
// nothing on these screens is saved.
// ─────────────────────────────────────────────────────────────────────────────

export type DemoIdentity = (typeof EXAMPLE_IDENTITIES)[number];

export type DemoFoundation = {
  /** A passage id in constants/proverbs. The text is never copied here. */
  scriptureId: string;
  /** CARRY — Becoming+'s takeaway from that verse. Never shown as Scripture. */
  carry: string;
  /** LIVE — one concrete action practicing the identity and the truth. */
  action: string;
};

export const ONBOARDING_DEMO: Record<DemoIdentity, DemoFoundation> = {
  Patient: {
    scriptureId: "p011",                       // Proverbs 14:29 — slow to anger
    carry:  "I don't have to react immediately.",
    action: "The next time something frustrates you, pause for ten seconds before responding.",
  },
  Present: {
    scriptureId: "p010",                       // Proverbs 12:15 — listens to counsel
    carry:  "The person in front of me is the priority.",
    action: "Put your phone away for one whole conversation today.",
  },
  Honest: {
    scriptureId: "p020",                       // Proverbs 12:22 — lying lips
    carry:  "The truth is worth the discomfort.",
    action: "Say the true thing you have been softening — kindly, today.",
  },
  Disciplined: {
    scriptureId: "p018",                       // Proverbs 6:6 — go to the ant
    carry:  "Do it now, not when I feel like it.",
    action: "Start the thing you have been putting off, for fifteen minutes.",
  },
  Courageous: {
    // Proverbs 2:6 — wisdom comes from God. The library's honest answer for
    // courage: the verses about facing a hard thing are the ones about not
    // facing it on your own resources.
    scriptureId: "p201",
    carry:  "I don't have to figure it out on my own to take the next step.",
    action: "Take one small step toward the thing you have been avoiding.",
  },
  Generous: {
    scriptureId: "p031",                       // Proverbs 3:27 — don't withhold good
    carry:  "What is in my hands today is for someone else too.",
    action: "Do one good thing today that you could have withheld.",
  },
};

/** The identity the demo opens on, and the Foundation built around it. */
export const DEMO_DEFAULT: DemoIdentity = HIGHLIGHTED_IDENTITY;

export function demoFoundationFor(identity: string): DemoFoundation {
  return ONBOARDING_DEMO[identity as DemoIdentity] ?? ONBOARDING_DEMO[DEMO_DEFAULT];
}

/** The three reflection questions, previewed on screen 8. */
export const REFLECT_PREVIEW = [
  "Did you live the way you said you would?",
  "What stood out today?",
  "What do you want to carry into tomorrow?",
];

/**
 * What the user is trying to become better at.
 *
 * `area` is what the selection actually STEERS — the growth area Becoming+
 * already personalises against. Confidence, Communication and Patience have no
 * area of their own, so they point at the nearest one that does; the label is
 * still what the user chose, and both are stored.
 */
export type FocusOption = {
  id: string;
  label: string;
  area: BecomingAreaId | null;
};

export const FOCUS_OPTIONS: FocusOption[] = [
  { id: "faith",         label: "Faith",         area: "faith" },
  { id: "discipline",    label: "Discipline",    area: "discipline" },
  { id: "relationships", label: "Relationships", area: "relationships" },
  { id: "family",        label: "Family",        area: "family" },
  { id: "friendship",    label: "Friendship",    area: "friendship" },
  { id: "work",          label: "Work",          area: "work" },
  { id: "purpose",       label: "Purpose",       area: "purpose" },
  { id: "character",     label: "Character",     area: "character" },
  { id: "health",        label: "Health",        area: "health" },
  { id: "confidence",    label: "Confidence",    area: "character" },
  { id: "communication", label: "Communication", area: "relationships" },
  { id: "patience",      label: "Patience",      area: "character" },
  { id: "something_else", label: "Something else", area: null },
];

/** The growth areas a set of selections steers content toward. */
export function areasForFocus(selected: readonly string[]): BecomingAreaId[] {
  const out: BecomingAreaId[] = [];
  for (const id of selected) {
    const area = FOCUS_OPTIONS.find(o => o.id === id)?.area;
    if (area && !out.includes(area)) out.push(area);
  }
  return out;
}

/**
 * Whether Scripture leads for this user.
 *
 * The Becoming+ loop opens on Proverbs for everyone, so faith content stays ON
 * by default — "sometimes" rather than off. Choosing Faith as a focus is what
 * promotes it to leading. This replaces the old explicit faith question; the
 * setting is still stored and still read everywhere it was before.
 */
export function faithPreferenceFor(selected: readonly string[]): "yes" | "sometimes" {
  return selected.includes("faith") ? "yes" : "sometimes";
}

export const INTENTION_PLACEHOLDERS = [
  "keeps his word.",
  "is present with my family.",
  "follows through.",
  "puts God first.",
  "does hard things.",
  "listens before reacting.",
];

export const REFLECTION_TIME_COPY = {
  title:    "When should we bring you back?",
  lead:     "Choose a time when your day is usually winding down.",
  note:     "We'll make your Reflection available around this time each day.",
  cta:      "SET REFLECTION TIME",
  skip:     "SKIP FOR NOW",
};

export const INTENTION_PREFIX = "I want to become someone who…";
export const INTENTION_MAX_LENGTH = 160;

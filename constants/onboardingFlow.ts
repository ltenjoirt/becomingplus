import type { BecomingAreaId } from "./becomingAreas";
import type { FoundationSlideKey } from "../lib/todayFlow";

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
  | "become" | "foundation" | "reminders" | "reflect"
  | "calendar" | "reflectionTime" | "ready" | "account";

export const ONBOARDING_STEPS: OnboardingStepId[] = [
  // "name" sits second, right after the welcome: it is the only thing the app
  // asks the user to TYPE, and asking it before the tour means every screen
  // after it — and the whole daily loop — can greet them by name.
  "welcome", "name", "idea", "system",
  // RECEIVE, CARRY and LIVE were three onboarding pages that drew an imitation
  // of the daily flow. They are now ONE step that renders the real
  // components/FoundationFeed, because in the app they are not three screens —
  // they are three slides of one feed the reader swipes up through. Teaching
  // them as separate pages taught a flow that does not exist.
  "become", "foundation", "reminders", "reflect",
  // "personalize" was removed: it asked what the user wanted to become
  // better at, which the daily "Who do you need to be today?" screen now asks
  // directly and per-day. See FOCUS_OPTIONS below, which survives for the
  // stored answers of users who went through the old flow.
  "calendar", "reflectionTime", "ready",
  // Last, and deliberately so. An account is offered once the user has seen
  // what they would be saving, rather than as a toll gate in front of it — and
  // immediately before the first real identity, which is the first thing worth
  // protecting.
  "account",
];

export const TOTAL_ONBOARDING_STEPS = ONBOARDING_STEPS.length;

/**
 * The steps a REPLAY leaves out.
 *
 * "Replay how Becoming+ works" is a request to see the explanation again, not
 * to be set up again. These two collect answers — a first name, a reflection
 * time — and a replay saves nothing, so asking would either discard what was
 * typed or overwrite a setting the user did not come here to change. Everything
 * that teaches is kept; only the setup is dropped.
 */
export const REPLAY_SKIPPED: OnboardingStepId[] = ["name", "reflectionTime", "account"];

/**
 * "Save your journey" — the last screen before the first real identity.
 *
 * Three ways forward and no wrong one. Creating an account is the primary
 * action because it is the only one that survives losing the phone, but
 * continuing without one is a real button with real contrast rather than a
 * grey line of small print: the app works fully without an account, and the
 * screen should not imply otherwise.
 */
export const ACCOUNT_COPY = {
  title: "Save your journey",
  description:
    "Create an account to protect your progress and continue your journey on " +
    "another device. You can also continue without one.",
  create:  "CREATE AN ACCOUNT",
  signIn:  "SIGN IN",
  guest:   "Continue without an account",
  /** Under the guest button — what "without one" actually means. */
  guestNote:
    "Your progress stays on this device. You can create an account later from " +
    "Settings, and it will carry everything with it.",
} as const;

/** The steps this run actually shows. */
export function onboardingStepsFor(replay: boolean): OnboardingStepId[] {
  return replay
    ? ONBOARDING_STEPS.filter(id => !REPLAY_SKIPPED.includes(id))
    : ONBOARDING_STEPS;
}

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
 * demonstrate a choice the app cannot honour — and every one has a real content
 * bundle for the verse named below, so the devotional and tip the tutorial
 * shows are the shipped ones and are about the passage printed above them.
 * A test holds all three.
 *
 * Present and Generous were swapped out for Humble and Kind for exactly that
 * reason: the library has no bundle for either yet, so teaching from them meant
 * writing onboarding-only prose, which is how the previous tour came to
 * describe screens the app no longer has.
 */
export const EXAMPLE_IDENTITIES = [
  "Patient", "Humble", "Honest", "Disciplined", "Courageous", "Kind",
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
    action: "Pause before responding in one difficult moment today.",
  },
  Humble: {
    scriptureId: "p009",                       // Proverbs 11:2 — with the lowly is wisdom
    carry:  "I can be corrected without being diminished.",
    action: "Ask someone what you are getting wrong, and do not defend yourself.",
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
  Kind: {
    scriptureId: "p043",                       // Proverbs 11:25 — refreshed in turn
    carry:  "What I give away is not lost.",
    action: "Do one warm thing today for someone who cannot repay it.",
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


// ── The guided preview's words ───────────────────────────────────────────────
//
// Onboarding-only, every one of them. They are passed as props to the real
// components and rendered nowhere else, so a daily Foundation cannot show them.
// ─────────────────────────────────────────────────────────────────────────────

/** Screen 3 — the claim the whole app rests on, before anything is shown. */
export const INTRO_COPY = {
  title:       "It's not about who you are.",
  highlight:   "It's about who you're becoming.",
  description:
    "Choose one identity each day. Becoming+ helps you ground it in Scripture, " +
    "carry it with you, and put it into practice.",
  cta:         "SHOW ME HOW",
} as const;

/** Step 1 — shown above the real identity selector. */
export const CHOOSE_COPY = {
  title:      "Who do you need to be today?",
  lead:       "Not forever.",
  leadStrong: "Just today.",
  cta:        "THAT'S WHO I'LL BE",
} as const;

// ── The guided explanations ─────────────────────────────────────────────────
//
// One per stage, shown as an overlay BEFORE that stage is demonstrated.
//
// They used to be a line of muted text in the feed's bottom bar, and that was
// wrong twice over. It read as a footnote, so a first-time user could miss the
// only explanation on the screen — and the bar is a ROW, so the note and the
// "Swipe up" cue were laid out side by side, which is what pushed the cue into
// the corner and clipped both. An overlay cannot be overlooked and cannot
// compete with the cue for a row.
//
// ── Ordered, and keyed by stage rather than by step ──────────────────────────
//
// RECEIVE, CARRY and LIVE are three slides of ONE onboarding step, so a guide
// cannot be addressed by step id. The keys here are the stages the user moves
// through, which is what they are actually being taught.
// ─────────────────────────────────────────────────────────────────────────────

export type TutorialStageId = "receive" | "live";

export type TutorialGuide = {
  /** The stage, named plainly at the top of the card. */
  title: string;
  /** One or two short sentences on what it is for. */
  description: string;
  /**
   * The one button.
   *
   * "SHOW ME" where the guide is followed by something to do, "GOT IT" where
   * it is followed by something to read — so the button says what happens next
   * rather than being the same word every time.
   */
  cta: string;
};

export const STAGE_GUIDES: Record<TutorialStageId, TutorialGuide> = {
  receive: {
    title: "Receive",
    description: "Start with today's Scripture. Then swipe up to read the devotional.",
    cta: "SHOW ME",
  },
  live: {
    title: "Live",
    description: "Turn today's identity into one small action you can practice.",
    cta: "SHOW ME",
  },
};

/** The stages, in the order the tutorial reaches them. */
export const TUTORIAL_STAGE_ORDER: TutorialStageId[] = ["receive", "live"];

/**
 * Which guide a slide of the real feed belongs to.
 *
 * Keyed by FoundationSlide["key"], so the guide follows the SLIDE rather than a
 * position — if a day's content ever drops one, each stage stays attached to
 * the screen it explains instead of sliding onto the wrong one.
 */
export const SLIDE_STAGES:
  Record<Exclude<FoundationSlideKey, "reflect">, TutorialStageId> = {
  // RECEIVE covers both halves of receiving: the passage, then what it means.
  // Its guide opens on the first and, having been seen, stays closed on the
  // second — which is the behaviour a reader wants mid-swipe.
  //
  // CARRY has no guide: the panel is labelled CARRY and carries one sentence,
  // so a popup explaining it said less than the screen already did. It is
  // mapped to "receive", which by then has been seen, so nothing opens.
  scripture:  "receive",
  devotional: "receive",
  // SPEAK LIFE has no guide either, for the same reason CARRY has none: the
  // slide is labelled and one sentence long. Mapped to a stage already seen by
  // the time it could be reached, so nothing opens over it.
  speak_life: "receive",
  tip:        "receive",
  practice:   "live",
  // REFLECT is deliberately absent: it is the evening step and the tutorial's
  // feed never reaches it, so a guide keyed to it could not open.
};

/**
 * The slide keys, for callers that track which one is showing.
 *
 * Re-exported from here rather than from `lib/todayFlow` so the onboarding
 * SCREEN never imports the day-record module at all — a test forbids it, and
 * the reason is a good one: onboarding must have no path to today's Foundation
 * record, not even a type-only one that a later edit could widen.
 */
export type SlideStageKey = keyof typeof SLIDE_STAGES;

/** The centred cue under the feed, shown once a stage's guide is dismissed. */
export const SWIPE_CUE = "Swipe up to continue";

/** Step 5 — described only. Nothing is scheduled and no permission is asked. */
export const REMINDERS_COPY = {
  title: "Carry it beyond the app.",
  /* The sentence that used to sit here is now STAGE_GUIDES.reminders — the
     guide states it immediately before this screen, and the page repeating it
     word for word read as a bug. */
  /** A real one, shown as the notification it would be. */
  preview: {
    title: "Becoming+",
    body:  "You're becoming patient. Slow down and listen before responding.",
  },
  note:  "Reminders stay off until you turn them on after your first Foundation.",
  cta:   "CONTINUE",
} as const;

/** Step 7 — the two corner buttons, and the last word. */
export const KEEP_BECOMING_COPY = {
  title: "Keep becoming.",
  buttons: [
    { icon: "grid-outline", label: "Today's Foundation", line: "Reopen the day you're building." },
    { icon: "flame",        label: "Identity Streak",    line: "See the days you've shown up." },
  ],
  closing: "Return each day, choose intentionally, and keep becoming.",
  cta:     "START BECOMING",
  /** A replay has already started; it is only closing. */
  replayCta: "DONE",
} as const;

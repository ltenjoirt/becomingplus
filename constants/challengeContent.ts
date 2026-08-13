// ─────────────────────────────────────────────────────────────────────────────
// Challenge Yourself — every word and option the feature offers.
//
// The premise, and the reason none of this looks like a game:
//
//   You are not competing with other people.
//   You are competing with who you were yesterday.
//
// So there are no points, levels, badges, coins or opponents anywhere in this
// file. The only number that ever appears is one the user produced themselves,
// compared against one they produced earlier.
// ─────────────────────────────────────────────────────────────────────────────

export type ChallengeType = "personal_best" | "beat_yesterday" | "hard_thing" | "do_it_now";

export const CHALLENGE_TYPES: {
  id: ChallengeType; title: string; blurb: string; icon: string;
}[] = [
  { id: "personal_best",  title: "Personal Best",  blurb: "How far can you go?",            icon: "trending-up-outline" },
  { id: "beat_yesterday", title: "Beat Yesterday", blurb: "Do a little better than before.", icon: "arrow-up-outline" },
  { id: "hard_thing",     title: "The Hard Thing", blurb: "Do what you've been avoiding.",   icon: "flame-outline" },
  { id: "do_it_now",      title: "Do It Now",      blurb: "Stop thinking. Start moving.",    icon: "flash-outline" },
];

export const CHALLENGE_TITLE: Record<ChallengeType, string> =
  Object.fromEntries(CHALLENGE_TYPES.map(t => [t.id, t.title])) as Record<ChallengeType, string>;

export const HUB_TITLE    = "Challenge Yourself";
export const HUB_SUBTITLE = "Compete with who you were yesterday.";
/** The line the whole feature exists to make true. */
export const HUB_PRINCIPLE = "Who you practice being is who you become.";

// ── Personal Best ────────────────────────────────────────────────────────────

export type MeasuredActivity = { id: string; label: string; unit: string };

export const PERSONAL_BEST_ACTIVITIES: MeasuredActivity[] = [
  { id: "steps",       label: "Steps",             unit: "steps"   },
  { id: "pages",       label: "Pages read",        unit: "pages"   },
  { id: "reading",     label: "Minutes reading",   unit: "minutes" },
  { id: "praying",     label: "Minutes praying",   unit: "minutes" },
  { id: "focus",       label: "Minutes focused",   unit: "minutes" },
  { id: "pushups",     label: "Push-ups",          unit: "reps"    },
  { id: "miles",       label: "Miles",             unit: "miles"   },
  { id: "workouts",    label: "Workouts",          unit: "workouts"},
  { id: "screen_free", label: "Screen-free hours", unit: "hours"   },
  { id: "water",       label: "Water",             unit: "glasses" },
];

export const PERSONAL_BEST_COPY = {
  newRecord:  "NEW PERSONAL BEST",
  raised:     "You raised the standard.",
  noRecord:   "No record yet. Today's result becomes the one to beat.",
};

// ── Beat Yesterday ───────────────────────────────────────────────────────────

export const BEAT_YESTERDAY_COPY = {
  encouragement: "Better doesn't have to mean dramatically better.",
  cta:           "BEAT IT",
  success:       "You were better than yesterday.",
  nothingYet:    "Record a result first — there is nothing to beat yet.",
};

// ── The Hard Thing ───────────────────────────────────────────────────────────

export const HARD_THING_SUGGESTIONS = [
  "Make the call",
  "Have the conversation",
  "Ask for feedback",
  "Apologize",
  "Finish the task",
  "Start the thing",
];

export const HARD_THING_COPY = {
  prompt:    "What have you been avoiding?",
  notReady:  "You don't have to feel ready.",
  accept:    "I'LL DO IT",
  complete:  "I DID IT",
  done:      "YOU DID THE HARD THING.",
  courage:   "Courage becomes real when you act.",
};

// ── Do It Now ────────────────────────────────────────────────────────────────

/**
 * `minutes` is present only where a countdown genuinely helps. Making the bed
 * does not need a timer, and forcing one onto every task would turn a nudge
 * into a stopwatch.
 */
export type QuickAction = { id: string; label: string; minutes?: number };

export const DO_IT_NOW_SUGGESTIONS: QuickAction[] = [
  { id: "bed",       label: "Make your bed" },
  { id: "five",      label: "Put away five things" },
  { id: "water",     label: "Drink a glass of water" },
  { id: "message",   label: "Send the message" },
  { id: "page",      label: "Read one page" },
  { id: "pray",      label: "Pray for someone", minutes: 2 },
  { id: "surface",   label: "Clean one surface", minutes: 5 },
  { id: "priority",  label: "Write down tomorrow's priority" },
  { id: "phone",     label: "Put your phone away for 10 minutes", minutes: 10 },
  { id: "delayed",   label: "Finish one small task you've delayed", minutes: 10 },
];

export const DO_IT_NOW_COPY = {
  prompt: "What can you finish right now?",
  own:    "CHOOSE MY OWN",
  ready:  "READY?",
  start:  "START NOW",
  done:   "DONE",
  after:  "Action before motivation.",
};

// ── Being → challenge ────────────────────────────────────────────────────────

/**
 * What the identity chosen in BECOME suggests trying.
 *
 * A recommendation, never a restriction: the hub always shows all four, and
 * this only decides which one is put forward first and what it says.
 */
export type BeingRecommendation = {
  type: ChallengeType;
  /** Why this one, in the user's own chosen word. */
  reason: string;
  /** Seeds the challenge when accepted straight from the recommendation. */
  suggestion?: string;
};

export const BEING_RECOMMENDATIONS: Record<string, BeingRecommendation> = {
  Disciplined: { type: "do_it_now",      reason: "Complete something you've been putting off.",
                 suggestion: "Finish one small task you've delayed" },
  Courageous:  { type: "hard_thing",     reason: "Do the thing you have been avoiding.",
                 suggestion: "Have the conversation" },
  Faithful:    { type: "beat_yesterday", reason: "Keep going when it's dull — a little better than yesterday." },
  Present:     { type: "do_it_now",      reason: "Be where you actually are.",
                 suggestion: "Put your phone away for 10 minutes" },
  Generous:    { type: "do_it_now",      reason: "Give someone your time or attention.",
                 suggestion: "Send the message" },
  Attentive:   { type: "do_it_now",      reason: "Notice what someone needs before being told.",
                 suggestion: "Send the message" },
  Patient:     { type: "hard_thing",     reason: "Slow down and delay the reaction.",
                 suggestion: "Have the conversation" },
  Honest:      { type: "hard_thing",     reason: "Say the true thing, kindly.",
                 suggestion: "Have the conversation" },
  Humble:      { type: "hard_thing",     reason: "Be correctable today.",
                 suggestion: "Ask for feedback" },
  Steady:      { type: "beat_yesterday", reason: "Continue what you already started." },
};

export const PROVE_IT_LABEL = "PROVE IT TODAY";

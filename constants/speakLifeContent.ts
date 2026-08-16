// ─────────────────────────────────────────────────────────────────────────────
// Speak Life — statement and action library.
//
// The philosophy the feature exists to serve: THINK IT → SPEAK IT → PRACTICE IT
// → BECOME IT. Words are never presented as sufficient on their own, which is
// why every category carries ACTIONS as well as statements: the daily flow ends
// by pairing something the user said with something they'll do.
//
// Voice rules held throughout:
//   • First person, present or committed future. "I choose…", "I will…".
//   • Grounded, not cheesy. Nothing that reads as a poster.
//   • Written to fit a man or a woman equally.
//   • Faith statements are Before+'s OWN wording, informed by scripture but
//     never presented as a direct quotation. Where a statement echoes a
//     passage, `echoes` names it so the UI can say "inspired by" honestly
//     rather than implying a quote. Direct scripture lives in
//     constants/proverbs.ts and is rendered as scripture there.
// ─────────────────────────────────────────────────────────────────────────────

import type { CoreAreaId } from "./coreAreas";

export type SpeakLifeCategory =
  | "character" | "communication" | "discipline" | "money"
  | "emotional_maturity" | "relationships" | "future" | "faith";

export const SPEAK_LIFE_CATEGORY_LABEL: Record<SpeakLifeCategory, string> = {
  character:          "CHARACTER",
  communication:      "COMMUNICATION",
  discipline:         "DISCIPLINE",
  money:              "MONEY",
  emotional_maturity: "EMOTIONAL MATURITY",
  relationships:      "RELATIONSHIPS",
  future:             "FUTURE",
  faith:              "FAITH",
};

/** Which core area each category feeds — the hook for later personalization. */
export const SPEAK_LIFE_CATEGORY_AREA: Record<SpeakLifeCategory, CoreAreaId> = {
  character:          "becoming",
  communication:      "communication",
  discipline:         "becoming",
  money:              "money",
  emotional_maturity: "know_yourself",
  relationships:      "love_intimacy",
  future:             "future",
  faith:              "faith",
};

export type SuggestedStatement = {
  /** Stable id. Never renumber — a user's saved list references these. */
  id:        string;
  text:      string;
  category:  SpeakLifeCategory;
  /** True for faith-grounded statements — gated on faithPreference. */
  faithBased?: boolean;
  /**
   * The passage this statement was informed by, when there is one. Shown as
   * "Inspired by …" — never as a quotation, because the wording is Before+'s.
   */
  echoes?:   string;
};

export const SUGGESTED_STATEMENTS: SuggestedStatement[] = [
  // ── Character ─────────────────────────────────────────────────────────────
  { id: "ch1", category: "character", text: "I choose integrity even when no one is watching." },
  { id: "ch2", category: "character", text: "I take responsibility for the person I am becoming." },
  { id: "ch3", category: "character", text: "I keep my word." },
  { id: "ch4", category: "character", text: "I do what I said I would do, after the feeling has passed." },
  { id: "ch5", category: "character", text: "I would rather be trusted than impressive." },

  // ── Communication ─────────────────────────────────────────────────────────
  { id: "cm1", category: "communication", text: "I listen to understand before I respond." },
  { id: "cm2", category: "communication", text: "I can speak honestly without being disrespectful." },
  { id: "cm3", category: "communication", text: "I do not have to react to every emotion I feel." },
  { id: "cm4", category: "communication", text: "I ask before I assume." },
  { id: "cm5", category: "communication", text: "I can say the hard thing kindly." },

  // ── Discipline ────────────────────────────────────────────────────────────
  { id: "d1", category: "discipline", text: "I can do what needs to be done even when I don't feel like doing it." },
  { id: "d2", category: "discipline", text: "My habits are shaping my future." },
  { id: "d3", category: "discipline", text: "I choose consistency over excuses." },
  { id: "d4", category: "discipline", text: "I finish what I start." },
  { id: "d5", category: "discipline", text: "I show up on the days it would be easy not to." },

  // ── Money ─────────────────────────────────────────────────────────────────
  { id: "m1", category: "money", text: "I will handle money with wisdom and intention." },
  { id: "m2", category: "money", text: "I can delay what I want today for something that matters more tomorrow." },
  { id: "m3", category: "money", text: "I control my spending instead of letting my spending control me." },
  { id: "m4", category: "money", text: "I decide what my money is for before I spend it." },

  // ── Emotional maturity ────────────────────────────────────────────────────
  { id: "em1", category: "emotional_maturity", text: "I can feel something strongly without letting it control my behavior." },
  { id: "em2", category: "emotional_maturity", text: "I can pause before I respond." },
  { id: "em3", category: "emotional_maturity", text: "I am willing to admit when I am wrong." },
  { id: "em4", category: "emotional_maturity", text: "I can be uncomfortable without needing to escape it." },
  { id: "em5", category: "emotional_maturity", text: "I own my reaction, whatever caused it." },

  // ── Relationships ─────────────────────────────────────────────────────────
  { id: "r1", category: "relationships", text: "I will become the kind of person I would want to build a life with." },
  { id: "r2", category: "relationships", text: "I will not expect from someone else what I refuse to practice myself." },
  { id: "r3", category: "relationships", text: "I can love someone without losing healthy boundaries." },
  { id: "r4", category: "relationships", text: "I choose people who make me better, not just comfortable." },
  { id: "r5", category: "relationships", text: "I can be close to someone and still be honest with them." },

  // ── Future ────────────────────────────────────────────────────────────────
  { id: "f1", category: "future", text: "The choices I make today are shaping the life I will live tomorrow." },
  { id: "f2", category: "future", text: "I am preparing before the opportunity arrives." },
  { id: "f3", category: "future", text: "I am becoming more intentional about the life I want to build." },
  { id: "f4", category: "future", text: "I am not waiting to start becoming who I want to be." },

  // ── Faith (Before+ wording, informed by scripture — never a quotation) ─────
  { id: "fa1", category: "faith", faithBased: true, echoes: "Proverbs 4:7",
    text: "I will seek wisdom before making decisions." },
  { id: "fa2", category: "faith", faithBased: true, echoes: "James 1:19",
    text: "I will be quick to listen and slow to speak." },
  { id: "fa3", category: "faith", faithBased: true, echoes: "Proverbs 10:9",
    text: "I will walk with integrity even when no one sees." },
  { id: "fa4", category: "faith", faithBased: true, echoes: "Proverbs 3:5-6",
    text: "I will trust God while still taking responsibility for my choices." },
  { id: "fa5", category: "faith", faithBased: true, echoes: "Proverbs 4:23",
    text: "I will guard what I allow to shape my heart and mind." },
  { id: "fa6", category: "faith", faithBased: true, echoes: "Proverbs 16:32",
    text: "I will let patience govern me rather than my temper." },
];

// ── Action library ───────────────────────────────────────────────────────────
// The "PRACTICE IT" half. Actions are keyed by category so a statement always
// has something concrete to pair with; several per category so the same pairing
// doesn't recur daily. Expanding this is purely a matter of adding entries.

export type SpeakLifeAction = {
  id:       string;
  category: SpeakLifeCategory;
  text:     string;
};

export const SPEAK_LIFE_ACTIONS: SpeakLifeAction[] = [
  { id: "a_ch1", category: "character", text: "Do one right thing today that nobody else will know about." },
  { id: "a_ch2", category: "character", text: "Keep one small promise today that would be easy to quietly drop." },
  { id: "a_ch3", category: "character", text: "Tell the truth today in a moment where a smaller version would be easier." },

  { id: "a_cm1", category: "communication", text: "Let someone finish their entire thought before you respond." },
  { id: "a_cm2", category: "communication", text: "In one conversation today, summarise what the other person said before giving your view." },
  { id: "a_cm3", category: "communication", text: "Ask one clarifying question today instead of assuming you understood." },

  { id: "a_d1", category: "discipline", text: "Complete one task you've been putting off before choosing entertainment." },
  { id: "a_d2", category: "discipline", text: "Do the smallest version of the thing you keep postponing — five minutes counts." },
  { id: "a_d3", category: "discipline", text: "Finish one thing today that is already half done." },

  { id: "a_m1", category: "money", text: "Review one purchase today before making it and ask whether it supports your priorities." },
  { id: "a_m2", category: "money", text: "Look at what you actually spent yesterday, without judging it." },
  { id: "a_m3", category: "money", text: "Put one non-essential purchase off by twenty-four hours and see if you still want it." },

  { id: "a_em1", category: "emotional_maturity", text: "When you become frustrated today, pause for five seconds before responding." },
  { id: "a_em2", category: "emotional_maturity", text: "Name what you're feeling once today, in one word, before you act on it." },
  { id: "a_em3", category: "emotional_maturity", text: "If you're wrong about something today, say so plainly and without a defence." },

  { id: "a_r1", category: "relationships", text: "Do one thing today that the person you hope to become would do." },
  { id: "a_r2", category: "relationships", text: "Give someone your full attention today — phone down, properly." },
  { id: "a_r3", category: "relationships", text: "Notice one expectation you hold others to, and meet it yourself today." },

  { id: "a_f1", category: "future", text: "Spend ten minutes today on something that only pays off later." },
  { id: "a_f2", category: "future", text: "Write down one thing you want your life to look like, specifically." },
  { id: "a_f3", category: "future", text: "Make one decision today with next year in mind rather than tonight." },

  { id: "a_fa1", category: "faith", text: "Before making an important decision today, take a moment to pray for wisdom." },
  { id: "a_fa2", category: "faith", text: "Read one proverb today and sit with it rather than moving straight on." },
  { id: "a_fa3", category: "faith", text: "Pause once today and be honest with God about something you'd rather not say." },
];

// ── Limits ───────────────────────────────────────────────────────────────────
export const MIN_STATEMENTS = 3;
export const MAX_STATEMENTS = 5;
/** Long enough for a real sentence, short enough to speak in one breath. */
export const CUSTOM_STATEMENT_MAX = 120;
/** Optional "how will you live this today?" answer on the final screen. */
export const CUSTOM_ACTION_MAX = 140;

export function suggestedById(id: string): SuggestedStatement | undefined {
  return SUGGESTED_STATEMENTS.find(s => s.id === id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Daily affirmations — the Speak Life rotation.
//
// ONE of these is shown per local day. This is a short identity practice, not a
// journal, a check-in, or a gratitude exercise: the user reads a true sentence
// about who they are becoming, and says it.
//
// ── The line these must not cross ────────────────────────────────────────────
//
// Every affirmation is about CHARACTER and BECOMING. None of them promises an
// outcome, and none of them is a claim about the world going the user's way.
// "I can choose patience before reaction" is a statement about what is
// available to them. "Everything will work out for me" is a prediction, and a
// test bans that whole family of prosperity phrasing.
//
// Tone rules held while writing these:
//   • First person, one breath, no exclamation marks.
//   • "I can" / "I will" / "I am becoming" — never "I am rich/successful/
//     unstoppable", and never a guarantee about results.
//   • No Scripture is quoted here. A faith line is Becoming+'s own words about
//     dependence, never a verse presented without a reference.
//   • Speakable out loud without embarrassment. If it would feel silly said in
//     a normal voice, it doesn't belong.
//
// Ids are stable — never renumber. Adding more is safe: the daily pick is
// index-based on the day, so a longer list simply rotates further.
// ─────────────────────────────────────────────────────────────────────────────

export type DailyAffirmation = {
  /** Stable. Never renumber. */
  id:       string;
  text:     string;
  category: SpeakLifeCategory;
  /** True for lines that presuppose faith. Hidden when faith content is off. */
  faithBased?: boolean;
};

export const DAILY_AFFIRMATIONS: DailyAffirmation[] = [
  { id: "aff_01", category: "discipline",
    text: "I am becoming disciplined in the small things, even when no one is watching." },
  { id: "aff_02", category: "emotional_maturity",
    text: "I can choose patience before reaction." },
  { id: "aff_03", category: "faith", faithBased: true,
    text: "I do not need to have everything figured out to take the next faithful step." },
  { id: "aff_04", category: "character",
    text: "I will do what is right even when it costs me." },
  { id: "aff_05", category: "communication",
    text: "I can listen before I defend myself." },
  { id: "aff_06", category: "character",
    text: "I can own my part without excusing it or exaggerating it." },
  { id: "aff_07", category: "character",
    text: "I am becoming someone who keeps their word." },
  { id: "aff_08", category: "emotional_maturity",
    text: "I can be corrected without being diminished." },
  { id: "aff_09", category: "future",
    text: "I can use what I have been given today, in the season I am actually in." },
  { id: "aff_10", category: "faith", faithBased: true,
    text: "I am not carrying today alone." },
  { id: "aff_11", category: "character",
    text: "I can be a beginner at something without it threatening me." },
  { id: "aff_12", category: "discipline",
    text: "I will not let temporary discomfort decide who I become." },
  { id: "aff_13", category: "relationships",
    text: "I can be present with the people in front of me." },
  { id: "aff_14", category: "character",
    text: "What I practice today shapes who I'm becoming now." },
];

/** Copy for the Speak Life screen. */
export const SPEAK_LIFE_COPY = {
  title:      "Speak Life",
  subtitle:   "Your words shape what you believe. Speak truth over who you're becoming.",
  todayLabel: "TODAY'S AFFIRMATION",
  speakIt:    "SPEAK IT",
  writeOwn:   "Write My Own",
  writePrompt: "What do you need to speak over yourself today?",
  writePlaceholder: "I am becoming…",
  spokenTitle: "Spoken.",
  spokenBody:  "Carry it with you today.",
  done:        "Done",
  alreadyToday: "You've already spoken this today.",

  // ── Saved affirmations ─────────────────────────────────────────────────────
  savedSubtitle: "Affirmations you're carrying with you.",
  savedLabel:    "SAVED AFFIRMATION",
  ownLabel:      "MY OWN",
  emptyTitle:    "Nothing saved yet.",
  emptyBody:     "When an affirmation speaks to you, save it and carry it with you.",
} as const;

export const OWN_AFFIRMATION_MAX = 200;

// ─────────────────────────────────────────────────────────────────────────────
// Today's affirmation, for who the user chose to become.
//
// Speak Life used to rotate a general library by day number, which meant a user
// practicing patience could be handed a line about money. The BECOME step is
// the decision the whole day is built on, so the sentence they say out loud
// should be about that and nothing else.
//
// ── The writing rules ────────────────────────────────────────────────────────
//
// First person, present tense, and short enough to say in one breath. "I can",
// not "I am" — a practice, not a claim about a person already finished. Every
// line has to survive being read aloud in a normal voice at 7am, which rules
// out both cheerleading and anything that sounds like Scripture.
//
// One per identity, so the affirmation is fixed the moment BECOME is answered
// and cannot drift during the day.
// ─────────────────────────────────────────────────────────────────────────────

export const IDENTITY_AFFIRMATIONS: Record<string, string> = {
  Patient:       "I can slow down and choose patience before I respond.",
  Present:       "I can give my full attention to what is in front of me.",
  Honest:        "I will speak the truth with courage and kindness.",
  Disciplined:   "I will do what I said I would do, whether I feel it or not.",
  Courageous:    "I will move forward even when I feel afraid.",
  Generous:      "I can give freely without needing anything in return.",
  Humble:        "I can listen, learn, and let go of the need to be right.",
  Steady:        "I can stay level when the day does not.",
  Faithful:      "I will keep showing up, even when progress feels slow.",
  Attentive:     "I can notice what others need and respond with care.",
  Kind:          "I can choose kindness in the way I speak and respond today.",
  Compassionate: "I can move toward someone's difficulty instead of away from it.",
  Gentle:        "I can be firm about what matters and gentle in how I say it.",
  Grateful:      "I am becoming someone who notices what is already good.",
  Selfless:      "I will put someone else first without keeping score.",
  Wise:          "I will think past today before I decide.",
  Calm:          "I can lower the temperature instead of matching it.",
  Respectful:    "I can treat everyone I meet today as someone, not something.",
  Responsible:   "I will own my part without an excuse attached.",
  Consistent:    "I am becoming someone who does it again today.",
  "Purposeful":   "I will decide how today goes instead of drifting through it.",
  "Reliable":    "I will be where I said I would be, when I said I would.",
  Thoughtful:    "I can think of someone else before I think of myself.",
  Supportive:    "I can show up for what matters to someone else today.",
  Confident:     "I can speak without shrinking and ask without apologising.",
  "Hardworking":      "I will finish it properly, not just quickly.",
  Teachable:     "I am becoming someone who can hear it without defending.",
  Joyful:        "I can bring the mood today instead of waiting for one.",
  Peaceful:      "I can refuse to escalate, even when I could win.",
  Graceful:      "I can give people the room I would want myself.",
  Empathetic:    "I can feel it from their side before I answer.",
  Content:       "I can want what I already have today.",
  Focused:       "I can do one thing at a time and finish it.",
  Bold:          "I will say it, ask it, or start it today.",
  Helpful:       "I will do the thing nobody asked me to do.",
  "Slow to Anger": "I can let the first reaction pass before I speak.",

  // The FAITH category.
  Trusting:      "I can move forward without knowing every answer.",
  Obedient:      "I will do what is right even when it costs me something.",
  Prayerful:     "I will bring this to God before I carry it by myself.",
  Hopeful:       "I will not let today decide what I believe about tomorrow.",

  // The CHARACTER category.
  "Self-Controlled": "I can want it and not take it.",

  // ── The RELATIONSHIPS category ──────────────────────────────────────────
  // One line per role, first person and speakable, distinct from every other
  // identity's line (a test holds them apart).
  "Better Husband":      "I will love my wife through what I actually do today.",
  "Better Wife":         "I will build my husband up with the words I choose today.",
  "Better Father":       "I can be someone my children find easy to come to.",
  "Better Mother":       "I can be warm with my children before I am efficient.",
  "Better Son":          "I can honour my parents in the way I show up this week.",
  "Better Daughter":     "I can love my parents as they are now, not as they were.",
  "Better Brother":      "I can be the one who closes the distance first.",
  "Better Sister":       "I can show up for my family before anyone asks me to.",
  "Better Friend":       "I can be someone whose friendship is easy to count on.",
  "Better Listener":     "I can let people finish before I decide what I think.",
  "Better Communicator": "I can say the real thing clearly and kindly.",
  "More Forgiving":      "I can stop rehearsing what they did to me.",
  "More Encouraging":    "I can say out loud the good I see in people.",

  // ── The WORK & PURPOSE category ───────────────────────────────────────────
  Productive:       "I can finish what I started today.",
  Prepared:         "I can get ready before I need to be.",
  Excellent:        "I can do today's work with excellence.",
  "Good Steward":   "I can take good care of what I have been given.",
  "Servant Leader": "I can lead by doing the part nobody sees.",
};

/** Speak Life's own cap, so an identity line can never overflow the card. */
export const IDENTITY_AFFIRMATION_MAX = 90;

// ─────────────────────────────────────────────────────────────────────────────
// Journey — the Becoming+ learning content model, and the first module.
//
// Journey answers "what am I learning and becoming?" — the educational backbone,
// as distinct from Home ("what should I do today?"), Grow ("what am I
// practicing?") and Wisdom ("what wisdom am I carrying?").
//
// ── The lesson shape ─────────────────────────────────────────────────────────
//
//   LEARN → REFLECT → APPLY → CHECK → TAKEAWAY
//
// Every step except LEARN is OPTIONAL. A lesson declares only the steps it
// actually needs, and `stepsFor()` derives the sequence — so a short lesson with
// no scenario question doesn't render an empty screen, and adding a step to one
// lesson never touches another.
//
// ── Rules held while writing the content ─────────────────────────────────────
//
//   1. **Nothing is fixed.** No lesson says a person's character, personality or
//      pattern is settled. The whole premise is that it isn't.
//   2. **No positive-thinking claims.** Nothing here suggests that believing
//      something changes it. Practice does.
//   3. **No diagnosis.** Journey never names a condition, never implies trauma,
//      and never tells a user what happened to them. `NOT_A_DIAGNOSIS` is shown
//      wherever a lesson asks about the origin of a pattern.
//   4. **Scripture is quoted accurately or not at all.** `scripture` carries a
//      verbatim passage with its reference and translation. `faithPerspective`
//      is Becoming+'s own words and is never presented as Scripture. The two are
//      separate fields so they can never blur in the UI.
//   5. **Research is separated from Scripture.** `research` is its own field, so
//      a future citation layer has somewhere to attach. No unsupported
//      pop-psychology claims — where a lesson can only assert, it says so plainly
//      rather than dressing it up as a finding.
//   6. **Growth is stewardship, not repair.** No lesson implies the reader is
//      insufficient. `PRODUCT_PROMISE` is asserted in test.
// ─────────────────────────────────────────────────────────────────────────────

import type { BecomingAreaId } from "./becomingAreas";
import { FORMATION_MODULES } from "./formationContent";

// ── Content model ────────────────────────────────────────────────────────────

/** The five steps a lesson can use. LEARN is the only required one. */
export type LessonStep = "learn" | "reflect" | "apply" | "check" | "takeaway";

export const ALL_STEPS: LessonStep[] = ["learn", "reflect", "apply", "check", "takeaway"];

export const STEP_LABEL: Record<LessonStep, string> = {
  learn:    "Learn",
  reflect:  "Reflect",
  apply:    "Apply",
  check:    "Check your understanding",
  takeaway: "Takeaway",
};

/** One block of teaching. Short by construction — no walls of text. */
export type LearnBlock =
  | { kind: "text";      body: string }
  | { kind: "list";      intro?: string; items: string[] }
  | { kind: "example";   body: string }
  | { kind: "principle"; body: string }
  /** VERBATIM Scripture. Never paraphrased, always referenced. */
  | { kind: "scripture"; text: string; reference: string; translation: string }
  /** Becoming+'s own faith framing. Explicitly NOT Scripture. */
  | { kind: "faithPerspective"; body: string }
  /** Kept separate so Scripture and research can never be confused. */
  | { kind: "research";  body: string };

export type ReflectPrompt = {
  id: string;
  question: string;
  placeholder?: string;
  /** A softening note shown under the question, where one is warranted. */
  note?: string;
};

export type CheckQuestion = {
  id: string;
  scenario: string;
  question: string;
  options: { id: string; label: string; correct?: boolean }[];
  /** Shown after answering, whichever option was chosen. Never a scold. */
  explanation: string;
};

export type Lesson = {
  id: string;
  title: string;
  /** One line, shown in the module list. */
  summary: string;
  /** Honest estimate, in minutes. */
  minutes: number;
  learn: LearnBlock[];
  reflect?: ReflectPrompt[];
  apply?: { action: string; why: string };
  check?: CheckQuestion;
  takeaway?: { prompt: string; placeholder: string };
  /** Blocks only shown when faith content is enabled. */
  faithBlocks?: LearnBlock[];
};

export type Module = {
  id: string;
  areaId: BecomingAreaId;
  title: string;
  intro: string;
  lessons: Lesson[];
  /** A one-off screen offered after the final lesson, e.g. the statement. */
  capstone?: "becoming_statement";
};

// ── Shared copy ──────────────────────────────────────────────────────────────

export const PRODUCT_PROMISE =
  "You can intentionally participate in who you're becoming.";

export const NOT_A_DIAGNOSIS =
  "This isn't a diagnosis, and there's no right answer. You're just noticing.";

export const PRIVATE_NOTE = "Only you can see what you write here.";

export const JOURNEY_HEADER    = "Your Journey";
export const JOURNEY_SUBHEADER =
  "Growth doesn't happen all at once. Build yourself one area at a time.";

// ── Module 1 — Who I Am → Who I'm Becoming ───────────────────────────────────
// Filed under `character`, the area whose `covers` includes "know yourself",
// "identity" and "self-awareness".

const LESSON_1: Lesson = {
  id: "char_m1_l1",
  title: "The Person You Are Today",
  summary: "Where who you are actually came from.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "Before you can be intentional about who you're becoming, it helps to look honestly at who you already are — not to judge it, but to see it." },
    { kind: "list", intro: "Who you are today has been shaped by a lot of things:", items: [
      "What you believe about yourself, other people, and God",
      "Habits — the things you do without deciding to",
      "Your environment, and who is usually in the room",
      "Experiences, including ones you didn't choose",
      "The relationships that formed you early",
      "Choices you've made often enough that they stopped feeling like choices",
      "What you tell yourself when something goes wrong",
    ]},
    { kind: "principle", body:
      "Your current life contains evidence of what you've repeatedly practiced." },
    { kind: "text", body:
      "That's not an accusation. Some of what you've practiced has served you well. The point is that it was practiced — which means it was learned, and anything learned can be added to." },
    { kind: "example", body:
      "Someone who is unusually calm in a crisis is rarely calm by nature. Far more often they've been in enough of them, or watched someone handle one well, and something got learned." },
    { kind: "text", body:
      "None of this means you're stuck with who you are. It means the opposite: the parts of you that were formed by repetition can be formed further, the same way." },
  ],
  faithBlocks: [
    { kind: "scripture",
      text: "Keep your heart with all diligence, for out of it is the wellspring of life.",
      reference: "Proverbs 4:23", translation: "WEB" },
    { kind: "faithPerspective", body:
      "Scripture treats the inner life as something tended rather than something fixed at birth. Tending assumes it can change — and that you have a part in it." },
  ],
  reflect: [
    { id: "appreciate", question: "What are three qualities you genuinely appreciate about yourself?",
      placeholder: "Take your time. This is harder than it sounds.",
      note: "Starting here is deliberate. It's difficult to grow from a place of only seeing what's wrong." },
    { id: "grow", question: "What are three areas where you know you need to grow?",
      placeholder: "Be honest, not harsh." },
  ],
  takeaway: {
    prompt: "What do you want to remember from this?",
    placeholder: "One line is plenty.",
  },
};

const LESSON_2: Lesson = {
  id: "char_m1_l2",
  title: "Notice the Pattern",
  summary: "Repeated reactions usually mean something.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "A single reaction tells you about a moment. A repeated reaction tells you about a pattern." },
    { kind: "list", intro: "Patterns show up in both directions. Some cost you:", items: [
      "Avoiding a conversation you know you need to have",
      "Putting off the thing you'll have to do anyway",
      "Spending when you're stressed rather than when you'd planned to",
      "Getting defensive before you've finished hearing the sentence",
      "Shaping what you say around what will be approved of",
      "Stopping the moment motivation runs out",
    ]},
    { kind: "list", intro: "And some serve you well — these are patterns too:", items: [
      "Keeping a commitment when it's become inconvenient",
      "Staying patient with someone who is being difficult",
      "Following through after the interesting part is over",
    ]},
    { kind: "principle", body:
      "You are not your pattern. But you can't change something you haven't noticed." },
    { kind: "text", body:
      "Most patterns were useful once. Avoiding conflict makes sense in a house where conflict wasn't safe. Seeking approval makes sense where approval was how you knew you were okay. The pattern isn't a character flaw — it's an old solution still running after the problem changed." },
    { kind: "research", body:
      "Behaviour that is repeated in a consistent context becomes progressively more automatic — it stops requiring a decision. This is why noticing a pattern is genuinely difficult: by the time it's a pattern, it no longer feels like a choice you're making." },
  ],
  faithBlocks: [
    { kind: "faithPerspective", body:
      "Seeing yourself clearly isn't self-obsession. It's the honesty that has to come before anything can be handed over or changed." },
  ],
  reflect: [
    { id: "pattern", question: "When things don't go your way, what pattern tends to show up?",
      placeholder: "What you do first, before you've thought about it." },
    { id: "origin", question: "Where do you think that pattern came from?",
      placeholder: "A guess is fine.",
      note: NOT_A_DIAGNOSIS },
  ],
  check: {
    id: "char_m1_l2_check",
    scenario: "Someone gives you feedback on your work. You notice you've started explaining why you did it that way before they've finished talking.",
    question: "What is the most useful thing to do with that observation?",
    options: [
      { id: "note", label: "Notice it, and stay quiet until they've finished", correct: true },
      { id: "fix",  label: "Decide you're a defensive person" },
      { id: "drop", label: "Ignore it — everyone does that" },
    ],
    explanation:
      "Noticing is the whole move. Turning one moment into a verdict about who you are ('I'm defensive') isn't insight — it's just a harsher story. And dismissing it means the pattern keeps running unexamined.",
  },
  takeaway: {
    prompt: "What do you want to remember from this?",
    placeholder: "One line is plenty.",
  },
};

const LESSON_3: Lesson = {
  id: "char_m1_l3",
  title: "Choose Who You're Becoming",
  summary: "Three years out, and the practice that gets you there.",
  minutes: 6,
  learn: [
    { kind: "text", body:
      "Picture yourself three years from now. Not a fantasy version — a realistic one, if you kept practicing a few specific things." },
    { kind: "list", intro: "It helps to be concrete. What kind of person do you want to be:", items: [
      "In your faith?",
      "In your character — who you are when no one is watching?",
      "With your family, and with your friends?",
      "In your health?",
      "In your discipline — doing what you said you'd do?",
      "In your work, and in what you're still learning?",
      "With your money?",
      "In your relationships, and in whatever comes next?",
      "In your sense of purpose — what you're actually for?",
    ]},
    { kind: "principle", body:
      "The gap between who you are and who you want to be is almost never a gap in intention. It's a gap in practice." },
    { kind: "text", body:
      "Which makes the useful question narrower than \"who do I want to be?\" — it's \"what would that person do on an ordinary Tuesday that I currently don't?\"" },
    { kind: "example", body:
      "\"I want to be more patient\" is a wish. \"I want to be someone who waits ten seconds before responding when I'm irritated\" is a practice. Only one of them can be done today." },
  ],
  faithBlocks: [
    { kind: "faithPerspective", body:
      "There's a difference between striving to be enough and stewarding what you've been given. Becoming+ is about the second. You're not earning your worth here — you're taking part in what you're being made into." },
  ],
  reflect: [
    { id: "three_years", question: "Three years from now, who do you want to have become?",
      placeholder: "Describe them in a few lines. Ordinary is fine." },
    { id: "consistently", question: "What would that version of you do consistently that you don't do consistently today?",
      placeholder: "Something specific enough to start this week." },
  ],
  apply: {
    action: "Pick the smallest version of that one thing, and do it once today.",
    why: "One repetition is not the goal. It's the evidence that the practice is available to you.",
  },
  takeaway: {
    prompt: "What do you want to remember from this?",
    placeholder: "One line is plenty.",
  },
};

export const MODULE_WHO_I_AM: Module = {
  id: "char_m1",
  areaId: "character",
  title: "Who I Am → Who I'm Becoming",
  intro:
    "You can't intentionally become someone different if you never stop to understand who you are today.",
  lessons: [LESSON_1, LESSON_2, LESSON_3],
  capstone: "becoming_statement",
};

// ── The library ──────────────────────────────────────────────────────────────
// One area is built. The other eleven are deliberately absent rather than
// stubbed — the landing page states plainly that their content is being written.

// Formation lives in its own file for size, but it is the SAME model and the
// same player — it simply joins the library here. `formationContent` imports
// these types type-only, so this value import is not a runtime cycle.
export const JOURNEY_MODULES: Module[] = [MODULE_WHO_I_AM, ...FORMATION_MODULES];

export function modulesForArea(areaId: BecomingAreaId): Module[] {
  return JOURNEY_MODULES.filter(m => m.areaId === areaId);
}

export function moduleById(id: string): Module | undefined {
  return JOURNEY_MODULES.find(m => m.id === id);
}

export function lessonById(id: string): { module: Module; lesson: Lesson } | undefined {
  for (const m of JOURNEY_MODULES) {
    const lesson = m.lessons.find(l => l.id === id);
    if (lesson) return { module: m, lesson };
  }
  return undefined;
}

/** Areas that have any content at all. Everything else says so honestly. */
export function areasWithContent(): BecomingAreaId[] {
  return [...new Set(JOURNEY_MODULES.map(m => m.areaId))];
}

/** The steps this lesson actually uses, in order. LEARN is always present. */
export function stepsFor(lesson: Lesson): LessonStep[] {
  const steps: LessonStep[] = ["learn"];
  if (lesson.reflect?.length) steps.push("reflect");
  if (lesson.apply)           steps.push("apply");
  if (lesson.check)           steps.push("check");
  if (lesson.takeaway)        steps.push("takeaway");
  return steps;
}

/** LEARN blocks for this user — faith blocks appended only when enabled. */
export function learnBlocksFor(lesson: Lesson, faithEnabled: boolean): LearnBlock[] {
  return faithEnabled && lesson.faithBlocks
    ? [...lesson.learn, ...lesson.faithBlocks]
    : lesson.learn;
}

// ── The Becoming Statement ───────────────────────────────────────────────────

export const BECOMING_STATEMENT_COPY = {
  title:  "My Becoming Statement",
  intro:
    "In your own words: who are you becoming? This is yours. Nothing writes it for you, and you can change it whenever it stops being true.",
  placeholder: "I am becoming someone who…",
  examples: [
    "I am becoming a disciplined, faithful, financially responsible man who keeps his word and leads with patience.",
    "I am becoming someone who lives intentionally, communicates honestly, and follows through.",
  ],
  speakLifeOffer: "Add part of this to Speak Life",
  speakLifeNote:  "Nothing changes unless you choose it.",
  myThreeOffer:   "Put it into practice today",
  myThreeNote:    "Identity needs action. Take it to My 3.",
} as const;

export const BECOMING_STATEMENT_MAX = 280;

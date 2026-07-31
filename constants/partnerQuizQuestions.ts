// ─────────────────────────────────────────────────────────────────────────────
// How Well Do You Know Your Partner? — question library (Phase 5)
//
// Pure data, fully decoupled from any UI or game logic (Phase 8). Adding
// hundreds more questions is just more objects in PARTNER_QUIZ_QUESTIONS — the
// game screen, scoring, and category breakdown all read from here, so nothing
// else changes when the bank grows.
//
// GRAMMAR RULE: every question uses the `{p}` token as the SUBJECT and a modal
// verb ("would" / "could"), e.g. "What would {p} rather do…". Modals conjugate
// identically for a name and for "you", so a single string renders correctly
// for BOTH the guesser ("…would Alex rather do") and the subject answering about
// themselves ("…would you rather do") — see renderQuizText(). Never start a
// question with `{p}`, and avoid possessives (their/them) so both views read
// cleanly.
// ─────────────────────────────────────────────────────────────────────────────

export type PartnerQuizCategory =
  | "Everyday"
  | "Relationship"
  | "Faith"
  | "Family"
  | "Dreams"
  | "Fun"
  | "Deep";

export const PARTNER_QUIZ_CATEGORIES: PartnerQuizCategory[] = [
  "Everyday", "Relationship", "Faith", "Family", "Dreams", "Fun", "Deep",
];

// Short display label per category (kept separate so "Deep" can read nicer).
export const PARTNER_QUIZ_CATEGORY_LABEL: Record<PartnerQuizCategory, string> = {
  Everyday: "Everyday",
  Relationship: "Relationship",
  Faith: "Faith",
  Family: "Family",
  Dreams: "Dreams",
  Fun: "Fun",
  Deep: "Deep Conversations",
};

export type PartnerQuizQuestion = {
  id:        string;
  category:  PartnerQuizCategory;
  text:      string;         // uses the {p} subject token — see renderQuizText()
  options:   string[];       // 2–4 short options, shared by both partners
  discussion?: string;       // optional tailored talk-about-it prompt for the reveal
};

// Generic "talk about it" prompts (Phase 4). Used when a question has no tailored
// `discussion`, picked deterministically per round so both devices always match.
export const DISCUSSION_PROMPTS: string[] = [
  "What made you choose that?",
  "Has that changed recently?",
  "When did that become your favorite?",
  "Tell me the story behind that.",
  "What surprised you about my answer?",
  "Have you always felt that way?",
  "What would it take to change your mind?",
];

export const PARTNER_QUIZ_QUESTIONS: PartnerQuizQuestion[] = [
  // ── Everyday ──────────────────────────────────────────────────────────────
  { id: "ev1", category: "Everyday", text: "What would {p} rather do on a free Saturday?", options: ["Stay home", "Go on an adventure", "Try a new restaurant", "Watch movies"] },
  { id: "ev2", category: "Everyday", text: "How would {p} rather start the morning?", options: ["Coffee first", "Straight to a workout", "Sleep in", "Ease in slowly"] },
  { id: "ev3", category: "Everyday", text: "Which would {p} pick for a weeknight dinner?", options: ["Cook something new", "Order takeout", "Keep it simple", "Go out"] },
  { id: "ev4", category: "Everyday", text: "What would {p} do first walking in the door after a long day?", options: ["Change clothes", "Grab a snack", "Sit and decompress", "Start a chore"] },
  { id: "ev5", category: "Everyday", text: "Which chore would {p} least want to do?", options: ["Dishes", "Laundry", "Taking out trash", "Cleaning up"] },
  { id: "ev6", category: "Everyday", text: "How would {p} rather spend a rainy evening?", options: ["Read a book", "Movie marathon", "Cook together", "An early night in"] },

  // ── Relationship ──────────────────────────────────────────────────────────
  { id: "re1", category: "Relationship", text: "How would {p} rather receive love?", options: ["Kind words", "Quality time", "A thoughtful gift", "A helping hand"], discussion: "When do you feel most loved by me?" },
  { id: "re2", category: "Relationship", text: "What would {p} want to do to celebrate an anniversary?", options: ["A big trip", "A quiet night in", "A fancy dinner", "Recreate our first date"] },
  { id: "re3", category: "Relationship", text: "How would {p} rather work through a disagreement?", options: ["Talk it out right away", "Take some space first", "Write it down", "A hug and a reset"], discussion: "Does that match how I handle it?" },
  { id: "re4", category: "Relationship", text: "What would {p} pick as an ideal date night?", options: ["Dinner and a walk", "Something adventurous", "A cozy night in", "A brand-new experience"] },
  { id: "re5", category: "Relationship", text: "Which would {p} say means more?", options: ["A surprise note", "Planned quality time", "Being helped out", "A long hug"] },
  { id: "re6", category: "Relationship", text: "What would {p} want more of this month?", options: ["Quality time", "Adventure", "Rest together", "Deep conversation"] },

  // ── Faith ─────────────────────────────────────────────────────────────────
  { id: "fa1", category: "Faith", text: "How would {p} rather grow spiritually together?", options: ["Pray together", "Read scripture", "Attend service", "Serve others"] },
  { id: "fa2", category: "Faith", text: "What would {p} find most meaningful?", options: ["Morning prayer", "Evening reflection", "Worship music", "A shared devotional"] },
  { id: "fa3", category: "Faith", text: "Which would {p} most want to pray about right now?", options: ["Our relationship", "Family", "Guidance", "Gratitude"], discussion: "Can we pray about that together tonight?" },
  { id: "fa4", category: "Faith", text: "How would {p} rather spend a Sunday?", options: ["Church then rest", "Quiet reflection", "Serving others", "Time in nature"] },
  { id: "fa5", category: "Faith", text: "What would {p} lean on most in a hard season?", options: ["Prayer", "Scripture", "Community", "Worship"] },
  { id: "fa6", category: "Faith", text: "Which value would {p} want to center our home on?", options: ["Grace", "Gratitude", "Service", "Faithfulness"] },

  // ── Family ────────────────────────────────────────────────────────────────
  { id: "fm1", category: "Family", text: "What would {p} want family traditions to feel like?", options: ["Big and lively", "Small and cozy", "Spontaneous", "Steady and planned"] },
  { id: "fm2", category: "Family", text: "How would {p} rather spend the holidays?", options: ["Host at home", "Travel to family", "Just the two of us", "A getaway"] },
  { id: "fm3", category: "Family", text: "What would {p} value most in raising a family?", options: ["Faith", "Adventure", "Stability", "Creativity"] },
  { id: "fm4", category: "Family", text: "Which would {p} pick for a family weekend?", options: ["Outdoors", "A project at home", "Visiting relatives", "A day trip"] },
  { id: "fm5", category: "Family", text: "How would {p} want to handle big family decisions?", options: ["Talk it fully through", "Go with the gut", "Make a list", "Sleep on it"] },
  { id: "fm6", category: "Family", text: "What would {p} want more of with family?", options: ["Shared meals", "Traditions", "Travel together", "Simple downtime"] },

  // ── Dreams ────────────────────────────────────────────────────────────────
  { id: "dr1", category: "Dreams", text: "Where would {p} most want to travel?", options: ["A tropical beach", "A big city", "The mountains", "Somewhere historic"] },
  { id: "dr2", category: "Dreams", text: "What would {p} do with a free year off?", options: ["Travel the world", "Start something new", "Learn a skill", "Rest and reset"] },
  { id: "dr3", category: "Dreams", text: "What kind of home would {p} dream of?", options: ["A cabin in nature", "A city apartment", "A house with a yard", "A place by the water"] },
  { id: "dr4", category: "Dreams", text: "What would {p} most want to be remembered for?", options: ["Kindness", "Adventure", "Wisdom", "Creativity"], discussion: "What's one step toward that this year?" },
  { id: "dr5", category: "Dreams", text: "Which goal would {p} chase first?", options: ["Financial freedom", "A creative dream", "A big trip", "A health goal"] },
  { id: "dr6", category: "Dreams", text: "What would {p} want our future to feel like?", options: ["Adventurous", "Peaceful", "Full of people", "Simple and free"] },

  // ── Fun ───────────────────────────────────────────────────────────────────
  { id: "fn1", category: "Fun", text: "Which would {p} pick for a night out?", options: ["Live music", "A comedy show", "A nice dinner", "Dancing"] },
  { id: "fn2", category: "Fun", text: "What superpower would {p} choose?", options: ["Flying", "Reading minds", "Time travel", "Teleporting"] },
  { id: "fn3", category: "Fun", text: "Which would {p} binge first?", options: ["A comedy", "A thriller", "A documentary", "A reality show"] },
  { id: "fn4", category: "Fun", text: "What would {p} order at a brand-new restaurant?", options: ["The usual", "The special", "Something spicy", "Whatever's popular"] },
  { id: "fn5", category: "Fun", text: "Which would {p} pick for game night?", options: ["A card game", "Trivia", "A video game", "Charades"] },
  { id: "fn6", category: "Fun", text: "How would {p} react to a surprise party?", options: ["Absolutely love it", "Feel a little shy", "Take charge of it", "Happy tears"] },

  // ── Deep Conversations ────────────────────────────────────────────────────
  { id: "de1", category: "Deep", text: "What would {p} want most when stressed?", options: ["Some space", "A hug", "To talk it out", "A good distraction"], discussion: "What helps you most in those moments?" },
  { id: "de2", category: "Deep", text: "How would {p} rather be supported on a hard day?", options: ["Words of comfort", "Quiet presence", "Practical help", "Space to process"] },
  { id: "de3", category: "Deep", text: "What would {p} feel most proud of?", options: ["Our relationship", "Personal growth", "A goal reached", "Overcoming something"] },
  { id: "de4", category: "Deep", text: "What would {p} admit to worrying about most?", options: ["Falling short", "Being alone", "Change", "Letting people down"] },
  { id: "de5", category: "Deep", text: "What would {p} want to hear more often?", options: ["I'm proud of you", "I love you", "Thank you", "I'm here for you"], discussion: "Let's say it more — starting now." },
  { id: "de6", category: "Deep", text: "Which would {p} say matters most in life?", options: ["Faith", "Love", "Purpose", "Freedom"] },
];

// Fast lookup by id (bank may grow large).
const BY_ID: Record<string, PartnerQuizQuestion> =
  Object.fromEntries(PARTNER_QUIZ_QUESTIONS.map(q => [q.id, q]));

export function getPartnerQuizQuestion(id: string): PartnerQuizQuestion | undefined {
  return BY_ID[id];
}

// Render a question for a given viewer. The subject sees it in the second person
// ("…would you…"); the guesser sees the subject's name ("…would Alex…").
export function renderQuizText(text: string, subjectName: string, isSubject: boolean): string {
  return text.replace(/\{p\}/g, isSubject ? "you" : (subjectName || "your partner"));
}

// The reveal's discussion prompt — tailored if the question has one, else a
// deterministic pick from the shared pool (same on both devices for a round).
export function discussionForRound(q: PartnerQuizQuestion, roundIndex: number): string {
  return q.discussion ?? DISCUSSION_PROMPTS[roundIndex % DISCUSSION_PROMPTS.length];
}

// Fisher–Yates — only ever used at match creation, where the chosen ids are
// persisted on the match doc so BOTH partners get the identical set + order.
function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Build a fresh game's question-id list: `count` questions spread across as many
// categories as possible (variety + a meaningful category breakdown), then
// shuffled. Persisted on the match so both partners answer the identical set.
export function buildPartnerQuizSet(count = 10): string[] {
  const byCat = new Map<PartnerQuizCategory, PartnerQuizQuestion[]>();
  for (const c of PARTNER_QUIZ_CATEGORIES) byCat.set(c, shuffle(PARTNER_QUIZ_QUESTIONS.filter(q => q.category === c)));
  const picked: string[] = [];
  // Round-robin across categories so a 10-question game touches ~7 categories.
  let added = true;
  while (picked.length < count && added) {
    added = false;
    for (const c of PARTNER_QUIZ_CATEGORIES) {
      const pool = byCat.get(c)!;
      if (pool.length && picked.length < count) { picked.push(pool.pop()!.id); added = true; }
    }
  }
  return shuffle(picked).slice(0, count);
}

// ── Weekly Connection — guided conversation (pure, offline) ───────────────────
// One question at a time across meaningful categories. A session's set of
// questions is chosen deterministically from the week key, so both partners get
// the SAME questions in the SAME order with no coordination/write.
// ──────────────────────────────────────────────────────────────────────────────

export type ConversationCategory =
  | "Marriage" | "Faith" | "Family" | "Communication" | "Finances" | "Stress" | "Goals" | "Fun";

export type ConversationQuestion = {
  id:       string;
  category: ConversationCategory;
  text:     string;
};

export const CONVERSATION_QUESTIONS: ConversationQuestion[] = [
  { id: "mar-1", category: "Marriage",      text: "What made you feel most loved this week?" },
  { id: "mar-2", category: "Marriage",      text: "What's one small thing I did that you appreciated?" },
  { id: "mar-3", category: "Marriage",      text: "When did you feel closest to me this week?" },
  { id: "fai-1", category: "Faith",         text: "Where did you see God working this week?" },
  { id: "fai-2", category: "Faith",         text: "What's something you're praying about right now?" },
  { id: "fai-3", category: "Faith",         text: "How can we grow spiritually together this month?" },
  { id: "fam-1", category: "Family",        text: "What's one thing you're proud of in our family right now?" },
  { id: "fam-2", category: "Family",        text: "Is there anything about family life you'd like to change?" },
  { id: "com-1", category: "Communication", text: "What's one thing we handled well together?" },
  { id: "com-2", category: "Communication", text: "What's one thing we could improve in how we communicate?" },
  { id: "com-3", category: "Communication", text: "How can I better support you this week?" },
  { id: "fin-1", category: "Finances",      text: "How are you feeling about our finances lately?" },
  { id: "fin-2", category: "Finances",      text: "Is there a money goal we should be working toward together?" },
  { id: "str-1", category: "Stress",        text: "What's weighing on you most right now?" },
  { id: "str-2", category: "Stress",        text: "What would help you feel less stressed this week?" },
  { id: "goa-1", category: "Goals",         text: "What's one goal we should focus on together?" },
  { id: "goa-2", category: "Goals",         text: "What's something you'd love for us to accomplish this year?" },
  { id: "fun-1", category: "Fun",           text: "What are you looking forward to next week?" },
  { id: "fun-2", category: "Fun",           text: "What's something fun we should make time for soon?" },
  { id: "fun-3", category: "Fun",           text: "What's a favorite memory of us from the past month?" },
];

export const CONVERSATION_PER_SESSION = 5;

export function questionById(id: string): ConversationQuestion | undefined {
  return CONVERSATION_QUESTIONS.find(q => q.id === id);
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed || 1;
  const rand = () => { s = (Math.imul(1103515245, s) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Deterministic set of question ids for a week — preferring category variety, so
// both partners get the identical guided conversation.
export function buildConversationQuestionIds(seed: string, count = CONVERSATION_PER_SESSION): string[] {
  const shuffled = seededShuffle(CONVERSATION_QUESTIONS, hash(seed));
  const picked: ConversationQuestion[] = [];
  const usedCats = new Set<ConversationCategory>();
  for (const q of shuffled) {
    if (picked.length >= count) break;
    if (!usedCats.has(q.category)) { picked.push(q); usedCats.add(q.category); }
  }
  // Top up if we ran out of distinct categories.
  for (const q of shuffled) {
    if (picked.length >= count) break;
    if (!picked.includes(q)) picked.push(q);
  }
  return picked.slice(0, count).map(q => q.id);
}

export function resolveQuestions(ids: string[]): ConversationQuestion[] {
  return ids.map(id => questionById(id)).filter((q): q is ConversationQuestion => !!q);
}

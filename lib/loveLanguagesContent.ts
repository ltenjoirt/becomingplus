import { Ionicons } from "@expo/vector-icons";

// ── Love Languages — content bank ─────────────────────────────────────────────
// Classic 5-love-languages model (Chapman). Quiz is a series of forced-choice
// pairs; whichever side is picked earns that language a point. Suggestions
// rotate by date so "today's suggestion" changes daily without needing AI —
// no points, streaks, or scoring are attached to completing them (explicitly
// not gamified, just a quiet daily nudge).

export type LoveLanguageId = "words" | "acts" | "touch" | "quality" | "gifts";

export type LoveLanguageMeta = {
  id:          LoveLanguageId;
  label:       string;
  icon:        keyof typeof Ionicons.glyphMap;
  color:       string;
  description: string;
};

export const LOVE_LANGUAGES: LoveLanguageMeta[] = [
  { id: "words",   label: "Words of Affirmation", icon: "chatbubble-ellipses-outline", color: "#6366F1", description: "You feel most loved through encouraging, appreciative, and affirming words." },
  { id: "acts",    label: "Acts of Service",       icon: "hand-left-outline",           color: "#22C55E", description: "You feel most loved when your partner does things to ease your load." },
  { id: "touch",   label: "Physical Touch",        icon: "heart-outline",               color: "#EF4444", description: "You feel most loved through physical closeness — a hug, a hand to hold." },
  { id: "quality", label: "Quality Time",           icon: "time-outline",                color: "#F59E0B", description: "You feel most loved through undivided attention and shared moments." },
  { id: "gifts",   label: "Receiving Gifts",        icon: "gift-outline",                color: "#EC4899", description: "You feel most loved through thoughtful tokens that say \"I was thinking of you.\"" },
];

export function getLoveLanguage(id: LoveLanguageId): LoveLanguageMeta {
  return LOVE_LANGUAGES.find(l => l.id === id)!;
}

export type QuizPair = { id: string; a: { id: LoveLanguageId; text: string }; b: { id: LoveLanguageId; text: string } };

export const LOVE_LANGUAGE_QUIZ: QuizPair[] = [
  { id: "q1",  a: { id: "words",   text: "Hearing \"I'm proud of you\"" },                    b: { id: "acts",    text: "Coming home to a chore already done" } },
  { id: "q2",  a: { id: "touch",   text: "A long hug after a hard day" },                    b: { id: "quality", text: "An hour of uninterrupted time together" } },
  { id: "q3",  a: { id: "gifts",   text: "A small unexpected gift" },                        b: { id: "words",   text: "A heartfelt compliment" } },
  { id: "q4",  a: { id: "acts",    text: "Your partner handling something so you don't have to" }, b: { id: "touch", text: "Holding hands on a walk" } },
  { id: "q5",  a: { id: "quality", text: "A device-free dinner together" },                  b: { id: "gifts",   text: "A thoughtful souvenir from a trip" } },
  { id: "q6",  a: { id: "words",   text: "A note that says how much you're appreciated" },   b: { id: "quality", text: "Their full attention for an evening" } },
  { id: "q7",  a: { id: "touch",   text: "A hand on your back in a crowded room" },          b: { id: "acts",    text: "Them running an errand you dread" } },
  { id: "q8",  a: { id: "gifts",   text: "Something small that shows they were thinking of you" }, b: { id: "acts", text: "Help with something on your to-do list" } },
  { id: "q9",  a: { id: "words",   text: "Being told exactly what they love about you" },     b: { id: "touch",  text: "A spontaneous kiss or embrace" } },
  { id: "q10", a: { id: "quality", text: "A weekend with no distractions, just the two of you" }, b: { id: "words", text: "Verbal encouragement during a tough week" } },
  { id: "q11", a: { id: "acts",    text: "Waking up to breakfast made for you" },             b: { id: "gifts",  text: "A gift that shows real thought" } },
  { id: "q12", a: { id: "touch",   text: "Falling asleep in their arms" },                    b: { id: "gifts",  text: "A surprise gift for no reason at all" } },
  { id: "q13", a: { id: "quality", text: "A long, uninterrupted conversation" },              b: { id: "acts",   text: "Them taking a task off your plate without asking" } },
  { id: "q14", a: { id: "words",   text: "Public praise in front of others" },                b: { id: "gifts",  text: "A gift picked out just for you" } },
  { id: "q15", a: { id: "touch",   text: "A comforting hand to hold" },                       b: { id: "words",  text: "Being told you're loved, out loud" } },
];

export type DailySuggestion = { languageId: LoveLanguageId; text: string };

const SUGGESTIONS: Record<LoveLanguageId, string[]> = {
  words:   [
    "Send your partner an encouraging text right now.",
    "Tell them one specific thing you're proud of them for.",
    "Leave a note somewhere they'll find it today.",
  ],
  acts:    [
    "Do one task for them without being asked.",
    "Handle something on their to-do list before they get to it.",
    "Make their morning easier in one small way.",
  ],
  touch:   [
    "Hug for at least 20 seconds — longer than feels normal.",
    "Hold hands during your next conversation.",
    "Sit close together tonight, no reason needed.",
  ],
  quality: [
    "Take a 15-minute walk together, phones left behind.",
    "Give them 20 minutes of fully undivided attention today.",
    "Ask a real question tonight and just listen.",
  ],
  gifts:   [
    "Leave a small, thoughtful surprise for them today.",
    "Pick up their favorite something on your way home.",
    "Give them something that shows you were thinking of them.",
  ],
};

// Rotates daily (deterministic by date, not random) so it feels fresh without
// needing AI generation — a future update can replace this with a
// personalized pick without changing any screen.
export function getTodaySuggestion(languageId: LoveLanguageId): DailySuggestion {
  const list = SUGGESTIONS[languageId];
  const dayIndex = Math.floor(Date.now() / 86_400_000);
  return { languageId, text: list[dayIndex % list.length] };
}

export function scoreQuiz(answers: Record<string, LoveLanguageId>): { primary: LoveLanguageId; secondary: LoveLanguageId; scores: Record<LoveLanguageId, number> } {
  const scores: Record<LoveLanguageId, number> = { words: 0, acts: 0, touch: 0, quality: 0, gifts: 0 };
  Object.values(answers).forEach(id => { scores[id] = (scores[id] ?? 0) + 1; });
  const ranked = (Object.keys(scores) as LoveLanguageId[]).sort((a, b) => scores[b] - scores[a]);
  return { primary: ranked[0], secondary: ranked[1], scores };
}

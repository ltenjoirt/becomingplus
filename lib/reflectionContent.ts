// ── Reflection — content bank ─────────────────────────────────────────────────
// Private, solo journaling (entry text is never shared) — not a shared/couple
// activity. Static prompts for now; shaped so a future update can blend in
// personalized (AI) prompts via fetchOrGeneratePersonalizedPrompts without
// touching the screens, same pattern as lib/deepConversationsContent.ts.
//
// Reflection lives inside Grow Together, not on Home — there is no shared
// "today's prompt" here; each session shuffles its own random set.

export type ReflectionPrompt = {
  id:   string;
  text: string;
  source?: "curated" | "ai";
};

const PROMPT_TEXTS = [
  "What are you most grateful for today?",
  "How did you love your partner today?",
  "What is one thing you could have handled better?",
  "What is something your partner did that made you smile?",
  "What emotion did you feel most strongly today, and why?",
  "What's a moment today you'd like to remember?",
  "Where did you show patience today — with yourself or someone else?",
  "What's something you're carrying that you haven't said out loud?",
  "How did you show up as a partner today?",
  "What's one thing you need that you haven't asked for?",
  "What are you proud of yourself for this week?",
  "What's a fear or worry you're holding onto right now?",
  "How did you take care of yourself today?",
  "What's something you appreciate about your relationship that you don't say enough?",
  "What would make tomorrow feel a little lighter?",
  "What's a pattern in yourself you're trying to change?",
  "Who or what are you thankful for outside your relationship right now?",
  "What's something small your partner does that means more than they know?",
  "What did today teach you about yourself?",
  "What's one honest thing you'd want your partner to know right now, even if you don't say it yet?",
];

export const REFLECTION_PROMPTS: ReflectionPrompt[] = PROMPT_TEXTS.map((text, i) => ({
  id: `reflection_${i + 1}`,
  text,
  source: "curated" as const,
}));

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getReflectionPrompts(count = 5): ReflectionPrompt[] {
  return shuffle(REFLECTION_PROMPTS).slice(0, count);
}

// ── Future hook — not called yet ──────────────────────────────────────────────
// Mirrors lib/marriageJourneyService.ts's fetchOrGenerate pattern: once wired
// up, this would generate prompts personalized to the user's own check-in
// history, tagged source: "ai". Screens will not need to change.
export async function fetchOrGeneratePersonalizedPrompts(
  _userId: string,
  count = 5,
): Promise<ReflectionPrompt[]> {
  return getReflectionPrompts(count);
}

// Curated conversation starters for Evening Walk's optional prompts toggle.
// Picked deterministically by day-of-year so both partners see the same
// prompt on the same day without needing a shared Firestore doc for it.

export const WALK_CONVERSATION_PROMPTS: string[] = [
  "What's one thing that made you smile today?",
  "What's something you're looking forward to this week?",
  "If we could travel anywhere right now, where would you want to go?",
  "What's a small way I could support you better this week?",
  "What's a memory from this past year you want to hold onto?",
  "What's something you're proud of that you haven't told me about?",
  "What does a perfect Saturday look like for you right now?",
  "What's one habit you'd like us to build together?",
  "What's something you learned recently that surprised you?",
  "What's a dream you've been putting off?",
  "What's your favorite memory of us from this past month?",
  "What's something I do that makes you feel loved?",
  "If you could relive one day from our relationship, which would it be?",
  "What's a challenge you're facing that I might not know about?",
  "What's something about our future together you're excited about?",
  "What's one thing you'd like to try together this year?",
  "Who in your life are you grateful for right now, and why?",
  "What's a small win from today worth celebrating?",
  "What's something you wish we talked about more?",
  "What does feeling truly rested look like for you?",
  "What's a lesson your parents taught you that stuck with you?",
  "What's something you're currently curious about?",
  "What's one way we've grown as a couple this year?",
  "What would make tomorrow a great day for you?",
  "What's a fear you've overcome that you're proud of?",
  "What's something small that always makes your day better?",
  "If you had an extra free hour today, what would you do with it?",
  "What's a compliment you've received that stuck with you?",
];

export function getWalkPromptForToday(): string {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  return WALK_CONVERSATION_PROMPTS[dayOfYear % WALK_CONVERSATION_PROMPTS.length];
}

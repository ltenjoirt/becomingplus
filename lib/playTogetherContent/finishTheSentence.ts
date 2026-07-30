import type { FreeTextPrompt } from "../../components/FreeTextRevealGame";

// Finish the Sentence — warm, open-ended starters each partner completes in
// their own words. Answers stay private until both finish, then reveal side by
// side (never scored — it's not a matching game). Keep them heartfelt and easy
// to answer in a sentence or two. A session draws 10 (see ROUNDS_PER_GAME).
export const FINISH_THE_SENTENCE: FreeTextPrompt[] = [
  { id: "fts1",  prompt: "I feel most loved when you…" },
  { id: "fts2",  prompt: "One thing I admire about you is…" },
  { id: "fts3",  prompt: "A trip I would love for us to take is…" },
  { id: "fts4",  prompt: "Something that always makes me laugh is…" },
  { id: "fts5",  prompt: "This week, I could support you by…" },
  { id: "fts6",  prompt: "My favorite memory of us is…" },
  { id: "fts7",  prompt: "Something I want us to do more of is…" },
  { id: "fts8",  prompt: "In five years, I hope we…" },
  { id: "fts9",  prompt: "The little thing you do that means a lot is…" },
  { id: "fts10", prompt: "Right now, I'm most grateful for…" },
];

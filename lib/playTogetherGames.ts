import { PlayGameType } from "../context/GameSessionContext";
import { WOULD_YOU_RATHER } from "./playTogetherContent/wouldYouRather";
import { THIS_OR_THAT } from "./playTogetherContent/thisOrThat";
import { NEVER_HAVE_I_EVER } from "./playTogetherContent/neverHaveIEver";
import { MOST_LIKELY_TO } from "./playTogetherContent/mostLikelyTo";
import { FINISH_THE_SENTENCE } from "./playTogetherContent/finishTheSentence";
import { CAPTION_THIS } from "./playTogetherContent/captionThis";
import { DRAW_PROMPTS } from "../constants/drawPrompts";
import { PHOTO_PROMPTS } from "../constants/photoPrompts";

// Shared metadata for Play Together's 5 instant conversation games — used by
// the launch point (app/grow-together-category.tsx), the setup screen
// (app/play-game-setup.tsx), and the universal session screen
// (app/play-game-session.tsx).

export const PLAY_GAME_META: Record<PlayGameType, {
  label: string; icon: string; emoji: string; color: string; total: number;
  // One sentence shown on the setup screen — not the in-game intro copy.
  description: string;
  // Truth or Dare has no structured picks to compare, so it skips the
  // Answer Separately / Play Together setup screen entirely and launches
  // straight in, same as before.
  hasComparison: boolean;
}> = {
  would_you_rather:  {
    label: "Would You Rather", icon: "shuffle-outline", emoji: "🤔", color: "#6366F1",
    total: WOULD_YOU_RATHER.length, hasComparison: true,
    description: "Pick between two options each round, then see how many you both chose the same.",
  },
  this_or_that: {
    label: "This or That", icon: "swap-horizontal-outline", emoji: "⚡️", color: "#F97316",
    total: THIS_OR_THAT.length, hasComparison: true,
    description: "Quick-fire picks — see how many of your instincts match.",
  },
  never_have_i_ever: {
    label: "Never Have I Ever", icon: "hand-right-outline", emoji: "🙊", color: "#EC4899",
    total: NEVER_HAVE_I_EVER.length, hasComparison: true,
    description: "Answer honestly, then compare what you have — and haven't — done.",
  },
  most_likely: {
    label: "Most Likely To...", icon: "podium-outline", emoji: "🏆", color: "#22C55E",
    total: MOST_LIKELY_TO.length, hasComparison: true,
    description: "Vote on who's more likely for each prompt, then see where you agree.",
  },
  truth_or_dare: {
    label: "Truth or Dare (Relationship Edition)", icon: "flame-outline", emoji: "🔥", color: "#EF4444",
    total: 5, hasComparison: false,
    description: "Truths and dares built to bring you closer — no comparing answers, just doing them together.",
  },
  finish_sentence: {
    label: "Finish the Sentence", icon: "create-outline", emoji: "✍️", color: "#FF4FA3",
    total: FINISH_THE_SENTENCE.length, hasComparison: true,
    description: "Complete each other's sentences in your own words, then reveal them side by side.",
  },
  caption_this: {
    label: "Caption This", icon: "chatbubble-ellipses-outline", emoji: "💬", color: "#8B5CF6",
    total: CAPTION_THIS.length, hasComparison: true,
    description: "Write the funniest caption for each scene, then see what you both came up with.",
  },
  two_truths_a_lie: {
    label: "Two Truths & a Lie", icon: "eye-outline", emoji: "🕵️", color: "#FF4FA3",
    total: 3, hasComparison: true,
    description: "Write two truths and a lie each, then guess which of your partner's is the lie.",
  },
  draw_together: {
    label: "Draw Together", icon: "brush-outline", emoji: "🎨", color: "#8B5CF6",
    total: 1, hasComparison: true,
    description: "You both get the same prompt — draw it your own way, then reveal both together.",
  },
  photo_prompt: {
    label: "Photo Prompt", icon: "camera-outline", emoji: "📸", color: "#EC4899",
    total: 1, hasComparison: true,
    description: "You both get the same prompt — snap one photo each, then reveal them together.",
  },
  tic_tac_toe: {
    label: "Tic Tac Toe", icon: "grid-outline", emoji: "⭕️", color: "#8B5CF6",
    total: 0, hasComparison: false,
    description: "The classic three-in-a-row duel — take turns and race to a line.",
  },
  connect_four: {
    label: "Connect Four", icon: "ellipse-outline", emoji: "🔴", color: "#EC4899",
    total: 0, hasComparison: false,
    description: "Take turns dropping checkers — line up four before your partner does.",
  },
  dots_and_boxes: {
    label: "Dots & Boxes", icon: "apps-outline", emoji: "🟪", color: "#8B5CF6",
    total: 0, hasComparison: false,
    description: "Draw one edge per turn — complete a square to claim it and go again.",
  },
  hangman: {
    label: "Hangman", icon: "text-outline", emoji: "🔤", color: "#EC4899",
    total: 0, hasComparison: false,
    description: "Take turns guessing letters and solve the hidden word together before you run out.",
  },
};

export const PLAY_GAME_ORDER: PlayGameType[] = ["would_you_rather", "this_or_that", "never_have_i_ever", "most_likely", "truth_or_dare"];

// The full, fixed, ordered question-id list per answer game — stored on a
// session at creation so BOTH partners always answer the identical prompts in
// the identical order (never regenerated when the second partner opens it).
// Shared by the instant launcher (app/game-details.tsx) and the setup /
// play-again screen (app/play-game-setup.tsx) so the two never drift.
export const QUESTION_ID_BANKS: Partial<Record<PlayGameType, string[]>> = {
  would_you_rather:  WOULD_YOU_RATHER.map(q => q.id),
  this_or_that:      THIS_OR_THAT.map(q => q.id),
  never_have_i_ever: NEVER_HAVE_I_EVER.map(q => q.id),
  most_likely:       MOST_LIKELY_TO.map(q => q.id),
  finish_sentence:   FINISH_THE_SENTENCE.map(q => q.id),
  caption_this:      CAPTION_THIS.map(q => q.id),
  // Two Truths & a Lie has two phases per player, not a content bank: "create"
  // (write three statements) then "guess" (pick the partner's lie).
  two_truths_a_lie:  ["create", "guess"],
  // Draw Together's "bank" is the prompt library; one prompt id is drawn per
  // session (ROUNDS_PER_GAME = 1) and stored so both partners share it.
  draw_together:     DRAW_PROMPTS.map(p => p.id),
  // Photo Prompt reuses the same one-prompt-per-session model.
  photo_prompt:      PHOTO_PROMPTS.map(p => p.id),
};

// Maps a new Play Together catalog game id (constants/playGames.ts) to the
// conversation-game framework's PlayGameType. Only games that are actually
// playable today appear here; anything absent surfaces a "coming soon" note
// on the details screen. Adding a future game = one entry here + its content.
export const CATALOG_GAME_TYPE: Record<string, PlayGameType> = {
  "this-or-that":      "this_or_that",
  "never-have-i-ever": "never_have_i_ever",
  "finish-sentence":   "finish_sentence",
  "caption-this":      "caption_this",
  "two-truths-a-lie":  "two_truths_a_lie",
  "draw-together":     "draw_together",
  "photo-prompt":      "photo_prompt",
  "tic-tac-toe":       "tic_tac_toe",
  "connect-four":      "connect_four",
  "dots-and-boxes":    "dots_and_boxes",
  "hangman":           "hangman",
};

// How many prompts a fresh session draws from the game's content bank. Fixed on
// the session at creation (both partners then answer the identical set/order).
// Games without an entry use their full bank.
export const ROUNDS_PER_GAME: Partial<Record<PlayGameType, number>> = {
  this_or_that:      10,
  never_have_i_ever: 10,
  finish_sentence:   10,
  caption_this:      5,
  draw_together:     1, // one shared prompt per session
  photo_prompt:      1,
};

// Deterministic-free shuffle (Fisher–Yates). Only ever used at session creation,
// where the chosen ids are persisted on the session, so both partners still get
// the identical set in the identical order.
function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Build the fixed question-id list for a NEW session: a random subset of the
// bank when the game caps its rounds (variety across replays), otherwise the
// whole bank. Persisted on the session so both partners share it.
export function buildSessionQuestionIds(gameType: PlayGameType): string[] {
  const bank = QUESTION_ID_BANKS[gameType] ?? [];
  const count = ROUNDS_PER_GAME[gameType];
  if (!count || count >= bank.length) return bank;
  return shuffle(bank).slice(0, count);
}

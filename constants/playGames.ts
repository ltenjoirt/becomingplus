// ─────────────────────────────────────────────────────────────────────────────
// Play Together — game catalog (Phase 1: browsing only, no game logic).
//
// ONE source of truth for every game in the Play experience. Adding a future
// game is just one more object in PLAY_GAMES under one of the categories below;
// the home page, category rows, featured hero, and details screen all read from
// here — no screen changes needed. Accents stay within the Us+ Classic palette
// (pink / coral / purple — no teal / green / blue). Artwork is a code-drawn
// placeholder keyed off `icon` + `accent` (Ionicons, never emoji).
//
// The three primary experiences are Conversation, Competition, and Creative.
// ─────────────────────────────────────────────────────────────────────────────

import type { Ionicons } from "@expo/vector-icons";

export type GameCategory =
  | "Conversation" | "Competition" | "Creative";

export type Game = {
  id:          string;
  title:       string;
  description: string;                       // one line
  category:    GameCategory;
  badge:       string;                       // small card badge (e.g. "New", "Popular", "5 min")
  time:        string;                       // estimated play time — details screen
  players:     string;                       // e.g. "2 Players"
  difficulty:  string;                       // e.g. "Easy"
  accent:      string;                       // Us+ palette accent for artwork/gradient
  icon:        keyof typeof Ionicons.glyphMap; // artwork placeholder motif (no emoji)
};

export const GAME_CATEGORIES: GameCategory[] = [
  "Conversation", "Competition", "Creative",
];

// Per-category accent — all within the Us+ Classic pink/coral/purple family.
export const CATEGORY_ACCENT: Record<GameCategory, string> = {
  Conversation:  "#FF4FA3", // pink
  Competition:   "#FF5E7E", // coral
  Creative:      "#8B5CF6", // purple
};

export const CATEGORY_SUBTITLE: Record<GameCategory, string> = {
  Conversation:  "Open up and connect",
  Competition:   "May the best partner win",
  Creative:      "Make something together",
};

const g = (
  id: string, title: string, description: string, category: GameCategory,
  icon: Game["icon"], badge: string, time: string, difficulty: string,
): Game => ({
  id, title, description, category, icon, badge, time, difficulty,
  players: "2 Players",
  accent: CATEGORY_ACCENT[category],
});

export const PLAY_GAMES: Game[] = [
  // ── Conversation ──
  g("this-or-that",       "This or That",         "Quick-fire picks — see how many of your instincts match.", "Conversation", "swap-horizontal-outline", "Popular", "5 min", "Easy"),
  g("never-have-i-ever",  "Never Have I Ever",    "Reveal what you've never done — and learn something new.", "Conversation", "hand-left-outline",   "New",     "5 min",  "Easy"),
  g("two-truths-a-lie",   "Two Truths and a Lie", "Spot the lie hidden between two truths.",           "Conversation", "shuffle-outline",           "3 min",   "3 min",  "Easy"),
  g("finish-sentence",    "Finish the Sentence",  "Complete each other's thoughts and compare.",       "Conversation", "chatbubble-ellipses-outline","5 min",  "5 min",  "Easy"),
  g("twenty-questions",   "20 Questions",         "Guess what they're thinking in twenty or less.",    "Conversation", "help-circle-outline",       "Popular", "10 min", "Medium"),
  g("know-your-partner",  "How Well Do You Know Your Partner?", "Guess what your partner will choose before they answer.", "Conversation", "heart-half-outline", "New", "5 min", "Easy"),

  // ── Competition ──
  g("tic-tac-toe",        "Tic Tac Toe",          "The classic three-in-a-row duel.",                  "Competition", "grid-outline",               "2 min",   "2 min",  "Easy"),
  g("connect-four",       "Connect Four",         "Line up four before your partner does.",            "Competition", "ellipse-outline",            "Popular", "5 min",  "Medium"),
  g("dots-and-boxes",     "Dots & Boxes",         "Draw edges, complete squares, claim the most.",     "Competition", "apps-outline",               "New",     "10 min", "Medium"),
  g("hangman",            "Hangman",              "Guess the word one letter at a time.",              "Competition", "text-outline",               "5 min",   "5 min",  "Easy"),
  g("rock-paper-scissors","Rock Paper Scissors",  "Best of three, winner takes the round.",            "Competition", "hand-right-outline",         "1 min",   "1 min",  "Easy"),

  // ── Creative ──
  g("draw-together",      "Draw Together",        "Sketch a prompt and see who guesses first.",        "Creative", "brush-outline",                 "New",     "10 min", "Easy"),
  g("sketch-and-guess",   "Sketch & Guess",       "Draw it. Guess it. Laugh together.",                "Creative", "color-wand-outline",            "New",     "10 min", "Medium"),
  g("caption-this",       "Caption This",         "Write the funniest caption for a surprise image.",  "Creative", "image-outline",                 "Popular", "5 min",  "Easy"),
  g("photo-prompt",       "Photo Prompt",         "Capture today's challenge together.",               "Creative", "camera-outline",                "Daily",   "5 min",  "Easy"),
];

export function gamesByCategory(category: GameCategory): Game[] {
  return PLAY_GAMES.filter(x => x.category === category);
}

export function getGameById(id?: string): Game | undefined {
  return PLAY_GAMES.find(x => x.id === id);
}

// Featured game rotates once per (local) day across the whole catalog.
export function getFeaturedGame(): Game {
  const daySeed = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return PLAY_GAMES[((daySeed % PLAY_GAMES.length) + PLAY_GAMES.length) % PLAY_GAMES.length];
}

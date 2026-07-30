import type { PlayTogetherGameType } from "../lib/gameHistoryService";
import type { GameCategory } from "./playGames";

// ── Play History metadata (Phase 7A) ──────────────────────────────────────────
// Maps a completed game's type to how it appears in the history timeline: a
// display label, its filter bucket (the 4 history filters), an on-brand accent
// (Us+ pink / coral / purple only), and the artwork scene to reuse from
// gameArt.tsx (with a category fallback for legacy games with no dedicated
// scene). Presentation only — no storage, no engine coupling.
// ──────────────────────────────────────────────────────────────────────────────

export type HistoryFilter = "Conversation" | "Creative" | "Competition" | "Word";
export const HISTORY_FILTERS: HistoryFilter[] = ["Conversation", "Creative", "Competition", "Word"];

export const FILTER_ACCENT: Record<HistoryFilter, string> = {
  Conversation: "#FF4FA3", // pink
  Creative:     "#8B5CF6", // purple
  Competition:  "#FF5E7E", // coral
  Word:         "#EC4899", // pink-magenta
};

// Fallback artwork category when a game has no dedicated scene id.
const FILTER_SCENE_CATEGORY: Record<HistoryFilter, GameCategory> = {
  Conversation: "Conversation",
  Creative:     "Creative",
  Competition:  "Competition",
  Word:         "Competition",
};

type Meta = {
  label:   string;
  filter:  HistoryFilter;
  sceneId?: string;     // catalog id used by gameArt scenes
};

const META: Record<PlayTogetherGameType, Meta> = {
  would_you_rather:  { label: "Would You Rather",  filter: "Conversation" },
  this_or_that:      { label: "This or That",      filter: "Conversation", sceneId: "this-or-that" },
  never_have_i_ever: { label: "Never Have I Ever", filter: "Conversation", sceneId: "never-have-i-ever" },
  most_likely:       { label: "Most Likely To",    filter: "Conversation" },
  truth_or_dare:     { label: "Truth or Dare",     filter: "Conversation" },
  finish_sentence:   { label: "Finish the Sentence", filter: "Conversation", sceneId: "finish-sentence" },
  caption_this:      { label: "Caption This",      filter: "Conversation", sceneId: "caption-this" },
  two_truths_a_lie:  { label: "Two Truths & a Lie", filter: "Conversation", sceneId: "two-truths-a-lie" },
  draw_together:     { label: "Draw Together",     filter: "Creative", sceneId: "draw-together" },
  photo_prompt:      { label: "Photo Prompt",      filter: "Creative", sceneId: "photo-prompt" },
  tic_tac_toe:       { label: "Tic Tac Toe",       filter: "Competition", sceneId: "tic-tac-toe" },
  connect_four:      { label: "Connect Four",      filter: "Competition", sceneId: "connect-four" },
  dots_and_boxes:    { label: "Dots & Boxes",      filter: "Competition", sceneId: "dots-and-boxes" },
  hangman:           { label: "Hangman",           filter: "Word", sceneId: "hangman" },
};

export type HistoryMeta = {
  label:    string;
  filter:   HistoryFilter;
  accent:   string;
  sceneId?: string;
  sceneCategory: GameCategory;
};

export function historyMeta(gameType: PlayTogetherGameType): HistoryMeta {
  const m = META[gameType] ?? { label: gameType, filter: "Competition" as HistoryFilter };
  return {
    label: m.label,
    filter: m.filter,
    accent: FILTER_ACCENT[m.filter],
    sceneId: m.sceneId,
    sceneCategory: FILTER_SCENE_CATEGORY[m.filter],
  };
}

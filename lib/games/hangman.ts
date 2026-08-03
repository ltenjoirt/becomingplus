import { makeWordGameDefinition, WordGameState } from "../wordGame";
import { pickRandomWord, WordCategory } from "../../constants/wordBank";

// ── Hangman — first game on the reusable Word Game Engine (Phase 5D) ───────────
// The ONLY Hangman-specific code: its config. Everything else (guessing state,
// win/loss, turns, sync, replay, history) comes from makeWordGameDefinition →
// the Turn-Based Engine. Future word games (Guess the Word, Categories, Emoji
// Guess…) are built the same way — a different config + word source.
// ──────────────────────────────────────────────────────────────────────────────

export const HANGMAN_MAX_WRONG = 6; // gallows parts: head, body, 2 arms, 2 legs

export const hangman = makeWordGameDefinition({
  gameType: "hangman",
  label: "Hangman",
  maxWrong: HANGMAN_MAX_WRONG,
  pick: () => { const { word, category } = pickRandomWord(); return { word, category }; },
});

// ── Category selection (Phase 3) ──────────────────────────────────────────────
// The starter picks a category; ONE shared word is then drawn from it (stored on
// the board, so both partners get the identical word). Each UI category maps to
// one or more word-bank categories — extend by adding a row here (and, for a
// richer set, words to the bank). `banks: null` = draw from every category.
export type HangmanCategoryKey =
  | "marriage" | "faith" | "date_night" | "food" | "travel" | "movies_tv" | "random";

export type HangmanCategory = { key: HangmanCategoryKey; label: string; icon: string; banks: WordCategory[] | null };

export const HANGMAN_CATEGORIES: HangmanCategory[] = [
  { key: "marriage",  label: "Marriage",    icon: "heart-outline",       banks: ["Relationships"] },
  { key: "faith",     label: "Faith",       icon: "book-outline",        banks: ["Bible"] },
  { key: "date_night", label: "Date Night", icon: "wine-outline",        banks: ["Movies", "Food", "Relationships"] },
  { key: "food",      label: "Food",        icon: "restaurant-outline",  banks: ["Food"] },
  { key: "travel",    label: "Travel",      icon: "airplane-outline",    banks: ["Nature", "General"] },
  { key: "movies_tv", label: "Movies & TV", icon: "film-outline",        banks: ["Movies"] },
  { key: "random",    label: "Random",      icon: "shuffle-outline",     banks: null },
];

export function hangmanCategory(key: HangmanCategoryKey): HangmanCategory {
  return HANGMAN_CATEGORIES.find(c => c.key === key) ?? HANGMAN_CATEGORIES[HANGMAN_CATEGORIES.length - 1];
}

// Build the shared board for a chosen category: ONE word drawn from the mapped
// bank(s), tagged with the chosen category's LABEL (so gameplay shows "Marriage",
// not the underlying bank name). Called once by the starter → initBoard.
export function hangmanBoardForCategory(key: HangmanCategoryKey): WordGameState {
  const cat = hangmanCategory(key);
  const { word } = pickRandomWord(cat.banks ?? undefined);
  return { answer: word.toUpperCase(), category: cat.label, guessed: [], maxWrong: HANGMAN_MAX_WRONG };
}

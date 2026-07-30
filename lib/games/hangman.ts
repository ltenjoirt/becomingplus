import { makeWordGameDefinition } from "../wordGame";
import { pickRandomWord } from "../../constants/wordBank";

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

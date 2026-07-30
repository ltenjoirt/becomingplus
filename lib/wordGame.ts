import { TurnGameDefinition, TurnEvaluation } from "./turnGame";

// ── Word Game Engine — reusable cooperative word-guessing layer (Phase 5D) ────
// Built ON TOP of the Turn-Based Engine: a word game is just a
// TurnGameDefinition whose board is a WordGameState and whose move is a letter.
// So it reuses the SAME shared session, sync, turn ownership, replay, history,
// and notifications — nothing new there. Hangman is the first; future word games
// (Guess the Word, Categories, Word Builder, Emoji Guess, …) reuse this by
// calling makeWordGameDefinition with their own word source + config.
//
// Cooperative: both partners guess toward ONE hidden answer. Solved → a shared
// "win" (no single winner); out of guesses → "lost" (both). Turns alternate
// every guess (no repeatTurn). The answer is stored in the session doc — fine,
// since teammates aren't adversaries and the couple-scoped rules gate access.
// ──────────────────────────────────────────────────────────────────────────────

export type WordGameState = {
  answer:   string;    // uppercase; may contain spaces / hyphens / apostrophes
  category: string;
  guessed:  string[];  // A–Z letters guessed so far, in order
  maxWrong: number;
};
export type WordMove = { letter: string };

// A single uppercase A–Z letter, or null if not a valid guessable letter.
export function normalizeLetter(s: string): string | null {
  const c = (s ?? "").trim().toUpperCase();
  return /^[A-Z]$/.test(c) ? c : null;
}

// Distinct guessable letters in the answer (ignores spaces/punctuation).
export function answerLetters(answer: string): string[] {
  const set = new Set<string>();
  for (const ch of answer.toUpperCase()) if (/[A-Z]/.test(ch)) set.add(ch);
  return [...set];
}

export function isLetterGuessed(state: WordGameState, letter: string): boolean {
  const L = normalizeLetter(letter);
  return !!L && state.guessed.includes(L);
}
export function isCorrectGuess(state: WordGameState, letter: string): boolean {
  const L = normalizeLetter(letter);
  return !!L && answerLetters(state.answer).includes(L);
}
export function wrongGuesses(state: WordGameState): string[] {
  const correct = new Set(answerLetters(state.answer));
  return state.guessed.filter(L => !correct.has(L));
}
export function wrongCount(state: WordGameState): number {
  return wrongGuesses(state).length;
}
export function isSolved(state: WordGameState): boolean {
  return answerLetters(state.answer).every(L => state.guessed.includes(L));
}
export function isFailed(state: WordGameState): boolean {
  return wrongCount(state) >= state.maxWrong;
}

// Per-character view for the UI: non-letters are always shown; letters show once
// guessed, else a blank.
export type MaskedChar = { ch: string; isLetter: boolean; revealed: boolean };
export function maskedWord(state: WordGameState): MaskedChar[] {
  return state.answer.split("").map(ch => {
    const upper = ch.toUpperCase();
    const isLetter = /[A-Z]/.test(upper);
    return { ch, isLetter, revealed: !isLetter || state.guessed.includes(upper) };
  });
}

// Build a Turn-Based Engine definition for a word game. `pick` supplies one
// answer + category per new session (called once at init, race-safe).
export function makeWordGameDefinition(config: {
  gameType: TurnGameDefinition<WordGameState, WordMove>["gameType"];
  label:    string;
  maxWrong: number;
  pick:     () => { word: string; category: string };
}): TurnGameDefinition<WordGameState, WordMove> {
  return {
    gameType: config.gameType,
    label: config.label,
    createBoard: () => {
      const { word, category } = config.pick();
      return { answer: word.toUpperCase(), category, guessed: [], maxWrong: config.maxWrong };
    },
    // Legal = a real A–Z letter not already guessed (blocks repeated guesses).
    isLegalMove: (board, move) => {
      const L = normalizeLetter(move.letter);
      return !!L && !board.guessed.includes(L);
    },
    applyMove: (board, move) => {
      const L = normalizeLetter(move.letter)!;   // guaranteed by isLegalMove
      return { ...board, guessed: [...board.guessed, L] };
    },
    evaluate: (board): TurnEvaluation => {
      if (isSolved(board)) return { status: "win", winnerSeat: null, line: null };  // cooperative win
      if (isFailed(board)) return { status: "lost", winnerSeat: null, line: null }; // cooperative loss
      return { status: "playing" };
    },
    // Turns alternate every guess — no extra-turn hook.
    describeResult: (board, outcome) =>
      outcome.status === "win"
        ? `Solved "${board.answer}" together! 🎉`
        : `${config.label} — the word was "${board.answer}".`,
  };
}

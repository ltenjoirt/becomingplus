// ─────────────────────────────────────────────────────────────────────────────
// Verse Duel recitation comparison — ONE normalization + accuracy check used by
// BOTH the spoken ("voice") and typed ("typed") methods, so neither is easier.
//
// Design goals (from spec):
//   • lowercase, strip punctuation, collapse whitespace, ignore capitalization
//   • normalize a few common speech-to-text variations (digits ↔ words, &→and)
//   • NOT character-for-character — small wording slips are fine
//   • but NOT so loose that major words/phrases can be skipped
//
// Accuracy = order-aware coverage of the EXPECTED verse: the longest common
// subsequence of words (expected vs attempt) ÷ number of expected words. Missing
// or out-of-order major words lower it; harmless extra filler words don't inflate
// it (the denominator is the expected length). Returns correct / almost / incorrect.
// ─────────────────────────────────────────────────────────────────────────────

export type VerseCompareResult = "correct" | "almost" | "incorrect";

const CORRECT_THRESHOLD = 0.85;
const ALMOST_THRESHOLD  = 0.60;

// Common speech-to-text / spelling variations mapped to one canonical form.
const WORD_ALIASES: Record<string, string> = {
  "1": "one", "2": "two", "3": "three", "4": "four", "5": "five",
  "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten",
  "and": "and", "&": "and",
  "lord": "lord", "god": "god",
  "thy": "your", "thine": "your", "thee": "you", "thou": "you", "ye": "you",
  "unto": "to",
};

export function normalizeVerse(input: string): string {
  const lowered = (input ?? "").toLowerCase();
  const stripped = lowered
    .replace(/[’‘`]/g, "'")            // curly → straight apostrophe
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9'\s]/g, " ")      // drop punctuation (keep intra-word apostrophes)
    .replace(/\s+/g, " ")
    .trim();
  const words = stripped
    .split(" ")
    .filter(Boolean)
    .map(w => WORD_ALIASES[w] ?? w);
  return words.join(" ");
}

function toWords(input: string): string[] {
  const n = normalizeVerse(input);
  return n ? n.split(" ") : [];
}

// Longest common subsequence length of two word arrays (order-preserving).
function lcsLength(a: string[], b: string[]): number {
  const n = a.length, m = b.length;
  if (n === 0 || m === 0) return 0;
  let prev = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    const curr = new Array(m + 1).fill(0);
    for (let j = 1; j <= m; j++) {
      curr[j] = a[i - 1] === b[j - 1]
        ? prev[j - 1] + 1
        : Math.max(prev[j], curr[j - 1]);
    }
    prev = curr;
  }
  return prev[m];
}

/**
 * Compare a recitation attempt to the expected verse.
 * `score` is 0..1 (order-aware coverage of the expected verse).
 */
export function compareVerse(expected: string, attempt: string): { score: number; result: VerseCompareResult } {
  const e = toWords(expected);
  const a = toWords(attempt);
  if (e.length === 0) return { score: 0, result: "incorrect" };
  if (a.length === 0) return { score: 0, result: "incorrect" };
  const lcs = lcsLength(e, a);
  const score = lcs / e.length;
  const result: VerseCompareResult =
    score >= CORRECT_THRESHOLD ? "correct"
    : score >= ALMOST_THRESHOLD ? "almost"
    : "incorrect";
  return { score, result };
}

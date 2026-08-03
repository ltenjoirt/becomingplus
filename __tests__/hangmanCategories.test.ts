/**
 * Hangman category selection (Phase 3). The starter picks a category; ONE shared
 * word is drawn from it and stored on the board (so both partners get the same
 * word). Verifies the category catalog and that a chosen category yields a board
 * with a real word FROM that category, tagged with the category's label.
 */
import {
  HANGMAN_CATEGORIES, hangmanCategory, hangmanBoardForCategory, HANGMAN_MAX_WRONG,
} from "../lib/games/hangman";
import { WORD_BANK } from "../constants/wordBank";

describe("HANGMAN_CATEGORIES", () => {
  it("lists the spec categories in order", () => {
    expect(HANGMAN_CATEGORIES.map(c => c.label)).toEqual([
      "Marriage", "Faith", "Date Night", "Food", "Travel", "Movies & TV", "Random",
    ]);
  });
  it("each category has a key + icon; Random draws from every bank", () => {
    for (const c of HANGMAN_CATEGORIES) {
      expect(c.key.length).toBeGreaterThan(0);
      expect(c.icon.length).toBeGreaterThan(0);
    }
    expect(hangmanCategory("random").banks).toBeNull();
    expect(hangmanCategory("food").banks).toEqual(["Food"]);
  });
  it("lookup falls back to Random for an unknown key", () => {
    expect(hangmanCategory("nope" as any).key).toBe("random");
  });
});

describe("hangmanBoardForCategory — one shared word from the chosen category", () => {
  const upper = (arr: string[]) => arr.map(w => w.toUpperCase());

  it("returns a ready board tagged with the chosen category's LABEL", () => {
    const b = hangmanBoardForCategory("marriage");
    expect(b.category).toBe("Marriage");          // label, not the underlying bank name
    expect(b.answer.length).toBeGreaterThan(0);
    expect(b.answer).toBe(b.answer.toUpperCase());
    expect(b.guessed).toEqual([]);
    expect(b.maxWrong).toBe(HANGMAN_MAX_WRONG);
  });

  it("draws the word from the mapped bank(s) — Food", () => {
    const pool = upper(WORD_BANK.Food);
    for (let i = 0; i < 25; i++) expect(pool).toContain(hangmanBoardForCategory("food").answer);
  });

  it("draws the word from the mapped bank(s) — Marriage → Relationships", () => {
    const pool = upper(WORD_BANK.Relationships);
    for (let i = 0; i < 25; i++) expect(pool).toContain(hangmanBoardForCategory("marriage").answer);
  });

  it("Date Night draws from its combined banks (Movies/Food/Relationships)", () => {
    const pool = upper([...WORD_BANK.Movies, ...WORD_BANK.Food, ...WORD_BANK.Relationships]);
    for (let i = 0; i < 25; i++) expect(pool).toContain(hangmanBoardForCategory("date_night").answer);
  });

  it("Random always produces a real word", () => {
    for (let i = 0; i < 25; i++) {
      const b = hangmanBoardForCategory("random");
      expect(b.category).toBe("Random");
      expect(b.answer.length).toBeGreaterThan(0);
    }
  });
});

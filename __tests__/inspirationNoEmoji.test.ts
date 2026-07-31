/**
 * GLOBAL RULE: Today's Inspiration is emoji-free.
 * Emphasis comes from typography/spacing/punctuation — never decorative emoji.
 * This guards the generator so no quote, prompt, reflection, question, or
 * scripture can ever surface an emoji, including future content additions.
 */
import {
  stripInspirationEmoji,
  selectInspirationItem,
  selectRandomInspirationItem,
} from "../constants/InspirationContent";

// Broad pictographic/symbol/flag/variation-selector detector.
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/u;

describe("stripInspirationEmoji", () => {
  it("removes emoji and repairs the spacing left behind", () => {
    expect(stripInspirationEmoji("challenges you to grow 💪 OR accepts you ❤️"))
      .toBe("challenges you to grow OR accepts you");
    expect(stripInspirationEmoji("security 📖 OR mystery 🎭?"))
      .toBe("security OR mystery?");
  });

  it("preserves premium typography (em dash, curly quotes, ellipsis)", () => {
    const s = "Wait — really? “Yes,” she said… ‘truly.’";
    expect(stripInspirationEmoji(s)).toBe(s);
  });
});

describe("generator never emits an emoji", () => {
  it("deterministic daily picks are emoji-free across a full cycle", () => {
    for (const faith of [true, false]) {
      for (let day = 0; day < 400; day++) {
        const it = selectInspirationItem(day, faith, []);
        for (const field of [it.content, it.reference, it.question, it.fullPassage ?? ""]) {
          expect(EMOJI.test(field)).toBe(false);
        }
      }
    }
  });

  it("manual-refresh (random) picks are emoji-free", () => {
    for (let i = 0; i < 300; i++) {
      const it = selectRandomInspirationItem(i % 2 === 0, []);
      for (const field of [it.content, it.reference, it.question, it.fullPassage ?? ""]) {
        expect(EMOJI.test(field)).toBe(false);
      }
    }
  });
});

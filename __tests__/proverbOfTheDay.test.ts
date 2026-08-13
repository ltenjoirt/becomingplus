import {
  PROVERB_CHAPTERS, ALL_PASSAGES, PROVERB_THEMES, chapterOf, passageById,
  PROVERBS_TEXT_VERIFIED, PROVERBS_CHAPTER_COUNT,
} from "../constants/proverbs";
import {
  TRANSLATIONS, DEFAULT_TRANSLATION_ID, PREFERRED_TRANSLATION_ID,
  canEmbedText, embeddableTranslationId, translation,
} from "../constants/bibleTranslations";
import {
  proverbForDay, chapterForDate, proverbChapterForDay, scriptureText,
  scriptureForDisplay, receivedProverb, localDayKey, proverbPlacement,
} from "../lib/proverbOfTheDay";
import {
  getChapterText, hasFullChapter, PROVERBS_VERSE_COUNTS,
} from "../lib/bibleTextSource";
import { noteId, noteDateKey } from "../lib/wisdomKeys";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

// Local dates, constructed with the local Date constructor on purpose — the
// whole rule is about the user's LOCAL calendar day.
const on = (year: number, monthIndex: number, day: number, h = 12) =>
  new Date(year, monthIndex, day, h);

describe("chapter follows the local day of the month", () => {
  it("maps day 1 → Proverbs 1 through day 31 → Proverbs 31", () => {
    // January 2026 has 31 days, so every mapping is exercised.
    for (let day = 1; day <= 31; day++) {
      expect(chapterForDate(on(2026, 0, day))).toBe(day);
      expect(proverbForDay(on(2026, 0, day))!.reference)
        .toMatch(new RegExp(`^Proverbs ${day}:`));
    }
  });

  // The dates the brief asked to be verified explicitly.
  it.each([
    [1,  "Proverbs 1"],
    [9,  "Proverbs 9"],
    [15, "Proverbs 15"],
    [28, "Proverbs 28"],
    [31, "Proverbs 31"],
  ])("the %ith yields only %s", (day, expected) => {
    const p = proverbForDay(on(2026, 0, day as number))!;
    expect(p.reference.startsWith(`${expected}:`)).toBe(true);
    expect(proverbChapterForDay(on(2026, 0, day as number))).toBe(day);
  });

  it("holds across every month, not just January", () => {
    for (let month = 0; month < 12; month++) {
      for (const day of [1, 9, 15, 28]) {   // days present in every month
        const p = proverbForDay(on(2026, month, day))!;
        expect(p.reference.startsWith(`Proverbs ${day}:`)).toBe(true);
      }
    }
  });

  it("never selects from the wrong chapter", () => {
    for (let day = 1; day <= 31; day++) {
      const p = proverbForDay(on(2026, 0, day))!;
      const chapterNum = Number(p.reference.match(/^Proverbs (\d+):/)![1]);
      expect(chapterNum).toBe(day);
    }
  });
});

describe("stability within a day, rollover at local midnight", () => {
  it("is identical all day, whatever time it is opened", () => {
    const hours = [0, 1, 6, 9, 12, 15, 18, 21, 23];
    const ids = hours.map(h => proverbForDay(on(2026, 7, 9, h))!.id);
    expect(new Set(ids).size).toBe(1);
  });

  it("does not change at 23:59, and does change at 00:00 the next day", () => {
    const lateNight = new Date(2026, 7, 9, 23, 59, 59);
    const midnight  = new Date(2026, 7, 10, 0, 0, 0);
    expect(proverbForDay(lateNight)!.reference).toMatch(/^Proverbs 9:/);
    expect(proverbForDay(midnight)!.reference).toMatch(/^Proverbs 10:/);
  });

  it("advances exactly one chapter per day", () => {
    for (let day = 1; day < 31; day++) {
      const a = chapterForDate(on(2026, 0, day));
      const b = chapterForDate(on(2026, 0, day + 1));
      expect(b).toBe(a + 1);
    }
  });

  it("uses local time, not UTC, for the day key", () => {
    expect(localDayKey(new Date(2026, 7, 9, 23, 30))).toBe("2026-8-9");
    expect(localDayKey(new Date(2026, 7, 10, 0, 30))).toBe("2026-8-10");
  });

  it("rolls into a new month correctly", () => {
    expect(chapterForDate(on(2026, 0, 31))).toBe(31);   // 31 Jan
    expect(chapterForDate(on(2026, 1, 1))).toBe(1);     //  1 Feb
  });

  it("short months simply never reach the high chapters", () => {
    // February 2026 has 28 days — chapters 29-31 don't occur that month, which
    // is inherent to a 31-day system rather than a defect.
    const feb = new Date(2026, 1, 28);
    expect(chapterForDate(feb)).toBe(28);
  });
});

describe("library integrity", () => {
  it("covers all 31 chapters, each with at least one passage", () => {
    expect(PROVERB_CHAPTERS).toHaveLength(PROVERBS_CHAPTER_COUNT);
    for (let n = 1; n <= PROVERBS_CHAPTER_COUNT; n++) {
      const c = chapterOf(n);
      expect(c).toBeDefined();
      expect(c!.passages.length).toBeGreaterThan(0);
    }
  });

  it("chapters are listed once each, in order", () => {
    expect(PROVERB_CHAPTERS.map(c => c.chapter))
      .toEqual(Array.from({ length: PROVERBS_CHAPTER_COUNT }, (_, i) => i + 1));
  });

  // The audit the brief asked for: no passage may sit under the wrong chapter.
  it("every passage's reference matches the chapter it is filed under", () => {
    for (const c of PROVERB_CHAPTERS) {
      for (const p of c.passages) {
        expect(p.reference).toBe(`Proverbs ${c.chapter}:${p.verse}`);
        expect(p.reference).toMatch(/^Proverbs \d+:[\d-]+$/);
      }
    }
  });

  it("has unique, stable passage ids", () => {
    const ids = ALL_PASSAGES.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("stores every passage in the shipped public-domain translation", () => {
    for (const p of ALL_PASSAGES) {
      expect(p.text[DEFAULT_TRANSLATION_ID]).toBeTruthy();
      expect(p.text[DEFAULT_TRANSLATION_ID].trim().length).toBeGreaterThan(15);
    }
  });

  it("keeps Before+ commentary out of the scripture field", () => {
    for (const p of ALL_PASSAGES) {
      expect(p.text[DEFAULT_TRANSLATION_ID]).not.toContain(p.takeaway);
      expect(p.takeaway.length).toBeGreaterThan(20);
      expect(p.takeaway.length).toBeLessThan(240);
    }
  });

  it("covers the themes Before+ is trying to develop", () => {
    for (const t of ["wisdom", "character", "discipline", "communication",
                     "listening", "anger", "conflict", "money", "work",
                     "integrity", "humility", "self_control", "friendship",
                     "decisions", "patience", "generosity", "responsibility",
                     "influences"]) {
      expect(PROVERB_THEMES).toContain(t);
    }
  });

  it("does not force every proverb into a marriage lesson", () => {
    const marriageish = ALL_PASSAGES.filter(p => /marriage|spouse|wedding/i.test(p.takeaway));
    expect(marriageish.length / ALL_PASSAGES.length).toBeLessThan(0.1);
  });

  it("tracks whether the scripture text has been proofread", () => {
    // Asserts the CURRENT state. Flip PROVERBS_TEXT_VERIFIED and this together
    // when the proofread pass is done, so the flag can't drift from reality.
    expect(PROVERBS_TEXT_VERIFIED).toBe(false);
  });

  it("resolves passage ids", () => {
    expect(passageById(ALL_PASSAGES[0].id)).toBe(ALL_PASSAGES[0]);
    expect(passageById("nope")).toBeUndefined();
  });
});

describe("within-chapter rotation", () => {
  it("is fixed for a whole day but can differ between months", () => {
    // Chapter 14 carries several passages, so the month rotation is observable.
    const c14 = chapterOf(14)!;
    expect(c14.passages.length).toBeGreaterThan(1);

    const jan = proverbForDay(on(2026, 0, 14))!;
    const feb = proverbForDay(on(2026, 1, 14))!;
    expect(jan.id).not.toBe(feb.id);
    // …and both still come from chapter 14.
    expect(jan.reference).toMatch(/^Proverbs 14:/);
    expect(feb.reference).toMatch(/^Proverbs 14:/);
  });

  it("a single-passage chapter is stable across months", () => {
    const c23 = chapterOf(23)!;
    expect(c23.passages).toHaveLength(1);
    expect(proverbForDay(on(2026, 0, 23))!.id).toBe(proverbForDay(on(2026, 5, 23))!.id);
  });
});

describe("translation licensing", () => {
  it("only ships translations we may legally embed", () => {
    expect(canEmbedText(DEFAULT_TRANSLATION_ID)).toBe(true);
    expect(translation(DEFAULT_TRANSLATION_ID)!.license).toBe("public-domain");
    for (const t of Object.values(TRANSLATIONS)) {
      expect(["public-domain", "licensed", "reference-only"]).toContain(t.license);
    }
  });

  it("refuses to embed text for a translation we may not", () => {
    expect(canEmbedText("niv")).toBe(false);
    expect(canEmbedText("esv")).toBe(false);
  });

  it("returns null rather than substituting another translation's wording", () => {
    const p = ALL_PASSAGES[0];
    expect(scriptureText(p, "niv")).toBeNull();
    expect(scriptureText(p, DEFAULT_TRANSLATION_ID)).toBeTruthy();
  });
});

// ── RECEIVE: the translation Becoming+ reads from ────────────────────────────
//
// NLT is the intended translation and is registered as such, but its text is
// copyrighted. The invariant these protect is the one that actually matters:
// the app may fall back to wording it holds, and may never call that wording
// NLT.
describe("the preferred translation", () => {
  it("is NLT, and is registered rather than assumed", () => {
    expect(PREFERRED_TRANSLATION_ID).toBe("nlt");
    expect(translation("nlt")).toBeDefined();
    expect(translation("nlt")!.abbreviation).toBe("NLT");
  });

  it("may not be embedded until a licence is on file", () => {
    expect(translation("nlt")!.license).toBe("reference-only");
    expect(canEmbedText("nlt")).toBe(false);
    // No passage may carry NLT wording while that is true.
    for (const p of ALL_PASSAGES) expect(p.text.nlt).toBeUndefined();
  });

  it("falls back to text we may legally show", () => {
    expect(embeddableTranslationId()).toBe(DEFAULT_TRANSLATION_ID);
    expect(canEmbedText(embeddableTranslationId())).toBe(true);
  });

  it("never labels the fallback wording as the preferred translation", () => {
    for (const p of ALL_PASSAGES) {
      const s = scriptureForDisplay(p);
      expect(s.reference).toBe(p.reference);
      expect(s.text).toBe(p.text[s.translationId]);
      expect(canEmbedText(s.translationId)).toBe(true);
      // While NLT is unlicensed the credit must name what is actually rendered.
      expect(s.isPreferred).toBe(false);
      expect(s.abbreviation).toBe(translation(DEFAULT_TRANSLATION_ID)!.abbreviation);
      expect(s.attribution).toBe(translation(DEFAULT_TRANSLATION_ID)!.attribution);
    }
  });

  it("prefers NLT the moment a passage legitimately holds it", () => {
    // Simulates a licensed future without shipping any NLT text: the resolver
    // takes the preferred wording as soon as both the licence and the text are
    // genuinely there.
    const licensed = { ...TRANSLATIONS.web, id: "test", abbreviation: "TEST" };
    TRANSLATIONS.test = licensed;
    try {
      const p = { ...ALL_PASSAGES[0], text: { ...ALL_PASSAGES[0].text, test: "Held wording." } };
      const s = scriptureForDisplay(p, "test");
      expect(s.translationId).toBe("test");
      expect(s.text).toBe("Held wording.");
      expect(s.isPreferred).toBe(true);
    } finally {
      delete TRANSLATIONS.test;
    }
  });
});

// ── RECEIVE → CHOOSE ─────────────────────────────────────────────────────────
describe("the Scripture received is the Scripture the later steps read", () => {
  it("resolves the saved passage, not whatever today would pick", () => {
    const saved = passageById("p022")!;               // Proverbs 4:23
    // A date whose own passage is a different one entirely.
    const other = proverbForDay(on(2026, 0, 9))!;
    expect(other.id).not.toBe(saved.id);
    expect(receivedProverb(saved.id, on(2026, 0, 9))!.id).toBe(saved.id);
  });

  it("falls back to today's passage before RECEIVE has been completed", () => {
    const d = on(2026, 0, 9);
    expect(receivedProverb(undefined, d)!.id).toBe(proverbForDay(d)!.id);
    expect(receivedProverb("does-not-exist", d)!.id).toBe(proverbForDay(d)!.id);
  });
});

describe("faith preference placement", () => {
  it("is prominent for yes, secondary for sometimes, hidden for no", () => {
    expect(proverbPlacement("yes")).toBe("prominent");
    expect(proverbPlacement("sometimes")).toBe("secondary");
    expect(proverbPlacement("no")).toBe("hidden");
    expect(proverbPlacement(undefined)).toBe("hidden");
  });

  it("still resolves a proverb for a user who hid it from Home", () => {
    expect(proverbForDay()).not.toBeNull();
  });
});

// ── 31 Days of Wisdom: chapter text + notes/saves ────────────────────────────
describe("chapter text source", () => {
  it("returns only verses we genuinely hold, and says so", () => {
    for (let ch = 1; ch <= PROVERBS_CHAPTER_COUNT; ch++) {
      const c = getChapterText(ch)!;
      expect(c.chapter).toBe(ch);
      expect(c.book).toBe("Proverbs");
      expect(c.verses.length).toBeGreaterThan(0);
      // We hold curated highlights, not whole chapters — this must be honest.
      expect(c.partial).toBe(true);
      expect(c.verses.length).toBeLessThan(c.totalVerses);
    }
  });

  it("never fabricates a verse to fill a gap", () => {
    const c = getChapterText(9)!;
    const known = new Set(
      chapterOf(9)!.passages.map(p => Number(p.verse.split("-")[0])),
    );
    for (const v of c.verses) expect(known.has(v.verse)).toBe(true);
  });

  it("orders verses ascending and never duplicates one", () => {
    for (let ch = 1; ch <= PROVERBS_CHAPTER_COUNT; ch++) {
      const nums = getChapterText(ch)!.verses.map(v => v.verse);
      expect([...nums].sort((a, b) => a - b)).toEqual(nums);
      expect(new Set(nums).size).toBe(nums.length);
    }
  });

  it("refuses a translation we may not embed", () => {
    expect(getChapterText(9, "niv")).toBeNull();
  });

  it("rejects chapters outside 1-31", () => {
    expect(getChapterText(0)).toBeNull();
    expect(getChapterText(32)).toBeNull();
  });

  it("knows the real length of every chapter", () => {
    for (let ch = 1; ch <= PROVERBS_CHAPTER_COUNT; ch++) {
      expect(PROVERBS_VERSE_COUNTS[ch]).toBeGreaterThan(10);
    }
    // Proverbs 9 is a short chapter; 31 is the acrostic finale.
    expect(PROVERBS_VERSE_COUNTS[9]).toBe(18);
    expect(PROVERBS_VERSE_COUNTS[31]).toBe(31);
  });

  it("reports that no chapter is fully bundled yet", () => {
    for (let ch = 1; ch <= PROVERBS_CHAPTER_COUNT; ch++) {
      expect(hasFullChapter(ch)).toBe(false);
    }
  });
});

describe("today's action", () => {
  it("every passage carries a practical action", () => {
    for (const p of ALL_PASSAGES) {
      expect(p.practicalAction).toBeTruthy();
      expect(p.practicalAction!.length).toBeGreaterThan(20);
      expect(p.practicalAction!.length).toBeLessThan(200);
    }
  });

  it("actions are Before+ commentary, never scripture", () => {
    for (const p of ALL_PASSAGES) {
      expect(p.text[DEFAULT_TRANSLATION_ID]).not.toContain(p.practicalAction);
    }
  });

  it("actions never assume a partner", () => {
    const all = ALL_PASSAGES.map(p => p.practicalAction).join(" ").toLowerCase();
    for (const b of ["your partner", "your spouse", "you both", "you two"]) {
      expect(all).not.toContain(b);
    }
  });
});

describe("notes and saves keys", () => {
  it("files a note by chapter and date so it survives the month turning over", () => {
    expect(noteId(9, "2026-08-09")).toBe("9_2026-08-09");
    expect(noteId(9, "2026-09-09")).not.toBe(noteId(9, "2026-08-09"));
  });

  it("uses a zero-padded local date key that sorts naturally", () => {
    expect(noteDateKey(new Date(2026, 7, 9))).toBe("2026-08-09");
    expect(noteDateKey(new Date(2026, 11, 25))).toBe("2026-12-25");
    // Local, not UTC — the key must not flip before local midnight.
    expect(noteDateKey(new Date(2026, 7, 9, 23, 59))).toBe("2026-08-09");
    expect(noteDateKey(new Date(2026, 7, 10, 0, 1))).toBe("2026-08-10");
  });

  it("wisdom subcollections are swept on account deletion", () => {
    expect(USER_SUBCOLLECTIONS).toContain("wisdomNotes");
    expect(USER_SUBCOLLECTIONS).toContain("savedProverbs");
  });
});

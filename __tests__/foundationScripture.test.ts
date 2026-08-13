import {
  foundationScriptureFor, foundationScripture, foundationChapterFor,
  rankWithinChapter, areaMatchScore, RECENT_SCRIPTURE_WINDOW,
} from "../lib/proverbOfTheDay";
import {
  proverbsDayOfMonth, dayOfMonthFrom, activeScripturePlan, setScripturePlan,
  type ScripturePlan,
} from "../lib/scripturePlan";
import { recentScriptureIds, type TodayState } from "../lib/todayFlow";
import {
  ALL_PASSAGES, chapterOf, passagesForArea, areasForPassage,
  THEME_AREAS, PROVERB_THEMES, PROVERBS_CHAPTER_COUNT, passageById,
} from "../constants/proverbs";
import { BECOMING_AREA_IDS, type BecomingAreaId } from "../constants/becomingAreas";
import { localDateKey } from "../lib/dailyCycle";

// ─────────────────────────────────────────────────────────────────────────────
// The Foundation's Scripture.
//
//   TODAY'S DATE → TODAY'S PROVERBS CHAPTER → THE USER'S AREAS
//     → the best match INSIDE that chapter → RECEIVE
//
// The order is the rule. The calendar decides the chapter and personalisation
// only ever chooses within it, so what is protected here is that no growth area
// can pull a verse out of a different chapter, and that a chapter with nothing
// pointed at the user is allowed to say so rather than forcing a connection.
// ─────────────────────────────────────────────────────────────────────────────

const on = (y: number, mIdx: number, d: number) => localDateKey(new Date(y, mIdx, d));

describe("the calendar decides the chapter", () => {
  it("maps every day of the month onto its own chapter", () => {
    for (let day = 1; day <= 31; day++) {
      const key = on(2026, 0, day);                 // January 2026 has 31 days
      expect(foundationChapterFor(key)).toBe(day);
      expect(foundationScriptureFor({ dateKey: key })!.reference)
        .toMatch(new RegExp(`^Proverbs ${day}:`));
    }
  });

  it("restarts at Proverbs 1 when a new month begins", () => {
    expect(foundationChapterFor(on(2026, 0, 31))).toBe(31);
    expect(foundationChapterFor(on(2026, 1, 1))).toBe(1);
    expect(foundationScriptureFor({ dateKey: on(2026, 1, 1) })!.reference)
      .toMatch(/^Proverbs 1:/);
  });

  it("draws from Proverbs and nothing else", () => {
    for (let i = 0; i < 200; i++) {
      const p = foundationScriptureFor({
        dateKey: on(2026, i % 12, (i % 28) + 1),
        areas: ["finances", "faith", "health"],
      })!;
      expect(p.reference).toMatch(/^Proverbs \d+:/);
    }
  });

  it("reads the local date key, never a clock of its own", () => {
    expect(dayOfMonthFrom("2026-08-17")).toBe(17);
    expect(dayOfMonthFrom("2026-08-01")).toBe(1);
    expect(dayOfMonthFrom("")).toBe(1);              // never throws, never drifts
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "..", "lib/scripturePlan.ts"), "utf8");
    expect(src).not.toMatch(/Date\.now|new Date\(|Math\.random/);
  });
});

describe("growth areas choose within that chapter, never outside it", () => {
  /** Chapters carrying a real choice — the only ones personalisation can move. */
  const withChoice = Array.from({ length: PROVERBS_CHAPTER_COUNT }, (_, i) => i + 1)
    .filter(c => (chapterOf(c)?.passages.length ?? 0) > 1);

  it("never leaves the day's chapter, whatever was chosen", () => {
    for (const areas of [
      // Communication and Confidence are onboarding CHIPS; areasForFocus maps
      // them onto relationships and character, which is what is stored.
      ["relationships", "character"],
      ["finances"], ["health", "work"], [],
    ] as BecomingAreaId[][]) {
      for (let day = 1; day <= 31; day++) {
        const key = on(2026, 0, day);
        const picked = foundationScriptureFor({ dateKey: key, areas })!;
        expect(chapterOf(day)!.passages.map(p => p.id)).toContain(picked.id);
      }
    }
  });

  it("takes the best-matching passage the chapter holds", () => {
    for (const areas of [
      ["relationships", "family"], ["work", "discipline"], ["faith"],
    ] as BecomingAreaId[][]) {
      for (const c of withChoice) {
        const pool   = chapterOf(c)!.passages;
        const picked = foundationScriptureFor({ dateKey: on(2026, 0, c), areas })!;
        const best   = Math.max(...pool.map(p => areaMatchScore(p, areas)));
        expect({ c, score: areaMatchScore(picked, areas) }).toEqual({ c, score: best });
      }
    }
  });

  it("gives two different users different verses from the same chapter", () => {
    const differing = withChoice.filter(c => {
      const key = on(2026, 0, c);
      return foundationScriptureFor({ dateKey: key, areas: ["finances", "work"] })!.id
          !== foundationScriptureFor({ dateKey: key, areas: ["relationships"] })!.id;
    });
    expect(differing.length).toBeGreaterThan(0);
  });

  it("scores only what a passage genuinely speaks to", () => {
    const p = passageById("p022")!;                       // Proverbs 4:23
    expect(areaMatchScore(p, areasForPassage(p))).toBe(areasForPassage(p).length);
    expect(areaMatchScore(p, [])).toBe(0);
    const unrelated = BECOMING_AREA_IDS.filter(a => !areasForPassage(p).includes(a));
    expect(areaMatchScore(p, unrelated)).toBe(0);
  });
});

describe("a chapter with no strong match says so", () => {
  it("still returns a passage from that chapter", () => {
    for (let day = 1; day <= 31; day++) {
      // An area no passage in the day's chapter need speak to.
      const picked = foundationScriptureFor({
        dateKey: on(2026, 0, day), areas: ["future_marriage"],
      });
      expect(picked).not.toBeNull();
      expect(chapterOf(day)!.passages.map(p => p.id)).toContain(picked!.id);
    }
  });

  it("prefers broadly applicable wisdom when nothing matches", () => {
    const chapters = Array.from({ length: 31 }, (_, i) => i + 1);
    const noMatch = chapters.filter(c =>
      chapterOf(c)!.passages.every(p => areaMatchScore(p, ["finances"]) === 0)
      && chapterOf(c)!.passages.some(p => p.themes.includes("wisdom"))
      && chapterOf(c)!.passages.some(p => !p.themes.includes("wisdom")));
    for (const c of noMatch) {
      const picked = foundationScriptureFor({ dateKey: on(2026, 0, c), areas: ["finances"] })!;
      expect({ c, wisdom: picked.themes.includes("wisdom") })
        .toEqual({ c, wisdom: true });
    }
  });

  it("never rewrites Scripture to look more relevant than it is", () => {
    // The pick returns library passages by reference — there is no path here
    // that could edit, trim or re-tag one.
    const byId = new Map(ALL_PASSAGES.map(p => [p.id, p]));
    for (let day = 1; day <= 31; day++) {
      const picked = foundationScriptureFor({ dateKey: on(2026, 0, day), areas: ["health"] })!;
      expect(picked).toBe(byId.get(picked.id));
    }
  });
});

describe("the verse is locked for the day", () => {
  const draw = { dateKey: "2026-08-17", areas: ["character", "work"] as BecomingAreaId[] };

  it("answers identically however many times it is asked", () => {
    const first = foundationScriptureFor(draw)!;
    for (let i = 0; i < 25; i++) expect(foundationScriptureFor(draw)!.id).toBe(first.id);
  });

  it("has no clock or randomness to move it", () => {
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "..", "lib/proverbOfTheDay.ts"), "utf8");
    const fn = src.slice(src.indexOf("export function rankWithinChapter"));
    expect(fn).not.toMatch(/Math\.random|Date\.now|new Date\(/);
  });

  it("hands back the RECEIVED verse over any later draw", () => {
    const saved = chapterOf(3)!.passages[0];
    expect(foundationScripture(saved.id, draw)!.id).toBe(saved.id);
    // Changing areas afterwards cannot rewrite what was already received.
    expect(foundationScripture(saved.id, { ...draw, areas: ["health"] })!.id).toBe(saved.id);
    expect(foundationScripture(null, draw)!.id).toBe(foundationScriptureFor(draw)!.id);
  });

  it("breaks a genuine tie by what was seen longest ago", () => {
    // Only where the chapter's passages are equally good for this user: an
    // equal area score AND equally broad. Where one IS the better match, being
    // seen last month is not a reason to hand over a worse verse.
    const areas: BecomingAreaId[] = [];
    const tied = Array.from({ length: 31 }, (_, i) => i + 1).find(c => {
      const ps = chapterOf(c)!.passages;
      return ps.length > 1 && ps.every(p => !p.themes.includes("wisdom"));
    })!;
    expect(tied).toBeDefined();

    const jan = foundationScriptureFor({ dateKey: on(2026, 0, tied), areas })!;
    const feb = foundationScriptureFor({
      dateKey: on(2026, 1, tied), areas, recentIds: [jan.id],
    })!;
    expect(feb.id).not.toBe(jan.id);
  });

  it("keeps the better match even when it was the last one seen", () => {
    const areas: BecomingAreaId[] = ["relationships", "family"];
    const decisive = Array.from({ length: 31 }, (_, i) => i + 1).find(c => {
      const scores = chapterOf(c)!.passages.map(p => areaMatchScore(p, areas));
      return scores.length > 1 && new Set(scores).size === scores.length;
    })!;
    const best = foundationScriptureFor({ dateKey: on(2026, 0, decisive), areas })!;
    const again = foundationScriptureFor({
      dateKey: on(2026, 1, decisive), areas, recentIds: [best.id],
    })!;
    expect(again.id).toBe(best.id);
  });
});

describe("the no-repeat memory is the user's own history", () => {
  const day = (date: string, scriptureId?: string): TodayState =>
    ({ date, step: "receive", ...(scriptureId ? { scriptureId } : {}) });

  it("reads previous days, newest first, and never today", () => {
    const days = [
      day("2026-08-12", "p_today"), day("2026-08-11", "p_b"),
      day("2026-08-09", "p_a"), day("2026-08-10"),
    ];
    expect(recentScriptureIds(days, "2026-08-12")).toEqual(["p_b", "p_a"]);
  });

  it("looks back only as far as the window", () => {
    const days = Array.from({ length: 40 }, (_, i) =>
      day(localDateKey(new Date(2026, 0, 1 + i)), `p${i}`));
    expect(recentScriptureIds(days, "2026-06-01", RECENT_SCRIPTURE_WINDOW)).toHaveLength(30);
    expect(recentScriptureIds(days, "2026-06-01", RECENT_SCRIPTURE_WINDOW)[0]).toBe("p39");
  });

  it("is empty for a first-ever Foundation", () => {
    expect(recentScriptureIds([], "2026-08-12")).toEqual([]);
  });
});

describe("passages are tagged to growth areas through their own themes", () => {
  it("maps every theme in the library onto real areas", () => {
    for (const theme of PROVERB_THEMES) {
      expect({ theme, mapped: !!THEME_AREAS[theme]?.length }).toEqual({ theme, mapped: true });
      for (const a of THEME_AREAS[theme]) expect(BECOMING_AREA_IDS).toContain(a);
    }
  });

  it("gives all twelve areas something in the library", () => {
    for (const area of BECOMING_AREA_IDS) {
      expect({ area, has: passagesForArea(area).length > 0 }).toEqual({ area, has: true });
    }
  });
});

describe("Proverbs is the only source, but not the only possible one", () => {
  it("ships exactly one plan, and it is the day-of-month rule", () => {
    expect(activeScripturePlan()).toBe(proverbsDayOfMonth);
    expect(activeScripturePlan().book).toBe("Proverbs");
    expect(activeScripturePlan().id).toBe("proverbs_day_of_month");
  });

  it("gives every date a non-empty pool", () => {
    for (let day = 1; day <= 31; day++) {
      const eligible = proverbsDayOfMonth.eligibleFor(on(2026, 0, day));
      expect(eligible.chapter).toBe(day);
      expect(eligible.passages.length).toBeGreaterThan(0);
    }
  });

  it("selects within whatever pool a plan supplies, without knowing the book", () => {
    // A stand-in for a future book or reading plan. The engine must personalise
    // inside it exactly as it does inside a Proverbs chapter.
    const only = ALL_PASSAGES.filter(p => p.themes.includes("money")).slice(0, 3);
    const plan: ScripturePlan = {
      id: "test_plan", book: "Test",
      eligibleFor: k => ({ planId: "test_plan", book: "Test", chapter: 1, passages: only }),
    };
    setScripturePlan(plan);
    try {
      const picked = foundationScriptureFor({ dateKey: "2026-08-17", areas: ["finances"] })!;
      expect(only.map(p => p.id)).toContain(picked.id);
      expect(areaMatchScore(picked, ["finances"])).toBeGreaterThan(0);
      expect(foundationChapterFor("2026-08-17")).toBe(1);
    } finally {
      setScripturePlan(proverbsDayOfMonth);
    }
    expect(activeScripturePlan()).toBe(proverbsDayOfMonth);
  });

  it("ranks a supplied pool without caring where it came from", () => {
    const pool = chapterOf(15)!.passages;
    const ranked = rankWithinChapter(pool, { dateKey: "2026-08-15", areas: ["relationships"] });
    expect(ranked).toHaveLength(pool.length);
    expect(new Set(ranked.map(p => p.id))).toEqual(new Set(pool.map(p => p.id)));
  });
});

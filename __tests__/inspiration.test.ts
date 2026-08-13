import fs from "fs";
import path from "path";
import {
  CATEGORIES, CATEGORY_IDS, CATEGORY_LABEL, FAITH_ONLY_CATEGORIES,
  ALL_INSPIRATIONS, categoryPool, inspirationById, sanitize, stripEmoji, isQuotation,
  type InspirationCategory,
} from "../constants/inspiration";
import {
  getDailyInspiration, getHistoricalInspiration, getDailySet, getInspirationById,
  getFeaturedInspiration, getHistoricalFeatured, reflectionPrompt,
  inspirationCategories, categoriesForArea, libraryStats,
  makeSaved, isSaved, savedList, getSavedInspirations, resolveSaved,
  CYCLE_LENGTH,
} from "../lib/inspiration";
import { cyclePermutation, cycleOrder, dailyIndex, hashString } from "../lib/dailyInspiration";
import { BECOMING_AREA_IDS } from "../constants/becomingAreas";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

// ─────────────────────────────────────────────────────────────────────────────
// Daily Inspiration.
//
// Two things are being protected here. First the CONTENT — 900 hand-written
// entries, where the realistic failure is not a crash but repetition nobody
// notices. Second the ROTATION, where the failure is a card that changes when
// it should not, or a historical date that quietly rewrites itself.
// ─────────────────────────────────────────────────────────────────────────────

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9, 0, 0);

// ── Shape ────────────────────────────────────────────────────────────────────

describe("every category is complete", () => {
  it("has eighteen categories", () => {
    expect(CATEGORY_IDS).toHaveLength(18);
    expect(new Set(CATEGORY_IDS).size).toBe(18);
  });

  it("gives every category exactly fifty entries", () => {
    // Load-bearing, not cosmetic: the rotation treats 50 as the cycle length,
    // so a category with 49 would silently desynchronise from its own history.
    for (const c of CATEGORY_IDS) {
      expect({ category: c, n: categoryPool(c).length })
        .toEqual({ category: c, n: CYCLE_LENGTH });
    }
    expect(libraryStats()).toEqual({ categories: 18, perCategory: 50, total: 900 });
  });

  it("uses a unique id for every entry in the whole library", () => {
    const ids = ALL_INSPIRATIONS.map(i => i.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect(ids).toHaveLength(900);
  });

  it("gives every entry its own Think About It", () => {
    for (const i of ALL_INSPIRATIONS) {
      expect(i.reflection.trim().length).toBeGreaterThan(20);
      expect(i.inspiration.trim().length).toBeGreaterThan(10);
    }
  });

  it("labels every category and maps it to real growth areas", () => {
    for (const c of CATEGORIES) {
      expect(CATEGORY_LABEL[c.id]).toBe(c.label);
      expect(c.label).toBe(c.label.toUpperCase());
      expect(c.areas.length).toBeGreaterThan(0);
      for (const a of c.areas) expect(BECOMING_AREA_IDS).toContain(a);
    }
  });

  it("tags every entry with its own category", () => {
    for (const c of CATEGORY_IDS) {
      for (const i of categoryPool(c)) expect(i.category).toBe(c);
    }
  });
});

// ── Duplicates ───────────────────────────────────────────────────────────────

const STOP = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "been", "being", "to", "of",
  "and", "or", "but", "in", "on", "at", "for", "with", "from", "by", "as", "that",
  "this", "these", "those", "it", "its", "you", "your", "yours", "not", "no",
  "do", "does", "did", "have", "has", "had", "will", "would", "can", "could",
  "what", "which", "who", "when", "where", "how", "why", "than", "then", "so",
  "if", "about", "into", "out", "up", "down", "more", "most", "much", "very",
  "one", "two", "some", "any", "all", "every", "there", "their", "them", "they",
  "he", "she", "his", "her", "we", "us", "our", "i", "me", "my", "am",
]);

const tokens = (s: string): Set<string> =>
  new Set(
    s.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/)
      .filter(w => w.length > 2 && !STOP.has(w)),
  );

/** Jaccard overlap — 1.0 is identical, 0 shares no meaningful words. */
function similarity(a: string, b: string): number {
  const ta = tokens(a), tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return shared / (ta.size + tb.size - shared);
}

function nearDuplicates(pick: (i: typeof ALL_INSPIRATIONS[number]) => string, threshold: number) {
  const out: string[] = [];
  for (let i = 0; i < ALL_INSPIRATIONS.length; i++) {
    for (let j = i + 1; j < ALL_INSPIRATIONS.length; j++) {
      const score = similarity(pick(ALL_INSPIRATIONS[i]), pick(ALL_INSPIRATIONS[j]));
      if (score >= threshold) {
        out.push(`${ALL_INSPIRATIONS[i].id}/${ALL_INSPIRATIONS[j].id} ${score.toFixed(2)}`);
      }
    }
  }
  return out;
}

describe("nothing is said twice", () => {
  const exactDupes = (pick: (i: typeof ALL_INSPIRATIONS[number]) => string) => {
    const seen = new Map<string, string>();
    const out: string[] = [];
    for (const i of ALL_INSPIRATIONS) {
      const key = pick(i).toLowerCase().replace(/[^a-z0-9]/g, "");
      if (seen.has(key)) out.push(`${seen.get(key)} == ${i.id}`);
      else seen.set(key, i.id);
    }
    return out;
  };

  it("has no exact duplicate inspirations", () => {
    expect(exactDupes(i => i.inspiration)).toEqual([]);
  });

  it("has no exact duplicate reflections", () => {
    expect(exactDupes(i => i.reflection)).toEqual([]);
  });

  it("has no near-duplicate inspirations", () => {
    // Catches the real failure mode in a hand-written library of this size:
    // the same thought rephrased in two categories without anyone noticing.
    expect(nearDuplicates(i => i.inspiration, 0.6)).toEqual([]);
  });

  it("has no near-duplicate reflections", () => {
    expect(nearDuplicates(i => i.reflection, 0.6)).toEqual([]);
  });

  it("does not fall back on one stock reflection question", () => {
    // The brief called this out specifically. Shared openers are unavoidable in
    // English — "what are you" leads many DIFFERENT questions — so what matters
    // is that no single phrasing dominates.
    const openers = new Map<string, number>();
    for (const i of ALL_INSPIRATIONS) {
      const first = i.reflection.toLowerCase().split(/\s+/).slice(0, 3).join(" ");
      openers.set(first, (openers.get(first) ?? 0) + 1);
    }
    const worst = [...openers.entries()].sort((a, b) => b[1] - a[1])[0];
    expect(worst[1] / ALL_INSPIRATIONS.length).toBeLessThan(0.08);
  });

  it("varies the shape of the reflection, not just the words", () => {
    // The brief asked for a mix: one strong question, two questions, something
    // to notice, an assumption challenged, a small action suggested.
    const noQuestion  = ALL_INSPIRATIONS.filter(i => !i.reflection.includes("?")).length;
    const twoOrMore   = ALL_INSPIRATIONS.filter(i => (i.reflection.match(/\?/g) ?? []).length >= 2).length;
    const notAQuestion = ALL_INSPIRATIONS.filter(
      i => !/^(what|where|who|when|why|how|which|is|are|do|does|did|have|has|can|could|would|if)\b/i
        .test(i.reflection),
    ).length;

    expect(noQuestion).toBeGreaterThan(100);       // statements and instructions
    expect(twoOrMore).toBeGreaterThan(20);         // genuine two-question prompts
    expect(notAQuestion).toBeGreaterThan(250);     // opens some other way
  });
});

// ── Voice ────────────────────────────────────────────────────────────────────

describe("the writing meets the brief", () => {
  it("is emoji-free", () => {
    for (const i of ALL_INSPIRATIONS) {
      expect(stripEmoji(i.inspiration)).toBe(i.inspiration);
      expect(stripEmoji(i.reflection)).toBe(i.reflection);
    }
  });

  it("keeps inspirations short enough to land", () => {
    for (const i of ALL_INSPIRATIONS) {
      expect({ id: i.id, ok: i.inspiration.split(/\s+/).length <= 32 })
        .toEqual({ id: i.id, ok: true });
    }
  });

  it("keeps reflections to roughly one to three sentences", () => {
    for (const i of ALL_INSPIRATIONS) {
      const sentences = i.reflection.split(/[.?!]+\s/).filter(Boolean).length;
      expect({ id: i.id, ok: sentences <= 4 && i.reflection.split(/\s+/).length <= 60 })
        .toEqual({ id: i.id, ok: true });
    }
  });

  it("avoids the generic motivational register", () => {
    const banned = [
      /\bbelieve in yourself\b/i, /\bnever give up\b/i, /\byou can do anything\b/i,
      /\bfollow your dreams\b/i, /\breach for the stars\b/i, /\byou got this\b/i,
      /\banything is possible\b/i, /\bbe your best self\b/i,
    ];
    for (const i of ALL_INSPIRATIONS) {
      for (const rx of banned) expect(`${i.id}: ${i.inspiration}`).not.toMatch(rx);
    }
  });

  it("adds no scores, streaks, or completion language", () => {
    const banned = [/\bstreaks?\b/i, /\bXP\b/, /\bbadges?\b/i, /\blevel up\b/i];
    for (const i of ALL_INSPIRATIONS) {
      for (const rx of banned) {
        expect(`${i.id}: ${i.inspiration} ${i.reflection}`).not.toMatch(rx);
      }
    }
  });

  it("does not assume the reader is married or a parent", () => {
    // Family has to work for someone single with no children.
    const assumes = /\byour (?:husband|wife|spouse|kids|children|marriage)\b/i;
    for (const i of categoryPool("family")) {
      expect(`${i.id}: ${i.inspiration}`).not.toMatch(assumes);
    }
  });

  it("keeps Stewardship broader than money", () => {
    const pool = categoryPool("finances");
    const moneyWords = /\b(money|spend|spending|save|savings|budget|debt|cost|pay|paid|price|income|financial|finances|purchase|buy|bought|cheap|expensive)\b/i;
    const aboutMoney = pool.filter(i => moneyWords.test(i.inspiration)).length;
    // Time, attention, talent, maintenance and contentment must carry their share.
    expect(aboutMoney).toBeLessThan(pool.length * 0.6);
  });
});

// ── Attribution ──────────────────────────────────────────────────────────────

describe("attribution is honest", () => {
  it("attributes only the two externally sourced categories", () => {
    for (const i of ALL_INSPIRATIONS) {
      if (i.reference) expect(["verse", "quote"]).toContain(i.category);
    }
  });

  it("gives every verse and quote an actual reference", () => {
    for (const c of ["verse", "quote"] as InspirationCategory[]) {
      for (const i of categoryPool(c)) {
        expect({ id: i.id, ok: !!i.reference }).toEqual({ id: i.id, ok: true });
      }
    }
  });

  it("keeps the library overwhelmingly original Becoming+ writing", () => {
    const attributed = ALL_INSPIRATIONS.filter(i => i.reference).length;
    expect(attributed).toBe(100);
    expect(attributed / ALL_INSPIRATIONS.length).toBeLessThan(0.15);
  });

  it("quotes only material that carries a source", () => {
    // Quote marks appear on external material and nothing else, so original
    // writing is never presented as somebody's saying.
    for (const i of ALL_INSPIRATIONS) expect(isQuotation(i)).toBe(!!i.reference);
  });

  it("cites verses by book chapter and verse", () => {
    for (const i of categoryPool("verse")) {
      expect({ id: i.id, ref: i.reference })
        .toEqual({ id: i.id, ref: expect.stringMatching(/^[1-3]?\s?[A-Za-z]+ \d+:\d+$/) });
    }
  });

  it("does not repeat a famous misattribution", () => {
    // Comments stripped: this file DISCUSSES the misattributions it avoids.
    const src = fs.readFileSync(
      path.join(__dirname, "..", "constants/inspiration/quote.ts"), "utf8",
    ).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    // "We are what we repeatedly do" is Will Durant summarising Aristotle. If it
    // appears at all it must be credited to Durant.
    if (/repeatedly do/.test(src)) expect(src).toMatch(/Will Durant/);
    // Two more that are routinely credited to the wrong person.
    expect(src).not.toMatch(/Humility is not thinking less of yourself[\s\S]{0,120}Lewis/);
    expect(src).not.toMatch(/What lies behind us[\s\S]{0,120}Emerson/);
  });
});

// ── Rotation ─────────────────────────────────────────────────────────────────

describe("the rotation is a permutation, not a dice roll", () => {
  it("visits every index exactly once per cycle", () => {
    for (const c of CATEGORY_IDS.slice(0, 4)) {
      for (const cycle of [0, 1, 7]) {
        const order = cycleOrder(c, cycle, 50);
        expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 50 }, (_, i) => i));
      }
    }
  });

  it("shuffles differently on each lap", () => {
    expect(cyclePermutation("family", 0, 50)).not.toEqual(cyclePermutation("family", 1, 50));
  });

  it("gives different categories different orders on the same day", () => {
    expect(cycleOrder("family", 0, 50)).not.toEqual(cycleOrder("friendship", 0, 50));
  });

  it("never repeats an item across the seam between laps", () => {
    // The one place a 50-day no-repeat guarantee could still show the same card
    // two days running.
    for (const c of CATEGORY_IDS) {
      for (let cycle = 1; cycle <= 6; cycle++) {
        const previousLast = cycleOrder(c, cycle - 1, 50)[49];
        const nextFirst    = cycleOrder(c, cycle, 50)[0];
        expect({ c, cycle, repeat: previousLast === nextFirst })
          .toEqual({ c, cycle, repeat: false });
      }
    }
  });

  it("shows all fifty exactly once within an aligned lap", () => {
    // Aligned to a cycle boundary, which is what the permutation guarantees.
    const start = 20_000 - (20_000 % 50);
    const seen = new Set<number>();
    for (let d = 0; d < 50; d++) seen.add(dailyIndex("family", start + d, 50));
    expect(seen.size).toBe(50);
  });

  it("keeps at least eleven days between any two showings", () => {
    // A rolling fifty-day window CANNOT be repeat-free while also reshuffling
    // each lap — the two are mathematically exclusive, and the brief asked for
    // the reshuffle. So the guarantee is the aligned lap plus a ten-wide seam
    // guard, and this pins the real minimum gap it produces.
    for (const c of ["family", "friendship", "learning", "finances"]) {
      const lastSeen = new Map<number, number>();
      let worst = Infinity;
      for (let d = 0; d < 500; d++) {
        const idx = dailyIndex(c, 20_000 + d, 50);
        if (lastSeen.has(idx)) worst = Math.min(worst, d - lastSeen.get(idx)!);
        lastSeen.set(idx, d);
      }
      expect({ c, worst }).toEqual({ c, worst: expect.any(Number) });
      expect(worst).toBeGreaterThanOrEqual(11);
    }
  });

  it("covers two full laps with no consecutive repeat", () => {
    let previous = "";
    for (let d = 0; d < 100; d++) {
      const item = getDailyInspiration("learning", new Date(2026, 0, 1 + d))!;
      expect(item.id).not.toBe(previous);
      previous = item.id;
    }
  });

  it("is a pure function of its inputs", () => {
    expect(dailyIndex("family", 20_000, 50)).toBe(dailyIndex("family", 20_000, 50));
    expect(hashString("family:0")).toBe(hashString("family:0"));
  });

  it("handles a day index of zero and does not break on negatives", () => {
    expect(dailyIndex("family", 0, 50)).toBeGreaterThanOrEqual(0);
    expect(dailyIndex("family", -1, 50)).toBeGreaterThanOrEqual(0);
    expect(dailyIndex("family", -1, 50)).toBeLessThan(50);
  });
});

// ── The guarantees the brief asked for ───────────────────────────────────────

describe("today's card holds still", () => {
  it("is identical when read repeatedly on the same day", () => {
    const at9  = getDailyInspiration("family", day(2026, 8, 9))!;
    const at23 = getDailyInspiration("family", new Date(2026, 7, 9, 23, 59, 0))!;
    expect(at9.id).toBe(at23.id);
  });

  it("does not change when the app restarts", () => {
    // Nothing is cached, so a cold start recomputes the same answer by
    // definition. This asserts the property rather than the mechanism.
    expect(getDailyInspiration("work", day(2026, 8, 9))!.id)
      .toBe(getDailyInspiration("work", day(2026, 8, 9))!.id);
  });

  it("does not reroll when the user switches category and back", () => {
    const before = getDailyInspiration("family", day(2026, 8, 9))!.id;
    getDailyInspiration("friendship", day(2026, 8, 9));
    getDailyInspiration("learning", day(2026, 8, 9));
    expect(getDailyInspiration("family", day(2026, 8, 9))!.id).toBe(before);
  });

  it("is unaffected by who is signed in", () => {
    // The account is not an input anywhere in the selection path.
    const src = fs.readFileSync(path.join(__dirname, "..", "lib/inspiration.ts"), "utf8");
    expect(src).not.toMatch(/\baccountId\b/);
    expect(src).not.toMatch(/\buid\b/);
  });

  it("changes on the next local day, in every category", () => {
    for (const c of CATEGORY_IDS) {
      const today    = getDailyInspiration(c, day(2026, 8, 9))!.id;
      const tomorrow = getDailyInspiration(c, day(2026, 8, 10))!.id;
      expect({ c, same: today === tomorrow }).toEqual({ c, same: false });
    }
  });

  it("rolls over on the LOCAL calendar date, not a UTC boundary", () => {
    // Two instants on the same local day but potentially different UTC days.
    const earlyLocal = new Date(2026, 7, 9, 0, 30, 0);
    const lateLocal  = new Date(2026, 7, 9, 23, 30, 0);
    expect(getDailyInspiration("family", earlyLocal)!.id)
      .toBe(getDailyInspiration("family", lateLocal)!.id);
    expect(getDailyInspiration("family", new Date(2026, 7, 10, 0, 30, 0))!.id)
      .not.toBe(getDailyInspiration("family", earlyLocal)!.id);
  });

  it("gives each category its own item on a given day", () => {
    const set = getDailySet(true, day(2026, 8, 9));
    expect(set).toHaveLength(18);
    expect(new Set(set.map(i => i.category)).size).toBe(18);
  });
});

describe("history stays true", () => {
  it("resolves a past date to what that date actually held", () => {
    expect(getHistoricalInspiration("family", "2026-08-09")!.id)
      .toBe(getDailyInspiration("family", day(2026, 8, 9))!.id);
  });

  it("returns the same answer for a past date no matter when it is asked", () => {
    expect(getHistoricalInspiration("friendship", "2025-03-14")!.id)
      .toBe(getHistoricalInspiration("friendship", "2025-03-14")!.id);
  });

  it("keeps distinct days distinct across a long span", () => {
    expect(getHistoricalInspiration("learning", "2024-01-02")!.id)
      .not.toBe(getHistoricalInspiration("learning", "2024-01-01")!.id);
  });

  it("survives a bad date key rather than throwing", () => {
    expect(getHistoricalInspiration("family", "nonsense")).toBeNull();
  });

  it("is stable against the content files being reordered", () => {
    // The pool is sorted by id, so editing a file's line order cannot reassign
    // which inspiration a past date resolves to.
    const ids = categoryPool("family").map(i => i.id);
    expect([...ids].sort()).toEqual(ids);
  });
});

// ── Faith gating ─────────────────────────────────────────────────────────────

describe("faith content is gated by category, never by item", () => {
  it("hides whole faith categories when faith is off", () => {
    const off = inspirationCategories(false);
    expect(off).not.toContain("verse");
    expect(off).not.toContain("faith");
    expect(off).toHaveLength(16);
    expect(inspirationCategories(true)).toHaveLength(18);
  });

  it("leaves every visible category with its full fifty", () => {
    // This is why gating is per category: thinning items inside one would break
    // its rotation cycle.
    for (const c of inspirationCategories(false)) {
      expect(categoryPool(c)).toHaveLength(50);
    }
  });

  it("marks exactly the faith-only categories", () => {
    expect(new Set(FAITH_ONLY_CATEGORIES)).toEqual(new Set(["faith", "verse"]));
  });

  it("still offers a full daily set with faith off", () => {
    expect(getDailySet(false, day(2026, 8, 9))).toHaveLength(16);
  });
});

// ── Bookmarks ────────────────────────────────────────────────────────────────

describe("bookmarks persist to the account", () => {
  it("reuses the already-registered savedInspirations collection", () => {
    expect(USER_SUBCOLLECTIONS).toContain("savedInspirations");
  });

  it("writes through to Firestore rather than living in component state", () => {
    const ctx = fs.readFileSync(
      path.join(__dirname, "..", "context/InspirationContext.tsx"), "utf8",
    );
    expect(ctx).toMatch(/setDoc\(/);
    expect(ctx).toMatch(/deleteDoc\(/);
    expect(ctx).toMatch(/collection\(db, "users", accountId, "savedInspirations"\)/);
  });

  it("snapshots enough to render a saved card standalone", () => {
    const item = getInspirationById("fri_01")!;
    const s = makeSaved(item, day(2026, 8, 9));
    expect(s.id).toBe("fri_01");
    expect(s.inspiration).toBe(item.inspiration);
    expect(s.reflection).toBe(item.reflection);
    expect(s.category).toBe("friendship");
    expect(Date.parse(s.savedAt)).not.toBeNaN();
  });

  it("omits an absent reference rather than writing undefined", () => {
    // Firestore rejects undefined values.
    const s = makeSaved(getInspirationById("fam_01")!);
    expect(Object.values(s).every(v => v !== undefined)).toBe(true);
    expect("reference" in s).toBe(false);
  });

  it("keeps the reference on attributed material", () => {
    expect(makeSaved(getInspirationById("ver_01")!).reference).toBe("Proverbs 3:5");
  });

  it("reads back newest first, with the reflection and the date saved", () => {
    const a = makeSaved(getInspirationById("fam_01")!, day(2026, 8, 1));
    const b = makeSaved(getInspirationById("lea_01")!, day(2026, 8, 5));
    const saved = { [a.id]: a, [b.id]: b };

    expect(isSaved(saved, "fam_01")).toBe(true);
    expect(isSaved(saved, "nope")).toBe(false);
    expect(savedList(saved).map(s => s.id)).toEqual(["lea_01", "fam_01"]);

    const resolved = getSavedInspirations(saved);
    expect(resolved[0].reflection.length).toBeGreaterThan(20);
    expect(resolved[0].category).toBe("learning");
    expect(resolved[1].savedOn).toBe("2026-08-01");
  });

  it("fills in the reflection for records saved before this rebuild", () => {
    // Old documents predate the reflection field entirely; joining by id
    // recovers it rather than rendering an empty Think About It.
    const legacy = {
      id: "fam_01", savedAt: "2026-07-01T10:00:00.000Z",
      inspiration: "", reflection: "", category: "family",
    };
    const resolved = resolveSaved(legacy);
    expect(resolved.inspiration).toBe(getInspirationById("fam_01")!.inspiration);
    expect(resolved.reflection.length).toBeGreaterThan(20);
  });

  it("removing a bookmark does not touch the library", () => {
    const before = ALL_INSPIRATIONS.length;
    const saved: Record<string, ReturnType<typeof makeSaved>> = {
      fam_01: makeSaved(getInspirationById("fam_01")!),
    };
    delete saved.fam_01;
    expect(getInspirationById("fam_01")).not.toBeNull();
    expect(ALL_INSPIRATIONS).toHaveLength(before);
  });
});

// ── Lookup and seams ─────────────────────────────────────────────────────────

describe("lookup", () => {
  it("finds any inspiration by id", () => {
    expect(getInspirationById("ste_01")!.category).toBe("finances");
    expect(getInspirationById("does_not_exist")).toBeNull();
    expect(inspirationById("cha_50")!.id).toBe("cha_50");
  });

  it("sanitises on the way out", () => {
    const dirty = { ...ALL_INSPIRATIONS[0], inspiration: "Show up \u{1F525} anyway" };
    expect(sanitize(dirty).inspiration).toBe("Show up anyway");
  });

  it("can already map a growth area to categories — the personalization seam", () => {
    // No recommendation logic ships in this phase; the shape that makes one a
    // filter rather than a re-tagging job does.
    expect(categoriesForArea("family", true)).toContain("family");
    expect(categoriesForArea("faith", false)).toEqual([]);
    const tagged = BECOMING_AREA_IDS.filter(a => categoriesForArea(a, true).length > 0);
    expect(tagged.length).toBeGreaterThanOrEqual(10);
  });
});

// ── Screens ──────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

/** Source with comments removed — otherwise a check matches the prose about it. */
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("the screens keep the philosophy", () => {
  const screen = read("app/inspiration.tsx");
  const detail = read("app/inspiration-detail.tsx");

  it("keeps the title and the promise", () => {
    expect(screen).toContain("Browse when you want to. Nothing here is required.");
  });

  it("shows exactly one daily card, not a list", () => {
    expect(screen).toContain("<TodaysInspirationCard");
    expect(screen).not.toMatch(/\.map\(\s*item\s*=>/);
  });

  it("keeps Think About It off the main card", () => {
    const cardBlock = screen.slice(screen.indexOf("{item && ("));
    expect(cardBlock).not.toContain("THINK ABOUT IT");
    expect(cardBlock).not.toContain("item.reflection");
  });

  it("turns the card over instead of leaving the screen", () => {
    // The question has to arrive attached to the line that prompted it.
    expect(screen).not.toContain("/inspiration-detail");
    expect(screen).not.toMatch(/Modal/);
  });

  it("keeps the category pills horizontally scrollable", () => {
    expect(screen).toMatch(/horizontal[\s\S]{0,220}pillRow/);
  });

  it("puts Think About It on the detail screen with room around it", () => {
    expect(detail).toContain("THINK ABOUT IT");
    expect(detail).toMatch(/gap:\s*\{\s*height:\s*\d\d/);
    expect(detail).toContain("Save Inspiration");
  });

  it("adds no gamification anywhere in the feature", () => {
    for (const rel of [
      "app/inspiration.tsx", "app/inspiration-detail.tsx", "app/saved-inspirations.tsx",
    ]) {
      const src = code(rel);   // the detail screen's header comment lists these
      for (const rx of [/streak/i, /\bXP\b/, /confetti/i, /mark complete/i,
                        /percent/i, /\bprogress\b/i, /\btimer\b/i]) {
        expect({ rel, matched: rx.test(src) }).toEqual({ rel, matched: false });
      }
    }
  });

  it("lets long text wrap instead of truncating it", () => {
    // A long inspiration on a small iPhone must not be clipped.
    for (const rel of [
      "app/inspiration.tsx", "app/inspiration-detail.tsx", "app/saved-inspirations.tsx",
    ]) {
      expect({ rel, truncates: read(rel).includes("numberOfLines") })
        .toEqual({ rel, truncates: false });
    }
  });

  it("takes its colours from the theme, so both modes work", () => {
    for (const rel of [
      "app/inspiration.tsx", "app/inspiration-detail.tsx", "app/saved-inspirations.tsx",
    ]) {
      const src = read(rel);
      // No literal hex anywhere — every surface and text colour is a token that
      // already has a light and a dark value.
      expect({ rel, hex: src.match(/#[0-9A-Fa-f]{6}/g) }).toEqual({ rel, hex: null });
      expect(src).toMatch(/c\.background|c\.card|c\.foreground/);
    }
  });

  it("keeps both bookmark controls on one source of truth", () => {
    // Same context, same toggle. Neither screen holds a local copy, so they
    // cannot disagree.
    for (const src of [screen, detail]) {
      expect(src).toContain("useInspiration()");
      expect(src).toContain("toggleSaved");
      expect(src).not.toMatch(/useState[^\n]*saved/i);
    }
  });

  it("keeps a route to saved inspirations", () => {
    expect(screen).toContain("/saved-inspirations");
    expect(fs.existsSync(path.join(__dirname, "..", "app/saved-inspirations.tsx"))).toBe(true);
  });

  it("shows category, inspiration, reflection and date on saved items", () => {
    const savedScreen = read("app/saved-inspirations.tsx");
    expect(savedScreen).toContain("CATEGORY_LABEL");
    expect(savedScreen).toContain("item.inspiration");
    expect(savedScreen).toContain("item.reflection");
    expect(savedScreen).toContain("Saved ");
  });
});

describe("nothing else in Becoming+ was disturbed", () => {
  const home = read("app/(tabs)/index.tsx");

  it("offers no way to browse more from Home", () => {
    // One inspiration a day, so a "See All" would promise something that does
    // not exist. Removed text, chevron, press handler and wrapper alike.
    expect(home).not.toContain("See All");
    expect(home).not.toContain("seeAll");
    expect(home).not.toContain('open("/inspiration")');

    // And nothing tappable is left behind where it used to sit: the section is
    // a label and a card, with no Pressable and no container to hold hit area.
    const start = home.indexOf("── Inspiration ─");
    const block = home.slice(start, home.indexOf("</ScrollView>", start));
    expect(block).toContain("INSPIRATION");
    expect(block).toContain("<TodaysInspirationCard");
    expect(block).not.toContain("<Pressable");
    expect(block).not.toContain("hitSlop");
  });

  it("keeps the section title left-aligned with its original spacing", () => {
    expect(home).toMatch(/inspLabel: \{[\s\S]*?paddingHorizontal: 20[\s\S]*?marginTop: 38[\s\S]*?marginBottom: 12/);
    // Left-aligned by default — no centring or right-alignment crept in.
    const style = home.slice(home.indexOf("inspLabel: {"), home.indexOf("inspLabel: {") + 220);
    expect(style).not.toContain("textAlign");
  });

  it("features one inspiration on Home, not a row of them", () => {
    expect(home).toContain("getFeaturedInspiration");
    expect(home).toContain("<TodaysInspirationCard");
    expect(home).toContain("INSPIRATION");
    // The horizontal carousel and its per-card surfaces are gone.
    expect(home).not.toContain("inspirationSurface");
    expect(home).not.toContain("inspRow");
  });

  it("leaves the rest of Home alone", () => {
    for (const marker of [
      "ExpandableCalendar", "FormationCard", "MORE FOR TODAY",
      "Speak Life", "Connect",
    ]) {
      expect({ marker, present: home.includes(marker) }).toEqual({ marker, present: true });
    }
  });

  it("still keeps Inspiration out of formation and the streak", () => {
    for (const rel of ["lib/todayFlow.ts", "context/StreakContext.tsx"]) {
      expect(read(rel).toLowerCase()).not.toContain("inspiration");
    }
  });

  it("keeps the content data out of the screens", () => {
    for (const rel of [
      "app/inspiration.tsx", "app/inspiration-detail.tsx", "app/(tabs)/index.tsx",
    ]) {
      const src = read(rel);
      expect(src).not.toMatch(/inspiration:\s*"/);
      expect(src).not.toMatch(/reflection:\s*"/);
    }
  });
});

// ── The two-state card ───────────────────────────────────────────────────────

describe("Today's Inspiration turns over in place", () => {
  const card = read("components/TodaysInspirationCard.tsx");

  it("never navigates and never opens a modal", () => {
    expect(card).not.toContain("router");
    expect(card).not.toContain("Modal");
    expect(card).not.toContain("expo-router");
  });

  it("shows the inspiration on the front and nothing about reflecting", () => {
    const front = card.slice(card.indexOf("State 1: today's inspiration"),
                             card.indexOf("State 2: think about it"));
    expect(front).toContain("CATEGORY_LABEL[item.category]");
    expect(front).toContain("item.inspiration");
    expect(front).toContain("bookmark");
    // The "TODAY'S INSPIRATION" footer was removed — the category label
    // already says what the card is, and the quote now has the space.
    expect(front).not.toContain("TODAY'S INSPIRATION");
    expect(front).not.toContain("item.reflection");
    expect(front).not.toContain("THINK ABOUT IT");
  });

  it("puts the whole front face under one tap", () => {
    expect(card).toMatch(/onPress=\{\(\) => turn\(true\)\}/);
  });

  it("shows an outlined pill, the question, and the quiet line under it", () => {
    const back = card.slice(card.indexOf("State 2: think about it"));
    expect(back).toContain("THINK ABOUT IT");
    expect(back).toContain("item.reflection");
    expect(back).toContain("reflectionPrompt(item)");
    // Outlined, not filled — it reads as a mode, not another eyebrow.
    expect(card).toMatch(/pill: \{[\s\S]*?borderWidth: 1/);
  });

  it("offers a small return control in the top-right", () => {
    const back = card.slice(card.indexOf("State 2: think about it"));
    expect(back).toMatch(/onPress=\{\(\) => turn\(false\)\}/);
    expect(back).toMatch(/accessibilityLabel="Back to today's inspiration"/);
  });

  it("asks for nothing — no input, no saving an answer, no completion", () => {
    const src = code("components/TodaysInspirationCard.tsx");   // prose describes what it avoids
    for (const rx of [/TextInput/, /onChangeText/, /Mark Complete/i, /\bstreak/i,
                      /\bXP\b/, /progress/i, /\btimer\b/i, /countdown/i]) {
      expect({ rx: String(rx), matched: rx.test(src) }).toEqual({ rx: String(rx), matched: false });
    }
  });

  it("offers no refresh or reroll", () => {
    expect(card).not.toMatch(/refresh|reroll|shuffle|next inspiration/i);
  });

  it("cross-fades on the native driver rather than animating its height", () => {
    // Animating height would put a layout pass on the JS thread every frame.
    expect(card).toContain("useNativeDriver: true");
    expect(card).not.toMatch(/useNativeDriver:\s*false/);
    expect(card).not.toMatch(/Animated\.(?:timing|spring)\([^)]*height/);
    expect(card).toMatch(/opacity: frontOpacity/);
    expect(card).toMatch(/opacity: backOpacity/);
    expect(card).toMatch(/translateY: frontShift/);
    expect(card).toMatch(/translateY: backShift/);
  });

  it("sizes itself to the taller face so it cannot resize mid-turn", () => {
    expect(card).toMatch(/Math\.max\(faceHeights\.front, faceHeights\.back, MIN_HEIGHT\)/);
    expect(card).toMatch(/onLayout=\{measure\("front"\)\}/);
    expect(card).toMatch(/onLayout=\{measure\("back"\)\}/);
  });

  it("hides the face that is not showing from screen readers and from touch", () => {
    expect(card).toMatch(/pointerEvents=\{thinking \? "none" : "auto"\}/);
    expect(card).toMatch(/pointerEvents=\{thinking \? "auto" : "none"\}/);
    expect(card).toMatch(/accessibilityElementsHidden=\{thinking\}/);
    expect(card).toMatch(/accessibilityElementsHidden=\{!thinking\}/);
  });

  it("uses only theme tokens, so it stays on brand in both modes", () => {
    expect(card.match(/#[0-9A-Fa-f]{6}/g)).toBeNull();
    expect(card).toMatch(/borderRadius: 26/);        // Becoming+ card radius
  });

  it("wraps long text, truncating only the category label", () => {
    const lines = card.split("\n").filter(l => l.includes("numberOfLines"));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("eyebrow");
  });
});

describe("one featured inspiration a day", () => {
  const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9, 0, 0);

  it("holds still all day", () => {
    const morning = getFeaturedInspiration(true, new Date(2026, 7, 9, 0, 5))!;
    const night   = getFeaturedInspiration(true, new Date(2026, 7, 9, 23, 55))!;
    expect(morning.id).toBe(night.id);
  });

  it("changes when the local date changes", () => {
    expect(getFeaturedInspiration(true, day(2026, 8, 9))!.id)
      .not.toBe(getFeaturedInspiration(true, day(2026, 8, 10))!.id);
  });

  it("visits every category once per lap", () => {
    // The category pick runs through the same permutation machinery as the
    // items, so the guarantee is the ALIGNED lap — see lib/dailyInspiration.
    const seen = new Set<number>();
    for (let d = 0; d < 18; d++) seen.add(dailyIndex("__featured__", 18 * 900 + d, 18));
    expect(seen.size).toBe(18);
  });

  it("keeps several days between repeats of the same category", () => {
    const lastSeen = new Map<string, number>();
    let worst = Infinity;
    for (let d = 0; d < 200; d++) {
      const cat = getFeaturedInspiration(true, new Date(2026, 0, 1 + d))!.category;
      if (lastSeen.has(cat)) worst = Math.min(worst, d - lastSeen.get(cat)!);
      lastSeen.set(cat, d);
    }
    expect(worst).toBeGreaterThanOrEqual(5);
    expect(lastSeen.size).toBe(18);   // all of them feature over 200 days
  });

  it("keeps past dates truthful", () => {
    expect(getHistoricalFeatured(true, "2026-08-09")!.id)
      .toBe(getFeaturedInspiration(true, day(2026, 8, 9))!.id);
    expect(getHistoricalFeatured(true, "nonsense")).toBeNull();
  });

  it("never features a faith category when faith is off", () => {
    for (let d = 0; d < 40; d++) {
      const item = getFeaturedInspiration(false, new Date(2026, 7, 9 + d))!;
      expect({ d, cat: item.category })
        .toEqual({ d, cat: expect.not.stringMatching(/^(faith|verse)$/) });
    }
  });

  it("always pairs the inspiration with its own reflection", () => {
    for (let d = 0; d < 30; d++) {
      const item = getFeaturedInspiration(true, new Date(2026, 7, 9 + d))!;
      expect(item.reflection).toBe(getInspirationById(item.id)!.reflection);
    }
  });

  it("asks you to answer only when it actually asked something", () => {
    const question = ALL_INSPIRATIONS.find(i => i.reflection.includes("?"))!;
    const notice   = ALL_INSPIRATIONS.find(i => !i.reflection.includes("?"))!;
    expect(reflectionPrompt(question)).toBe("Take a moment and answer honestly.");
    expect(reflectionPrompt(notice)).toBe("Take a moment and sit with this.");
  });
});

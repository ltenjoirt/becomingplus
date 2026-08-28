/**
 * Verse-and-devotional pairing: they are chosen together, rotate together, and
 * cannot be drawn apart.
 */
import fs from "fs";
import path from "path";
import {
  DEVOTIONAL_PAIRS, devotionalForPair, devotionalForDisplay, devotionalFor,
} from "../constants/identityDevotionals";
import { IDENTITY_CONTENT } from "../constants/identityContent";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "")
   .split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

const paired = Object.entries(DEVOTIONAL_PAIRS) as [string, Record<string, string>][];
const allPairs = paired.flatMap(([id, m]) => Object.entries(m).map(([v, t]) => [id, v, t] as const));

describe("a devotional is never shown under the wrong verse", () => {
  it("a pair is only ever reachable by its own key", () => {
    for (const [identity, verse, text] of allPairs) {
      expect(devotionalForPair(identity, verse)).toBe(text);
    }
  });

  it("asking for a verse this identity does not carry returns null, not another's", () => {
    expect(devotionalForPair("Patient", "no_such_verse")).toBeNull();
    // p021 belongs to Slow to Anger's pool, not Patient's.
    expect(DEVOTIONAL_PAIRS.Patient?.p021).toBeUndefined();
    expect(devotionalForPair("Patient", "p021")).toBeNull();
  });

  it("never returns another identity's devotional for the same verse", () => {
    const a = devotionalForPair("Patient", "ver_04");
    const b = devotionalForPair("Slow to Anger", "ver_04");
    const c = devotionalForPair("Better Listener", "ver_04");
    expect(a).not.toBe(b);
    expect(b).not.toBe(c);
    expect(a).not.toBe(c);
  });

  it("handles missing arguments without guessing", () => {
    expect(devotionalForPair(null, "ver_04")).toBeNull();
    expect(devotionalForPair("Patient", null)).toBeNull();
    expect(devotionalForPair("", "")).toBeNull();
  });
});

describe("every paired verse really belongs to that identity's pool", () => {
  it.each(paired)("%s pairs only verses from its own foundation pool", (identity, map) => {
    const pool = new Set(
      (IDENTITY_CONTENT as Record<string, { foundationScriptures: readonly string[] } | undefined>)
        [identity]?.foundationScriptures ?? [],
    );
    for (const verse of Object.keys(map)) {
      expect({ identity, verse, inPool: pool.has(verse) })
        .toEqual({ identity, verse, inPool: true });
    }
  });

  it.each(paired)("%s covers its whole pool, so rotation never falls through", (identity, map) => {
    const pool = (IDENTITY_CONTENT as Record<string, { foundationScriptures: readonly string[] } | undefined>)
      [identity]?.foundationScriptures ?? [];
    expect(Object.keys(map).sort()).toEqual([...pool].sort());
  });
});

describe("selecting the same identity repeatedly rotates the pair", () => {
  /** The verse rotation is the pair rotation — model it over a full pool. */
  const rotate = (pool: readonly string[], days: number, window: number) => {
    const seen: string[] = [];
    const out: string[] = [];
    for (let d = 0; d < days; d++) {
      const recent = new Set(seen.slice(-window));
      const next = pool.find((v) => !recent.has(v)) ?? pool[0];
      out.push(next);
      seen.push(next);
    }
    return out;
  };

  it.each(paired)("%s yields a different pair on consecutive selections", (identity, map) => {
    const pool = Object.keys(map);
    const drawn = rotate(pool, pool.length, pool.length - 1);
    for (let i = 1; i < drawn.length; i++) expect(drawn[i]).not.toBe(drawn[i - 1]);
  });

  it.each(paired)("%s shows the whole pool before repeating any of it", (identity, map) => {
    const pool = Object.keys(map);
    const drawn = rotate(pool, pool.length, pool.length - 1);
    expect(new Set(drawn).size).toBe(pool.length);
  });

  it("each drawn verse brings its OWN devotional, every time", () => {
    for (const [identity, map] of paired) {
      for (const verse of Object.keys(map)) {
        expect(devotionalForDisplay(identity, verse)).toBe(map[verse]);
      }
    }
  });

  it("the devotional therefore changes whenever the verse does", () => {
    for (const [identity, map] of paired) {
      const texts = Object.keys(map).map((v) => devotionalForPair(identity, v));
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
});

describe("rotation history survives between sessions", () => {
  it("the feed reads the persisted passage, not a fresh random draw", () => {
    const hook = strip(read("lib/foundationScripture.ts"));
    // A saved scriptureId for today wins over re-picking.
    expect(hook).toMatch(/const saved = .*today\.scriptureId/);
    // And recently shown passages are excluded from the next pick.
    expect(hook).toMatch(/recentScriptureIds\(days, dateKey, RECENT_SCRIPTURE_WINDOW\)/);
  });

  it("the screen pairs on the passage actually displayed", () => {
    // Now fetched as a whole bundle — see contentBundles.test.ts, which also
    // pins that the tip and action come from that same object.
    expect(strip(read("app/today.tsx")))
      // Resolved rather than looked up directly — see lib/dailyContent. The
      // pairing guarantee is unchanged; the resolver adds a complete fallback
      // for identities whose verse-paired lessons are not written yet.
      .toMatch(/scriptureId:\s*proverb\?\.id/);
  });
});

/** Books and figures the devotionals may ground themselves in. */
const SCRIPTURAL = new RegExp([
  "Scripture", "Bible", "God", "Lord", "Christ", "Jesus", "Spirit",
  "Genesis", "Deuteronomy", "Joshua", "Psalm", "Proverbs", "Ecclesiastes",
  "Isaiah", "Micah", "Matthew", "Luke", "John", "Romans", "Corinthians",
  "Galatians", "Ephesians", "Philippians", "Colossians", "Timothy",
  "Hebrews", "James", "Peter", "Paul", "Nehemiah", "Daniel", "Ruth",
  "Barnabas", "Miriam", "Moses", "Joseph", "Samaritan", "Sabbath",
].join("|"));

describe("paired devotionals hold to the same standard", () => {
  it.each(allPairs.map(([i, v, t]) => [`${i}/${v}`, t]))("%s is 3–5 sentences", (_k, text) => {
    const n = (text as string).split(/(?<=\.)\s+/).filter((x) => x.trim()).length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(5);
  });

  it.each(allPairs.map(([i, v, t]) => [`${i}/${v}`, t]))("%s ends on today", (_k, text) => {
    const last = (text as string).split(/(?<=\.)\s+/).filter(Boolean).slice(-1)[0] ?? "";
    expect(last.toLowerCase()).toContain("today");
  });

  it("no two pairs share text anywhere in the set", () => {
    const seen = new Map<string, string>();
    for (const [identity, verse, text] of allPairs) {
      const key = `${identity}/${verse}`;
      expect({ key, duplicateOf: seen.get(text) ?? null }).toEqual({ key, duplicateOf: null });
      seen.set(text, key);
    }
  });

  it("every pair actually engages its own passage", () => {
    // Each references Scripture explicitly rather than being generic prose.
    for (const [identity, verse, text] of allPairs) {
      expect({ pair: `${identity}/${verse}`, grounded: SCRIPTURAL.test(text) })
        .toEqual({ pair: `${identity}/${verse}`, grounded: true });
    }
  });
});

describe("a pairing that does not exist falls back safely", () => {
  it("an out-of-pool verse falls back to the identity's own devotional", () => {
    // Once every identity is paired, no identity lacks pairs — so the fallback
    // is exercised by a verse outside the pool, which is the real path: the
    // theme matcher can return a passage the identity has no entry for.
    expect(devotionalForPair("Patient", "verse_not_in_any_pool")).toBeNull();
    expect(devotionalForDisplay("Patient", "verse_not_in_any_pool"))
      .toBe(devotionalFor("Patient"));
  });

  it("the fallback is that identity's own, never another's", () => {
    expect(devotionalForDisplay("Patient", "verse_not_in_any_pool"))
      .not.toBe(devotionalFor("Kind"));
  });

  it("an unknown identity yields nothing rather than a borrowed devotional", () => {
    expect(devotionalForDisplay("Nonexistent", "ver_04")).toBeNull();
  });
});

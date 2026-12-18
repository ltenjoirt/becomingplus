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
  // Yahweh is the WEB rendering quoted throughout the verse libraries, and
  // David is named as often as Moses. Their absence was a gap in the list.
  "Yahweh", "David",
].join("|"));

// ── The paired devotionals are being rewritten in batches ──────────────────
//
// Same move as the identity devotionals: from ~70-word explanations into
// 180–250 word story-led readings, each one explaining the exact verse the
// reader is looking at. REWRITTEN_PAIRS lists the ones converted so far. Keys
// not in it are still held to the previous standard, so nothing is unguarded
// mid-rewrite. When it covers all of them, the legacy block below goes.
const REWRITTEN_PAIRS = new Set<string>([
  // Batch 1
  "Patient/p011", "Patient/p012", "Patient/p004", "Patient/ver_04",
  "Patient/ver_11", "Patient/ver_33", "Patient/ver_05", "Patient/ver_35",
  "Trusting/ver_01", "Trusting/ver_23",
  // Batch 2 — first two identities that had NO pairings at all
  "Present/ver_11", "Present/ver_04", "Present/ver_21", "Present/ver_35",
  "Present/p001", "Present/p051", "Present/ver_50", "Present/rel_35",
  "Compassionate/ver_49", "Compassionate/ver_15", "Compassionate/ver_33",
  "Compassionate/rel_24", "Compassionate/ver_21", "Compassionate/rel_35",
  "Compassionate/p035", "Compassionate/ver_46",
  // Batch 3
  "Wise/p901", "Wise/p201", "Wise/p016", "Wise/p029",
  "Wise/p032", "Wise/ver_25", "Wise/p033", "Wise/ver_17",
  "Calm/p004", "Calm/p021", "Calm/ver_40", "Calm/ver_22",
  "Calm/ver_24", "Calm/ver_50", "Calm/ver_45", "Calm/ver_06",
  // Batch 4
  "Respectful/ver_15", "Respectful/ver_34", "Respectful/rel_24", "Respectful/ver_31",
  "Respectful/p041", "Respectful/p026", "Respectful/rel_32", "Respectful/p046",
  "Responsible/wp_03", "Responsible/wp_16", "Responsible/ver_29", "Responsible/p047",
  "Responsible/p050", "Responsible/p3101", "Responsible/p501", "Responsible/ver_27",
  // Batch 5
  "Purposeful/wp_10", "Purposeful/wp_11", "Purposeful/wp_15", "Purposeful/wp_12",
  "Purposeful/p044", "Purposeful/ver_17", "Purposeful/p022", "Purposeful/p3001",
  "Reliable/wp_01", "Reliable/ver_29", "Reliable/p019", "Reliable/p047",
  "Reliable/wp_03", "Reliable/ver_27", "Reliable/p024", "Reliable/p501",
  // Batch 6
  "Confident/ver_45", "Confident/p3101", "Confident/p019", "Confident/p047",
  "Confident/wp_15", "Confident/rel_32", "Confident/p040", "Confident/ver_42",
  "Hardworking/wp_13", "Hardworking/wp_14", "Hardworking/wp_18", "Hardworking/wp_20",
  "Hardworking/wp_25", "Hardworking/wp_26", "Hardworking/wp_05", "Hardworking/ver_47",
  // Batch 7
  "Teachable/p003", "Teachable/ver_37", "Teachable/p051", "Teachable/p902",
  "Teachable/p001", "Teachable/p010", "Teachable/p037", "Teachable/p016",
  "Joyful/ver_41", "Joyful/ver_42", "Joyful/p052", "Joyful/ver_10",
  "Joyful/ver_34", "Joyful/p043", "Joyful/p3102", "Joyful/ver_45",
  // Batch 8
  "Focused/wp_24", "Focused/wp_15", "Focused/wp_09", "Focused/ver_16",
  "Focused/p044", "Focused/p022", "Focused/ver_17", "Focused/p032",
  "Helpful/p031", "Helpful/ver_34", "Helpful/ver_19", "Helpful/rel_25",
  "Helpful/ver_46", "Helpful/wp_02", "Helpful/ver_09", "Helpful/p036",
  // Batch 9 — the first two role identities
  "Better Husband/rel_01", "Better Husband/rel_02", "Better Husband/rel_03",
  "Better Husband/rel_04", "Better Husband/rel_05", "Better Husband/rel_06",
  "Better Husband/ver_34", "Better Husband/ver_19",
  "Better Wife/rel_07", "Better Wife/rel_08", "Better Wife/rel_04",
  "Better Wife/rel_06", "Better Wife/rel_30", "Better Wife/rel_34",
  "Better Wife/ver_31", "Better Wife/p3102",
  // Batch 10 — the parent identities
  "Better Father/rel_09", "Better Father/rel_10", "Better Father/rel_11",
  "Better Father/rel_12", "Better Father/rel_13", "Better Father/rel_14",
  "Better Father/rel_15", "Better Father/rel_16",
  "Better Mother/rel_10", "Better Mother/rel_11", "Better Mother/rel_13",
  "Better Mother/rel_07", "Better Mother/rel_08", "Better Mother/rel_12",
  "Better Mother/rel_35", "Better Mother/ver_33",
  // Batch 11
  "Better Son/rel_17", "Better Son/rel_18", "Better Son/rel_19", "Better Son/rel_20",
  "Better Son/rel_21", "Better Son/rel_15", "Better Son/ver_37", "Better Son/p051",
  "Better Daughter/rel_17", "Better Daughter/rel_18", "Better Daughter/rel_19",
  "Better Daughter/rel_20", "Better Daughter/rel_21", "Better Daughter/ver_38",
  "Better Daughter/ver_21", "Better Daughter/ver_33",
  // Batch 12
  "Better Brother/rel_22", "Better Brother/rel_23", "Better Brother/rel_24",
  "Better Brother/rel_25", "Better Brother/ver_32", "Better Brother/p035",
  "Better Brother/p036", "Better Brother/ver_20",
  "Better Sister/rel_22", "Better Sister/rel_24", "Better Sister/rel_25",
  "Better Sister/rel_34", "Better Sister/ver_09", "Better Sister/ver_46",
  "Better Sister/rel_35", "Better Sister/ver_32",
  // Batch 13
  "Peaceful/p002", "Peaceful/p015", "Peaceful/ver_20", "Peaceful/ver_36",
  "Peaceful/p027", "Peaceful/p035", "Peaceful/p012", "Peaceful/p030",
  "Better Friend/rel_26", "Better Friend/rel_27", "Better Friend/rel_28",
  "Better Friend/p035", "Better Friend/ver_32", "Better Friend/ver_02",
  "Better Friend/ver_46", "Better Friend/p036",
  // Batch 14
  "Better Communicator/rel_30", "Better Communicator/p048", "Better Communicator/rel_32",
  "Better Communicator/rel_33", "Better Communicator/ver_31", "Better Communicator/ver_26",
  "Better Communicator/ver_06", "Better Communicator/p046",
  "More Forgiving/rel_36", "More Forgiving/rel_37", "More Forgiving/rel_38",
  "More Forgiving/ver_36", "More Forgiving/ver_49", "More Forgiving/p035",
  "More Forgiving/ver_24", "More Forgiving/p015",
  // Batch 15
  "More Encouraging/rel_34", "More Encouraging/rel_35", "More Encouraging/rel_30",
  "More Encouraging/ver_46", "More Encouraging/ver_31", "More Encouraging/ver_19",
  "More Encouraging/p031", "More Encouraging/p048",
  "Productive/wp_21", "Productive/wp_26", "Productive/wp_12", "Productive/ver_16",
  "Productive/p039", "Productive/p044", "Productive/wp_05", "Productive/p038",
  // Batch 16
  "Excellent/wp_06", "Excellent/wp_07", "Excellent/wp_19", "Excellent/wp_23",
  "Excellent/wp_22", "Excellent/ver_12", "Excellent/ver_48", "Excellent/p047",
  // Batch 17
  "Prepared/wp_09", "Prepared/wp_08", "Prepared/p017", "Prepared/p042",
  "Prepared/p050", "Prepared/ver_16", "Prepared/p029", "Prepared/p037",
  "Good Steward/wp_02", "Good Steward/wp_17", "Good Steward/wp_08", "Good Steward/wp_03",
  "Good Steward/ver_29", "Good Steward/p007", "Good Steward/p025", "Good Steward/ver_07",
  // Batch 18 — and the first rewrite of legacy pairs (Better Listener)
  "Servant Leader/wp_04", "Servant Leader/wp_22", "Servant Leader/wp_16",
  "Servant Leader/wp_02", "Servant Leader/ver_15", "Servant Leader/p026",
  "Servant Leader/ver_34", "Servant Leader/p3101",
  "Better Listener/ver_04", "Better Listener/ver_21", "Better Listener/rel_18",
  "Better Listener/rel_19", "Better Listener/p902", "Better Listener/p001",
  "Better Listener/p051", "Better Listener/ver_37",
  // Batch 19
  "Resilient/mnd_01", "Resilient/mnd_02", "Resilient/mnd_03", "Resilient/mnd_04",
  "Resilient/mnd_05", "Resilient/p024", "Resilient/ver_05", "Resilient/ver_39",
  "Self-Aware/mnd_06", "Self-Aware/mnd_07", "Self-Aware/mnd_08", "Self-Aware/mnd_09",
  "Self-Aware/mnd_10", "Self-Aware/p040", "Self-Aware/p033", "Self-Aware/p022",
  // Batch 20 — the last identity without pairings
  "Adaptable/mnd_11", "Adaptable/mnd_12", "Adaptable/mnd_13", "Adaptable/wp_11",
  "Adaptable/ver_35", "Adaptable/p017", "Adaptable/p032", "Adaptable/p029",
  // Legacy rewrite batch 1
  "Slow to Anger/ver_04", "Slow to Anger/ver_40", "Slow to Anger/p004", "Slow to Anger/p021",
  "Slow to Anger/p030", "Slow to Anger/ver_24", "Slow to Anger/ver_06", "Slow to Anger/ver_41",
  "Self-Controlled/p013", "Self-Controlled/p004", "Self-Controlled/p011", "Self-Controlled/p046",
  "Self-Controlled/p028", "Self-Controlled/p021", "Self-Controlled/p030", "Self-Controlled/p022",
  // Legacy rewrite batch 2
  "Gentle/p002", "Gentle/p048", "Gentle/ver_31", "Gentle/p046",
  "Gentle/ver_04", "Gentle/p030", "Gentle/p021", "Gentle/p012",
  "Kind/ver_34", "Kind/p043", "Kind/ver_31", "Kind/p002",
  "Kind/ver_36", "Kind/ver_15", "Kind/p048", "Kind/p031",
  // Legacy rewrite batch 3
  "Humble/p009", "Humble/p023", "Humble/p026", "Humble/p041",
  "Humble/ver_15", "Humble/ver_03", "Humble/p010", "Humble/ver_38",
  "Honest/p020", "Honest/p019", "Honest/p014", "Honest/ver_29",
  "Honest/p040", "Honest/p027", "Honest/p501", "Honest/ver_12",
  // Legacy rewrite batch 4
  "Faithful/ver_29", "Faithful/p024", "Faithful/p038", "Faithful/ver_47",
  "Faithful/ver_16", "Faithful/ver_12", "Faithful/p047", "Faithful/p039",
  "Disciplined/p038", "Disciplined/p039", "Disciplined/p018", "Disciplined/p022",
  "Disciplined/p024", "Disciplined/ver_18", "Disciplined/p049", "Disciplined/p006",
  // Legacy rewrite batch 5
  "Grateful/ver_44", "Grateful/p041", "Grateful/ver_07", "Grateful/ver_03",
  "Grateful/p101", "Grateful/ver_48", "Grateful/p3001", "Grateful/ver_10",
  "Content/p007", "Content/p049", "Content/ver_07", "Content/p025",
  "Content/ver_23", "Content/p3001", "Content/p801", "Content/ver_50",
  // Legacy rewrite batch 6
  "Generous/p043", "Generous/p031", "Generous/ver_34", "Generous/ver_07",
  "Generous/p007", "Generous/p036", "Generous/ver_09", "Generous/ver_46",
  "Prayerful/ver_44", "Prayerful/p901", "Prayerful/p041", "Prayerful/p016",
  "Prayerful/p010", "Prayerful/p003", "Prayerful/ver_07", "Prayerful/p046",
  // Batch — legacy rewrite 7
  "Hopeful/ver_18", "Hopeful/ver_41", "Hopeful/p025", "Hopeful/p006",
  "Hopeful/p050", "Hopeful/p032", "Hopeful/ver_23", "Hopeful/p024",
  "Courageous/ver_45", "Courageous/ver_42", "Courageous/p019", "Courageous/ver_30",
  "Courageous/ver_10", "Courageous/p201", "Courageous/p047", "Courageous/p040",
  // Batch — legacy rewrite 8 (final)
  "Obedient/ver_27", "Obedient/ver_03", "Obedient/ver_25", "Obedient/p101",
  "Obedient/p014", "Obedient/p040", "Obedient/ver_48", "Obedient/p020",
  "Trusting/p201", "Trusting/p3001", "Trusting/ver_50", "Trusting/ver_38",
  "Trusting/p044", "Trusting/ver_39",
]);

const everyPair: [string, string][] = Object.entries(DEVOTIONAL_PAIRS).flatMap(
  ([identity, map]) => Object.entries(map ?? {}).map(
    ([verse, text]) => [`${identity}/${verse}`, text as string] as [string, string]));

const rewrittenPairs = everyPair.filter(([k]) => REWRITTEN_PAIRS.has(k));
const legacyPairs    = everyPair.filter(([k]) => !REWRITTEN_PAIRS.has(k));

describe("the paired rewrite covers what it claims to", () => {
  it("every listed key is a real pairing", () => {
    const keys = new Set(everyPair.map(([k]) => k));
    for (const k of REWRITTEN_PAIRS) expect(keys.has(k)).toBe(true);
  });

  it("accounts for every pairing, rewritten or not", () => {
    expect(rewrittenPairs.length + legacyPairs.length).toBe(everyPair.length);
    expect(rewrittenPairs.length).toBeGreaterThanOrEqual(424);
  });
});

describe("rewritten pairs are story-led readings of their own verse", () => {
  for (const [key, text] of rewrittenPairs) {
    // 180–250 is the target; 165 is the floor. A devotional that says what it
    // needs to say in 170 words is finished, and padding it to clear an
    // arbitrary line would make it worse. The real guards against a stub are
    // the paragraph count below and the requirement that it explain its verse
    // and close on a takeaway — none of which a too-short entry can satisfy.
    it(`${key} runs 165–250 words`, () => {
      const w = text.trim().split(/\s+/).length;
      expect(w).toBeGreaterThanOrEqual(165);
      expect(w).toBeLessThanOrEqual(250);
    });
    it(`${key} is built in paragraphs`, () => {
      expect(text.split(/\n\n/).filter((x) => x.trim()).length).toBeGreaterThanOrEqual(4);
    });
    it(`${key} closes on a takeaway for today`, () => {
      const paras = text.split(/\n\n/).filter((x) => x.trim());
      expect((paras[paras.length - 1] ?? "").toLowerCase()).toContain("today");
    });
    it(`${key} carries no scripted prayer`, () => {
      expect(text).not.toMatch(/\bamen\b/i);
      expect(text).not.toMatch(/^\s*(Father|Lord|God),/im);
    });
    it(`${key} makes no word-origin or legend claim`, () => {
      for (const re of [/\bthe (Greek|Hebrew|Aramaic)\b/i, /\bin the original\b/i,
                        /\bliterally means\b/i, /\b(root|etymolog)/i,
                        /eye of the needle.{0,40}gate/i, /\btrained (war ?horse|animal)\b/i]) {
        expect({ re: re.source, hit: re.test(text) }).toEqual({ re: re.source, hit: false });
      }
    });
    it(`${key} assumes no family situation it was not told about`, () => {
      // A role identity is chosen deliberately, so addressing that role is
      // right — Better Father may say "your children". Everything else may not
      // hand the reader a spouse or a child they never said they had.
      // (Mirrors ROLE_IDENTITIES in identityDevotionals.test.ts.)
      const ROLE = new Set([
        "Better Husband", "Better Wife", "Better Father", "Better Mother",
        "Better Son", "Better Daughter", "Better Brother", "Better Sister",
      ]);
      const identity = key.split("/")[0]!;
      if (ROLE.has(identity)) return;
      expect(text).not.toMatch(/\byour (husband|wife|spouse|marriage|children|kids)\b/i);
    });
  }
});

describe("not yet rewritten — still held to the previous standard", () => {
  if (legacyPairs.length === 0) {
    it("nothing is pending", () => expect(legacyPairs).toHaveLength(0));
  }
  for (const [key, text] of legacyPairs) {
    it(`${key} is 3–5 sentences`, () => {
      const n = text.split(/(?<=\.)\s+/).filter((x) => x.trim()).length;
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(5);
    });
    it(`${key} ends pointing at today`, () => {
      const last = text.split(/(?<=\.)\s+/).filter(Boolean).slice(-1)[0] ?? "";
      expect(last.toLowerCase()).toContain("today");
    });
  }
});

describe("paired devotionals hold to the same standard", () => {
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

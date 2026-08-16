import {
  scriptureForIdentity, themesForIdentity, identityMatchScore,
  matchesGenuinely, primaryThemes, anyScriptureById, builtInIdentityWord,
} from "../lib/identityScripture";
import {
  IDENTITY_THEMES, CONCEPT_KEYWORDS, VERSE_THEMES, FALLBACK_PASSAGES,
} from "../constants/identityScripture";
import { VERSE } from "../constants/inspiration/verse";
import {
  IDENTITY_OPTIONS, IDENTITY_WORDS, TODAY_COPY, becomeCta,
} from "../constants/todayContent";
import { chapterOf, PROVERB_THEMES, ALL_PASSAGES } from "../constants/proverbs";
import { DEFAULT_TRANSLATION_ID } from "../constants/bibleTranslations";
import {
  withScripture, withIdentity, scriptureFitsIdentity, withLived, type TodayState,
} from "../lib/todayFlow";
import { foundationScripture } from "../lib/proverbOfTheDay";
import { localDateKey } from "../lib/dailyCycle";
import { foundationScripturesFor } from "../constants/identityContent";
import fs from "fs";
import path from "path";

const readSrc = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

// ─────────────────────────────────────────────────────────────────────────────
// BECOME → RECEIVE.
//
//   today's date → today's Proverbs chapter → the identity's themes
//     → the best GENUINE match in that chapter, or the broader Bible
//
// What is protected here: the chapter is tried first, a weak match is never
// dressed up as a real one to keep the verse inside it, and no Scripture text
// is authored anywhere in this feature.
// ─────────────────────────────────────────────────────────────────────────────

const on = (day: number, monthIdx = 7) => localDateKey(new Date(2026, monthIdx, day));
const day = (over: Partial<TodayState> = {}): TodayState =>
  ({ date: "2026-08-12", step: "receive", ...over });

describe("every identity means something", () => {
  it("describes all ten in the library's own theme vocabulary", () => {
    for (const o of IDENTITY_OPTIONS) {
      const themes = IDENTITY_THEMES[o.word];
      expect({ word: o.word, has: (themes?.length ?? 0) >= 3 })
        .toEqual({ word: o.word, has: true });
      for (const t of themes) expect(PROVERB_THEMES).toContain(t);
    }
  });

  it("resolves a tapped identity, forgiving case and spacing", () => {
    expect(themesForIdentity("Humble")[0]).toBe("humility");
    expect(themesForIdentity("  humble ")[0]).toBe("humility");
    expect(builtInIdentityWord("PATIENT")).toBe("Patient");
    expect(builtInIdentityWord("Better listener at work")).toBeNull();
  });

  it("finds nothing rather than guessing when a word means nothing to us", () => {
    expect(themesForIdentity("qqzzxx")).toEqual([]);
    expect(themesForIdentity("")).toEqual([]);
    expect(themesForIdentity(undefined)).toEqual([]);
    expect(scriptureForIdentity({ dateKey: on(12), identity: "qqzzxx" }))
      .toMatchObject({ passage: null, source: "none" });
  });
});

// ── 1. A valid match inside today's chapter ─────────────────────────────────
describe("today's Proverbs chapter is searched first", () => {
  it("uses a genuine match from the day's own chapter", () => {
    // The 12th → Proverbs 12, whose passages are about correction and counsel.
    // An identity with no curated pool, so the chapter rule is what runs.
    const r = scriptureForIdentity({ dateKey: on(12), identity: "Thoughtful" });
    expect(r.source).toBe("todays_chapter");
    expect(r.passage!.reference).toMatch(/^Proverbs 12:/);
    expect(matchesGenuinely(r.passage!, r.themes)).toBe(true);
  });

  it("stays in the chapter for every identity that chapter can answer", () => {
    for (const word of IDENTITY_WORDS) {
      // An identity with a hand-picked pool answers from it first, by design —
      // see "a curated pool comes before the matcher" below.
      if (foundationScripturesFor(word).length > 0) continue;
      for (let d = 1; d <= 31; d++) {
        const r = scriptureForIdentity({ dateKey: on(d), identity: word });
        const chapter = chapterOf(d)!.passages;
        const answerable = chapter.some(p => matchesGenuinely(p, themesForIdentity(word)));
        expect({ word, d, source: r.source })
          .toEqual({ word, d, source: answerable ? "todays_chapter" : "broader_bible" });
      }
    }
  });

  it("matches by meaning, never by the word itself", () => {
    // "Patient" is answered by verses about being slow to anger. None of them
    // contains the word patient.
    const r = scriptureForIdentity({ dateKey: on(12), identity: "Patient" });
    expect(r.passage!.text[DEFAULT_TRANSLATION_ID].toLowerCase()).not.toContain("patient");
    expect(r.themes).toContain("patience");
  });
});

// ── 2 & 6. No match → broader Bible, never a forced Proverbs verse ──────────
describe("a chapter with nothing to say is left", () => {
  it("falls back to the broader Bible", () => {
    // The 12th → Proverbs 12 says nothing about generosity.
    const themes = themesForIdentity("Generous");
    expect(chapterOf(12)!.passages.some(p => matchesGenuinely(p, themes))).toBe(false);

    const r = scriptureForIdentity({ dateKey: on(12), identity: "Supportive" });
    expect(r.source).toBe("broader_bible");
    expect(matchesGenuinely(r.passage!, themes)).toBe(true);
  });

  it("never forces an unrelated verse just to stay in today's chapter", () => {
    for (const word of IDENTITY_WORDS) {
      // A curated pool answers first, by design.
      if (foundationScripturesFor(word).length > 0) continue;
      for (let d = 1; d <= 31; d++) {
        const r = scriptureForIdentity({ dateKey: on(d), identity: word });
        // Whatever pool it came from, it must genuinely speak to the identity.
        expect({ word, d, genuine: matchesGenuinely(r.passage!, r.themes) })
          .toEqual({ word, d, genuine: true });
      }
    }
  });

  it("prefers a weak in-chapter verse to nothing, but not to a real one", () => {
    // A technical overlap on a trailing theme is NOT enough to hold the chapter.
    const patient = themesForIdentity("Patient");
    expect(primaryThemes(patient)).toEqual(["patience", "anger"]);
    // Proverbs 12:1 shares patience's trailing theme (listening) and nothing else.
    const weak = chapterOf(12)!.passages.find(p => p.reference === "Proverbs 12:1")!;
    expect(identityMatchScore(weak, patient)).toBeGreaterThan(0);   // it does overlap
    expect(matchesGenuinely(weak, patient)).toBe(false);            // but not genuinely
  });

  it("ranks the fallback by how much the verse is actually about it", () => {
    // Searched over TYPED identities, not the picker words. Every selectable
    // identity now has a curated pool, so none of them ever reaches the
    // fallback — step 0 answers first. A phrase the user types has no pool, so
    // it still descends to the broader Bible, and that is the path this ranking
    // exists for. Found rather than hardcoded, so it stays valid as the
    // libraries change.
    const typed = [
      "less anxious", "more generous", "a better listener at work",
      "more patient with my kids", "more forgiving at home", "less distracted",
    ];
    let checked = 0;
    for (const word of typed) {
      for (let d = 1; d <= 31 && checked < 8; d++) {
        const r = scriptureForIdentity({ dateKey: on(d), identity: word });
        if (r.source !== "broader_bible") continue;
        const best = Math.max(...FALLBACK_PASSAGES
          .filter(p => matchesGenuinely(p, r.themes))
          .map(p => identityMatchScore(p, r.themes)));
        expect({ word, d, score: identityMatchScore(r.passage!, r.themes) })
          .toEqual({ word, d, score: best });
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

// ── 2b. A curated pool comes first ──────────────────────────────────────────
//
// An identity can carry its own hand-picked passages (constants/identityContent).
// Where one exists it precedes the matcher entirely: a person decided which
// verses speak to this word, and the matcher is what the app does in the
// absence of that decision.
// ─────────────────────────────────────────────────────────────────────────────

describe("a curated pool comes before the matcher", () => {
  it("answers from the pool on every day of the month", () => {
    const pool = foundationScripturesFor("Patient");
    expect(pool.length).toBeGreaterThan(0);
    for (let d = 1; d <= 31; d++) {
      const r = scriptureForIdentity({ dateKey: on(d), identity: "Patient" });
      expect({ d, source: r.source }).toEqual({ d, source: "curated" });
      expect({ d, inPool: pool.includes(r.passage!.id) }).toEqual({ d, inPool: true });
    }
  });

  it("takes the pool as written, without re-judging it", () => {
    // No genuine-match filter: the curation IS the judgement, and a deliberate
    // choice must not be silently dropped by the matcher's own rules.
    const fn = readSrc("lib/identityScripture.ts");
    const picker = fn.slice(fn.indexOf("function pickCurated"), fn.indexOf("function bestOf"));
    expect(picker).not.toContain("matchesGenuinely");
    expect(picker).not.toContain("identityMatchScore");
    // But an id that no longer resolves is skipped rather than crashing.
    expect(picker).toContain("filter((p): p is ProverbPassage => !!p)");
  });

  it("leaves every identity without one exactly as it was", () => {
    for (const word of IDENTITY_WORDS) {
      if (foundationScripturesFor(word).length > 0) continue;
      const r = scriptureForIdentity({ dateKey: on(9), identity: word });
      expect({ word, source: r.source }).not.toEqual({ word, source: "curated" });
    }
  });
});

// ── 3. Custom identities ────────────────────────────────────────────────────
describe("a typed identity is read for meaning", () => {
  it.each([
    ["A better listener",  "listening"],
    ["Less anxious",       "patience"],
    ["More forgiving at home",     "conflict"],
    ["More intentional",   "decisions"],
    ["More loving",        "relationships"],
    ["More responsible",   "responsibility"],
    ["Someone who is more humble", "humility"],
  ])("reads %s as %s", (typed, theme) => {
    expect(themesForIdentity(typed)).toContain(theme);
    const r = scriptureForIdentity({ dateKey: on(12), identity: typed });
    expect(r.passage).not.toBeNull();
    expect(matchesGenuinely(r.passage!, r.themes)).toBe(true);
  });

  it("needs no exact keyword — stems carry the variants", () => {
    for (const v of ["forgiving", "forgiveness", "forgive"]) {
      expect(themesForIdentity(v)).toContain("conflict");
    }
    expect(themesForIdentity("more disciplined")).toContain("discipline");
  });

  it("leads with whatever the user said first", () => {
    expect(themesForIdentity("patient and generous")[0]).toBe("patience");
    expect(themesForIdentity("generous and patient")[0]).toBe("generosity");
  });

  it("maps every theme in the library, so no theme is unreachable by typing", () => {
    for (const theme of PROVERB_THEMES) {
      expect({ theme, stems: (CONCEPT_KEYWORDS[theme]?.length ?? 0) > 0 })
        .toEqual({ theme, stems: true });
    }
  });
});

// ── 4. The same Foundation returns the same Scripture ───────────────────────
describe("the verse is fixed for the day", () => {
  const draw = { dateKey: on(12), identity: "Humble" };

  it("answers identically however many times it is asked", () => {
    const first = scriptureForIdentity(draw).passage!;
    for (let i = 0; i < 25; i++) {
      expect(scriptureForIdentity(draw).passage!.id).toBe(first.id);
    }
  });

  it("reads no clock and rolls no dice", () => {
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "..", "lib/identityScripture.ts"), "utf8");
    expect(src).not.toMatch(/Math\.random|Date\.now|new Date\(/);
  });

  it("honours the saved verse once RECEIVE has been completed", () => {
    const chosen = scriptureForIdentity(draw).passage!;
    const s = withScripture(day({ identity: "Humble" }), chosen.id, chosen.reference, "Humble");
    expect(scriptureFitsIdentity(s)).toBe(true);
    expect(foundationScripture(s.scriptureId, { dateKey: draw.dateKey })!.id).toBe(chosen.id);
  });
});

// ── 5. Changing BECOME invalidates the Scripture ────────────────────────────
describe("changing who you need to be changes what you receive", () => {
  it("invalidates a verse chosen for a different identity", () => {
    let s = withScripture(day({ identity: "Humble" }), "p001", "Proverbs 1:7", "Humble");
    expect(scriptureFitsIdentity(s)).toBe(true);
    s = withIdentity(s, "Generous");
    expect(scriptureFitsIdentity(s)).toBe(false);          // the hook redraws on this
  });

  it("selects a verse appropriate to the NEW identity", () => {
    const humble  = scriptureForIdentity({ dateKey: on(12), identity: "Humble" });
    const generous = scriptureForIdentity({ dateKey: on(12), identity: "Generous" });
    expect(generous.passage!.id).not.toBe(humble.passage!.id);
    expect(matchesGenuinely(generous.passage!, generous.themes)).toBe(true);
  });

  it("locks the verse once the day has been lived", () => {
    // After GO LIVE IT the Foundation is a record of what happened; changing an
    // answer afterwards must never rewrite the Scripture it was built on.
    let s = withScripture(day({ identity: "Humble" }), "p001", "Proverbs 1:7", "Humble");
    s = withLived(s, new Date(2026, 7, 12));
    s = withIdentity(s, "Generous");
    expect(scriptureFitsIdentity(s)).toBe(true);
  });

  it("leaves pre-identity records alone", () => {
    // Written before RECEIVE knew about identity: no scriptureIdentity at all.
    const legacy = day({ identity: "Humble", scriptureId: "p001", scriptureRef: "Proverbs 1:7" });
    expect(legacy.scriptureIdentity).toBeUndefined();
    expect(scriptureFitsIdentity(legacy)).toBe(true);
  });
});

// ── 7. Archived Foundations stay readable ───────────────────────────────────
describe("archived days remain readable", () => {
  it("resolves a saved id from either library", () => {
    expect(anyScriptureById("p022")!.reference).toBe("Proverbs 4:23");
    expect(anyScriptureById("ver_15")!.reference).toBe("Philippians 2:3");
    expect(anyScriptureById("nope")).toBeNull();
    expect(anyScriptureById(undefined)).toBeNull();
  });

  it("renders a day that received a broader-Bible verse", () => {
    const verse = FALLBACK_PASSAGES[0];
    const s = withScripture(day(), verse.id, verse.reference, "Humble");
    expect(foundationScripture(s.scriptureId, { dateKey: on(12) })!.reference)
      .toBe(verse.reference);
  });

  it("keeps every id unique across the two libraries", () => {
    const ids = [...ALL_PASSAGES, ...FALLBACK_PASSAGES].map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// ── The Scripture itself ────────────────────────────────────────────────────
describe("no Scripture was written for this feature", () => {
  it("quotes the shipped verse library character for character", () => {
    const byId = new Map(VERSE.map(v => [v.id, v]));
    for (const p of FALLBACK_PASSAGES) {
      const source = byId.get(p.id)!;
      expect(p.text[DEFAULT_TRANSLATION_ID]).toBe(source.inspiration);
      expect(p.reference).toBe(source.reference);
    }
  });

  it("tags only verses that really exist, and tags them all", () => {
    const ids = new Set(VERSE.filter(v => v.reference).map(v => v.id));
    for (const id of Object.keys(VERSE_THEMES)) expect(ids.has(id)).toBe(true);
    for (const id of ids) expect(VERSE_THEMES[id]).toBeDefined();
    for (const themes of Object.values(VERSE_THEMES)) {
      expect(themes.length).toBeGreaterThan(0);
      for (const t of themes) expect(PROVERB_THEMES).toContain(t);
    }
  });

  it("reaches beyond Proverbs, which is the point of the fallback", () => {
    const books = new Set(FALLBACK_PASSAGES.map(p => p.reference.replace(/\s*\d+:.*$/, "")));
    expect(books.size).toBeGreaterThan(10);
    expect(FALLBACK_PASSAGES.filter(p => !p.reference.startsWith("Proverbs")).length)
      .toBeGreaterThan(25);
  });

  it("carries text we may legally embed, for every fallback verse", () => {
    for (const p of FALLBACK_PASSAGES) {
      expect(p.text[DEFAULT_TRANSLATION_ID]).toBeTruthy();
      expect(Object.keys(p.text)).toEqual([DEFAULT_TRANSLATION_ID]);
    }
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// The BECOME wheel.
//
// Forty qualities instead of ten, on a snapping vertical picker. What is
// protected here: every word on the wheel can be answered by the Scripture
// engine under the SAME Proverbs-first rule, and the widened set weakened
// nothing.
// ─────────────────────────────────────────────────────────────────────────────

describe("the wheel's wider set", () => {
  const src = (rel: string) =>
    require("fs").readFileSync(require("path").join(__dirname, "..", rel), "utf8");

  it("offers the forty qualities asked for, each with a mapping", () => {
    expect(IDENTITY_WORDS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(IDENTITY_WORDS).size).toBe(IDENTITY_WORDS.length);
    for (const word of IDENTITY_WORDS) {
      const themes = IDENTITY_THEMES[word];
      expect({ word, mapped: (themes?.length ?? 0) >= 3 }).toEqual({ word, mapped: true });
      for (const t of themes) expect(PROVERB_THEMES).toContain(t);
    }
  });

  it("keeps the original ten that survive, unrenamed", () => {
    // The original ten, less the two merged in the uncategorised-identity
    // cleanup: Steady was absorbed by Calm and Attentive by Present, because a
    // user would reasonably have expected the same content from either pair.
    const original = [
      "Patient", "Present", "Honest", "Disciplined", "Courageous",
      "Generous", "Humble", "Faithful",
    ] as const;
    for (const word of original) {
      expect(IDENTITY_WORDS).toContain(word);
      expect(IDENTITY_THEMES[word].length).toBeGreaterThanOrEqual(3);
    }
    // The mappings the Scripture engine already used are untouched.
    expect(IDENTITY_THEMES.Patient).toEqual(["patience", "anger", "self_control", "listening"]);
    expect(IDENTITY_THEMES.Humble).toEqual(["humility", "listening", "character", "wisdom"]);
  });

  it("answers every new identity with genuinely relevant Scripture", () => {
    for (const word of IDENTITY_WORDS) {
      // A curated pool answers first, by design.
      if (foundationScripturesFor(word).length > 0) continue;
      for (let d = 1; d <= 31; d++) {
        const r = scriptureForIdentity({ dateKey: on(d), identity: word });
        expect({ word, d, found: !!r.passage }).toEqual({ word, d, found: true });
        expect({ word, d, genuine: matchesGenuinely(r.passage!, r.themes) })
          .toEqual({ word, d, genuine: true });
      }
    }
  });

  it("still tries today's chapter first, for every one of them", () => {
    // The rule is unchanged: the broader Bible is reached ONLY when the day's
    // own chapter has nothing that genuinely speaks to the identity.
    for (const word of IDENTITY_WORDS) {
      // Except where a pool was hand-picked for the word, which precedes both.
      if (foundationScripturesFor(word).length > 0) continue;
      for (let d = 1; d <= 31; d++) {
        const r = scriptureForIdentity({ dateKey: on(d), identity: word });
        const chapterCanAnswer = chapterOf(d)!.passages
          .some(p => matchesGenuinely(p, themesForIdentity(word)));
        expect({ word, d, source: r.source })
          .toEqual({ word, d, source: chapterCanAnswer ? "todays_chapter" : "broader_bible" });
      }
    }
  });

  it("reads the new words when they are typed rather than tapped", () => {
    for (const [typed, theme] of [
      ["More forgiving at home", "conflict"], ["More grateful", "humility"],
      ["More encouraging", "communication"], ["More focused", "discipline"],
      ["Less defensive", "communication"], ["More confident", "character"],
    ] as [string, string][]) {
      expect(themesForIdentity(typed)).toContain(theme);
    }
  });
});

describe("the wheel itself", () => {
  const wheel = () =>
    require("fs").readFileSync(
      require("path").join(__dirname, "..", "components/IdentityWheel.tsx"), "utf8");
  const screen = () =>
    require("fs").readFileSync(
      require("path").join(__dirname, "..", "app/today.tsx"), "utf8");

  it("shows five rows and snaps to exactly one", () => {
    const s = wheel();
    expect(s).toContain("export const VISIBLE_ROWS = 5");
    expect(s).toContain("snapToInterval={ROW_HEIGHT}");
    expect(s).toContain('decelerationRate="fast"');
    // Padded by two rows top and bottom, so the first and last words can reach
    // the centre band.
    expect(s).toContain("paddingVertical: ROW_HEIGHT * 2");
  });

  it("makes the centre row the selection — larger, bolder, in brand blue", () => {
    const s = wheel();
    expect(s).toContain("if (distance === 0) return { opacity: 1,    scale: 1,    weight: \"800\" }");
    expect(s).toContain("selected ? colors.primaryText : colors.foreground");
    // Neighbours dim, and everything beyond fades further.
    expect(s).toMatch(/distance === 1.*opacity: 0\.55/);
    expect(s).toMatch(/opacity: 0\.24/);
  });

  it("ticks once per word, using the app's own haptics", () => {
    const s = wheel();
    expect(s).toContain('haptic("light")');
    expect(s).toContain("lastHaptic.current !== next");
  });

  it("is a picker, not a slot machine", () => {
    const s = wheel();
    for (const forbidden of ["Infinity", "loop", "%  options.length", "Animated.loop"]) {
      expect({ forbidden, present: s.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });

  it("keeps the words the interface — no icons, no emoji, no extra colour", () => {
    const s = wheel();
    expect(s).not.toMatch(/Ionicons|MaterialCommunityIcons|LinearGradient/);
    expect(s).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    // Theme tokens only, so both appearances follow the system.
    expect(s.match(/#[0-9A-Fa-f]{6}/g)).toBeNull();
  });

  it("replaced the grid on the BECOME step, and nothing else", () => {
    const s = screen();
    expect(s).toContain("<IdentityWheel");
    expect(s).not.toContain("S.identityGrid");
    expect(s).not.toContain("IDENTITY_OPTIONS.map");
    // The other three steps are untouched.
    expect(s).toContain("STEP 2 · RECEIVE");
    expect(s).toContain("STEP 3 · CARRY");
    expect(s).toContain("STEP 4 · LIVE");
  });

  it("keeps Something else, and the typed identity flowing through", () => {
    const s = screen();
    expect(s).toContain("TODAY_COPY.become.writeOwn");
    expect(s).toContain("setWritingIdentity(true)");
    expect(s).toContain("commitStep(withIdentity(state, identity))");
  });
});

describe("the CTA names the choice", () => {
  it("reads back a single word", () => {
    expect(becomeCta("Patient")).toBe("I'll Become Patient");
    expect(becomeCta("Kind")).toBe("I'll Become Kind");
    expect(becomeCta("Understanding")).toBe("I'll Become Understanding");
  });

  it("handles the library's own two-word identity", () => {
    expect(becomeCta("Slow to Anger")).toBe("I'll Become Slow to Anger");
  });

  it("declines to force a typed phrase into a sentence", () => {
    // "I'll Become more patient with my kids" is not English worth shipping.
    for (const typed of ["More patient with my kids", "Better listener at work", "Less defensive"]) {
      expect(becomeCta(typed)).toBe(TODAY_COPY.become.cta);
    }
  });

  it("falls back before anything is chosen", () => {
    expect(becomeCta("")).toBe(TODAY_COPY.become.cta);
    expect(becomeCta(undefined)).toBe(TODAY_COPY.become.cta);
  });
});

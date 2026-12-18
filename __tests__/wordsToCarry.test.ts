/**
 * WORDS TO CARRY — the quotes, and which day each one lands on.
 *
 * Two things are being protected. The first is accuracy: a card that says a
 * person said something they did not is the failure this feature cannot come
 * back from, so every entry must carry a real source and the known
 * misattributions must stay out. The second is the rotation: one quote per day,
 * the same all day, and never one the user has just seen.
 */
import {
  CHRISTIAN_QUOTES, WORDS_TO_CARRY_LABEL, quoteById,
} from "../constants/christianQuotes";
import {
  wordsToCarryFor, wordsToCarryStack, recentWordsToCarry, dayNumber, quoteSaveId, quoteSaveCard,
  quoteShareText, wordsToCarryCycleOk, QUOTE_STRIDE,
  quotesForIdentity, taggedFor, cycleLengthFor, MIN_POOL, strideFor,
} from "../lib/wordsToCarry";
import { CONTENT_BUNDLES } from "../constants/identityBundles";
import { IDENTITY_DEVOTIONALS } from "../constants/identityDevotionals";

/** Every identity the app can put on the main screen's header. */
const ALL_IDENTITIES = Array.from(new Set([
  ...Object.keys(CONTENT_BUNDLES), ...Object.keys(IDENTITY_DEVOTIONALS),
])).sort();

/** Walk forward from a date, a day at a time. */
function days(from: string, count: number): string[] {
  const [y, m, d] = from.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const at = new Date(Date.UTC(y, m - 1, d + i));
    out.push(at.toISOString().slice(0, 10));
  }
  return out;
}

describe("every quote can be checked", () => {
  it("carries an id, the words, a speaker, a source and its tags", () => {
    for (const q of CHRISTIAN_QUOTES) {
      expect({ id: q.id, tagged: q.identities.length > 0 || q.universal === true })
        .toEqual({ id: q.id, tagged: true });
      expect({ id: q.id, ok: /^[a-z0-9_]+$/.test(q.id) }).toEqual({ id: q.id, ok: true });
      expect({ id: q.id, text: q.text.trim().length > 0 }).toEqual({ id: q.id, text: true });
      expect({ id: q.id, speaker: q.speaker.trim().length > 0 }).toEqual({ id: q.id, speaker: true });
      // The source is the whole point: an attribution nobody can check is a
      // rumour with a name on it.
      expect({ id: q.id, source: q.source.trim().length > 8 }).toEqual({ id: q.id, source: true });
    }
  });

  it("names a work or a document, not just a person", () => {
    for (const q of CHRISTIAN_QUOTES) {
      // Every source cites something datable — a book, a journal entry, a
      // homily — rather than "attributed" or "widely quoted".
      expect({ id: q.id, dated: /\((?:c\. )?\d{3,4}\)|\b\d{4}\b/.test(q.source) })
        .toEqual({ id: q.id, dated: true });
      for (const weasel of ["attributed", "unknown", "internet", "widely quoted"]) {
        expect({ id: q.id, weasel, used: q.source.toLowerCase().includes(weasel) })
          .toEqual({ id: q.id, weasel, used: false });
      }
    }
  });

  it("has no duplicate ids and no duplicate words", () => {
    expect(new Set(CHRISTIAN_QUOTES.map(q => q.id)).size).toBe(CHRISTIAN_QUOTES.length);
    expect(new Set(CHRISTIAN_QUOTES.map(q => q.text)).size).toBe(CHRISTIAN_QUOTES.length);
  });

  it("keeps the known misattributions out", () => {
    // Each of these is one of the most-circulated Christian quotations online,
    // and each is attributed to someone who did not say it. If one ever appears
    // in the library, this fails before it reaches anybody's screen.
    const forged = [
      "when necessary, use words",
      "thinking less of yourself",
      "do all the good you can",
      "the whole staircase",
      "empties today of its strength",
      "too wise to be mistaken",
    ];
    for (const q of CHRISTIAN_QUOTES) {
      for (const bad of forged) {
        expect({ id: q.id, bad, present: q.text.toLowerCase().includes(bad) })
          .toEqual({ id: q.id, bad, present: false });
      }
    }
  });

  it("never ships a remote portrait", () => {
    // A hotlinked photograph is somebody else's copyright and a network
    // request in the middle of the calmest screen in the app.
    for (const q of CHRISTIAN_QUOTES) {
      expect({ id: q.id, remote: typeof q.image === "string" }).toEqual({ id: q.id, remote: false });
      if (q.image) expect(typeof q.image).toBe("number");   // a bundled require()
    }
  });

  it("draws on a range of voices, not one shelf", () => {
    const speakers = new Set(CHRISTIAN_QUOTES.map(q => q.speaker));
    expect(speakers.size).toBeGreaterThanOrEqual(12);
    // Nobody dominates: at most a fifth of the library from one person.
    for (const s of speakers) {
      const n = CHRISTIAN_QUOTES.filter(q => q.speaker === s).length;
      expect({ s, share: n / CHRISTIAN_QUOTES.length <= 0.2 }).toEqual({ s, share: true });
    }
  });

  it("tags only identities the app actually has", () => {
    for (const q of CHRISTIAN_QUOTES) {
      for (const id of q.identities) {
        expect({ q: q.id, id, real: ALL_IDENTITIES.includes(id) })
          .toEqual({ q: q.id, id, real: true });
      }
    }
  });

  it("finds a quote by id, and nothing by a made-up one", () => {
    expect(quoteById(CHRISTIAN_QUOTES[0].id)).toBe(CHRISTIAN_QUOTES[0]);
    expect(quoteById("no_such_quote")).toBeNull();
  });
});

describe("the quote belongs to the identity", () => {
  it("gives every identity a pool of its own", () => {
    for (const id of ALL_IDENTITIES) {
      const pool = quotesForIdentity(id);
      expect({ id, size: pool.length >= MIN_POOL }).toEqual({ id, size: true });
    }
  });

  it("Courageous only ever receives Courageous-tagged quotes", () => {
    for (const day of days("2026-01-01", 120)) {
      const q = wordsToCarryFor(day, "Courageous")!;
      expect({ day, q: q.id, tagged: taggedFor(q, "Courageous") })
        .toEqual({ day, q: q.id, tagged: true });
    }
  });

  it("Responsible only ever receives Responsible-tagged quotes", () => {
    for (const day of days("2026-01-01", 120)) {
      const q = wordsToCarryFor(day, "Responsible")!;
      expect({ day, q: q.id, tagged: taggedFor(q, "Responsible") })
        .toEqual({ day, q: q.id, tagged: true });
    }
  });

  it("never hands any identity a quote nobody tagged for it", () => {
    // The whole point of the curation: there is no path from an identity to an
    // untagged quote, on any date, for any of the fifty-three words.
    for (const id of ALL_IDENTITIES) {
      for (const day of days("2026-05-01", 40)) {
        const q = wordsToCarryFor(day, id)!;
        expect({ id, day, ok: taggedFor(q, id) }).toEqual({ id, day, ok: true });
      }
    }
  });

  it("changes the eligible pool when the identity changes", () => {
    // Two identities with enough specific quotes draw on genuinely different
    // sets — not the same library filtered cosmetically.
    const a = quotesForIdentity("Courageous").map(q => q.id);
    const b = quotesForIdentity("Generous").map(q => q.id);
    expect(a).not.toEqual(b);
    expect(a.some(id => !b.includes(id))).toBe(true);
    expect(b.some(id => !a.includes(id))).toBe(true);
    // And the two get genuinely different stacks. Asserted across a run of
    // days rather than on one: two independent walks CAN land on a shared
    // quote on a given date — elliot_j_no_fool is tagged for both — and a test
    // that forbids the coincidence is testing the calendar, not the pools.
    const differs = days("2026-08-01", 14).some(d =>
      wordsToCarryStack(d, "Courageous").map(q => q.id).join() !==
      wordsToCarryStack(d, "Generous").map(q => q.id).join());
    expect(differs).toBe(true);
  });

  it("uses no keyword matching — the tags are the only route in", () => {
    // Comments say what the module does NOT do, so they are stripped before
    // the check — otherwise the explanation trips its own assertion.
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "..", "lib/wordsToCarry.ts"), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const forbidden of ["q.text.includes", "q.text.match", "similarity", "score", "keyword"]) {
      expect({ forbidden, present: src.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });

  it("falls back only to quotes reviewed as fitting for any identity", () => {
    // An identity with few specific quotes is topped up from the `universal`
    // set — quotes read against every word and found to fit — rather than from
    // the library at large.
    for (const id of ALL_IDENTITIES) {
      const specific = CHRISTIAN_QUOTES.filter(q => q.identities.includes(id));
      const pool = quotesForIdentity(id);
      for (const q of pool) {
        const ok = q.identities.includes(id) || q.universal === true;
        expect({ id, q: q.id, ok }).toEqual({ id, q: q.id, ok: true });
      }
      // Topping up happens only when it is needed.
      if (specific.length >= MIN_POOL) {
        expect(pool.every(q => q.identities.includes(id))).toBe(true);
      }
    }
  });

  it("uses the universal set when no identity has been chosen", () => {
    const pool = quotesForIdentity(null);
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.every(q => q.universal === true)).toBe(true);
  });
});

describe("one quote a day", () => {
  it("is the same every time it is asked for on the same day", () => {
    const a = wordsToCarryFor("2026-08-29", "Patient");
    const b = wordsToCarryFor("2026-08-29", "Patient");
    expect(a).toBe(b);
    expect(a).not.toBeNull();
  });

  it("changes on the next day", () => {
    for (const day of days("2026-08-01", 40)) {
      const [next] = days(day, 2).slice(1);
      expect({ day, same: wordsToCarryFor(day, "Patient")!.id === wordsToCarryFor(next, "Patient")!.id })
        .toEqual({ day, same: false });
    }
  });

  it("never repeats a quote until the identity's pool has cycled", () => {
    // ── The rule, restated for five a day ─────────────────────────────────
    //
    // It used to read "not in the last few days", which was the same rule when
    // a day held one quote: with a pool of n, one a day, nothing recurred for n
    // days. Five a day exhausts the same pool five times faster, so the days
    // figure was never the guarantee — the CYCLE was. A pool of seven shown
    // five at a time is necessarily back round on day two, and no arrangement
    // of seven quotes avoids that.
    //
    // So the durable property is asserted directly: consecutive days emit the
    // pool in order, and the first n quotes emitted are all different.
    for (const id of ALL_IDENTITIES) {
      const n = cycleLengthFor(id);
      const emitted: string[] = [];
      for (const day of days("2026-01-01", 60)) {
        if (emitted.length >= n) break;
        emitted.push(...wordsToCarryStack(day, id).map(q => q.id));
      }
      const firstCycle = emitted.slice(0, n);
      expect({ id, unique: new Set(firstCycle).size }).toEqual({ id, unique: n });
    }
  });

  it("visits an identity's whole pool before any of it comes round again", () => {
    for (const id of ["Courageous", "Patient", "Generous", "Better Father"]) {
      const n = cycleLengthFor(id);
      const emitted: string[] = [];
      for (const day of days("2026-03-01", 60)) {
        if (emitted.length >= n) break;
        emitted.push(...wordsToCarryStack(day, id).map(q => q.id));
      }
      // The whole pool, once, before anything returns.
      expect({ id, unique: new Set(emitted.slice(0, n)).size }).toEqual({ id, unique: n });
      expect(new Set(emitted.slice(0, n))).toEqual(
        new Set(quotesForIdentity(id).map(q => q.id)));
    }
  });

  it("a day's own five never repeat among themselves", () => {
    for (const id of ALL_IDENTITIES) {
      for (const day of days("2026-01-01", 30)) {
        const ids = wordsToCarryStack(day, id).map(q => q.id);
        expect({ id, day, dupes: ids.length - new Set(ids).size })
          .toEqual({ id, day, dupes: 0 });
      }
    }
  });

  it("uses a stride that cannot shorten a pool's rotation", () => {
    // The guarantee above is arithmetic, not luck: a stride sharing a factor
    // with a pool's size would visit only part of it. This is checked per
    // identity, because the pool — not the library — is what is walked.
    expect(QUOTE_STRIDE).toBeGreaterThan(1);
    expect(wordsToCarryCycleOk(25, 5)).toBe(false);
    // A pool of exactly seven walked by seven would show one quote for ever.
    expect(strideFor(7)).not.toBe(7);
    for (const id of ALL_IDENTITIES) {
      expect({ id, ok: wordsToCarryCycleOk(cycleLengthFor(id)) })
        .toEqual({ id, ok: true });
    }
  });

  it("does not consult a clock, only the local date key", () => {
    // Two "days" that are the same date resolve identically whatever the hour,
    // which is what makes closing and reopening the app safe.
    expect(wordsToCarryFor("2026-08-29", "Patient"))
      .toBe(wordsToCarryFor("2026-08-29T23:59:59+13:00".slice(0, 10), "Patient"));
  });

  it("counts days correctly across a month and a leap year", () => {
    expect(dayNumber("2026-08-30") - dayNumber("2026-08-29")).toBe(1);
    expect(dayNumber("2026-09-01") - dayNumber("2026-08-31")).toBe(1);
    expect(dayNumber("2028-03-01") - dayNumber("2028-02-28")).toBe(2);   // leap
    expect(dayNumber("1970-01-01")).toBe(0);
  });

  it("returns nothing rather than throwing on an empty library", () => {
    expect(wordsToCarryFor("2026-08-29", "Patient", [])).toBeNull();
    expect(recentWordsToCarry("2026-08-29", 5, "Patient", [])).toEqual([]);
  });

  it("returns nothing for an identity nobody tagged and nothing universal", () => {
    // Rule 8: never silently substitute something unrelated.
    const onlyTagged = CHRISTIAN_QUOTES.filter(q => !q.universal);
    expect(wordsToCarryFor("2026-08-29", "Nonexistent Identity", onlyTagged)).toBeNull();
  });
});

describe("a quote as something saveable and shareable", () => {
  const q = CHRISTIAN_QUOTES[0];

  it("is keyed by the quote's own id, so saving twice is once", () => {
    expect(quoteSaveId(q.id)).toBe(`quote_${q.id}`);
    expect(quoteSaveCard(q).id).toBe(quoteSaveId(q.id));
    // And cannot collide with a Carry piece's content-addressed id.
    expect(quoteSaveCard(q).id.startsWith("carry_")).toBe(false);
  });

  it("carries its speaker and its label into the store", () => {
    expect(quoteSaveCard(q)).toEqual({
      id: `quote_${q.id}`, kind: "quote",
      label: WORDS_TO_CARRY_LABEL, text: q.text, attribution: q.speaker,
    });
    expect(WORDS_TO_CARRY_LABEL).toBe("WORDS TO CARRY");
  });

  it("never shares the words without the speaker", () => {
    const text = quoteShareText(q);
    expect(text).toContain(q.text);
    expect(text).toContain(q.speaker);
    expect(text).toContain("Becoming+");
  });
});

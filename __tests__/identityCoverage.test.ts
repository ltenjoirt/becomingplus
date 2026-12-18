import { IDENTITY_OPTIONS, IDENTITY_WORDS, type IdentityWord } from "../constants/todayContent";
import { foundationScripturesFor } from "../constants/identityContent";
import { anyScriptureById, scriptureForIdentity } from "../lib/identityScripture";
import { scriptureForDisplay } from "../lib/proverbOfTheDay";
import { resolveDailyContent, contentGapFor, EMERGENCY_BUNDLE } from "../lib/dailyContent";
import { foundationSlides } from "../components/FoundationFeed";
import { recapSections } from "../lib/dayRecap";
import { ACTIONS_BY_IDENTITY } from "../constants/becomingActions";
import { EXAMPLE_IDENTITIES } from "../constants/onboardingFlow";
import { tutorialFoundation } from "../lib/tutorialState";
import { bundleFor } from "../constants/identityBundles";

// ─────────────────────────────────────────────────────────────────────────────
// EVERY identity, on EVERY passage assigned to it.
//
// Not a sample and not a spot-check: the whole matrix, asserted on the real
// resolver and the real slide builder. Two separate failures got here by being
// invisible to narrower tests —
//
//   • 38 of 53 identities had no verse-paired bundle, and the screens read
//     `bundleFor` directly, so those identities drew three headings with
//     nothing under them.
//   • the fallback that was supposed to cover them was gated on `actionId`,
//     so the DEVOTIONAL disappeared whenever no action had been saved yet.
//     Generous is the reported case, and it had eight verse-paired devotionals
//     written the whole time that nothing read.
//
// Both were content-shaped holes behind a code-shaped door. This test opens
// every door. It fails the moment an identity or a passage is added without
// content behind it, which is the only way to keep that from happening again.
// ─────────────────────────────────────────────────────────────────────────────

/** Verified against constants/todayContent — see the count assertion below. */
const CANONICAL_IDENTITY_COUNT = 53;
/** Every identity carries a curated Foundation pool of this size. */
const SCRIPTURES_PER_IDENTITY = 8;

const PLACEHOLDERS = [
  "todo", "tbd", "lorem", "placeholder", "coming soon", "xxx", "fixme",
  "n/a", "undefined", "null",
];

/** Real words, not whitespace and not a stand-in for words. */
function assertRealText(label: string, value: unknown) {
  expect({ label, type: typeof value }).toEqual({ label, type: "string" });
  const text = String(value);
  expect({ label, empty: text.trim().length === 0 }).toEqual({ label, empty: false });
  for (const p of PLACEHOLDERS) {
    expect({ label, placeholder: text.trim().toLowerCase() === p })
      .toEqual({ label, placeholder: false });
  }
}

type Pairing = {
  identity: IdentityWord;
  scriptureId: string;
  reference: string;
  verse: string | null;
};

/** The whole matrix, built once. */
const PAIRINGS: Pairing[] = IDENTITY_OPTIONS.flatMap(o =>
  foundationScripturesFor(o.word).map(id => {
    const passage = anyScriptureById(id);
    const display = passage ? scriptureForDisplay(passage) : null;
    return {
      identity: o.word as IdentityWord,
      scriptureId: id,
      reference: display?.reference ?? "",
      verse: display?.text ?? null,
    };
  }),
);

const DATE = "2026-08-28";
const resolveFor = (p: Pairing, actionId?: string | null) =>
  resolveDailyContent({
    identity: p.identity, scriptureId: p.scriptureId, dateKey: DATE, actionId,
  });

// ── The shape of the library itself ─────────────────────────────────────────

describe("the identity library", () => {
  it("has exactly the canonical set, so a removal cannot make this pass", () => {
    expect(IDENTITY_OPTIONS).toHaveLength(CANONICAL_IDENTITY_COUNT);
    expect(IDENTITY_WORDS).toHaveLength(CANONICAL_IDENTITY_COUNT);
    expect(new Set(IDENTITY_WORDS).size).toBe(CANONICAL_IDENTITY_COUNT);
    // Ids are the stable key archived days are written against.
    expect(new Set(IDENTITY_OPTIONS.map(o => o.id)).size).toBe(CANONICAL_IDENTITY_COUNT);
  });

  it("assigns every identity a full Scripture pool, and every id resolves", () => {
    for (const o of IDENTITY_OPTIONS) {
      const pool = foundationScripturesFor(o.word);
      expect({ word: o.word, n: pool.length })
        .toEqual({ word: o.word, n: SCRIPTURES_PER_IDENTITY });
      expect({ word: o.word, unique: new Set(pool).size })
        .toEqual({ word: o.word, unique: SCRIPTURES_PER_IDENTITY });
      for (const id of pool) {
        expect({ word: o.word, id, resolves: !!anyScriptureById(id) })
          .toEqual({ word: o.word, id, resolves: true });
      }
    }
  });

  it("covers the whole matrix", () => {
    expect(PAIRINGS).toHaveLength(CANONICAL_IDENTITY_COUNT * SCRIPTURES_PER_IDENTITY);
  });
});

// ── Every pairing, end to end ───────────────────────────────────────────────

describe("every identity on every assigned Scripture", () => {
  it("has Scripture text and a reference", () => {
    for (const p of PAIRINGS) {
      assertRealText(`${p.identity}/${p.scriptureId} reference`, p.reference);
      assertRealText(`${p.identity}/${p.scriptureId} verse`, p.verse);
    }
  });

  it("resolves to a complete devotional, tip and action", () => {
    for (const p of PAIRINGS) {
      const c = resolveFor(p);
      expect({ at: `${p.identity}/${p.scriptureId}`, resolved: !!c })
        .toEqual({ at: `${p.identity}/${p.scriptureId}`, resolved: true });
      assertRealText(`${p.identity}/${p.scriptureId} devotional`, c!.devotional);
      assertRealText(`${p.identity}/${p.scriptureId} tip`, c!.tip);
      assertRealText(`${p.identity}/${p.scriptureId} action`, c!.action);
    }
  });

  it("resolves completely even before an action has been chosen", () => {
    // The Generous failure: the devotional was gated on an unrelated field.
    for (const p of PAIRINGS) {
      const c = resolveFor(p, null);
      assertRealText(`${p.identity}/${p.scriptureId} devotional (no action)`, c!.devotional);
      assertRealText(`${p.identity}/${p.scriptureId} action (no action)`, c!.action);
    }
  });

  it("resolves EVERY pairing from a verse-specific bundle", () => {
    // The whole point of the content work: not merely complete, but written
    // for this identity on this passage. Anything on a lower rung is content
    // that does not know which verse it is sitting under.
    const notBundled = PAIRINGS
      .filter(p => resolveFor(p)!.source !== "bundle")
      .map(p => `${p.identity}/${p.scriptureId}`);
    expect(notBundled).toEqual([]);
  });

  it("gives every identity exactly eight verse-specific bundles", () => {
    for (const o of IDENTITY_OPTIONS) {
      const bundled = foundationScripturesFor(o.word)
        .filter(id => !!bundleFor(o.word, id));
      expect({ word: o.word, bundles: bundled.length })
        .toEqual({ word: o.word, bundles: SCRIPTURES_PER_IDENTITY });
    }
  });

  it("never uses the identity-level fallback", () => {
    const fell = PAIRINGS
      .filter(p => resolveFor(p)!.source === "identity-fallback")
      .map(p => `${p.identity}/${p.scriptureId}`);
    expect(fell).toEqual([]);
  });

  it("never falls through to the emergency content", () => {
    // The emergency rung exists so a user cannot meet a blank section. No
    // SHIPPED identity is allowed to need it.
    const reached = PAIRINGS
      .filter(p => resolveFor(p)!.source === "emergency")
      .map(p => `${p.identity}/${p.scriptureId}`);
    expect(reached).toEqual([]);
  });

  it("gives each identity eight DISTINCT lessons, one per passage", () => {
    // Eight bundles that repeat each other would pass every count above while
    // still showing the same words all week.
    for (const o of IDENTITY_OPTIONS) {
      const pool = foundationScripturesFor(o.word);
      const devotionals = pool.map(
        id => resolveDailyContent({ identity: o.word, scriptureId: id, dateKey: DATE })!.devotional,
      );
      expect({ word: o.word, distinct: new Set(devotionals).size })
        .toEqual({ word: o.word, distinct: pool.length });
    }
  });

  it("reports no content gap for any shipped identity", () => {
    const gaps = PAIRINGS
      .map(p => contentGapFor({ identity: p.identity, scriptureId: p.scriptureId, dateKey: DATE }))
      .filter((g): g is NonNullable<typeof g> => !!g && g.missing.some(m => m !== "verse-bundle"))
      .map(g => `${g.identity}/${g.scriptureId}: ${g.missing.join(",")}`);
    expect(gaps).toEqual([]);
  });

  it("never borrows the emergency words for real content", () => {
    for (const p of PAIRINGS) {
      const c = resolveFor(p)!;
      expect({ at: `${p.identity}/${p.scriptureId}`, borrowed: c.devotional === EMERGENCY_BUNDLE.devotional })
        .toEqual({ at: `${p.identity}/${p.scriptureId}`, borrowed: false });
    }
  });
});

// ── The screens that render it ──────────────────────────────────────────────

describe("every pairing renders", () => {
  it("gives the daily feed four full slides, verse first, none empty", () => {
    for (const p of PAIRINGS) {
      const c = resolveFor(p)!;
      const slides = foundationSlides({
        scripture: { reference: p.reference, text: p.verse, translationId: "web",
                     abbreviation: "WEB", attribution: "Public domain", isPreferred: true },
        devotional: c.devotional, tip: c.tip, practice: c.action,
      });
      // The passage comes first and the devotional explains it — a reader
      // should not meet an interpretation of a verse they have not read.
      expect({ at: `${p.identity}/${p.scriptureId}`, keys: slides.map(s => s.key) })
        .toEqual({ at: `${p.identity}/${p.scriptureId}`,
                   keys: ["scripture", "devotional", "tip", "practice"] });
      for (const s of slides) assertRealText(`${p.identity}/${p.scriptureId} slide ${s.key}`, s.text);
      const verse = slides[0];
      assertRealText(`${p.identity}/${p.scriptureId} verse`, verse.text);
      assertRealText(`${p.identity}/${p.scriptureId} citation`, verse.reference);
    }
  });

  it("gives the archived summary all four sections, none of them empty", () => {
    for (const p of PAIRINGS) {
      const c = resolveFor(p)!;
      const actionId = ACTIONS_BY_IDENTITY[p.identity]?.[0]?.id;
      expect({ at: p.identity, hasAction: !!actionId })
        .toEqual({ at: p.identity, hasAction: true });

      const rows = recapSections({
        date: DATE, step: "complete", identity: p.identity,
        scriptureId: p.scriptureId, scriptureRef: p.reference,
        truth: c.tip, actionId, livedAt: `${DATE}T09:00:00Z`,
      } as never);

      // recapSections drops empty values, so a missing section shows up as a
      // missing ROW — which is what this compares against.
      expect({ at: `${p.identity}/${p.scriptureId}`, labels: rows.map(r => r.label) })
        .toEqual({
          at: `${p.identity}/${p.scriptureId}`,
          labels: ["YOU'RE BECOMING", "SCRIPTURE", "CARRYING", "TODAY'S ACTION"],
        });
      for (const r of rows) {
        assertRealText(`${p.identity}/${p.scriptureId} summary ${r.label}`, r.value);
      }
    }
  });
});

// ── Onboarding offers only what it can render ───────────────────────────────

describe("the tutorial", () => {
  it("can render every identity it offers", () => {
    for (const word of EXAMPLE_IDENTITIES) {
      const f = tutorialFoundation(word);
      assertRealText(`tutorial ${word} reference`, f.scripture?.reference);
      assertRealText(`tutorial ${word} verse`, f.scripture?.text);
      assertRealText(`tutorial ${word} devotional`, f.bundle?.devotional);
      assertRealText(`tutorial ${word} tip`, f.bundle?.tip);
      assertRealText(`tutorial ${word} action`, f.bundle?.action);
    }
  });

  it("offers only identities the real library knows", () => {
    for (const word of EXAMPLE_IDENTITIES) expect(IDENTITY_WORDS).toContain(word);
  });
});

// ── Coverage, reported rather than assumed ──────────────────────────────────

describe("verse-paired coverage", () => {
  it("reports which identities are still fallback-composed", () => {
    const incomplete = IDENTITY_OPTIONS
      .map(o => ({
        word: o.word,
        missing: foundationScripturesFor(o.word).filter(id => !bundleFor(o.word, id)).length,
      }))
      .filter(r => r.missing > 0);

    const covered = PAIRINGS.filter(p => !!bundleFor(p.identity, p.scriptureId)).length;
    // eslint-disable-next-line no-console
    console.log(
      `verse-paired bundles: ${covered}/${PAIRINGS.length} ` +
      `(${IDENTITY_OPTIONS.length - incomplete.length}/${IDENTITY_OPTIONS.length} identities complete)\n` +
      (incomplete.length
        ? `still fallback-composed: ${incomplete.map(r => `${r.word} (${r.missing})`).join(", ")}`
        : "every pairing has a verse-paired bundle"),
    );

    // Every pairing still RESOLVES completely — asserted above. This only
    // records how many do so from a lesson written for that exact pair.
    expect(covered).toBeGreaterThan(0);
  });
});

// ── Rotation and persistence ────────────────────────────────────────────────
//
// Two requirements that pull against each other: the same identity must not
// hand you the same lesson every day, and a day you already lived must never
// change. Both are satisfied by the same mechanism — the PASSAGE is drawn
// least-recently-seen-first and then persisted on the record, and content is
// keyed by the passage. Nothing extra is stored and nothing is rewritten.

describe("rotation between days, stability within one", () => {
  const sample = ["Patient", "Generous", "Present", "Honest", "Adaptable"] as const;

  it("works through the whole pool before repeating a passage", () => {
    for (const word of IDENTITY_WORDS) {
      const pool = foundationScripturesFor(word);
      const recent: string[] = [];
      for (let day = 0; day < pool.length; day++) {
        const drawn = scriptureForIdentity({
          dateKey: `2026-09-${String(day + 1).padStart(2, "0")}`,
          identity: word,
          recentIds: recent,
        }).passage;
        expect({ word, day, drew: !!drawn }).toEqual({ word, day, drew: true });
        expect({ word, day, repeat: recent.includes(drawn!.id) })
          .toEqual({ word, day, repeat: false });
        recent.unshift(drawn!.id);
      }
      // A full cycle: every assigned passage, exactly once, before any repeat.
      expect(new Set(recent).size).toBe(pool.length);
    }
  });

  it("gives a different devotional as the passage rotates", () => {
    for (const word of sample) {
      const devotionals = foundationScripturesFor(word).map(
        id => resolveDailyContent({ identity: word, scriptureId: id, dateKey: DATE })!.devotional,
      );
      // Every identity is fully verse-paired now, so every passage in a pool
      // must bring a different devotional with it.
      expect({ word, distinct: new Set(devotionals).size })
        .toEqual({ word, distinct: devotionals.length });
    }
  });

  it("returns the identical bundle every time a day is reopened", () => {
    for (const p of PAIRINGS.slice(0, 60)) {
      const first = resolveFor(p);
      for (let i = 0; i < 3; i++) expect(resolveFor(p)).toEqual(first);
    }
  });

  it("does not change a completed day when the date moves on", () => {
    // The record keeps identity + scriptureId + actionId. Re-resolving with a
    // LATER dateKey must return what the person actually received.
    for (const p of PAIRINGS.slice(0, 60)) {
      const actionId = ACTIONS_BY_IDENTITY[p.identity]?.[0]?.id;
      const lived = resolveDailyContent({
        identity: p.identity, scriptureId: p.scriptureId, dateKey: DATE, actionId,
      })!;
      const reopened = resolveDailyContent({
        identity: p.identity, scriptureId: p.scriptureId, dateKey: "2027-01-01", actionId,
      })!;
      expect({ at: `${p.identity}/${p.scriptureId}`, same: reopened.devotional === lived.devotional })
        .toEqual({ at: `${p.identity}/${p.scriptureId}`, same: true });
      expect({ at: `${p.identity}/${p.scriptureId}`, same: reopened.action === lived.action })
        .toEqual({ at: `${p.identity}/${p.scriptureId}`, same: true });
    }
  });
});

// ── The four passages that were flagged for theological review ──────────────
//
// Each of these was written, read back, and found to be making a claim the
// passage does not make — or to be applying a passage past its own address
// without saying so. They were rewritten. These tests pin the specific fault
// in each, because the failure mode is a sentence drifting back in during a
// later edit, which nothing else here would catch.
// ─────────────────────────────────────────────────────────────────────────────

describe("the reviewed passages stay inside what their verse says", () => {
  const bundle = (identity: string, verse: string) => {
    const b = bundleFor(identity, verse);
    expect({ at: `${identity}/${verse}`, found: !!b }).toEqual({ at: `${identity}/${verse}`, found: true });
    return b!;
  };
  /** Devotional, tip and action as one string — a claim can sit in any of them. */
  const whole = (identity: string, verse: string) => {
    const b = bundle(identity, verse);
    return `${b.devotional} ${b.tip} ${b.action}`;
  };

  it("Proverbs 11:25 keeps the promise the verse makes, and adds no timetable", () => {
    const b = bundle("Generous", "p043");
    // The verse DOES promise a return. Denying it is as wrong as scheduling it.
    expect(b.devotional).toMatch(/promise/i);
    expect(b.devotional).not.toMatch(/nothing here promises|no promise/i);
    // …but the verse names no when, how, or how much.
    expect(b.devotional).toMatch(/does not state is when|does not state/i);
    for (const overclaim of [
      /will be repaid/i, /guarantee/i, /in return you will/i, /God will give you back/i,
    ]) {
      expect({ overclaim: String(overclaim), present: overclaim.test(whole("Generous", "p043")) })
        .toEqual({ overclaim: String(overclaim), present: false });
    }
  });

  it("Proverbs 22:7 is read as an observation, not as an argument about debt", () => {
    const text = whole("Generous", "p007");
    // It was using debt to argue for protecting a giving margin — a chain of
    // reasoning the verse never makes.
    for (const forced of [/\bdebt\b/i, /\bmargin\b/i, /borrowing/i, /future yes/i]) {
      expect({ forced: String(forced), present: forced.test(text) })
        .toEqual({ forced: String(forced), present: false });
    }
    // What it does say: this describes how power works, without endorsing it.
    expect(bundle("Generous", "p007").devotional).toMatch(/observation|without approving/i);
  });

  it("James 1:12 does not make endurance stop at approval", () => {
    const text = whole("Resilient", "mnd_04");
    for (const wrong of [/endpoint/i, /endurance ends/i, /once you are approved/i, /finish line/i]) {
      expect({ wrong: String(wrong), present: wrong.test(text) })
        .toEqual({ wrong: String(wrong), present: false });
    }
    // The blessing is pronounced on the one currently enduring.
    expect(bundle("Resilient", "mnd_04").devotional).toMatch(/present tense|is enduring/i);
    // And the crown is left undated, as the verse leaves it.
    expect(bundle("Resilient", "mnd_04").devotional).toMatch(/does not date|undated/i);
  });

  it("Colossians 3:21 names who Paul actually addresses", () => {
    const b = bundle("Better Mother", "rel_10");
    // It used to OPEN by quoting "Fathers, ..." — a restatement of the verse
    // the reader had just been shown, which the devotional standard now
    // forbids. The theological requirement is unchanged and is what is checked:
    // Paul's actual addressee is named, and named in the first sentence rather
    // than buried after the application.
    const first = b.devotional.split(/(?<=[.!?])\s+/)[0];
    expect(first).toMatch(/addresses fathers directly/i);
    // And the extension to a mother is labelled as an application, not a quote.
    expect(b.devotional).toMatch(/broader application|rather than a quotation/i);
  });

  it("leaves no flagged passage unreviewed", () => {
    // The four above are the whole list. If another is flagged later it belongs
    // here, so the count is asserted rather than left implicit.
    const reviewed: [string, string][] = [
      ["Generous", "p043"], ["Generous", "p007"],
      ["Resilient", "mnd_04"], ["Better Mother", "rel_10"],
    ];
    expect(reviewed).toHaveLength(4);
    for (const [identity, verse] of reviewed) {
      const b = bundle(identity, verse);
      for (const part of [b.devotional, b.tip, b.action]) {
        expect({ at: `${identity}/${verse}`, empty: part.trim() === "" })
          .toEqual({ at: `${identity}/${verse}`, empty: false });
      }
    }
  });
});

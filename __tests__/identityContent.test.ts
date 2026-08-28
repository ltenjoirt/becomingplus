import fs from "fs";
import path from "path";
import {
  IDENTITY_CONTENT, feedContentFor, foundationScripturesFor, hasIdentityContent,
  FEED_GROUP_KIND, FEED_GROUPS, CONTENT_STANDARD, type IdentityContent,
} from "../constants/identityContent";
import { carrySimilarity } from "../lib/carryFeed";
import { IDENTITY_CARRY, identityPiecesFor, CARRY_LABELS } from "../constants/carryContent";
import { carryFeedFor } from "../lib/carryFeed";
import { anyScriptureById, scriptureForIdentity } from "../lib/identityScripture";
import { IDENTITY_THEMES } from "../constants/identityScripture";
import { IDENTITY_WORDS } from "../constants/todayContent";

// ─────────────────────────────────────────────────────────────────────────────
// The identity content library.
//
//   foundationScriptures   Today's Foundation ONLY
//   quotes                 → THOUGHT
//   tips                   → TIP
//   affirmations           → SPEAK LIFE
//
// Phase 1 is the STRUCTURE, with Patient moved into it. What is protected here
// is the shape, the fact that Scripture cannot reach the scrolling feed, and
// that an identity which has not been migrated yet still works.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const DAY = "2026-08-15";

// ── 1. The shape ────────────────────────────────────────────────────────────
describe("an identity has four groups", () => {
  it("gives Patient all four, named as agreed", () => {
    const patient = IDENTITY_CONTENT.Patient!;
    expect(Object.keys(patient).sort())
      .toEqual(["affirmations", "foundationScriptures", "quotes", "tips"]);
    for (const group of FEED_GROUPS) {
      expect({ group, some: patient[group].length > 0 }).toEqual({ group, some: true });
    }
  });

  it("maps each feed group to the card label it is shown as", () => {
    expect(FEED_GROUP_KIND).toEqual({
      quotes: "thought", affirmations: "speak_life", tips: "tip",
    });
    expect(CARRY_LABELS[FEED_GROUP_KIND.quotes]).toBe("THOUGHT");
    expect(CARRY_LABELS[FEED_GROUP_KIND.tips]).toBe("TIP");
    expect(CARRY_LABELS[FEED_GROUP_KIND.affirmations]).toBe("SPEAK LIFE");
    // Never "Practice", "Practice Tip" or anything else.
    expect(Object.values(CARRY_LABELS)).not.toContain("PRACTICE");
    // Not in the code — the only mention left is the note recording the
    // rename in a comment.
    expect(code("constants/identityContent.ts")).not.toMatch(/practice/i);
    expect(code("constants/carryContent.ts")).not.toMatch(/kind: "practice"/);
  });

  it("curates only passages that speak to the identity", () => {
    // A hand-picked pool skips the matcher, so nothing else checks that the
    // passage is actually about the word. Every id must share at least one
    // theme with its identity — otherwise CARRY draws its truth from the
    // passage's subject rather than from the one the user chose.
    for (const [word, entry] of Object.entries(IDENTITY_CONTENT) as [string, IdentityContent][]) {
      const themes: string[] = (IDENTITY_THEMES as never as Record<string, string[]>)[word] ?? [];
      for (const id of entry.foundationScriptures) {
        const passage = anyScriptureById(id)!;
        expect({ word, id, shares: passage.themes.some(t => themes.includes(t)) })
          .toEqual({ word, id, shares: true });
      }
    }
  });

  it("never puts the same verse in one pool twice", () => {
    // Two ids can be the SAME passage: constants/proverbs and the verse.ts
    // fallback pool have shared 16 references since long before the identity
    // library, so p019 and ver_28 are both Proverbs 22:1. A curated pool that
    // picks up both shows the user the same verse on two different days and
    // looks like a rotation bug rather than a content one. This has already
    // been caught twice by hand; it is a test now.
    for (const [word, entry] of Object.entries(IDENTITY_CONTENT) as [string, IdentityContent][]) {
      const refs = entry.foundationScriptures.map(id => anyScriptureById(id)!.reference);
      const dupes = [...new Set(refs.filter((r, i) => refs.indexOf(r) !== i))];
      expect({ word, dupes }).toEqual({ word, dupes: [] });
    }
  });

  it("references Scripture by id, and writes no verse", () => {
    // The app has one proofread copy of every verse; this file is not a second.
    // A citation may sit in the comment beside an id — that is what makes the
    // list readable. What must never appear is a citation in the CONTENT.
    const src = read("constants/identityContent.ts")
      .split("\n").map(l => l.split("//")[0]).join("\n");
    expect(src).not.toMatch(/\b(Proverbs|Psalms?|James|Philippians|Matthew|Romans)\s+\d+:\d+/);
    for (const entry of Object.values(IDENTITY_CONTENT)) {
      for (const id of (entry as IdentityContent).foundationScriptures) {
        expect({ id, resolves: !!anyScriptureById(id) }).toEqual({ id, resolves: true });
      }
    }
  });
});

// ── 2. THE RULE: Scripture never reaches the scroll ─────────────────────────
describe("Foundation Scripture is separated from the feed", () => {
  it("is absent from the type a feed builder receives", () => {
    const content = feedContentFor("Patient")!;
    expect(Object.keys(content).sort()).toEqual(["affirmations", "quotes", "tips"]);
    expect(content).not.toHaveProperty("foundationScriptures");
  });

  it("is not in scope in the module that builds the feed", () => {
    // An import boundary, not a convention: lib/carryFeed cannot name it.
    const src = read("lib/carryFeed.ts");
    expect(src).not.toContain("foundationScriptures");
    expect(src).not.toContain("IDENTITY_CONTENT");
    // And carryContent reaches it only through the feed-only accessor.
    const carry = code("constants/carryContent.ts");
    expect(carry).toContain("feedContentFor");
    expect(carry).not.toContain("foundationScripturesFor");
  });

  it("puts no Scripture in any card, for any identity", () => {
    for (const word of IDENTITY_WORDS) {
      for (const card of carryFeedFor({ identity: word, dateKey: DAY })) {
        expect({ word, label: card.label }).not.toEqual({ word, label: "SCRIPTURE" });
        // No citation smuggled into the words either.
        expect({ word, cited: /\w+ \d+:\d+/.test(card.text) })
          .toEqual({ word, cited: false });
      }
    }
  });

  it("is read by the Foundation's selector, and by nothing else", () => {
    expect(foundationScripturesFor("Patient").length).toBeGreaterThan(0);
    // An identity not written yet has none, and selects by theme as always.
    expect(foundationScripturesFor("Loving")).toEqual([]);
    // Exactly one consumer: the Scripture selector. Not the feed, not a screen.
    expect(read("lib/identityScripture.ts")).toContain("foundationScripturesFor");
    for (const rel of ["lib/carryFeed.ts", "app/(tabs)/index.tsx", "app/today.tsx"]) {
      expect({ rel, uses: read(rel).includes("foundationScripturesFor") })
        .toEqual({ rel, uses: false });
    }
  });
});

// ── 3. One identity at a time ───────────────────────────────────────────────
describe("the migration can proceed one identity at a time", () => {
  it("has moved every category — the library is fully migrated", () => {
    // Patient + 6 Faith + 12 Character + 13 Relationships + 11 Work & Purpose
    // + the 5 survivors of the uncategorised-identity cleanup (Present, Calm,
    // Confident, Helpful, Compassionate) + Respectful and Slow to Anger, the
    // last two that were still legacy. Every selectable identity is migrated.
    // Character is 12, not 13: `Forgiving` was retired into `More Forgiving`
    // during the Relationships cleanup, its curated pools merged across.
    // Work & Purpose is 11, not 12: `Hardworking` and `Diligent` were the same
    // word in two registers, so Diligent was renamed rather than duplicated.
    expect(Object.keys(IDENTITY_CONTENT)).toHaveLength(53);
    for (const word of [
      "Patient", "Prayerful", "Kind", "Self-Controlled", "Joyful",
      "Better Husband", "Better Mother", "Better Listener", "More Forgiving",
      "Hardworking", "Good Steward", "Servant Leader", "Purposeful", "Teachable",
      "Resilient", "Self-Aware", "Adaptable", "Confident", "Calm", "Self-Controlled",
    ]) {
      expect({ word, migrated: hasIdentityContent(word) }).toEqual({ word, migrated: true });
    }
    // The FOUR surviving original relationship words are traits rather than
    // roles and cover concepts no role identity does. They stay on the legacy
    // table and still produce a full feed from there.
    // EVERY selectable identity is migrated now. What must still be absent is
    // a word that was retired — a saved day naming one falls back to themes.
    for (const word of ["Loving", "Encouraging", "Attentive", "Steady"]) {
      expect({ word, migrated: hasIdentityContent(word) }).toEqual({ word, migrated: false });
    }
  });

  it("holds every identity in exactly one table", () => {
    const migrated = Object.keys(IDENTITY_CONTENT);
    const legacy   = Object.keys(IDENTITY_CARRY);
    for (const word of IDENTITY_WORDS) {
      const inNew = migrated.includes(word), inOld = legacy.includes(word);
      expect({ word, exactlyOne: inNew !== inOld }).toEqual({ word, exactlyOne: true });
    }
  });

  it("keeps each identity's content wholly its own", () => {
    // The Faith identities are related, and relatedness is exactly how content
    // becomes interchangeable. Nothing one of them says may be a restatement of
    // anything another says.
    const entries = Object.entries(IDENTITY_CONTENT) as [string, IdentityContent][];
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const [wa, a] = entries[i], [wb, b] = entries[j];
        const A = FEED_GROUPS.flatMap(g => [...a[g]]);
        const B = FEED_GROUPS.flatMap(g => [...b[g]]);
        const clashes: string[][] = [];
        for (const x of A) for (const y of B) {
          if (x === y || carrySimilarity(x, y) >= CONTENT_STANDARD.maxSimilarity) {
            clashes.push([x, y]);
          }
        }
        expect({ pair: `${wa}/${wb}`, clashes }).toEqual({ pair: `${wa}/${wb}`, clashes: [] });
      }
    }
  });

  it("resolves an identity from whichever table holds it", () => {
    // Migrated: read from the new library, flattened in group order.
    const patient = identityPiecesFor("Patient");
    const own = IDENTITY_CONTENT.Patient!;
    expect(patient.filter(p => p.kind === "thought")).toHaveLength(own.quotes.length);
    expect(patient.filter(p => p.kind === "tip")).toHaveLength(own.tips.length);
    expect(patient.filter(p => p.kind === "speak_life")).toHaveLength(own.affirmations.length);
    // Flattened in group order: every quote, then every tip, then every
    // affirmation.
    expect(patient[0].kind).toBe("thought");
    expect(patient.at(-1)!.kind).toBe("speak_life");
    // The legacy table is EMPTY now: Respectful and Slow to Anger were the last
    // two identities reading from it, and migrating them finished the job the
    // Partial type was written for. The resolver still consults it, so a table
    // entry would still win if one were ever added back — what changed is that
    // no identity needs one.
    expect(Object.keys(IDENTITY_CARRY)).toEqual([]);
    // Unknown: nothing here, and the feed falls back to the THEME pools.
    expect(identityPiecesFor("qwertyuiop")).toEqual([]);
    // Retired in the Relationships cleanup — gone from BOTH tables, so a saved
    // day that still names one falls back to themes rather than half-resolving.
    for (const gone of [
      "Loving", "Understanding", "Encouraging",
      // Renamed in the WORK & PURPOSE pass — Diligent -> Hardworking,
      // Dependable -> Reliable, Intentional -> Purposeful.
      "Diligent", "Dependable", "Intentional",
      // Merged in the uncategorised-identity cleanup.
      "Attentive", "Steady", "Bold", "Supportive", "Empathetic",
      "Thoughtful", "Consistent", "Selfless", "Graceful",
    ]) {
      expect({ gone, pieces: identityPiecesFor(gone) }).toEqual({ gone, pieces: [] });
    }
  });

  it("draws Patient's day from Patient's own groups", () => {
    const cards = carryFeedFor({ identity: "Patient", dateKey: DAY });
    expect(cards.map(c => c.label)).toEqual([
      "THOUGHT", "TIP", "SPEAK LIFE",
      "THOUGHT", "TIP", "SPEAK LIFE",
      "THOUGHT", "TIP", "SPEAK LIFE",
    ]);
    // Every card is written for Patient — none fell through to a theme pool.
    const own = IDENTITY_CONTENT.Patient!;
    const mine = new Set([...own.quotes, ...own.tips, ...own.affirmations]);
    for (const card of cards) {
      expect({ text: card.text, mine: mine.has(card.text) })
        .toEqual({ text: card.text, mine: true });
    }
  });

  it("rotates through what was written, rather than showing the first few", () => {
    // Eight of each group only matters if a different day reaches different
    // ones — the flat list used to rotate as a whole, which left the thought
    // queue on the first three quotes forever.
    const days = ["2026-08-15", "2026-08-16", "2026-08-17", "2026-08-18"];
    const feeds = days.map(d =>
      carryFeedFor({ identity: "Patient", dateKey: d }).map(c => c.text).join("|"));
    expect(new Set(feeds).size).toBe(days.length);
    const thoughts = new Set(days.flatMap(d =>
      carryFeedFor({ identity: "Patient", dateKey: d })
        .filter(c => c.kind === "thought").map(c => c.text)));
    expect(thoughts.size).toBeGreaterThan(3);
  });

  it("still gives every identity a full feed, migrated or not", () => {
    for (const word of IDENTITY_WORDS) {
      expect({ word, n: carryFeedFor({ identity: word, dateKey: DAY }).length })
        .toEqual({ word, n: 9 });
    }
  });

  it("takes one entry to add the next identity", () => {
    // The whole point of the structure: no code changes, just content.
    const src = read("constants/identityContent.ts");
    expect(src).toContain("Partial<Record<IdentityWord, IdentityContent>>");
    expect(src).toContain("Adding an identity");
  });
});


// ── 4. The curated pool reaches Today's Foundation ──────────────────────────
describe("Today's Foundation prefers the curated pool", () => {
  it("gives Patient a verse from its own list", () => {
    const curated = foundationScripturesFor("Patient");
    for (const dateKey of ["2026-08-15", "2026-08-16", "2026-08-17", "2026-09-02"]) {
      const chosen = scriptureForIdentity({ dateKey, identity: "Patient" });
      expect({ dateKey, source: chosen.source }).toEqual({ dateKey, source: "curated" });
      expect({ dateKey, fromPool: curated.includes(chosen.passage!.id) })
        .toEqual({ dateKey, fromPool: true });
    }
  });

  it("holds still for a day, and moves on the next", () => {
    const a = scriptureForIdentity({ dateKey: "2026-08-15", identity: "Patient" });
    expect(scriptureForIdentity({ dateKey: "2026-08-15", identity: "Patient" }).passage!.id)
      .toBe(a.passage!.id);
    const week = ["2026-08-15", "2026-08-16", "2026-08-17", "2026-08-18", "2026-08-19"]
      .map(d => scriptureForIdentity({ dateKey: d, identity: "Patient" }).passage!.id);
    expect(new Set(week).size).toBeGreaterThan(1);
  });

  it("skips what was received recently", () => {
    const first = scriptureForIdentity({ dateKey: "2026-08-15", identity: "Patient" }).passage!.id;
    const next = scriptureForIdentity({
      dateKey: "2026-08-15", identity: "Patient", recentIds: [first],
    }).passage!.id;
    expect(next).not.toBe(first);
    expect(foundationScripturesFor("Patient")).toContain(next);
  });

  it("leaves every other identity's selection exactly as it was", () => {
    // The fallback order is untouched for an identity with no curated pool.
    // Words with no curated pool: the two selectable legacy identities, plus
    // retired ones a saved day might still name.
    for (const word of ["Loving", "Encouraging", "Understanding", "Attentive"]) {
      const chosen = scriptureForIdentity({ dateKey: "2026-08-15", identity: word });
      expect({ word, source: chosen.source }).not.toEqual({ word, source: "curated" });
      expect({ word, has: !!chosen.passage }).toEqual({ word, has: true });
    }
    // Including a typed one, and one we recognise nothing in.
    expect(scriptureForIdentity({ dateKey: "2026-08-15", identity: "more patient with my kids" }).passage)
      .not.toBeNull();
    expect(scriptureForIdentity({ dateKey: "2026-08-15", identity: "qwertyuiop" }).source).toBe("none");
  });

  it("writes no second Bible", () => {
    // Curated entries are IDS into the libraries the app already ships, and
    // every one resolves.
    for (const id of foundationScripturesFor("Patient")) {
      const passage = anyScriptureById(id);
      expect({ id, resolves: !!passage }).toEqual({ id, resolves: true });
      expect({ id, hasText: Object.keys(passage!.text).length > 0 })
        .toEqual({ id, hasText: true });
    }
  });

  it("uses the committed identity unless one is explicitly previewed", () => {
    // The Foundation reads today's record by default. The Foundation feed can
    // pass an identity the user is only LOOKING at, so the header can re-answer
    // the day before anything is committed — an explicit, optional parameter,
    // not a second copy of the selection logic.
    const foundation = code("lib/foundationScripture.ts");
    expect(foundation).toMatch(/identityOverride\?: string/);
    // Defaulted, so every existing caller still resolves the committed word.
    expect(foundation).toMatch(/identityOverride\?\.trim\(\) \|\| today\?\.identity/);
    // A verse saved for the committed word must not be reused under a preview.
    expect(foundation).toContain("previewing");
    // Carry's local browsing still never reaches this file.
    expect(foundation).not.toContain("browsing");
    // Committed Patient + browsing Respectful still selects Patient's verse.
    const committed = scriptureForIdentity({ dateKey: "2026-08-15", identity: "Patient" });
    const browsed   = scriptureForIdentity({ dateKey: "2026-08-15", identity: "Respectful" });
    expect(committed.source).toBe("curated");
    expect(browsed.passage!.id).not.toBe(committed.passage!.id);
  });

  it("keeps the curated pool out of the scrolling feed", () => {
    const curated = new Set(foundationScripturesFor("Patient"));
    for (const card of carryFeedFor({ identity: "Patient", dateKey: DAY })) {
      expect(curated.has(card.id)).toBe(false);
      expect(card.label).not.toBe("SCRIPTURE");
    }
  });
});


// ── 5. The template every identity must meet ────────────────────────────────
//
// Patient is the reference implementation. These run over EVERY entry in
// IDENTITY_CONTENT, so identity twenty-eight is held to the bar identity one
// set — the audit becomes a standard rather than a memory.
// ─────────────────────────────────────────────────────────────────────────────

const ENTRIES = Object.entries(IDENTITY_CONTENT) as [string, IdentityContent][];

describe("the identity content standard", () => {
  it("fills all four pools to at least the minimum", () => {
    for (const [word, c] of ENTRIES) {
      expect({ word, scripture: c.foundationScriptures.length >= CONTENT_STANDARD.min })
        .toEqual({ word, scripture: true });
      for (const group of FEED_GROUPS) {
        expect({ word, group, enough: c[group].length >= CONTENT_STANDARD.min })
          .toEqual({ word, group, enough: true });
      }
    }
  });

  it("gives every identity a full THOUGHT pool", () => {
    // The higher floor for THOUGHT specifically — see CONTENT_STANDARD.
    for (const [word, c] of ENTRIES) {
      expect({ word, thoughts: c.quotes.length >= CONTENT_STANDARD.minThoughts })
        .toEqual({ word, thoughts: true });
    }
  });

  it("gives every identity a full TIP pool", () => {
    for (const [word, c] of ENTRIES) {
      expect({ word, tips: c.tips.length >= CONTENT_STANDARD.minTips })
        .toEqual({ word, tips: true });
    }
  });

  it("gives every identity a full SPEAK LIFE pool", () => {
    for (const [word, c] of ENTRIES) {
      expect({ word, affirmations: c.affirmations.length >= CONTENT_STANDARD.minAffirmations })
        .toEqual({ word, affirmations: true });
    }
  });

  it("declares direction rather than claiming perfection", () => {
    // Becoming+ affirmations say who the user is becoming, never that they
    // have arrived. "I never lose my temper" is the failure mode.
    const PERFECT = /\bI (always|never)\b|\b(completely|perfectly|flawless|fearless)\b/i;
    for (const [word, c] of ENTRIES) {
      const overclaimed = c.affirmations.filter(a => PERFECT.test(a));
      expect({ word, overclaimed }).toEqual({ word, overclaimed: [] });
    }
  });

  it("keeps every card short enough to read at a glance", () => {
    for (const [word, c] of ENTRIES) {
      for (const group of FEED_GROUPS) {
        const long = c[group].filter(t => t.length > CONTENT_STANDARD.maxLength);
        expect({ word, group, long }).toEqual({ word, group, long: [] });
      }
    }
  });

  it("says nothing twice, within a pool or across them", () => {
    for (const [word, c] of ENTRIES) {
      const all = FEED_GROUPS.flatMap(g => [...c[g]]);
      const clashes: string[][] = [];
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          if (carrySimilarity(all[i], all[j]) >= CONTENT_STANDARD.maxSimilarity) {
            clashes.push([all[i], all[j]]);
          }
        }
      }
      expect({ word, clashes }).toEqual({ word, clashes: [] });
    }
  });

  it("asks nothing — a card is never a question", () => {
    for (const [word, c] of ENTRIES) {
      const asked = FEED_GROUPS.flatMap(g => c[g].filter(t => t.includes("?")));
      expect({ word, asked }).toEqual({ word, asked: [] });
    }
  });

  it("keeps Speak Life first person and speakable", () => {
    for (const [word, c] of ENTRIES) {
      const notMine = c.affirmations.filter(a => !/^I\b/.test(a));
      expect({ word, notMine }).toEqual({ word, notMine: [] });
      // Short enough to say in one breath.
      const unwieldy = c.affirmations.filter(a => a.split(/\s+/).length > 14);
      expect({ word, unwieldy }).toEqual({ word, unwieldy: [] });
    }
  });

  it("keeps Tips concrete — something to do, not advice", () => {
    for (const [word, c] of ENTRIES) {
      for (const tip of c.tips) {
        // A moment or an instruction, never an abstraction. Every tip either
        // says WHEN, or opens with the thing to do.
        const actionable = /\b(today|when|before|after|next time|instead|first|once)\b/i.test(tip)
          || /^[A-Z][a-z]+(e|t|d|k|p|y|w|r|l|n)?\b/.test(tip);
        expect({ word, tip, actionable }).toEqual({ word, tip, actionable: true });
      }
    }
  });

  it("attributes nothing it cannot stand behind", () => {
    // Thoughts are original and unattributed. An invented attribution is worse
    // than none, so the structure has no attribution field to misuse.
    for (const [word, c] of ENTRIES) {
      const quoted = c.quotes.filter(q => /—|--|\u2014\s*[A-Z]/.test(q));
      expect({ word, quoted }).toEqual({ word, quoted: [] });
    }
    expect(read("constants/identityContent.ts")).not.toContain("author");
  });

  it("borrows nothing from another identity", () => {
    for (const [word, c] of ENTRIES) {
      const mine = new Set(FEED_GROUPS.flatMap(g => [...c[g]]));
      // Not one line of it appears in the legacy table, under any other word.
      for (const [other, pieces] of Object.entries(IDENTITY_CARRY)) {
        for (const piece of pieces ?? []) {
          expect({ word, other, shared: mine.has(piece.text) })
            .toEqual({ word, other, shared: false });
        }
      }
      // And every card the feed hands out for it is its own.
      for (const card of carryFeedFor({ identity: word, dateKey: DAY })) {
        expect({ word, text: card.text, mine: mine.has(card.text) })
          .toEqual({ word, text: card.text, mine: true });
      }
    }
  });

  it("writes the standard down where the next identity will read it", () => {
    const src = read("constants/identityContent.ts");
    expect(src).toContain("The official Becoming+ identity-content model");
    expect(src).toContain("An identity is not selectable until its pools are full");
    expect(CONTENT_STANDARD.min).toBe(8);
  });
});

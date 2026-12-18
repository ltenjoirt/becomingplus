/**
 * The Foundation's six steps, audited across every identity and every verse.
 *
 * Each step has one job, and the failure this file exists to prevent is a step
 * doing the job of the one before it:
 *
 *   SCRIPTURE   God's word          — the only place the whole verse appears
 *   DEVOTIONAL  what it means       — never the verse again
 *   SPEAK LIFE  what they declare   — first person, short, theirs to say
 *   CARRY       what they remember  — never the devotional again
 *   LIVE        what they do        — a specific act, not a restated truth
 *   REFLECT     what they consider  — a question, and only a question
 *
 * This runs over all 424 (identity, verse) bundles rather than a sample. The
 * repetition it catches was invisible one screen at a time and obvious the
 * moment somebody swiped through a whole Foundation.
 */
import { CONTENT_BUNDLES } from "../constants/identityBundles";
import { IDENTITY_DEVOTIONALS, DEVOTIONAL_PAIRS } from "../constants/identityDevotionals";
import { anyScriptureById } from "../lib/identityScripture";
import { scriptureForDisplay } from "../lib/proverbOfTheDay";
import { identityPiecesFor } from "../constants/carryContent";
import { builtInIdentityWord } from "../lib/identityScripture";
import { reflectQuestionFor, IDENTITY_REFLECTIONS } from "../constants/identityReflections";
import { sentenceCount } from "../lib/contentQuality";

// ── Measures ────────────────────────────────────────────────────────────────
//
// Two, deliberately. A shared RUN of words catches copying and light rewording;
// a shared VOCABULARY catches a paraphrase that reuses no phrase. Neither alone
// is enough: the first misses "said differently", the second fires on any two
// passages about the same subject.

const words = (s: string) => (s.toLowerCase().match(/[a-z']+/g) ?? []);

/** Longest run of consecutive words `a` and `b` share. */
function longestRun(a: string, b: string, cap = 24): number {
  const A = words(a), B = words(b);
  let best = 0;
  for (let n = 3; n <= cap; n++) {
    const grams = new Set<string>();
    for (let i = 0; i + n <= B.length; i++) grams.add(B.slice(i, i + n).join(" "));
    let hit = false;
    for (let i = 0; i + n <= A.length; i++) {
      if (grams.has(A.slice(i, i + n).join(" "))) { hit = true; break; }
    }
    if (!hit) break;
    best = n;
  }
  return best;
}

const STOP = new Set(("a an the to of and or is are was were be been being in on at for with that "
  + "this it its as by from not no do does did can could will would have has had if when what so "
  + "but you your yours i me my we our they them he she his her him then than there here into out "
  + "up down over under about because who whom which while more most very just also all any one two").split(" "));

/** How much two passages draw on the same vocabulary, 0 to 1. */
function overlap(a: string, b: string): number {
  const A = new Set(words(a).filter(w => !STOP.has(w) && w.length > 2));
  const B = new Set(words(b).filter(w => !STOP.has(w) && w.length > 2));
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared++;
  return shared / (A.size + B.size - shared);
}

/** A run this long is a quotation or a light rewrite, not a shared phrase. */
const COPIED_RUN = 8;
/** A whole-verse reproduction inside a devotional. */
const VERSE_RUN = 8;

type Row = {
  key: string; identity: string; verse: string; verseText: string;
  devotional: string; carry: string; live: string; speakLife: string; reflect: string;
};

const ROWS: Row[] = [];
for (const [identity, byVerse] of Object.entries(CONTENT_BUNDLES)) {
  for (const [sid, b] of Object.entries(byVerse as Record<string, any>)) {
    const passage = anyScriptureById(sid);
    ROWS.push({
      key: `${identity}/${sid}`, identity, verse: sid,
      verseText: passage ? scriptureForDisplay(passage).text ?? "" : "",
      devotional: b.devotional, carry: b.tip, live: b.action,
      speakLife: identityPiecesFor(builtInIdentityWord(identity))
        .find(p => p.kind === "speak_life")?.text ?? "",
      reflect: reflectQuestionFor(identity),
    });
  }
}

const IDENTITIES = Array.from(new Set([
  ...Object.keys(CONTENT_BUNDLES), ...Object.keys(IDENTITY_DEVOTIONALS),
])).sort();

describe("every identity has every step", () => {
  it("covers all 424 pairings", () => {
    expect(ROWS).toHaveLength(424);
  });

  it.each(IDENTITIES)("%s has all six", (identity) => {
    const rows = ROWS.filter(r => r.identity === identity);
    const has = rows.length > 0;
    // Identities without their own bundles still resolve through the
    // identity-level devotional; those are covered by identityCoverage.
    if (!has) {
      expect(IDENTITY_DEVOTIONALS[identity as never]).toBeTruthy();
      expect(reflectQuestionFor(identity)).toMatch(/\?$/);
      return;
    }
    for (const r of rows) {
      for (const part of ["devotional", "carry", "live", "speakLife", "reflect"] as const) {
        expect({ key: r.key, part, present: r[part].trim().length > 0 })
          .toEqual({ key: r.key, part, present: true });
      }
    }
  });

  it("gives every identity its own reflection question", () => {
    for (const id of IDENTITIES) {
      expect({ id, has: !!IDENTITY_REFLECTIONS[id] }).toEqual({ id, has: true });
    }
    // And no two identities are asked the same thing.
    const qs = Object.values(IDENTITY_REFLECTIONS);
    expect(new Set(qs).size).toBe(qs.length);
  });
});

describe("SCRIPTURE is the only step that shows the verse", () => {
  it.each(ROWS.map(r => [r.key, r]))("%s keeps the verse out of the devotional", (_k, row) => {
    const r = row as Row;
    if (!r.verseText) return;
    expect({ key: r.key, run: longestRun(r.devotional, r.verseText) < VERSE_RUN })
      .toEqual({ key: r.key, run: true });
  });

  it.each(ROWS.map(r => [r.key, r]))("%s keeps the verse out of CARRY and LIVE", (_k, row) => {
    const r = row as Row;
    if (!r.verseText) return;
    for (const part of ["carry", "live"] as const) {
      expect({ key: r.key, part, run: longestRun(r[part], r.verseText) < 6 })
        .toEqual({ key: r.key, part, run: true });
    }
  });

  it("does not open the devotional by rewording the verse", () => {
    // A first sentence made almost entirely of the verse's own vocabulary is a
    // restatement however it is phrased — the reader has just read it.
    const offenders = ROWS.filter(r => {
      if (!r.verseText) return false;
      const first = r.devotional.split(/(?<=[.!?])\s+/)[0] ?? "";
      const A = new Set(words(first).filter(w => !STOP.has(w) && w.length > 2));
      const B = new Set(words(r.verseText).filter(w => !STOP.has(w) && w.length > 2));
      if (A.size < 4) return false;
      let shared = 0;
      for (const w of A) if (B.has(w)) shared++;
      return shared / A.size >= 0.55;
    });
    expect(offenders.map(r => r.key)).toEqual([]);
  });

  it("has no devotional opening with a lead-in to the verse", () => {
    const LEAD_IN = /^(Proverbs says|This verse says|Scripture tells us|The verse says|The passage says)\b/i;
    expect(ROWS.filter(r => LEAD_IN.test(r.devotional)).map(r => r.key)).toEqual([]);
    expect(Object.entries(DEVOTIONAL_PAIRS as Record<string, Record<string, string>>)
      .flatMap(([id, bv]) => Object.entries(bv).filter(([, t]) => LEAD_IN.test(t)).map(([v]) => `${id}/${v}`)))
      .toEqual([]);
  });
});

describe("no step repeats the one before it", () => {
  it.each(ROWS.map(r => [r.key, r]))("%s: DEVOTIONAL and CARRY are different work", (_k, row) => {
    const r = row as Row;
    expect({ key: r.key, copied: longestRun(r.carry, r.devotional) >= COPIED_RUN })
      .toEqual({ key: r.key, copied: false });
    expect({ key: r.key, paraphrased: overlap(r.carry, r.devotional) >= 0.45 })
      .toEqual({ key: r.key, paraphrased: false });
  });

  it.each(ROWS.map(r => [r.key, r]))("%s: LIVE is not CARRY restated", (_k, row) => {
    const r = row as Row;
    expect({ key: r.key, copied: longestRun(r.live, r.carry) >= 7 })
      .toEqual({ key: r.key, copied: false });
  });

  it.each(ROWS.map(r => [r.key, r]))("%s: SPEAK LIFE is not the devotional", (_k, row) => {
    const r = row as Row;
    if (!r.speakLife) return;
    expect({ key: r.key, copied: longestRun(r.speakLife, r.devotional) >= 7 })
      .toEqual({ key: r.key, copied: false });
    expect({ key: r.key, copied: longestRun(r.speakLife, r.carry) >= 7 })
      .toEqual({ key: r.key, copied: false });
  });

  it("no two identities are given the same devotional, carry or action", () => {
    for (const part of ["devotional", "carry", "live"] as const) {
      const seen = new Map<string, string>();
      for (const r of ROWS) {
        const prior = seen.get(r[part]);
        expect({ part, key: r.key, duplicateOf: prior ?? null })
          .toEqual({ part, key: r.key, duplicateOf: null });
        seen.set(r[part], r.key);
      }
    }
  });
});

describe("SPEAK LIFE is a declaration", () => {
  const affirmations = Array.from(new Set(ROWS.map(r => r.speakLife).filter(Boolean)));

  it("is written in the first person", () => {
    for (const text of affirmations) {
      expect({ text, firstPerson: /\b(I|I'm|I am|my|me)\b/.test(text) })
        .toEqual({ text, firstPerson: true });
    }
  });

  it("stays short enough to say out loud", () => {
    for (const text of affirmations) {
      expect({ text, sentences: sentenceCount(text) <= 2 })
        .toEqual({ text, sentences: true });
      expect({ text, words: text.split(/\s+/).length <= 30 })
        .toEqual({ text, words: true });
    }
  });

  it("belongs to the identity it is shown for", () => {
    // Drawn from the identity's own pieces, so two identities cannot be handed
    // the same affirmation.
    const byIdentity = new Map<string, string>();
    for (const r of ROWS) if (r.speakLife) byIdentity.set(r.identity, r.speakLife);
    expect(new Set(byIdentity.values()).size).toBe(byIdentity.size);
  });
});

describe("LIVE is something to do", () => {
  it.each(ROWS.map(r => [r.key, r]))("%s names a specific act", (_k, row) => {
    const r = row as Row;
    // An instruction, not a truth: it starts with a verb and it is concrete
    // enough to know when it is done.
    expect({ key: r.key, long: r.live.split(/\s+/).length >= 8 })
      .toEqual({ key: r.key, long: true });
    expect({ key: r.key, question: r.live.includes("?") })
      .toEqual({ key: r.key, question: false });
  });

  it("never settles for a vague direction", () => {
    const VAGUE = [
      /^be (courageous|patient|kind|generous|honest|humble|present|grateful)\b/i,
      /^be more\b/i, /^try to be\b/i, /^remember that\b/i, /^focus on being\b/i,
      /^just be\b/i, /^stay \w+ today\.?$/i,
    ];
    const offenders = ROWS.filter(r => VAGUE.some(re => re.test(r.live.trim())));
    expect(offenders.map(r => `${r.key}: ${r.live}`)).toEqual([]);
  });
});

describe("REFLECT asks something", () => {
  it("is a question, every time", () => {
    for (const id of IDENTITIES) {
      const q = reflectQuestionFor(id);
      expect({ id, question: q.trim().endsWith("?") }).toEqual({ id, question: true });
      expect({ id, length: q.split(/\s+/).length >= 6 }).toEqual({ id, length: true });
    }
  });

  it("does not restate any earlier step", () => {
    for (const r of ROWS) {
      for (const part of ["devotional", "carry", "live", "speakLife"] as const) {
        if (!r[part]) continue;
        expect({ key: r.key, part, copied: longestRun(r.reflect, r[part]) >= 6 })
          .toEqual({ key: r.key, part, copied: false });
      }
    }
  });

  it("asks about today rather than about the passage", () => {
    // The question is for the person's own day; a question about the verse
    // would be a sixth panel of content rather than a reflection.
    for (const id of IDENTITIES) {
      const q = reflectQuestionFor(id).toLowerCase();
      expect({ id, aboutToday: /today|tonight|you\b|your\b/.test(q) })
        .toEqual({ id, aboutToday: true });
    }
  });
});

describe("the language is plain", () => {
  const ACADEMIC = [
    "retrospective", "ontolog", "epistem", "heuristic", "normative", "teleolog",
    "hermeneut", "phenomenolog", "dialectic", "reify", "interlocutor", "qua ",
    "instantiat", "salience", "valorise", "problematis",
  ];
  it("uses no academic register anywhere in the Foundation", () => {
    const found: string[] = [];
    for (const r of ROWS) {
      for (const part of ["devotional", "carry", "live"] as const) {
        for (const w of ACADEMIC) {
          if (r[part].toLowerCase().includes(w)) found.push(`${r.key}.${part}: ${w}`);
        }
      }
    }
    expect(found).toEqual([]);
  });
});

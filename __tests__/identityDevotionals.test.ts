import fs from "fs";
import path from "path";
import { IDENTITY_DEVOTIONALS, devotionalFor } from "../constants/identityDevotionals";
import { IDENTITY_OPTIONS } from "../constants/todayContent";
import { foundationSlides } from "../components/FoundationFeed";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "")
     .split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

const WORDS = IDENTITY_OPTIONS.map((o) => o.word);
const entries = Object.entries(IDENTITY_DEVOTIONALS);

describe("every identity has its own devotional", () => {
  it("covers all of them, with none left over", () => {
    expect(Object.keys(IDENTITY_DEVOTIONALS).sort()).toEqual([...WORDS].sort());
  });

  it.each(WORDS)("%s has one", (word) => {
    expect(devotionalFor(word)?.trim().length ?? 0).toBeGreaterThan(0);
  });

  it("no two identities share text", () => {
    const seen = new Map<string, string>();
    for (const [word, text] of entries) {
      const prior = seen.get(text);
      expect({ word, duplicateOf: prior ?? null }).toEqual({ word, duplicateOf: null });
      seen.set(text, word);
    }
  });

  it("no two share even an opening sentence", () => {
    // Catches the failure mode where a paragraph was copied and the tail edited.
    const opens = entries.map(([w, t]) => [w, t.split(/(?<=\.)\s/)[0]] as const);
    const seen = new Map<string, string>();
    for (const [word, open] of opens) {
      expect({ word, duplicateOpening: seen.get(open) ?? null })
        .toEqual({ word, duplicateOpening: null });
      seen.set(open, word);
    }
  });
});

// ── Every identity devotional is story-led ─────────────────────────────────
//
// All 53 were rewritten from ~70-word explanations into 180–250 word readings
// that open on a scene, carry it through, turn into Scripture, and close on a
// takeaway for today. REWRITTEN is kept — rather than just checking `entries` —
// because it is what makes "did this actually cover everything?" a test rather
// than an assumption. The set must equal the full list, and pending must be
// empty; adding a 54th identity without writing its devotional fails here.
const REWRITTEN = new Set<string>([
  // Batch 1
  "Patient", "Faithful", "Trusting", "Obedient", "Prayerful",
  "Courageous", "Hopeful", "Kind", "Humble", "Honest",
  // Batch 2
  "Disciplined", "Self-Controlled", "Gentle", "Grateful", "Content",
  "Generous", "Wise", "Peaceful", "Joyful", "Present",
  // Batch 3
  "Compassionate", "Respectful", "Responsible", "Purposeful", "Reliable",
  "Confident", "Hardworking", "Teachable", "Focused", "Helpful",
  // Batch 4
  "Calm", "Resilient", "Self-Aware", "Adaptable", "Productive",
  "Prepared", "Excellent", "Good Steward", "Servant Leader", "More Forgiving",
  // Batch 5 — the relational identities, and the last of the 53
  "Better Husband", "Better Wife", "Better Father", "Better Mother",
  "Better Son", "Better Daughter", "Better Brother", "Better Sister",
  "Better Friend", "Better Listener", "Better Communicator",
  "More Encouraging", "Slow to Anger",
]);

// The identities that name a family role. A user picks these deliberately, so
// speaking to the role is right — but ONLY in these, and never with added
// assumptions about the rest of their situation.
const ROLE_IDENTITIES = new Set<string>([
  "Better Husband", "Better Wife", "Better Father", "Better Mother",
  "Better Son", "Better Daughter", "Better Brother", "Better Sister",
]);

const rewritten = entries.filter(([w]) => REWRITTEN.has(w));
const pending   = entries.filter(([w]) => !REWRITTEN.has(w));

describe("the rewrite covers what it claims to", () => {
  it("every listed name is a real identity", () => {
    for (const w of REWRITTEN) expect(entries.map(([k]) => k)).toContain(w);
  });

  it("covers every identity — the rewrite is complete", () => {
    expect(rewritten.length + pending.length).toBe(entries.length);
    expect(pending).toHaveLength(0);
    expect(rewritten.length).toBe(entries.length);
  });
});

// ── Biblical accuracy ──────────────────────────────────────────────────────
//
// A devotional may explain what Scripture says. It may not invent support for
// it. Two failure modes are easy to fall into and hard to spot once written:
//
//   1. Word-origin claims. "The word for gentleness described a trained war
//      horse" is a sermon illustration, not a definition — it reads as expert
//      and is not checkable by the reader. Gentleness can be explained from
//      the biblical context instead, which is both safer and stronger.
//   2. Popular illustrations repeated as history. The "Eye of the Needle" gate
//      in Jerusalem, the shepherd who breaks a lamb's leg, the eagle that
//      renews itself — all widely repeated, none supported.
//
// Explaining an ENGLISH translation is fine ("long-suffering", "guard"), and
// naming which book or writer says something is fine. Asserting what a Greek
// or Hebrew word originally meant is not.
describe("nothing claims more than Scripture supports", () => {
  const ORIGIN_CLAIMS = [
    /\bthe (Greek|Hebrew|Aramaic)\b/i,
    /\bin the original\b/i,
    /\bliterally means\b/i,
    /\bcomes from a word\b/i,
    /\bthe word .{0,40}\b(originally|literally) (meant|means)\b/i,
    /\b(root|etymolog)/i,
  ];
  const KNOWN_LEGENDS = [
    /eye of the needle.{0,40}gate/i,
    /breaks? (a|the) lamb'?s leg/i,
    /eagle.{0,30}(renew|pluck|beak)/i,
    /pelican.{0,30}(blood|breast)/i,
    /\btrained (war ?horse|animal)\b/i,
    /high priest.{0,40}rope.{0,40}ankle/i,
  ];

  it.each(rewritten)("%s makes no word-origin claim", (_word, text) => {
    for (const re of ORIGIN_CLAIMS) expect({ re: re.source, hit: re.test(text) })
      .toEqual({ re: re.source, hit: false });
  });

  it.each(rewritten)("%s repeats no popular legend as fact", (_word, text) => {
    for (const re of KNOWN_LEGENDS) expect({ re: re.source, hit: re.test(text) })
      .toEqual({ re: re.source, hit: false });
  });

  it("Respectful does not name the emperor Scripture leaves unnamed", () => {
    // 1 Peter 2:17 says "honour the emperor". It does not say which one.
    // Naming him is a historical conclusion, not part of the wording.
    const r = IDENTITY_DEVOTIONALS["Respectful" as never] as unknown as string;
    expect(r).not.toMatch(/\bNero\b/);
    expect(r).toContain("honour the emperor");
    expect(r).toContain("Honouring someone is not the same as approving");
  });

  it("no devotional assumes a family situation it was not told about", () => {
    // Role identities may address their role. Nothing else may hand the reader
    // a spouse, a child, or a marriage they never said they had.
    const ASSUMES = /\byour (husband|wife|spouse|marriage|children|kids|son|daughter)\b|\bas a (husband|wife|father|mother)\b/i;
    for (const [word, text] of rewritten) {
      if (ROLE_IDENTITIES.has(word)) continue;
      expect({ word, assumesFamily: ASSUMES.test(text) })
        .toEqual({ word, assumesFamily: false });
    }
  });

  it("Gentle explains itself from the biblical context, not a lexicon", () => {
    const gentle = IDENTITY_DEVOTIONALS["Gentle" as never] as unknown as string;
    expect(gentle).not.toMatch(/powerful animal/i);
    expect(gentle).toContain("gentle and lowly in heart");
    expect(gentle).toContain("all authority in heaven and on earth");
  });

  it("Courageous attributes 'let us go up at once' to Caleb, as Numbers does", () => {
    const c = IDENTITY_DEVOTIONALS["Courageous" as never] as unknown as string;
    expect(c).toMatch(/Caleb says the opposite/);
    expect(c).toMatch(/Joshua stands with him/);
  });
});

describe("each one is written for its own identity", () => {
  // These were "3–5 sentences". Devotionals are now story-driven and run
  // 180–250 words over several paragraphs, so length is checked in words and
  // shape is checked in paragraphs. The old ceiling described a different
  // format, not a standard worth keeping.
  // 180–250 is the target; 165 is the floor — see devotionalPairs.test.ts.
  // Padding to hit a number produces worse writing than a shorter finished one.
  it.each(rewritten)("%s runs 165–250 words", (_word, text) => {
    const words = text.trim().split(/\s+/).length;
    expect(words).toBeGreaterThanOrEqual(165);
    expect(words).toBeLessThanOrEqual(250);
  });

  it.each(rewritten)("%s is built in paragraphs, not one block", (_word, text) => {
    // Story, struggle, Scripture, meaning, takeaway — each needs its own beat.
    const paras = text.split(/\n\n/).filter((p) => p.trim().length > 0);
    expect(paras.length).toBeGreaterThanOrEqual(4);
  });

  it.each(rewritten)("%s closes on a takeaway for today", (_word, text) => {
    // The final PARAGRAPH carries the takeaway. It may run past the "Today,"
    // sentence into a closing line, which the old last-sentence check rejected.
    const paras = text.split(/\n\n/).filter((p) => p.trim().length > 0);
    expect((paras[paras.length - 1] ?? "").toLowerCase()).toContain("today");
  });

  it.each(rewritten)("%s carries no scripted prayer", (_word, text) => {
    // Prayer comes from the reader, not from the app: there is no written
    // prayer in a devotional and no Prayer page in the flow.
    expect(text).not.toMatch(/\bamen\b/i);
    expect(text).not.toMatch(/^\s*(Father|Lord|God),/im);
  });

  it("none is a template with the word swapped in", () => {
    // A shared skeleton would show up as many devotionals sharing long runs of
    // words. Compare every pair on their longest common phrase.
    const longestShared = (a: string, b: string): string | null => {
      const wa = a.split(/\s+/), seen = new Set<string>();
      for (let i = 0; i < wa.length - 5; i++) seen.add(wa.slice(i, i + 6).join(" "));
      const wbArr = b.split(/\s+/);
      for (let i = 0; i < wbArr.length - 5; i++) {
        const phrase = wbArr.slice(i, i + 6).join(" ");
        if (seen.has(phrase)) return phrase;
      }
      return null;
    };
    // Two phrases are SHARED ON PURPOSE and are not evidence of a template:
    //   "work heartily as for the Lord" — Hardworking and Excellent both rest on
    //     Colossians 3:23. Quoting one verse in two places is correct.
    //   "It is listed as fruit of"      — Patient and Kind are both literally in
    //     Galatians' list. Paraphrasing around that fact would be worse writing.
    const SHARED_BY_DESIGN = [
      "work heartily as for the Lord",
      "It is listed as fruit of",
    ];
    const offenders: string[] = [];
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const phrase = longestShared(entries[i][1], entries[j][1]);
        if (phrase && !SHARED_BY_DESIGN.some((allowed) => phrase.includes(allowed))) {
          offenders.push(`${entries[i][0]} ↔ ${entries[j][0]}: "${phrase}"`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("reads as devotional writing, not instructions", () => {
    for (const [word, text] of entries) {
      expect({ word, hasScripturalGrounding: /Scripture|Bible|God|Christ|Jesus|Paul|Peter|James|John|Proverbs|Psalm|Hebrews|Micah|Isaiah|Romans|Galatians|Colossians|Nehemiah|Daniel|Ruth|Barnabas|Miriam|Moses|Joseph|Cain|Jacob|Adam|Martha|Mary|Samaritan|Sabbath|Spirit/.test(text) })
        .toEqual({ word, hasScripturalGrounding: true });
    }
  });
});

describe("a missing devotional is omitted, never faked", () => {
  it("returns null for an unknown identity", () => {
    expect(devotionalFor("Nonexistent")).toBeNull();
    expect(devotionalFor("")).toBeNull();
    expect(devotionalFor(null)).toBeNull();
  });

  it("the feed simply drops the panel", () => {
    const slides = foundationSlides({
      scripture: { text: "verse", reference: "Ref 1:1", abbreviation: "X", attribution: null } as never,
      tip: "p", practice: "a",
    });
    expect(slides.map((s) => s.key)).not.toContain("devotional");
  });
});

describe("the flow is Identity \u2192 Devotional \u2192 Tip \u2192 Action", () => {
  const slides = foundationSlides({
    scripture: { text: "In your patience possess ye your souls.", reference: "Luke 21:19", abbreviation: "KJV", attribution: "Public domain" } as never,
    devotional: devotionalFor("Patient")!,
    tip: "t", practice: "a",
  });
  const keys = slides.map((s) => s.key);

  it("is exactly four panels, verse first", () => {
    expect(keys).toEqual(["scripture", "devotional", "tip", "practice"]);
  });

  it("THOUGHT is gone \u2014 the devotional does that work now", () => {
    expect(keys).not.toContain("thought");
    expect(slides.map((s) => s.label)).not.toContain("THOUGHT");
  });

  it("Scripture is its own panel again, ahead of the devotional", () => {
    // They shared a screen for a while, with the passage as supporting text
    // under the explanation — which asked the reader to take in a reading of a
    // verse they had not read yet.
    expect(keys.indexOf("scripture")).toBe(0);
    expect(keys.indexOf("scripture")).toBeLessThan(keys.indexOf("devotional"));
  });

  it("the passage comes first, with its citation and credit", () => {
    const v = slides[0];
    expect(v.label).toBe("SCRIPTURE");
    expect(v.text).toContain("patience");
    expect(v.reference).toBe("Luke 21:19 (KJV)");
    expect(v.credit).toBe("Public domain");
  });

  it("the devotional follows it, on a panel of its own", () => {
    const d = slides[1];
    expect(d.label).toBe("DEVOTIONAL");
    expect(d.text).toBe(devotionalFor("Patient"));
    // Nothing else on it — the verse had its own screen.
    expect(d.reference ?? null).toBeNull();
    expect(d.credit ?? null).toBeNull();
  });

  it("the action stays last and stays labelled ACTION", () => {
    expect(slides[slides.length - 1].label).toBe("ACTION");
  });

  it("a citation with no licensed text still carries the passage", () => {
    const s2 = foundationSlides({
      scripture: { text: "", reference: "Luke 21:19", abbreviation: "KJV", attribution: null } as never,
      devotional: "d", tip: "t", practice: "a",
    });
    expect(s2[0].label).toBe("SCRIPTURE");
    expect(s2[0].text).toContain("Luke 21:19");
    expect(s2[0].credit).toBeNull();
  });

  it("the progress indicator follows the panel count", () => {
    // The dots are rendered from slides, so three panels means three dots.
    const feed = strip(read("components/FoundationFeed.tsx"));
    expect(feed).toMatch(/slides\.map\(\(s, i\) => \(/);
  });
});

describe("the devotional screen renders label \u2192 devotional \u2192 verse \u2192 citation", () => {
  const feed = strip(read("components/FoundationFeed.tsx"));
  const page = feed.slice(feed.indexOf("S.kind, { color: colors.purple }"));
  const at = (needle: string) => page.indexOf(needle);

  it("the label comes first", () => {
    expect(at("S.kind")).toBeLessThan(at("S.prompt,"));
  });

  it("the passage is the headline, with its citation beneath", () => {
    // The verse is `prompt` now rather than supporting text: it has its own
    // screen, so nothing else is competing for the top of it.
    expect(at("S.prompt,")).toBeLessThan(at("S.verseRef"));
  });

  it("the reference comes before the translation credit", () => {
    expect(at("S.verseRef")).toBeLessThan(at("S.credit"));
  });

  it("the whole order holds in one comparison", () => {
    const order = ["S.kind", "S.prompt,", "S.verseRef", "S.credit"].map(at);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((n) => n > -1)).toBe(true);
  });

  it("the spacing between the two blocks is preserved, not doubled", () => {
    // The 26pt gap moved from under the verse to above it — it now lives on
    // `verse`, and the prompt no longer carries a top margin of its own.
    const verseStyle = feed.slice(feed.indexOf("verse: {"), feed.indexOf("verseRef: {"));
    expect(verseStyle).toMatch(/marginTop: 26/);
    const promptStyle = feed.slice(feed.indexOf("prompt: {"), feed.indexOf("promptLong:"));
    expect(promptStyle).not.toMatch(/marginTop/);
  });
});

describe("both themes are covered by the same tokens", () => {
  const feed = strip(read("components/FoundationFeed.tsx"));

  it("the verse and citation use theme tokens, never fixed colours", () => {
    const block = feed.slice(feed.indexOf("verse: {"), feed.indexOf("reference: {"));
    expect(block).toMatch(/color: c\.foreground/);
    expect(block).toMatch(/color: c\.mutedForeground/);
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it("no slide styling hard-codes a colour", () => {
    for (const key of ["prompt: {", "kind: {", "credit: {"]) {
      const i = feed.indexOf(key);
      expect(feed.slice(i, i + 220)).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    }
  });
});

describe("presentation is unchanged", () => {
  const feed = strip(read("components/FoundationFeed.tsx"));

  it("the devotional uses the same slide renderer as every other panel", () => {
    expect(feed).toMatch(/out\.push\(\{\s*key: "devotional", label: "DEVOTIONAL",/);
  });

  it("the passage reuses the existing type scale rather than a new one", () => {
    // `verse` sits in the same family as `prompt`: same colour token, same
    // alignment, one step quieter.
    expect(feed).toMatch(/verse: \{[\s\S]{0,160}color: c\.foreground/);
    expect(feed).toMatch(/textAlign: "center"/);
  });

  it("the pager, haptics and CTA are untouched", () => {
    expect(feed).toContain("pagingEnabled");
    expect(feed).toMatch(/haptic\("light"\)/);
    expect(feed).toMatch(/slide\.key === "practice" &&/);
  });

  it("today.tsx passes the devotional as data, nothing more", () => {
    const today = strip(read("app/today.tsx"));
    // Resolved bundle now — devotional, tip and action still arrive together,
    // as one object built by one call.
    expect(today).toMatch(/const feedBundle = useMemo\(\s*\(\) => resolveDailyContent\(\{/);
    expect(today).toMatch(/bundle=\{feedBundle\}/);
  });

  it("today.tsx no longer computes a thought", () => {
    expect(strip(read("app/today.tsx"))).not.toContain("feedThought");
  });
});

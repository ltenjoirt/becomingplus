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

describe("each one is written for its own identity", () => {
  it.each(entries)("%s is 3–5 sentences", (_word, text) => {
    const sentences = text.split(/(?<=\.)\s+/).filter((s) => s.trim().length > 0);
    expect(sentences.length).toBeGreaterThanOrEqual(3);
    expect(sentences.length).toBeLessThanOrEqual(5);
  });

  it.each(entries)("%s ends pointing at today", (_word, text) => {
    const last = text.split(/(?<=\.)\s+/).filter(Boolean).slice(-1)[0] ?? "";
    expect(last.toLowerCase()).toContain("today");
  });

  it.each(entries)("%s is substantial, not a line", (_word, text) => {
    expect(text.length).toBeGreaterThan(240);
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

  it("is exactly three panels, in order", () => {
    expect(keys).toEqual(["devotional", "tip", "practice"]);
  });

  it("THOUGHT is gone \u2014 the devotional does that work now", () => {
    expect(keys).not.toContain("thought");
    expect(slides.map((s) => s.label)).not.toContain("THOUGHT");
  });

  it("Scripture is no longer its own panel", () => {
    expect(keys).not.toContain("scripture");
    expect(slides.map((s) => s.label)).not.toContain("SCRIPTURE");
  });

  it("the devotional panel carries the supporting passage and its citation", () => {
    const d = slides[0];
    expect(d.label).toBe("DEVOTIONAL");
    expect(d.scriptureText).toContain("patience");
    expect(d.reference).toBe("Luke 21:19 (KJV)");
    expect(d.credit).toBe("Public domain");
  });

  it("the devotional itself is the panel's main text", () => {
    expect(slides[0].text).toBe(devotionalFor("Patient"));
  });

  it("the action stays last and stays labelled ACTION", () => {
    expect(slides[slides.length - 1].label).toBe("ACTION");
  });

  it("a citation with no licensed text still carries the passage", () => {
    const s2 = foundationSlides({
      scripture: { text: "", reference: "Luke 21:19", abbreviation: "KJV", attribution: null } as never,
      devotional: "d", tip: "t", practice: "a",
    });
    expect(s2[0].scriptureText).toContain("Luke 21:19");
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

  it("the devotional text comes before the verse", () => {
    expect(at("S.prompt,")).toBeLessThan(at("S.verse"));
  });

  it("the verse comes before its reference", () => {
    expect(at("S.verse")).toBeLessThan(at("S.verseRef"));
  });

  it("the reference comes before the translation credit", () => {
    expect(at("S.verseRef")).toBeLessThan(at("S.credit"));
  });

  it("the whole order holds in one comparison", () => {
    const order = ["S.kind", "S.prompt,", "S.verse", "S.verseRef", "S.credit"].map(at);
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
    expect(strip(read("app/today.tsx")))
      // Resolved bundle now — devotional, tip and action still arrive together.
      .toMatch(/bundle=\{resolveDailyContent\(\{/);
  });

  it("today.tsx no longer computes a thought", () => {
    expect(strip(read("app/today.tsx"))).not.toContain("feedThought");
  });
});

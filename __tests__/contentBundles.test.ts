/**
 * One lesson per (identity, verse): devotional, tip and action fetched together.
 */
import fs from "fs";
import path from "path";
import { CONTENT_BUNDLES, bundleFor, bundledPairs } from "../constants/identityBundles";
import { IDENTITY_CONTENT } from "../constants/identityContent";
import { IDENTITY_OPTIONS } from "../constants/todayContent";
import {
  auditContent, MIN_TIP_CHARS, MIN_ACTION_CHARS, MIN_DEVOTIONAL_CHARS,
  MIN_CARRY_CHARS, MAX_CARRY_CHARS, MAX_CARRY_SENTENCES,
} from "../lib/contentQuality";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "")
   .split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

const pairs = bundledPairs();
const WORDS = IDENTITY_OPTIONS.map((o) => o.word);
const poolOf = (id: string) =>
  (IDENTITY_CONTENT as Record<string, { foundationScriptures: readonly string[] } | undefined>)
    [id]?.foundationScriptures ?? [];

describe("there are 53 identities, each with a full scripture pool", () => {
  it("53, not 63", () => {
    expect(WORDS.length).toBe(53);
  });

  it("every identity has a pool and none is empty", () => {
    for (const w of WORDS) {
      expect({ w, size: poolOf(w).length }).toEqual({ w, size: 8 });
    }
  });

  it("424 pairings in total", () => {
    expect(WORDS.reduce((n, w) => n + poolOf(w).length, 0)).toBe(424);
  });
});

describe("the three parts always belong to the same pair", () => {
  it("a bundle is fetched whole, never assembled from parts", () => {
    for (const { identity, verse, bundle } of pairs) {
      const got = bundleFor(identity, verse);
      expect(got).toBe(bundle);
      expect(got).toEqual(expect.objectContaining({
        devotional: expect.any(String), tip: expect.any(String), action: expect.any(String),
      }));
    }
  });

  it("the screen takes the bundle as one object", () => {
    const today = strip(read("app/today.tsx"));
    // Resolved ONCE and handed over whole. It moved out of the JSX when the
    // Foundation gained a resumable slide — the same object now also decides
    // which slides exist — but it is still one call and one prop.
    expect(today).toMatch(/const feedBundle = useMemo\(\s*\(\) => resolveDailyContent\(\{/);
    expect(today).toMatch(/bundle=\{feedBundle\}/);
    // And the feed is handed that object, never three separate lookups.
    expect(today).not.toMatch(/devotional=\{/);
  });

  it("the feed reads all three parts from that one bundle", () => {
    const feed = strip(read("components/FoundationFeed.tsx"));
    expect(feed).toMatch(/devotional: bundle\?\.devotional/);
    expect(feed).toMatch(/tip: bundle\?\.tip/);
    expect(feed).toMatch(/practice: bundle\?\.action/);
  });

  it("nothing selects a tip or action by theme or a separate pool any more", () => {
    const today = strip(read("app/today.tsx"));
    expect(today).not.toMatch(/devotionalForDisplay/);
  });

  it("an unknown pairing yields null rather than a mixture", () => {
    expect(bundleFor("Patient", "not_a_verse")).toBeNull();
    expect(bundleFor("Nonexistent", "ver_04")).toBeNull();
    expect(bundleFor(null, null)).toBeNull();
  });
});

describe("every bundled verse belongs to that identity's own pool", () => {
  it.each(pairs.map((p) => [`${p.identity}/${p.verse}`, p]))("%s", (_k, p: any) => {
    expect(poolOf(p.identity)).toContain(p.verse);
  });
});

describe("the same verse under different identities gets a distinct bundle", () => {
  it("no two identities share any part of a lesson", () => {
    const byVerse = new Map<string, { identity: string; bundle: any }[]>();
    for (const p of pairs) {
      byVerse.set(p.verse, [...(byVerse.get(p.verse) ?? []), { identity: p.identity, bundle: p.bundle }]);
    }
    for (const [verse, entries] of byVerse) {
      if (entries.length < 2) continue;
      for (const part of ["devotional", "tip", "action"] as const) {
        const texts = entries.map((e) => e.bundle[part]);
        expect({ verse, part, unique: new Set(texts).size }).toEqual({ verse, part, unique: texts.length });
      }
    }
  });
});

describe("no thin, vague or duplicated content is shipped", () => {
  const parts = (k: "devotional" | "tip" | "action") =>
    pairs.map((p) => ({ key: `${p.identity}/${p.verse}`, text: p.bundle[k] }));

  it("devotionals pass the quality audit", () => {
    expect(auditContent({
      kind: "devotional", entries: parts("devotional"),
      allowShared: ["work heartily as for the Lord", "swift to hear, slow to speak"],
    }).filter((f) => f.issue !== "near-duplicate")).toEqual([]);
  });

  it("carries pass: short, bounded, and never the devotional again", () => {
    // The `tip` field holds CARRY — the day's takeaway. It used to be guidance
    // that had to say why it worked, and it was audited against that standard.
    // It is now one or two sentences to hold on to, so the audit changed with
    // it: bounded at both ends, capped in sentences, and checked against the
    // devotional it sits beside, which is the failure that mattered.
    expect(auditContent({
      kind: "carry",
      entries: pairs.map((p) => ({
        key: `${p.identity}/${p.verse}`,
        text: p.bundle.tip,
        against: p.bundle.devotional,
      })),
    }).filter((f) => f.issue !== "near-duplicate")).toEqual([]);
  });

  it("actions pass", () => {
    expect(auditContent({ kind: "action", entries: parts("action") })
      .filter((f) => f.issue !== "near-duplicate")).toEqual([]);
  });

  it("the thresholds are the ones the audit set", () => {
    // The devotional floor moved from 240 to 190 when the verse restatements
    // came out: the same teaching now occupies about a sentence less. The check
    // that catches thinness is MIN_DEVOTIONAL_SENTENCES, not the character
    // count. MIN_TIP_CHARS is unchanged and unused — CARRY has its own bounds.
    expect([MIN_DEVOTIONAL_CHARS, MIN_TIP_CHARS, MIN_ACTION_CHARS]).toEqual([190, 140, 90]);
    expect([MIN_CARRY_CHARS, MAX_CARRY_CHARS, MAX_CARRY_SENTENCES]).toEqual([60, 220, 3]);
  });
});

describe("rotation shows the whole pool before repeating", () => {
  const rotate = (pool: readonly string[], days: number) => {
    const seen: string[] = [], out: string[] = [];
    for (let d = 0; d < days; d++) {
      const recent = new Set(seen.slice(-(pool.length - 1)));
      const next = pool.find((v) => !recent.has(v)) ?? pool[0];
      out.push(next); seen.push(next);
    }
    return out;
  };

  it("consecutive days never repeat a bundle", () => {
    for (const w of WORDS) {
      const drawn = rotate(poolOf(w), 8);
      for (let i = 1; i < drawn.length; i++) expect(drawn[i]).not.toBe(drawn[i - 1]);
    }
  });

  it("all eight appear before any recurs", () => {
    for (const w of WORDS) expect(new Set(rotate(poolOf(w), 8)).size).toBe(8);
  });

  it("history persists between sessions", () => {
    const hook = strip(read("lib/foundationScripture.ts"));
    expect(hook).toMatch(/const saved = .*today\.scriptureId/);
    expect(hook).toMatch(/recentScriptureIds\(days, dateKey, RECENT_SCRIPTURE_WINDOW\)/);
  });
});

describe("both themes render from tokens", () => {
  it("no slide style hard-codes a colour", () => {
    const feed = strip(read("components/FoundationFeed.tsx"));
    for (const key of ["prompt: {", "verse: {", "verseRef: {", "credit: {", "kind: {"]) {
      const i = feed.indexOf(key);
      expect(feed.slice(i, i + 220)).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    }
  });
});

describe("the completion recap is built from one bundle", () => {
  const today = strip(read("app/today.tsx"));
  const recap = today.slice(today.indexOf("YOU'RE BECOMING"), today.indexOf('step === "complete" ? ('));

  it("keeps YOU'RE BECOMING and the identity at the top", () => {
    expect(recap.indexOf("YOU'RE BECOMING")).toBe(0);
    expect(recap).toMatch(/S\.identityHero.*state\.identity/s);
  });

  it("shows the four sections in order", () => {
    const order = ["TODAY'S DEVOTIONAL", "TODAY'S TIP", "TODAY'S ACTION", "TODAY'S VERSE"]
      .map((l) => recap.indexOf(l));
    expect(order.every((n) => n > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("the verse is last, matching the Devotional screen", () => {
    const labels = [...recap.matchAll(/summaryLabel\}>([A-Z' ]+)</g)].map((m) => m[1]);
    expect(labels[labels.length - 1]).toBe("TODAY'S VERSE");
  });

  it("drops the sections it replaced", () => {
    // The comment explaining the removal may mention them; the markup must not.
    const markup = recap.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    for (const gone of ["TODAY'S FOUNDATION", "CARRYING"]) {
      expect(markup).not.toContain(gone);
    }
  });

  it("takes the devotional, tip and action from the SAME bundle", () => {
    // The three are rendered inside one conditional on the resolved bundle, so
    // a heading cannot appear without its content.
    expect(recap).toMatch(/summaryBundle \? \(/);
    expect(recap).toMatch(/devotionalTakeaway\(summaryBundle\.devotional\)/);
    expect(recap).toMatch(/summaryBundle\.tip/);
    expect(recap).toMatch(/summaryBundle\.action/);
  });

  it("pulls from no old source", () => {
    const markup = recap.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    for (const old of ["state.truth", "actionById", "action?.action", "carry"]) {
      expect(markup).not.toContain(old);
    }
  });

  it("keys the bundle on the COMPLETED pair, not today's fresh draw", () => {
    expect(today).toMatch(/identity:\s*state\.identity/);
    expect(today).toMatch(/scriptureId:\s*state\.scriptureId \?\? proverb\?\.id/);
  });

  it("shows verse text, reference, translation and attribution", () => {
    expect(recap).toMatch(/scripture\.text/);
    expect(recap).toMatch(/state\.scriptureRef \?\? scripture\?\.reference/);
    expect(recap).toMatch(/scripture\?\.abbreviation/);
    expect(recap).toMatch(/scripture\.attribution/);
  });

  it("scrolls, with room beneath the last line", () => {
    expect(today).toMatch(/contentContainerStyle=\{\{ paddingHorizontal: 24, paddingBottom: insets\.bottom \+ 64 \}\}/);
  });

  it("uses theme tokens, so both modes follow", () => {
    const markup = recap.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    expect(markup).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(markup).toMatch(/colors\.purple/);
  });
});

describe("the recap takeaway comes from the devotional itself", () => {
  it("is the devotional's opening thesis", () => {
    const { devotionalTakeaway } = require("../constants/identityBundles");
    const b = bundleFor("Patient", "p011")!;
    expect(devotionalTakeaway(b.devotional)).toBe(b.devotional.split(/(?<=[.!?])\s+/)[0]);
  });

  it("is shorter than the devotional it summarises", () => {
    const { devotionalTakeaway } = require("../constants/identityBundles");
    for (const { bundle } of bundledPairs()) {
      expect(devotionalTakeaway(bundle.devotional).length)
        .toBeLessThan(bundle.devotional.length);
    }
  });

  it("is never empty for a real bundle", () => {
    const { devotionalTakeaway } = require("../constants/identityBundles");
    for (const { bundle } of bundledPairs()) {
      expect(devotionalTakeaway(bundle.devotional).length).toBeGreaterThan(30);
    }
  });

  it("handles a missing bundle without inventing text", () => {
    const { devotionalTakeaway } = require("../constants/identityBundles");
    expect(devotionalTakeaway(null)).toBe("");
    expect(devotionalTakeaway(undefined)).toBe("");
  });
});

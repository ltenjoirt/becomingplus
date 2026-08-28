/**
 * The regression: "Present" showed three empty headings on the completed
 * summary while the verse rendered fine.
 *
 * Cause: the screen called bundleFor(identity, verse) directly. Verse-paired
 * bundles exist for 15 of 53 identities, so the other 38 resolved to null and
 * the headings drew with nothing under them. The verse came from the scripture
 * hook rather than the bundle, which is why the failure looked partial.
 */
import fs from "fs";
import path from "path";
import { resolveDailyContent, canResolveDailyContent } from "../lib/dailyContent";
import { IDENTITY_OPTIONS } from "../constants/todayContent";
import { IDENTITY_CONTENT } from "../constants/identityContent";
import { BECOMING_ACTIONS } from "../constants/becomingActions";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "")
   .split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

const WORDS = IDENTITY_OPTIONS.map((o) => o.word);
const ACTION = BECOMING_ACTIONS[0].id;
const poolOf = (w: string) =>
  (IDENTITY_CONTENT as any)[w]?.foundationScriptures as string[] ?? [];

const base = (identity: string, over: Partial<Parameters<typeof resolveDailyContent>[0]> = {}) => ({
  identity, scriptureId: poolOf(identity)[0], dateKey: "2026-08-28", actionId: ACTION, ...over,
});

/**
 * The fallback rungs, exercised deliberately.
 *
 * Every shipped identity now has a verse-paired bundle for all eight of its
 * passages, so no real identity reaches rungs 2, 3 or 4 any more — which is
 * the goal, and which means these tests can no longer borrow a real identity
 * to test them with. They are still worth testing: they are the safety net
 * that catches a NEW identity or a NEW passage added without content.
 *
 * A real identity on a passage outside its own pool lands on rung 3, since the
 * bundle lookup is keyed on the pair. That is a genuine fallback, produced
 * without inventing a fake identity or weakening any shipped data.
 */
const FALLBACK_WORD = "Patient";
const OFF_POOL_VERSE = "p3102";   // real passage, not in Patient's pool
const fallbackBase = (over: Partial<Parameters<typeof resolveDailyContent>[0]> = {}) => ({
  identity: FALLBACK_WORD, scriptureId: OFF_POOL_VERSE,
  dateKey: "2026-08-28", actionId: ACTION, ...over,
});

describe("the reported bug", () => {
  it("Present resolves all three sections", () => {
    const c = resolveDailyContent(base("Present"))!;
    expect(c).not.toBeNull();
    expect(c.devotional.length).toBeGreaterThan(0);
    expect(c.tip.length).toBeGreaterThan(0);
    expect(c.action.length).toBeGreaterThan(0);
  });

  it("Present now has its own verse-paired bundles", () => {
    // It was the reported case for the empty-headings bug and was still being
    // composed from the fallback afterwards. It ships real paired lessons now.
    for (const verse of poolOf("Present")) {
      const c = resolveDailyContent(base("Present", { scriptureId: verse }))!;
      expect({ verse, source: c.source }).toEqual({ verse, source: "bundle" });
    }
  });

  it("Generous resolves a verse-matched devotional, action or no action", () => {
    // THE REPORTED FAILURE. Generous rendered no devotional at all, because the
    // fallback that should have covered it was gated on actionId.
    for (const verse of poolOf("Generous")) {
      for (const actionId of [ACTION, null]) {
        const c = resolveDailyContent(base("Generous", { scriptureId: verse, actionId }))!;
        expect({ verse, actionId, empty: c.devotional.trim() === "" })
          .toEqual({ verse, actionId, empty: false });
        expect({ verse, actionId, source: c.source })
          .toEqual({ verse, actionId, source: "bundle" });
      }
    }
  });
});

describe("it cannot happen to any other identity", () => {
  it.each(WORDS)("%s resolves completely", (word) => {
    const c = resolveDailyContent(base(word));
    expect(c).not.toBeNull();
    expect(!!c!.devotional && !!c!.tip && !!c!.action).toBe(true);
  });

  it("resolves for every identity across its whole verse pool", () => {
    for (const w of WORDS) {
      for (const verse of poolOf(w)) {
        const c = resolveDailyContent(base(w, { scriptureId: verse }));
        expect({ w, verse, ok: !!c }).toEqual({ w, verse, ok: true });
      }
    }
  });

  it("never returns a partial set", () => {
    for (const w of WORDS) {
      const c = resolveDailyContent(base(w));
      if (!c) continue;
      const filled = [c.devotional, c.tip, c.action].filter((x) => !!x && x.trim().length > 0);
      expect({ w, filled: filled.length }).toEqual({ w, filled: 3 });
    }
  });

  it("bundled identities still use their written lesson", () => {
    const c = resolveDailyContent(base("Patient", { scriptureId: "p011" }))!;
    expect(c.source).toBe("bundle");
  });
});

describe("reopening shows the same content", () => {
  it("is stable across repeated resolution", () => {
    const a = resolveDailyContent(base("Present"));
    const b = resolveDailyContent(base("Present"));
    expect(b).toEqual(a);
  });

  it("is stable for bundled identities too", () => {
    const a = resolveDailyContent(base("Patient", { scriptureId: "p011" }));
    const b = resolveDailyContent(base("Patient", { scriptureId: "p011" }));
    expect(b).toEqual(a);
  });

  it("keeps the action the flow actually saved, on a fallback rung", () => {
    // A verse-paired bundle ships its own action, so this is asserted where a
    // fallback is genuinely in play: the saved action is the step the person
    // was actually given, and a reopened day has to show that one.
    const other = BECOMING_ACTIONS[5].id;
    const c = resolveDailyContent(fallbackBase({ actionId: other }))!;
    expect(c.source).not.toBe("bundle");
    expect(c.action).toContain(BECOMING_ACTIONS[5].action);
  });
});

describe("the same identity on another day can differ", () => {
  it("the fallback tip varies by date", () => {
    const seen = new Set<string>();
    for (const d of ["2026-08-28", "2026-08-29", "2026-08-30", "2026-09-01", "2026-09-05"]) {
      seen.add(resolveDailyContent(fallbackBase({ dateKey: d }))!.tip);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("but does not vary within the same day", () => {
    const a = resolveDailyContent(base("Present", { dateKey: "2026-08-28" }))!.tip;
    const b = resolveDailyContent(base("Present", { dateKey: "2026-08-28" }))!.tip;
    expect(a).toBe(b);
  });

  it("bundled identities vary by verse, which is what rotates", () => {
    const pool = poolOf("Patient");
    const seen = new Set(pool.map((v) => resolveDailyContent(base("Patient", { scriptureId: v }))!.devotional));
    expect(seen.size).toBe(pool.length);
  });
});

describe("it is complete, or it is nothing", () => {
  it("no identity means no content", () => {
    expect(resolveDailyContent({ identity: null })).toBeNull();
    expect(resolveDailyContent({ identity: "  " })).toBeNull();
  });

  it("an unknown identity gets real content rather than a blank screen", () => {
    // A person can write their own word, so "unknown" is a legitimate state
    // rather than a bug. It must not borrow another identity's lesson, and it
    // must not render three empty headings either — so it lands on the
    // emergency rung, which is real content that is true of any identity.
    const own = resolveDailyContent(base("Nonexistent"))!;
    expect(own.source).toBe("emergency");
    expect(own.devotional.trim()).not.toBe("");
    expect(own.tip.trim()).not.toBe("");
    expect(own.action.trim()).not.toBe("");
    expect(own.devotional).not.toBe(resolveDailyContent(base("Patient"))!.devotional);
  });

  it("a missing action no longer suppresses the devotional", () => {
    // THE GENEROUS BUG. The devotional used to be gated on the action having
    // been chosen — two unrelated things — so an identity without a verse
    // bundle rendered no devotional until the flow had saved an actionId.
    const c = resolveDailyContent(base("Generous", { actionId: null }))!;
    expect(c).not.toBeNull();
    expect(c.devotional.trim()).not.toBe("");
    expect(c.action.trim()).not.toBe("");
    expect(c.source).not.toBe("emergency");
  });

  it("loading is distinguishable from empty", () => {
    expect(canResolveDailyContent({ identity: "Present" })).toBe(true);
    expect(canResolveDailyContent({ identity: null })).toBe(false);
  });
});

describe("the screen renders sections only with content", () => {
  const today = strip(read("app/today.tsx"));

  it("both the flow and the summary use the resolver", () => {
    expect((today.match(/resolveDailyContent\(/g) ?? []).length).toBe(2);
  });

  it("no direct bundleFor lookup remains", () => {
    expect(today).not.toMatch(/bundleFor\(/);
  });

  it("the three sections render as a unit, gated on the bundle", () => {
    const i = today.indexOf("summaryBundle ? (");
    expect(i).toBeGreaterThan(-1);
    const block = today.slice(i, today.indexOf("TODAY'S VERSE", i));
    for (const label of ["TODAY'S DEVOTIONAL", "TODAY'S TIP", "TODAY'S ACTION"]) {
      expect(block).toContain(label);
    }
  });

  it("shows a loader while the record is still hydrating", () => {
    expect(today).toMatch(/summaryLoading \? \(/);
    expect(today).toMatch(/const summaryLoading = loading \|\| !localLoaded/);
  });

  it("renders no heading with an empty value", () => {
    // The old form put `?? ""` under a heading; the sections are now inside the
    // conditional instead.
    const i = today.indexOf("summaryBundle ? (");
    const block = today.slice(i, today.indexOf("TODAY'S VERSE", i));
    expect(block).not.toContain('?? ""');
  });

  it("writes nothing back to a completed day", () => {
    const lib = strip(read("lib/dailyContent.ts"));
    for (const banned of ["save(", "setDoc", "AsyncStorage", "updateDoc"]) {
      expect(lib).not.toContain(banned);
    }
  });
});

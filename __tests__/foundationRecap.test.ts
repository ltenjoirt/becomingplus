import fs from "fs";
import path from "path";
import { recapSections, reflectionSections, buildShareText } from "../lib/dayRecap";
import { STEP_ORDER, FORMATION_TITLES, formationRows, type TodayState } from "../lib/todayFlow";
import { SYSTEM_STAGES, ONBOARDING_STEPS, SLIDE_STAGES } from "../constants/onboardingFlow";

// ─────────────────────────────────────────────────────────────────────────────
// Every Foundation recap says the same thing, in the same order.
//
//   YOU'RE BECOMING  →  SCRIPTURE  →  CARRYING  →  TODAY'S ACTION
//
// which is the model itself: BECOME → RECEIVE → CARRY → LIVE. A recap that
// opened on Scripture would teach that the day starts somewhere the user did
// not start it, and "BEING" described a label worn rather than a quality being
// practiced. The stored fields are untouched — this is what the user reads.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

/** The canonical labels, in the canonical order. */
const RECAP_ORDER = ["YOU'RE BECOMING", "SCRIPTURE", "CARRYING", "TODAY'S ACTION"];

/**
 * The same order, as the LIVE day itself labels it.
 *
 * On Today the Scripture section is TODAY'S FOUNDATION and shows the verse, not
 * only its citation — that screen is the one the user reopens through the day
 * (see CARRY IT WITH YOU), and a reference alone asks them to remember
 * Scripture rather than read it. The archive, the share card and the evening
 * reflection are recaps of a finished day and keep SCRIPTURE.
 */
const DAILY_ORDER = ["YOU'RE BECOMING", "TODAY'S FOUNDATION", "CARRYING", "TODAY'S ACTION"];

/**
 * today.tsx's completion summary draws from the (identity, verse) content
 * bundle rather than from the Foundation, the carry engine and the action
 * library. Its sections changed with it; the other recap surfaces did not.
 */
const BUNDLE_SUMMARY_ORDER = [
  "YOU'RE BECOMING", "TODAY'S DEVOTIONAL", "TODAY'S TIP", "TODAY'S ACTION", "TODAY'S VERSE",
];

/** Every surface that draws a Foundation recap. */
const RECAP_SURFACES = [
  "lib/dayRecap.ts",                     // history, calendar day, share card
  "app/today.tsx",                       // LIVE recap, quiet summary, reflect entry
  "components/EveningReflection.tsx",    // the completion page
];

/** Source with comments stripped — prose about the old labels is not a label. */
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/** The region of a file that actually draws a recap. */
function block(src: string, from: string, to: string): string {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a + 1);
  expect(a).toBeGreaterThan(-1);
  return src.slice(a, b > a ? b : undefined);
}

function assertInOrder(where: string, src: string, labels: string[]): void {
  const at = labels.map(l => src.indexOf(l));
  expect({ where, allPresent: at.every(i => i > -1) }).toEqual({ where, allPresent: true });
  expect({ where, order: at.join() })
    .toEqual({ where, order: [...at].sort((a, b) => a - b).join() });
}

const full = (): TodayState => ({
  date: "2026-08-12", step: "living",
  identity: "Patient",
  scriptureId: "p011", scriptureRef: "Proverbs 14:29",
  truth: "Slow progress is still progress.",
  actionId: "idn_patient_finish", actionArea: "character",
  livedAt: "2026-08-12T08:30:00.000Z",
});

// ── 1–5. The order, and the label ───────────────────────────────────────────
describe("a Foundation recap reads in the order it was built", () => {
  it("puts the identity first, and calls it what it is", () => {
    const sections = recapSections(full());
    expect(sections.map(s => s.label)).toEqual(RECAP_ORDER);
    expect(sections[0].value).toBe("Patient");
  });

  it("puts Scripture second, Carrying third and the action fourth", () => {
    const sections = recapSections(full());
    expect(sections[1]).toMatchObject({ label: "SCRIPTURE", value: "Proverbs 14:29" });
    expect(sections[2]).toMatchObject({ label: "CARRYING", value: "Slow progress is still progress." });
    expect(sections[3].label).toBe("TODAY'S ACTION");
    expect(sections[3].value.length).toBeGreaterThan(10);
  });

  it("holds that order in the quiet summary and the reflection entry", () => {
    const src = code("app/today.tsx");
    assertInOrder("today: summary", block(src, "YOU'RE BECOMING", "Today is done."), BUNDLE_SUMMARY_ORDER);
  });

  it("holds it on LIVE's compact recap, in that screen's own casing", () => {
    const src = code("app/today.tsx");
    assertInOrder(
      "today: LIVE recap",
      block(src, 'label="You\'re becoming"', "</View>"),
      ['label="You\'re becoming"', 'label="Scripture"', 'label="Carrying"'],
    );
  });

  it("holds it on the Reflection screen, in that screen's own words", () => {
    // Reflection shows the three things the user decided and acted on, so
    // Scripture is not repeated back at them at the end of the day. The order
    // of what it does show is the order it was built in.
    assertInOrder(
      "EveningReflection",
      code("components/EveningReflection.tsx"),
      ['"YOU\'RE BECOMING"', '"YOU CARRIED"', '"TODAY\'S ACTION"'],
    );
  });

  it("holds it in the archive's own section builder", () => {
    assertInOrder("dayRecap", code("lib/dayRecap.ts"), RECAP_ORDER);
  });

  it("shares the day in the same order it is shown", () => {
    const text = buildShareText(full(), "2026-08-12");
    const at = RECAP_ORDER.map(l => text.indexOf(l));
    expect(at.every(i => i > 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
});

// ── 11. "BEING" is gone from the recaps ─────────────────────────────────────
describe("no recap calls it BEING any more", () => {
  it("has no BEING or IDENTITY label left on any recap surface", () => {
    for (const file of RECAP_SURFACES) {
      const src = code(file);
      for (const gone of ['"BEING"', '"IDENTITY"', 'label="Being"', '"CARRIED"', '"RECEIVED"']) {
        expect({ file, gone, present: src.includes(gone) })
          .toEqual({ file, gone, present: false });
      }
    }
  });

  it("leaves the stored field alone — this was a wording change", () => {
    // No migration, no rename: `identity` is still what a day records.
    const s = full();
    expect(s.identity).toBe("Patient");
    expect(read("lib/todayFlow.ts")).toContain("identity?: string;");
    expect(recapSections(s)[0].value).toBe(s.identity);
  });

  it("leaves unrelated uses of the word alone", () => {
    // `linkedBeing` on the self-challenge records, and ordinary English
    // elsewhere, are nothing to do with the Foundation's recap label.
    expect(read("lib/selfChallenge.ts")).toContain("linkedBeing");
  });
});

// ── 6. The reflection entry shows the same thing ────────────────────────────
describe("the reflection entry shows the day it is asking about", () => {
  const today = () => read("app/today.tsx");

  it("shows the whole Foundation, not a partial one", () => {
    const s = today();
    // The Scripture line used to be hidden on this step, which left the
    // identity buried under Carrying. All four are shown now.
    expect(s).not.toContain('{step !== "reflect_review" && (');
    const block = s.slice(s.indexOf('How did today go?'), s.indexOf("Today is done."));
    for (const label of DAILY_ORDER) expect(block).toContain(label);
  });

  it("leads into the questions, unchanged", () => {
    expect(today()).toContain('<PrimaryCTA label="Reflect on today" onPress={onToQuestions}');
  });
});

// ── 7 & 8. History, including days recorded before any of this ──────────────
describe("past days render without migration", () => {
  it("orders an archived day the same way", () => {
    expect(recapSections(full()).map(s => s.label)).toEqual(RECAP_ORDER);
  });

  it("omits what a partial day never recorded, in the same order", () => {
    const partial: TodayState = {
      date: "2026-08-11", step: "carry",
      scriptureRef: "Proverbs 11:14", truth: "Do the hard thing first.",
    };
    expect(recapSections(partial).map(s => s.label)).toEqual(["SCRIPTURE", "CARRYING"]);
  });

  it("renders a day written before the flow was reordered", () => {
    // Old pointer, no flowVersion, no *Identity fields — every value still
    // shows, under the new labels, in the new order.
    const legacy: TodayState = {
      date: "2026-06-02", step: "choose" as never,
      identity: "Present", scriptureRef: "Proverbs 4:23",
      truth: "What I allow in shapes what comes out.",
      actionId: "dsc_fifteen_start",
      livedAt: "2026-06-02T09:00:00.000Z",
    };
    const sections = recapSections(legacy);
    expect(sections.map(s => s.label)).toEqual(RECAP_ORDER);
    expect(sections[0].value).toBe("Present");
    expect(sections[2].value).toBe("What I allow in shapes what comes out.");
  });
});

// ── 9. The Reflection is a different thing ─────────────────────────────────
describe("the Reflection is left alone", () => {
  it("carries reflection questions and answers, and no Foundation", () => {
    const saved: TodayState = {
      ...full(),
      reflection: {
        completedAt: "2026-08-12T21:00:00.000Z", reflectionCompleted: true,
        didLiveItAnswer: "mostly", didLiveItNotes: "Kept my temper once.",
      },
    };
    const rows = reflectionSections(saved);
    expect(rows.map(r => r.question)).toEqual([
      "How did you live this today?", "Why?",
    ]);
    for (const label of RECAP_ORDER) {
      expect(rows.some(r => r.label === label)).toBe(false);
    }
  });

  it("stays its own section in the archive, under the Foundation", () => {
    // The archive shows both, in that order: what the day was, then what the
    // user said about it. They are built by different functions, so neither
    // can absorb the other.
    const recap = code("app/daily-recap.tsx");
    expect(recap.indexOf("recapSections(record)"))
      .toBeLessThan(recap.indexOf("reflectionSections(record)"));
    const rendered = recap.slice(recap.indexOf("<ScrollView"));
    expect(rendered.indexOf("sections.map")).toBeLessThan(rendered.indexOf("YOUR REFLECTION"));
  });
});

// ── 10. Onboarding teaches the same order ───────────────────────────────────
describe("onboarding teaches the flow the app runs", () => {
  it("names the four steps in order", () => {
    expect(SYSTEM_STAGES.map(s => s.name)).toEqual(["BECOME", "RECEIVE", "CARRY", "LIVE"]);
    expect(STEP_ORDER).toEqual(["become", "receive", "carry", "live"]);
    // BECOME is still its own onboarding step, and still comes first. RECEIVE,
    // CARRY and LIVE are no longer steps of the tour: they are the three slides
    // of the real feed, which "foundation" mounts. The tour teaches the same
    // four stages — it just stopped drawing three of them itself.
    expect(ONBOARDING_STEPS.indexOf("become"))
      .toBeLessThan(ONBOARDING_STEPS.indexOf("foundation"));
    expect(ONBOARDING_STEPS).not.toContain("receive");
  });

  it("demonstrates them in that order too", () => {
    const screen = read("app/onboarding.tsx");
    // BECOME is drawn, then the real feed — whose three slides ARE receive,
    // carry and live, each with its own guided explanation.
    const become = screen.indexOf("01 — BECOME");
    const feed   = screen.indexOf("<FoundationFeed");
    expect(become).toBeGreaterThan(0);
    expect(feed).toBeGreaterThan(become);
    // CARRY no longer has a guide of its own — the panel is labelled, so its
    // slide maps to a stage already seen and nothing opens. SPEAK LIFE, added
    // to the flow later, is mapped the same way and for the same reason.
    expect(SLIDE_STAGES).toEqual({
      scripture: "receive", devotional: "receive", speak_life: "receive",
      tip: "receive", practice: "live",
    });
  });

  it("and Home's four rows agree", () => {
    expect(formationRows(full()).map(r => r.label)).toEqual(["BECOME", "RECEIVE", "CARRY", "LIVE"]);
    expect(FORMATION_TITLES.become.label).toBe("BECOME");
  });
});

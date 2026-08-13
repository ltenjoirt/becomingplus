import {
  LOOKBACK_DAYS, WEIGHT_COMPLETED, WEIGHT_GIVEN, WEIGHT_FOCUSED,
  MEANINGFUL_HISTORY_DAYS, BAND_LABEL, BAND_FILL, bandFor,
  buildSnapshot, observationsFor, quietestArea, wheelAreas, isoWeekKey,
  NOT_A_SCORE_NOTE, type DayActivity, type PastFocus,
} from "../lib/growthAttention";
import {
  isRecalibrationDue, thisWeek, currentFocus, pastFocuses,
  makeRecalibration, sortedHistory, type Recalibration,
} from "../lib/recalibration";
import { BECOMING_AREA_IDS, type BecomingAreaId } from "../constants/becomingAreas";
import { weekKey as scheduleWeekKey } from "../lib/reflectionSchedule";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const NOW = new Date("2026-08-09T12:00:00");
const dayAgo = (n: number) => {
  const d = new Date(NOW.getTime() - n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const act = (n: number, over: Partial<DayActivity> = {}): DayActivity =>
  ({ date: dayAgo(n), engaged: true, ...over });

// ── It is not a score, and it cannot become one ──────────────────────────────

describe("this is not a score", () => {
  it("exposes no function that could produce one", () => {
    for (const mod of ["../lib/growthAttention", "../lib/recalibration"]) {
      const m = require(mod);
      for (const name of Object.keys(m)) {
        // Only callables — NOT_A_SCORE_NOTE is the copy that says it isn't one.
        if (typeof m[name] !== "function") continue;
        expect(name.toLowerCase()).not.toMatch(/score|grade|rank|percent|rating|streak|xp/);
      }
    }
  });

  it("describes areas with words, not numbers", () => {
    expect(Object.values(BAND_LABEL)).toEqual(["Quiet", "A little", "Some", "Steady"]);
    for (const label of Object.values(BAND_LABEL)) expect(label).not.toMatch(/\d/);
  });

  it("says so, in the copy the wheel must carry", () => {
    expect(NOT_A_SCORE_NOTE).toBe(
      "This isn't a score. It's a picture of where your attention has been.");
  });

  it("never ranks the user's areas in the snapshot", () => {
    const snap = buildSnapshot([act(1, { actionArea: "work", actionCompleted: true })], [], true, NOW);
    // Areas come back in the canonical vocabulary order, not sorted by weight.
    expect(snap.areas.map(a => a.area)).toEqual(BECOMING_AREA_IDS);
  });

  it("stores no total, average or percentage on the snapshot", () => {
    const snap = buildSnapshot([act(1, { actionArea: "faith" })], [], true, NOW);
    for (const banned of ["total", "average", "percent", "score", "max", "rank"]) {
      expect(Object.keys(snap)).not.toContain(banned);
    }
  });
});

// ── Bands ────────────────────────────────────────────────────────────────────

describe("attention bands", () => {
  it("has four, coarse on purpose", () => {
    expect(bandFor(0)).toBe("none");
    expect(bandFor(1)).toBe("little");
    expect(bandFor(2)).toBe("little");
    expect(bandFor(3)).toBe("some");
    expect(bandFor(6)).toBe("some");
    expect(bandFor(7)).toBe("steady");
    expect(bandFor(99)).toBe("steady");
  });

  it("draws an empty area as visible but quiet, never as nothing", () => {
    expect(BAND_FILL.none).toBeGreaterThan(0);
    expect(BAND_FILL.none).toBeLessThan(BAND_FILL.little);
    expect(BAND_FILL.steady).toBe(1);
  });
});

// ── What counts as attention ─────────────────────────────────────────────────

describe("building the picture", () => {
  it("counts a completed action more than one merely offered", () => {
    expect(WEIGHT_COMPLETED).toBeGreaterThan(WEIGHT_GIVEN);
    const done = buildSnapshot([act(1, { actionArea: "family", actionCompleted: true })], [], true, NOW);
    const seen = buildSnapshot([act(1, { actionArea: "family" })], [], true, NOW);
    const w = (s: any, a: string) => s.areas.find((x: any) => x.area === a).weight;
    expect(w(done, "family")).toBe(WEIGHT_COMPLETED);
    expect(w(seen, "family")).toBe(WEIGHT_GIVEN);
  });

  it("counts a week the user chose as a focus", () => {
    const focus: PastFocus[] = [{ weekKey: isoWeekKey(NOW), focusArea: "purpose" }];
    const snap = buildSnapshot([], focus, true, NOW);
    expect(snap.areas.find(a => a.area === "purpose")!.weight).toBe(WEIGHT_FOCUSED);
  });

  it("ignores a focus from outside the lookback window", () => {
    const old: PastFocus[] = [{ weekKey: "2020-W01", focusArea: "purpose" }];
    expect(buildSnapshot([], old, true, NOW).areas.find(a => a.area === "purpose")!.weight).toBe(0);
  });

  it("ignores activity older than the lookback window", () => {
    const snap = buildSnapshot([act(LOOKBACK_DAYS + 5, { actionArea: "work", actionCompleted: true })], [], true, NOW);
    expect(snap.areas.find(a => a.area === "work")!.weight).toBe(0);
  });

  it("covers every area, including the untouched ones", () => {
    const snap = buildSnapshot([act(1, { actionArea: "work" })], [], true, NOW);
    expect(snap.areas).toHaveLength(BECOMING_AREA_IDS.length);
    expect(snap.areas.filter(a => a.band === "none").length).toBe(BECOMING_AREA_IDS.length - 1);
  });

  it("survives a malformed date rather than throwing", () => {
    expect(() => buildSnapshot([{ date: "not-a-date", actionArea: "faith" }], [], true, NOW)).not.toThrow();
  });
});

describe("My 3 and reflections are never attributed to an area", () => {
  it("counts engagement without inventing an area for free text", () => {
    // Five days of showing up, no Becoming Action in any of them.
    const days = [1, 2, 3, 4, 5].map(n => act(n));
    const snap = buildSnapshot(days, [], true, NOW);
    expect(snap.activeDays).toBe(5);
    // Not one area gained weight from it.
    for (const a of snap.areas) expect(a.weight).toBe(0);
  });

  it("has no keyword-matching path from priority text to an area", () => {
    const m = require("../lib/growthAttention");
    for (const name of Object.keys(m)) {
      expect(name.toLowerCase()).not.toMatch(/keyword|classify|guess|infer|match/);
    }
  });
});

// ── Faith ────────────────────────────────────────────────────────────────────

describe("faith", () => {
  it("shows all twelve areas when faith content is on", () => {
    expect(wheelAreas(true)).toEqual(BECOMING_AREA_IDS);
    expect(wheelAreas(true)).toHaveLength(12);
  });

  it("drops Faith from the wheel entirely when faith content is off", () => {
    expect(wheelAreas(false)).toHaveLength(11);
    expect(wheelAreas(false)).not.toContain("faith");
    expect(buildSnapshot([], [], false, NOW).areas.map(a => a.area)).not.toContain("faith");
  });

  it("never fabricates Faith activity", () => {
    const snap = buildSnapshot([act(1, { actionArea: "faith", actionCompleted: true })], [], false, NOW);
    expect(snap.areas.find(a => a.area === "faith")).toBeUndefined();
  });
});

// ── Observations ─────────────────────────────────────────────────────────────

describe("observations", () => {
  const manyDays = (area: BecomingAreaId, n: number) =>
    Array.from({ length: n }, (_, i) => act(i + 1, { actionArea: area, actionCompleted: true }));

  it("says nothing about patterns before there is enough history", () => {
    const snap = buildSnapshot([act(1), act(2)], [], true, NOW);
    expect(snap.meaningful).toBe(false);
    const obs = observationsFor(snap, []);
    expect(obs).toHaveLength(1);
    expect(obs[0].kind).toBe("early");
    expect(obs[0].text).toContain("early days");
  });

  it("becomes meaningful once the user has shown up enough", () => {
    const snap = buildSnapshot(manyDays("work", MEANINGFUL_HISTORY_DAYS), [], true, NOW);
    expect(snap.meaningful).toBe(true);
  });

  it("leads with what is going well", () => {
    const obs = observationsFor(buildSnapshot(manyDays("faith", 6), [], true, NOW), []);
    expect(obs[0].kind).toBe("steady");
    expect(obs[0].text).toContain("Faith");
    expect(obs[0].text).toContain("consistent");
  });

  it("notices concentration without passing a verdict on it", () => {
    const obs = observationsFor(buildSnapshot(manyDays("work", 8), [], true, NOW), []);
    const conc = obs.find(o => o.kind === "concentrated");
    expect(conc?.text).toBe("Most of your attention has gone to Work.");
  });

  it("notices an area chosen before but quiet since", () => {
    const past: PastFocus[] = [{ weekKey: "2020-W01", focusArea: "friendship" }];
    const obs = observationsFor(buildSnapshot(manyDays("work", 6), past, true, NOW), past);
    const said = obs.find(o => o.kind === "said_not_lived");
    expect(said?.area).toBe("friendship");
    expect(said?.text).toContain("It's been quiet since");
  });

  it("names a quiet area plainly, and tells them nothing to do about it", () => {
    const obs = observationsFor(buildSnapshot(manyDays("health", 6), [], true, NOW), []);
    const quiet = obs.find(o => o.kind === "quiet");
    expect(quiet?.text).toMatch(/hasn't had much of your attention lately\.$/);
  });

  it("never shames, judges, or instructs", () => {
    const cases = [
      observationsFor(buildSnapshot(manyDays("work", 9), [], true, NOW), []),
      observationsFor(buildSnapshot(manyDays("faith", 6), [], true, NOW), []),
      observationsFor(buildSnapshot([act(1)], [], true, NOW), []),
    ].flat();
    for (const o of cases) {
      const t = o.text.toLowerCase();
      for (const banned of ["you should", "you need to", "you must", "failed", "neglect",
                            "poor", "bad ", "worst", "you're not", "try harder", "only "]) {
        expect(t).not.toContain(banned);
      }
    }
  });

  it("shows at most three", () => {
    const past: PastFocus[] = [{ weekKey: "2020-W01", focusArea: "friendship" }];
    expect(observationsFor(buildSnapshot(manyDays("work", 12), past, true, NOW), past).length)
      .toBeLessThanOrEqual(3);
  });

  it("suggests the quietest area without preselecting it", () => {
    const snap = buildSnapshot(manyDays("work", 6), [], true, NOW);
    const q = quietestArea(snap);
    expect(q).not.toBe("work");
    expect(BECOMING_AREA_IDS).toContain(q!);
  });
});

// ── The weekly record ────────────────────────────────────────────────────────

const rec = (weekKey: string, focusArea: BecomingAreaId): Recalibration => ({
  weekKey, recalibratedAt: NOW.toISOString(), focusArea,
  attention: {}, activeDays: 0, observations: [],
});

describe("the weekly record", () => {
  it("uses the same ISO week key as the rest of the app", () => {
    for (const d of ["2026-01-01", "2026-08-09", "2026-12-31", "2024-02-29"]) {
      expect(isoWeekKey(new Date(`${d}T12:00:00`)))
        .toBe(scheduleWeekKey(new Date(`${d}T12:00:00`)));
    }
  });

  it("is due when this week has none", () => {
    expect(isRecalibrationDue([], NOW)).toBe(true);
    expect(isRecalibrationDue([rec("2020-W01", "faith")], NOW)).toBe(true);
  });

  it("is not due once this week is done", () => {
    expect(isRecalibrationDue([rec(isoWeekKey(NOW), "family")], NOW)).toBe(false);
    expect(thisWeek([rec(isoWeekKey(NOW), "family")], NOW)!.focusArea).toBe("family");
  });

  it("keeps last week's focus in force until it is deliberately replaced", () => {
    expect(currentFocus([rec("2026-W31", "friendship")], NOW)).toBe("friendship");
  });

  it("prefers this week's focus over an older one", () => {
    const h = [rec("2026-W31", "friendship"), rec(isoWeekKey(NOW), "work")];
    expect(currentFocus(h, NOW)).toBe("work");
  });

  it("has no focus before the first recalibration", () => {
    expect(currentFocus([], NOW)).toBeNull();
  });

  it("builds a record that carries the picture and what was noticed", () => {
    const snap = buildSnapshot([act(1, { actionArea: "family", actionCompleted: true })], [], true, NOW);
    const obs  = observationsFor(snap, []);
    const r    = makeRecalibration("friendship", snap, obs, NOW);
    expect(r.weekKey).toBe(isoWeekKey(NOW));
    expect(r.focusArea).toBe("friendship");
    expect(r.attention.family).toBe(WEIGHT_COMPLETED);
    expect(r.observations).toEqual(obs.map(o => o.text));
    expect(r.recalibratedAt).toBe(NOW.toISOString());
  });

  it("stores no score on the record", () => {
    const snap = buildSnapshot([], [], true, NOW);
    const r = makeRecalibration("work", snap, [], NOW);
    for (const banned of ["score", "grade", "percent", "rank", "streak", "xp", "total"]) {
      expect(Object.keys(r)).not.toContain(banned);
    }
  });
});

describe("history is never overwritten", () => {
  it("keys by week, so two weeks cannot collide", () => {
    const a = makeRecalibration("faith", buildSnapshot([], [], true, NOW), [], NOW);
    const b = makeRecalibration("work", buildSnapshot([], [], true, NOW), [],
      new Date("2026-08-16T12:00:00"));
    expect(a.weekKey).not.toBe(b.weekKey);
  });

  it("returns history newest first", () => {
    const h = [rec("2026-W30", "faith"), rec("2026-W32", "work"), rec("2026-W31", "family")];
    expect(sortedHistory(h).map(r => r.weekKey)).toEqual(["2026-W32", "2026-W31", "2026-W30"]);
    expect(pastFocuses(h).map(f => f.focusArea)).toEqual(["work", "family", "faith"]);
  });

  it("registers recalibrations so account deletion sweeps them", () => {
    expect(USER_SUBCOLLECTIONS).toContain("recalibrations");
  });
});

// ── The focus steers, it does not dictate ────────────────────────────────────

describe("the focus influences Becoming Actions without eliminating variety", () => {
  it("weights rather than filters", () => {
    const { pickBecomingAction, FOCUS_WEIGHT } = require("../lib/becomingActions");
    expect(FOCUS_WEIGHT).toBeGreaterThanOrEqual(1);

    let inFocus = 0;
    const N = 400;
    for (let i = 0; i < N; i++) {
      const picked = pickBecomingAction(true, [], "friendship", () => i / N);
      if (picked.area === "friendship") inFocus++;
    }
    expect(inFocus).toBeGreaterThan(N * 0.15);   // clearly more often
    expect(inFocus).toBeLessThan(N);             // never the only thing offered
  });
});

import {
  STEP_ORDER, TOTAL_STEPS, freshDay, isStale, hydrate, stepIndex, nextStep,
  advance, withScripture, withAction, withLived, isLiving,
  withCarryTruth, withTruth, withIdentity,
  migrateFlow, FLOW_VERSION, LEGACY_STEPS, resumeStepFor,
  summaryReady, canMarkComplete, withActionDone, isActionDone,
  inMorningFlow, REFLECT_STEPS, MARKABLE_STEPS,
  formationRows, formationDoneCount, resumeAt, FORMATION_TITLES,
  formationSummary, canPageBack, canPageForward, pagedIndex,
  canReflect, startReflection, toReflectionQuestions, backToReview,
  withReflection, isDayComplete, hasWrittenReflection,
  reflectionQuestions, REFLECTION_QUESTIONS, REFLECTION_MAX_LENGTH,
  type TodayState,
} from "../lib/todayFlow";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const T = new Date("2026-08-09T08:00:00");
const day = (over: Partial<TodayState> = {}): TodayState =>
  ({ ...freshDay("2026-08-09", T), ...over });

// ── The flow ─────────────────────────────────────────────────────────────────

describe("the four steps", () => {
  it("runs BECOME → RECEIVE → CARRY → LIVE", () => {
    expect(STEP_ORDER).toEqual(["become", "receive", "carry", "live"]);
    expect(TOTAL_STEPS).toBe(4);
  });

  it("starts a fresh day on BECOME", () => {
    expect(freshDay("2026-08-09", T).step).toBe("become");
    expect(freshDay("2026-08-09", T).startedAt).toBe(T.toISOString());
  });

  it("advances one step at a time, in order", () => {
    let s = day();
    expect(s.step).toBe("become");
    s = advance(s, T); expect(s.step).toBe("receive");
    s = advance(s, T); expect(s.step).toBe("carry");
    s = advance(s, T); expect(s.step).toBe("live");
    s = advance(s, T); expect(s.step).toBe("living");
  });

  it("never advances past living", () => {
    const s = advance(advance(advance(advance(advance(day(), T), T), T), T), T);
    expect(s.step).toBe("living");
    expect(advance(s, T).step).toBe("living");
  });

  it("reports the step index for the progress dots", () => {
    expect(stepIndex("become")).toBe(0);
    expect(stepIndex("live")).toBe(3);
    expect(stepIndex("living")).toBe(TOTAL_STEPS);   // past the last dot
  });

  it("maps each step to its successor", () => {
    expect(nextStep("become")).toBe("receive");
    expect(nextStep("receive")).toBe("carry");
    expect(nextStep("live")).toBe("living");
    expect(nextStep("living")).toBe("living");
  });
});

// ── The reorder, and the records written before it ──────────────────────────
//
// BECOME moved to the front and CHOOSE became CARRY. Today's in-flight record
// is the only one that can be caught mid-change, and it must not strand anyone:
// nothing is deleted, no answer moves, and the pointer is re-derived from what
// the user has actually finished.

describe("records written under the old order still work", () => {
  const legacy = (over: Partial<TodayState> = {}): TodayState =>
    ({ date: "2026-08-09", step: "choose" as never, ...over });

  it("renames the step CHOOSE became", () => {
    expect(LEGACY_STEPS.choose).toBe("carry");
    expect(migrateFlow(legacy()).flowVersion).toBe(FLOW_VERSION);
  });

  it("re-derives where the user is from what they have finished", () => {
    // Under the old order `become` meant third; under the new one it means
    // first. The pointer alone is therefore not translatable — the answers are.
    expect(migrateFlow(legacy({ step: "become" as never })).step).toBe("become");
    expect(migrateFlow(legacy({ identity: "Humble" })).step).toBe("receive");
    expect(migrateFlow(legacy({
      identity: "Humble", scriptureRef: "Proverbs 9:10",
    })).step).toBe("carry");
    expect(migrateFlow(legacy({
      identity: "Humble", scriptureRef: "Proverbs 9:10", truth: "A truth",
    })).step).toBe("live");
  });

  it("keeps every answer the day already held", () => {
    const before = legacy({
      identity: "Humble", scriptureId: "p901", scriptureRef: "Proverbs 9:10",
      truth: "A truth", actionId: "idn_humble_ask", startedAt: "x",
    });
    const after = migrateFlow(before);
    for (const k of ["identity", "scriptureId", "scriptureRef", "truth", "actionId", "startedAt"] as const) {
      expect({ k, v: after[k] }).toEqual({ k, v: before[k] });
    }
  });

  it("leaves a finished or evening day's pointer alone", () => {
    for (const step of ["living", "reflect_review", "reflect_write", "complete"] as const) {
      expect(migrateFlow(legacy({ step })).step).toBe(step);
    }
  });

  it("runs on hydrate, and only once", () => {
    const migrated = hydrate(legacy(), "2026-08-09", T);
    expect(migrated.step).toBe("become");
    expect(migrated.flowVersion).toBe(FLOW_VERSION);
    // Already-current records are returned untouched, by identity.
    const current = day();
    expect(hydrate(current, "2026-08-09", T)).toBe(current);
  });

  it("resumes a new-order day at its first unanswered step", () => {
    expect(resumeStepFor(day())).toBe("become");
    expect(resumeStepFor(day({ identity: "Humble" }))).toBe("receive");
  });

  it("still persists the carried truth as `truth`, for the archive", () => {
    // The step is CARRY; the FIELD keeps its v1 name so no stored day is
    // orphaned. `withTruth` remains as a deprecated alias.
    expect(withCarryTruth(day(), "A truth").truth).toBe("A truth");
    expect(withTruth).toBe(withCarryTruth);
  });
});

// ── Resume ───────────────────────────────────────────────────────────────────

describe("resuming where the user left off", () => {
  it("returns stored state untouched when it is today's", () => {
    const stored = day({ step: "receive" });
    expect(hydrate(stored, "2026-08-09", T)).toBe(stored);
  });

  it("resumes mid-flow rather than restarting the morning", () => {
    expect(hydrate(day({ step: "live" }), "2026-08-09", T).step).toBe("live");
  });

  it("stays in the quiet summary state after GO LIVE IT", () => {
    const lived = withLived(day({ step: "live" }), T);
    expect(hydrate(lived, "2026-08-09", T).step).toBe("living");
    expect(isLiving(hydrate(lived, "2026-08-09", T))).toBe(true);
  });

  it("starts fresh with no stored state at all", () => {
    expect(hydrate(null, "2026-08-09", T).step).toBe("become");
    expect(hydrate(undefined, "2026-08-09", T).step).toBe("become");
  });
});

describe("the daily reset", () => {
  it("treats another day's state as stale", () => {
    expect(isStale(day(), "2026-08-10")).toBe(true);
    expect(isStale(day(), "2026-08-09")).toBe(false);
    expect(isStale(null, "2026-08-09")).toBe(true);
  });

  it("returns a fresh day on the next local calendar day", () => {
    const yesterday = withLived(day({ step: "live" }), T);
    const next = hydrate(yesterday, "2026-08-10", new Date("2026-08-10T07:00:00"));
    expect(next.date).toBe("2026-08-10");
    expect(next.step).toBe("become");
    expect(next.actionId).toBeUndefined();
    expect(next.livedAt).toBeUndefined();
  });

  it("never mutates yesterday", () => {
    const yesterday = withLived(day({ step: "live" }), T);
    const snapshot = JSON.stringify(yesterday);
    hydrate(yesterday, "2026-08-10", T);
    expect(JSON.stringify(yesterday)).toBe(snapshot);
  });

  it("resets even a flow that was abandoned halfway", () => {
    expect(hydrate(day({ step: "carry" }), "2026-08-11", T).step).toBe("become");
  });
});

// ── What each step records ───────────────────────────────────────────────────

describe("recording the day", () => {
  it("snapshots the scripture reference so the summary can't shift", () => {
    const s = withScripture(day(), "p901", "Proverbs 9:10");
    expect(s.scriptureId).toBe("p901");
    expect(s.scriptureRef).toBe("Proverbs 9:10");
  });

  it("records the Becoming Action and its area", () => {
    const s = withAction(day(), "fam_call_parent", "family");
    expect(s.actionId).toBe("fam_call_parent");
    expect(s.actionArea).toBe("family");
  });

  it("will not replace an action once given — no rerolling", () => {
    const first  = withAction(day(), "fam_call_parent", "family");
    const second = withAction(first, "wrk_send_it", "work");
    expect(second).toBe(first);
    expect(second.actionId).toBe("fam_call_parent");
  });

  it("stamps livedAt once and never again", () => {
    const lived = withLived(day({ step: "live" }), T);
    const later = withLived(lived, new Date("2026-08-09T21:00:00"));
    expect(later.livedAt).toBe(lived.livedAt);
  });

  it("knows when the summary has everything it needs", () => {
    expect(summaryReady(day())).toBe(false);
    let s = withScripture(day(), "p901", "Proverbs 9:10");
    s = withAction(withIdentity(withCarryTruth(s, "t"), "i"), "wrk_send_it", "work");
    expect(summaryReady(s)).toBe(true);
  });
});

// ── CHOOSE and BECOME (consolidated loop) ────────────────────────────────────

describe("CHOOSE records the truth to carry", () => {
  it("stores what the user chose", () => {
    expect(withCarryTruth(day(), "Slow down before I respond.").truth)
      .toBe("Slow down before I respond.");
  });

  it("trims, and ignores an empty choice", () => {
    expect(withCarryTruth(day(), "  Tell the truth, kindly.  ").truth).toBe("Tell the truth, kindly.");
    const d = day();
    expect(withCarryTruth(d, "   ")).toBe(d);
  });

  it("can be changed before the day is lived", () => {
    const s = withCarryTruth(withCarryTruth(day(), "first"), "second");
    expect(s.truth).toBe("second");
  });
});

describe("BECOME records the identity", () => {
  it("stores what the user chose", () => {
    expect(withIdentity(day(), "Patient").identity).toBe("Patient");
  });

  it("trims, and ignores an empty choice", () => {
    expect(withIdentity(day(), "  Steady  ").identity).toBe("Steady");
    const d = day();
    expect(withIdentity(d, "  ")).toBe(d);
  });
});

describe("the loop is the single action system", () => {
  it("keeps truth, identity and action together on one record", () => {
    let s = withScripture(day(), "p901", "Proverbs 9:10");
    s = withCarryTruth(s, "Do the hard thing first.");
    s = withIdentity(s, "Disciplined");
    s = withAction(s, "wrk_send_it", "work");
    expect(s.scriptureRef).toBe("Proverbs 9:10");
    expect(s.truth).toBe("Do the hard thing first.");
    expect(s.identity).toBe("Disciplined");
    expect(s.actionId).toBe("wrk_send_it");
  });

  it("needs all four before the summary is ready", () => {
    let s = withScripture(day(), "p901", "Proverbs 9:10");
    expect(summaryReady(s)).toBe(false);
    s = withCarryTruth(s, "t");     expect(summaryReady(s)).toBe(false);
    s = withIdentity(s, "i");  expect(summaryReady(s)).toBe(false);
    s = withAction(s, "wrk_send_it", "work");
    expect(summaryReady(s)).toBe(true);
  });

  it("no longer couples the loop to My 3", () => {
    const mod = require("../lib/todayFlow");
    expect(mod.syncedWithMyThree).toBeUndefined();
    expect(mod.MY_THREE_PLACEHOLDERS).toBeUndefined();
  });

  it("clears truth and identity on the next day, like everything else", () => {
    const s = withIdentity(withCarryTruth(day(), "carry"), "Patient");
    const next = hydrate(s, "2026-08-10", T);
    expect(next.truth).toBeUndefined();
    expect(next.identity).toBeUndefined();
  });
});

// ── Data safety ──────────────────────────────────────────────────────────────

describe("data", () => {
  it("registers todayFlow so account deletion sweeps it", () => {
    expect(USER_SUBCOLLECTIONS).toContain("todayFlow");
  });

  it("stores nothing about anyone but the user", () => {
    const s = withAction(withScripture(day(), "p901", "Proverbs 9:10"), "fam_call_parent", "family");
    const keys = Object.keys(s);
    for (const banned of ["partner", "partnerUid", "coupleId", "sharedWith", "visibility",
                          "score", "streak", "xp", "points"]) {
      expect(keys).not.toContain(banned);
    }
  });

  it("keeps every function pure — no argument is mutated", () => {
    const s = day();
    const snapshot = JSON.stringify(s);
    advance(s, T); withScripture(s, "p1", "r"); withAction(s, "a", "faith");
    withLived(s, T); withCarryTruth(s, "t"); withIdentity(s, "i");
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

// ── Completion, added after B2 shipped ───────────────────────────────────────

describe("marking things done", () => {
  const lived = () => withLived(day({ step: "live" }), T);

  it("is unavailable before GO LIVE IT — the summary is read-only", () => {
    for (const step of ["become", "receive", "carry", "live"] as const) {
      expect(canMarkComplete(day({ step }))).toBe(false);
    }
  });

  it("becomes available only in the quiet state", () => {
    expect(canMarkComplete(lived())).toBe(true);
  });

  it("refuses to mark the action done before the day has been lived", () => {
    const early = day({ step: "live" });
    expect(withActionDone(early, true, T)).toBe(early);
    expect(isActionDone(withActionDone(early, true, T))).toBe(false);
  });

  it("marks the Becoming Action done in the quiet state", () => {
    const s = withActionDone(lived(), true, T);
    expect(isActionDone(s)).toBe(true);
    expect(s.actionCompletedAt).toBe(T.toISOString());
  });

  it("undoes cleanly, leaving no stale timestamp", () => {
    const s = withActionDone(withActionDone(lived(), true, T), false, T);
    expect(isActionDone(s)).toBe(false);
    expect(s.actionCompletedAt).toBeUndefined();
    expect("actionCompleted" in s).toBe(false);
  });

  it("never leaves the quiet state, whatever is marked", () => {
    expect(withActionDone(lived(), true, T).step).toBe("living");
    expect(withActionDone(lived(), false, T).step).toBe("living");
  });

  it("scores nothing", () => {
    const s = withActionDone(lived(), true, T);
    for (const banned of ["points", "xp", "score", "streak", "level", "reward"]) {
      expect(Object.keys(s)).not.toContain(banned);
    }
  });

  it("clears on the next day, like everything else", () => {
    const done = withActionDone(lived(), true, T);
    expect(isActionDone(hydrate(done, "2026-08-10", T))).toBe(false);
  });
});

// ── Home's four formation rows ───────────────────────────────────────────────

describe("the Home rows are derived from Today's state", () => {
  const full = () => {
    let s = withScripture(day(), "p901", "Proverbs 9:10");
    s = advance(s, T);                                  // choose
    s = withCarryTruth(s, "Do the hard thing first.");
    s = advance(s, T);                                  // become
    s = withIdentity(s, "Disciplined");
    s = advance(s, T);                                  // live
    s = withAction(s, "wrk_send_it", "work");
    return s;
  };

  it("returns the four steps in loop order", () => {
    expect(formationRows(day()).map(r => r.step)).toEqual(["become", "receive", "carry", "live"]);
  });

  it("carries the briefed labels and titles", () => {
    const rows = formationRows(day());
    expect(rows.map(r => r.label)).toEqual(["BECOME", "RECEIVE", "CARRY", "LIVE"]);
    expect(rows.map(r => r.title)).toEqual([
      "Who you're becoming today", "Today's Scripture", "Carry today's truth", "Live it out",
    ]);
    // Not "Today's Proverb": RECEIVE can reach outside Proverbs now.
    expect(FORMATION_TITLES.receive.title).toBe("Today's Scripture");
  });

  it("shows nothing done on a fresh day", () => {
    expect(formationRows(day()).every(r => !r.done)).toBe(true);
    expect(formationDoneCount(day())).toBe(0);
  });

  it("marks a row done only once the thing it stands for exists", () => {
    const rows = formationRows(withCarryTruth(day(), "Tell the truth, kindly."));
    expect(rows.find(r => r.step === "carry")!.done).toBe(true);
    expect(rows.find(r => r.step === "become")!.done).toBe(false);
  });

  it("surfaces the user's own words as each row's value", () => {
    const rows = formationRows(full(), undefined, "Send the message you've been avoiding.");
    expect(rows.find(r => r.step === "receive")!.value).toBe("Proverbs 9:10");
    expect(rows.find(r => r.step === "carry")!.value).toBe("Do the hard thing first.");
    expect(rows.find(r => r.step === "become")!.value).toBe("Disciplined");
    expect(rows.find(r => r.step === "live")!.value).toBe("Send the message you've been avoiding.");
  });

  it("previews today's reference before the flow is opened", () => {
    const rows = formationRows(day(), "Proverbs 12");
    expect(rows.find(r => r.step === "receive")!.value).toBe("Proverbs 12");
  });

  it("counts LIVE done only after GO LIVE IT", () => {
    const s = full();
    expect(formationRows(s).find(r => r.step === "live")!.done).toBe(false);
    expect(formationRows(withLived(s, T)).find(r => r.step === "live")!.done).toBe(true);
    expect(formationDoneCount(withLived(s, T))).toBe(4);
  });

  it("marks exactly one row current, and none once the day is lived", () => {
    expect(formationRows(day({ step: "become" })).filter(r => r.current)).toHaveLength(1);
    expect(formationRows(withLived(day({ step: "live" }), T)).filter(r => r.current)).toHaveLength(0);
  });

  it("marks steps ahead of the user unreachable", () => {
    const rows = formationRows(day({ step: "receive" }));
    expect(rows.find(r => r.step === "become")!.reachable).toBe(true);
    expect(rows.find(r => r.step === "receive")!.reachable).toBe(true);
    expect(rows.find(r => r.step === "carry")!.reachable).toBe(false);
    expect(rows.find(r => r.step === "live")!.reachable).toBe(false);
  });

  it("holds no state of its own — it is a pure read", () => {
    const s = full();
    const snapshot = JSON.stringify(s);
    formationRows(s); formationDoneCount(s);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe("resuming from a Home row", () => {
  it("opens the requested step when the user has reached it", () => {
    expect(resumeAt(day({ step: "live" }), "carry")).toBe("carry");
    expect(resumeAt(day({ step: "live" }), "live")).toBe("live");
  });

  it("refuses to skip ahead of where the user actually is", () => {
    expect(resumeAt(day({ step: "receive" }), "live")).toBe("receive");
    expect(resumeAt(day({ step: "receive" }), "carry")).toBe("receive");
  });

  it("falls back to the stored step for anything unrecognised", () => {
    expect(resumeAt(day({ step: "become" }), "nonsense")).toBe("become");
    expect(resumeAt(day({ step: "become" }), undefined)).toBe("become");
    expect(resumeAt(day({ step: "become" }), null)).toBe("become");
  });

  it("never leaves the quiet state by way of a link", () => {
    const lived = withLived(day({ step: "live" }), T);
    // `living` is past every formation step, so any row resolves to itself.
    expect(resumeAt(lived, "receive")).toBe("receive");
    expect(resumeAt(lived, "live")).toBe("live");
  });
});

describe("reviewing an earlier step never skips the rest of the loop", () => {
  // Regression: the screen advanced from `state.step`, not the step being
  // viewed. Reviewing CHOOSE while at LIVE therefore jumped straight to
  // `living`, skipping BECOME and LIVE entirely.
  it("advance() walks from the stored pointer, so callers must not advance on review", () => {
    const atLive = day({ step: "live" });
    expect(advance(atLive, T).step).toBe("living");
    // The screen only advances when the viewed step IS the stored step; the
    // review path saves without advancing, leaving the pointer untouched.
    const reviewed = withCarryTruth(atLive, "Tell the truth, kindly.");
    expect(reviewed.step).toBe("live");
    expect(reviewed.truth).toBe("Tell the truth, kindly.");
  });

  it("keeps every earlier answer intact when a later one is edited", () => {
    let s = withScripture(day(), "p901", "Proverbs 9:10");
    s = withCarryTruth(s, "first truth");
    s = withIdentity(s, "Patient");
    s = withCarryTruth(s, "revised truth");           // reviewed from a later step
    expect(s.identity).toBe("Patient");
    expect(s.scriptureRef).toBe("Proverbs 9:10");
    expect(s.truth).toBe("revised truth");
  });
});

// ── Home's single formation card ─────────────────────────────────────────────

describe("the one Home formation card", () => {
  const full = () => {
    let s = withScripture(day(), "p901", "Proverbs 10:19");
    s = withCarryTruth(s, "Do the hard thing first.");
    s = withIdentity(s, "Disciplined");
    s = advance(advance(advance(s, T), T), T);   // -> live
    return s;
  };

  it("starts as BECOME — the step that now comes first", () => {
    const c = formationSummary(day(), "Proverbs 10:19");
    expect(c.status).toBe("not_started");
    expect(c.label).toBe("BECOME");
    expect(c.title).toBe("Today's Foundation");
    expect(c.detail).toBe("Start with who you need to be today.");
    expect(c.doneCount).toBe(0);
    expect(c.total).toBe(4);
  });

  it("is NOT complete just because RECEIVE was viewed", () => {
    // Opening the flow and backing out records nothing.
    expect(formationSummary(day({ step: "receive" })).status).toBe("not_started");
    // Even completing RECEIVE only moves it to in progress.
    const s = withScripture(day(), "p901", "Proverbs 10:19");
    expect(formationSummary(s).status).toBe("in_progress");
  });

  it("becomes CONTINUE once any step has produced something", () => {
    const c = formationSummary(withScripture(day(), "p901", "Proverbs 10:19"));
    expect(c.status).toBe("in_progress");
    expect(c.label).toBe("CONTINUE");
    expect(c.title).toBe("Today's Foundation");
    expect(c.detail).toBe("Continue where you left off.");
    expect(c.doneCount).toBe(1);
  });

  it("counts progress accurately through the flow", () => {
    let s = day();
    expect(formationSummary(s).doneCount).toBe(0);
    s = withScripture(s, "p901", "Proverbs 10:19");
    expect(formationSummary(s).doneCount).toBe(1);
    s = withCarryTruth(s, "carry this");
    expect(formationSummary(s).doneCount).toBe(2);
    s = withIdentity(s, "Patient");
    expect(formationSummary(s).doneCount).toBe(3);
    expect(formationSummary(s).status).toBe("in_progress");
  });

  it("is complete ONLY after GO LIVE IT", () => {
    const beforeLive = full();
    expect(formationSummary(beforeLive).status).toBe("in_progress");
    expect(formationSummary(beforeLive).doneCount).toBe(3);

    const lived = withLived(beforeLive, T);
    const c = formationSummary(lived);
    expect(c.status).toBe("complete");
    expect(c.doneCount).toBe(4);
    expect(c.label).toBe("TODAY");
  });

  it("stays complete through REFLECT and the quiet state", () => {
    let s = withLived(full(), T);
    expect(formationSummary(s).status).toBe("complete");
    s = startReflection(s);
    expect(formationSummary(s).status).toBe("complete");
    s = withReflection(toReflectionQuestions(s), { grateful: "rest" }, T);
    expect(formationSummary(s).status).toBe("complete");
  });

  it("resets to BECOME on the next calendar day", () => {
    const yesterday = withLived(full(), T);
    const next = hydrate(yesterday, "2026-08-10", T);
    const c = formationSummary(next, "Proverbs 11");
    expect(c.status).toBe("not_started");
    expect(c.label).toBe("BECOME");
    expect(c.doneCount).toBe(0);
  });

  it("reads the same record as the four steps — no second system", () => {
    const s = full();
    expect(formationSummary(s).doneCount).toBe(formationDoneCount(s));
    expect(formationSummary(s).total).toBe(formationRows(s).length);
  });

  it("holds no state of its own", () => {
    const s = full();
    const snapshot = JSON.stringify(s);
    formationSummary(s);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

// ── Two-way paging ───────────────────────────────────────────────────────────

describe("paging backward and forward through reached steps", () => {
  it("blocks forward paging past the furthest unlocked step", () => {
    // Furthest = CHOOSE (idx 1). Viewing CHOOSE cannot page to BECOME.
    expect(canPageForward(1, 1)).toBe(false);
    expect(pagedIndex(1, 1, 1)).toBe(1);
  });

  it("allows forward paging back up to the furthest step", () => {
    // Furthest = LIVE (3), reviewing RECEIVE (0).
    expect(canPageForward(0, 3)).toBe(true);
    expect(pagedIndex(0, 3, 1)).toBe(1);
    expect(pagedIndex(1, 3, 1)).toBe(2);
    expect(pagedIndex(2, 3, 1)).toBe(3);
    expect(pagedIndex(3, 3, 1)).toBe(3);   // clamped at the live edge
  });

  it("does NOT apply the forward lock to backward paging", () => {
    // This is the bug the fix exists for: backward must not be bounded by
    // furthest, only by the start.
    for (const furthest of [0, 1, 2, 3]) {
      expect(canPageBack(Math.min(1, furthest))).toBe(furthest >= 1);
    }
    expect(pagedIndex(3, 3, -1)).toBe(2);
    expect(pagedIndex(2, 3, -1)).toBe(1);
    expect(pagedIndex(1, 3, -1)).toBe(0);
    expect(pagedIndex(0, 3, -1)).toBe(0);  // clamped at the start
  });

  it("walks the full sequence both ways from LIVE", () => {
    const furthest = 3;
    let i = furthest;
    for (const expected of [2, 1, 0, 0]) i = pagedIndex(i, furthest, -1);
    expect(i).toBe(0);
    for (const expected of [1, 2, 3, 3]) i = pagedIndex(i, furthest, 1);
    expect(i).toBe(3);
  });

  it("never lets a swipe raise the furthest step", () => {
    // pagedIndex returns an INDEX only — it has no access to TodayState and
    // therefore cannot unlock anything.
    expect(pagedIndex(0, 0, 1)).toBe(0);
    expect(pagedIndex(1, 1, 1)).toBe(1);
  });

  it("leaves completion data untouched — paging is index maths only", () => {
    let s = withScripture(day(), "p901", "Proverbs 10:19");
    s = withCarryTruth(s, "carry this");
    const snapshot = JSON.stringify(s);
    pagedIndex(1, 1, -1);
    pagedIndex(0, 1, 1);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

// ── Formation the process, Foundation the result ─────────────────────────────

describe("the Home card names the result, not the process", () => {
  const built = () => {
    let s: TodayState = { date: "2026-08-12", step: "receive" };
    s = advance(withScripture(s, "p1", "Proverbs 9:9"));
    s = advance(withCarryTruth(s, "Do the hard thing first."));
    s = advance(withIdentity(s, "Present"));
    return withLived(s, new Date(2026, 7, 12));
  };

  it("reads TODAY / Today's Foundation once the day is established", () => {
    const c = formationSummary(built());
    expect(c.status).toBe("complete");
    expect(c.label).toBe("TODAY");
    expect(c.title).toBe("Today's Foundation");
    expect(c.detail).toBe("You know what matters today.");
  });

  it("starts at BECOME, before any Scripture exists", () => {
    const fresh: TodayState = { date: "2026-08-12", step: "become" };
    const c = formationSummary(fresh, "Proverbs 9:9");
    expect(c.status).toBe("not_started");
    expect(c.label).toBe("BECOME");
    expect(c.title).toBe("Today's Foundation");
  });

  it("returns to BECOME the moment the day is cleared", () => {
    // What the dev reset writes.
    const cleared: TodayState = { date: "2026-08-12", step: "become" };
    const c = formationSummary(cleared, "Proverbs 9:9");
    expect(c.status).toBe("not_started");
    expect(c.doneCount).toBe(0);
    expect(cleared.truth).toBeUndefined();
    expect(cleared.identity).toBeUndefined();
    expect(cleared.actionId).toBeUndefined();
    expect(cleared.livedAt).toBeUndefined();
  });

  it("leaves the four steps named as they always were", () => {
    // FORMATION is the process and keeps its name; only the noun for the
    // day's RESULT changed.
    expect(STEP_ORDER).toEqual(["become", "receive", "carry", "live"]);
  });
});

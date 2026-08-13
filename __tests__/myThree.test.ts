import {
  PRIORITY_COUNT, PRIORITY_MAX_LENGTH, REFLECTION_MAX_LENGTH, CARRY_REASONS,
  dayKey, previousDayKey, makeItem, canSetDay, createDay,
  completedCount, progressLabel, allComplete, hasSetToday,
  withToggled, canEditItem, withEditedText, withDayFinished,
  unfinishedItems, needsYesterdayReview, withReviewed, carriedTexts, prefillFrom,
  summarize, summarizeAll, type DayPriorities,
} from "../lib/myThree";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const THREE = ["Finish the report", "Read 20 pages", "Transfer to savings"];
const day = (over: Partial<DayPriorities> = {}): DayPriorities =>
  ({ ...createDay(THREE, "2026-08-09")!, ...over });

describe("the three-item constraint", () => {
  it("is exactly three, not configurable", () => {
    expect(PRIORITY_COUNT).toBe(3);
    expect(createDay(THREE, "2026-08-09")!.items).toHaveLength(3);
  });

  it("refuses to save unless all three are filled", () => {
    expect(canSetDay(["a", "b", "c"])).toBe(true);
    expect(canSetDay(["a", "b", ""])).toBe(false);
    expect(canSetDay(["a", "b", "   "])).toBe(false);
    expect(canSetDay(["a", "b"])).toBe(false);
    expect(createDay(["a", "b", ""], "2026-08-09")).toBeNull();
  });

  it("trims and caps priority text", () => {
    const item = makeItem("  " + "x".repeat(400) + "  ", 1, "seed");
    expect(item.text.length).toBeLessThanOrEqual(PRIORITY_MAX_LENGTH);
    expect(item.completed).toBe(false);
  });

  it("gives items unique ids", () => {
    const d = createDay(THREE, "2026-08-09")!;
    expect(new Set(d.items.map(i => i.id)).size).toBe(3);
  });
});

describe("progress", () => {
  it("counts 0 through 3", () => {
    let d = day();
    expect(progressLabel(d)).toBe("0/3");
    d = withToggled(d, d.items[0].id);
    expect(progressLabel(d)).toBe("1/3");
    d = withToggled(d, d.items[1].id);
    expect(progressLabel(d)).toBe("2/3");
    d = withToggled(d, d.items[2].id);
    expect(progressLabel(d)).toBe("3/3");
    expect(allComplete(d)).toBe(true);
  });

  it("keeps completedCount in sync as items toggle", () => {
    let d = day();
    d = withToggled(d, d.items[0].id);
    expect(d.completedCount).toBe(1);
    d = withToggled(d, d.items[0].id);
    expect(d.completedCount).toBe(0);
  });

  it("knows whether today has been set", () => {
    expect(hasSetToday(null)).toBe(false);
    expect(hasSetToday(day())).toBe(true);
  });
});

describe("completing and undoing", () => {
  it("stamps a completion time and clears it on undo", () => {
    let d = day();
    const id = d.items[0].id;
    d = withToggled(d, id, new Date(2026, 7, 9, 10));
    expect(d.items[0].completed).toBe(true);
    expect(d.items[0].completedAt).toBeTruthy();

    d = withToggled(d, id);
    expect(d.items[0].completed).toBe(false);
    expect(d.items[0].completedAt).toBeUndefined();
  });

  it("an accidental tap is always reversible", () => {
    let d = day();
    const before = JSON.stringify(d);
    const id = d.items[1].id;
    d = withToggled(withToggled(d, id), id);
    expect(JSON.stringify(d)).toBe(before);
  });

  it("leaves other items untouched", () => {
    let d = day();
    d = withToggled(d, d.items[0].id);
    expect(d.items[1].completed).toBe(false);
    expect(d.items[2].completed).toBe(false);
  });
});

describe("editing", () => {
  it("allows editing an unfinished priority", () => {
    let d = day();
    const id = d.items[0].id;
    expect(canEditItem(d, id)).toBe(true);
    d = withEditedText(d, id, "Something else");
    expect(d.items[0].text).toBe("Something else");
  });

  // Otherwise history would claim they completed something they never wrote.
  it("refuses to rewrite a completed priority", () => {
    let d = day();
    const id = d.items[0].id;
    d = withToggled(d, id);
    expect(canEditItem(d, id)).toBe(false);
    const after = withEditedText(d, id, "Rewritten");
    expect(after.items[0].text).toBe(THREE[0]);
  });

  it("becomes editable again once uncompleted", () => {
    let d = day();
    const id = d.items[0].id;
    d = withToggled(d, id);
    d = withToggled(d, id);
    expect(canEditItem(d, id)).toBe(true);
  });

  it("ignores an empty edit", () => {
    const d = day();
    expect(withEditedText(d, d.items[0].id, "   ").items[0].text).toBe(THREE[0]);
  });
});

describe("finishing the day", () => {
  it("finishing is explicit, not automatic at 3/3", () => {
    let d = day();
    d = withToggled(d, d.items[0].id);
    d = withToggled(d, d.items[1].id);
    d = withToggled(d, d.items[2].id);
    expect(allComplete(d)).toBe(true);
    expect(d.dayCompleted).toBe(false);      // still needs Finish Today
    expect(withDayFinished(d).dayCompleted).toBe(true);
  });

  it("a partial day can still be closed out honestly", () => {
    let d = day();
    d = withToggled(d, d.items[0].id);
    const finished = withDayFinished(d);
    expect(finished.dayCompleted).toBe(true);
    expect(finished.completedCount).toBe(1);
  });

  it("stores an optional reflection, trimmed and capped", () => {
    expect(withDayFinished(day(), "  Woke up early  ").reflection).toBe("Woke up early");
    expect(withDayFinished(day(), "   ").reflection).toBeUndefined();
    expect(withDayFinished(day()).reflection).toBeUndefined();
    expect(withDayFinished(day(), "x".repeat(500)).reflection!.length)
      .toBeLessThanOrEqual(REFLECTION_MAX_LENGTH);
  });
});

describe("local day reset", () => {
  it("keys days by local calendar date", () => {
    expect(dayKey(new Date(2026, 7, 9))).toBe("2026-08-09");
    expect(dayKey(new Date(2026, 11, 25))).toBe("2026-12-25");
  });

  it("does not roll over before local midnight", () => {
    expect(dayKey(new Date(2026, 7, 9, 23, 59))).toBe("2026-08-09");
    expect(dayKey(new Date(2026, 7, 10, 0, 1))).toBe("2026-08-10");
  });

  it("computes the previous day, including across month and year ends", () => {
    expect(previousDayKey(new Date(2026, 7, 10))).toBe("2026-08-09");
    expect(previousDayKey(new Date(2026, 8, 1))).toBe("2026-08-31");
    expect(previousDayKey(new Date(2026, 0, 1))).toBe("2025-12-31");
  });

  it("a new day simply has no document — yesterday is untouched", () => {
    const store: Record<string, DayPriorities> = { "2026-08-09": day() };
    expect(store["2026-08-10"]).toBeUndefined();      // fresh start
    expect(store["2026-08-09"]).toBeDefined();        // history intact
    expect(hasSetToday(store["2026-08-10"] ?? null)).toBe(false);
  });
});

describe("carry forward", () => {
  const partial = (): DayPriorities => {
    let d = day();
    return withToggled(d, d.items[0].id);   // 1 of 3 done
  };

  it("asks about yesterday only when something was left unfinished", () => {
    expect(needsYesterdayReview(null)).toBe(false);
    expect(needsYesterdayReview(partial())).toBe(true);

    let perfect = day();
    perfect.items.forEach(i => { perfect = withToggled(perfect, i.id); });
    expect(needsYesterdayReview(perfect)).toBe(false);
  });

  it("asks once, then never again", () => {
    const reviewed = withReviewed(partial(), "ran_out_of_time", []);
    expect(needsYesterdayReview(reviewed)).toBe(false);
    expect(reviewed.carryForwardData!.reviewed).toBe(true);
  });

  it("records the reason, and works without one", () => {
    expect(withReviewed(partial(), "got_distracted", []).carryForwardData!.reason).toBe("got_distracted");
    expect(withReviewed(partial(), undefined, []).carryForwardData!.reason).toBeUndefined();
  });

  it("offers all seven reasons, including an opt-out", () => {
    expect(CARRY_REASONS).toHaveLength(7);
    expect(CARRY_REASONS.map(r => r.id)).toContain("other");
  });

  it("lists exactly what was left", () => {
    const d = partial();
    expect(unfinishedItems(d)).toHaveLength(2);
    expect(unfinishedItems(d).every(i => !i.completed)).toBe(true);
  });

  // The rule that keeps My 3 deliberate: carrying forward only PREFILLS.
  it("carried items only prefill today's inputs, never auto-consume a slot", () => {
    const y = partial();
    const carriedIds = [y.items[1].id];
    const texts = carriedTexts(y, carriedIds);
    expect(texts).toEqual([THREE[1]]);

    const prefilled = prefillFrom(texts);
    expect(prefilled).toHaveLength(PRIORITY_COUNT);
    expect(prefilled[0]).toBe(THREE[1]);
    expect(prefilled[1]).toBe("");
    // Still not a valid day until the user fills the rest and confirms.
    expect(canSetDay(prefilled)).toBe(false);
  });

  it("letting everything go leaves today entirely blank", () => {
    const prefilled = prefillFrom(carriedTexts(partial(), []));
    expect(prefilled).toEqual(["", "", ""]);
    expect(canSetDay(prefilled)).toBe(false);
  });

  it("never prefills more than three", () => {
    expect(prefillFrom(["a", "b", "c", "d", "e"])).toHaveLength(PRIORITY_COUNT);
  });
});

describe("history", () => {
  it("summarises a day as completed-of-total", () => {
    let d = day();
    d = withToggled(d, d.items[0].id);
    expect(summarize(d)).toEqual({ date: "2026-08-09", completed: 1, total: 3 });
  });

  it("orders history newest first", () => {
    const a = day({ date: "2026-08-07" });
    const b = day({ date: "2026-08-09" });
    const c = day({ date: "2026-08-08" });
    expect(summarizeAll([a, b, c]).map(s => s.date))
      .toEqual(["2026-08-09", "2026-08-08", "2026-08-07"]);
  });

  it("is swept on account deletion", () => {
    expect(USER_SUBCOLLECTIONS).toContain("dailyPriorities");
  });
});

describe("solo only", () => {
  it("a day carries no partner, assignee, or shared field", () => {
    const json = JSON.stringify(day());
    for (const banned of ["partner", "couple", "assignee", "sharedWith", "partnerUid", "coupleId"]) {
      expect(json.toLowerCase()).not.toContain(banned.toLowerCase());
    }
  });

  it("reason labels never blame or invoke anyone else", () => {
    const all = CARRY_REASONS.map(r => r.label).join(" ").toLowerCase();
    expect(all).not.toContain("failed");
    expect(all).not.toContain("partner");
  });
});

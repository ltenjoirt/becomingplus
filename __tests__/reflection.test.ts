import {
  reflectionAvailability, minutesOfDay, draftFrom, canSubmit, withReflection,
  reflectionHistory, REFLECT_PROMPTS, REFLECT_COPY,
} from "../lib/reflection";
import { isFlowComplete, isReflectionComplete } from "../lib/todayFlow";
import { summariseStreak } from "../lib/identityStreak";
import { monthGrid } from "../lib/streakCalendar";

/**
 * The evening reflection.
 *
 * The property this file exists for: reflection is tracked ALONGSIDE the
 * streak, never as a condition of it. Everything else here is ordinary
 * behaviour; that one is the thing a future change is most likely to break,
 * because the two used to be the same step.
 */

const DATE = "2026-08-29";
const lived = (over: Record<string, unknown> = {}) => ({
  date: DATE, step: "living", identity: "Patient",
  livedAt: `${DATE}T09:00:00Z`, ...over,
}) as never;

describe("when reflection opens", () => {
  it("stays shut until the morning flow is finished", () => {
    const notYet = reflectionAvailability({
      state: { date: DATE, step: "become", identity: "Patient" } as never,
      reflectionTime: "20:30", minutesNow: 22 * 60,
    });
    expect(notYet.state).toBe("not-yet");
  });

  it("waits for the hour chosen in Settings", () => {
    const before = reflectionAvailability({
      state: lived(), reflectionTime: "20:30", minutesNow: 20 * 60 + 29,
    });
    expect(before.state).toBe("waiting");
    expect(before).toMatchObject({ label: "Come back tonight" });
  });

  it("opens exactly at that hour", () => {
    const at = reflectionAvailability({
      state: lived(), reflectionTime: "20:30", minutesNow: 20 * 60 + 30,
    });
    expect(at.state).toBe("ready");
    expect(at).toMatchObject({ label: "Reflect on today" });
  });

  it("reports itself done once written, and stays reopenable", () => {
    const done = reflectionAvailability({
      state: lived({ reflection: { reflectionCompleted: true, completedAt: "x" } }),
      reflectionTime: "20:30", minutesNow: 21 * 60,
    });
    expect(done.state).toBe("done");
    expect(done).toMatchObject({ label: "Reflection complete." });
  });

  it("reads minutes from a passed-in clock, never its own", () => {
    expect(minutesOfDay(new Date(2026, 7, 29, 20, 30))).toBe(1230);
    expect(minutesOfDay(new Date(2026, 7, 29, 0, 0))).toBe(0);
  });
});

describe("the three prompts", () => {
  it("asks exactly what the brief asked", () => {
    expect(REFLECT_PROMPTS.map(p => p.question)).toEqual([
      "Did you live the way you said you would?",
      "What stood out today?",
      "What do you want to carry into tomorrow?",
    ]);
  });

  it("names the identity that was practised", () => {
    expect(REFLECT_COPY.identity("Patient")).toBe("Today I practiced: Patient");
  });

  it("needs the first answer, and only the first", () => {
    expect(canSubmit({})).toBe(false);
    expect(canSubmit({ memorableMoment: "something" })).toBe(false);
    expect(canSubmit({ didLiveItAnswer: "mostly" })).toBe(true);
  });
});

describe("saving and reopening", () => {
  it("writes the answers onto the day it is about", () => {
    const next = withReflection(lived(), {
      didLiveItAnswer: "yes", memorableMoment: "a call", carryIntoTomorrow: "patience",
    }, new Date(2026, 7, 29, 21, 0));
    expect(next.reflection).toMatchObject({
      didLiveItAnswer: "yes", memorableMoment: "a call",
      carryIntoTomorrow: "patience", reflectionCompleted: true,
    });
    expect(isReflectionComplete(next)).toBe(true);
  });

  it("never touches the field the streak reads", () => {
    // THE rule. Saving a reflection must not add or remove a streak day.
    const before = lived();
    const after = withReflection(before, { didLiveItAnswer: "yes" }, new Date());
    expect(after.livedAt).toBe((before as never as { livedAt: string }).livedAt);
    expect(after.step).toBe((before as never as { step: string }).step);
    expect(isFlowComplete(after)).toBe(isFlowComplete(before));
  });

  it("reopens as an editable draft rather than a blank form", () => {
    const saved = withReflection(lived(), {
      didLiveItAnswer: "mostly", memorableMoment: "the walk",
    }, new Date());
    const draft = draftFrom(saved);
    expect(draft.didLiveItAnswer).toBe("mostly");
    expect(draft.memorableMoment).toBe("the walk");
  });

  it("keeps the original timestamp when edited later", () => {
    const first = withReflection(lived(), { didLiveItAnswer: "yes" }, new Date(2026, 7, 29, 21, 0));
    const edited = withReflection(first, { didLiveItAnswer: "not_really" }, new Date(2026, 7, 29, 23, 0));
    expect(edited.reflection!.completedAt).toBe(first.reflection!.completedAt);
    expect(edited.reflection!.didLiveItAnswer).toBe("not_really");
  });

  it("drops blank answers rather than storing empty strings", () => {
    const next = withReflection(lived(), {
      didLiveItAnswer: "yes", memorableMoment: "   ", carryIntoTomorrow: "",
    }, new Date());
    expect(next.reflection!.memorableMoment).toBeUndefined();
    expect(next.reflection!.carryIntoTomorrow).toBeUndefined();
  });

  it("lists past reflections newest first, for history", () => {
    const days = [
      lived({ date: "2026-08-27", reflection: { reflectionCompleted: true, completedAt: "a" } }),
      lived({ date: "2026-08-29", reflection: { reflectionCompleted: true, completedAt: "b" } }),
      lived({ date: "2026-08-28" }),   // lived, not reflected
    ];
    expect(reflectionHistory(days).map(d => d.date)).toEqual(["2026-08-29", "2026-08-27"]);
  });
});

describe("reflection never gates the streak", () => {
  const day = (date: string, reflected: boolean) => ({
    date, step: "living", identity: "Patient", livedAt: `${date}T09:00:00Z`,
    ...(reflected ? { reflection: { reflectionCompleted: true, completedAt: "x" } } : {}),
  }) as never;

  it("counts a day that was lived but not reflected on", () => {
    const days = [day("2026-08-26", false), day("2026-08-27", false), day("2026-08-28", false)];
    const streak = summariseStreak(days.filter(isFlowComplete).map(d => (d as never as { date: string }).date), "2026-08-28");
    expect(streak.current).toBe(3);
  });

  it("gives a reflected day no extra streak credit", () => {
    const withR    = [day("2026-08-27", true),  day("2026-08-28", true)];
    const withoutR = [day("2026-08-27", false), day("2026-08-28", false)];
    const count = (ds: never[]) =>
      summariseStreak(ds.filter(isFlowComplete).map(d => (d as never as { date: string }).date), "2026-08-28").current;
    expect(count(withR)).toBe(count(withoutR));
  });

  it("marks the grid square without changing whether it filled", () => {
    const completed = ["2026-08-27", "2026-08-28"];
    const grid = monthGrid(completed, "2026-08-29", 0, ["2026-08-28"]);
    const cells = grid.cells.filter((c): c is Extract<typeof c, { kind: "day" }> => c.kind === "day");
    const a = cells.find(c => c.key === "2026-08-27")!;
    const b = cells.find(c => c.key === "2026-08-28")!;
    // Both complete; only one carries the marker.
    expect([a.state, b.state]).toEqual(["complete", "complete"]);
    expect([a.reflected, b.reflected]).toEqual([false, true]);
  });

  it("cannot make an unlived day count by reflecting on it", () => {
    const grid = monthGrid([], "2026-08-29", 0, ["2026-08-27"]);
    const cell = grid.cells.find(
      (c): c is Extract<typeof c, { kind: "day" }> => c.kind === "day" && c.key === "2026-08-27")!;
    expect(cell.state).toBe("missed");
    expect(grid.completed).toBe(0);
  });
});

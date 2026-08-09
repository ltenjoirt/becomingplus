import { FAITH_JOURNEYS } from "../lib/faithJourneyContent";
import {
  faithTrackFor, getFaithJourney, faithJourneyForStatus, totalDays,
  daysDone, currentDayNumber, currentDay, isFaithJourneyComplete,
  faithProgressPercent, emptyFaithProgress, withDayCompleted,
} from "../lib/faithJourneyService";

describe("faith journey content", () => {
  it("has a journey per status with sequential days and required fields", () => {
    for (const track of ["single", "dating", "engaged"] as const) {
      const j = FAITH_JOURNEYS[track];
      expect(j.track).toBe(track);
      expect(j.days.length).toBeGreaterThanOrEqual(5);
      j.days.forEach((d, i) => {
        expect(d.day).toBe(i + 1);
        for (const f of [d.title, d.verse, d.devotional, d.reflection, d.prayer]) {
          expect(typeof f).toBe("string");
          expect(f.length).toBeGreaterThan(0);
        }
      });
    }
  });
  it("titles match their flagship names", () => {
    expect(FAITH_JOURNEYS.single.title).toBe("Becoming Ready");
    expect(FAITH_JOURNEYS.dating.title).toBe("Preparing for Marriage");
  });
});

describe("track resolution", () => {
  it("maps status to a track, defaulting unknown to single", () => {
    expect(faithTrackFor("single")).toBe("single");
    expect(faithTrackFor("dating")).toBe("dating");
    expect(faithTrackFor("engaged")).toBe("engaged");
    expect(faithTrackFor("other" as any)).toBe("single");
    expect(faithJourneyForStatus("dating").title).toBe("Preparing for Marriage");
    expect(getFaithJourney("engaged").track).toBe("engaged");
  });
});

describe("progress logic (solo — nothing waits on a second person)", () => {
  const j = getFaithJourney("single");
  const total = totalDays(j);

  it("counts only the user's own completed days", () => {
    expect(daysDone({ track: "single", daysDone: 3 })).toBe(3);
    expect(daysDone(emptyFaithProgress("single"))).toBe(0);
  });

  it("current day is the next unfinished day, clamped to length", () => {
    expect(currentDayNumber(emptyFaithProgress("single"), j)).toBe(1);
    expect(currentDayNumber({ track: "single", daysDone: 2 }, j)).toBe(3);
    expect(currentDayNumber({ track: "single", daysDone: total }, j)).toBe(total);
    expect(currentDay(emptyFaithProgress("single"), j).day).toBe(1);
  });

  it("completion + percent", () => {
    expect(isFaithJourneyComplete({ track: "single", daysDone: total }, j)).toBe(true);
    expect(isFaithJourneyComplete(emptyFaithProgress("single"), j)).toBe(false);
    expect(faithProgressPercent(emptyFaithProgress("single"), j)).toBe(0);
    expect(faithProgressPercent({ track: "single", daysDone: total }, j)).toBe(100);
  });

  it("withDayCompleted advances immediately and never exceeds the length", () => {
    let p = emptyFaithProgress("single");
    p = withDayCompleted(p, j);
    expect(p.daysDone).toBe(1);
    // a single user completing a day must move the journey forward on its own
    expect(currentDayNumber(p, j)).toBe(2);
    // cap
    expect(withDayCompleted({ track: "single", daysDone: total }, j).daysDone).toBe(total);
  });
});

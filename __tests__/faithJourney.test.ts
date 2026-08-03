import { FAITH_JOURNEYS } from "../lib/faithJourneyContent";
import {
  faithTrackFor, getFaithJourney, faithJourneyForStatus, totalDays,
  sharedDaysDone, currentDayNumber, currentDay, isFaithJourneyComplete,
  faithProgressPercent, myDayDone, emptyFaithProgress, withDayCompleted,
} from "../lib/faithJourneyService";

describe("faith journey content", () => {
  it("has a journey per status with sequential days and required fields", () => {
    for (const track of ["dating", "engaged", "married"] as const) {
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
  it("dating/married titles match their flagship names", () => {
    expect(FAITH_JOURNEYS.dating.title).toBe("Preparing for Marriage");
    expect(FAITH_JOURNEYS.married.title).toBe("Marriage Foundations");
  });
});

describe("track resolution", () => {
  it("maps status to a track, defaulting unknown to married", () => {
    expect(faithTrackFor("dating")).toBe("dating");
    expect(faithTrackFor("engaged")).toBe("engaged");
    expect(faithTrackFor("married")).toBe("married");
    expect(faithTrackFor("other" as any)).toBe("married");
    expect(faithJourneyForStatus("dating").title).toBe("Preparing for Marriage");
    expect(getFaithJourney("engaged").track).toBe("engaged");
  });
});

describe("progress logic", () => {
  const j = getFaithJourney("married");
  const total = totalDays(j);

  it("shared progress is the min of both partners", () => {
    expect(sharedDaysDone({ track: "married", p1Done: 3, p2Done: 1 })).toBe(1);
    expect(sharedDaysDone({ track: "married", p1Done: 0, p2Done: 0 })).toBe(0);
  });

  it("current day is the next both-not-done day, clamped to length", () => {
    expect(currentDayNumber(emptyFaithProgress("married"), j)).toBe(1);
    expect(currentDayNumber({ track: "married", p1Done: 2, p2Done: 2 }, j)).toBe(3);
    expect(currentDayNumber({ track: "married", p1Done: total, p2Done: total }, j)).toBe(total);
    expect(currentDay(emptyFaithProgress("married"), j).day).toBe(1);
  });

  it("myDayDone reflects being ahead / waiting on partner", () => {
    // p1 finished day 1, p2 hasn't → p1 waiting, p2 not done
    const p = { track: "married" as const, p1Done: 1, p2Done: 0 };
    expect(myDayDone(p, true)).toBe(true);
    expect(myDayDone(p, false)).toBe(false);
  });

  it("completion + percent", () => {
    expect(isFaithJourneyComplete({ track: "married", p1Done: total, p2Done: total }, j)).toBe(true);
    expect(isFaithJourneyComplete(emptyFaithProgress("married"), j)).toBe(false);
    expect(faithProgressPercent({ track: "married", p1Done: total, p2Done: 0 }, j)).toBe(0);
    expect(faithProgressPercent({ track: "married", p1Done: total, p2Done: total }, j)).toBe(100);
  });

  it("withDayCompleted advances one partner and never exceeds the length", () => {
    let p = emptyFaithProgress("married");
    p = withDayCompleted(p, true, j);
    expect(p.p1Done).toBe(1);
    expect(p.p2Done).toBe(0);
    // cap
    const capped = withDayCompleted({ track: "married", p1Done: total, p2Done: 0 }, true, j);
    expect(capped.p1Done).toBe(total);
  });
});

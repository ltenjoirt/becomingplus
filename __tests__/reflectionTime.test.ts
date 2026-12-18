import fs from "fs";
import path from "path";
import {
  DEFAULT_REFLECTION_TIME, parseReflectionTime, reflectionTimeOrDefault,
  formatReflectionTime, toReflectionTime, reflectionMomentOn,
  isReflectionTimeReached, nextReflectionBoundary,
  reflectionCardState, REFLECTION_CARD_COPY,
} from "../lib/reflectionTime";
import { enterReflection, withEveningReflection, withLived, withScripture,
  withTruth, withIdentity, advance, formationSummary, type TodayState } from "../lib/todayFlow";

// ─────────────────────────────────────────────────────────────────────────────
// Reflect Tonight.
//
// The second half of the loop, made available at a time the user picks. The
// property that matters most: availability is COMPUTED, never scheduled — so
// opening the app hours after the moment shows the card, because there was no
// event to miss.
//
// And the one that matters second-most: a finished Foundation is not a finished
// Reflection. They are separate facts and must never collapse into one.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const at = (h: number, m: number) => new Date(2026, 7, 12, h, m, 0, 0);

describe("the chosen time", () => {
  it("defaults to 8:30 PM", () => {
    expect(DEFAULT_REFLECTION_TIME).toBe("20:30");
    expect(formatReflectionTime(DEFAULT_REFLECTION_TIME)).toBe("8:30 PM");
  });

  it("parses and formats around noon and midnight correctly", () => {
    expect(formatReflectionTime("00:00")).toBe("12:00 AM");
    expect(formatReflectionTime("12:00")).toBe("12:00 PM");
    expect(formatReflectionTime("13:05")).toBe("1:05 PM");
    expect(formatReflectionTime("09:07")).toBe("9:07 AM");
  });

  it("round-trips a picked time", () => {
    expect(toReflectionTime(20, 30)).toBe("20:30");
    expect(toReflectionTime(7, 5)).toBe("07:05");
    expect(parseReflectionTime(toReflectionTime(22, 15))).toEqual({ hour: 22, minute: 15 });
  });

  it("falls back rather than ever returning nothing", () => {
    for (const bad of [null, undefined, "", "nope", "25:00", "12:99", "8:30 PM"]) {
      expect(parseReflectionTime(bad as never)).toBeNull();
      expect(reflectionTimeOrDefault(bad as never)).toEqual({ hour: 20, minute: 30 });
    }
  });

  it("is a wall-clock time, not an instant", () => {
    // Stored as HH:MM so a person's evening stays their evening when they travel.
    const src = code("lib/reflectionTime.ts");
    expect(src).not.toMatch(/getTimezoneOffset|toISOString|UTC/);
  });
});

describe("availability is computed, not scheduled", () => {
  const time = "20:30";

  it("is not reached a minute before", () => {
    expect(isReflectionTimeReached(time, at(20, 29))).toBe(false);
  });

  it("is reached exactly on the minute", () => {
    expect(isReflectionTimeReached(time, at(20, 30))).toBe(true);
  });

  it("stays reached later in the evening", () => {
    expect(isReflectionTimeReached(time, at(22, 0))).toBe(true);
    expect(isReflectionTimeReached(time, at(23, 59))).toBe(true);
  });

  it("is correct when the app opens hours late", () => {
    // The whole point: no event was missed, so nothing has to catch up.
    expect(isReflectionTimeReached(time, at(22, 15))).toBe(true);
  });

  it("resets with the calendar day", () => {
    expect(isReflectionTimeReached(time, new Date(2026, 7, 13, 9, 0))).toBe(false);
  });

  it("schedules its next change at the moment, then at midnight", () => {
    expect(nextReflectionBoundary(time, at(9, 0))).toEqual(at(20, 30));
    expect(nextReflectionBoundary(time, at(21, 0)))
      .toEqual(new Date(2026, 7, 13, 0, 0, 0, 0));
  });

  it("builds today's moment from the local date", () => {
    expect(reflectionMomentOn(at(9, 0), "07:15")).toEqual(at(7, 15));
  });
});

describe("what the card shows", () => {
  it("is hidden before the time — the day is not over", () => {
    expect(reflectionCardState({
      timeReached: false, foundationComplete: true, reflectionComplete: false,
    })).toBe("hidden");
  });

  it("invites reflection once the time arrives and a Foundation exists", () => {
    expect(reflectionCardState({
      timeReached: true, foundationComplete: true, reflectionComplete: false,
    })).toBe("reflect");
    expect(REFLECTION_CARD_COPY.reflect.title).toBe("Reflect Tonight");
    expect(REFLECTION_CARD_COPY.reflect.subtitle).toBe("How did today go?");
  });

  it("offers a lighter Look Back when no Foundation was built", () => {
    expect(reflectionCardState({
      timeReached: true, foundationComplete: false, reflectionComplete: false,
    })).toBe("lookBack");
    expect(REFLECTION_CARD_COPY.lookBack.title).toBe("Look Back");
  });

  it("stays visible once complete, as evidence the loop closed", () => {
    expect(reflectionCardState({
      timeReached: true, foundationComplete: true, reflectionComplete: true,
    })).toBe("complete");
    expect(REFLECTION_CARD_COPY.complete.title).toBe("Today's Reflection");
    expect(REFLECTION_CARD_COPY.complete.subtitle).toBe("You looked back honestly.");
  });

  it("shows the completed card even if the time has not arrived", () => {
    // Reflecting early is not a reason to hide the evidence.
    expect(reflectionCardState({
      timeReached: false, foundationComplete: true, reflectionComplete: true,
    })).toBe("complete");
  });
});

describe("Foundation and Reflection are separate facts", () => {
  const built = (): TodayState => {
    let s: TodayState = { date: "2026-08-12", step: "receive" };
    s = advance(withScripture(s, "p1", "Proverbs 9:9"));
    s = advance(withTruth(s, "Do the hard thing first."));
    s = advance(withIdentity(s, "Present"));
    return withLived(s, at(9, 0));
  };

  it("a complete Foundation does not imply a complete Reflection", () => {
    const s = built();
    expect(formationSummary(s).status).toBe("complete");
    expect(s.reflection?.reflectionCompleted).toBeUndefined();
    expect(reflectionCardState({
      timeReached: true,
      foundationComplete: formationSummary(s).status === "complete",
      reflectionComplete: !!s.reflection?.reflectionCompleted,
    })).toBe("reflect");
  });

  it("both are true only after the reflection is finished", () => {
    const s = withEveningReflection(built(), { didLiveItAnswer: "yes" }, at(21, 0));
    expect(formationSummary(s).status).toBe("complete");
    expect(s.reflection?.reflectionCompleted).toBe(true);
  });

  it("the Today card reads them as two separate values", () => {
    const home = code("app/(tabs)/home.tsx");
    expect(home).toMatch(/foundationComplete: formation\.status === "complete"/);
    expect(home).toMatch(/reflectionComplete: !!today\.reflection\?\.reflectionCompleted/);
  });
});

describe("entering reflection", () => {
  const lived = (): TodayState => {
    let s: TodayState = { date: "2026-08-12", step: "receive" };
    s = advance(withScripture(s, "p1", "Proverbs 9:9"));
    s = advance(withTruth(s, "A truth"));
    s = advance(withIdentity(s, "Present"));
    return withLived(s, at(9, 0));
  };

  it("shows the recap first when there is a Foundation to recall", () => {
    expect(enterReflection(lived()).step).toBe("reflect_review");
  });

  it("goes straight to the questions when there is not", () => {
    // No truth, identity or action — showing empty rows would invent a day.
    expect(enterReflection({ date: "2026-08-12", step: "receive" }).step).toBe("reflect_write");
  });

  it("never disturbs a day that is already finished", () => {
    const done = withEveningReflection(lived(), { didLiveItAnswer: "yes" }, at(21, 0));
    expect(enterReflection(done).step).toBe("complete");
  });

  it("reuses the existing Evening Reflection rather than a second system", () => {
    const today = code("app/today.tsx");
    expect(today).toContain("<EveningReflection");
    expect(today).toMatch(/enterReflection\(state\)/);
    // The card routes into the existing screen.
    expect(code("app/(tabs)/home.tsx")).toContain("/today?reflect=1");
  });

  it("never opens itself over the user", () => {
    // A card and a notification, not a popup. Launching the app must not force
    // reflection open — the only way in from the root layout is the user
    // deliberately tapping the evening notification.
    // Reflection is its own route now rather than a param on /today.
    const layout = code("app/_layout.tsx");
    const opens = layout.match(/pathname: "\/reflect"/g) ?? [];
    expect(opens.length).toBe(1);
    expect(layout).toMatch(
      /if \(data\.type === "reflection_reminder"\)[\s\S]{0,200}pathname: "\/reflect"/,
    );
  });

  it("schedules the nudge for the time the user picked", () => {
    // The reminder is driven by the stored preference, not a fixed hour, and
    // reschedules when that preference changes.
    expect(code("app/_layout.tsx")).toMatch(
      /useReflectionReminder\(\{[\s\S]{0,120}reflectionTime: user\?\.reflectionTime/,
    );
    const hook = read("lib/useReflectionReminder.ts");
    expect(hook).toContain("reflectionTimeOrDefault(o.reflectionTime)");
    // Turning notifications off cancels rather than reschedules.
    expect(hook).toMatch(/if \(!enabled\) \{\s*\n\s*cancelReflectionReminder\(\)/);
  });
});

describe("the preference", () => {
  it("is stored on the local-first profile, with no account required", () => {
    const ctx = read("context/UserContext.tsx");
    expect(ctx).toContain("reflectionTime?:");
    expect(ctx).toMatch(/const setReflectionTime = \(time: string\) => \{/);
    // Written through the same local save path as every other preference.
    expect(ctx).toMatch(/save\(next, onboardingCompleteRef\.current\)/);
  });

  it("is asked for during onboarding and can be skipped", () => {
    const src = code("app/onboarding.tsx");
    expect(src).toContain("REFLECTION_TIME_COPY.title");
    expect(src).toContain("REFLECTION_TIME_COPY.skip");
    // Skipping keeps the default rather than disabling it.
    expect(src).toMatch(/reflectionTime: reflectTime/);
  });

  it("is changeable from Settings", () => {
    const s = read("app/settings.tsx");
    // Sentence case since the Settings rewrite; still the same row, still
    // showing the current time and still writing through setReflectionTime.
    expect(s).toContain("Daily reflection");
    expect(s).toContain("formatReflectionTime(user?.reflectionTime)");
    expect(s).toContain("setReflectionTime(");
  });

  it("adds no native dependency", () => {
    // The picker was already installed.
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.dependencies["@react-native-community/datetimepicker"]).toBeTruthy();
  });
});

describe("the dev tools drive the real state", () => {
  const dev = () => read("components/dev/DevTestingSection.tsx");

  it("offers every reflection-time tool", () => {
    for (const label of [
      "Set Reflection Time to Now", "Set Reflection Time + 1 Minute",
      "Force Reflect Tonight Available", "Force Reflect Tonight Complete",
      "Reset Today's Reflection", "View Reflection Schedule State",
    ]) {
      expect({ label, present: dev().includes(label) }).toEqual({ label, present: true });
    }
  });

  it("reports every value the schedule depends on", () => {
    for (const row of [
      "Device time", "App date", "Configured reflectionTime",
      "foundationCompleted", "reflectionAvailable", "reflectionCompleted",
      "Expected card state",
    ]) {
      expect({ row, present: dev().includes(row) }).toEqual({ row, present: true });
    }
  });

  it("goes through the real preference and the real day record", () => {
    expect(dev()).toContain("setReflectionTime(");
    expect(dev()).toContain("withEveningReflection(state");
  });
});

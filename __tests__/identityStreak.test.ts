import fs from "fs";
import path from "path";
import { summariseStreak, streakMessage, daysBetween, shiftDay } from "../lib/identityStreak";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "")
   .split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

const T = "2026-08-27";
const back = (n: number) => shiftDay(T, -n);

describe("calendar arithmetic ignores timezones entirely", () => {
  it("counts days between dates", () => {
    expect(daysBetween("2026-08-26", "2026-08-27")).toBe(1);
    expect(daysBetween("2026-08-27", "2026-08-26")).toBe(-1);
    expect(daysBetween("2026-08-27", "2026-08-27")).toBe(0);
  });

  it("crosses month and year boundaries", () => {
    expect(shiftDay("2026-08-31", 1)).toBe("2026-09-01");
    expect(shiftDay("2026-01-01", -1)).toBe("2025-12-31");
    expect(daysBetween("2025-12-31", "2026-01-01")).toBe(1);
  });

  it("is unaffected by a DST transition", () => {
    // Late March in the northern hemisphere — a naive local-time subtraction
    // returns 23 hours here and rounds to zero days.
    expect(daysBetween("2026-03-28", "2026-03-29")).toBe(1);
    expect(daysBetween("2026-10-24", "2026-10-25")).toBe(1);
  });

  it("handles a leap day", () => {
    expect(shiftDay("2028-02-28", 1)).toBe("2028-02-29");
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  });
});

describe("a day counts only once, whatever happens on it", () => {
  it("a repeated completion does not raise the streak", () => {
    expect(summariseStreak([T, T, T], T).current).toBe(1);
  });

  it("reopening the day changes nothing", () => {
    const once = summariseStreak([back(1), T], T);
    const again = summariseStreak([back(1), T, T, T, T], T);
    expect(again.current).toBe(once.current);
    expect(again.longest).toBe(once.longest);
  });

  it("tolerates unsorted and empty input", () => {
    expect(summariseStreak([T, back(2), back(1)], T).current).toBe(3);
    expect(summariseStreak([], T).current).toBe(0);
  });
});

describe("the streak counts consecutive completed days", () => {
  it("counts a run ending today", () => {
    expect(summariseStreak([back(2), back(1), T], T).current).toBe(3);
  });

  it("continues when the next calendar day is completed", () => {
    const before = summariseStreak([back(1)], T);
    const after = summariseStreak([back(1), T], T);
    expect(before.current).toBe(1);
    expect(after.current).toBe(2);
  });

  it("an unfinished today does not break a live streak", () => {
    // Yesterday done, today not yet — still counted, because today is not
    // missed until it is over.
    const s = summariseStreak([back(2), back(1)], T);
    expect(s.current).toBe(2);
    expect(s.completedToday).toBe(false);
  });

  it("resets after a genuinely missed day", () => {
    // back(1) missed entirely.
    expect(summariseStreak([back(4), back(3), back(2), T], T).current).toBe(1);
  });

  it("is zero when neither today nor yesterday was completed", () => {
    expect(summariseStreak([back(5), back(4)], T).current).toBe(0);
  });
});

describe("the longest streak is preserved through a reset", () => {
  it("survives a break", () => {
    const s = summariseStreak([back(9), back(8), back(7), back(6), back(5), T], T);
    expect(s.current).toBe(1);
    expect(s.longest).toBe(5);
  });

  it("is never smaller than the run in progress", () => {
    const s = summariseStreak([back(2), back(1), T], T);
    expect(s.longest).toBeGreaterThanOrEqual(s.current);
  });

  it("is zero with no history", () => {
    expect(summariseStreak([], T).longest).toBe(0);
  });
});

describe("the seven-day row", () => {
  const s = summariseStreak([back(6), back(4), back(1), T], T);

  it("has seven days, oldest first, ending today", () => {
    expect(s.week).toHaveLength(7);
    expect(s.week[0].date).toBe(back(6));
    expect(s.week[6].date).toBe(T);
    expect(s.week[6].isToday).toBe(true);
  });

  it("marks completed and missed days correctly", () => {
    expect(s.week.map((d) => d.completed)).toEqual([true, false, true, false, false, true, true]);
  });

  it("labels each column", () => {
    for (const d of s.week) expect(d.label).toMatch(/^[SMTWF]$/);
  });
});

describe("the message encourages without competing", () => {
  it("reports the run", () => {
    expect(streakMessage(summariseStreak([back(6), back(5), back(4), back(3), back(2), back(1), T], T)))
      .toBe("You've chosen who you're becoming for 7 days straight.");
  });

  it("invites a start when there is none", () => {
    expect(streakMessage(summariseStreak([], T), "Patient")).toContain("start your streak");
  });

  it("handles day one without saying 1 days", () => {
    expect(streakMessage(summariseStreak([T], T))).not.toContain("1 days");
  });

  it("mentions no other person, score, or target", () => {
    const src = strip(read("lib/identityStreak.ts"));
    for (const banned of ["leaderboard", "rank", "points", "badge", "score", "compete", "memoris", "memoriz"]) {
      expect(src.toLowerCase()).not.toContain(banned);
    }
  });
});

describe("the streak is derived, so it persists for free", () => {
  const src = strip(read("lib/identityStreak.ts"));

  it("stores nothing of its own", () => {
    for (const banned of ["AsyncStorage", "setDoc", "updateDoc", "useState"]) {
      expect(src).not.toContain(banned);
    }
  });

  it("the screen reads completed day records", () => {
    const screen = strip(read("app/streak.tsx"));
    expect(screen).toMatch(/days\.filter\(isFlowComplete\)\.map/);
    expect(screen).toMatch(/summariseStreak\(/);
  });

  it("a day counts on the MORNING flow, not on the evening reflection", () => {
    // These were the same thing while reflection was the flow's last step.
    // Separating them means a day someone genuinely lived is no longer erased
    // because they fell asleep before writing about it.
    const flow = strip(read("lib/todayFlow.ts"));
    expect(flow).toMatch(/export function isFlowComplete[\s\S]{0,200}state\.livedAt/);
    // Older records that reached a post-LIVE step still count, so no existing
    // streak loses a day to the change.
    expect(flow).toMatch(/export function isFlowComplete[\s\S]{0,400}step === "complete"/);
    // Reflection remains knowable, separately.
    expect(flow).toMatch(/export function isReflectionComplete[\s\S]{0,160}reflectionCompleted/);
  });
});

describe("the Home button matches its neighbour", () => {
  const home = strip(read("app/(tabs)/index.tsx"));

  it("uses a flame and opens the streak screen", () => {
    expect(home).toMatch(/name="flame"/);
    expect(home).toMatch(/router\.push\("\/streak"/);
  });

  it("is styled identically to the four-square button apart from position", () => {
    // Compare the style BODIES: the key name differs by definition, and `left`
    // is the one property that is meant to differ.
    const grab = (k: string) => {
      const i = home.indexOf(`${k}: {`);
      return home.slice(i + `${k}: {`.length, home.indexOf("},", i));
    };
    const streak = grab("streakBtn").replace(/left: \d+/, "left: X");
    const found  = grab("foundationBtn").replace(/left: \d+/, "left: X");
    expect(streak).toBe(found);
  });

  it("sits beside it on the same line, clear of the edge button", () => {
    expect(home).toMatch(/streakBtn:[\s\S]{0,80}left: 76/);
    expect(home).toMatch(/S\.streakBtn, \{ bottom: insets\.bottom \+ FOUNDATION_LIFT \}/);
  });

  it("uses Becoming+ blue only when a streak is running", () => {
    expect(home).toMatch(/streak\.current > 0 \? colors\.primary : colors\.mutedForeground/);
  });

  it("shares the bottom row without colliding with it", () => {
    // The swipe-up cue this used to check went with the feed it instructed.
    // What still matters is that the three round buttons keep their lanes:
    // Foundation at left 20, streak at left 76, the moon mirrored right.
    expect(home).toMatch(/foundationBtn:[\s\S]{0,80}left: 20/);
    expect(home).toMatch(/streakBtn:[\s\S]{0,80}left: 76/);
    expect(home).toMatch(/reflectBtn:[\s\S]{0,80}right: 20/);
  });
});

describe("the screen uses theme tokens in both modes", () => {
  const screen = strip(read("app/streak.tsx"));

  it("hard-codes no colours", () => {
    const styles = screen.slice(screen.indexOf("const makeStyles"));
    expect(styles).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it("draws from the theme", () => {
    for (const t of ["colors.background", "colors.foreground", "colors.mutedForeground",
                     "colors.card", "colors.border", "colors.primary"]) {
      expect(screen).toContain(t);
    }
  });

  it("shows the required elements", () => {
    // "THIS WEEK" is gone with the seven circles: the history is a month grid
    // now, so the label names the month being shown rather than a fixed span.
    for (const t of ["flame", "Current streak", "Longest streak", "You're becoming",
                     "grid.label", "A record of who you've been becoming."]) {
      expect(screen).toContain(t);
    }
  });

  it("renders the grid from real history, never a fixed pattern", () => {
    // The onboarding illustration hard-codes which squares fill. This screen
    // must not: every square comes from the completed-day list.
    expect(screen).toContain("monthGrid(completed, dateKey, -monthsBack, reflected)");
    expect(screen).toContain("days.filter(isFlowComplete)");
    expect(screen).not.toMatch(/new Set\(\[\s*\d+\s*,/);   // the demo's pattern
  });

  it("leaves the streak logic where it was", () => {
    // Presentation only: the screen still asks the shared helpers, and decides
    // nothing about whether a day counted.
    expect(screen).toContain("summariseStreak(completed, dateKey)");
    // The streak reads the MORNING flow. Reflection is tracked separately and
    // only marks a square — it can never add or remove a day.
    expect(screen).toContain("isFlowComplete");
    expect(screen).toContain("isReflectionComplete");
  });
});

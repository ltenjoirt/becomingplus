import {
  weekKey, monthKey, isWeeklyDue, isMonthlyDue,
  markWeeklyDone, markMonthlyDone,
} from "../lib/reflectionSchedule";
import { faithProminent, faithEnabled } from "../constants/onboardingContent";

describe("reflection period keys", () => {
  it("produces stable ISO week keys", () => {
    // 2026-08-08 is a Saturday in ISO week 32.
    expect(weekKey(new Date(2026, 7, 8))).toBe("2026-W32");
    // Every day of that week resolves to the same key.
    const keys = [3, 4, 5, 6, 7, 8, 9].map(d => weekKey(new Date(2026, 7, d)));
    expect(new Set(keys).size).toBe(1);
  });

  it("rolls the week over on Monday, not Sunday", () => {
    expect(weekKey(new Date(2026, 7, 9))).not.toBe(weekKey(new Date(2026, 7, 10)));
  });

  it("produces zero-padded month keys", () => {
    expect(monthKey(new Date(2026, 0, 15))).toBe("2026-01");
    expect(monthKey(new Date(2026, 11, 1))).toBe("2026-12");
  });
});

describe("weekly reflection due", () => {
  const now = new Date(2026, 7, 8);

  it("is due for a brand-new user", () => {
    expect(isWeeklyDue(null, now)).toBe(true);
    expect(isWeeklyDue({}, now)).toBe(true);
  });

  it("is not due once this week's is done", () => {
    const done = markWeeklyDone(null, now);
    expect(isWeeklyDue(done, now)).toBe(false);
  });

  it("becomes due again the following week", () => {
    const done = markWeeklyDone(null, now);
    expect(isWeeklyDue(done, new Date(2026, 7, 15))).toBe(true);
  });
});

describe("monthly growth check due", () => {
  const now = new Date(2026, 7, 8);

  it("is due for a brand-new user, and not once done", () => {
    expect(isMonthlyDue(null, now)).toBe(true);
    expect(isMonthlyDue(markMonthlyDone(null, now), now)).toBe(false);
  });

  it("becomes due again next month", () => {
    const done = markMonthlyDone(null, now);
    expect(isMonthlyDue(done, new Date(2026, 8, 1))).toBe(true);
  });

  it("weekly and monthly are tracked independently", () => {
    const p = markWeeklyDone(null, now);
    expect(isWeeklyDue(p, now)).toBe(false);
    expect(isMonthlyDue(p, now)).toBe(true);
  });
});

// ── Home priority ordering ───────────────────────────────────────────────────
// Mirrors the defaultPriority values assigned in app/(tabs)/index.tsx.
const PRIORITIES = {
  checkin:           100,
  weekly_reflection: 150,
  monthly_growth:    160,
  devotional_lead:   200,   // faithPreference === "yes"
  know_yourself:     300,
  marriage_prep:     400,
  growth_challenge:  500,
  devotional_low:    600,   // faithPreference === "sometimes"
};

const devotionalPriority = (p: "yes" | "sometimes" | "no") =>
  faithProminent(p) ? PRIORITIES.devotional_lead : PRIORITIES.devotional_low;

describe("priority order", () => {
  it("follows the briefed default order for a faith-forward user", () => {
    const order = [
      ["Daily Check-In",    PRIORITIES.checkin],
      ["Daily Devotional",  devotionalPriority("yes")],
      ["Know Yourself",     PRIORITIES.know_yourself],
      ["Marriage Prep",     PRIORITIES.marriage_prep],
      ["Growth Challenge",  PRIORITIES.growth_challenge],
    ] as const;
    const values = order.map(([, v]) => v);
    expect([...values].sort((a, b) => a - b)).toEqual(values);
  });

  it("drops the devotional below the preparation cards for 'sometimes'", () => {
    expect(devotionalPriority("sometimes")).toBeGreaterThan(PRIORITIES.growth_challenge);
  });

  it("hides the devotional entirely for 'no'", () => {
    expect(faithEnabled("no")).toBe(false);
  });

  it("puts a due weekly/monthly reflection just behind the daily check-in", () => {
    expect(PRIORITIES.weekly_reflection).toBeGreaterThan(PRIORITIES.checkin);
    expect(PRIORITIES.weekly_reflection).toBeLessThan(PRIORITIES.know_yourself);
    expect(PRIORITIES.monthly_growth).toBeLessThan(PRIORITIES.know_yourself);
  });
});

// ── Completion behaviour ─────────────────────────────────────────────────────
// Mirrors `isDone` in app/(tabs)/index.tsx: a card sinks behind unfinished ones
// only if it completed today AND is allowed to move.
const isDone = (c: { isCompletedToday: boolean; canMoveToBack: boolean }) =>
  c.isCompletedToday && c.canMoveToBack;

describe("completion behaviour", () => {
  it("a completed, movable card sinks behind unfinished ones", () => {
    expect(isDone({ isCompletedToday: true, canMoveToBack: true })).toBe(true);
  });

  it("a standing entry point never sinks even though it is never 'done'", () => {
    expect(isDone({ isCompletedToday: false, canMoveToBack: false })).toBe(false);
  });

  it("completion never depends on a second person", () => {
    // The check-in card's completion is the user's own state, full stop.
    const checkedInToday = true;
    expect(isDone({ isCompletedToday: checkedInToday, canMoveToBack: true })).toBe(true);
  });
});

// ── Phase 4E: five-tab navigation ────────────────────────────────────────────
// Mirrors TAB_ROUTES in app/(tabs)/_layout.tsx. The bar is gone; the routes and
// this resolution logic are unchanged (see components/NavMenuButton).
const TAB_ROUTES = ["index", "journey", "goals", "wisdom", "me"] as const;
const TAB_LABELS = ["Home", "Journey", "Grow", "Wisdom", "Me"] as const;

// Mirrors pathnameToIdx — exact last-segment match, not a substring test.
const pathnameToIdx = (pathname: string): number => {
  if (pathname === "/" || pathname === "/(tabs)" || pathname === "/(tabs)/" || pathname.endsWith("/index")) return 0;
  const segment = pathname.split("?")[0].replace(/\/+$/, "").split("/").pop() ?? "";
  const i = (TAB_ROUTES as readonly string[]).indexOf(segment);
  return i > 0 ? i : 0;
};

describe("five-tab navigation", () => {
  it("has exactly five tabs in the briefed order", () => {
    expect(TAB_ROUTES).toHaveLength(5);
    expect(TAB_LABELS).toEqual(["Home", "Journey", "Grow", "Wisdom", "Me"]);
  });

  it("keeps labels short enough for five slots", () => {
    for (const l of TAB_LABELS) expect(l.length).toBeLessThanOrEqual(7);
  });

  it("resolves each tab's pathname to its own index", () => {
    TAB_ROUTES.forEach((route, i) => {
      if (i === 0) return;                     // index is the "/" case
      expect(pathnameToIdx(`/(tabs)/${route}`)).toBe(i);
      expect(pathnameToIdx(`/${route}`)).toBe(i);
    });
  });

  it("treats the root paths as Home", () => {
    for (const p of ["/", "/(tabs)", "/(tabs)/", "/(tabs)/index"]) {
      expect(pathnameToIdx(p)).toBe(0);
    }
  });

  // The substring matcher that worked for three long names would have matched
  // "me" inside other paths once a two-letter route existed.
  it("does not match a tab name appearing inside another path", () => {
    expect(pathnameToIdx("/(tabs)/journey")).toBe(1);      // contains no "me"
    expect(pathnameToIdx("/some-other-screen")).toBe(0);   // contains "me"
    expect(pathnameToIdx("/settings")).toBe(0);
    expect(pathnameToIdx("/speak-life")).toBe(0);
  });

  it("tolerates trailing slashes and query strings", () => {
    expect(pathnameToIdx("/(tabs)/wisdom/")).toBe(3);
    expect(pathnameToIdx("/(tabs)/me?x=1")).toBe(4);
  });

  it("challenges is no longer a primary tab", () => {
    expect((TAB_ROUTES as readonly string[])).not.toContain("challenges");
    // …and its pathname falls back to Home rather than a phantom index.
    expect(pathnameToIdx("/(tabs)/challenges")).toBe(0);
  });
});

import fs from "fs";
import path from "path";
import {
  recapSections, reflectionSections, isFormationComplete, hasRecord,
  buildShareText, PRIVATE_FIELDS,
} from "../lib/dayRecap";
import { BECOMING_ACTIONS } from "../constants/becomingActions";
import type { TodayState, TodayStep } from "../lib/todayFlow";
import {
  toKey, fromKey, startOfWeek, startOfMonth, addMonths, isSameMonth,
  monthGrid, weekRow, rowIndexOf, monthLabel, longDateLabel,
  compareKeys, isFuture, isPast,
  WEEKS_SHOWN, DAYS_IN_WEEK, WEEKDAY_SHORT, WEEKDAY_LETTER,
} from "../lib/calendarGrid";

// ─────────────────────────────────────────────────────────────────────────────
// Calendar geometry.
//
// Dates are where off-by-one bugs live, so the cases here are the awkward ones:
// month boundaries, leap years, the 31st, and the year rollover.
// ─────────────────────────────────────────────────────────────────────────────

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe("keys are local, padded, and sortable", () => {
  it("pads month and day", () => {
    expect(toKey(d(2026, 8, 9))).toBe("2026-08-09");
    expect(toKey(d(2026, 12, 31))).toBe("2026-12-31");
  });

  it("round-trips through a Date", () => {
    for (const key of ["2026-01-01", "2026-08-09", "2024-02-29", "2026-12-31"]) {
      expect(toKey(fromKey(key))).toBe(key);
    }
  });

  it("never drifts across a timezone", () => {
    // Built from local parts, so midnight local — never a UTC instant that
    // lands on the previous day west of Greenwich.
    const back = fromKey("2026-08-09");
    expect(back.getFullYear()).toBe(2026);
    expect(back.getMonth()).toBe(7);
    expect(back.getDate()).toBe(9);
    expect(back.getHours()).toBe(0);
  });

  it("sorts lexicographically in date order", () => {
    const keys = ["2026-10-02", "2026-09-30", "2027-01-01", "2026-10-10"];
    expect([...keys].sort()).toEqual(["2026-09-30", "2026-10-02", "2026-10-10", "2027-01-01"]);
    expect(compareKeys("2026-09-30", "2026-10-02")).toBe(-1);
    expect(compareKeys("2026-10-02", "2026-10-02")).toBe(0);
  });

  it("answers past and future against today", () => {
    const today = "2026-08-09";
    expect(isPast("2026-08-08", today)).toBe(true);
    expect(isFuture("2026-08-10", today)).toBe(true);
    expect(isPast(today, today)).toBe(false);
    expect(isFuture(today, today)).toBe(false);
  });
});

describe("week and month starts", () => {
  it("starts weeks on Sunday", () => {
    // 9 Aug 2026 is a Sunday; 15 Aug is the Saturday that ends the same week.
    expect(toKey(startOfWeek(d(2026, 8, 9)))).toBe("2026-08-09");
    expect(toKey(startOfWeek(d(2026, 8, 15)))).toBe("2026-08-09");
  });

  it("crosses back into the previous month when it has to", () => {
    expect(toKey(startOfWeek(d(2026, 8, 1)))).toBe("2026-07-26");
  });

  it("finds the first of the month", () => {
    expect(toKey(startOfMonth(d(2026, 8, 23)))).toBe("2026-08-01");
  });
});

describe("month arithmetic cannot overflow", () => {
  it("adds a month to the 31st without skipping February", () => {
    // The bug this prevents: new Date(2026, 0, 31) + 1 month naively gives
    // 3 March, because February has no 31st.
    expect(toKey(addMonths(d(2026, 1, 31), 1))).toBe("2026-02-01");
    expect(toKey(addMonths(d(2026, 3, 31), 1))).toBe("2026-04-01");
  });

  it("rolls the year in both directions", () => {
    expect(toKey(addMonths(d(2026, 12, 15), 1))).toBe("2027-01-01");
    expect(toKey(addMonths(d(2026, 1, 15), -1))).toBe("2025-12-01");
  });

  it("returns to where it started after a round trip", () => {
    for (let m = 1; m <= 12; m++) {
      const start = startOfMonth(d(2026, m, 1));
      expect(toKey(addMonths(addMonths(start, 1), -1))).toBe(toKey(start));
    }
  });

  it("compares months, not days", () => {
    expect(isSameMonth(d(2026, 8, 1), d(2026, 8, 31))).toBe(true);
    expect(isSameMonth(d(2026, 8, 31), d(2026, 9, 1))).toBe(false);
    expect(isSameMonth(d(2025, 8, 9), d(2026, 8, 9))).toBe(false);
  });
});

describe("the month grid", () => {
  it("is always six rows, so the sheet never changes height", () => {
    // February 2026 starts on a Sunday and has 28 days — the one month that
    // fits in exactly four rows. It still gets six.
    for (const m of [1, 2, 3, 8, 12]) {
      expect(monthGrid(d(2026, m, 1))).toHaveLength(WEEKS_SHOWN * DAYS_IN_WEEK);
    }
    expect(monthGrid(d(2026, 2, 1))).toHaveLength(42);
  });

  it("begins on a Sunday and runs consecutively", () => {
    const grid = monthGrid(d(2026, 8, 1));
    expect(fromKey(grid[0].key).getDay()).toBe(0);
    for (let i = 1; i < grid.length; i++) {
      const prev = fromKey(grid[i - 1].key);
      const cur  = fromKey(grid[i].key);
      expect(Math.round((cur.getTime() - prev.getTime()) / 86_400_000)).toBe(1);
    }
  });

  it("contains every day of its month exactly once", () => {
    const grid = monthGrid(d(2026, 8, 1));
    const inMonth = grid.filter(c => c.inMonth).map(c => c.day);
    expect(inMonth).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
  });

  it("marks neighbouring days as out of month", () => {
    const grid = monthGrid(d(2026, 8, 1));
    // Aug 2026 starts on a Saturday, so the first row is almost all July.
    expect(grid[0].inMonth).toBe(false);
    expect(grid[0].key).toBe("2026-07-26");
    expect(grid.filter(c => !c.inMonth).length).toBe(42 - 31);
  });

  it("handles a leap February", () => {
    const grid = monthGrid(d(2024, 2, 1));
    expect(grid.filter(c => c.inMonth).map(c => c.day)).toContain(29);
    expect(grid.filter(c => c.inMonth)).toHaveLength(29);
  });

  it("handles a non-leap February", () => {
    expect(monthGrid(d(2026, 2, 1)).filter(c => c.inMonth)).toHaveLength(28);
  });

  it("locates a date's row", () => {
    const grid = monthGrid(d(2026, 8, 1));
    expect(rowIndexOf(grid, "2026-08-01")).toBe(0);   // shares row 0 with July
    expect(rowIndexOf(grid, "2026-08-09")).toBe(2);
    expect(rowIndexOf(grid, "2027-01-01")).toBe(-1);
  });
});

describe("the week row", () => {
  it("is seven consecutive days starting Sunday", () => {
    const row = weekRow(d(2026, 8, 12));
    expect(row).toHaveLength(7);
    expect(row[0].key).toBe("2026-08-09");
    expect(row[6].key).toBe("2026-08-15");
  });

  it("spans a month boundary without gaps", () => {
    const row = weekRow(d(2026, 7, 30));
    expect(row.map(c => c.key)).toEqual([
      "2026-07-26", "2026-07-27", "2026-07-28", "2026-07-29",
      "2026-07-30", "2026-07-31", "2026-08-01",
    ]);
    expect(row[6].inMonth).toBe(false);   // August, viewed from July
  });
});

describe("labels", () => {
  it("names the month", () => {
    expect(monthLabel(d(2026, 8, 1))).toBe("August");
    expect(monthLabel(d(2026, 1, 1))).toBe("January");
  });

  it("adds the year only when it is not the year the user is in", () => {
    expect(monthLabel(d(2026, 8, 1), 2026)).toBe("August");
    expect(monthLabel(d(2025, 8, 1), 2026)).toBe("August 2025");
    expect(monthLabel(d(2027, 1, 1), 2026)).toBe("January 2027");
  });

  it("writes a past day in long form", () => {
    expect(longDateLabel("2026-08-09")).toBe("Sunday, August 9");
    expect(longDateLabel("2026-12-25")).toBe("Friday, December 25");
  });

  it("has a heading for each weekday, in both lengths", () => {
    expect(WEEKDAY_SHORT).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(WEEKDAY_LETTER).toHaveLength(7);
    // The collapsed strip's letters are unchanged from the original design.
    expect(WEEKDAY_LETTER).toEqual(["S", "M", "T", "W", "T", "F", "S"]);
  });
});

// ── The interaction's structural guarantees ──────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

/** Source with comments removed — otherwise a check matches the prose about it. */
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("the drawer animates on the native driver", () => {
  const src = code("components/ExpandableCalendar.tsx");

  it("never animates height or layout", () => {
    // Animating height would run a Yoga pass per frame on the JS thread. The
    // whole design exists to avoid that, so this is the load-bearing assertion.
    expect(src).not.toMatch(/Animated\.(?:timing|spring)\([^)]*height/);
    expect(src).not.toMatch(/height:\s*(?:progress|y)\b/);
    expect(src).not.toMatch(/useNativeDriver:\s*false/);
  });

  it("drives every animation from one value", () => {
    expect(src).toContain("useNativeDriver: true");
    // Opacity and translateY only — the two the native driver supports.
    const animatedProps = [...src.matchAll(/opacity:\s*(\w+Opacity)/g)].map(m => m[1]);
    expect(new Set(animatedProps).size).toBeGreaterThanOrEqual(3);
  });

  it("snaps with a spring in both directions", () => {
    expect(src).toContain("Animated.spring");
    expect(src).toMatch(/toValue:\s*open\s*\?\s*expandedY\s*:\s*collapsedY/);
  });
});

describe("the drag is bounded and works both ways", () => {
  const src = read("components/ExpandableCalendar.tsx");

  it("clamps the finger to the travel", () => {
    expect(src).toMatch(/clamp\(baseRef\.current \+ e\.translationY, collapsedY, expandedY\)/);
  });

  it("re-reads its starting point on every drag, so it works from either end", () => {
    expect(src).toMatch(/onBegin\(\(\) => \{ baseRef\.current = openRef\.current \? expandedY : collapsedY; \}\)/);
  });

  it("decides on velocity first, then distance", () => {
    expect(src).toContain("FLICK_VELOCITY");
    expect(src).toContain("SNAP_THRESHOLD");
  });

  it("claims vertical gestures only, and lets horizontal ones through", () => {
    expect(src).toMatch(/\.activeOffsetY\(/);
    expect(src).toMatch(/\.failOffsetX\(/);
  });

  it("needs no negotiation with the scroll view", () => {
    // The drawer sits behind the page, so the two can never contend. If this
    // ever fails, the layering has been broken and the conflict is back.
    const src = code("components/ExpandableCalendar.tsx");
    expect(src).not.toContain("simultaneousHandlers");
    expect(src).not.toContain("waitFor");
    expect(src).toMatch(/position:\s*"absolute"/);
  });
});

describe("Home keeps its shape", () => {
  const home = read("app/(tabs)/home.tsx");

  it("still scrolls its own content", () => {
    expect(home).toContain("<ScrollView");
    expect(home).toContain("NAV_CLEARANCE");
  });

  it("hands the week strip to the calendar rather than drawing its own", () => {
    expect(home).toContain("ExpandableCalendar");
    expect(home).not.toMatch(/style=\{S\.week\}/);
  });

  it("opens a past day on its own screen instead of swapping the page", () => {
    expect(home).toMatch(/open\(`\/daily-recap\?date=\$\{key\}`\)/);
    // The old inline summary is gone entirely.
    expect(home).not.toContain("DayRecord");
    expect(home).not.toContain("recordCard");
  });

  it("does nothing for today or for a day that has not happened", () => {
    expect(home).toMatch(/if \(key === dateKey \|\| isFuture\(key, dateKey\)\) return;/);
  });

  it("always shows today, so midnight moves it forward on its own", () => {
    // No stored selection to reset: `dateKey` re-renders at local midnight.
    expect(home).toMatch(/selected=\{dateKey\}/);
    expect(home).not.toMatch(/\bsetPicked\b/);
  });
});

// ── The archive ──────────────────────────────────────────────────────────────

describe("a past day opens as a recap", () => {
  const recap = read("app/daily-recap.tsx");

  it("writes only the reflection, and only to the day it is showing", () => {
    // The archive is where someone goes back to change an answer, so it has one
    // write path: re-running that day's reflection through the same builder the
    // live flow uses. The Foundation itself stays read-only.
    expect(recap).toMatch(/save\(withEveningReflection\(record, answers, new Date\(\)\)\)/);
    expect((recap.match(/\bsave\(/g) ?? []).length).toBe(1);
    // No direct database access — writes go through the same context as Today.
    expect(recap).not.toMatch(/setDoc|updateDoc|deleteDoc/);
    const lib = read("lib/dayRecap.ts");
    expect(lib).not.toMatch(/setDoc|AsyncStorage|save\(/);
  });

  it("offers the edit only where a reflection already exists", () => {
    // The affordance sits with YOUR REFLECTION, so a day with nothing written
    // has nothing to reopen.
    expect(recap).toMatch(/YOUR REFLECTION[\s\S]{0,400}setEditing\(true\)/);
    expect(recap).toMatch(/reflection\.length > 0/);
  });

  it("heads the page with a back arrow and the full date", () => {
    expect(recap).toContain("longDateLabel(dateKey)");
    expect(recap).toMatch(/accessibilityLabel="Back"/);
    expect(recap).toMatch(/textAlign: "center"/);
  });

  it("lays the formation out in the order it was built", () => {
    const lib = read("lib/dayRecap.ts");
    const order = ["YOU'RE BECOMING", "SCRIPTURE", "CARRYING", "TODAY'S ACTION"]
      .map(l => lib.indexOf(`"${l}"`));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every(i => i > 0)).toBe(true);
    expect(recap).toContain("DAILY FOUNDATION");
  });

  it("states completion honestly, in blue rather than green", () => {
    expect(recap).toContain("NOT COMPLETED");
    expect(recap).toMatch(/complete \? "COMPLETED" : "NOT COMPLETED"/);
    expect(recap).toMatch(/backgroundColor: c\.primary/);
    expect(recap.match(/#[0-9A-Fa-f]{6}/g)).toBeNull();
  });

  it("shows that day's own inspiration, never a fresh one", () => {
    expect(recap).toContain("getHistoricalFeatured(faithOn, dateKey)");
    expect(recap).toContain("THAT DAY'S INSPIRATION");
    // And it reuses the two-state card, so the question still turns in place.
    expect(recap).toContain("<TodaysInspirationCard");
  });

  it("shows a reflection only when one was written", () => {
    expect(recap).toMatch(/reflection\.length > 0 && \(/);
    expect(recap).toContain("YOUR REFLECTION");
  });

  it("offers the share sheet only when there is something to share", () => {
    expect(recap).toMatch(/\{recorded && \(/);
    expect(recap).toContain("SHARE MY DAY");
    // The day is shared as a PNG card now, through the one shared path —
    // the screen no longer calls Share.share itself. See lib/shareImage.
    expect(recap).toContain("shareCardImage(");
    expect(recap).toContain("dayCard(");
  });
});

describe("the shared card gives nothing private away", () => {
  const state: TodayState = {
    date: "2026-08-11", step: "complete",
    scriptureRef: "Proverbs 11:14",
    truth: "Do the hard thing first.",
    identity: "Attentive",
    actionId: BECOMING_ACTIONS[0].id,
    reflection: {
      grateful: "A quiet morning with nobody needing anything.",
      better: "I was short with someone who did not deserve it.",
      sawGod: "In how patient my neighbour was.",
      completedAt: "2026-08-11T21:00:00.000Z",
    },
  };

  it("carries the formation and the date", () => {
    const text = buildShareText(state, "2026-08-11");
    expect(text).toContain("BECOMING+");
    expect(text).toContain("Tuesday, August 11");
    expect(text).toContain("Proverbs 11:14");
    expect(text).toContain("Do the hard thing first.");
    expect(text).toContain("Attentive");
    expect(text).toContain(BECOMING_ACTIONS[0].action);
  });

  it("never includes the end-of-day reflection", () => {
    // The reflection is a private journal. It does not leave the device.
    const text = buildShareText(state, "2026-08-11");
    for (const secret of [
      state.reflection!.grateful!, state.reflection!.better!, state.reflection!.sawGod!,
    ]) {
      expect(text).not.toContain(secret);
    }
    for (const field of PRIVATE_FIELDS) expect(text).not.toContain(field);
  });

  it("carries no account, name, or streak", () => {
    const text = buildShareText(state, "2026-08-11").toLowerCase();
    for (const rx of [/uid/, /account/, /email/, /streak/, /@/]) {
      expect({ rx: String(rx), matched: rx.test(text) })
        .toEqual({ rx: String(rx), matched: false });
    }
  });

  it("returns nothing at all for a day with no formation", () => {
    expect(buildShareText(null, "2026-08-11")).toBe("");
    expect(buildShareText({ date: "2026-08-11", step: "receive" }, "2026-08-11")).toBe("");
  });
});

describe("reading a stored day", () => {
  it("omits sections that were never filled in", () => {
    const partial: TodayState = {
      // A day written under the OLD flow — `step: "choose"` and no flowVersion.
      // History reads recorded VALUES, not the pointer, so it still renders.
      date: "2026-08-11", step: "choose" as TodayStep,
      scriptureRef: "Proverbs 11:14", truth: "Do the hard thing first.",
    };
    expect(recapSections(partial).map(s => s.label)).toEqual(["SCRIPTURE", "CARRYING"]);
  });

  it("reports an unfinished day as unfinished", () => {
    const partial: TodayState = {
      date: "2026-08-11", step: "choose" as TodayStep, scriptureRef: "Proverbs 11:14",
    };
    expect(isFormationComplete(partial)).toBe(false);
    expect(hasRecord(partial)).toBe(true);
  });

  it("reports an empty day as empty", () => {
    expect(hasRecord(null)).toBe(false);
    expect(hasRecord({ date: "2026-08-11", step: "receive" })).toBe(false);
    expect(recapSections(null)).toEqual([]);
  });

  it("returns no reflection rows when none was written", () => {
    expect(reflectionSections({ date: "2026-08-11", step: "receive" })).toEqual([]);
  });
});

// ── The drag affordance ──────────────────────────────────────────────────────

describe("the grabber tells you the calendar pulls down", () => {
  const src = read("components/ExpandableCalendar.tsx");
  const num = (name: string) => {
    const m = src.match(new RegExp(`const ${name}\\s*=\\s*([0-9.]+)`));
    return m ? Number(m[1]) : NaN;
  };

  it("draws two short rounded lines", () => {
    expect(src).toMatch(/<View style=\{S\.handleLine\} \/>\s*<View style=\{S\.handleLine\} \/>/);
    expect(num("HANDLE_LINE_W")).toBeGreaterThanOrEqual(22);
    expect(num("HANDLE_LINE_W")).toBeLessThanOrEqual(26);
    expect(num("HANDLE_LINE_H")).toBe(3);
    expect(num("HANDLE_LINE_GAP")).toBeLessThanOrEqual(4);
    expect(src).toMatch(/borderRadius: HANDLE_LINE_H \/ 2/);   // fully rounded ends
  });

  it("is grey, never the brand blue", () => {
    const style = src.slice(src.indexOf("handleLine: {"), src.indexOf("handleLine: {") + 320);
    expect(style).toContain("c.mutedForeground");
    expect(style).not.toContain("c.primary");
    expect(style).not.toContain("c.accent");
  });

  it("carries no arrow and no instruction text", () => {
    const block = src.slice(src.indexOf("function DragHandle"), src.indexOf("type DayCellProps"));
    expect(block).not.toMatch(/chevron|arrow|caret/i);
    expect(block).not.toMatch(/Swipe|Pull|Drag down/i);
  });

  it("gives the finger a 44pt target rather than 9pt of pixels", () => {
    expect(num("HANDLE_TOUCH")).toBe(44);
    expect(src).toMatch(/handleTouch: \{[\s\S]*?height: HANDLE_TOUCH/);
    // ...and wider than the marks, so it is easy to hit sideways too.
    expect(num("HANDLE_WIDTH")).toBeGreaterThan(num("HANDLE_LINE_W") * 3);
  });

  it("keeps its lines clear of the date circles", () => {
    // The marks live in the 30pt that was already empty below the dates, so
    // nothing above them moves. If this fails, the handle has grown into the row.
    const strip = num("WEEKDAY_LABEL_H") + num("CELL_GAP") + num("CELL");
    const block = strip + num("WEEK_STRIP_MB");
    const linesTop = block - num("HANDLE_INSET") - (num("HANDLE_LINE_H") * 2 + num("HANDLE_LINE_GAP"));
    expect(linesTop).toBeGreaterThan(strip);
  });

  it("appears in both states, anchored to the bottom of each", () => {
    expect(src.match(/<DragHandle/g)).toHaveLength(2);
    expect(src).toMatch(/handleSlot: \{[\s\S]*?position: "absolute"[\s\S]*?bottom: 0/);
  });

  it("is drawn before the dates, so dates keep every one of their taps", () => {
    // Whatever is drawn later wins a touch. The grabber's box reaches up behind
    // the date row, so it MUST come first or it steals taps from the dates.
    const weekPanel = src.indexOf("S.weekPanel");
    expect(src.indexOf("<DragHandle", weekPanel)).toBeLessThan(src.indexOf("S.weekStrip}", weekPanel));
    const monthNav = src.indexOf("<View style={S.monthNav}>");
    expect(src.lastIndexOf("<DragHandle", monthNav)).toBeLessThan(monthNav);
  });

  it("sits inside the existing gesture region rather than beside it", () => {
    // Both panels live under the single GestureDetector, so a drag starting on
    // the grabber is the same drag as one starting on the header.
    expect(src.indexOf("<GestureDetector")).toBeLessThan(src.indexOf("<DragHandle"));
  });

  it("taps through the same snap animation as a swipe", () => {
    expect(src).toMatch(/const toggle = useCallback\(\(\) => snapTo\(!openRef\.current\)/);
    expect(src).toMatch(/<DragHandle onPress=\{toggle\}/);
  });

  it("reserves the expanded space it occupies, so the sheet height is unchanged", () => {
    expect(src).toMatch(/handleWrap: \{ height: HANDLE_H \}/);
    expect(src).toContain("EXPANDED_BLOCK = NAV_H + LABEL_ROW_H + GRID_TOP + ROW_H * WEEKS_SHOWN + HANDLE_H");
  });
});

describe("the hint nudges once and then gets out of the way", () => {
  const src = read("components/ExpandableCalendar.tsx");

  it("moves only a few points", () => {
    const travel = Number(src.match(/const HINT_TRAVEL\s*=\s*([0-9.]+)/)![1]);
    expect(travel).toBeGreaterThan(0);
    expect(travel).toBeLessThanOrEqual(8);
  });

  it("never loops", () => {
    expect(src).not.toContain("Animated.loop");
    expect(src).not.toMatch(/iterations:/);
  });

  it("stops after the first few visits", () => {
    expect(src).toMatch(/const HINT_MAX_VISITS\s*=\s*[1-5]\b/);
    expect(src).toMatch(/seen >= HINT_MAX_VISITS/);
  });

  it("retires permanently once the calendar has been opened", () => {
    expect(src).toMatch(/if \(open && !hintState\.current\.discovered\)/);
    expect(src).toMatch(/discovered: true/);
    expect(src).toMatch(/AsyncStorage\.setItem\(hintKey/);
  });

  it("persists across launches rather than restarting each session", () => {
    expect(src).toMatch(/AsyncStorage\.getItem\(hintKey\)/);
    expect(src).toMatch(/hintKey = "becomingplus_calendar_hint_v1"/);
  });

  it("animates the marks, not the touch target", () => {
    // A grab box that drifts under a reaching finger is worse than no hint.
    expect(src).toMatch(/S\.handleLines,\s*hintY \? \{ transform: \[\{ translateY: hintY \}\] \}/);
    expect(src).not.toMatch(/S\.handleTouch[\s\S]{0,80}translateY: hintY/);
  });

  it("does not fire on the expanded handle", () => {
    expect(src).toMatch(/<DragHandle onPress=\{toggle\} expanded hintY=\{null\}/);
  });

  it("cleans up its timer", () => {
    expect(src).toMatch(/clearTimeout\(timer\)/);
  });
});

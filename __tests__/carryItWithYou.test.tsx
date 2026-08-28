/**
 * Phase 3 — the reminder question as the last step of Today's Foundation.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import fs from "fs";
import path from "path";
import { needsReminderChoice, withReminderChoice, reminderChoiceAnswered } from "../lib/reminderChoice";
import { planReminders, isTooLateForReminders } from "../lib/reminderSchedule";
import { remindersFor } from "../lib/identityReminderService";
import { IDENTITY_REMINDERS } from "../constants/identityReminders";
import { IDENTITY_OPTIONS } from "../constants/todayContent";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "")
   .split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

const TODAY = "2026-08-28";
const done = (over = {}) => ({ date: TODAY, step: "complete", identity: "Present", ...over } as any);

// ── The rule ────────────────────────────────────────────────────────────────

describe("when the question is owed", () => {
  it("after a completed day, unanswered, today", () => {
    expect(needsReminderChoice(done(), TODAY)).toBe(true);
  });

  it("not before the Foundation is built", () => {
    // "living" now qualifies: the Foundation is built and the summary is shown.
    // What does not is a day still inside the morning flow.
    expect(needsReminderChoice(done({ step: "become" }), TODAY)).toBe(false);
    expect(needsReminderChoice(done({ step: "receive" }), TODAY)).toBe(false);
    expect(needsReminderChoice(done({ step: "living" }), TODAY)).toBe(true);
  });

  it("not once answered — either way", () => {
    expect(needsReminderChoice(done({ reminderChoice: "reminded" }), TODAY)).toBe(false);
    expect(needsReminderChoice(done({ reminderChoice: "declined" }), TODAY)).toBe(false);
  });

  it("not for a past day, which cannot be reminded about", () => {
    expect(needsReminderChoice(done({ date: "2026-08-20" }), TODAY)).toBe(false);
  });

  it("not without an identity", () => {
    expect(needsReminderChoice(done({ identity: "" }), TODAY)).toBe(false);
  });

  it("a new day does not inherit yesterday's answer", () => {
    const yesterday = done({ date: "2026-08-27", reminderChoice: "declined" });
    // Today's record is a different object with no choice on it.
    expect(needsReminderChoice(yesterday, TODAY)).toBe(false);      // wrong day
    expect(needsReminderChoice(done(), TODAY)).toBe(true);          // today still asks
  });

  it("recording the answer preserves everything else", () => {
    const before = done({ reflection: { completedAt: "x" }, scriptureId: "ver_04", actionId: "a1" });
    const after = withReminderChoice(before, "reminded");
    expect(after).toEqual({ ...before, reminderChoice: "reminded" });
    expect(reminderChoiceAnswered(after)).toBe(true);
  });
});

// ── Scheduling rules ────────────────────────────────────────────────────────

const at = (h: number, m = 0) => new Date(2026, 7, 28, h, m, 0, 0);

describe("when reminders are scheduled", () => {
  it("early in the day gives two", () => {
    const p = planReminders({ now: at(9) });
    expect(p).toHaveLength(2);
    expect(p[0].at.getHours()).toBe(11);      // 2.5h out
    expect(p[1].at.getHours()).toBe(19);      // evening
  });

  it("after 7pm gives only what still fits", () => {
    const p = planReminders({ now: at(19, 30) });
    expect(p.every((r) => r.at.getHours() < 21)).toBe(true);
    expect(p.length).toBeLessThanOrEqual(1);
  });

  it("after 9pm gives nothing", () => {
    expect(planReminders({ now: at(21, 5) })).toEqual([]);
    expect(isTooLateForReminders(at(22))).toBe(true);
  });

  it("never schedules a time already past", () => {
    for (const h of [7, 10, 13, 16, 18, 20]) {
      for (const r of planReminders({ now: at(h) })) {
        expect(r.at.getTime()).toBeGreaterThan(at(h).getTime());
      }
    }
  });

  it("honours a frequency of one, two or three", () => {
    for (const n of [1, 2, 3] as const) {
      expect(planReminders({ now: at(8), count: n }).length).toBeLessThanOrEqual(n);
    }
  });

  it("preferred hours replace the defaults but keep the cutoff", () => {
    const p = planReminders({ now: at(8), preferredHours: [10, 14, 22] });
    expect(p.map((r) => r.at.getHours())).toEqual([10, 14]);   // 22 dropped
  });
});

// ── Content ─────────────────────────────────────────────────────────────────

describe("reminder content", () => {
  const WORDS = IDENTITY_OPTIONS.map((o) => o.word);

  it("every identity has at least six", () => {
    for (const w of WORDS) {
      expect({ w, n: (IDENTITY_REMINDERS as any)[w]?.length ?? 0 })
        .toEqual({ w, n: expect.any(Number) });
      expect((IDENTITY_REMINDERS as any)[w].length).toBeGreaterThanOrEqual(6);
    }
  });

  it("fits a lock screen and carries no emoji", () => {
    for (const [w, list] of Object.entries(IDENTITY_REMINDERS)) {
      for (const line of list) {
        expect({ w, len: line.length <= 95 }).toEqual({ w, len: true });
        expect(/\p{Extended_Pictographic}/u.test(line)).toBe(false);
      }
    }
  });

  it("a day's reminders do not repeat within the day", () => {
    for (const w of WORDS) {
      const three = remindersFor(w, 3, `${w}:${TODAY}`);
      expect(new Set(three).size).toBe(three.length);
    }
  });

  it("the same identity reads differently on another day", () => {
    const a = remindersFor("Present", 2, `Present:${TODAY}`);
    const b = remindersFor("Present", 2, "Present:2026-09-04");
    expect(a).not.toEqual(b);
  });
});

// ── The section, rendered ───────────────────────────────────────────────────

jest.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ colors: {
    background: "#fff", foreground: "#111", mutedForeground: "#666",
    card: "#fff", border: "#eee", primary: "#55AEE3", purple: "#7C6CF0",
  } }),
}));
import CarryItWithYou from "../components/CarryItWithYou";

/** Flattened text content. Children arrive as arrays when a string is
 *  interpolated, so joining with String() would insert stray commas. */
const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);

const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => typeof n.type === "string" && (n.type as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children)).join(" | ");

const pressableFor = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === label
    && typeof n.props?.onPress === "function", { deep: true })[0];

describe("the section as rendered", () => {
  it("shows the exact copy", () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(
      <CarryItWithYou identity="Present" onRemind={async () => "scheduled"}
        onDecline={() => {}} onScheduled={() => {}} />); });
    const t = texts(tree);
    expect(t).toContain("Carry it with you");
    expect(t).toContain("Receive small reminders throughout your day to help you live out today's identity.");
    expect(t).toContain("Remind me today");
    expect(t).toContain("Not today");
  });

  it("a single press schedules once, however many times it is tapped", async () => {
    const onRemind = jest.fn(async () => "scheduled" as const);
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(
      <CarryItWithYou identity="Present" onRemind={onRemind}
        onDecline={() => {}} onScheduled={() => {}} />); });
    const btn = pressableFor(tree, "Remind me today");
    await act(async () => { btn.props.onPress(); btn.props.onPress(); btn.props.onPress(); });
    expect(onRemind).toHaveBeenCalledTimes(1);
  });

  it("confirms with the identity, then exits exactly once", async () => {
    jest.useFakeTimers();
    const onScheduled = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(
      <CarryItWithYou identity="Present" onRemind={async () => "scheduled"}
        onDecline={() => {}} onScheduled={onScheduled} />); });
    await act(async () => { pressableFor(tree, "Remind me today").props.onPress(); });
    expect(texts(tree)).toContain("We'll remind you to keep becoming Present.");
    expect(onScheduled).not.toHaveBeenCalled();          // not before the copy is read
    act(() => { jest.advanceTimersByTime(2000); });
    expect(onScheduled).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it("a denial offers settings rather than re-prompting", async () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(
      <CarryItWithYou identity="Present" onRemind={async () => "denied"}
        onDecline={() => {}} onScheduled={() => {}} />); });
    await act(async () => { pressableFor(tree, "Remind me today").props.onPress(); });
    const t = texts(tree);
    expect(t).toContain("Notifications are turned off");
    expect(t).toContain("Open settings");
    expect(pressableFor(tree, "Open notification settings")).toBeTruthy();
  });

  it("too late in the day says so calmly and lets the user continue", async () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(
      <CarryItWithYou identity="Present" onRemind={async () => "too-late"}
        onDecline={() => {}} onScheduled={() => {}} />); });
    await act(async () => { pressableFor(tree, "Remind me today").props.onPress(); });
    expect(texts(tree)).toContain("no time left for a reminder");
  });

  it("Not today schedules nothing and exits once", () => {
    const onDecline = jest.fn();
    const onRemind = jest.fn(async () => "scheduled" as const);
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(
      <CarryItWithYou identity="Present" onRemind={onRemind}
        onDecline={onDecline} onScheduled={() => {}} />); });
    act(() => { pressableFor(tree, "Not today").props.onPress(); });
    expect(onRemind).not.toHaveBeenCalled();
    expect(onDecline).toHaveBeenCalledTimes(1);
  });
});

// ── The three completion paths ──────────────────────────────────────────────

describe("completion is saved once and exits once", () => {
  const today = strip(read("app/today.tsx"));

  it("the day is saved before anything else happens", () => {
    const i = today.indexOf("const onFinishReflection");
    const body = today.slice(i, today.indexOf("};", i));
    expect(body.indexOf("save(completed)")).toBeGreaterThan(body.indexOf("withEveningReflection"));
    expect((body.match(/save\(/g) ?? []).length).toBe(1);
  });

  it("leave is deferred when the question is owed", () => {
    const i = today.indexOf("const onFinishReflection");
    const body = today.slice(i, today.indexOf("};", i));
    expect(body).toMatch(/if \(!needsReminderChoice\(completed, dateKey\)\) leaveOnce\(\)/);
  });

  it("exits go through the screen's existing single-exit guard", () => {
    const i = today.indexOf("const finishAndLeave");
    expect(today.slice(i, i + 220)).toContain("leaveOnce()");
    // No second guard was introduced alongside the existing one.
    expect((today.match(/const leftRef/g) ?? []).length).toBe(1);
  });

  it("the answer is recorded on the day record", () => {
    const i = today.indexOf("const finishAndLeave");
    expect(today.slice(i, i + 220)).toContain("withReminderChoice(state, choice)");
  });

  it("daily-recap edits a past day and never prompts", () => {
    const recap = strip(read("app/daily-recap.tsx"));
    expect(recap).not.toContain("CarryItWithYou");
    expect(recap).not.toContain("scheduleIdentityReminders");
    // Its save path is untouched.
    expect(recap).toContain("withEveningReflection(record, answers, new Date())");
  });

  it("the dev harness still completes days without scheduling", () => {
    const dev = strip(read("components/dev/DevTestingSection.tsx"));
    expect(dev).toContain("withEveningReflection");
    expect(dev).not.toContain("scheduleIdentityReminders");
  });

  it("the rule lives in one place, not three", () => {
    for (const f of ["app/daily-recap.tsx", "components/dev/DevTestingSection.tsx"]) {
      expect(strip(read(f))).not.toContain("needsReminderChoice");
    }
    expect(today).toContain('from "../lib/reminderChoice"');
  });
});

describe("Android 13 permission is configured", () => {
  const app = JSON.parse(read("app.json")).expo;

  it("POST_NOTIFICATIONS is declared", () => {
    expect(app.android.permissions).toContain("android.permission.POST_NOTIFICATIONS");
  });

  it("SCHEDULE_EXACT_ALARM is not", () => {
    expect(app.android.permissions.some((p: string) => p.includes("EXACT_ALARM"))).toBe(false);
  });
});

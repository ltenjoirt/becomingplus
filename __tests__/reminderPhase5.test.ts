/**
 * Phase 5 — tap navigation, and the scenarios that are decidable without a
 * device. Delivery and the OS permission dialog are native; what a tap RESOLVES
 * to, and what gets scheduled, are not.
 */
import fs from "fs";
import path from "path";
import { reminderDestination } from "../lib/reminderNavigation";
import { planReminders } from "../lib/reminderSchedule";
import { remindersFor } from "../lib/identityReminderService";
import { IDENTITY_REMINDERS } from "../constants/identityReminders";
import { IDENTITY_OPTIONS } from "../constants/todayContent";
import { needsReminderChoice } from "../lib/reminderChoice";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "")
   .split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

const WORDS = IDENTITY_OPTIONS.map((o) => o.word);
const payload = (identity: string) => ({ type: "identity_reminder", identity });

// ── 1. Every identity's reminder resolves ───────────────────────────────────

describe("tapping a reminder for any identity", () => {
  it.each(WORDS)("%s opens Today's Foundation", (word) => {
    const d = reminderDestination({ data: payload(word) });
    expect(d).toEqual({
      action: "navigate", pathname: "/today",
      params: { from: "reminder", identity: word },
    });
  });

  it("carries the identity so the screen knows how it was opened", () => {
    const d = reminderDestination({ data: payload("Present") });
    expect(d.action === "navigate" && d.params?.identity).toBe("Present");
  });

  it("never selects an identity on the user's behalf", () => {
    // The param is informational. Nothing in the payload sets today's identity.
    const layout = strip(read("app/_layout.tsx"));
    const i = layout.indexOf('data.type === "identity_reminder"');
    const block = layout.slice(i, i + 420);
    expect(block).not.toMatch(/save\(|setIdentity|withIdentity/);
  });
});

describe("payloads that should not navigate", () => {
  it.each([
    ["no data", undefined],
    ["another type", { type: "challenge_update" }],
    ["reminder with no identity", { type: "identity_reminder" }],
    ["blank identity", { type: "identity_reminder", identity: "   " }],
  ])("%s is ignored", (_label, data) => {
    expect(reminderDestination({ data: data as any }).action).toBe("ignore");
  });
});

describe("a stale reminder still lands somewhere real", () => {
  it("a reminder from a day whose identity has changed opens Today anyway", () => {
    const d = reminderDestination({ data: payload("Patient"), todayIdentity: "Present" });
    expect(d.action).toBe("navigate");
    expect(d.action === "navigate" && d.params?.stale).toBe("1");
  });

  it("and is not marked stale when it matches", () => {
    const d = reminderDestination({ data: payload("Present"), todayIdentity: "Present" });
    expect(d.action === "navigate" && d.params?.stale).toBeUndefined();
  });
});

// ── 3. No loop, blank screen, duplicate, or bad back ────────────────────────

describe("navigation behaviour", () => {
  const layout = strip(read("app/_layout.tsx"));
  const i = layout.indexOf('data.type === "identity_reminder"');
  const block = layout.slice(i, i + 420);

  it("uses navigate, so tapping while Today is open does not stack a copy", () => {
    expect(block).toMatch(/router\.navigate\(/);
    expect(block).not.toMatch(/router\.push\(/);
  });

  it("returns after handling, so no later branch also fires", () => {
    expect(block).toMatch(/return;/);
  });

  it("resolves to exactly one destination, never a chain", () => {
    for (const w of WORDS) {
      const d = reminderDestination({ data: payload(w) });
      expect(d.action === "navigate" && d.pathname).toBe("/today");
    }
  });

  it("the same payload twice resolves identically — no accumulating state", () => {
    const a = reminderDestination({ data: payload("Present") });
    const b = reminderDestination({ data: payload("Present") });
    expect(b).toEqual(a);
  });

  it("both cold-start and warm paths go through the one handler", () => {
    expect(layout).toMatch(/getLastNotificationResponseAsync/);
    expect(layout).toMatch(/addNotificationResponseReceivedListener/);
    // Both call the same `handle`, so cold and warm cannot diverge.
    expect((layout.match(/handle\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

// ── 2. The day-state scenarios ──────────────────────────────────────────────

describe("the prompt across the day's states", () => {
  const TODAY = "2026-08-28";
  const rec = (over: any = {}) =>
    ({ date: TODAY, step: "complete", identity: "Present", ...over } as any);

  it("identity not selected — nothing to remind about", () => {
    expect(needsReminderChoice(rec({ identity: "", step: "become" }), TODAY)).toBe(false);
  });

  it("selected but Foundation not built — not yet", () => {
    expect(needsReminderChoice(rec({ step: "become" }), TODAY)).toBe(false);
  });

  it("Foundation built, reflection pending — offered", () => {
    expect(needsReminderChoice(rec({ step: "living" }), TODAY)).toBe(true);
  });

  it("completed — offered", () => {
    expect(needsReminderChoice(rec(), TODAY)).toBe(true);
  });

  it("choice saved — not offered again", () => {
    expect(needsReminderChoice(rec({ reminderChoice: "reminded" }), TODAY)).toBe(false);
    expect(needsReminderChoice(rec({ reminderChoice: "declined" }), TODAY)).toBe(false);
  });
});

describe("frequency and times", () => {
  const at = (h: number) => new Date(2026, 7, 28, h, 0, 0, 0);

  it.each([1, 2, 3] as const)("%s per day schedules at most that many", (n) => {
    expect(planReminders({ now: at(8), count: n }).length).toBeLessThanOrEqual(n);
  });

  it("automatic times space them through the day", () => {
    const p = planReminders({ now: at(9) });
    expect(p.map((r) => r.at.getHours())).toEqual([11, 19]);
  });

  it("user-selected times are used instead", () => {
    const p = planReminders({ now: at(8), preferredHours: [10, 16], count: 2 });
    expect(p.map((r) => r.at.getHours())).toEqual([10, 16]);
  });

  it("user times past the cutoff are dropped, not clamped", () => {
    const p = planReminders({ now: at(8), preferredHours: [10, 21, 23] });
    expect(p.map((r) => r.at.getHours())).toEqual([10]);
  });

  it("user times already past today are dropped", () => {
    const p = planReminders({ now: at(15), preferredHours: [9, 17] });
    expect(p.map((r) => r.at.getHours())).toEqual([17]);
  });

  it("each scheduled reminder gets its own line", () => {
    for (const w of WORDS) {
      const three = remindersFor(w, 3, `${w}:2026-08-28`);
      expect(new Set(three).size).toBe(three.length);
    }
  });
});

// ── 4. Cancel-before-reschedule ─────────────────────────────────────────────

describe("changing settings replaces rather than adds", () => {
  const svc = strip(read("lib/identityReminderService.ts"));

  it("scheduling cancels first, unconditionally", () => {
    const i = svc.indexOf("export async function scheduleIdentityReminders");
    const body = svc.slice(i, svc.indexOf("export async function applyReminderSettings"));
    expect(body.indexOf("await cancelIdentityReminders()"))
      .toBeLessThan(body.indexOf("scheduleNotificationAsync"));
  });

  it("cancellation clears stored ids AND the fixed identifiers", () => {
    const i = svc.indexOf("export async function cancelIdentityReminders");
    const body = svc.slice(i, i + 700);
    expect(body).toMatch(/for \(const id of s\?\.ids/);
    expect(body).toMatch(/NID\(i\)/);
    expect(body).toMatch(/writeReminderState\(null\)/);
  });

  it("a failed schedule leaves nothing half-written", () => {
    // Scoped to the scheduler: the file's earlier catches belong to storage.
    const i = svc.indexOf("export async function scheduleIdentityReminders");
    const body = svc.slice(i, svc.indexOf("export async function applyReminderSettings"));
    const rollback = body.indexOf("} catch {", body.indexOf("scheduleNotificationAsync"));
    expect(rollback).toBeGreaterThan(-1);
    expect(body.slice(rollback, rollback + 200)).toContain("cancelIdentityReminders()");
  });

  it("turning reminders off cancels and schedules nothing", () => {
    const settings = strip(read("lib/reminderSettings.ts"));
    const i = settings.indexOf("if (!next.enabled");
    expect(settings.slice(i, i + 240)).toContain("cancelIdentityReminders()");
  });

  it("identifiers are stable, so a re-schedule replaces by id", () => {
    expect(svc).toMatch(/const NID = \(slot: number\) => `becoming-identity-reminder-\$\{slot\}`/);
  });

  it("the day key scopes the stored set", () => {
    expect(svc).toMatch(/reminderStateFor/);
    expect(svc).toMatch(/s\.date === dateKey/);
  });
});

// ── Content conventions ─────────────────────────────────────────────────────

describe("what the notification says", () => {
  it("carries the type the dispatcher routes on", () => {
    const svc = strip(read("lib/identityReminderService.ts"));
    expect(svc).toMatch(/data: \{ type: "identity_reminder", identity \}/);
  });

  it("uses the Becoming+ channel on Android", () => {
    const svc = strip(read("lib/identityReminderService.ts"));
    expect(svc).toMatch(/channelId: IDENTITY_CHANNEL/);
    expect(svc).toContain('"becoming-identity-reminders"');
  });

  it("no emoji anywhere in the reminder copy", () => {
    for (const list of Object.values(IDENTITY_REMINDERS)) {
      for (const line of list) expect(/\p{Extended_Pictographic}/u.test(line)).toBe(false);
    }
  });

  it("every identity has at least six", () => {
    for (const w of WORDS) expect((IDENTITY_REMINDERS as any)[w].length).toBeGreaterThanOrEqual(6);
  });
});

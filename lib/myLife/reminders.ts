import { Notifications, requestPermissions, getPermissionStatus } from "../notificationService";
import { myLifeEnabled } from "../../constants/myLifeFlag";
import { activeWeekdays, ROUTINE_IDS, type RoutinesDoc, type RoutineId } from "./routines";
import { waterReminderHours, type HydrationDoc } from "./hydration";

// ─────────────────────────────────────────────────────────────────────────────
// My Life reminders — optional, local, and owned only by My Life.
//
// ── Only ever touches its own notifications ──────────────────────────────────
//
// Every identifier starts with MY_LIFE_PREFIX. Reconciling cancels and
// schedules ONLY those, so identity reminders, the reflection reminder and
// anything else the app schedules are never affected.
//
// It is also idempotent: `reconcile` works out the complete set that should
// exist and makes the device match it. That matters because the Notifications
// settings screen (context/NotificationsContext → cancelAllReminders) clears
// every scheduled notification on the device when its preferences change; My
// Life re-applies its own the next time one of its screens opens.
//
// ── Budget ───────────────────────────────────────────────────────────────────
//
// iOS keeps at most 64 pending local notifications per app. My Life uses at
// most 7 per routine (one per active weekday) + MAX_WATER_REMINDERS daily ones
// = 22, well clear of the identity reminders.
//
// In a build where My Life is not enabled, reconcile REMOVES any My Life
// reminder and schedules nothing.
// ─────────────────────────────────────────────────────────────────────────────

export const MY_LIFE_PREFIX = "becoming-mylife-";

/** The only screens a My Life reminder may open. */
export const MY_LIFE_REMINDER_ROUTES: string[] = ["/my-life-routines", "/my-life-hydration"];

export type PlannedReminder =
  | { id: string; kind: "weekly"; weekday: number; hour: number; minute: number; title: string; body: string; route: string }
  | { id: string; kind: "daily"; hour: number; minute: number; title: string; body: string; route: string };

const ROUTINE_COPY: Record<RoutineId, { title: string; body: string }> = {
  morning: { title: "Your morning routine", body: "Whenever you're ready. A lighter day counts too." },
  evening: { title: "Your evening routine", body: "A few quiet minutes to close the day." },
};

/** Everything My Life wants scheduled right now. Pure. */
export function planMyLifeReminders(routines: RoutinesDoc, hydration: HydrationDoc): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const id of ROUTINE_IDS) {
    const r = routines[id];
    if (!r.reminder.enabled) continue;
    for (const wd of activeWeekdays(r)) {
      out.push({
        id: `${MY_LIFE_PREFIX}routine-${id}-${wd}`, kind: "weekly",
        // expo-notifications weekdays are 1 (Sunday) … 7 (Saturday).
        weekday: wd + 1, hour: r.reminder.hour, minute: r.reminder.minute,
        ...ROUTINE_COPY[id], route: "/my-life-routines",
      });
    }
  }
  if (hydration.reminder.enabled) {
    waterReminderHours(hydration.reminder).forEach((hour, i) => {
      out.push({
        id: `${MY_LIFE_PREFIX}water-${i}`, kind: "daily", hour, minute: 0,
        title: "A glass of water", body: "A small sip is enough.", route: "/my-life-hydration",
      });
    });
  }
  return out;
}

export type ReconcileResult = { scheduled: number; cancelled: number; permission: boolean };

/**
 * Make the device's My Life reminders match the plan. Never touches any other
 * notification. Asks for permission only when `ask` is true (i.e. the person
 * just switched a reminder on) — never just because a screen opened.
 */
export async function reconcileMyLifeReminders(
  routines: RoutinesDoc, hydration: HydrationDoc, opts: { ask?: boolean } = {},
): Promise<ReconcileResult> {
  const plan = myLifeEnabled() ? planMyLifeReminders(routines, hydration) : [];
  let permission = await getPermissionStatus().catch(() => false);
  if (plan.length && !permission && opts.ask) permission = await requestPermissions().catch(() => false);

  const existing = await Notifications.getAllScheduledNotificationsAsync().catch(() => [] as any[]);
  const ours = existing.filter((n: any) => typeof n.identifier === "string" && n.identifier.startsWith(MY_LIFE_PREFIX));
  // Cancel all of ours and lay the plan down again: simplest way to guarantee
  // a changed time or a removed day never leaves an old one behind.
  for (const n of ours) await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {});

  let scheduled = 0;
  if (permission) {
    for (const p of plan) {
      const trigger = p.kind === "weekly"
        ? { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: p.weekday, hour: p.hour, minute: p.minute }
        : { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: p.hour, minute: p.minute };
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: p.id,
          content: { title: p.title, body: p.body, data: { type: "my_life_reminder", route: p.route } },
          trigger: trigger as any,
        });
        scheduled++;
      } catch (e: any) {
        if (__DEV__) console.warn("[MyLife] reminder not scheduled:", p.id, e?.message ?? e);
      }
    }
  }
  return { scheduled, cancelled: ours.length, permission };
}

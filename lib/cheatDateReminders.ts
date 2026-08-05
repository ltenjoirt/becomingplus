import * as Notifications from "expo-notifications";

// ── Cheat Sheet — Important Date reminders ─────────────────────────────────────
// Best-effort local notifications for a date's NEXT annual occurrence. Scheduled
// as a one-time trigger (fires the morning of); the Dates screen re-arms every
// reminder-on item on mount, so after one fires the next year's is re-scheduled.
// All calls are permission-gated and swallow errors so a reminder never blocks a save.

const PREFIX = "cheatdate_";
export const reminderId = (itemId: string) => PREFIX + itemId;

// The next annual occurrence of `iso`'s month/day, from `from` (today or later).
export function nextOccurrence(iso: string, from: Date = new Date()): Date {
  const d = new Date(iso);
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let next = new Date(from.getFullYear(), d.getMonth(), d.getDate());
  if (next < today) next = new Date(from.getFullYear() + 1, d.getMonth(), d.getDate());
  return next;
}

export function daysUntil(iso: string, from: Date = new Date()): number {
  const next = nextOccurrence(iso, from);
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

async function ensurePermission(): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync() as any;
    if (cur.granted === true) return true;
    const req = await Notifications.requestPermissionsAsync() as any;
    return req.granted === true;
  } catch { return false; }
}

export async function scheduleDateReminder(itemId: string, title: string, iso: string): Promise<boolean> {
  try {
    if (!(await ensurePermission())) return false;
    const occ = nextOccurrence(iso);
    const when = new Date(occ.getFullYear(), occ.getMonth(), occ.getDate(), 9, 0, 0);
    await Notifications.cancelScheduledNotificationAsync(reminderId(itemId)).catch(() => {});
    if (when.getTime() <= Date.now()) return false; // occurrence already passed today
    await Notifications.scheduleNotificationAsync({
      identifier: reminderId(itemId),
      content: { title: "📅 Important date", body: `${title} is today!`, data: { type: "cheat_date" } },
      trigger: { date: when } as any,
    });
    return true;
  } catch { return false; }
}

export async function cancelDateReminder(itemId: string): Promise<void> {
  try { await Notifications.cancelScheduledNotificationAsync(reminderId(itemId)); } catch {}
}

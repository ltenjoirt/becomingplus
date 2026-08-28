import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { Notifications } from "./notificationService";
import { IDENTITY_REMINDERS } from "../constants/identityReminders";
import { planReminders, type PlannedReminder } from "./reminderSchedule";
import type { IdentityWord } from "../constants/todayContent";

/**
 * Today's identity reminders: schedule, cancel, and remember what was set.
 *
 * ── Why this is separate from lib/notificationService ───────────────────────
 *
 * That service is inherited from Us+. Its channels are named `usplus-*` and its
 * copy carries emojis, and both are wrong for Becoming+. Rather than restyle
 * notifications people already receive, this adds its own channel and its own
 * identifiers alongside. It reuses that service's permission helpers and its
 * configured handler, which are provider-level and correct.
 *
 * ── One day, one set ────────────────────────────────────────────────────────
 *
 * Everything is stored against a local date key. A new day cannot inherit
 * yesterday's reminders because yesterday's key is not today's, and scheduling
 * always cancels the previous set first — so pressing the button twice replaces
 * rather than doubles.
 */

export const IDENTITY_CHANNEL = "becoming-identity-reminders";
/** Notification identifiers. Stable, so a re-schedule replaces cleanly. */
const NID = (slot: number) => `becoming-identity-reminder-${slot}`;
const STORE_KEY = "becoming_identity_reminders_v1";

export type ReminderState = {
  /** Local date the reminders belong to. */
  date: string;
  identity: string;
  /** Expo identifiers, so they can be cancelled precisely. */
  ids: string[];
  /** ISO instants, for showing the user when they will arrive. */
  times: string[];
  enabled: boolean;
};

export type ScheduleOutcome =
  | { ok: true; state: ReminderState }
  | { ok: false; reason: "denied" | "too-late" | "no-identity" | "failed" };

// ── Storage ─────────────────────────────────────────────────────────────────

export async function readReminderState(): Promise<ReminderState | null> {
  try {
    const raw = await AsyncStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as ReminderState) : null;
  } catch { return null; }
}

async function writeReminderState(s: ReminderState | null): Promise<void> {
  try {
    if (s) await AsyncStorage.setItem(STORE_KEY, JSON.stringify(s));
    else await AsyncStorage.removeItem(STORE_KEY);
  } catch { /* a failed write costs the record, never the schedule */ }
}

/** Today's record, or null when the stored one belongs to an earlier day. */
export async function reminderStateFor(dateKey: string): Promise<ReminderState | null> {
  const s = await readReminderState();
  return s && s.date === dateKey ? s : null;
}

// ── Permission ──────────────────────────────────────────────────────────────

export type PermissionState = "granted" | "denied" | "undetermined";

export async function identityPermissionState(): Promise<PermissionState> {
  try {
    const r: any = await Notifications.getPermissionsAsync();
    if (r?.granted) return "granted";
    // canAskAgain false means the system prompt has already been answered, and
    // asking again would do nothing — the user has to go to Settings.
    return r?.canAskAgain === false ? "denied" : "undetermined";
  } catch { return "undetermined"; }
}

/**
 * Ask once, and only when it has not been asked before.
 *
 * Requesting again after a denial re-shows nothing on either platform, so the
 * caller needs the distinction to know whether to offer a Settings link.
 */
export async function ensureIdentityPermission(): Promise<PermissionState> {
  const current = await identityPermissionState();
  if (current !== "undetermined") return current;

  if (Platform.OS === "android") {
    // Becoming+'s own channel. Not the inherited usplus-* ones, whose names and
    // importance belong to a different product.
    await Notifications.setNotificationChannelAsync(IDENTITY_CHANNEL, {
      name: "Identity reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: "default",
    } as any).catch(() => {});
  }
  try {
    const r: any = await Notifications.requestPermissionsAsync();
    return r?.granted ? "granted" : "denied";
  } catch { return "denied"; }
}

// ── Content ─────────────────────────────────────────────────────────────────

/** Distinct reminders for the day, chosen without repeating within it. */
export function remindersFor(identity: string, count: number, seed: string): string[] {
  const pool = IDENTITY_REMINDERS[identity as IdentityWord] ?? [];
  if (pool.length === 0) return [];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const start = Math.abs(h) % pool.length;
  const out: string[] = [];
  for (let i = 0; i < Math.min(count, pool.length); i++) out.push(pool[(start + i) % pool.length]);
  return out;
}

// ── Scheduling ──────────────────────────────────────────────────────────────

/** Cancel today's set. Safe to call when nothing is scheduled. */
export async function cancelIdentityReminders(): Promise<void> {
  const s = await readReminderState();
  for (const id of s?.ids ?? []) {
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  }
  // Belt and braces: fixed identifiers mean a stale one can be cleared even if
  // the record was lost.
  for (let i = 0; i < 3; i++) {
    await Notifications.cancelScheduledNotificationAsync(NID(i)).catch(() => {});
  }
  await writeReminderState(null);
}

export type ScheduleInput = {
  identity: string;
  dateKey: string;
  now?: Date;
  count?: 1 | 2 | 3;
  preferredHours?: readonly number[];
};

/**
 * Schedule today's reminders, replacing any already set.
 *
 * Cancels first, unconditionally — that is what makes a second button press,
 * an identity change, or a settings change safe rather than cumulative.
 */
export async function scheduleIdentityReminders(input: ScheduleInput): Promise<ScheduleOutcome> {
  const identity = input.identity?.trim();
  if (!identity) return { ok: false, reason: "no-identity" };

  const permission = await ensureIdentityPermission();
  if (permission !== "granted") return { ok: false, reason: "denied" };

  const now = input.now ?? new Date();
  const planned: PlannedReminder[] = planReminders({
    now, count: input.count, preferredHours: input.preferredHours,
  });
  if (planned.length === 0) return { ok: false, reason: "too-late" };

  await cancelIdentityReminders();

  const bodies = remindersFor(identity, planned.length, `${identity}:${input.dateKey}`);
  const ids: string[] = [];
  const times: string[] = [];

  try {
    for (let i = 0; i < planned.length; i++) {
      const id = NID(i);
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: {
          // No title, so the body has the whole lock screen line to itself.
          title: "Becoming+",
          body: bodies[i] ?? bodies[0],
          // The tap handler opens this identity's content.
          data: { type: "identity_reminder", identity },
          ...(Platform.OS === "android" ? { channelId: IDENTITY_CHANNEL } : {}),
        },
        trigger: { type: "date", date: planned[i].at } as any,
      });
      ids.push(id);
      times.push(planned[i].at.toISOString());
    }
  } catch {
    await cancelIdentityReminders();
    return { ok: false, reason: "failed" };
  }

  const state: ReminderState = {
    date: input.dateKey, identity, ids, times, enabled: true,
  };
  await writeReminderState(state);
  return { ok: true, state };
}

/**
 * Re-schedule after a settings change, or clear when switched off.
 *
 * Goes through the same schedule path, so it cancels before it writes and
 * cannot leave a duplicate behind.
 */
export async function applyReminderSettings(input: ScheduleInput & { enabled: boolean }): Promise<ScheduleOutcome> {
  if (!input.enabled) {
    await cancelIdentityReminders();
    return { ok: true, state: { date: input.dateKey, identity: input.identity, ids: [], times: [], enabled: false } };
  }
  return scheduleIdentityReminders(input);
}

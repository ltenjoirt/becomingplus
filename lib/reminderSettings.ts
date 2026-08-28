import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import {
  applyReminderSettings, identityPermissionState, cancelIdentityReminders,
  type PermissionState,
} from "./identityReminderService";
import { EVENING_HOUR, LATEST_HOUR } from "./reminderSchedule";

/**
 * The user's standing preferences for identity reminders.
 *
 * ── Separate from today's scheduled set ─────────────────────────────────────
 *
 * lib/identityReminderService owns what is scheduled TODAY, keyed by date so a
 * new day starts clean. These are the preferences that outlive a day, so they
 * are stored under their own key and never expire.
 *
 * Every change reschedules through applyReminderSettings, which cancels before
 * it writes — so a settings change can only ever replace today's reminders, not
 * add to them.
 */

const KEY = "becoming_reminder_settings_v1";

export type ReminderFrequency = 1 | 2 | 3;

export type ReminderSettings = {
  enabled: boolean;
  frequency: ReminderFrequency;
  /** Local hours. Empty means "use the defaults in reminderSchedule". */
  hours: number[];
};

export const DEFAULT_SETTINGS: ReminderSettings = {
  enabled: true,
  frequency: 2,
  hours: [],
};

/** Times offered in Settings. Nothing at or after the 9pm cutoff is offerable. */
export const SELECTABLE_HOURS = [7, 9, 11, 13, 15, 17, EVENING_HOUR, 20]
  .filter((h) => h < LATEST_HOUR);

export function describeHours(hours: number[]): string {
  if (hours.length === 0) return "Automatic";
  const fmt = (h: number) => {
    const suffix = h < 12 ? "am" : "pm";
    const hour = h % 12 === 0 ? 12 : h % 12;
    return `${hour}${suffix}`;
  };
  return hours.slice().sort((a, b) => a - b).map(fmt).join(", ");
}

export async function readSettings(): Promise<ReminderSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    return {
      enabled:  parsed.enabled ?? DEFAULT_SETTINGS.enabled,
      frequency: ([1, 2, 3] as const).includes(parsed.frequency as ReminderFrequency)
        ? (parsed.frequency as ReminderFrequency) : DEFAULT_SETTINGS.frequency,
      // A stored hour outside the offerable range is dropped rather than
      // trusted — the cutoff may have moved since it was saved.
      hours: (parsed.hours ?? []).filter((h) => Number.isInteger(h) && h >= 0 && h < LATEST_HOUR),
    };
  } catch { return DEFAULT_SETTINGS; }
}

export async function writeSettings(s: ReminderSettings): Promise<void> {
  try { await AsyncStorage.setItem(KEY, JSON.stringify(s)); } catch { /* preference only */ }
}

export type UseReminderSettings = {
  settings: ReminderSettings;
  permission: PermissionState;
  loading: boolean;
  /** Applies a change and reschedules today in one step. */
  update: (patch: Partial<ReminderSettings>) => Promise<void>;
  refreshPermission: () => Promise<void>;
};

/**
 * Settings plus the live permission state, with rescheduling built in.
 *
 * `identity` and `dateKey` are passed in rather than read here so this stays
 * usable from Settings, where today's identity may legitimately be absent —
 * with no identity there is nothing to reschedule, and the preference is simply
 * saved for the next day.
 */
export function useIdentityReminderSettings(
  identity: string | null | undefined,
  dateKey: string,
): UseReminderSettings {
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_SETTINGS);
  const [permission, setPermission] = useState<PermissionState>("undetermined");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [s, p] = await Promise.all([readSettings(), identityPermissionState()]);
      if (cancelled) return;
      setSettings(s); setPermission(p); setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const refreshPermission = useCallback(async () => {
    setPermission(await identityPermissionState());
  }, []);

  const update = useCallback(async (patch: Partial<ReminderSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);              // optimistic: the control should not lag the tap
    await writeSettings(next);

    // Switched off, or nothing to schedule for — clear rather than reschedule.
    if (!next.enabled || !identity?.trim()) {
      await cancelIdentityReminders();
      return;
    }
    await applyReminderSettings({
      enabled: true,
      identity: identity.trim(),
      dateKey,
      count: next.frequency,
      preferredHours: next.hours.length ? next.hours : undefined,
    });
    await refreshPermission();
  }, [settings, identity, dateKey, refreshPermission]);

  return { settings, permission, loading, update, refreshPermission };
}

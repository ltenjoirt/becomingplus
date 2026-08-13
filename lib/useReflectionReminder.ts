// ─────────────────────────────────────────────────────────────────────────────
// Keeping the evening reminder in step with the time the user chose.
//
// The reflection time lives on the user's profile and can change in Settings,
// so the notification has to be rescheduled when it does — otherwise the nudge
// keeps arriving at whatever hour they first picked during onboarding.
//
// One repeating notification with a fixed identifier: rescheduling replaces it,
// and there is never more than one. Cancelled outright when notifications are
// switched off, so turning them off actually turns them off.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef } from "react";
import {
  scheduleReflectionReminder, cancelReflectionReminder,
} from "./notificationService";
import { reflectionTimeOrDefault } from "./reflectionTime";

export type ReflectionReminderInput = {
  /** "HH:MM" from the user's profile. Undefined falls back to the default. */
  reflectionTime?: string | null;
  /** The user's notification preference. False cancels rather than schedules. */
  enabled?: boolean;
  /** Today's identity, so the nudge can name what they chose. Optional. */
  identity?: string | null;
};

/**
 * Schedule, reschedule, or cancel — whenever the inputs actually change.
 *
 * The guard matters: this hook sits in the root layout and would otherwise
 * rewrite the same notification on every render of the app.
 */
export function useReflectionReminder(o: ReflectionReminderInput): void {
  const { hour, minute } = reflectionTimeOrDefault(o.reflectionTime);
  const enabled = o.enabled !== false;
  const identity = o.identity?.trim() || "";

  const last = useRef<string | null>(null);

  useEffect(() => {
    const key = `${enabled}|${hour}:${minute}|${identity}`;
    if (last.current === key) return;
    last.current = key;

    if (!enabled) {
      cancelReflectionReminder().catch(() => {});
      return;
    }
    scheduleReflectionReminder(hour, minute, identity || undefined).catch(() => {});
  }, [enabled, hour, minute, identity]);
}

import { useEffect, useState } from "react";
import { devNow } from "./devClock";

// ─────────────────────────────────────────────────────────────────────────────
// When Reflect Tonight becomes available.
//
// The second half of the daily loop:
//
//   BUILD YOUR FOUNDATION → LIVE IT → REFLECT TONIGHT → REPEAT TOMORROW
//
// Availability is COMPUTED from the local clock, never stored and never pushed.
// That is what makes reopening the app at 10:15pm work without the app having
// been running at 8:30pm: there is no event to have missed, only a comparison.
//
// Times are "HH:MM" in 24-hour local time. No timezone, no offset, no instant —
// a person's evening is a wall-clock fact about where they are, and storing an
// absolute time would move their reflection when they travelled.
// ─────────────────────────────────────────────────────────────────────────────

/** 8:30 PM. Late enough that the day has happened, early enough to be awake. */
export const DEFAULT_REFLECTION_TIME = "20:30";

export type ReflectionTime = string;   // "HH:MM"

export function parseReflectionTime(value?: string | null): { hour: number; minute: number } | null {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

/** Falls back to the default rather than ever returning nothing. */
export function reflectionTimeOrDefault(value?: string | null): { hour: number; minute: number } {
  return parseReflectionTime(value) ?? parseReflectionTime(DEFAULT_REFLECTION_TIME)!;
}

/** "20:30" → "8:30 PM". */
export function formatReflectionTime(value?: string | null): string {
  const { hour, minute } = reflectionTimeOrDefault(value);
  const period = hour < 12 ? "AM" : "PM";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:${String(minute).padStart(2, "0")} ${period}`;
}

export function toReflectionTime(hour: number, minute: number): ReflectionTime {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Today's reflection moment, as a local Date. */
export function reflectionMomentOn(day: Date, value?: string | null): Date {
  const { hour, minute } = reflectionTimeOrDefault(value);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);
}

/**
 * Has the moment arrived today?
 *
 * Once true it stays true for the rest of the calendar day — the card is never
 * hidden again for being late, because there is no such thing as too late to
 * look back at your own day.
 */
export function isReflectionTimeReached(value: string | null | undefined, now: Date = devNow()): boolean {
  return now.getTime() >= reflectionMomentOn(now, value).getTime();
}

/**
 * The next instant the answer changes — today's moment, or midnight.
 *
 * The screen schedules a single timer against this rather than polling, so a
 * card that becomes available while the app is open appears on its own.
 */
export function nextReflectionBoundary(value: string | null | undefined, now: Date = devNow()): Date {
  const moment = reflectionMomentOn(now, value);
  if (now.getTime() < moment.getTime()) return moment;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
}

// ── What the Today card shows ────────────────────────────────────────────────

export type ReflectionCardState =
  /** Before the chosen time. The day is not over; do not add a task to it. */
  | "hidden"
  /** The full flow — there is a Foundation to look back on. */
  | "reflect"
  /** The moment arrived but no Foundation was built. A lighter, optional ask. */
  | "lookBack"
  /** Done. Stays for the rest of the day as evidence the loop closed. */
  | "complete";

/**
 * The one decision about the card, in one place.
 *
 * Foundation completion and Reflection completion are SEPARATE facts. A
 * finished Foundation never implies a finished Reflection — that is the whole
 * point of the second half of the loop — and this function is written so the
 * two can never be conflated by accident.
 */
export function reflectionCardState(input: {
  timeReached: boolean;
  foundationComplete: boolean;
  reflectionComplete: boolean;
}): ReflectionCardState {
  if (input.reflectionComplete) return "complete";
  if (!input.timeReached) return "hidden";
  return input.foundationComplete ? "reflect" : "lookBack";
}

export const REFLECTION_CARD_COPY = {
  reflect:  { title: "Reflect Tonight",    subtitle: "How did today go?" },
  lookBack: { title: "Look Back",          subtitle: "How did today go?" },
  complete: { title: "Today's Reflection", subtitle: "You looked back honestly." },
} as const;

// ── The hook ─────────────────────────────────────────────────────────────────

/**
 * True once the chosen time has passed today, re-rendering when it does.
 *
 * One timer to the next boundary, re-armed each time. Nothing polls, and the
 * value is correct the instant it is read — so opening the app hours late shows
 * the card immediately without any catch-up logic.
 */
export function useReflectionTimeReached(value: string | null | undefined): boolean {
  const [reached, setReached] = useState(() => isReflectionTimeReached(value));

  useEffect(() => {
    setReached(isReflectionTimeReached(value));
    const now = devNow();
    const ms = Math.max(1000, nextReflectionBoundary(value, now).getTime() - now.getTime());
    const t = setTimeout(() => setReached(isReflectionTimeReached(value)), ms + 500);
    return () => clearTimeout(t);
  }, [value, reached]);

  return reached;
}

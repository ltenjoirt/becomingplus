// ─────────────────────────────────────────────────────────────────────────────
// Connect — daily action selection and completion.
//
// Pure and dependency-free. No React, no Firestore, no clock of its own — every
// function that needs "now" takes it as an argument.
//
// Mirrors `lib/speakLife.ts` deliberately: same local day key, same
// "completedDate" completion test, same shape of daily pick. Two daily
// practices behaving differently would be a worse product than two behaving
// identically, and it means Home reads both the same way.
// ─────────────────────────────────────────────────────────────────────────────

import { CONNECT_ACTIONS, type ConnectAction } from "../constants/connectContent";

export type ConnectData = {
  /** Local date key of the last completed day, e.g. "2026-8-9". */
  completedDate?: string;
  /** Which action was actually done, so re-opening shows that one back. */
  completed?: { date: string; actionId: string; text: string };
};

export const EMPTY_CONNECT: ConnectData = {};

/** Local, never UTC — matches `lib/speakLife.localDayKey` exactly. */
export function localDayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function isCompletedToday(d: ConnectData | null, now: Date = new Date()): boolean {
  return !!d?.completedDate && d.completedDate === localDayKey(now);
}

/** The actions available to this user. Faith-gated ones drop out when off. */
export function actionPool(faithEnabled: boolean = true): ConnectAction[] {
  return CONNECT_ACTIONS.filter(a => faithEnabled || !a.faithBased);
}

export function actionById(id: string): ConnectAction | null {
  return CONNECT_ACTIONS.find(a => a.id === id) ?? null;
}

/**
 * Today's action.
 *
 * Index-based on the day number, so it is FIXED for the whole local day and
 * rotates predictably rather than randomly — a random draw would sometimes
 * repeat two days running, which reads as a bug.
 *
 * `offset` is "Give Me Another": it steps forward through the pool and wraps,
 * so the user can always reach a different action and can always get back to
 * the first one. It is screen state, not stored — a rotation is a preference
 * for the next few seconds, not a fact worth persisting.
 */
export function actionForDay(
  now: Date = new Date(),
  faithEnabled: boolean = true,
  offset: number = 0,
): ConnectAction | null {
  const pool = actionPool(faithEnabled);
  if (pool.length === 0) return null;
  const dayNumber = Math.floor(
    new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000,
  );
  const i = (((dayNumber + offset) % pool.length) + pool.length) % pool.length;
  return pool[i];
}

/** What the user actually did today, or null. Survives a restart within the day. */
export function completedToday(
  d: ConnectData | null,
  now: Date = new Date(),
): { actionId: string; text: string } | null {
  if (!d?.completed || d.completed.date !== localDayKey(now)) return null;
  return { actionId: d.completed.actionId, text: d.completed.text };
}

/**
 * Record the action as done and complete the day, in one step.
 *
 * ONE completion per calendar day: doing it again on the same day replaces the
 * recorded action rather than adding a second, and `completedDate` is simply
 * re-stamped with the same key. The action text is snapshot alongside the id so
 * a later edit to the library can never rewrite what someone actually did.
 */
export function withCompleted(
  d: ConnectData,
  action: ConnectAction,
  now: Date = new Date(),
): ConnectData {
  return {
    ...d,
    completedDate: localDayKey(now),
    completed: { date: localDayKey(now), actionId: action.id, text: action.text },
  };
}

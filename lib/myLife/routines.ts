// ─────────────────────────────────────────────────────────────────────────────
// My Life — daily routines (model).
//
// Two routines, Morning and Evening, each an ordered list of habits. Pure and
// clock-free: anything that needs "today" takes a local date key.
//
// ── Built for real life ──────────────────────────────────────────────────────
//
// People's capacity changes — illness, injury, a new baby, a hard season — so
// routines bend instead of breaking:
//
//   • Each habit can have a LIGHTER VERSION ("2 minutes of stretching" instead
//     of "20-minute run"), shown whenever someone marks today a gentle day.
//   • A GENTLE DAY is one tap. It changes what is asked, not what is recorded:
//     history simply notes the day was gentle. Nothing is lost or "broken".
//   • A habit can be PAUSED without deleting it, and each habit can be set to
//     specific days of the week.
//
// There is no streak here and nothing is scored. History shows what was done,
// day by day, and nothing else.
// ─────────────────────────────────────────────────────────────────────────────

export type RoutineId = "morning" | "evening";
export const ROUTINE_IDS: RoutineId[] = ["morning", "evening"];

/** 0 = Sunday … 6 = Saturday (JavaScript's getDay). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export type Habit = {
  id: string;
  title: string;
  /** Optional smaller version, used on gentle days. */
  lighter?: string;
  /** Days of the week it is scheduled. Never empty (an empty set means every day). */
  days: Weekday[];
  /** Kept but not asked for. */
  paused?: boolean;
};

export type Reminder = { enabled: boolean; hour: number; minute: number };

export type Routine = {
  id: RoutineId;
  habits: Habit[];
  reminder: Reminder;
};

export type DayLog = {
  /** Habit ids marked done that day. */
  done: string[];
  /** Marked as a gentle day: lighter versions were shown. */
  gentle?: boolean;
};

export type RoutinesDoc = {
  version: number;
  morning: Routine;
  evening: Routine;
  /** Keyed by local date, YYYY-MM-DD. Pruned to HISTORY_DAYS. */
  days: Record<string, DayLog>;
  updatedAt: number;
};

export const ROUTINES_VERSION = 1;
export const MAX_HABITS = 20;
export const MAX_TITLE = 80;
/** Days of history kept. A year and a bit; keeps the document small. */
export const HISTORY_DAYS = 400;

const DEFAULT_REMINDER: Record<RoutineId, Reminder> = {
  morning: { enabled: false, hour: 7, minute: 0 },
  evening: { enabled: false, hour: 21, minute: 0 },
};

export function emptyRoutines(): RoutinesDoc {
  return {
    version: ROUTINES_VERSION,
    morning: { id: "morning", habits: [], reminder: { ...DEFAULT_REMINDER.morning } },
    evening: { id: "evening", habits: [], reminder: { ...DEFAULT_REMINDER.evening } },
    days: {},
    updatedAt: 0,
  };
}

// ── Reading stored data ──────────────────────────────────────────────────────

const clampInt = (v: unknown, lo: number, hi: number, dflt: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : dflt;

function sanitiseDays(v: unknown): Weekday[] {
  const set = new Set<Weekday>();
  if (Array.isArray(v)) for (const d of v) if (typeof d === "number" && d >= 0 && d <= 6) set.add(Math.round(d) as Weekday);
  return set.size ? ALL_DAYS.filter(d => set.has(d)) : [...ALL_DAYS];
}

function sanitiseHabit(v: unknown): Habit | null {
  if (!v || typeof v !== "object") return null;
  const h = v as Record<string, unknown>;
  if (typeof h.id !== "string" || !h.id) return null;
  const title = typeof h.title === "string" ? h.title.trim().slice(0, MAX_TITLE) : "";
  if (!title) return null;
  const lighter = typeof h.lighter === "string" && h.lighter.trim() ? h.lighter.trim().slice(0, MAX_TITLE) : undefined;
  return { id: h.id, title, ...(lighter ? { lighter } : {}), days: sanitiseDays(h.days), ...(h.paused === true ? { paused: true } : {}) };
}

function sanitiseRoutine(v: unknown, id: RoutineId): Routine {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  const habits = (Array.isArray(r.habits) ? r.habits : [])
    .map(sanitiseHabit)
    .filter((h): h is Habit => !!h && !seen.has(h.id) && (seen.add(h.id), true))
    .slice(0, MAX_HABITS);
  const rem = (r.reminder && typeof r.reminder === "object" ? r.reminder : {}) as Record<string, unknown>;
  return {
    id, habits,
    reminder: {
      enabled: rem.enabled === true,
      hour: clampInt(rem.hour, 0, 23, DEFAULT_REMINDER[id].hour),
      minute: clampInt(rem.minute, 0, 59, DEFAULT_REMINDER[id].minute),
    },
  };
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function sanitiseRoutines(raw: unknown): RoutinesDoc {
  if (!raw || typeof raw !== "object") return emptyRoutines();
  const r = raw as Record<string, unknown>;
  const days: Record<string, DayLog> = {};
  if (r.days && typeof r.days === "object") {
    for (const [k, v] of Object.entries(r.days as Record<string, unknown>)) {
      if (!DATE_KEY.test(k) || !v || typeof v !== "object") continue;
      const d = v as Record<string, unknown>;
      const done = Array.isArray(d.done) ? [...new Set(d.done.filter((x): x is string => typeof x === "string"))] : [];
      days[k] = { done, ...(d.gentle === true ? { gentle: true } : {}) };
    }
  }
  return {
    version: ROUTINES_VERSION,
    morning: sanitiseRoutine(r.morning, "morning"),
    evening: sanitiseRoutine(r.evening, "evening"),
    days: prune(days),
    updatedAt: typeof r.updatedAt === "number" && r.updatedAt > 0 ? r.updatedAt : 0,
  };
}

function prune(days: Record<string, DayLog>): Record<string, DayLog> {
  const keys = Object.keys(days).sort();
  if (keys.length <= HISTORY_DAYS) return days;
  const keep = new Set(keys.slice(-HISTORY_DAYS));
  return Object.fromEntries(Object.entries(days).filter(([k]) => keep.has(k)));
}

// ── Dates ────────────────────────────────────────────────────────────────────

/** Weekday of a local date key, without any timezone conversion. */
export function weekdayOf(dateKey: string): Weekday {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).getDay() as Weekday;
}

/** The `n` local date keys ending at `endKey`, newest first. */
export function lastDays(endKey: string, n: number): string[] {
  const [y, m, d] = endKey.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = new Date(y, m - 1, d - i);
    out.push(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`);
  }
  return out;
}

// ── Editing a routine ────────────────────────────────────────────────────────

const touch = (doc: RoutinesDoc, now: number): RoutinesDoc => ({ ...doc, updatedAt: now });

function withRoutine(doc: RoutinesDoc, id: RoutineId, f: (r: Routine) => Routine, now: number): RoutinesDoc {
  return touch({ ...doc, [id]: f(doc[id]) }, now);
}

export function newHabitId(now: number, rand: () => number = Math.random): string {
  return `h${now.toString(36)}${Math.floor(rand() * 1e6).toString(36)}`;
}

/** Add a habit at the end. Ignored if the title is empty or the routine is full. */
export function addHabit(doc: RoutinesDoc, id: RoutineId, title: string, now: number, habitId = newHabitId(now)): RoutinesDoc {
  const t = title.trim().slice(0, MAX_TITLE);
  if (!t || doc[id].habits.length >= MAX_HABITS) return doc;
  return withRoutine(doc, id, r => ({ ...r, habits: [...r.habits, { id: habitId, title: t, days: [...ALL_DAYS] }] }), now);
}

export type HabitPatch = { title?: string; lighter?: string; days?: Weekday[]; paused?: boolean };

/** Edit a habit. An empty title is refused; an empty `lighter` clears it. */
export function updateHabit(doc: RoutinesDoc, id: RoutineId, habitId: string, patch: HabitPatch, now: number): RoutinesDoc {
  return withRoutine(doc, id, r => ({
    ...r,
    habits: r.habits.map(h => {
      if (h.id !== habitId) return h;
      const title = patch.title !== undefined ? patch.title.trim().slice(0, MAX_TITLE) || h.title : h.title;
      const next: Habit = { ...h, title };
      if (patch.lighter !== undefined) {
        const l = patch.lighter.trim().slice(0, MAX_TITLE);
        if (l) next.lighter = l; else delete next.lighter;
      }
      if (patch.days !== undefined) next.days = sanitiseDays(patch.days);
      if (patch.paused !== undefined) { if (patch.paused) next.paused = true; else delete next.paused; }
      return next;
    }),
  }), now);
}

/** Remove a habit. Past days keep their record of it. */
export function removeHabit(doc: RoutinesDoc, id: RoutineId, habitId: string, now: number): RoutinesDoc {
  return withRoutine(doc, id, r => ({ ...r, habits: r.habits.filter(h => h.id !== habitId) }), now);
}

/** Move a habit one place up (-1) or down (+1). */
export function moveHabit(doc: RoutinesDoc, id: RoutineId, habitId: string, by: -1 | 1, now: number): RoutinesDoc {
  const habits = [...doc[id].habits];
  const i = habits.findIndex(h => h.id === habitId);
  const j = i + by;
  if (i < 0 || j < 0 || j >= habits.length) return doc;
  [habits[i], habits[j]] = [habits[j], habits[i]];
  return withRoutine(doc, id, r => ({ ...r, habits }), now);
}

export function setReminder(doc: RoutinesDoc, id: RoutineId, reminder: Partial<Reminder>, now: number): RoutinesDoc {
  return withRoutine(doc, id, r => ({
    ...r,
    reminder: {
      enabled: reminder.enabled ?? r.reminder.enabled,
      hour: clampInt(reminder.hour, 0, 23, r.reminder.hour),
      minute: clampInt(reminder.minute, 0, 59, r.reminder.minute),
    },
  }), now);
}

// ── A day ────────────────────────────────────────────────────────────────────

/** The habits asked for on a date: scheduled that weekday and not paused. */
export function habitsFor(routine: Routine, dateKey: string): Habit[] {
  const wd = weekdayOf(dateKey);
  return routine.habits.filter(h => !h.paused && h.days.includes(wd));
}

export function dayLog(doc: RoutinesDoc, dateKey: string): DayLog {
  return doc.days[dateKey] ?? { done: [] };
}

/** Tick or untick a habit for a date. */
export function toggleDone(doc: RoutinesDoc, dateKey: string, habitId: string, now: number): RoutinesDoc {
  const log = dayLog(doc, dateKey);
  const done = log.done.includes(habitId) ? log.done.filter(x => x !== habitId) : [...log.done, habitId];
  return touch({ ...doc, days: prune({ ...doc.days, [dateKey]: { ...log, done } }) }, now);
}

/** Mark a date gentle (lighter versions shown) or not. */
export function setGentle(doc: RoutinesDoc, dateKey: string, gentle: boolean, now: number): RoutinesDoc {
  const log = { ...dayLog(doc, dateKey) };
  if (gentle) log.gentle = true; else delete log.gentle;
  return touch({ ...doc, days: prune({ ...doc.days, [dateKey]: log }) }, now);
}

/** What a habit says on a given day: its lighter version on a gentle day, if it has one. */
export function habitLabel(h: Habit, gentle: boolean): string {
  return gentle && h.lighter ? h.lighter : h.title;
}

export type RoutineDay = { done: number; asked: number };

/** How much of one routine was done on a date, counting only what was asked. */
export function routineDay(doc: RoutinesDoc, id: RoutineId, dateKey: string): RoutineDay {
  const asked = habitsFor(doc[id], dateKey);
  const done = dayLog(doc, dateKey).done;
  return { done: asked.filter(h => done.includes(h.id)).length, asked: asked.length };
}

export type HistoryRow = { date: string; morning: RoutineDay; evening: RoutineDay; gentle: boolean };

/**
 * The last `n` days, newest first. Days before any habit existed simply show
 * zero asked — there is no "missed" state, only what happened.
 */
export function routineHistory(doc: RoutinesDoc, endKey: string, n: number): HistoryRow[] {
  return lastDays(endKey, n).map(date => ({
    date,
    morning: routineDay(doc, "morning", date),
    evening: routineDay(doc, "evening", date),
    gentle: dayLog(doc, date).gentle === true,
  }));
}

/** Weekdays a routine has anything scheduled on — when its reminder is useful. */
export function activeWeekdays(routine: Routine): Weekday[] {
  const set = new Set<Weekday>();
  for (const h of routine.habits) if (!h.paused) for (const d of h.days) set.add(d);
  return ALL_DAYS.filter(d => set.has(d));
}

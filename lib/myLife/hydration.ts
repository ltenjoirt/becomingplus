// ─────────────────────────────────────────────────────────────────────────────
// My Life — hydration (model).
//
// Everything is stored in MILLILITRES; ounces are a display choice. That way a
// person can switch units at any time and nothing they logged changes.
// US fluid ounce: 29.5735 ml.
// ─────────────────────────────────────────────────────────────────────────────

export type WaterUnit = "oz" | "ml";
export const ML_PER_OZ = 29.5735;

export type WaterEntry = { id: string; ml: number; at: number };

export type WaterReminder = {
  enabled: boolean;
  /** First and last reminder hour (local), inclusive. */
  startHour: number;
  endHour: number;
  /** Hours between reminders. */
  everyHours: number;
};

export type HydrationDoc = {
  version: number;
  unit: WaterUnit;
  goalMl: number;
  /** Quick-add buttons, in ml. */
  quickAddMl: number[];
  reminder: WaterReminder;
  /** Keyed by local date, YYYY-MM-DD. */
  days: Record<string, WaterEntry[]>;
  updatedAt: number;
};

export const HYDRATION_VERSION = 1;
export const MIN_GOAL_ML = 250;
export const MAX_GOAL_ML = 8000;
export const MAX_ENTRY_ML = 3000;
export const HISTORY_DAYS = 400;
/** Never more than this many water reminders a day — iOS caps scheduled notifications. */
export const MAX_WATER_REMINDERS = 8;

export const DEFAULT_QUICK_ADD: Record<WaterUnit, number[]> = {
  oz: [8, 12, 16].map(o => Math.round(o * ML_PER_OZ)),
  ml: [250, 350, 500],
};

export function emptyHydration(): HydrationDoc {
  return {
    version: HYDRATION_VERSION,
    unit: "oz",
    goalMl: Math.round(64 * ML_PER_OZ),
    quickAddMl: [...DEFAULT_QUICK_ADD.oz],
    reminder: { enabled: false, startHour: 9, endHour: 19, everyHours: 2 },
    days: {},
    updatedAt: 0,
  };
}

// ── Units ────────────────────────────────────────────────────────────────────

/** Millilitres → the number shown, rounded sensibly for the unit. */
export function toUnit(ml: number, unit: WaterUnit): number {
  return unit === "oz" ? Math.round(ml / ML_PER_OZ) : Math.round(ml);
}

/** A number typed in the person's unit → millilitres. */
export function fromUnit(amount: number, unit: WaterUnit): number {
  return Math.round(unit === "oz" ? amount * ML_PER_OZ : amount);
}

export function formatAmount(ml: number, unit: WaterUnit): string {
  return unit === "oz" ? `${toUnit(ml, "oz")} oz` : ml >= 1000 ? `${(ml / 1000).toFixed(ml % 1000 === 0 ? 0 : 1)} L` : `${Math.round(ml)} ml`;
}

// ── Reading stored data ──────────────────────────────────────────────────────

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const num = (v: unknown, lo: number, hi: number, dflt: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : dflt;

export function sanitiseHydration(raw: unknown): HydrationDoc {
  const base = emptyHydration();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const unit: WaterUnit = r.unit === "ml" ? "ml" : "oz";
  const quick = Array.isArray(r.quickAddMl)
    ? r.quickAddMl.map(v => num(v, 1, MAX_ENTRY_ML, 0)).filter(v => v > 0).slice(0, 4)
    : [];
  const rem = (r.reminder && typeof r.reminder === "object" ? r.reminder : {}) as Record<string, unknown>;
  const startHour = num(rem.startHour, 0, 23, base.reminder.startHour);
  const endHour = Math.max(startHour, num(rem.endHour, 0, 23, base.reminder.endHour));
  const days: Record<string, WaterEntry[]> = {};
  if (r.days && typeof r.days === "object") {
    for (const [k, v] of Object.entries(r.days as Record<string, unknown>)) {
      if (!DATE_KEY.test(k) || !Array.isArray(v)) continue;
      const entries = v
        .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
        .filter(e => typeof e.id === "string" && typeof e.ml === "number" && e.ml > 0)
        .map(e => ({ id: e.id as string, ml: Math.min(MAX_ENTRY_ML, Math.round(e.ml as number)), at: typeof e.at === "number" ? e.at : 0 }));
      if (entries.length) days[k] = entries;
    }
  }
  return {
    version: HYDRATION_VERSION,
    unit,
    goalMl: num(r.goalMl, MIN_GOAL_ML, MAX_GOAL_ML, base.goalMl),
    quickAddMl: quick.length ? quick : [...DEFAULT_QUICK_ADD[unit]],
    reminder: { enabled: rem.enabled === true, startHour, endHour, everyHours: num(rem.everyHours, 1, 6, base.reminder.everyHours) },
    days: prune(days),
    updatedAt: typeof r.updatedAt === "number" && r.updatedAt > 0 ? r.updatedAt : 0,
  };
}

function prune<T>(days: Record<string, T>): Record<string, T> {
  const keys = Object.keys(days).sort();
  if (keys.length <= HISTORY_DAYS) return days;
  const keep = new Set(keys.slice(-HISTORY_DAYS));
  return Object.fromEntries(Object.entries(days).filter(([k]) => keep.has(k)));
}

// ── Changes ──────────────────────────────────────────────────────────────────

export function newEntryId(now: number, rand: () => number = Math.random): string {
  return `w${now.toString(36)}${Math.floor(rand() * 1e6).toString(36)}`;
}

/** Log a drink. Ignores zero, negative and absurd amounts. */
export function addWater(doc: HydrationDoc, dateKey: string, ml: number, now: number, id = newEntryId(now)): HydrationDoc {
  const amount = Math.round(ml);
  if (!(amount > 0) || amount > MAX_ENTRY_ML) return doc;
  const today = doc.days[dateKey] ?? [];
  return { ...doc, days: prune({ ...doc.days, [dateKey]: [...today, { id, ml: amount, at: now }] }), updatedAt: now };
}

/** Remove one entry (undo, or a mistake). */
export function removeWater(doc: HydrationDoc, dateKey: string, entryId: string, now: number): HydrationDoc {
  const today = (doc.days[dateKey] ?? []).filter(e => e.id !== entryId);
  const days = { ...doc.days };
  if (today.length) days[dateKey] = today; else delete days[dateKey];
  return { ...doc, days, updatedAt: now };
}

/** Undo the most recent entry of the day, if any. */
export function undoLastWater(doc: HydrationDoc, dateKey: string, now: number): HydrationDoc {
  const today = doc.days[dateKey] ?? [];
  if (!today.length) return doc;
  const last = [...today].sort((a, b) => a.at - b.at)[today.length - 1];
  return removeWater(doc, dateKey, last.id, now);
}

/** Switch the display unit, and bring default quick-adds along with it. */
export function setUnit(doc: HydrationDoc, unit: WaterUnit, now: number): HydrationDoc {
  if (unit === doc.unit) return doc;
  const usingDefaults = doc.quickAddMl.join() === DEFAULT_QUICK_ADD[doc.unit].join();
  return { ...doc, unit, quickAddMl: usingDefaults ? [...DEFAULT_QUICK_ADD[unit]] : doc.quickAddMl, updatedAt: now };
}

export function setGoal(doc: HydrationDoc, goalMl: number, now: number): HydrationDoc {
  return { ...doc, goalMl: num(goalMl, MIN_GOAL_ML, MAX_GOAL_ML, doc.goalMl), updatedAt: now };
}

export function setWaterReminder(doc: HydrationDoc, patch: Partial<WaterReminder>, now: number): HydrationDoc {
  const r = { ...doc.reminder, ...patch };
  const startHour = num(r.startHour, 0, 23, doc.reminder.startHour);
  return {
    ...doc,
    reminder: {
      enabled: !!r.enabled,
      startHour,
      endHour: Math.max(startHour, num(r.endHour, 0, 23, doc.reminder.endHour)),
      everyHours: num(r.everyHours, 1, 6, doc.reminder.everyHours),
    },
    updatedAt: now,
  };
}

// ── Reading a day ────────────────────────────────────────────────────────────

export function totalMl(doc: HydrationDoc, dateKey: string): number {
  return (doc.days[dateKey] ?? []).reduce((s, e) => s + e.ml, 0);
}

export function entriesFor(doc: HydrationDoc, dateKey: string): WaterEntry[] {
  return [...(doc.days[dateKey] ?? [])].sort((a, b) => b.at - a.at);
}

/** Reminder hours from start to end, every N hours, never more than the cap. */
export function waterReminderHours(r: WaterReminder): number[] {
  const out: number[] = [];
  for (let h = r.startHour; h <= r.endHour && out.length < MAX_WATER_REMINDERS; h += r.everyHours) out.push(h);
  return out;
}

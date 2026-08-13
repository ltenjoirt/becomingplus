import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ── Dev Clock (development testing) ───────────────────────────────────────────
// THE app clock — the single answer to "what day is it, for Becoming+".
//
// In production the offset is always 0 (the setters are only reachable from the
// __DEV__-gated Dev Menu, and the persisted offset is only loaded under
// __DEV__), so `devNow()`/`devTodayStr()` are identical to real time.
//
// In development, shifting it moves EVERYTHING date-keyed at once — daily
// formation, the featured inspiration, the calendar, reflection availability and
// the historical archive — because all of them already read this and none of
// them keep a date of their own. That is the reason the Dev Menu has no separate
// fake-date logic: there is nowhere else for one to live. The offset is
// persisted so it survives soft reloads.
// ──────────────────────────────────────────────────────────────────────────────

const KEY = "devClock:offsetMs:v1";
let offsetMs = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

function persist() {
  emit();
  AsyncStorage.setItem(KEY, String(offsetMs)).catch(() => {});
}

// Load any persisted dev offset — DEV ONLY. Never called in production, so a
// production install can never inherit a simulated clock.
export function initDevClock(): void {
  if (!__DEV__) return;
  AsyncStorage.getItem(KEY).then(v => {
    const n = v ? parseInt(v, 10) : 0;
    if (!isNaN(n) && n !== 0) { offsetMs = n; emit(); }
  }).catch(() => {});
}

// PRODUCTION SAFETY: `getAppNow()`/`devNowMs()` return the REAL device time in
// any release build, unconditionally. The `__DEV__` guard means a simulated
// offset can never affect TestFlight / App Store users even if the offset were
// somehow non-zero — the override is ignored, not merely expected to be 0.
export function devNowMs(): number { return __DEV__ ? Date.now() + offsetMs : Date.now(); }
export function devNow(): Date { return new Date(devNowMs()); }
// Canonical app-clock alias — the single "what time is it, for the app" source.
export const getAppNow = devNow;
export function devTodayStr(): string {
  const d = devNow();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function getDevClockOffsetMs(): number { return __DEV__ ? offsetMs : 0; }
export function isDevClockShifted(): boolean { return __DEV__ && offsetMs !== 0; }

// Setters are no-ops outside development, so no code path (even a stray call)
// can install a simulated clock in a release build.
export function advanceMs(ms: number): void { if (!__DEV__) return; offsetMs += ms; persist(); }
export function advanceDays(days: number): void { if (!__DEV__) return; offsetMs += days * 86_400_000; persist(); }
// Set the simulated date to `dateStr` (YYYY-MM-DD), keeping the current time-of-day.
export function setDevDate(dateStr: string): boolean {
  if (!__DEV__) return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return false;
  const real = new Date();
  const target = new Date(+m[1], +m[2] - 1, +m[3], real.getHours(), real.getMinutes(), real.getSeconds());
  if (isNaN(target.getTime())) return false;
  offsetMs = target.getTime() - Date.now();
  persist();
  return true;
}
export function resetDevClock(): void { offsetMs = 0; persist(); AsyncStorage.removeItem(KEY).catch(() => {}); }

export function subscribeDevClock(l: () => void): () => void { listeners.add(l); return () => { listeners.delete(l); }; }
export function useDevClock(): number { return useSyncExternalStore(subscribeDevClock, getDevClockOffsetMs, getDevClockOffsetMs); }

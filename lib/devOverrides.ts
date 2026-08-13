import { useSyncExternalStore } from "react";

// ── Dev-only override store (development testing) ─────────────────────────────
//
// A tiny subscribable store the Dev Menu uses to bend runtime behaviour without
// touching the database. Every default is inert, and every getter is
// `__DEV__`-guarded, so a release build behaves exactly as if this file did not
// exist — the overrides are IGNORED in production, not merely expected to be
// unset.
//
// What used to live here (the Us+ "celebration window" force/expire) is gone
// with the feature it served.
// ──────────────────────────────────────────────────────────────────────────────

type DevOverrideState = {
  /**
   * Shifts which inspiration the featured card resolves to, WITHOUT touching
   * the daily rotation itself.
   *
   * The production rule is one inspiration per local day with no reroll, and
   * that stays true: the rotation is still a pure function of the date. This
   * only nudges the day index the dev build feeds it, so testing other
   * categories never introduces a reroll path a user could reach.
   */
  inspirationNudge: number;
  /** Opens the Today's Inspiration card straight onto its Think About It face. */
  forceThinkAboutIt: boolean;
  /** Surfaces state values in the UI for inspection. */
  debugLabels: boolean;
};

const INERT: DevOverrideState = {
  inspirationNudge: 0,
  forceThinkAboutIt: false,
  debugLabels: false,
};

let state: DevOverrideState = INERT;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

/** In production this always returns the inert defaults. */
const read = (): DevOverrideState => (__DEV__ ? state : INERT);

export const devOverrides = {
  getState: read,
  nudgeInspiration(by: number) {
    if (!__DEV__) return;
    state = { ...state, inspirationNudge: state.inspirationNudge + by };
    emit();
  },
  resetInspiration() {
    if (!__DEV__) return;
    state = { ...state, inspirationNudge: 0 };
    emit();
  },
  setForceThinkAboutIt(on: boolean) {
    if (!__DEV__) return;
    state = { ...state, forceThinkAboutIt: on };
    emit();
  },
  toggleDebugLabels(): boolean {
    if (!__DEV__) return false;
    state = { ...state, debugLabels: !state.debugLabels };
    emit();
    return state.debugLabels;
  },
  resetAll() {
    if (!__DEV__) return;
    state = INERT;
    emit();
  },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

export function useDevOverrides(): DevOverrideState {
  return useSyncExternalStore(devOverrides.subscribe, read, read);
}

/** The dev nudge applied to a day index. Always 0 in production. */
export function inspirationDayNudge(): number {
  return __DEV__ ? state.inspirationNudge : 0;
}

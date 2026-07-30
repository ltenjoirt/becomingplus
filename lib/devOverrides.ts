import { useSyncExternalStore } from "react";

// ── Dev-only override store (development testing) ─────────────────────────────
// A tiny subscribable store the Dev Menu's testing tools use to override runtime
// state without touching the database — e.g. force/expire the Daily Check-In
// celebration window, or toggle debug labels. Defaults are inert ("auto" /
// false), so in production (where the Dev Menu never mounts and never calls the
// setters) behavior is identical to having no overrides at all. Plain module —
// safe to import anywhere.
// ──────────────────────────────────────────────────────────────────────────────

export type CelebrationOverride = "auto" | "force" | "expire";

type DevOverrideState = {
  celebration: CelebrationOverride;
  debugLabels: boolean;
};

let state: DevOverrideState = { celebration: "auto", debugLabels: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export const devOverrides = {
  getState: (): DevOverrideState => state,
  setCelebration(c: CelebrationOverride) { state = { ...state, celebration: c }; emit(); },
  toggleDebugLabels(): boolean { state = { ...state, debugLabels: !state.debugLabels }; emit(); return state.debugLabels; },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

export function useDevOverrides(): DevOverrideState {
  return useSyncExternalStore(devOverrides.subscribe, devOverrides.getState, devOverrides.getState);
}

// Resolve the effective celebration-active flag given the real computed value.
export function applyCelebrationOverride(computed: boolean): boolean {
  const o = devOverrides.getState().celebration;
  return o === "force" ? true : o === "expire" ? false : computed;
}

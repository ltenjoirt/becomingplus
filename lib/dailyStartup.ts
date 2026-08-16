import { useSyncExternalStore } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// Has this launch decided where it is going?
//
// The startup sequence has a gap in it, and this closes it:
//
//   1. today's record loads          ← the splash covers this
//   2. the daily rule decides        ← an effect, so it runs AFTER first paint
//   3. the Foundation is pushed
//
// Between 1 and 3 the Carry screen has already rendered a frame. With no
// identity yet, that frame is "Nothing to carry yet." — a screen the user
// should never see on the way into choosing an identity, because they have not
// had the chance to choose one.
//
// So Carry waits. `resolveStartup()` is called by the launcher the moment its
// decision is made — whatever the decision was — and until then Carry holds the
// painted background rather than drawing a state that is about to be wrong.
//
// ── Why a store and not a context ────────────────────────────────────────────
//
// It is one boolean, set once per launch, read by one screen. A provider would
// be ceremony, and a module flag alone could not re-render the screen that
// depends on it. `useSyncExternalStore` is the smallest thing that does both.
//
// ── It only ever unblocks ────────────────────────────────────────────────────
//
// There is no way to set it back to false. A launch is decided once; a screen
// that has started rendering must never be told to hold again.
// ─────────────────────────────────────────────────────────────────────────────

let resolved = false;
const listeners = new Set<() => void>();

/** The launch decision has been made. Idempotent — later calls do nothing. */
export function resolveStartup(): void {
  if (resolved) return;
  resolved = true;
  for (const notify of listeners) notify();
}

export function startupResolved(): boolean {
  return resolved;
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

/** Re-renders the caller once the launch decision lands. */
export function useStartupResolved(): boolean {
  return useSyncExternalStore(subscribe, startupResolved, startupResolved);
}

/** Test seam. There is no runtime caller — a launch is decided once. */
export function resetStartupResolved(): void {
  resolved = false;
  listeners.clear();
}

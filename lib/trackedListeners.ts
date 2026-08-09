// ── Tracked Firestore listeners ───────────────────────────────────────────────
//
// A drop-in wrapper around firestore's onSnapshot that (1) registers every live
// listener in a central set so account deletion can tear them ALL down
// SYNCHRONOUSLY and deterministically before deleteUser() removes the session,
// and (2) swallows ONLY the expected permission error caused by that deliberate
// teardown (never a real error, never outside deletion).
//
// This module re-exports everything else from firebase/firestore unchanged, so a
// context/service opts in simply by importing firestore from here instead of
// "firebase/firestore" — every other API (doc, collection, query, …) passes
// straight through; only onSnapshot is wrapped.
//
// Root cause it fixes: couple-scoped listeners (several of which fall back to a
// solo `couples/{ownCode}/…` path when unpaired) were being torn down via React
// effect-cleanup timing + setTimeout, which is non-deterministic — so on the
// second device a stale listener could still be attached when deleteUser() ran,
// producing a generic permission-denied snapshot error.

export * from "firebase/firestore";

import {
  onSnapshot as _onSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { isExpectedTeardownError } from "./deletionState";

type Reg = { label: string; unsub: () => void };
const active = new Set<Reg>();

// Root collection name only — NEVER the full path (which embeds accountId /
// invite codes). Low-cardinality, privacy-safe diagnostic label.
function safeLabel(reference: any): string {
  try {
    const path: string = reference?.path ?? "";
    const root = String(path).split("/")[0];
    return root || "query";
  } catch {
    return "listener";
  }
}

export function activeListenerCount(): number {
  return active.size;
}

// Deterministically unsubscribe every active listener. Called by
// UserContext.deleteAccount() immediately before deleteUser(), so no snapshot
// listener is attached when the auth session is removed. No setTimeout, no
// reliance on React re-render / effect-cleanup timing.
export function teardownAllListeners(): number {
  const n = active.size;
  for (const reg of Array.from(active)) {
    try { reg.unsub(); } catch { /* already gone */ }
    active.delete(reg);
  }
  if (__DEV__ && n > 0) console.log(`[Listeners] teardown — ${n} unsubscribed`);
  return n;
}

const wrapped = (reference: any, ...args: any[]): Unsubscribe => {
  const label = safeLabel(reference);

  // Support both call forms: (ref, next, error, complete) and (ref, observer).
  let next: any, error: any, complete: any;
  if (typeof args[0] === "function" || args[0] == null) {
    [next, error, complete] = args;
  } else {
    const obs = args[0] ?? {};
    next = obs.next; error = obs.error; complete = obs.complete;
  }

  const onError = (err: any) => {
    // Expected when a deliberate account-deletion teardown removes the session
    // out from under a still-attached listener — swallow ONLY that. Every other
    // error, and every error outside deletion, surfaces exactly as before.
    if (isExpectedTeardownError(err)) return;
    if (error) { error(err); return; }
    if (__DEV__) console.warn(`[Listener:${label}] error`, err?.code ?? "unknown");
  };

  const rawUnsub = _onSnapshot(reference, next, onError, complete);
  const reg: Reg = { label, unsub: rawUnsub };
  active.add(reg);
  if (__DEV__) console.log(`[Listener:${label}] started (${active.size} active)`);

  return () => {
    if (!active.has(reg)) return;         // idempotent — safe under Strict Mode / double cleanup
    active.delete(reg);
    try { rawUnsub(); } catch { /* already gone */ }
    if (__DEV__) console.log(`[Listener:${label}] unsubscribed (${active.size} active)`);
  };
};

// Preserve firestore's onSnapshot overload types at call sites (so inline
// callback params stay correctly typed) while routing through the wrapper.
export const onSnapshot = wrapped as unknown as typeof _onSnapshot;

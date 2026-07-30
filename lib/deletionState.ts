// ── Global "account deletion in progress" signal ──────────────────────────────
//
// A tiny module-level flag (NOT React state) so it can be read SYNCHRONOUSLY
// from anywhere — including non-React code like Firestore onSnapshot error
// callbacks and lib/* services — without depending on provider ordering.
//
// Two uses:
//   • UserContext mirrors it into a reactive `isDeletingAccount` value that
//     AppShell and providers gate on (loading screen; don't (re)subscribe).
//   • Listener ERROR callbacks call isExpectedTeardownError(err) to swallow the
//     permission-denied error that is the EXPECTED consequence of deleting the
//     auth session out from under a still-attached listener during a deliberate
//     account deletion — versus a real, unexpected permission problem.

// ── Persistent auth-routing keys (AsyncStorage) ────────────────────────────────
// Single source of truth for the two flags that survive a wipe of the local
// profile record (usplus_user_v4) and control the signed-out routing:
//   • ONBOARDED — "true" once onboarding was EVER completed. Set on
//     finishOnboarding, preserved across Sign Out, cleared on account deletion.
//     Distinguishes a signed-out RETURNING user (→ Sign In Options) from a
//     brand-new one (→ onboarding).
//   • SIGNED_OUT — "true" while the user has signed out and not signed back in.
//     Read at boot by lib/firebase.ts's authReady to SUPPRESS the automatic
//     anonymous baseline, so a returning signed-out user stays signed out
//     (Sign In Options) across a force-close instead of silently getting a new
//     anonymous session. Cleared on real sign-in, onboarding completion, and
//     account deletion.
export const ONBOARDED_FLAG_KEY  = "usplus_onboarded_v1";
export const SIGNED_OUT_FLAG_KEY = "usplus_signed_out_v1";

let deleting = false;

export function isDeletingAccountNow(): boolean {
  return deleting;
}

export function setDeletingAccount(next: boolean): void {
  deleting = next;
}

// ── Deletion-reset guard (Phase 2) ─────────────────────────────────────────────
// In-memory only (resets on app restart). While true, the app must NOT
// auto-recreate a session or profile after account deletion: ensureAnonymousAuth,
// registerUser, and first-run seeding are all suppressed. Set right after
// deleteUser() nulls the auth state; never persisted; does not affect normal
// startup (false at launch) or normal sign-out (never set there).
let deletionReset = false;

export function isDeletionResetActive(): boolean {
  return deletionReset;
}

export function setDeletionResetActive(next: boolean): void {
  deletionReset = next;
}

// True ONLY for the expected permission error caused by our own teardown, so a
// deliberate account deletion never surfaces a red console error.
export function isExpectedTeardownError(err: unknown): boolean {
  if (!deleting) return false;
  const code = (err as { code?: string })?.code ?? "";
  const message = String((err as { message?: string })?.message ?? "");
  return code === "permission-denied"
    || code === "firestore/permission-denied"
    || /insufficient permissions/i.test(message);
}

// ── Deterministic "authenticated provider tree unmounted" signal ───────────────
// deleteAccount() arms this promise, flips isDeletingAccount so AppShell's
// DeletionGate swaps the whole authenticated provider tree for a loader, then
// awaits the promise. A tiny component mounted INSIDE that tree resolves it from
// its useEffect CLEANUP — which React runs synchronously during the unmount
// commit, after every provider's own effect cleanup (i.e. after every listener
// unsubscribe). No setTimeout / arbitrary delay is involved.
let unmountResolve: (() => void) | null = null;

// Arm a fresh signal. Call BEFORE flipping isDeletingAccount.
export function armProvidersUnmountedSignal(): Promise<void> {
  return new Promise<void>((resolve) => { unmountResolve = resolve; });
}

// Called from the in-tree signal component's unmount cleanup.
export function signalProvidersUnmounted(): void {
  const r = unmountResolve;
  unmountResolve = null;
  r?.();
}

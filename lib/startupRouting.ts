// ─────────────────────────────────────────────────────────────────────────────
// Startup routing — where a launch lands, and why.
//
// Pure and dependency-free, so the decision can be inspected and tested without
// mounting the app. `AppShell` calls THIS function rather than reimplementing
// it, so there is one rule and it cannot drift from the one the tests check.
//
// ── The rule ─────────────────────────────────────────────────────────────────
//
//   boot → onboarding → TODAY
//
// And nothing else.
//
// ── What is deliberately absent ──────────────────────────────────────────────
//
// There is no auth input. Becoming+ has no account and no sign-in, so a launch
// cannot be routed by a Firebase session, an account document, or a "have they
// signed in before" flag — none of them are inputs, so none of them can decide
// anything.
//
// That absence is the fix for a real bug. This used to take `sessionActive` and
// `everOnboarded` and return a `signIn` destination, which sent returning users
// to the Us+ "Welcome back / Sign in to continue to Before+" screen whenever no
// Firebase session existed — and after account creation was removed from
// startup, that was every launch. Resetting the app hit the same branch, so
// "start over" landed on a login screen instead of onboarding.
//
// There is likewise no daily-state condition: whether the Foundation is
// untouched, half-done, finished, or its reflection written, the app opens on
// Today. The user decides when to enter the flow. The app used to push the
// daily flow itself on every launch — a descendant of the Us+ "open the
// check-in on launch" behaviour — which is why this file states the rule
// explicitly rather than leaving it implied by control flow.
// ─────────────────────────────────────────────────────────────────────────────

export type StartupDestination = "loading" | "onboarding" | "today";

export type StartupInputs = {
  /** Local Becoming+ state has finished loading. */
  isLoaded: boolean;
  /** The local/session completion flag. */
  onboardingComplete: boolean;
  /** The profile flag, set only by the Becoming+ onboarding. */
  profileOnboardingCompleted: boolean;
};

export type StartupDecision = {
  destination: StartupDestination;
  /** Plain-language why, for the Development Menu and for logs. */
  reason: string;
};

/**
 * Where this launch goes.
 *
 * Both onboarding flags are required: someone who finished the old Us+ wizard
 * has the session flag but not the profile one, and should still see the
 * Becoming+ onboarding exactly once.
 */
export function startupDestination(i: StartupInputs): StartupDecision {
  if (!i.isLoaded) {
    return { destination: "loading", reason: "Local state is still loading." };
  }
  if (!i.onboardingComplete) {
    return { destination: "onboarding", reason: "Onboarding has not been completed." };
  }
  if (!i.profileOnboardingCompleted) {
    return {
      destination: "onboarding",
      reason: "Onboarded on an older build — the Becoming+ onboarding has not been seen.",
    };
  }
  return {
    destination: "today",
    reason: "Onboarded — Today, regardless of daily state.",
  };
}

/**
 * Daily state that must NOT affect where a launch lands.
 *
 * Exported so the Development Menu can show it alongside the destination and
 * make it obvious that none of it moved the decision.
 */
export type DailyStartupContext = {
  appDate: string;
  foundationStatus: string;
  foundationComplete: boolean;
  reflectionWritten: boolean;
};

// Note there is no function here combining StartupInputs with DailyStartupContext,
// and no auth field on StartupInputs. Those absences ARE the guarantees:
// `startupDestination` cannot read daily state or a Firebase session, because
// neither is among its inputs. Tests assert the shape rather than a tautology
// that would pass either way.

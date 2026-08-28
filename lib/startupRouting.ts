// ─────────────────────────────────────────────────────────────────────────────
// Startup routing — where a launch lands, and why.
//
// Pure and dependency-free, so the decision can be inspected and tested without
// mounting the app. `AppShell` calls THIS function rather than reimplementing
// it, so there is one rule and it cannot drift from the one the tests check.
//
// ── The rule ─────────────────────────────────────────────────────────────────
//
//   boot → onboarding → (first name, if missing) → TODAY
//
// And nothing else.
//
// The name step is a ONE-TIME gate, not a daily one. It fires only when the
// profile has no first name — which, after onboarding started asking, means
// only users who onboarded on an earlier build. Once answered it never fires
// again, and it sits AFTER onboarding so a new user is never asked twice.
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
// There is likewise no daily-state condition: whether the
// Foundation is untouched, half-done, finished, or its reflection written, the
// app opens on Today. The user decides when to enter the flow. The app used to
// push the daily flow itself on every launch — a descendant of the Us+ "open
// the check-in on launch" behaviour — which is why this file states the rule
// explicitly rather than leaving it implied by control flow.
//
// ── The second decision: has today been set up? ──────────────────────────────
//
// `dailyLaunchDestination`, at the bottom of this file, is a SEPARATE rule with
// its own inputs. Carry is the index route, so a launch already lands there;
// this only asks whether the user has chosen who they are becoming today, and
// opens the Foundation flow over Carry when they have not.
//
// ── Yes, this opens the setup flow, and here is why that is now safe ─────────
//
// The rule above exists because the app used to push the daily flow on every
// launch — and one of that flow's steps had NO RENDER BRANCH, so the app opened
// on a pushed screen containing nothing. Two faults: launching into the flow,
// and a flow that could render nothing.
//
// The second is fixed and stays fixed: every step renders, and a test asserts
// it. What is left is a flow that always shows something, resumed at whichever
// step the user actually reached. So the launch is allowed to open it — and
// the guarantees that make it safe are kept explicitly:
//
//   • It opens the flow at the STORED step, never at a step the user has not
//     reached. `resumeAt` owns that; this rule passes no step at all.
//   • It only fires when today is UNFINISHED. A completed day lands on Carry.
//   • It is a push over Carry, which is already mounted underneath — so the
//     Foundation is a sheet the user can dismiss straight back to Carry.
//   • It decides ONCE per launch, and stands down for a notification tap and
//     for a flow already on screen.
//
// The onboarding gate above still cannot read any of this: separate function,
// separate input type, and a test asserts its type has no daily field.
// ─────────────────────────────────────────────────────────────────────────────

export type StartupDestination = "loading" | "onboarding" | "name" | "today";

export type StartupInputs = {
  /** Local Becoming+ state has finished loading. */
  isLoaded: boolean;
  /** The local/session completion flag. */
  onboardingComplete: boolean;
  /** The profile flag, set only by the Becoming+ onboarding. */
  profileOnboardingCompleted: boolean;
  /**
   * The timestamp written beside that flag, and the second legitimate record
   * of the same fact.
   *
   * Both are written in ONE call by finishOnboarding, so in practice they agree.
   * It is read anyway because the cost of the two disagreeing is asymmetric: a
   * profile that carries either one is a profile that finished onboarding, and
   * sending that user back through it is the failure this input exists to
   * prevent. A missing timestamp on its own proves nothing.
   */
  onboardingCompletedAt?: string | null;
  /**
   * Whether a first name is stored on the profile.
   *
   * Onboarding asks for it, so anyone who completes it arrives with one. This
   * input exists for the users who DON'T: everyone onboarded on a build from
   * before the question existed. They are asked once, here, rather than being
   * greeted "Good evening, You" forever or being sent back through the whole
   * onboarding to collect one field.
   */
  hasFirstName: boolean;
};

export type StartupDecision = {
  destination: StartupDestination;
  /** Plain-language why, for the Development Menu and for logs. */
  reason: string;
};

/**
 * Where this launch goes.
 *
 * ── Which flag settles it ───────────────────────────────────────────────────
 *
 * The PROFILE decides. Any legitimate completion key on it — the flag or the
 * timestamp — means this person has been through the Becoming+ onboarding, and
 * they are never shown it again.
 *
 * The local flag is consulted only when the profile carries neither, and then
 * only to word the reason. It used to be required TOO, and that was a real bug
 * rather than extra safety: local state can be absent for someone who genuinely
 * finished onboarding — storage cleared, the app reinstalled, a signed-in user
 * opening a second device — and requiring it sent all of them back through the
 * whole tour. The profile is the durable record; the local flag is a cache of
 * it, and a missing cache is not evidence of anything.
 *
 * Someone who finished the old Us+ wizard still has neither profile key, so
 * they receive the Becoming+ onboarding exactly once, as before.
 */
export function startupDestination(i: StartupInputs): StartupDecision {
  if (!i.isLoaded) {
    return { destination: "loading", reason: "Local state is still loading." };
  }
  const profileSaysDone =
    i.profileOnboardingCompleted || !!i.onboardingCompletedAt?.trim();

  if (!profileSaysDone) {
    if (!i.onboardingComplete) {
      return { destination: "onboarding", reason: "Onboarding has not been completed." };
    }
    return {
      destination: "onboarding",
      reason: "Onboarded on an older build — the Becoming+ onboarding has not been seen.",
    };
  }
  if (!i.hasFirstName) {
    return {
      destination: "name",
      reason: "Onboarded on a build that never asked for a first name.",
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

// ─────────────────────────────────────────────────────────────────────────────
// Has today been set up?
//
//   first open of a new local day   →  the Foundation flow, at BECOME
//   opened again, still unfinished  →  the Foundation flow, where they left it
//   opened again, finished          →  Carry, which is where they already are
//
// ── The local calendar day is the reset, not a timer ─────────────────────────
//
// Nothing here counts hours. `lib/todayFlow`'s `hydrate` returns a FRESH record
// the moment the stored one's date is not today's local date key, so a new day
// arrives with no identity and an unfinished flow — and this rule opens it.
// Yesterday's choice cannot count as today's because yesterday's record is
// never today's record.
// ─────────────────────────────────────────────────────────────────────────────

export type DailyLaunchDestination = "foundation" | "stay";

export type DailyLaunchInputs = {
  /**
   * Today's record has loaded.
   *
   * Deciding before it lands would read an empty record as an unfinished day
   * and open the flow over someone who had already finished it.
   */
  dayLoaded: boolean;
  /**
   * Today's Foundation is finished — GO LIVE IT has been pressed for TODAY.
   *
   * Anything short of that is unfinished, including "identity chosen but the
   * rest not done". That is deliberate: a half-built day should reopen where it
   * was left rather than be treated as complete, and `resumeAt` means the user
   * is returned to their step rather than asked to choose again.
   */
  setUpToday: boolean;
  /** This launch has already been decided. The decision belongs to the launch. */
  alreadyRouted: boolean;
  /**
   * Something with a specific destination already owns this launch — a tapped
   * notification, in practice (see lib/launchIntent). It asked for somewhere;
   * a general rule does not overrule it.
   */
  launchClaimed: boolean;
  /** The flow is already on screen — after onboarding hands off into it. */
  onFlow: boolean;
};

export type DailyLaunchDecision = {
  destination: DailyLaunchDestination;
  reason: string;
};

/**
 * Does this launch open today's Foundation, or stay on Carry?
 *
 * "stay" means Carry, which is where the route already put it. This function
 * can move a launch into the Foundation flow and nowhere else — it cannot reach
 * onboarding, cannot reach any other screen, and cannot keep anyone from Carry.
 */
export function dailyLaunchDestination(i: DailyLaunchInputs): DailyLaunchDecision {
  if (!i.dayLoaded) {
    return { destination: "stay", reason: "Today's record has not loaded yet." };
  }
  if (i.alreadyRouted) {
    return { destination: "stay", reason: "This launch has already been decided." };
  }
  if (i.launchClaimed) {
    return {
      destination: "stay",
      reason: "A notification tap owns this launch — it decides where it goes.",
    };
  }
  if (i.onFlow) {
    return { destination: "stay", reason: "The Foundation flow is already open." };
  }
  if (i.setUpToday) {
    return {
      destination: "stay",
      reason: "Today is already set up — Carry, with today's identity.",
    };
  }
  return {
    destination: "foundation",
    reason: "Today has no finished Foundation yet — open it where they left it.",
  };
}

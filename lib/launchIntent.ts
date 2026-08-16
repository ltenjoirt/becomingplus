// ─────────────────────────────────────────────────────────────────────────────
// Who owns this launch.
//
// Two things can move a cold start off Carry:
//
//   • a tapped notification, which deep-links to whatever it was about
//   • the daily rule, which opens today's Foundation when it is unfinished
//
// A user who tapped a notification asked for somewhere specific, and that
// outranks a general rule about where an unset-up day should go. This is the
// one bit of shared state that lets the second stand down for the first.
//
// Deliberately a module flag rather than a context: it is read once per launch
// by one component, it must be settable from an async callback that is not in a
// render tree, and a provider for a single boolean would be ceremony.
//
// ── Both orders land correctly ───────────────────────────────────────────────
//
// The two are racing — a notification promise against loading today's record.
// If the notification wins, this flag is set and the daily rule stands down. If
// the day wins, the Foundation opens and the deep link pushes ON TOP of it a
// moment later. Either way the user ends on the screen they tapped for.
// ─────────────────────────────────────────────────────────────────────────────

let claimed = false;

/** A notification tap is deciding where this launch goes. */
export function claimLaunch(): void {
  claimed = true;
}

/** Has something with a specific destination already claimed this launch? */
export function launchClaimed(): boolean {
  return claimed;
}

/** Test seam. There is no runtime caller — a launch is claimed once. */
export function resetLaunchClaim(): void {
  claimed = false;
}

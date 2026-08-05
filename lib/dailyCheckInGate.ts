// ─────────────────────────────────────────────────────────────────────────────
// dailyCheckInGate — a tiny, in-memory "have we already auto-prompted the Daily
// Check-In this launch?" flag, keyed by the local calendar date.
//
// • Module-level, so it resets on a full app relaunch (cold start) — which is
//   exactly "the next time the app is fully reopened that same day": tapping
//   "Not Right Now" consumes it for today, and only a fresh launch re-arms it.
// • Keyed by the local date, so at the start of a new local day the prompt
//   automatically re-arms even if the JS context survived (e.g. a background
//   resume across midnight).
//
// It never persists to storage — completion itself is the durable source of
// truth (per-user, in Firestore/AsyncStorage via CheckInContext); this only
// governs the once-per-launch AUTO prompt, never whether the card is complete.
// ─────────────────────────────────────────────────────────────────────────────

let consumedForDate: string | null = null;

/** True until the auto-prompt has been shown (and consumed) for `dateKey`. */
export function shouldAutoOpenDailyCheckIn(dateKey: string): boolean {
  return consumedForDate !== dateKey;
}

/** Mark today's auto-prompt as handled — it won't auto-open again until either a
 *  full relaunch or a new local day. */
export function consumeDailyCheckInPrompt(dateKey: string): void {
  consumedForDate = dateKey;
}

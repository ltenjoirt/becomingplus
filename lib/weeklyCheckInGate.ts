// ─────────────────────────────────────────────────────────────────────────────
// weeklyCheckInGate — the Weekly Check-In counterpart to dailyCheckInGate.
//
// A tiny in-memory "have we already auto-prompted the Weekly Check-In this
// launch?" flag, keyed by the local calendar date. Same contract as the daily
// gate: module-level (resets on cold start), date-keyed (re-arms on a new local
// day), never persisted. Completion itself (WeeklyConnectionContext) is the
// durable source of truth; this only governs the once-per-launch AUTO prompt.
//
// Kept as a separate flag from the daily gate so consuming one never silences
// the other.
// ─────────────────────────────────────────────────────────────────────────────

let consumedForDate: string | null = null;

/** True until the auto-prompt has been shown (and consumed) for `dateKey`. */
export function shouldAutoOpenWeeklyCheckIn(dateKey: string): boolean {
  return consumedForDate !== dateKey;
}

/** Mark today's Weekly auto-prompt as handled — it won't auto-open again until
 *  either a full relaunch or a new local day. */
export function consumeWeeklyCheckInPrompt(dateKey: string): void {
  consumedForDate = dateKey;
}

// ─────────────────────────────────────────────────────────────────────────────
// Ready Gate — the reusable two-player "both must be ready" start standard for
// every SYNCHRONOUS multiplayer game (both partners present at once).
//
// Standardized shared fields live on the gameSessions/{id} doc:
//   readyBy:            string[]        // invite codes who tapped "I'm Ready"
//   countdownStartedAt: string | null   // set (once) when BOTH are ready
//
// The phase is DERIVED from those + the server timestamp, so both devices agree
// (no drifting local countdowns) and there is no separate "start" write to race
// on — the game becomes `active` purely by the shared clock crossing the
// countdown. Pure module: no Firestore/React.
// ─────────────────────────────────────────────────────────────────────────────

export const READY_COUNTDOWN_SECONDS = 3;

export type ReadyGatePhase = "waiting" | "countdown" | "active";

export function allReady(participantIds: string[], readyBy: string[]): boolean {
  return participantIds.length > 0 && participantIds.every(p => readyBy.includes(p));
}

export function applyReady(readyBy: string[], code: string): string[] {
  return readyBy.includes(code) ? readyBy : [...readyBy, code];
}

export function readyPhase(
  participantIds: string[],
  readyBy: string[],
  countdownStartedAt: string | null | undefined,
): ReadyGatePhase {
  if (!countdownStartedAt || !allReady(participantIds, readyBy)) return "waiting";
  const elapsed = (Date.now() - Date.parse(countdownStartedAt)) / 1000;
  return elapsed >= READY_COUNTDOWN_SECONDS ? "active" : "countdown";
}

export function countdownRemaining(countdownStartedAt: string | null | undefined): number {
  if (!countdownStartedAt) return READY_COUNTDOWN_SECONDS;
  return Math.max(0, Math.ceil(READY_COUNTDOWN_SECONDS - (Date.now() - Date.parse(countdownStartedAt)) / 1000));
}

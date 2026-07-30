import type { Challenge } from "../context/ChallengesContext";

// ─────────────────────────────────────────────────────────────────────────────
// Centralized post-challenge WHEEL state.
//
// One place that answers, for a given challenge + the current user's invite
// code, every question the shared reward/consequence wheel flow needs:
//   • does this challenge require a wheel (competitive, not cooperative)?
//   • is there a real winner (p1/p2, not a tie / cooperative "both")?
//   • am I the winner or the loser?
//   • is the wheel still pending, or already complete?
//
// The winner/loser resolution mirrors components/OutcomeFlow.tsx exactly
// (prefer the stored winnerId, fall back to role where p1 == the creator), so
// the auto-open effect, the failsafe "View Wheel" button, and the wheel modal
// itself can never disagree about who the loser is.
//
// Reads the EXISTING Firestore fields only — no new fields, no schema change.
// ─────────────────────────────────────────────────────────────────────────────

export type WheelRoleState = {
  /** Competitive challenge (mode "compete") — cooperative "grow_together" never uses the wheel. */
  requiresWheel: boolean;
  isTie:         boolean;
  /** A real winner/loser exists (winner is "p1" or "p2"). Excludes tie / cooperative "both". */
  hasWinner:     boolean;
  isWinner:      boolean;
  isLoser:       boolean;
  /** Shared wheel result already finalized (celebrationPhase === "complete"). */
  wheelComplete: boolean;
  /** Finished competitive challenge with a real winner whose wheel isn't finalized yet. */
  wheelPending:  boolean;
};

export function wheelRoleState(c: Challenge, myCode: string | null | undefined): WheelRoleState {
  const requiresWheel = c.mode === "compete";
  const isTie         = c.winner === "tie";
  const hasWinner     = c.winner === "p1" || c.winner === "p2";

  // p1 == the challenge creator; p2 == the joiner. Prefer the explicit winnerId
  // (canonical), fall back to the p1/p2 role when it isn't set.
  const amICreator = !!myCode && c.createdBy === myCode;
  const byWinnerId =
    hasWinner && !!myCode && c.winnerId != null && c.winnerId !== ""
      ? c.winnerId === myCode
      : null;
  const byRole   = amICreator ? c.winner === "p1" : c.winner === "p2";
  const isWinner = hasWinner && (byWinnerId !== null ? byWinnerId : byRole);
  const isLoser  = hasWinner && !isWinner;

  const wheelComplete = c.celebrationPhase === "complete";
  const wheelPending  = requiresWheel && hasWinner && c.status === "completed" && !wheelComplete;

  return { requiresWheel, isTie, hasWinner, isWinner, isLoser, wheelComplete, wheelPending };
}

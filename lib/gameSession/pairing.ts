// ── Shared multiplayer pairing — race-safe find-or-create ─────────────────────
// THE fix for "both partners land in separate sessions": the old flow queried
// for an existing session and, finding none (because the partner's create hadn't
// propagated yet), created its own — so two simultaneous taps produced two
// sessions. This module encodes the race-safe decision that runs INSIDE a
// Firestore transaction against a single per-couple+gameType pointer doc, so
// concurrent creates serialize on that doc and the second one JOINS instead of
// creating a duplicate.
//
// Pointer doc: gameSessionPointers/{pointerDocId} = { coupleId, gameType,
//   activeSessionId, updatedAt }. Reserved for the shared architecture used by
//   Rank It, How Well Do You Know Your Partner, Draw Together, Sketch & Guess,
//   Hangman, and every future two-player game.
// ──────────────────────────────────────────────────────────────────────────────

export const POINTER_COLLECTION = "gameSessionPointers";

// Stable id per couple + game type. ":" can't appear in Firestore-generated ids
// and isn't used by coupleIds (codeA_codeB) or game-type slugs, so it can't
// collide with either segment.
export function pointerDocId(coupleId: string, gameType: string): string {
  return `${coupleId}:${gameType}`;
}

// Minimal shapes the decision needs (kept loose so callers can pass raw docs).
export type PointerLike = { activeSessionId?: string | null } | null | undefined;
export type SessionLike = { status?: string; abandoned?: boolean } | null | undefined;

// Should the caller JOIN the pointer's current session, or CREATE a new one?
// JOIN only when the pointer names a session that still exists and is live
// (not completed, not abandoned/started-over). Any other state → CREATE.
export function shouldJoinExisting(pointer: PointerLike, session: SessionLike): boolean {
  const activeId = pointer?.activeSessionId;
  if (!activeId) return false;
  if (!session) return false;                 // pointer dangling (session deleted)
  if (session.status === "completed") return false;
  if (session.abandoned) return false;        // Start Over retired it
  return true;
}

// The two outcomes of a find-or-create, so callers/tests can branch clearly.
export type PairingOutcome = { sessionId: string; joined: boolean };

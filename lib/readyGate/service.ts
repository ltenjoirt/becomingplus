import { doc, runTransaction } from "../trackedListeners";
import { db } from "../firebase";
import type { GameSession } from "../../context/GameSessionContext";
import { allReady, applyReady } from "./model";

// Ready Gate — Firestore write. Marking ready is a transaction that re-reads the
// live doc, adds the caller to `readyBy`, and — when BOTH participants are ready —
// stamps `countdownStartedAt` exactly once. Because the phase is derived from
// that timestamp, there is no separate "start" event for the two clients to race
// on; the transaction guarantees a single countdown start.
export type ReadyResult = { ok: boolean; reason?: string };

export async function markReady(sessionId: string, code: string): Promise<ReadyResult> {
  try {
    let result: ReadyResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
      const s = snap.data() as GameSession;
      if (s.status === "completed" || s.abandoned) { result = { ok: false, reason: "terminated" }; return; }
      const readyBy = applyReady(s.readyBy ?? [], code);
      const patch: any = { readyBy };
      if (allReady(s.participantIds, readyBy) && !s.countdownStartedAt) {
        patch.countdownStartedAt = new Date().toISOString(); // both ready → start the shared countdown once
      }
      tx.update(ref, patch);
      result = { ok: true };
    });
    return result;
  } catch {
    return { ok: false, reason: "error" };
  }
}

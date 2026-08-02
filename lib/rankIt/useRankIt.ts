import { useCallback, useEffect, useRef, useState } from "react";
import { deriveView, type RankItView } from "./model";
import type { GameSession } from "../../context/GameSessionContext";
import {
  ensureRankItInitialized, submitRankItRanking, advanceRankItRound,
  type RankItActionResult,
} from "./service";

// Binds the live session (from the shared session listener) to the Rank It
// service actions, with a single in-flight guard against duplicate taps and a
// one-time lazy init for sessions predating the round model.
export function useRankIt(session: GameSession | null, sessionId: string | null, myCode: string) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const initedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!sessionId || initedRef.current === sessionId) return;
    initedRef.current = sessionId;
    if (!session?.rankIt) ensureRankItInitialized(sessionId);
  }, [sessionId, session?.rankIt]);

  const run = useCallback(async (fn: () => Promise<RankItActionResult>): Promise<RankItActionResult> => {
    if (busyRef.current || !sessionId) return { ok: false, reason: "busy" };
    busyRef.current = true; setBusy(true);
    try { return await fn(); }
    finally { busyRef.current = false; setBusy(false); }
  }, [sessionId]);

  const view: RankItView = deriveView(session?.rankIt, myCode);

  return {
    view,
    busy,
    submit:  (orderedIds: string[]) => run(() => submitRankItRanking(sessionId!, myCode, orderedIds)),
    advance: () => run(() => advanceRankItRound(sessionId!, myCode)),
  };
}

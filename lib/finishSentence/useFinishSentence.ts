import { useCallback, useEffect, useRef, useState } from "react";
import { deriveView, type FinishSentenceView } from "./model";
import type { GameSession } from "../../context/GameSessionContext";
import {
  ensureFinishSentenceInitialized, drawFinishSentenceCard, chooseFinishSentencePrompt,
  submitFinishSentenceResponse, advanceFinishSentenceTurn, reactToFinishSentenceRound,
  type FinishSentenceActionResult,
} from "./service";

// Binds the live session (passed in from the shared session listener) to the
// Finish the Sentence service actions. Adds a single in-flight guard so rapid or
// duplicate taps can't fire an action twice (the Firestore transaction is the
// real safety net; this just keeps the UI honest). Lazily initializes the round
// model once on mount for any session that predates it.
export function useFinishSentence(session: GameSession | null, sessionId: string | null, myCode: string) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const initedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!sessionId || initedRef.current === sessionId) return;
    initedRef.current = sessionId;
    if (!session?.finishSentence) ensureFinishSentenceInitialized(sessionId);
  }, [sessionId, session?.finishSentence]);

  const run = useCallback(async (fn: () => Promise<FinishSentenceActionResult>): Promise<FinishSentenceActionResult> => {
    if (busyRef.current || !sessionId) return { ok: false, reason: "busy" };
    busyRef.current = true; setBusy(true);
    try { return await fn(); }
    finally { busyRef.current = false; setBusy(false); }
  }, [sessionId]);

  const view: FinishSentenceView = deriveView(session?.finishSentence, myCode);

  return {
    view,
    busy,
    draw:    () => run(() => drawFinishSentenceCard(sessionId!, myCode)),
    choose:  (promptId: string) => run(() => chooseFinishSentencePrompt(sessionId!, myCode, promptId)),
    submit:  (text: string) => run(() => submitFinishSentenceResponse(sessionId!, myCode, text)),
    advance: () => run(() => advanceFinishSentenceTurn(sessionId!, myCode)),
    react:   (r: string | null) => run(() => reactToFinishSentenceRound(sessionId!, myCode, r)),
  };
}

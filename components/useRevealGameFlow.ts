import { useEffect, useRef, useState } from "react";
import { GameSession, GameMode, useGameSessionActions } from "../context/GameSessionContext";

// ── useRevealGameFlow — the ONE shared engine flow for every reveal game ──────
// Extracted verbatim from RoundRevealGame's original phase logic so there is a
// single source of truth for the multiplayer session flow, reused by BOTH the
// choice-based presenter (RoundRevealGame) and the free-text presenter
// (FreeTextRevealGame). It owns everything that is identical across answer
// formats:
//   • which phase we're in (loading / playing / pending / handoff / results)
//     and where to resume, recomputed from the live session doc,
//   • autosaving an answer and advancing (or marking the participant complete
//     on the last question — the race-safe "both done" step),
//   • the local-mode phone handoff,
//   • fetching both answer sets once results unlock and finalizing the session
//     exactly once (history/stats), for both paired and solo games.
// The ONLY things a game supplies are its answer-input UI, its results UI, and a
// one-line paired-summary string — never any session/multiplayer logic. This is
// what keeps "one engine, many games" true: no game re-implements any of this.
// ──────────────────────────────────────────────────────────────────────────────

export type RevealPhase = "loading" | "playing" | "pending" | "handoff" | "results";

export interface RevealGameFlow {
  phase:          RevealPhase;
  answeringAs:    string;
  index:          number;
  total:          number;
  questionIds:    string[];
  currentId:      string | undefined;
  otherCode:      string | undefined;
  myAnswers:      Record<string, string> | null;
  partnerAnswers: Record<string, string> | null;
  resultsLoading: boolean;
  // Autosave the current answer without advancing — used by choice games, which
  // save the instant a side is picked (fire-and-forget).
  saveAnswer:     (answer: string) => void;
  // Save the current answer and REPORT success (persisted-or-queued). Used by
  // free-text games so they only advance/lock once the response is safely
  // stored, and can keep the draft + offer retry on a hard failure.
  saveResponse:   (answer: string) => Promise<boolean>;
  // Advance to the next question, or finish. Pass `finalAnswer` to save-then-
  // advance in one step (choice games advance without re-saving).
  advance:        (finalAnswer?: string) => Promise<void>;
  // Local mode only — start the partner's turn after the phone is handed over.
  beginPartnerTurn: () => void;
}

export function useRevealGameFlow(opts: {
  session:      GameSession;
  myCode:       string;
  fallbackIds:  string[]; // used only if the session somehow has no questionIds
  unitLabel:    string;   // "Round" / "Prompt" — for the solo summary line
  buildPairedSummary: (ids: string[], mine: Record<string, string>, theirs: Record<string, string>) => string;
  onGameCompleted?: () => void;
}): RevealGameFlow {
  const { session, myCode, fallbackIds, unitLabel, buildPairedSummary, onGameCompleted } = opts;
  const { submitAnswer, getAnswers, markParticipantComplete, finalizeSession } = useGameSessionActions();

  const mode: GameMode = session.mode;
  const otherCode = session.participantIds.find(id => id !== myCode);
  const allDone = session.participantIds.every(id => session.completedBy.includes(id));
  const questionIds = session.questionIds.length > 0 ? session.questionIds : fallbackIds;
  const total = questionIds.length;

  const [phase, setPhase] = useState<RevealPhase>("loading");
  const [answeringAs, setAnsweringAs] = useState(myCode);
  const [index, setIndex] = useState(0);
  const [myAnswers, setMyAnswers] = useState<Record<string, string> | null>(null);
  const [partnerAnswers, setPartnerAnswers] = useState<Record<string, string> | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);

  // ── Resolve which phase we're in and where to resume — runs whenever the
  // live session status changes (anyone finishing their part). ────────────────
  useEffect(() => {
    let cancelled = false;
    async function resolve() {
      if (allDone) { setPhase("results"); return; }

      if (mode === "local") {
        if (!session.completedBy.includes(myCode)) {
          const mine = await getAnswers(session.id, myCode);
          if (cancelled) return;
          const first = questionIds.findIndex(qid => !(qid in mine));
          setAnsweringAs(myCode); setIndex(first === -1 ? 0 : first); setPhase("playing");
          return;
        }
        if (!otherCode) { setPhase("pending"); return; }
        const theirs = await getAnswers(session.id, otherCode);
        if (cancelled) return;
        if (Object.keys(theirs).length === 0) { setPhase("handoff"); }
        else {
          const first = questionIds.findIndex(qid => !(qid in theirs));
          setAnsweringAs(otherCode); setIndex(first === -1 ? 0 : first); setPhase("playing");
        }
        return;
      }

      // separate mode
      if (session.completedBy.includes(myCode)) { setPhase("pending"); return; }
      const mine = await getAnswers(session.id, myCode);
      if (cancelled) return;
      const first = questionIds.findIndex(qid => !(qid in mine));
      setAnsweringAs(myCode); setIndex(first === -1 ? 0 : first); setPhase("playing");
    }
    setPhase("loading");
    resolve();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, session.status, mode, myCode, otherCode]);

  // ── Once results unlock, fetch both answer sets (one-time) and finalize the
  // session exactly once (idempotent). ───────────────────────────────────────
  const finalizedRef = useRef(false);
  useEffect(() => {
    if (phase !== "results" || !otherCode) return;
    let cancelled = false;
    setResultsLoading(true);
    Promise.all([getAnswers(session.id, myCode), getAnswers(session.id, otherCode)]).then(([mine, theirs]) => {
      if (cancelled) return;
      setMyAnswers(mine); setPartnerAnswers(theirs); setResultsLoading(false);
      if (!finalizedRef.current) {
        finalizedRef.current = true;
        finalizeSession(session.id, buildPairedSummary(questionIds, mine, theirs)).then(() => onGameCompleted?.()).catch(() => {});
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, otherCode]);

  // Solo (no partner) completion — nothing to compare, just finalize.
  useEffect(() => {
    if (phase !== "results" || otherCode || finalizedRef.current) return;
    finalizedRef.current = true;
    finalizeSession(session.id, `Completed all ${total} ${unitLabel.toLowerCase()}s solo`).then(() => onGameCompleted?.()).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, otherCode]);

  const currentId = questionIds[index];

  const saveAnswer = (answer: string) => {
    if (currentId) submitAnswer(session.id, currentId, answeringAs, answer).catch(() => {});
  };

  const saveResponse = async (answer: string): Promise<boolean> => {
    if (!currentId) return false;
    return submitAnswer(session.id, currentId, answeringAs, answer);
  };

  const advance = async (finalAnswer?: string) => {
    if (finalAnswer !== undefined && currentId) {
      await submitAnswer(session.id, currentId, answeringAs, finalAnswer).catch(() => {});
    }
    if (index + 1 < total) { setIndex(i => i + 1); }
    else { await markParticipantComplete(session.id, answeringAs); }
  };

  const beginPartnerTurn = () => {
    if (!otherCode) return;
    setAnsweringAs(otherCode); setIndex(0); setPhase("playing");
  };

  return {
    phase, answeringAs, index, total, questionIds, currentId, otherCode,
    myAnswers, partnerAnswers, resultsLoading,
    saveAnswer, saveResponse, advance, beginPartnerTurn,
  };
}

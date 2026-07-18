import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  collection, query, where, onSnapshot,
  doc, getDoc, getDocs, setDoc, updateDoc, runTransaction,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { sendConnectionPush } from "../lib/pairingService";
import { saveGameHistory } from "../lib/gameHistoryService";
import { recordPlayTogetherCompletion } from "../lib/playTogetherStatsService";

// Play Together's answer-based games (Would You Rather, This or That, Never
// Have I Ever, Most Likely To) are instant AND asynchronous: tapping a game
// opens it immediately — no invitation, no waiting room, no partner-online
// requirement — but each partner's picks are still tracked and compared
// once both have answered. Two ways to play:
//   - "separate": each partner answers on their own phone, whenever they
//     get to it. The first partner's picks are saved privately the moment
//     they're made; the second partner sees the pending game inside the
//     app (no live join needed) and answers the exact same questions,
//     in the exact same order, without ever seeing the first partner's
//     picks until they've submitted their own.
//   - "local": one device, passed back and forth. Partner one answers,
//     hands off, partner two answers immediately after — comparison
//     unlocks the moment partner two finishes.
// Truth or Dare doesn't have structured picks to compare (prompts are
// completed together in the room, not answered privately) — it keeps its
// own simpler completion-tracking flow, untouched by any of this.
export type PlayGameType = "would_you_rather" | "this_or_that" | "never_have_i_ever" | "most_likely" | "truth_or_dare";

export type GameMode = "separate" | "local";

// in_progress               → at least one participant still has unanswered questions
// waiting_for_partner_answers → I've finished everything; at least one other participant hasn't
// ready_to_compare          → every participant has finished; comparison is computable
// completed                 → ready_to_compare AND someone has actually opened the results
//                              (history + stats are recorded exactly once, here)
export type GameSessionStatus = "in_progress" | "waiting_for_partner_answers" | "ready_to_compare" | "completed";

export type GameSession = {
  id:             string;
  coupleId:       string;
  gameType:       PlayGameType;
  title:          string;
  mode:           GameMode;
  // The exact question IDs, in the exact order, for BOTH partners — fixed
  // at creation time from the game's static content bank. Never
  // regenerated when the second partner opens the game, so both partners
  // always answer the identical set in the identical order.
  questionIds:    string[];
  totalRounds:    number;
  createdBy:      string;   // inviteCode
  // Every inviteCode expected to answer — just [createdBy] if solo (no
  // paired partner at creation time), or [createdBy, partnerCode] if paired.
  participantIds: string[];
  // inviteCodes who have answered every question in questionIds.
  completedBy:    string[];
  status:         GameSessionStatus;
  createdAt:      string;
  completedAt?:   string;
  resultSummary?: string;
  // Truth or Dare only — untouched legacy fields for its own (non-answer-
  // comparison) completion tracking.
  truthOrDareDone?:   Record<string, string[]>;
  truthOrDarePoints?: { p1: number; p2: number };
};

// gameSessions/{sessionId}/answers/{userId}_{questionId} — one doc per
// question per person, deterministic ID so re-answering (shouldn't happen,
// but defensively) or a retried autosave upserts cleanly rather than
// duplicating. A subcollection keyed this way means a query for "my
// answers" (where userId == me) never needs to touch the other partner's
// documents at all — the app simply never issues a query for the other
// person's answers until the session's status says both are done.
export type GameAnswer = {
  sessionId:  string;
  userId:     string;
  questionId: string;
  answer:     string;
  answeredAt: string;
};

function answersCol(sessionId: string) {
  return collection(db, "gameSessions", sessionId, "answers");
}
function answerDocId(userId: string, questionId: string) {
  return `${userId}_${questionId}`;
}

type Ctx = {
  // Looks for an existing, not-yet-completed session for this couple +
  // game type — duplicate-session protection. Deliberately queries with
  // ONLY equality filters and no orderBy (sorts client-side instead) so it
  // never needs a Firestore composite index beyond what a plain equality
  // query already auto-indexes.
  findActiveSession: (gameType: PlayGameType) => Promise<GameSession | null>;
  startSession:      (gameType: PlayGameType, title: string, mode: GameMode, questionIds: string[]) => Promise<string | null>;
  // Autosaves one answer immediately — called the instant a pick is made,
  // not deferred to a "Next" tap.
  submitAnswer:       (sessionId: string, questionId: string, userId: string, answer: string) => Promise<void>;
  // One-time fetch (not a live listener) of everything `userId` has
  // answered in this session — used both for resuming (find the first
  // unanswered question) and, once the session is ready_to_compare, for
  // building the comparison. Only ever called with the *other* partner's
  // userId after status confirms they've actually finished.
  getAnswers:         (sessionId: string, userId: string) => Promise<Record<string, string>>;
  // Marks `userId` as having finished every question, via a Firestore
  // transaction — not a plain read-then-write — so two devices finishing
  // within moments of each other can't race and both compute a stale
  // "am I the only one done" result. Sends the appropriate push
  // (partner's turn, or results ready) based on the state the transaction
  // actually committed, not what the calling client assumed going in.
  markParticipantComplete: (sessionId: string, userId: string) => Promise<void>;
  // Records game history + Play Together stats and flips status to
  // "completed" — called once, by whichever client's results screen opens
  // first after ready_to_compare (guarded so a second call is a no-op).
  finalizeSession:    (sessionId: string, resultSummary: string) => Promise<void>;
  submitTruthOrDareCompletion: (sessionId: string, playerCode: string, promptId: string, points: number) => Promise<void>;
  completeTruthOrDareSession: (sessionId: string, resultSummary: string, questionsAnswered: number) => Promise<void>;
};

const GameSessionCtx = createContext<Ctx>({
  findActiveSession: async () => null,
  startSession:       async () => null,
  submitAnswer:        async () => {},
  getAnswers:          async () => ({}),
  markParticipantComplete: async () => {},
  finalizeSession:     async () => {},
  submitTruthOrDareCompletion: async () => {},
  completeTruthOrDareSession: async () => {},
});

export function useGameSessionActions() {
  return useContext(GameSessionCtx);
}

// Reads a single session doc live — used by app/play-game-session.tsx so
// both partners' screens react instantly to each other's progress without
// either one polling.
export function useGameSession(sessionId: string | null): { session: GameSession | null; loading: boolean } {
  const [session, setSession] = useState<GameSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionId) { setSession(null); setLoading(false); return; }
    setLoading(true);
    const unsub = onSnapshot(
      doc(db, "gameSessions", sessionId),
      snap => { setSession(snap.exists() ? (snap.data() as GameSession) : null); setLoading(false); },
      () => setLoading(false),
    );
    return () => unsub();
  }, [sessionId]);

  return { session, loading };
}

// Live list of every non-completed session I'm a participant in — powers
// the "Waiting on {partner}" / "Your Turn" / "Results Ready" status section
// on the Play Together screen. Pure single-field array-contains, filtered
// and sorted client-side, for the same index-avoidance reason as
// findActiveSession below.
export function usePendingGameSessions(myCode: string | null): GameSession[] {
  const [sessions, setSessions] = useState<GameSession[]>([]);

  useEffect(() => {
    if (!myCode) { setSessions([]); return; }
    const q = query(collection(db, "gameSessions"), where("participantIds", "array-contains", myCode));
    const unsub = onSnapshot(q, snap => {
      const all = snap.docs.map(d => d.data() as GameSession);
      const pending = all
        .filter(s => s.status !== "completed")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setSessions(pending);
    }, () => {});
    return () => unsub();
  }, [myCode]);

  return sessions;
}

export function GameSessionProvider({ children }: { children: React.ReactNode }) {
  const { user, partner, coupleId } = useUser();
  const myCode = user?.inviteCode ?? "";
  const partnerCode = partner?.inviteCode ?? "";
  const myName = user?.name ?? "Your partner";
  const partnerName = partner?.name ?? "Partner";

  const findActiveSession = useCallback(async (gameType: PlayGameType): Promise<GameSession | null> => {
    if (!myCode) return null;
    const q = query(
      collection(db, "gameSessions"),
      where("coupleId", "==", coupleId ?? myCode),
      where("gameType", "==", gameType),
    );
    const snap = await getDocs(q).catch(() => null);
    if (!snap) return null;
    const active = snap.docs
      .map(d => d.data() as GameSession)
      .filter(s => s.status !== "completed")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return active[0] ?? null;
  }, [myCode, coupleId]);

  const startSession = useCallback(async (
    gameType: PlayGameType, title: string, mode: GameMode, questionIds: string[],
  ): Promise<string | null> => {
    if (!myCode) return null;
    const id = `gs_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const session: GameSession = {
      id, gameType, title, mode,
      coupleId: coupleId ?? myCode,
      questionIds,
      totalRounds: questionIds.length,
      createdBy: myCode,
      participantIds: partnerCode ? [myCode, partnerCode] : [myCode],
      completedBy: [],
      status: "in_progress",
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "gameSessions", id), session);
    return id;
  }, [myCode, partnerCode, coupleId]);

  const submitAnswer = useCallback(async (sessionId: string, questionId: string, userId: string, answer: string) => {
    const a: GameAnswer = { sessionId, userId, questionId, answer, answeredAt: new Date().toISOString() };
    await setDoc(doc(answersCol(sessionId), answerDocId(userId, questionId)), a).catch(() => {});
  }, []);

  const getAnswers = useCallback(async (sessionId: string, userId: string): Promise<Record<string, string>> => {
    const q = query(answersCol(sessionId), where("userId", "==", userId));
    const snap = await getDocs(q).catch(() => null);
    if (!snap) return {};
    const out: Record<string, string> = {};
    snap.docs.forEach(d => {
      const a = d.data() as GameAnswer;
      out[a.questionId] = a.answer;
    });
    return out;
  }, []);

  // The core race-condition-safe step: reads the session fresh INSIDE the
  // transaction (never trusting whatever the calling client already had in
  // memory), adds `userId` to completedBy if it isn't there yet, and
  // computes the new status from that authoritative read. If both
  // partners' devices call this within milliseconds of each other,
  // Firestore serializes the two transactions — the second one to commit
  // sees the first one's write and correctly concludes "both done," rather
  // than each client independently (and wrongly) concluding "I'm still
  // waiting" from its own stale snapshot.
  const markParticipantComplete = useCallback(async (sessionId: string, userId: string) => {
    const ref = doc(db, "gameSessions", sessionId);
    let resultStatus: GameSessionStatus | null = null;
    let sessionAfter: GameSession | null = null;
    try {
      await runTransaction(db, async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const s = snap.data() as GameSession;
        if (s.completedBy.includes(userId)) { resultStatus = s.status; sessionAfter = s; return; } // already recorded — no-op
        const completedBy = [...s.completedBy, userId];
        const allDone = s.participantIds.every(id => completedBy.includes(id));
        const status: GameSessionStatus = allDone ? "ready_to_compare" : "waiting_for_partner_answers";
        tx.update(ref, { completedBy, status });
        resultStatus = status;
        sessionAfter = { ...s, completedBy, status };
      });
    } catch { return; }

    if (!sessionAfter) return;
    const s = sessionAfter as GameSession;
    const otherCode = s.participantIds.find(id => id !== userId);
    if (!otherCode) return; // solo session — no one to notify

    if (resultStatus === "waiting_for_partner_answers") {
      const finisherName = userId === myCode ? myName : partnerName;
      sendConnectionPush(
        otherCode,
        `${finisherName} finished ${s.title}. Your turn.`,
        "Tap to answer the same questions — your picks stay private until you're both done.",
        { type: "game_invite", sessionId: s.id, gameType: s.gameType },
      ).catch(() => {});
    } else if (resultStatus === "ready_to_compare") {
      sendConnectionPush(
        otherCode,
        `Your ${s.title} results are ready.`,
        "See how many you matched on.",
        { type: "game_invite", sessionId: s.id, gameType: s.gameType },
      ).catch(() => {});
    }
  }, [myCode, myName, partnerName]);

  // Called once, by whichever client's results screen actually opens
  // first after ready_to_compare — records history/stats and flips the
  // session to its terminal "completed" state. Guarded on the current
  // status (not local component state) so a second call — e.g. both
  // partners open results within the same second — is a safe no-op rather
  // than double-recording history.
  const finalizeSession = useCallback(async (sessionId: string, resultSummary: string) => {
    const ref = doc(db, "gameSessions", sessionId);
    const snap = await getDoc(ref).catch(() => null);
    if (!snap?.exists()) return;
    const s = snap.data() as GameSession;
    if (s.status === "completed") return;
    await updateDoc(ref, {
      status: "completed", completedAt: new Date().toISOString(), resultSummary,
    }).catch(() => {});
    if (s.coupleId) {
      saveGameHistory(s.coupleId, {
        gameType: s.gameType, title: s.title, completedAt: new Date().toISOString(),
        resultSummary, players: { p1Name: myName, p2Name: partnerName },
      }).catch(() => {});
      recordPlayTogetherCompletion(s.coupleId, s.gameType, s.createdAt, s.totalRounds).catch(() => {});
    }
  }, [myName, partnerName]);

  // ── Truth or Dare — unchanged completion model, no answer comparison ──────
  const submitTruthOrDareCompletion = useCallback(async (sessionId: string, playerCode: string, promptId: string, points: number) => {
    const ref = doc(db, "gameSessions", sessionId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const s = snap.data() as GameSession;
    const isP1 = playerCode === s.createdBy;
    const done = { ...(s.truthOrDareDone ?? {}) };
    const mine = done[playerCode] ?? [];
    if (mine.includes(promptId)) return;
    done[playerCode] = [...mine, promptId];
    const prevPoints = s.truthOrDarePoints ?? { p1: 0, p2: 0 };
    const points2 = { p1: prevPoints.p1 + (isP1 ? points : 0), p2: prevPoints.p2 + (isP1 ? 0 : points) };
    await updateDoc(ref, { truthOrDareDone: done, truthOrDarePoints: points2 }).catch(() => {});
  }, []);

  const completeTruthOrDareSession = useCallback(async (sessionId: string, resultSummary: string, questionsAnswered: number) => {
    const ref = doc(db, "gameSessions", sessionId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const s = snap.data() as GameSession;
    if (s.status === "completed") return;
    await updateDoc(ref, {
      status: "completed", completedAt: new Date().toISOString(), resultSummary,
    }).catch(() => {});
    if (s.coupleId) {
      saveGameHistory(s.coupleId, {
        gameType: s.gameType, title: s.title, completedAt: new Date().toISOString(),
        resultSummary, players: { p1Name: myName, p2Name: partnerName },
      }).catch(() => {});
      recordPlayTogetherCompletion(s.coupleId, s.gameType, s.createdAt, questionsAnswered).catch(() => {});
    }
  }, [myName, partnerName]);

  return (
    <GameSessionCtx.Provider value={{
      findActiveSession, startSession, submitAnswer, getAnswers,
      markParticipantComplete, finalizeSession,
      submitTruthOrDareCompletion, completeTruthOrDareSession,
    }}>
      {children}
    </GameSessionCtx.Provider>
  );
}

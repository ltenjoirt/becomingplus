import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  collection, query, where, onSnapshot,
  doc, getDoc, getDocs, setDoc, updateDoc, runTransaction, deleteField,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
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
export type PlayGameType =
  | "would_you_rather" | "this_or_that" | "most_likely" | "truth_or_dare"
  // Free-text write-then-reveal games (FreeTextRevealGame engine).
  | "finish_sentence" | "caption_this"
  // Two-phase create → guess → reveal game (TwoTruthsGameScreen).
  | "two_truths_a_lie"
  // Creative media-submission games (useCreativeGameFlow).
  | "draw_together"
  | "photo_prompt"
  // Turn-based board games (useTurnGameFlow) — Tic Tac Toe first; Connect Four,
  // Dots & Boxes, etc. reuse the same engine.
  | "tic_tac_toe"
  | "connect_four"
  | "dots_and_boxes"
  // Word games (useTurnGameFlow + the Word Game Engine) — Hangman first.
  | "hangman";

export type GameMode = "separate" | "local";

// ── Turn-based games (Phase 5A) ───────────────────────────────────────────────
// A single generic, serializable blob on the session doc holds the entire live
// board-game state, so both partners sync in near real time through the SAME
// session listener + Firestore's offline cache (no new networking). The engine
// (context) enforces turn ownership + race-safe moves generically; the specific
// game supplies only its board shape + rules (see lib/turnGame.ts). One move log
// gives replay + history for free.
export type TurnOutcome = {
  // "win"/"draw" are competitive; "lost" is a COOPERATIVE loss (both players —
  // e.g. a word game where the team ran out of guesses). A cooperative WIN uses
  // "win" with a null winner (nobody beat anybody — they solved it together).
  status:  "playing" | "win" | "draw" | "lost";
  winner?: string | null;   // inviteCode of the winner (null on draw / lost / cooperative win)
  line?:   number[] | null; // winning cell indices, for the UI highlight
};
export type TurnMove = { by: string; at: string; data: any };
export type TurnGameState = {
  board:       any;      // game-defined, JSON-serializable
  currentTurn: string;   // inviteCode whose move it is
  startedBy:   string;   // inviteCode who moved first (randomly chosen at init)
  moves:       TurnMove[];
  outcome:     TurnOutcome;
  version:     number;   // increments every committed move (ordering / dedupe)
  startedAt:   string;
  lastMoveAt?: string;
};
export type TurnMoveResult = { ok: boolean; reason?: "not-your-turn" | "game-over" | "illegal" | "not-ready" | "error" };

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
  // Set when a session is discarded via "Start Over": the old session is marked
  // terminal (so findActiveSession skips it — never blocks a new game) and the
  // partner still inside it is bounced to the new one via `replacedBy`.
  abandoned?:     boolean;
  replacedBy?:    string | null;
  // Reactions given on the results screen (free-text games). Flat map so it
  // merges cleanly and syncs live to both partners via the session listener.
  // Key: `${questionId}::${targetCode}::${fromCode}` → reaction id.
  responseReactions?: Record<string, string>;
  // Two Truths & a Lie — the first phase-gate: invite codes who have submitted
  // their three statements. Guessing unlocks once BOTH are present. Lives on the
  // session (not just the answers) so both partners' live listeners react to it
  // (the second gate reuses the standard completedBy/status = who has guessed).
  // Distinct from `createdBy` above (which is the session's creator).
  twoTruthsCreatedBy?: string[];
  // Two Truths & a Lie — each viewer's one favorited truth (self-describing so a
  // future Memories feature can read it directly). Key: viewer invite code.
  twoTruthsFavorites?: Record<string, { id: string; text: string; author: string }>;
  // Creative games (Draw Together) — invite codes who have opened the shared
  // reveal at least once. The session finalizes once BOTH have viewed.
  revealViewedBy?:    string[];
  // Truth or Dare only — untouched legacy fields for its own (non-answer-
  // comparison) completion tracking.
  truthOrDareDone?:   Record<string, string[]>;
  truthOrDarePoints?: { p1: number; p2: number };
  // Turn-based games (Tic Tac Toe now) — the entire live board state. Absent
  // until the first player opens the session and the engine lazily initializes
  // it (race-safe, random first player chosen exactly once). See TurnGameState.
  turnState?:         TurnGameState;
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

// Optional phase-accurate push copy for markParticipantComplete — lets a game
// with a non-standard flow (Two Truths & a Lie) reuse the SAME race-safe
// completion transaction while sending its own notification wording, instead of
// the choice-game default ("your turn to answer the same questions").
export type CompletePushCopy = {
  waiting?: { title: string; body: string };
  ready?:   { title: string; body: string };
};

type Ctx = {
  // Looks for an existing, not-yet-completed session for this couple +
  // game type — duplicate-session protection. Deliberately queries with
  // ONLY equality filters and no orderBy (sorts client-side instead) so it
  // never needs a Firestore composite index beyond what a plain equality
  // query already auto-indexes.
  findActiveSession: (gameType: PlayGameType) => Promise<GameSession | null>;
  startSession:      (gameType: PlayGameType, title: string, mode: GameMode, questionIds: string[]) => Promise<string | null>;
  // "Start Over": discard a session for BOTH players. Marks it terminal (so
  // findActiveSession skips it) and records the replacement so the partner still
  // inside it can hop straight to the fresh game. No ghost, no blocking.
  abandonSession:    (sessionId: string, replacedBy?: string | null) => Promise<void>;
  // Autosaves one answer immediately — called the instant a pick is made (choice
  // games) or a response is submitted (free-text games). Returns whether the
  // write was persisted-or-queued (Firestore commits to the durable local cache
  // and syncs later, so offline still returns true); false only on a hard
  // failure — the free-text flow uses this to keep the draft and offer retry.
  submitAnswer:       (sessionId: string, questionId: string, userId: string, answer: string) => Promise<boolean>;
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
  markParticipantComplete: (sessionId: string, userId: string, pushCopy?: CompletePushCopy) => Promise<void>;
  // Records game history + Play Together stats and flips status to
  // "completed" — called once, by whichever client's results screen opens
  // first after ready_to_compare (guarded so a second call is a no-op).
  finalizeSession:    (sessionId: string, resultSummary: string) => Promise<void>;
  // Set (or clear, when reaction is null) a viewer's reaction on one response.
  // Merges into the session's responseReactions map; both partners see it live.
  setResponseReaction: (sessionId: string, key: string, reaction: string | null) => Promise<void>;
  // Two Truths & a Lie — record that a player submitted their statements (first
  // gate) and notify the partner; and favorite one truth on the reveal screen.
  recordTwoTruthsCreated: (sessionId: string, userId: string) => Promise<void>;
  setTwoTruthsFavorite:   (sessionId: string, userId: string, fav: { id: string; text: string; author: string } | null) => Promise<void>;
  // Creative reveal — record that `userId` opened the reveal; resolves to true
  // once every participant has (→ the reveal screen then finalizes the session).
  markRevealViewed:       (sessionId: string, userId: string) => Promise<boolean>;
  submitTruthOrDareCompletion: (sessionId: string, playerCode: string, promptId: string, points: number) => Promise<void>;
  completeTruthOrDareSession: (sessionId: string, resultSummary: string, questionsAnswered: number) => Promise<void>;
  // Turn-based games (Tic Tac Toe now) — lazily create the shared board state on
  // first open (race-safe; random first player once), and apply a move through a
  // transaction that enforces turn ownership + game-over generically. The game's
  // pure rule (place/toggle/recompute-outcome) is passed in as `reduce`.
  initTurnState: (sessionId: string, emptyBoard: any) => Promise<void>;
  applyTurnMove: (sessionId: string, playerCode: string, reduce: (state: TurnGameState) => TurnGameState | null) => Promise<TurnMoveResult>;
};

const GameSessionCtx = createContext<Ctx>({
  findActiveSession: async () => null,
  startSession:       async () => null,
  abandonSession:     async () => {},
  submitAnswer:        async () => false,
  getAnswers:          async () => ({}),
  markParticipantComplete: async () => {},
  finalizeSession:     async () => {},
  setResponseReaction: async () => {},
  recordTwoTruthsCreated: async () => {},
  setTwoTruthsFavorite: async () => {},
  markRevealViewed: async () => false,
  submitTruthOrDareCompletion: async () => {},
  completeTruthOrDareSession: async () => {},
  initTurnState: async () => {},
  applyTurnMove: async () => ({ ok: false, reason: "error" }),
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
      .filter(s => s.status !== "completed" && !s.abandoned)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return active[0] ?? null;
  }, [myCode, coupleId]);

  // Discard a session for BOTH players (Start Over). Marked terminal so it can
  // never be resumed or block a new game; `replacedBy` lets the partner still
  // inside it jump to the fresh session. Delete isn't used (rules forbid it and
  // it would orphan the answers subcollection — a worse ghost).
  const abandonSession = useCallback(async (sessionId: string, replacedBy?: string | null): Promise<void> => {
    await updateDoc(doc(db, "gameSessions", sessionId), {
      status: "completed", abandoned: true, replacedBy: replacedBy ?? null,
      completedAt: new Date().toISOString(),
    }).catch(() => {});
  }, []);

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

  const submitAnswer = useCallback(async (sessionId: string, questionId: string, userId: string, answer: string): Promise<boolean> => {
    const a: GameAnswer = { sessionId, userId, questionId, answer, answeredAt: new Date().toISOString() };
    // Deterministic doc id → re-submits/retries upsert cleanly (idempotent).
    // setDoc resolves once written to the durable local cache (queued when
    // offline), so a true result means "persisted or safely queued for sync".
    try {
      await setDoc(doc(answersCol(sessionId), answerDocId(userId, questionId)), a);
      return true;
    } catch {
      return false;
    }
  }, []);

  const setResponseReaction = useCallback(async (sessionId: string, key: string, reaction: string | null) => {
    // Nested field write on the session doc — merges without touching answers.
    await updateDoc(doc(db, "gameSessions", sessionId), {
      [`responseReactions.${key}`]: reaction === null ? deleteField() : reaction,
    }).catch(() => {});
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
  const markParticipantComplete = useCallback(async (sessionId: string, userId: string, pushCopy?: CompletePushCopy) => {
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

    // Partner notifications for the "your turn to answer" / "results ready"
    // transitions are sent SERVER-SIDE (Phase 5): the gameSessions Firestore
    // trigger reads the completedBy/status change committed above and delivers
    // the push (secure, server-only, de-duplicated, presence-aware). No client
    // push here — it would double-fire alongside the server.
    void sessionAfter; void resultStatus; void pushCopy;
  }, [myCode, myName, partnerName]);

  // ── Two Truths & a Lie — first phase gate (statements submitted) ──────────
  // Race-safe like markParticipantComplete: adds `userId` to createdBy from a
  // fresh read, then notifies the partner with phase-accurate copy — "add
  // yours" while waiting, "guessing unlocked" once both have created.
  const recordTwoTruthsCreated = useCallback(async (sessionId: string, userId: string) => {
    const ref = doc(db, "gameSessions", sessionId);
    let sessionAfter: GameSession | null = null;
    let bothCreated = false;
    try {
      await runTransaction(db, async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const s = snap.data() as GameSession;
        const created = s.twoTruthsCreatedBy ?? [];
        if (created.includes(userId)) { sessionAfter = s; bothCreated = s.participantIds.every(id => created.includes(id)); return; }
        const next = [...created, userId];
        bothCreated = s.participantIds.every(id => next.includes(id));
        tx.update(ref, { twoTruthsCreatedBy: next });
        sessionAfter = { ...s, twoTruthsCreatedBy: next };
      });
    } catch { return; }

    // Two Truths create/guess-gate notifications are sent SERVER-SIDE (Phase 5)
    // off the twoTruthsCreatedBy change committed above. No client push here.
    void sessionAfter; void bothCreated;
  }, [myCode, myName, partnerName]);

  const setTwoTruthsFavorite = useCallback(async (sessionId: string, userId: string, fav: { id: string; text: string; author: string } | null) => {
    await updateDoc(doc(db, "gameSessions", sessionId), {
      [`twoTruthsFavorites.${userId}`]: fav === null ? deleteField() : fav,
    }).catch(() => {});
  }, []);

  // Race-safe: add `userId` to revealViewedBy from a fresh read; returns whether
  // ALL participants have now viewed (so the caller can finalize exactly once).
  const markRevealViewed = useCallback(async (sessionId: string, userId: string): Promise<boolean> => {
    const ref = doc(db, "gameSessions", sessionId);
    let bothViewed = false;
    try {
      await runTransaction(db, async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const s = snap.data() as GameSession;
        const viewed = s.revealViewedBy ?? [];
        const next = viewed.includes(userId) ? viewed : [...viewed, userId];
        bothViewed = s.participantIds.every(id => next.includes(id));
        if (!viewed.includes(userId)) tx.update(ref, { revealViewedBy: next });
      });
    } catch { return false; }
    return bothViewed;
  }, []);

  // ── Turn-based engine (Phase 5A) ────────────────────────────────────────────
  // Lazily initialize the shared board state on first open. Race-safe: if both
  // partners open at once, only the first transaction writes turnState (the
  // random first player is therefore chosen exactly once); the other reads the
  // committed state. Idempotent thereafter.
  const initTurnState = useCallback(async (sessionId: string, emptyBoard: any) => {
    const ref = doc(db, "gameSessions", sessionId);
    try {
      await runTransaction(db, async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const s = snap.data() as GameSession;
        if (s.turnState) return;                      // already initialized
        const players = s.participantIds;
        const startIdx = players.length > 1 ? (Math.random() < 0.5 ? 0 : 1) : 0;
        const now = new Date().toISOString();
        const turnState: TurnGameState = {
          board: emptyBoard, currentTurn: players[startIdx], startedBy: players[startIdx],
          moves: [], outcome: { status: "playing", winner: null, line: null },
          version: 0, startedAt: now,
        };
        tx.update(ref, { turnState });
      });
    } catch { /* offline / contention — a later open retries */ }
  }, []);

  // Apply one move through a transaction that generically enforces: state
  // exists, game still in play, and it is THIS player's turn. The game-specific
  // rule (is the target legal? place it, toggle turn, recompute the outcome) is
  // the pure `reduce` supplied by the game's hook — so the engine owns
  // networking + turn ownership + race safety, and games own only their rules.
  const applyTurnMove = useCallback(async (
    sessionId: string, playerCode: string, reduce: (state: TurnGameState) => TurnGameState | null,
  ): Promise<TurnMoveResult> => {
    const ref = doc(db, "gameSessions", sessionId);
    try {
      let result: TurnMoveResult = { ok: false, reason: "error" };
      await runTransaction(db, async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists()) { result = { ok: false, reason: "error" }; return; }
        const s = snap.data() as GameSession;
        const state = s.turnState;
        if (!state)                              { result = { ok: false, reason: "not-ready" }; return; }
        if (state.outcome.status !== "playing")  { result = { ok: false, reason: "game-over" }; return; }
        if (state.currentTurn !== playerCode)    { result = { ok: false, reason: "not-your-turn" }; return; }
        const next = reduce(state);
        if (!next)                               { result = { ok: false, reason: "illegal" }; return; }
        tx.update(ref, { turnState: next });
        result = { ok: true };
      });
      return result;
    } catch {
      return { ok: false, reason: "error" };
    }
  }, []);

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
        resultSummary, players: { p1Name: myName, p2Name: partnerName }, sessionId: s.id,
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
        resultSummary, players: { p1Name: myName, p2Name: partnerName }, sessionId: s.id,
      }).catch(() => {});
      recordPlayTogetherCompletion(s.coupleId, s.gameType, s.createdAt, questionsAnswered).catch(() => {});
    }
  }, [myName, partnerName]);

  return (
    <GameSessionCtx.Provider value={{
      findActiveSession, startSession, abandonSession, submitAnswer, getAnswers,
      markParticipantComplete, finalizeSession, setResponseReaction,
      recordTwoTruthsCreated, setTwoTruthsFavorite, markRevealViewed,
      submitTruthOrDareCompletion, completeTruthOrDareSession,
      initTurnState, applyTurnMove,
    }}>
      {children}
    </GameSessionCtx.Provider>
  );
}

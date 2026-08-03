import { useCallback, useEffect, useRef } from "react";
import { GameSession, TurnGameState, TurnMove, useGameSessionActions } from "../context/GameSessionContext";
import { TurnGameDefinition, describeTurnResult } from "../lib/turnGame";

// ── useTurnGameFlow — the reusable Turn-Based Game Engine (React side) ─────────
// Binds a game DEFINITION (rules) to a live shared session. Reuses the same
// session doc + listener as every other Play Together game (near-real-time sync
// via Firestore's offline-capable snapshots), the engine's race-safe
// applyTurnMove/initTurnState, and the shared finalizeSession (history + stats).
// Any turn-based game reuses this untouched — only its definition + board UI
// differ.
//
// Phase (this player): "loading" (board not initialized yet) · "playing" ·
// "over" (win/draw). Turn ownership is derived from the authoritative session
// state, and re-checked inside the move transaction, so a stale tap can't move.
// ──────────────────────────────────────────────────────────────────────────────

export function useTurnGameFlow<B, M>(opts: {
  session:     GameSession;
  myCode:      string;
  myName:      string;
  partnerName: string;
  def:         TurnGameDefinition<B, M>;
  onGameCompleted?: () => void;
  // When false, the board is NOT auto-created on open — the game stays in
  // "loading" until someone calls initBoard(...) explicitly. Used by games with a
  // pre-game setup step (e.g. Hangman's category selection), so the board/word is
  // only created once the starter has chosen. Defaults to true.
  autoInit?:   boolean;
}) {
  const { session, myCode, myName, partnerName, def, onGameCompleted } = opts;
  const autoInit = opts.autoInit !== false;
  const { initTurnState, applyTurnMove, finalizeSession } = useGameSessionActions();

  const ts = session.turnState as TurnGameState | undefined;
  const players = session.participantIds;
  const otherCode = players.find(id => id !== myCode);
  const mySeat = players.indexOf(myCode);       // 0 or 1 (seat index)

  // Lazily create the shared board on first open (engine dedupes if both open).
  const initRef = useRef(false);
  useEffect(() => {
    if (ts || initRef.current || !autoInit) return;
    initRef.current = true;
    void initTurnState(session.id, def.createBoard());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!ts, session.id, autoInit]);

  // Explicit one-time board creation for deferred-init games. Race-safe: the
  // engine's initTurnState only writes the board if none exists yet, so both
  // partners calling it (or a double tap) still produce ONE shared board.
  const initBoard = useCallback((board: B) => initTurnState(session.id, board), [session.id, initTurnState]);

  const board   = (ts?.board ?? def.createBoard()) as B;
  const outcome = ts?.outcome ?? { status: "playing" as const, winner: null, line: null };
  const phase: "loading" | "playing" | "over" = !ts ? "loading" : ts.outcome.status !== "playing" ? "over" : "playing";
  const myTurn = !!ts && ts.outcome.status === "playing" && ts.currentTurn === myCode;
  const winnerCode = ts?.outcome.winner ?? null;
  const iWon = outcome.status === "win" && winnerCode === myCode;
  const isWin = outcome.status === "win";     // includes cooperative wins (winner null)
  const isDraw = outcome.status === "draw";
  const isLost = outcome.status === "lost";   // cooperative loss (both players)

  // Apply my move. Double-tap-guarded locally; the engine transaction re-checks
  // turn ownership + legality against the authoritative state, so a rapid/late
  // tap or a duplicate write can never place twice or move out of turn.
  const pending = useRef(false);
  const move = useCallback(async (m: M): Promise<{ ok: boolean; reason?: string }> => {
    if (!ts) return { ok: false, reason: "not-ready" };
    if (pending.current) return { ok: false, reason: "busy" };
    if (ts.currentTurn !== myCode) return { ok: false, reason: "not-your-turn" };
    const seat = players.indexOf(myCode);
    if (seat !== 0 && seat !== 1) return { ok: false, reason: "not-a-player" };
    if (!def.isLegalMove(ts.board as B, m, seat)) return { ok: false, reason: "illegal" };

    pending.current = true;
    const res = await applyTurnMove(session.id, myCode, (state) => {
      const b = state.board as B;
      if (state.currentTurn !== myCode) return null;           // re-validate on fresh state
      if (!def.isLegalMove(b, m, seat)) return null;
      const nextBoard = def.applyMove(b, m, seat);
      const ev = def.evaluate(nextBoard, seat);
      const now = new Date().toISOString();
      const moves: TurnMove[] = [...state.moves, { by: myCode, at: now, data: m }];
      // Turn stays with me if the game grants an extra turn (Dots & Boxes: I
      // completed a box); otherwise it passes. Only meaningful while playing.
      const keepTurn = ev.status === "playing" && !!def.repeatTurn && def.repeatTurn(b, nextBoard, m, seat);
      // Map the winning SEAT to a player code — the winner isn't always the
      // mover (Dots & Boxes is decided by score on the final move). A cooperative
      // win has winnerSeat null → winner null (nobody beat anybody). For line
      // games ev.winnerSeat === seat, so this stays myCode as before.
      const winnerCode = ev.status === "win" && ev.winnerSeat != null
        ? (ev.winnerSeat === seat ? myCode : (otherCode ?? myCode))
        : null;
      return {
        ...state,
        board: nextBoard,
        moves,
        currentTurn: ev.status !== "playing" ? state.currentTurn : keepTurn ? myCode : (otherCode ?? myCode),
        outcome: { status: ev.status, winner: winnerCode, line: ev.line ?? null },
        version: state.version + 1,
        lastMoveAt: now,
      };
    });
    pending.current = false;
    return res;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ts, session.id, myCode, otherCode, def, players]);

  // Finalize once the game ends (history + stats via the shared finalizeSession,
  // which is idempotent — whichever client sees the terminal state first records
  // it exactly once). The full move log + final board stay on the session doc.
  const finalizedRef = useRef(false);
  useEffect(() => {
    if (!ts || ts.outcome.status === "playing" || finalizedRef.current) return;
    finalizedRef.current = true;
    const summary = def.describeResult
      ? def.describeResult(ts.board as B, ts.outcome)
      : describeTurnResult(def.label, ts.outcome, myCode, { me: myName, partner: partnerName });
    finalizeSession(session.id, summary).then(() => onGameCompleted?.()).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ts?.outcome.status]);

  return {
    phase, board, outcome, myTurn, mySeat, otherCode,
    currentTurn: ts?.currentTurn ?? null, startedBy: ts?.startedBy ?? null,
    winnerCode, iWon, isWin, isDraw, isLost, moveCount: ts?.moves.length ?? 0,
    initialized: !!ts,
    move, initBoard,
  };
}

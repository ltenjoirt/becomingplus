/**
 * How Well Do You Know Your Partner — end-of-game flow.
 *   • The final answer-reveal screen carries the local "See Results" button — there
 *     is NO separate "results are ready" gate.
 *   • "See Results" is LOCAL: one player viewing results never moves the other.
 *   • Game-over is derived from the shared ANSWER data (both answered the final
 *     round), never a shared "completed" status flag — so no navigation-causing write.
 *   • "Play Again" is a SHARED handshake: each opts in independently; only when
 *     BOTH have does the SAME match reset (one fresh game, no duplicate).
 */
jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/trackedListeners", () => ({
  doc: jest.fn(), setDoc: jest.fn(), onSnapshot: jest.fn(), collection: jest.fn(),
}));
jest.mock("firebase/firestore", () => ({
  getDocs: jest.fn(), query: jest.fn(), where: jest.fn(),
  runTransaction: jest.fn(), updateDoc: jest.fn(),
}));

import { pqEndView, bothPlayedAgain, isPartnerQuizOver } from "../lib/partnerQuiz";

describe("pqEndView — final reveal IS the See Results screen (no extra gate)", () => {
  it("not viewed → stay on the final answer-reveal (with its See Results button)", () => {
    expect(pqEndView({ viewedResults: false, inPlayAgain: false })).toBe("reveal");
  });
  it("viewed, not opted into Play Again → results", () => {
    expect(pqEndView({ viewedResults: true, inPlayAgain: false })).toBe("results");
  });
  it("viewed + opted into Play Again → waiting for partner", () => {
    expect(pqEndView({ viewedResults: true, inPlayAgain: true })).toBe("waiting_play_again");
  });

  it("INDEPENDENCE: same finished game — viewer sees results, other stays on their reveal", () => {
    const viewer = pqEndView({ viewedResults: true, inPlayAgain: false });
    const other = pqEndView({ viewedResults: false, inPlayAgain: false });
    expect(viewer).toBe("results");
    expect(other).toBe("reveal");   // NOT pulled into results
  });
});

describe("isPartnerQuizOver — from answer data, not a status flag", () => {
  const m = (answers: any) => ({ questionIds: ["q0", "q1"], participants: ["A", "B"], answers });
  it("false until BOTH have answered the final round", () => {
    expect(isPartnerQuizOver(m({}))).toBe(false);
    expect(isPartnerQuizOver(m({ 1: { A: 0 } }))).toBe(false);      // only A answered the last
    expect(isPartnerQuizOver(m({ 1: { A: 0, B: 1 } }))).toBe(true); // both answered the last
  });
});

describe("bothPlayedAgain", () => {
  it("false until every participant has opted in", () => {
    expect(bothPlayedAgain({ participants: ["A", "B"], playAgainBy: [] })).toBe(false);
    expect(bothPlayedAgain({ participants: ["A", "B"], playAgainBy: ["A"] })).toBe(false);
    expect(bothPlayedAgain({ participants: ["A", "B"], playAgainBy: ["A", "B"] })).toBe(true);
  });
});

// Model of requestPlayAgainPartnerQuiz's transaction: only from a finished game
// (both answered the last round); one press records the presser (partner
// unaffected); the second press resets the SAME doc to a fresh game.
type M = { questionIds: string[]; participants: string[]; playAgainBy: string[]; index: number; answers: Record<string, Record<string, number>> };
function requestPlayAgain(m: M, code: string): M {
  const over = (() => { const last = m.questionIds.length - 1; const r = m.answers?.[last] ?? {}; return m.participants.every(c => r[c] != null); })();
  if (!over) return m;
  const by = m.playAgainBy ?? [];
  const nextBy = by.includes(code) ? by : [...by, code];
  if (m.participants.every(c => nextBy.includes(c))) {
    return { ...m, index: 0, answers: {}, playAgainBy: [] };
  }
  return { ...m, playAgainBy: nextBy };
}

describe("Play Again handshake", () => {
  const base = (): M => ({ questionIds: ["q0", "q1"], participants: ["A", "B"], playAgainBy: [], index: 1, answers: { 1: { A: 0, B: 1 } } });

  it("one press records the presser but does NOT reset (partner unaffected)", () => {
    const after = requestPlayAgain(base(), "A");
    expect(after.answers).toEqual({ 1: { A: 0, B: 1 } }); // still finished — partner stays
    expect(after.playAgainBy).toEqual(["A"]);
  });

  it("the SECOND press resets the SAME match to a fresh game (both move together)", () => {
    let m = requestPlayAgain(base(), "A");
    m = requestPlayAgain(m, "B");
    expect(m.index).toBe(0);
    expect(m.answers).toEqual({});
    expect(m.playAgainBy).toEqual([]);
  });

  it("is idempotent — pressing twice never duplicates or double-resets", () => {
    let m = requestPlayAgain(base(), "A");
    m = requestPlayAgain(m, "A");
    expect(m.answers).toEqual({ 1: { A: 0, B: 1 } });
    expect(m.playAgainBy).toEqual(["A"]);
  });

  it("does nothing before the game is over", () => {
    const notOver: M = { questionIds: ["q0", "q1"], participants: ["A", "B"], playAgainBy: [], index: 1, answers: { 1: { A: 0 } } };
    expect(requestPlayAgain(notOver, "A").playAgainBy).toEqual([]);
  });
});

/**
 * How Well Do You Know Your Partner — race-safe pairing (Phase 2). Partner Quiz
 * lives in its own `partnerQuizMatches` collection but joins the SAME shared
 * couple pointer (gameSessionPointers/{coupleId}:partner_quiz), so two
 * simultaneous "Start Game" taps converge on ONE match (the second joins the
 * first). Models findOrCreatePartnerQuizMatch's transaction with the serialized-
 * pointer semantics Firestore guarantees.
 */
import { pointerDocId, shouldJoinExisting, POINTER_COLLECTION } from "../lib/gameSession/pairing";

const GT = "partner_quiz";

describe("partner_quiz pointer", () => {
  it("has its own stable pointer id, distinct from other games", () => {
    expect(pointerDocId("AAAA_BBBB", GT)).toBe("AAAA_BBBB:partner_quiz");
    expect(pointerDocId("AAAA_BBBB", GT)).not.toBe(pointerDocId("AAAA_BBBB", "rank_it"));
  });
  it("joins a live (non-completed) match, creates otherwise", () => {
    expect(shouldJoinExisting({ activeSessionId: "pq1" }, { status: "playing" })).toBe(true);
    expect(shouldJoinExisting({ activeSessionId: "pq1" }, { status: "completed" })).toBe(false);
    expect(shouldJoinExisting({ activeSessionId: null }, null)).toBe(false);
  });
});

// In-memory model of findOrCreatePartnerQuizMatch: read pointer → maybe read
// match → JOIN or CREATE (write match + pointer). Transactions run serialized.
function makeStore() {
  const docs = new Map<string, any>();
  let seq = 0;
  const findOrCreate = (coupleId: string) => {
    const pPath = `${POINTER_COLLECTION}/${pointerDocId(coupleId, GT)}`;
    const pSnap = docs.get(pPath);
    const activeId = pSnap ? pSnap.activeSessionId : null;
    const matchData = activeId ? docs.get(`partnerQuizMatches/${activeId}`) ?? null : null;
    if (shouldJoinExisting({ activeSessionId: activeId }, matchData)) return activeId as string;
    const id = `pq_${++seq}`;
    docs.set(`partnerQuizMatches/${id}`, { id, coupleId, status: "playing" });
    docs.set(pPath, { coupleId, gameType: GT, activeSessionId: id });
    return id;
  };
  return { docs, findOrCreate };
}

describe("find-or-create convergence (no duplicate matches)", () => {
  const COUPLE = "AAAA_BBBB";

  it("two sequential Start taps → the SAME match, one doc", () => {
    const { docs, findOrCreate } = makeStore();
    const first = findOrCreate(COUPLE);
    const second = findOrCreate(COUPLE);
    expect(second).toBe(first);
    expect([...docs.keys()].filter(k => k.startsWith("partnerQuizMatches/"))).toHaveLength(1);
  });

  it("different couples never share a match", () => {
    const { findOrCreate } = makeStore();
    expect(findOrCreate("AAAA_BBBB")).not.toBe(findOrCreate("CCCC_DDDD"));
  });

  it("after the match completes, the next Start creates a fresh one", () => {
    const { docs, findOrCreate } = makeStore();
    const first = findOrCreate(COUPLE);
    docs.set(`partnerQuizMatches/${first}`, { ...docs.get(`partnerQuizMatches/${first}`), status: "completed" });
    const fresh = findOrCreate(COUPLE);
    expect(fresh).not.toBe(first);
    expect(docs.get(`${POINTER_COLLECTION}/${pointerDocId(COUPLE, GT)}`).activeSessionId).toBe(fresh);
  });
});

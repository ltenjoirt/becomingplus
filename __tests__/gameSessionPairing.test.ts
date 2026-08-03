/**
 * Shared multiplayer pairing — race-safe find-or-create.
 *
 * Verifies (a) the pure join-vs-create decision, and (b) that two concurrent
 * "start" transactions against the same couple+gameType pointer converge on ONE
 * session (the second joins the first) — i.e. duplicate sessions can't be created.
 * The transaction is modeled with the same serialized-pointer semantics Firestore
 * guarantees (a doc read in a transaction sees committed writes from a prior one).
 */
import { pointerDocId, shouldJoinExisting, POINTER_COLLECTION } from "../lib/gameSession/pairing";

describe("pointerDocId / constants", () => {
  it("is stable per couple + game type and collision-safe", () => {
    expect(pointerDocId("AAAA_BBBB", "rank_it")).toBe("AAAA_BBBB:rank_it");
    expect(pointerDocId("AAAA_BBBB", "hangman")).not.toBe(pointerDocId("AAAA_BBBB", "rank_it"));
    expect(POINTER_COLLECTION).toBe("gameSessionPointers");
  });
});

describe("shouldJoinExisting", () => {
  it("joins when the pointer names a live session", () => {
    expect(shouldJoinExisting({ activeSessionId: "s1" }, { status: "in_progress" })).toBe(true);
  });
  it("creates when there is no pointer / no active id", () => {
    expect(shouldJoinExisting(null, null)).toBe(false);
    expect(shouldJoinExisting({ activeSessionId: null }, null)).toBe(false);
    expect(shouldJoinExisting({}, { status: "in_progress" })).toBe(false);
  });
  it("creates when the pointed-at session is gone, completed, or abandoned", () => {
    expect(shouldJoinExisting({ activeSessionId: "s1" }, null)).toBe(false);                     // dangling
    expect(shouldJoinExisting({ activeSessionId: "s1" }, { status: "completed" })).toBe(false);  // finished
    expect(shouldJoinExisting({ activeSessionId: "s1" }, { status: "in_progress", abandoned: true })).toBe(false); // start-over
  });
});

// ── Model of the find-or-create transaction against the shared pointer ──
// Mirrors GameSessionContext.findOrStartSession: read pointer → maybe read
// session → JOIN or CREATE (write session + pointer). A tiny in-memory store with
// serialized transactions stands in for Firestore.
function makeStore() {
  const docs = new Map<string, any>();
  let seq = 0;
  const runTxn = async (fn: (tx: any) => Promise<string>) => {
    // Serialized: each transaction runs to completion before the next (Firestore
    // serializes conflicting transactions on the contended pointer doc).
    const tx = {
      get: (path: string) => ({ exists: () => docs.has(path), data: () => docs.get(path) }),
      set: (path: string, val: any) => docs.set(path, val),
    };
    return fn(tx);
  };
  const findOrStart = (coupleId: string, gameType: string) => runTxn(async tx => {
    const pPath = `${POINTER_COLLECTION}/${pointerDocId(coupleId, gameType)}`;
    const pSnap = tx.get(pPath);
    const activeSessionId = pSnap.exists() ? pSnap.data().activeSessionId : null;
    const sSnap = activeSessionId ? tx.get(`gameSessions/${activeSessionId}`) : null;
    const sessionData = sSnap && sSnap.exists() ? sSnap.data() : null;
    if (shouldJoinExisting({ activeSessionId }, sessionData)) return activeSessionId as string;
    const newId = `gs_${++seq}`;
    tx.set(`gameSessions/${newId}`, { id: newId, coupleId, gameType, status: "in_progress" });
    tx.set(pPath, { coupleId, gameType, activeSessionId: newId });
    return newId;
  });
  return { docs, findOrStart };
}

describe("find-or-create convergence (no duplicate sessions)", () => {
  const COUPLE = "AAAA_BBBB";

  it("two sequential starts land on the SAME session", async () => {
    const { docs, findOrStart } = makeStore();
    const first = await findOrStart(COUPLE, "rank_it");   // player 1 creates
    const second = await findOrStart(COUPLE, "rank_it");  // player 2 joins
    expect(second).toBe(first);
    const sessions = [...docs.keys()].filter(k => k.startsWith("gameSessions/"));
    expect(sessions).toHaveLength(1);                     // exactly one session
  });

  it("different game types get different sessions", async () => {
    const { findOrStart } = makeStore();
    const rank = await findOrStart(COUPLE, "rank_it");
    const hang = await findOrStart(COUPLE, "hangman");
    expect(rank).not.toBe(hang);
  });

  it("different couples get different sessions", async () => {
    const { findOrStart } = makeStore();
    const a = await findOrStart("AAAA_BBBB", "rank_it");
    const b = await findOrStart("CCCC_DDDD", "rank_it");
    expect(a).not.toBe(b);
  });

  it("after the session is abandoned (Start Over), the next start creates a fresh one", async () => {
    const { docs, findOrStart } = makeStore();
    const first = await findOrStart(COUPLE, "rank_it");
    docs.set(`gameSessions/${first}`, { ...docs.get(`gameSessions/${first}`), status: "completed", abandoned: true });
    const fresh = await findOrStart(COUPLE, "rank_it");
    expect(fresh).not.toBe(first);
    // pointer now tracks the fresh session
    expect(docs.get(`${POINTER_COLLECTION}/${pointerDocId(COUPLE, "rank_it")}`).activeSessionId).toBe(fresh);
  });

  it("a dangling pointer (session deleted) recreates rather than joining nothing", async () => {
    const { docs, findOrStart } = makeStore();
    const first = await findOrStart(COUPLE, "rank_it");
    docs.delete(`gameSessions/${first}`);                 // session vanished
    const again = await findOrStart(COUPLE, "rank_it");
    expect(again).not.toBe(first);
    expect(docs.has(`gameSessions/${again}`)).toBe(true);
  });
});

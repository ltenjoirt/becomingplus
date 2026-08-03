/**
 * Sketch & Guess — race-safe pairing (Phase 5). It lives in its own
 * `sketchGuessMatches` collection but joins the SAME shared couple pointer
 * (gameSessionPointers/{coupleId}:sketch_guess), so two simultaneous "Start"
 * taps converge on ONE match (the second joins the first). Models
 * findOrCreateSketchGuessMatch's transaction — including its join guard: only a
 * VALID, non-expired, non-completed match is joined.
 */
import { pointerDocId, POINTER_COLLECTION } from "../lib/gameSession/pairing";

const GT = "sketch_guess";

describe("sketch_guess pointer", () => {
  it("has its own stable pointer id, distinct from other games", () => {
    expect(pointerDocId("AAAA_BBBB", GT)).toBe("AAAA_BBBB:sketch_guess");
    expect(pointerDocId("AAAA_BBBB", GT)).not.toBe(pointerDocId("AAAA_BBBB", "partner_quiz"));
  });
});

// In-memory model of findOrCreateSketchGuessMatch: read pointer → maybe read match
// → JOIN (valid + not expired + not completed) or CREATE (write match + pointer).
const joinable = (m: any) => !!m && m.status !== "completed" && !m.expired;
function makeStore() {
  const docs = new Map<string, any>();
  let seq = 0;
  const findOrCreate = (coupleId: string) => {
    const pPath = `${POINTER_COLLECTION}/${pointerDocId(coupleId, GT)}`;
    const activeId = docs.get(pPath)?.activeSessionId ?? null;
    const m = activeId ? docs.get(`sketchGuessMatches/${activeId}`) ?? null : null;
    if (activeId && joinable(m)) return activeId as string;
    const id = `sg_${++seq}`;
    docs.set(`sketchGuessMatches/${id}`, { id, coupleId, status: "category_select" });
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
    expect([...docs.keys()].filter(k => k.startsWith("sketchGuessMatches/"))).toHaveLength(1);
  });

  it("different couples never share a match", () => {
    const { findOrCreate } = makeStore();
    expect(findOrCreate("AAAA_BBBB")).not.toBe(findOrCreate("CCCC_DDDD"));
  });

  it("a COMPLETED match is not joined — the next Start creates a fresh one", () => {
    const { docs, findOrCreate } = makeStore();
    const first = findOrCreate(COUPLE);
    docs.set(`sketchGuessMatches/${first}`, { ...docs.get(`sketchGuessMatches/${first}`), status: "completed" });
    const fresh = findOrCreate(COUPLE);
    expect(fresh).not.toBe(first);
    expect(docs.get(`${POINTER_COLLECTION}/${pointerDocId(COUPLE, GT)}`).activeSessionId).toBe(fresh);
  });

  it("an EXPIRED match is not joined — a fresh one is created", () => {
    const { docs, findOrCreate } = makeStore();
    const first = findOrCreate(COUPLE);
    docs.set(`sketchGuessMatches/${first}`, { ...docs.get(`sketchGuessMatches/${first}`), expired: true });
    expect(findOrCreate(COUPLE)).not.toBe(first);
  });
});

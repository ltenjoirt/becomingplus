/**
 * Ready Gate — the shared two-player start standard. Pure phase logic + the
 * transactional markReady (race-safe single countdown start).
 */
jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/trackedListeners", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snapOf = (path: string) => ({ exists: () => store.has(path), data: () => clone(store.get(path)), id: path });
  return {
    __store: store,
    __reset: () => { store.clear(); versions.clear(); },
    doc: (_db: any, col: string, id: string) => ({ path: `${col}/${id}` }),
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const reads = new Map<string, number>(); const writes: [string, any][] = [];
        const tx = {
          get: async (ref: any) => { reads.set(ref.path, versions.get(ref.path) || 0); return snapOf(ref.path); },
          update: (ref: any, patch: any) => writes.push([ref.path, patch]),
        };
        await fn(tx);
        let conflict = false;
        for (const [p, v] of reads) if ((versions.get(p) || 0) !== v) { conflict = true; break; }
        if (conflict) continue;
        for (const [p, patch] of writes) { store.set(p, { ...(store.get(p) || {}), ...clone(patch) }); versions.set(p, (versions.get(p) || 0) + 1); }
        return;
      }
    },
  };
});

import { allReady, applyReady, readyPhase, countdownRemaining, READY_COUNTDOWN_SECONDS } from "../lib/readyGate/model";
import { markReady } from "../lib/readyGate/service";
const tl = require("../lib/trackedListeners");

const A = "AAAA", B = "BBBB";
const secsAgo = (s: number) => new Date(Date.now() - s * 1000).toISOString();

describe("phase logic", () => {
  it("allReady only when every participant is present", () => {
    expect(allReady([A, B], [A])).toBe(false);
    expect(allReady([A, B], [A, B])).toBe(true);
    expect(allReady([], [])).toBe(false);
  });
  it("applyReady adds once", () => {
    expect(applyReady([], A)).toEqual([A]);
    expect(applyReady([A], A)).toEqual([A]);
  });
  it("waiting → countdown → active off the shared timestamp", () => {
    expect(readyPhase([A, B], [A], null)).toBe("waiting");         // not both ready
    expect(readyPhase([A, B], [A, B], null)).toBe("waiting");      // no countdown yet
    expect(readyPhase([A, B], [A, B], secsAgo(0))).toBe("countdown");
    expect(readyPhase([A, B], [A, B], secsAgo(READY_COUNTDOWN_SECONDS + 1))).toBe("active");
  });
  it("countdownRemaining counts down to 0", () => {
    expect(countdownRemaining(null)).toBe(READY_COUNTDOWN_SECONDS);
    expect(countdownRemaining(secsAgo(READY_COUNTDOWN_SECONDS + 2))).toBe(0);
  });
});

describe("markReady (authoritative, race-safe)", () => {
  beforeEach(() => tl.__reset());
  const seed = () => tl.__store.set("gameSessions/g1", { id: "g1", participantIds: [A, B], status: "in_progress" });

  it("records readiness and starts the countdown once both are ready", async () => {
    seed();
    expect((await markReady("g1", A)).ok).toBe(true);
    expect(tl.__store.get("gameSessions/g1").readyBy).toEqual([A]);
    expect(tl.__store.get("gameSessions/g1").countdownStartedAt).toBeUndefined(); // not both yet
    expect((await markReady("g1", B)).ok).toBe(true);
    expect(typeof tl.__store.get("gameSessions/g1").countdownStartedAt).toBe("string"); // both → countdown starts
  });

  it("two simultaneous readies → exactly one countdown start", async () => {
    seed();
    await Promise.all([markReady("g1", A), markReady("g1", B)]);
    const g = tl.__store.get("gameSessions/g1");
    expect(g.readyBy.sort()).toEqual([A, B]);
    expect(typeof g.countdownStartedAt).toBe("string");
  });

  it("rejects on a terminated session", async () => {
    tl.__store.set("gameSessions/g2", { id: "g2", participantIds: [A, B], status: "completed" });
    expect((await markReady("g2", A)).ok).toBe(false);
  });
});

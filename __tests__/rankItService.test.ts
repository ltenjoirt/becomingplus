/**
 * Rank It — Firestore service integration tests against an in-memory Firestore
 * fake with optimistic concurrency (per-doc version + transaction retry). Verifies
 * the full two-player flow, guards, race safety, and auto-completion after 3 rounds.
 */

jest.mock("../lib/firebase", () => ({ db: {} }));

jest.mock("../lib/trackedListeners", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  const listeners = new Map<string, Set<(snap: any) => void>>();
  const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snapOf = (path: string) => ({ exists: () => store.has(path), data: () => clone(store.get(path)), id: path });
  const emit = (path: string) => listeners.get(path)?.forEach(cb => cb(snapOf(path)));
  return {
    __reset: () => { store.clear(); versions.clear(); listeners.clear(); },
    __store: store,
    doc: (_db: any, col: string, id: string) => ({ path: `${col}/${id}` }),
    getDoc: async (ref: any) => snapOf(ref.path),
    setDoc: async (ref: any, val: any) => { store.set(ref.path, clone(val)); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); emit(ref.path); },
    updateDoc: async (ref: any, patch: any) => { store.set(ref.path, { ...(store.get(ref.path) || {}), ...clone(patch) }); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); emit(ref.path); },
    onSnapshot: (ref: any, next: (s: any) => void) => {
      const p = ref.path; if (!listeners.has(p)) listeners.set(p, new Set());
      listeners.get(p)!.add(next); next(snapOf(p)); return () => listeners.get(p)?.delete(next);
    },
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const reads = new Map<string, number>(); const writes: [string, any][] = [];
        const tx = {
          get: async (ref: any) => { reads.set(ref.path, versions.get(ref.path) || 0); return snapOf(ref.path); },
          update: (ref: any, patch: any) => writes.push([ref.path, patch]),
          set: (ref: any, val: any) => writes.push([ref.path, val]),
        };
        await fn(tx);
        let conflict = false;
        for (const [p, v] of reads) if ((versions.get(p) || 0) !== v) { conflict = true; break; }
        if (conflict) continue;
        for (const [p, patch] of writes) { store.set(p, { ...(store.get(p) || {}), ...clone(patch) }); versions.set(p, (versions.get(p) || 0) + 1); }
        writes.forEach(([p]) => emit(p));
        return;
      }
      throw new Error("tx-conflict");
    },
  };
});

import {
  createRankItSession, submitRankItRanking, advanceRankItRound,
  subscribeToRankItSession, ensureRankItInitialized, restoreRankItSession,
} from "../lib/rankIt/service";
import { getCurrentRound, isGameOver, deriveView } from "../lib/rankIt/model";
import { rankItCategoryById } from "../constants/rankItCategories";

const tl = require("../lib/trackedListeners");
const A = "AAAA", B = "BBBB", COUPLE = "AAAA_BBBB";

const state = (id: string) => tl.__store.get(`gameSessions/${id}`).rankIt;
const orderFor = (id: string) => {
  const r = getCurrentRound(state(id))!;
  return rankItCategoryById(r.categoryId)!.items.map(i => i.id);
};

beforeEach(() => tl.__reset());
const newGame = async () => (await createRankItSession({ myCode: A, partnerCode: B, coupleId: COUPLE }))!;

describe("create + round flow", () => {
  it("creates a 3-round session with 3 distinct categories", async () => {
    const id = await newGame();
    const st = state(id);
    expect(st.totalRounds).toBe(3);
    expect(st.categoryIds).toHaveLength(3);
    expect(new Set(st.categoryIds).size).toBe(3);
    expect(st.playerIds).toEqual([A, B]);
    expect(getCurrentRound(st)!.status).toBe("ranking");
  });

  it("reveals only after both submit; rejects invalid orders", async () => {
    const id = await newGame();
    expect((await submitRankItRanking(id, A, ["nope"])).ok).toBe(false); // invalid permutation
    expect((await submitRankItRanking(id, A, orderFor(id))).ok).toBe(true);
    expect((await submitRankItRanking(id, A, orderFor(id))).ok).toBe(false); // can't submit twice
    expect(getCurrentRound(state(id))!.status).toBe("ranking");           // partner not in yet
    expect((await submitRankItRanking(id, B, [...orderFor(id)].reverse())).ok).toBe(true);
    expect(getCurrentRound(state(id))!.status).toBe("revealed");
    expect(deriveView(state(id), A).state).toBe("reveal");
  });
});

describe("race safety", () => {
  it("two simultaneous submits by the same player → exactly one succeeds", async () => {
    const id = await newGame();
    const ord = orderFor(id);
    const [r1, r2] = await Promise.all([submitRankItRanking(id, A, ord), submitRankItRanking(id, A, ord)]);
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
  });

  it("two simultaneous advances → exactly one, one round created", async () => {
    const id = await newGame();
    await submitRankItRanking(id, A, orderFor(id));
    await submitRankItRanking(id, B, orderFor(id));
    const [r1, r2] = await Promise.all([advanceRankItRound(id, A), advanceRankItRound(id, B)]);
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    expect(state(id).currentRoundNumber).toBe(2);
  });
});

describe("fixed length (3 rounds)", () => {
  it("auto-completes after 3 rounds and blocks further play", async () => {
    const id = await newGame();
    for (let r = 1; r <= 3; r++) {
      await submitRankItRanking(id, A, orderFor(id));
      await submitRankItRanking(id, B, orderFor(id));
      expect((await advanceRankItRound(id, A)).ok).toBe(true);
    }
    const doc = tl.__store.get(`gameSessions/${id}`);
    expect(doc.status).toBe("completed");             // dropped from Continue Playing
    expect(isGameOver(doc.rankIt)).toBe(true);
    expect(doc.rankIt.rounds).toHaveLength(3);
    // No further submission possible.
    expect((await submitRankItRanking(id, A, orderFor(id))).ok).toBe(false);
  });
});

describe("subscribe + lazy init", () => {
  it("subscribe emits latest state", async () => {
    const id = await newGame();
    const seen: string[] = [];
    const unsub = subscribeToRankItSession(id, s => { if (s?.rankIt) seen.push(getCurrentRound(s.rankIt)!.status); });
    await submitRankItRanking(id, A, orderFor(id));
    unsub();
    expect(seen[0]).toBe("ranking");
  });

  it("initializes rankIt on a legacy session that lacks it", async () => {
    tl.__store.set("gameSessions/legacy", {
      id: "legacy", gameType: "rank_it", title: "Rank It", coupleId: COUPLE,
      createdBy: A, participantIds: [A, B], completedBy: [], status: "in_progress",
      createdAt: "t", questionIds: [], totalRounds: 0,
    });
    const restored = await restoreRankItSession("legacy");
    expect(restored?.rankIt).toBeTruthy();
    expect(restored!.rankIt!.categoryIds).toHaveLength(3);
  });
});

/**
 * Step Showdown — participant step sync (Phase 7). Verifies the security + safety
 * invariants: writes go only to the user's own participant doc, totals are
 * monotonic, the client total is never trusted (health path recomputes; manual
 * clamps), unknown/erroring/offline reads write nothing (never a 0), writes are
 * throttled, and non-syncable / expired / completed challenges are skipped.
 */
jest.mock("../lib/firebase", () => ({ db: {} }));

const mockGetSteps = jest.fn();
jest.mock("../lib/stepService", () => ({ getStepsForDateRange: (...a: any[]) => mockGetSteps(...a) }));

jest.mock("../lib/trackedListeners", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snapOf = (path: string) => ({ exists: () => store.has(path), data: () => clone(store.get(path)), id: path.split("/").pop() });
  return {
    __store: store,
    __reset: () => { store.clear(); versions.clear(); },
    collection: (_db: any, ...parts: string[]) => ({ path: parts.join("/"), _isColl: true }),
    doc: (a: any, ...parts: string[]) => ({ path: parts.join("/"), id: parts[parts.length - 1] }),
    onSnapshot: (refOrQuery: any, cb: any) => {
      const prefix = (refOrQuery?.path ?? "") + "/";
      const docs = [...store.keys()].filter(k => k.startsWith(prefix)).map(k => ({ data: () => clone(store.get(k)), id: k.split("/").pop() }));
      cb({ docs });
      return () => {};
    },
    serverTimestamp: () => "__ts__",
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      const reads = new Map<string, number>(); const writes: [string, any, boolean][] = [];
      const tx = {
        get: async (ref: any) => { reads.set(ref.path, versions.get(ref.path) || 0); return snapOf(ref.path); },
        set: (ref: any, val: any, opts?: any) => writes.push([ref.path, val, !!opts?.merge]),
        update: (ref: any, patch: any) => writes.push([ref.path, patch, true]),
      };
      await fn(tx);
      for (const [p, val, isPatch] of writes) {
        store.set(p, isPatch ? { ...(store.get(p) || {}), ...clone(val) } : clone(val));
        versions.set(p, (versions.get(p) || 0) + 1);
      }
    },
  };
});

import { syncMyStepTotal, submitManualStepTotal, listenToParticipants, __resetStepSyncThrottle } from "../lib/stepShowdown/sync";
import { StepChallenge } from "../lib/stepShowdown/model";
const tl = require("../lib/trackedListeners");

const COUPLE = "AAAA_BBBB", CID = "chal1";
const DAY = 86_400_000;
const pPath = (u: string) => `stepChallenges/${CID}/participants/${u}`;
const pdoc = (u: string) => tl.__store.get(pPath(u));

const challenge = (over: Partial<StepChallenge> = {}): StepChallenge => ({
  id: CID, coupleId: COUPLE, createdBy: "AAAA",
  participantIds: ["AAAA", "BBBB"], acceptedBy: ["AAAA", "BBBB"],
  name: "Step Showdown", mode: "seven_day", kind: "versus", durationPreset: "custom", durationMs: 7 * DAY,
  stepGoal: null, winnerRule: "highest_total",
  reward: null, consequence: null, wager: null,
  status: "active", startAtMs: 1_000_000, endAtMs: 1_000_000 + DAY, winnerId: null, ...over,
});

const okSteps = (n: number) => ({ ok: true, steps: n, from: "", to: "" });

beforeEach(() => { tl.__reset(); __resetStepSyncThrottle(); mockGetSteps.mockReset(); });

describe("syncMyStepTotal — health path", () => {
  it("writes ONLY the caller's own participant doc from the device Health read", async () => {
    mockGetSteps.mockResolvedValue(okSteps(4210));
    const r = await syncMyStepTotal(challenge(), "AAAA", { nowMs: 1 });
    expect(r).toMatchObject({ ok: true, steps: 4210 });
    expect(pdoc("AAAA")).toMatchObject({ userId: "AAAA", coupleId: COUPLE, challengeId: CID, steps: 4210, source: "health", windowStartMs: 1_000_000, windowEndMs: 1_000_000 + DAY });
    expect(pdoc("BBBB")).toBeUndefined();   // never touches partner's doc
  });

  it("never trusts the UI — it recomputes from the Health source (ignores any client number)", async () => {
    mockGetSteps.mockResolvedValue(okSteps(7777));
    await syncMyStepTotal(challenge(), "AAAA", { nowMs: 1 });
    expect(mockGetSteps).toHaveBeenCalledTimes(1);   // read came from Health, not the UI
    expect(pdoc("AAAA").steps).toBe(7777);
  });

  it("totals never decrease across syncs", async () => {
    mockGetSteps.mockResolvedValueOnce(okSteps(9000));
    await syncMyStepTotal(challenge(), "AAAA", { nowMs: 1 });
    mockGetSteps.mockResolvedValueOnce(okSteps(6000));   // Health momentarily lower
    const r = await syncMyStepTotal(challenge(), "AAAA", { force: true, nowMs: 2 });
    expect(r).toMatchObject({ ok: true, steps: 9000 });   // kept the higher total
    expect(pdoc("AAAA").steps).toBe(9000);
  });

  it("does NOT write on a failed/unknown/offline read (never fabricates 0)", async () => {
    for (const reason of ["no_permission", "unavailable", "no_data", "error"]) {
      tl.__reset(); __resetStepSyncThrottle();
      mockGetSteps.mockResolvedValue({ ok: false, reason });
      const r = await syncMyStepTotal(challenge(), "AAAA", { nowMs: 1 });
      expect(r).toEqual({ ok: true, skipped: true, reason });
      expect(pdoc("AAAA")).toBeUndefined();
    }
  });

  it("throttles rapid syncs, but force bypasses", async () => {
    mockGetSteps.mockResolvedValue(okSteps(1000));
    await syncMyStepTotal(challenge(), "AAAA", { nowMs: 1_000_000 });
    const throttled = await syncMyStepTotal(challenge(), "AAAA", { nowMs: 1_010_000 }); // +10s
    expect(throttled).toEqual({ ok: true, skipped: true, reason: "throttled" });
    expect(mockGetSteps).toHaveBeenCalledTimes(1);
    const forced = await syncMyStepTotal(challenge(), "AAAA", { nowMs: 1_010_500, force: true });
    expect(forced.ok).toBe(true);
    expect(mockGetSteps).toHaveBeenCalledTimes(2);
  });
});

describe("syncMyStepTotal — guards", () => {
  it("skips non-syncable statuses (pending / completed / expired)", async () => {
    mockGetSteps.mockResolvedValue(okSteps(5000));
    for (const status of ["pending", "completed", "expired_incomplete", "declined"] as const) {
      const r = await syncMyStepTotal(challenge({ status }), "AAAA", { nowMs: 1 });
      expect(r).toEqual({ ok: true, skipped: true, reason: "not_syncable" });
    }
    expect(mockGetSteps).not.toHaveBeenCalled();
  });

  it("skips when the window isn't set", async () => {
    const r = await syncMyStepTotal(challenge({ startAtMs: null, endAtMs: null }), "AAAA", { nowMs: 1 });
    expect(r).toEqual({ ok: true, skipped: true, reason: "no_window" });
  });

  it("rejects a non-participant", async () => {
    const r = await syncMyStepTotal(challenge(), "ZZZZ", { nowMs: 1 });
    expect(r).toEqual({ ok: false, reason: "not_participant" });
    expect(mockGetSteps).not.toHaveBeenCalled();
  });

  it("skips a null challenge", async () => {
    const r = await syncMyStepTotal(null, "AAAA", { nowMs: 1 });
    expect(r).toEqual({ ok: true, skipped: true, reason: "no_challenge" });
  });
});

describe("submitManualStepTotal — fallback, clamped + monotonic", () => {
  it("writes a manual total and marks the source", async () => {
    const r = await submitManualStepTotal(challenge(), "BBBB", 3200);
    expect(r).toMatchObject({ ok: true, steps: 3200 });
    expect(pdoc("BBBB")).toMatchObject({ steps: 3200, source: "manual", userId: "BBBB" });
  });
  it("clamps garbage and can't lower an existing total", async () => {
    await submitManualStepTotal(challenge(), "BBBB", 5000);
    const lower = await submitManualStepTotal(challenge(), "BBBB", 100);
    expect(lower).toMatchObject({ ok: true, steps: 5000 });   // monotonic
    const bad = await submitManualStepTotal(challenge(), "BBBB", NaN);
    expect(bad).toEqual({ ok: false, reason: "invalid_total" });
  });
});

describe("listenToParticipants", () => {
  it("returns both partners' docs keyed by userId", async () => {
    await submitManualStepTotal(challenge(), "AAAA", 1000);
    await submitManualStepTotal(challenge(), "BBBB", 2000);
    let got: any = null;
    const unsub = listenToParticipants(CID, m => { got = m; });
    expect(Object.keys(got).sort()).toEqual(["AAAA", "BBBB"]);
    expect(got.AAAA.steps).toBe(1000);
    expect(got.BBBB.steps).toBe(2000);
    unsub();
  });
});

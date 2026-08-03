/**
 * Step Showdown — Firestore service. Verifies a challenge is created pending with
 * the creator auto-accepted, that tracking only starts once BOTH accept (at which
 * point ONE shared window is written a single time), that acceptance is idempotent
 * and rejects non-participants, and that decline/cancel behave.
 */
jest.mock("../lib/firebase", () => ({ db: {} }));

jest.mock("../lib/trackedListeners", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  let idc = 0;
  const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snapOf = (path: string) => ({ exists: () => store.has(path), data: () => clone(store.get(path)), id: path.split("/").pop() });
  return {
    __store: store,
    __reset: () => { store.clear(); versions.clear(); idc = 0; },
    collection: (_db: any, ...parts: string[]) => ({ path: parts.join("/"), _isColl: true }),
    doc: (a: any, ...parts: string[]) => {
      if (a && a._isColl) { idc++; const id = `sc_${idc}`; return { path: `${a.path}/${id}`, id }; }
      return { path: parts.join("/"), id: parts[parts.length - 1] };
    },
    query: (...a: any[]) => ({ _q: a }),
    where: (...a: any[]) => ({ _w: a }),
    onSnapshot: () => () => {},
    serverTimestamp: () => "__ts__",
    setDoc: async (ref: any, val: any) => { store.set(ref.path, clone(val)); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); },
    deleteDoc: async (ref: any) => { store.delete(ref.path); },
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const reads = new Map<string, number>(); const writes: [string, any, string][] = [];
        const tx = {
          get: async (ref: any) => { reads.set(ref.path, versions.get(ref.path) || 0); return snapOf(ref.path); },
          set: (ref: any, val: any, opts?: any) => writes.push([ref.path, val, opts?.merge ? "merge" : "set"]),
          update: (ref: any, patch: any) => writes.push([ref.path, patch, "merge"]),
          delete: (ref: any) => writes.push([ref.path, null, "delete"]),
        };
        await fn(tx);
        let conflict = false;
        for (const [p, v] of reads) if ((versions.get(p) || 0) !== v) { conflict = true; break; }
        if (conflict) continue;
        for (const [p, val, kind] of writes) {
          if (kind === "delete") store.delete(p);
          else store.set(p, kind === "merge" ? { ...(store.get(p) || {}), ...clone(val) } : clone(val));
          versions.set(p, (versions.get(p) || 0) + 1);
        }
        return;
      }
    },
  };
});

import { createStepChallenge, acceptStepChallenge, declineStepChallenge, cancelStepChallenge, finalizeStepChallenge } from "../lib/stepShowdown/service";
import { CreateStepChallengeInput } from "../lib/stepShowdown/service";
import { StepChallenge } from "../lib/stepShowdown/model";
const tl = require("../lib/trackedListeners");

const COUPLE = "AAAA_BBBB";
const DAY = 86_400_000;
const rec = (id: string) => tl.__store.get(`stepChallenges/${id}`);

// Default: Seven-Day (versus, highest_total, non-fixed window → end = accept + 7d).
const WEEK = 7 * DAY;
const input = (over: Partial<CreateStepChallengeInput> = {}): CreateStepChallengeInput => ({
  coupleId: COUPLE, createdBy: "AAAA", partnerCode: "BBBB",
  mode: "seven_day", name: "Step Showdown",
  stepGoal: null, reward: null, consequence: null, wager: null, ...over,
});

beforeEach(() => tl.__reset());

describe("createStepChallenge", () => {
  it("creates a pending challenge with the creator auto-accepted and no window yet", async () => {
    const r = await createStepChallenge(input());
    expect(r.ok).toBe(true);
    const c = rec(r.id!);
    expect(c).toMatchObject({
      coupleId: COUPLE, createdBy: "AAAA",
      participantIds: ["AAAA", "BBBB"], acceptedBy: ["AAAA"],
      mode: "seven_day", kind: "versus", winnerRule: "highest_total",
      status: "pending", startAtMs: null, endAtMs: null,
    });
  });

  it("derives kind + winnerRule from the mode", async () => {
    const ftg = rec((await createStepChallenge(input({ mode: "first_to_goal", stepGoal: 10000 }))).id!);
    expect(ftg).toMatchObject({ mode: "first_to_goal", kind: "versus", winnerRule: "first_to_goal", stepGoal: 10000 });
    const coop = rec((await createStepChallenge(input({ mode: "walk_together", stepGoal: 40000 }))).id!);
    expect(coop).toMatchObject({ mode: "walk_together", kind: "coop", stepGoal: 40000 });
  });

  it("fixed-window mode (Weekend) stores the window at creation time", async () => {
    const start = 2_000_000_000_000, end = start + 3 * DAY;
    const c = rec((await createStepChallenge(input({ mode: "weekend", fixedStartMs: start, fixedEndMs: end }))).id!);
    expect(c).toMatchObject({ mode: "weekend", fixedWindow: true, startAtMs: start, endAtMs: end });
  });
});

describe("acceptStepChallenge", () => {
  it("does NOT start tracking until both accept", async () => {
    const { id } = await createStepChallenge(input());
    // creator accepting again → still pending, no window
    const r = await acceptStepChallenge(id!, "AAAA", 1000);
    expect(r.ok).toBe(true);
    expect(rec(id!).status).toBe("pending");
    expect(rec(id!).startAtMs).toBeNull();
  });

  it("activates once BOTH accept, writing ONE shared window", async () => {
    const { id } = await createStepChallenge(input());   // seven_day
    const NOW = 1_700_000_000_000;
    const r = await acceptStepChallenge(id!, "BBBB", NOW);
    expect(r.ok).toBe(true);
    const c = rec(id!);
    expect(c.status).toBe("active");
    expect(c.acceptedBy.sort()).toEqual(["AAAA", "BBBB"]);
    expect(c.startAtMs).toBe(NOW);
    expect(c.endAtMs).toBe(NOW + WEEK);   // seven-day window from acceptance
  });

  it("Most-Steps-Today ends at the next local midnight", async () => {
    const { id } = await createStepChallenge(input({ mode: "most_today" }));
    const NOW = new Date(2026, 7, 10, 14, 0, 0).getTime();
    await acceptStepChallenge(id!, "BBBB", NOW);
    const end = new Date(rec(id!).endAtMs);
    expect(end.getDate()).toBe(11); expect(end.getHours()).toBe(0);
  });

  it("fixed-window (Weekend) is NOT overwritten on acceptance", async () => {
    const start = 2_000_000_000_000, end = start + 3 * DAY;
    const { id } = await createStepChallenge(input({ mode: "weekend", fixedStartMs: start, fixedEndMs: end }));
    await acceptStepChallenge(id!, "BBBB", 1_500_000_000_000); // accept at a different time
    expect(rec(id!).status).toBe("active");
    expect(rec(id!).startAtMs).toBe(start);   // preserved
    expect(rec(id!).endAtMs).toBe(end);
  });

  it("is idempotent — accepting an already-active challenge preserves the window", async () => {
    const { id } = await createStepChallenge(input());
    const NOW = 1_700_000_000_000;
    await acceptStepChallenge(id!, "BBBB", NOW);
    const before = rec(id!);
    const r2 = await acceptStepChallenge(id!, "BBBB", NOW + 5000);
    expect(r2.ok).toBe(true);
    expect(rec(id!).startAtMs).toBe(before.startAtMs);   // window unchanged
    expect(rec(id!).endAtMs).toBe(before.endAtMs);
  });

  it("rejects a non-participant (a user can't join a couple's challenge)", async () => {
    const { id } = await createStepChallenge(input());
    const r = await acceptStepChallenge(id!, "ZZZZ", 1000);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("not_participant");
    expect(rec(id!).status).toBe("pending");
  });

  it("fails cleanly on a missing challenge", async () => {
    const r = await acceptStepChallenge("nope", "AAAA", 1000);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("missing");
  });
});

describe("declineStepChallenge / cancelStepChallenge", () => {
  it("decline marks the pending challenge declined", async () => {
    const { id } = await createStepChallenge(input());
    const r = await declineStepChallenge(id!, "BBBB");
    expect(r.ok).toBe(true);
    expect(rec(id!).status).toBe("declined");
  });

  it("the creator can cancel a pending challenge (record removed)", async () => {
    const { id } = await createStepChallenge(input());
    const r = await cancelStepChallenge(id!, "AAAA");
    expect(r.ok).toBe(true);
    expect(rec(id!)).toBeUndefined();
  });

  it("a non-creator cannot cancel", async () => {
    const { id } = await createStepChallenge(input());
    await cancelStepChallenge(id!, "BBBB");
    expect(rec(id!)).toBeDefined();   // still there
  });
});

describe("finalizeStepChallenge", () => {
  const NOW = 1_700_000_000_000;
  const histPath = (id: string) => `couples/${COUPLE}/stepShowdownHistory/${id}`;
  const seedParticipant = (id: string, code: string, steps: number) =>
    tl.__store.set(`stepChallenges/${id}/participants/${code}`, { userId: code, coupleId: COUPLE, challengeId: id, steps, source: "health", windowStartMs: NOW, windowEndMs: NOW + DAY });

  // Create → both accept → active, then seed each partner's synced total.
  const setupActive = async (a: number, b: number, over: Partial<CreateStepChallengeInput> = {}) => {
    const { id } = await createStepChallenge(input(over));
    await acceptStepChallenge(id!, "BBBB", NOW);   // activates, window = NOW..NOW+DAY
    seedParticipant(id!, "AAAA", a);
    seedParticipant(id!, "BBBB", b);
    return id!;
  };

  const AFTER = NOW + WEEK + 1; // past the seven-day window

  it("computes the winner from VERIFIED participant totals and completes", async () => {
    const id = await setupActive(9000, 6000);
    const r = await finalizeStepChallenge(rec(id) as StepChallenge, AFTER);
    expect(r).toMatchObject({ ok: true, winnerId: "AAAA" });
    const c = rec(id);
    expect(c.status).toBe("completed");
    expect(c.winnerId).toBe("AAAA");
    expect(c.finalTotals).toEqual({ AAAA: 9000, BBBB: 6000 });
  });

  it("writes the couple's history (mode, totals, combined) in the same transaction", async () => {
    const id = await setupActive(9000, 6000);
    await finalizeStepChallenge(rec(id) as StepChallenge, AFTER);
    const h = tl.__store.get(histPath(id));
    expect(h).toMatchObject({ id, coupleId: COUPLE, mode: "seven_day", kind: "versus", winnerId: "AAAA", totals: { AAAA: 9000, BBBB: 6000 }, combinedTotal: 15000, participantIds: ["AAAA", "BBBB"], status: "completed" });
  });

  it("is a tie when totals are equal", async () => {
    const id = await setupActive(7000, 7000);
    const r = await finalizeStepChallenge(rec(id) as StepChallenge, AFTER);
    expect(r.winnerId).toBe("tie");
    expect(rec(id).winnerId).toBe("tie");
  });

  it("treats a partner who never synced as 0 (challenge is over)", async () => {
    const { id } = await createStepChallenge(input());
    await acceptStepChallenge(id!, "BBBB", NOW);
    seedParticipant(id!, "AAAA", 4000);   // BBBB never synced
    const r = await finalizeStepChallenge(rec(id!) as StepChallenge, AFTER);
    expect(r.winnerId).toBe("AAAA");
    expect(rec(id!).finalTotals).toEqual({ AAAA: 4000, BBBB: 0 });
  });

  it("does NOT finalize before the end time (no goal reached)", async () => {
    const id = await setupActive(9000, 6000);
    const r = await finalizeStepChallenge(rec(id) as StepChallenge, NOW + 1000); // well before end
    expect(rec(id).status).toBe("active");
    expect(rec(id).winnerId).toBeNull();
  });

  it("is idempotent — a second finalize preserves the result", async () => {
    const id = await setupActive(9000, 6000);
    await finalizeStepChallenge(rec(id) as StepChallenge, AFTER);
    const before = rec(id);
    const r2 = await finalizeStepChallenge(before as StepChallenge, AFTER + 5000);
    expect(r2).toMatchObject({ ok: true, winnerId: "AAAA" });
    expect(rec(id).status).toBe("completed");
    expect(rec(id).finalTotals).toEqual({ AAAA: 9000, BBBB: 6000 });
  });

  it("First to Goal finishes EARLY when someone reaches the goal (before time)", async () => {
    const id = await setupActive(10500, 12000, { mode: "first_to_goal", stepGoal: 10000 });
    const r = await finalizeStepChallenge(rec(id) as StepChallenge, NOW + 1000); // still within window
    // both cleared the goal → tie-break by total → BBBB
    expect(r.winnerId).toBe("BBBB");
    expect(rec(id).status).toBe("completed");
  });

  it("First to Goal does NOT finish while both are below the goal", async () => {
    const id = await setupActive(3000, 4000, { mode: "first_to_goal", stepGoal: 10000 });
    await finalizeStepChallenge(rec(id) as StepChallenge, NOW + 1000);
    expect(rec(id).status).toBe("active");
  });

  it("Walk Together: no winner, combined total, teamwork completion", async () => {
    const id = await setupActive(24000, 20000, { mode: "walk_together", stepGoal: 40000 });
    const r = await finalizeStepChallenge(rec(id) as StepChallenge, NOW + 1000); // combined 44k ≥ 40k → early
    expect(r.winnerId).toBeNull();
    const c = rec(id);
    expect(c.status).toBe("completed");
    expect(c.winnerId).toBeNull();
    const h = tl.__store.get(histPath(id));
    expect(h).toMatchObject({ kind: "coop", winnerId: null, teamComplete: true, combinedTotal: 44000 });
  });

  it("Walk Together does NOT finish while combined is below the goal", async () => {
    const id = await setupActive(10000, 10000, { mode: "walk_together", stepGoal: 40000 });
    await finalizeStepChallenge(rec(id) as StepChallenge, NOW + 1000);
    expect(rec(id).status).toBe("active");
  });
});

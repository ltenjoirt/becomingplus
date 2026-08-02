/**
 * Debt Payoff — Phase 2 service: transactional Mark Paid / Add Extra Payment /
 * Recalculate on the shared couple plan doc.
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
    doc: (_db: any, ...parts: string[]) => ({ path: parts.join("/") }),
    setDoc: async (ref: any, val: any) => { store.set(ref.path, clone(val)); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); },
    onSnapshot: () => () => {},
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
jest.mock("firebase/firestore", () => ({ getDoc: async () => ({ exists: () => false }) }));

import { markDebtPaid, addExtraPayment, recalcDebtPlan, setDebtStrategy } from "../lib/debtPayoff/service";
const tl = require("../lib/trackedListeners");

const C = "AAAA_BBBB";
const path = `couples/${C}/debtPayoff/plan`;
const plan = () => tl.__store.get(path);
const seed = () => tl.__store.set(path, {
  strategy: "snowball", monthlyIncome: 5000, monthlyBills: 3500,
  debts: [
    { id: "a", name: "A", balance: 800,   interestRate: 22, minPayment: 25 },
    { id: "b", name: "B", balance: 2000,  interestRate: 18, minPayment: 60 },
    { id: "c", name: "C", balance: 12000, interestRate: 6,  minPayment: 250 },
  ],
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
});
const debt = (id: string) => plan().debts.find((d: any) => d.id === id);

beforeEach(() => { tl.__reset(); seed(); });

describe("markDebtPaid", () => {
  it("zeroes the balance, flags paid, and reports it newly cleared once", async () => {
    const r = await markDebtPaid(C, "a");
    expect(r).toEqual({ ok: true, cleared: true });
    expect(debt("a").balance).toBe(0);
    expect(debt("a").paidOff).toBe(true);
    // marking again is not a new clear
    expect((await markDebtPaid(C, "a")).cleared).toBe(false);
  });
});

describe("addExtraPayment", () => {
  it("reduces the balance without clearing when there's still a balance", async () => {
    const r = await addExtraPayment(C, "c", 500);
    expect(r).toEqual({ ok: true, cleared: false });
    expect(debt("c").balance).toBe(11500);
    expect(debt("c").paidOff).toBeFalsy();
  });
  it("clears the debt when the payment covers the whole balance", async () => {
    const r = await addExtraPayment(C, "b", 5000);
    expect(r.cleared).toBe(true);
    expect(debt("b").balance).toBe(0);
    expect(debt("b").paidOff).toBe(true);
  });
  it("never drives the balance negative", async () => {
    await addExtraPayment(C, "a", 999999);
    expect(debt("a").balance).toBe(0);
  });
});

describe("payment history (Phase 3)", () => {
  it("logs a payoff record when a debt is marked paid", async () => {
    await markDebtPaid(C, "a");
    const p = plan().payments;
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ debtId: "a", debtName: "A", amount: 800, kind: "paid_off" });
  });
  it("logs an extra-payment record with the applied amount", async () => {
    await addExtraPayment(C, "c", 500);
    const p = plan().payments;
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ debtId: "c", amount: 500, kind: "extra" });
  });
  it("accumulates multiple payments newest-last", async () => {
    await addExtraPayment(C, "b", 100);
    await markDebtPaid(C, "b");
    expect(plan().payments).toHaveLength(2);
    expect(plan().payments[1].kind).toBe("paid_off");
  });
});

describe("setDebtStrategy (Phase 3)", () => {
  it("switches the strategy", async () => {
    expect(plan().strategy).toBe("snowball");
    expect(await setDebtStrategy(C, "avalanche")).toBe(true);
    expect(plan().strategy).toBe("avalanche");
  });
});

describe("recalcDebtPlan", () => {
  it("backfills each debt's starting balance and touches updatedAt", async () => {
    const before = plan().updatedAt;
    expect(await recalcDebtPlan(C)).toBe(true);
    expect(debt("a").startingBalance).toBe(800);
    expect(debt("c").startingBalance).toBe(12000);
    expect(plan().updatedAt).not.toBe(before);
  });
});

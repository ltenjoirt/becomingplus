import { useEffect, useState } from "react";
import { doc, setDoc, onSnapshot, runTransaction } from "../trackedListeners";
import { getDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { Debt, DebtPlan, DebtStrategy, Payment } from "./model";
import { startBalance } from "./model";

const genId = () => `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

// ── Debt Payoff — Firestore layer (Phase 1) ───────────────────────────────────
// One shared plan doc per couple at couples/{coupleId}/debtPayoff/plan, so BOTH
// partners always see and edit the same plan. Covered by the existing couple-
// member wildcard rule (couples/{coupleId}/{document=**}) — no new rule needed.
// ──────────────────────────────────────────────────────────────────────────────

function planRef(coupleId: string) {
  return doc(db, "couples", coupleId, "debtPayoff", "plan");
}

export async function saveDebtPlan(coupleId: string, plan: DebtPlan): Promise<boolean> {
  if (!coupleId) return false;
  try {
    await setDoc(planRef(coupleId), { ...plan, updatedAt: new Date().toISOString() });
    return true;
  } catch { return false; }
}

export async function loadDebtPlan(coupleId: string): Promise<DebtPlan | null> {
  if (!coupleId) return null;
  const snap = await getDoc(planRef(coupleId)).catch(() => null);
  return snap?.exists() ? (snap.data() as DebtPlan) : null;
}

// ── Phase 2 — tracking mutations (transactional, so both partners stay consistent)

// Apply an update to one debt inside the shared plan, race-safe. Also appends a
// payment record (Phase 3 history) from the amount actually applied. Returns
// whether the debt became newly cleared (for the payoff celebration).
async function mutateDebt(
  coupleId: string, debtId: string,
  apply: (d: Debt) => Debt,
  paymentKind: Payment["kind"],
): Promise<{ ok: boolean; cleared: boolean }> {
  if (!coupleId) return { ok: false, cleared: false };
  try {
    let cleared = false;
    await runTransaction(db, async tx => {
      const ref = planRef(coupleId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const plan = snap.data() as DebtPlan;
      let applied = 0, name = "";
      const debts = (plan.debts ?? []).map(d => {
        if (d.id !== debtId) return d;
        const prevBal = d.balance || 0;
        const wasPaid = !!d.paidOff || prevBal <= 0;
        const next = apply({ ...d, startingBalance: startBalance(d) });
        applied = Math.max(0, Math.round((prevBal - (next.balance || 0)) * 100) / 100);
        name = d.name;
        cleared = !wasPaid && (!!next.paidOff || (next.balance || 0) <= 0);
        return next;
      });
      const patch: any = { debts, updatedAt: new Date().toISOString() };
      if (applied > 0) {
        const payment: Payment = { id: genId(), debtId, debtName: name, amount: applied, at: new Date().toISOString(), kind: paymentKind };
        patch.payments = [...(plan.payments ?? []), payment];
      }
      tx.update(ref, patch);
    });
    return { ok: true, cleared };
  } catch { return { ok: false, cleared: false }; }
}

// Mark a debt fully paid off (balance → 0).
export function markDebtPaid(coupleId: string, debtId: string) {
  return mutateDebt(coupleId, debtId, d => ({ ...d, balance: 0, paidOff: true }), "paid_off");
}

// Put an extra payment toward a debt; it clears if this brings it to zero.
export function addExtraPayment(coupleId: string, debtId: string, amount: number) {
  return mutateDebt(coupleId, debtId, d => {
    const nextBal = Math.max(0, Math.round(((d.balance || 0) - (amount || 0)) * 100) / 100);
    return { ...d, balance: nextBal, paidOff: nextBal <= 0 ? true : d.paidOff };
  }, "extra");
}

// Switch strategies anytime (Snowball ⇄ Avalanche). Race-safe.
export async function setDebtStrategy(coupleId: string, strategy: DebtStrategy): Promise<boolean> {
  if (!coupleId) return false;
  try {
    await runTransaction(db, async tx => {
      const ref = planRef(coupleId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      tx.update(ref, { strategy, updatedAt: new Date().toISOString() });
    });
    return true;
  } catch { return false; }
}

// Recalculate: re-normalize the plan (ensure every debt has a starting baseline)
// and stamp updatedAt so both partners' projections refresh from the same doc.
export async function recalcDebtPlan(coupleId: string): Promise<boolean> {
  if (!coupleId) return false;
  try {
    await runTransaction(db, async tx => {
      const ref = planRef(coupleId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const plan = snap.data() as DebtPlan;
      const debts = (plan.debts ?? []).map(d => ({ ...d, startingBalance: startBalance(d), paidOff: !!d.paidOff || (d.balance || 0) <= 0 }));
      tx.update(ref, { debts, updatedAt: new Date().toISOString() });
    });
    return true;
  } catch { return false; }
}

// Live listener — both partners stay in sync as either edits/regenerates the plan.
export function useDebtPlan(coupleId: string | null): { plan: DebtPlan | null; loading: boolean } {
  const [plan, setPlan] = useState<DebtPlan | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!coupleId) { setPlan(null); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        planRef(coupleId),
        snap => { setPlan(snap.exists() ? (snap.data() as DebtPlan) : null); setLoading(false); },
        () => setLoading(false),
      );
    } catch { setLoading(false); }
    return () => unsub?.();
  }, [coupleId]);
  return { plan, loading };
}

// ── Debt Payoff — pure model (Phase 1) ────────────────────────────────────────
// No Firestore, no UI. Just the debt data shape and the math: payoff ordering
// (Snowball vs Avalanche), household cash flow, and the per-debt plan rows with a
// suggested extra payment. Kept pure so the calculations are fully unit-testable.
// (Charts / projections beyond payoff order are intentionally NOT here in Phase 1.)
// ──────────────────────────────────────────────────────────────────────────────

export type DebtStrategy = "snowball" | "avalanche";

export type Debt = {
  id:              string;
  name:            string;
  balance:         number;   // current balance owed (drops as payments are made — Phase 2)
  interestRate:    number;   // APR, as a percentage (e.g. 19.99)
  minPayment:      number;   // minimum monthly payment
  startingBalance?: number;  // balance when the plan began — baseline for progress (Phase 2)
  paidOff?:        boolean;  // marked paid / balance reached zero (Phase 2)
};

export type Bill = { id: string; name: string; amount: number };
export type Payment = { id: string; debtId: string; debtName: string; amount: number; at: string; kind: "extra" | "paid_off" };

export type DebtPlan = {
  strategy:      DebtStrategy;
  monthlyIncome: number;
  monthlyBills:  number;         // kept in sync with the sum of `bills` when itemized
  bills?:        Bill[];         // Phase 3 — itemized bills (falls back to monthlyBills total)
  debts:         Debt[];
  payments?:     Payment[];      // Phase 3 — every extra payment / payoff, newest last
  createdAt:     string;
  updatedAt:     string;
};

export type DebtPlanRow = {
  debt:           Debt;
  minPayment:     number;
  suggestedExtra: number;   // extra to throw at THIS debt this month (0 for all but the target)
};

const round2 = (n: number) => Math.round((n || 0) * 100) / 100;

// The order debts get attacked in. Snowball = smallest balance first (momentum);
// Avalanche = highest interest rate first (least interest paid). Ties break by the
// other dimension, then name, so the order is stable/deterministic.
export function payoffOrder(debts: Debt[], strategy: DebtStrategy): Debt[] {
  const arr = [...(debts ?? [])];
  arr.sort((a, b) => {
    if (strategy === "snowball") {
      return (a.balance - b.balance) || (b.interestRate - a.interestRate) || a.name.localeCompare(b.name);
    }
    return (b.interestRate - a.interestRate) || (a.balance - b.balance) || a.name.localeCompare(b.name);
  });
  return arr;
}

export function totalDebt(debts: Debt[]): number {
  return round2((debts ?? []).reduce((s, d) => s + (d.balance || 0), 0));
}

export function totalMinPayments(debts: Debt[]): number {
  return round2((debts ?? []).reduce((s, d) => s + (d.minPayment || 0), 0));
}

// What's left each month after bills and every debt's minimum payment. This is
// the money available to accelerate payoff (can be negative → budget is tight).
export function remainingCashFlow(monthlyIncome: number, monthlyBills: number, debts: Debt[]): number {
  return round2((monthlyIncome || 0) - (monthlyBills || 0) - totalMinPayments(debts));
}

// The per-debt plan: every debt keeps its minimum, and ALL remaining cash flow is
// suggested toward the first debt in the payoff order (the "target"). Extra is
// never negative — if cash flow is tight, the suggested extra is simply $0.
export function buildPlanRows(plan: Pick<DebtPlan, "strategy" | "monthlyIncome" | "monthlyBills" | "debts">): DebtPlanRow[] {
  const ordered = payoffOrder(plan.debts, plan.strategy);
  const extra = Math.max(0, remainingCashFlow(plan.monthlyIncome, plan.monthlyBills, plan.debts));
  return ordered.map((debt, i) => ({
    debt,
    minPayment: round2(debt.minPayment || 0),
    suggestedExtra: i === 0 ? round2(extra) : 0,
  }));
}

// A debt is complete enough to include in the plan.
export function isValidDebt(d: Partial<Debt>): boolean {
  return !!d && !!(d.name && d.name.trim()) && (d.balance ?? 0) > 0 && (d.minPayment ?? 0) >= 0 && (d.interestRate ?? 0) >= 0;
}

export function newDebt(id: string): Debt {
  return { id, name: "", balance: 0, interestRate: 0, minPayment: 0, startingBalance: 0, paidOff: false };
}

// ── Phase 2 — progress + payoff projection ────────────────────────────────────

// A debt's original balance (for the progress baseline). Falls back to the
// current balance for Phase-1 plans that predate `startingBalance`.
export function startBalance(d: Debt): number {
  return (d.startingBalance && d.startingBalance > 0 ? d.startingBalance : d.balance) || 0;
}
export function isPaid(d: Debt): boolean {
  return !!d.paidOff || (d.balance || 0) <= 0;
}
export function unpaidDebts(debts: Debt[]): Debt[] {
  return (debts ?? []).filter(d => !isPaid(d));
}

export function totalRemaining(debts: Debt[]): number {
  return round2(unpaidDebts(debts).reduce((s, d) => s + (d.balance || 0), 0));
}
export function totalStarting(debts: Debt[]): number {
  return round2((debts ?? []).reduce((s, d) => s + startBalance(d), 0));
}
export function amountPaidOff(debts: Debt[]): number {
  return round2(Math.max(0, totalStarting(debts) - totalRemaining(debts)));
}
export function progressFraction(debts: Debt[]): number {
  const t = totalStarting(debts);
  return t > 0 ? Math.max(0, Math.min(1, amountPaidOff(debts) / t)) : 0;
}
// The debt currently being attacked — first UNPAID debt in the payoff order.
export function currentTarget(plan: Pick<DebtPlan, "strategy" | "debts">): Debt | null {
  return payoffOrder(unpaidDebts(plan.debts), plan.strategy)[0] ?? null;
}
// Itemized bills total → falls back to the single monthlyBills total (Phase 1/2
// plans, or before the couple itemizes).
export function effectiveMonthlyBills(plan: Pick<DebtPlan, "monthlyBills" | "bills">): number {
  if (plan.bills && plan.bills.length) return round2(plan.bills.reduce((s, b) => s + (b.amount || 0), 0));
  return round2(plan.monthlyBills || 0);
}

// Total money available to put toward debt each month (income minus bills).
export function monthlyDebtBudget(plan: Pick<DebtPlan, "monthlyIncome" | "monthlyBills" | "bills">): number {
  return Math.max(0, round2((plan.monthlyIncome || 0) - effectiveMonthlyBills(plan)));
}

export function newBill(id: string): Bill {
  return { id, name: "", amount: 0 };
}
export function isValidBill(b: Partial<Bill>): boolean {
  return !!b && !!(b.name && b.name.trim()) && (b.amount ?? 0) > 0;
}

export type PayoffSim = {
  months: number | null;                                     // months to debt-free (0 = already; null = can't estimate)
  totalInterest: number;                                     // total interest paid over the payoff
  schedule: { debtId: string; debtName: string; month: number }[]; // month each debt is projected to clear
};

// Simulate the plan month-by-month (accrue interest → pay minimums in payoff order
// → throw everything left at the target, rolling as debts clear). Returns months
// to debt-free, total interest paid, and the per-debt payoff schedule. Pure +
// deterministic (no dates). months = 0 if already clear; null if the monthly
// budget can't outrun the interest.
export function simulatePayoff(
  plan: Pick<DebtPlan, "strategy" | "monthlyIncome" | "monthlyBills" | "bills" | "debts">, maxMonths = 1200,
): PayoffSim {
  let items = unpaidDebts(plan.debts).map(d => ({ id: d.id, name: d.name, bal: d.balance || 0, apr: d.interestRate || 0, min: d.minPayment || 0 }));
  const schedule: PayoffSim["schedule"] = [];
  if (items.length === 0) return { months: 0, totalInterest: 0, schedule };
  const budget = monthlyDebtBudget(plan);
  if (budget <= 0) return { months: null, totalInterest: 0, schedule };
  let totalInterest = 0;
  const order = (arr: typeof items) => {
    const a = [...arr];
    a.sort((x, y) => plan.strategy === "snowball" ? (x.bal - y.bal) : (y.apr - x.apr));
    return a;
  };
  for (let m = 1; m <= maxMonths; m++) {
    for (const it of items) { const interest = round2(it.bal * (it.apr / 1200)); it.bal = round2(it.bal + interest); totalInterest = round2(totalInterest + interest); }
    const ordered = order(items);
    let pool = budget;
    for (const it of ordered) { const pay = Math.min(it.bal, it.min, Math.max(0, pool)); it.bal = round2(it.bal - pay); pool = round2(pool - pay); } // minimums
    for (const it of ordered) { if (pool <= 0) break; const pay = Math.min(it.bal, pool); it.bal = round2(it.bal - pay); pool = round2(pool - pay); } // extra, rolling
    for (const it of items) if (it.bal <= 0.005) schedule.push({ debtId: it.id, debtName: it.name, month: m });
    items = items.filter(it => it.bal > 0.005);
    if (items.length === 0) return { months: m, totalInterest, schedule };
  }
  return { months: null, totalInterest, schedule };
}

// Months to debt-free (thin wrapper around the full simulation).
export function simulateMonthsToDebtFree(
  plan: Pick<DebtPlan, "strategy" | "monthlyIncome" | "monthlyBills" | "bills" | "debts">, maxMonths = 1200,
): number | null {
  return simulatePayoff(plan, maxMonths).months;
}

// Run BOTH strategies on the same debts/budget so the couple can compare payoff
// time and total interest side by side.
export function compareStrategies(plan: Pick<DebtPlan, "monthlyIncome" | "monthlyBills" | "bills" | "debts">): { snowball: PayoffSim; avalanche: PayoffSim } {
  return {
    snowball: simulatePayoff({ ...plan, strategy: "snowball" }),
    avalanche: simulatePayoff({ ...plan, strategy: "avalanche" }),
  };
}

// ── Phase 4 — "Found Money" ───────────────────────────────────────────────────
export type FoundMoneyImpact = {
  amount:           number;
  target:           Debt | null;   // the debt the windfall goes toward (current target)
  applied:          number;        // how much of it actually lands (capped at the balance)
  clearsTarget:     boolean;       // does it fully pay off that debt?
  baselineMonths:   number | null;
  newMonths:        number | null;
  monthsSaved:      number | null; // null if either projection is unavailable
  baselineInterest: number;
  newInterest:      number;
  interestSaved:    number | null;
};

// What happens if the couple throws a one-time `amount` at their current target
// debt right now: the new payoff timeline, months saved, and interest saved
// (vs. not applying it). A windfall is an immediate balance reduction, then the
// same monthly plan continues.
export function foundMoneyImpact(
  plan: Pick<DebtPlan, "strategy" | "monthlyIncome" | "monthlyBills" | "bills" | "debts">, amount: number,
): FoundMoneyImpact {
  const target = currentTarget(plan);
  const base = simulatePayoff(plan);
  const blank: FoundMoneyImpact = {
    amount, target, applied: 0, clearsTarget: false,
    baselineMonths: base.months, newMonths: base.months, monthsSaved: 0,
    baselineInterest: base.totalInterest, newInterest: base.totalInterest, interestSaved: 0,
  };
  if (!target || amount <= 0) return blank;

  const applied = Math.min(amount, target.balance);
  const nextDebts = plan.debts.map(d => {
    if (d.id !== target.id) return d;
    const nextBal = Math.max(0, round2((d.balance || 0) - amount));
    return { ...d, balance: nextBal, paidOff: nextBal <= 0 ? true : d.paidOff };
  });
  const after = simulatePayoff({ ...plan, debts: nextDebts });
  const bothKnown = base.months != null && after.months != null;
  return {
    amount, target, applied, clearsTarget: applied >= (target.balance || 0),
    baselineMonths: base.months, newMonths: after.months,
    monthsSaved: bothKnown ? Math.max(0, (base.months as number) - (after.months as number)) : null,
    baselineInterest: base.totalInterest, newInterest: after.totalInterest,
    interestSaved: bothKnown ? Math.max(0, round2(base.totalInterest - after.totalInterest)) : null,
  };
}

// Add `months` to a date → an ISO date (for the estimated debt-free date).
export function addMonthsIso(months: number, fromMs: number): string {
  const d = new Date(fromMs);
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}

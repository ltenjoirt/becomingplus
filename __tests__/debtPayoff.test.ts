/**
 * Debt Payoff — Phase 1 math: payoff ordering (Snowball vs Avalanche), household
 * cash flow, and per-debt plan rows with the suggested extra payment.
 */
import {
  payoffOrder, totalDebt, totalMinPayments, remainingCashFlow, buildPlanRows, isValidDebt, Debt,
  totalRemaining, totalStarting, amountPaidOff, progressFraction, currentTarget, isPaid,
  unpaidDebts, simulateMonthsToDebtFree, monthlyDebtBudget,
  effectiveMonthlyBills, isValidBill, simulatePayoff, compareStrategies, foundMoneyImpact,
} from "../lib/debtPayoff/model";

const debts: Debt[] = [
  { id: "a", name: "Visa",       balance: 3000,  interestRate: 22, minPayment: 60 },
  { id: "b", name: "Car loan",   balance: 12000, interestRate: 6,  minPayment: 250 },
  { id: "c", name: "Store card", balance: 800,   interestRate: 26, minPayment: 25 },
];

describe("payoff order", () => {
  it("snowball = smallest balance first", () => {
    expect(payoffOrder(debts, "snowball").map(d => d.id)).toEqual(["c", "a", "b"]);
  });
  it("avalanche = highest interest first", () => {
    expect(payoffOrder(debts, "avalanche").map(d => d.id)).toEqual(["c", "a", "b"]);
  });
  it("avalanche differs from snowball when balances and rates disagree", () => {
    const d: Debt[] = [
      { id: "x", name: "X", balance: 500, interestRate: 5,  minPayment: 20 },  // smallest balance, lowest rate
      { id: "y", name: "Y", balance: 9000, interestRate: 24, minPayment: 100 }, // biggest balance, highest rate
    ];
    expect(payoffOrder(d, "snowball").map(v => v.id)).toEqual(["x", "y"]);
    expect(payoffOrder(d, "avalanche").map(v => v.id)).toEqual(["y", "x"]);
  });
  it("does not mutate the input array", () => {
    const copy = [...debts];
    payoffOrder(debts, "snowball");
    expect(debts).toEqual(copy);
  });
});

describe("cash flow", () => {
  it("totals debt and minimum payments", () => {
    expect(totalDebt(debts)).toBe(15800);
    expect(totalMinPayments(debts)).toBe(335);
  });
  it("remaining = income − bills − minimums", () => {
    expect(remainingCashFlow(5000, 3500, debts)).toBe(1165);
    expect(remainingCashFlow(3000, 3000, debts)).toBe(-335); // tight budget → negative
  });
});

describe("plan rows", () => {
  it("puts ALL the extra on the first debt in the order; others get $0 extra", () => {
    const rows = buildPlanRows({ strategy: "snowball", monthlyIncome: 5000, monthlyBills: 3500, debts });
    expect(rows.map(r => r.debt.id)).toEqual(["c", "a", "b"]);
    expect(rows[0].suggestedExtra).toBe(1165);
    expect(rows[1].suggestedExtra).toBe(0);
    expect(rows[2].suggestedExtra).toBe(0);
    expect(rows.map(r => r.minPayment)).toEqual([25, 60, 250]);
  });
  it("never suggests a negative extra when cash flow is tight", () => {
    const rows = buildPlanRows({ strategy: "avalanche", monthlyIncome: 3000, monthlyBills: 3000, debts });
    expect(rows[0].suggestedExtra).toBe(0);
  });
  it("targets the right debt per strategy", () => {
    const two: Debt[] = [
      { id: "x", name: "X", balance: 500, interestRate: 5, minPayment: 20 },
      { id: "y", name: "Y", balance: 9000, interestRate: 24, minPayment: 100 },
    ];
    expect(buildPlanRows({ strategy: "snowball", monthlyIncome: 4000, monthlyBills: 3000, debts: two })[0].debt.id).toBe("x");
    expect(buildPlanRows({ strategy: "avalanche", monthlyIncome: 4000, monthlyBills: 3000, debts: two })[0].debt.id).toBe("y");
  });
});

// ── Phase 2 — progress + projection ───────────────────────────────────────────
describe("progress tracking", () => {
  const tracked: Debt[] = [
    { id: "a", name: "A", balance: 0,     interestRate: 20, minPayment: 25,  startingBalance: 800,   paidOff: true },
    { id: "b", name: "B", balance: 2000,  interestRate: 18, minPayment: 60,  startingBalance: 3000 },
    { id: "c", name: "C", balance: 12000, interestRate: 6,  minPayment: 250, startingBalance: 12000 },
  ];
  it("counts remaining, starting, and amount paid off", () => {
    expect(isPaid(tracked[0])).toBe(true);
    expect(unpaidDebts(tracked).map(d => d.id)).toEqual(["b", "c"]);
    expect(totalStarting(tracked)).toBe(15800);
    expect(totalRemaining(tracked)).toBe(14000);
    expect(amountPaidOff(tracked)).toBe(1800);
    expect(progressFraction(tracked)).toBeCloseTo(1800 / 15800, 4);
  });
  it("the current target skips paid debts", () => {
    expect(currentTarget({ strategy: "snowball", debts: tracked })!.id).toBe("b");   // smallest unpaid balance
    expect(currentTarget({ strategy: "avalanche", debts: tracked })!.id).toBe("b");  // highest unpaid interest
  });
  it("progress is 100% when everything is paid", () => {
    const done: Debt[] = tracked.map(d => ({ ...d, balance: 0, paidOff: true }));
    expect(progressFraction(done)).toBe(1);
    expect(unpaidDebts(done)).toHaveLength(0);
  });
});

describe("payoff projection (months to debt-free)", () => {
  const plan = (debts: Debt[], income: number, bills: number, strategy: "snowball" | "avalanche" = "snowball") =>
    ({ strategy, monthlyIncome: income, monthlyBills: bills, debts });

  it("returns 0 when there's nothing left to pay", () => {
    expect(simulateMonthsToDebtFree(plan([{ id: "a", name: "A", balance: 0, interestRate: 0, minPayment: 0, paidOff: true }], 4000, 3000))).toBe(0);
  });
  it("pays off a 0% debt in one month when the budget covers it", () => {
    expect(monthlyDebtBudget({ monthlyIncome: 1100, monthlyBills: 100 })).toBe(1000);
    expect(simulateMonthsToDebtFree(plan([{ id: "a", name: "A", balance: 1000, interestRate: 0, minPayment: 0 }], 1100, 100))).toBe(1);
  });
  it("returns null when the budget can't outrun the interest", () => {
    expect(simulateMonthsToDebtFree(plan([{ id: "a", name: "A", balance: 1000, interestRate: 100, minPayment: 10 }], 150, 100))).toBeNull();
  });
  it("returns null when there's no money for debt", () => {
    expect(simulateMonthsToDebtFree(plan([{ id: "a", name: "A", balance: 500, interestRate: 10, minPayment: 20 }], 1000, 1000))).toBeNull();
  });
  it("gives a finite, sensible payoff for a normal plan", () => {
    const debts: Debt[] = [
      { id: "a", name: "Card", balance: 2000, interestRate: 20, minPayment: 50 },
      { id: "b", name: "Loan", balance: 4000, interestRate: 8,  minPayment: 100 },
    ];
    const months = simulateMonthsToDebtFree(plan(debts, 4000, 3200)); // $800/mo toward $6000
    expect(months).not.toBeNull();
    expect(months!).toBeGreaterThan(6);
    expect(months!).toBeLessThan(12);
  });
});

// ── Phase 3 — itemized bills, richer sim, strategy compare ────────────────────
describe("itemized bills", () => {
  it("sums itemized bills; falls back to the single total", () => {
    expect(effectiveMonthlyBills({ monthlyBills: 999, bills: [{ id: "1", name: "Rent", amount: 1500 }, { id: "2", name: "Utilities", amount: 200 }] })).toBe(1700);
    expect(effectiveMonthlyBills({ monthlyBills: 800, bills: [] })).toBe(800);   // empty → fallback
    expect(effectiveMonthlyBills({ monthlyBills: 800 })).toBe(800);              // undefined → fallback
  });
  it("budget uses itemized bills", () => {
    expect(monthlyDebtBudget({ monthlyIncome: 5000, monthlyBills: 0, bills: [{ id: "1", name: "Rent", amount: 3000 }] })).toBe(2000);
  });
  it("validates a bill", () => {
    expect(isValidBill({ name: "Rent", amount: 1500 })).toBe(true);
    expect(isValidBill({ name: "", amount: 1500 })).toBe(false);
    expect(isValidBill({ name: "Rent", amount: 0 })).toBe(false);
  });
});

describe("simulatePayoff (interest + schedule)", () => {
  const debts: Debt[] = [
    { id: "a", name: "Card", balance: 2000, interestRate: 20, minPayment: 50 },
    { id: "b", name: "Loan", balance: 4000, interestRate: 8,  minPayment: 100 },
  ];
  const plan = { strategy: "snowball" as const, monthlyIncome: 4000, monthlyBills: 3200, debts };
  it("reports interest paid, a full schedule, and months that match the wrapper", () => {
    const sim = simulatePayoff(plan);
    expect(sim.months).not.toBeNull();
    expect(sim.months).toBe(simulateMonthsToDebtFree(plan));
    expect(sim.totalInterest).toBeGreaterThan(0);
    expect(sim.schedule).toHaveLength(2);                          // one entry per debt
    expect(sim.schedule[0].month).toBeLessThanOrEqual(sim.schedule[1].month); // cleared in order
    expect(sim.schedule.map(s => s.debtName)).toContain("Card");
  });
});

describe("compareStrategies", () => {
  it("avalanche pays no more interest than snowball, and both finish", () => {
    const debts: Debt[] = [
      { id: "s", name: "Small low-rate", balance: 1000, interestRate: 5,  minPayment: 25 },
      { id: "b", name: "Big high-rate",  balance: 5000, interestRate: 25, minPayment: 100 },
    ];
    const cmp = compareStrategies({ monthlyIncome: 3000, monthlyBills: 2000, debts });
    expect(cmp.snowball.months).not.toBeNull();
    expect(cmp.avalanche.months).not.toBeNull();
    expect(cmp.avalanche.totalInterest).toBeLessThanOrEqual(cmp.snowball.totalInterest);
  });
});

// ── Phase 4 — Found Money ─────────────────────────────────────────────────────
describe("foundMoneyImpact", () => {
  const debts: Debt[] = [
    { id: "a", name: "Card", balance: 2000, interestRate: 24, minPayment: 50 },
    { id: "b", name: "Loan", balance: 5000, interestRate: 9,  minPayment: 100 },
  ];
  const plan = { strategy: "snowball" as const, monthlyIncome: 3500, monthlyBills: 2800, debts }; // $700/mo

  it("targets the current debt and gets you there sooner with less interest", () => {
    const imp = foundMoneyImpact(plan, 1000);
    expect(imp.target!.id).toBe("a");                    // snowball → smallest balance
    expect(imp.applied).toBe(1000);
    expect(imp.clearsTarget).toBe(false);
    expect(imp.newMonths!).toBeLessThanOrEqual(imp.baselineMonths!);
    expect(imp.monthsSaved!).toBeGreaterThanOrEqual(1);
    expect(imp.interestSaved!).toBeGreaterThan(0);
  });
  it("a bigger windfall saves at least as much", () => {
    const small = foundMoneyImpact(plan, 500);
    const big = foundMoneyImpact(plan, 1500);
    expect(big.monthsSaved!).toBeGreaterThanOrEqual(small.monthsSaved!);
    expect(big.interestSaved!).toBeGreaterThanOrEqual(small.interestSaved!);
  });
  it("flags when the amount fully clears the target debt", () => {
    const imp = foundMoneyImpact(plan, 2000);
    expect(imp.clearsTarget).toBe(true);
    expect(imp.applied).toBe(2000);
  });
  it("a zero amount changes nothing", () => {
    const imp = foundMoneyImpact(plan, 0);
    expect(imp.applied).toBe(0);
    expect(imp.monthsSaved).toBe(0);
    expect(imp.newMonths).toBe(imp.baselineMonths);
  });
});

describe("debt validation", () => {
  it("requires a name and a positive balance", () => {
    expect(isValidDebt({ name: "Visa", balance: 100, interestRate: 20, minPayment: 25 })).toBe(true);
    expect(isValidDebt({ name: "", balance: 100, interestRate: 20, minPayment: 25 })).toBe(false);
    expect(isValidDebt({ name: "Visa", balance: 0, interestRate: 20, minPayment: 25 })).toBe(false);
    expect(isValidDebt({ name: "Visa", balance: 100, interestRate: -1, minPayment: 25 })).toBe(false);
  });
});

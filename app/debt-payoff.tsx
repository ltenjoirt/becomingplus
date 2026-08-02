import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/playTogetherHaptics";
import {
  Debt, Bill, Payment, DebtStrategy, DebtPlan, newDebt, isValidDebt, newBill, isValidBill, buildPlanRows,
  totalDebt, totalMinPayments, remainingCashFlow, payoffOrder, effectiveMonthlyBills,
  totalRemaining, totalStarting, amountPaidOff, progressFraction, currentTarget,
  simulateMonthsToDebtFree, simulatePayoff, compareStrategies, foundMoneyImpact, addMonthsIso, unpaidDebts, isPaid, startBalance,
} from "../lib/debtPayoff/model";
import { useDebtPlan, saveDebtPlan, markDebtPaid, addExtraPayment, recalcDebtPlan, setDebtStrategy } from "../lib/debtPayoff/service";
import { Confetti } from "../components/multiplayer/Confetti";

// ── Debt Payoff — Phase 1 (Foundation) ────────────────────────────────────────
// A step-by-step wizard: Welcome → choose a strategy → household income →
// monthly bills (single total for now) → add debts → generated payoff plan.
// Encouraging, jargon-light, and saved as one shared plan for both partners.
// Progress dashboard, projections, and charts are later phases.
// ──────────────────────────────────────────────────────────────────────────────

type Step = "welcome" | "strategy" | "income" | "bills" | "debts" | "plan" | "compare" | "schedule" | "history" | "found";
const WIZARD_STEPS: Step[] = ["strategy", "income", "bills", "debts"]; // steps that show progress dots

// "3 months" / "1 year 2 months" — friendly, jargon-free duration.
const formatMonths = (m: number | null): string => {
  if (m == null) return "";
  if (m <= 0) return "now";
  const y = Math.floor(m / 12), mo = m % 12;
  const ys = y ? `${y} year${y > 1 ? "s" : ""}` : "";
  const ms = mo ? `${mo} month${mo > 1 ? "s" : ""}` : "";
  return [ys, ms].filter(Boolean).join(" ") || "1 month";
};

const parseMoney = (s: string): number => { const n = parseFloat((s ?? "").replace(/[^0-9.]/g, "")); return isFinite(n) ? n : 0; };
const money = (n: number): string => `$${Math.round(n || 0).toLocaleString()}`;
const genId = () => `d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const formatMonthYear = (iso: string): string => { try { return new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" }); } catch { return ""; } };

// A plan-shaped object that also covers the in-wizard `currentPlan` (no createdAt/updatedAt).
type PlanLike = Pick<DebtPlan, "strategy" | "monthlyIncome" | "monthlyBills" | "bills" | "debts" | "payments">;

export default function DebtPayoffScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { coupleId } = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { plan: savedPlan, loading } = useDebtPlan(coupleId ?? null);

  const [step, setStep] = useState<Step>("welcome");
  const [strategy, setStrategy] = useState<DebtStrategy>("snowball");
  const [income, setIncome] = useState("");
  const [billItems, setBillItems] = useState<Bill[]>([newBill(genId())]);
  const [debts, setDebts] = useState<Debt[]>([newDebt(genId())]);
  const [saving, setSaving] = useState(false);

  // Hydrate from the saved shared plan once (if the couple already has one, land
  // straight on the plan; otherwise start at Welcome).
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (loading || hydratedRef.current) return;
    hydratedRef.current = true;
    if (savedPlan) {
      setStrategy(savedPlan.strategy);
      setIncome(String(savedPlan.monthlyIncome || ""));
      // Itemized bills if present; otherwise seed one row from the old single total.
      setBillItems(savedPlan.bills?.length ? savedPlan.bills
        : [{ id: genId(), name: "Monthly bills", amount: savedPlan.monthlyBills || 0 }]);
      setDebts(savedPlan.debts?.length ? savedPlan.debts : [newDebt(genId())]);
      setStep("plan");
    }
  }, [loading, savedPlan]);

  const validDebts = debts.filter(isValidDebt);
  const validBills = billItems.filter(isValidBill);
  const billsTotal = validBills.reduce((s, b) => s + b.amount, 0);
  const currentPlan = { strategy, monthlyIncome: parseMoney(income), monthlyBills: billsTotal, bills: validBills, debts: validDebts };

  const addDebt = () => { haptic("light"); setDebts(d => [...d, newDebt(genId())]); };
  const removeDebt = (id: string) => setDebts(d => (d.length > 1 ? d.filter(x => x.id !== id) : d));
  const patchDebt = (id: string, patch: Partial<Debt>) => setDebts(d => d.map(x => (x.id === id ? { ...x, ...patch } : x)));

  const addBill = () => { haptic("light"); setBillItems(b => [...b, newBill(genId())]); };
  const removeBill = (id: string) => setBillItems(b => (b.length > 1 ? b.filter(x => x.id !== id) : b));
  const patchBill = (id: string, patch: Partial<Bill>) => setBillItems(b => b.map(x => (x.id === id ? { ...x, ...patch } : x)));

  const generate = async () => {
    if (saving) return;
    setSaving(true); haptic("medium");
    const now = new Date().toISOString();
    const plan: DebtPlan = {
      strategy, monthlyIncome: parseMoney(income), monthlyBills: billsTotal, bills: validBills,
      // Stamp each debt's starting baseline (for progress) while preserving any
      // existing baseline/paid state when editing an existing plan.
      debts: validDebts.map(d => ({ ...d, startingBalance: startBalance(d), paidOff: !!d.paidOff && d.balance <= 0 })),
      payments: savedPlan?.payments ?? [],
      createdAt: savedPlan?.createdAt ?? now, updatedAt: now,
    };
    if (coupleId) await saveDebtPlan(coupleId, plan).catch(() => {});
    setSaving(false);
    setStep("plan");
  };

  const back = () => {
    if (step === "compare" || step === "schedule" || step === "history" || step === "found") { setStep("plan"); return; }
    if (step === "plan") { router.back(); return; }             // dashboard → exit (Edit Plan re-enters the wizard)
    const seq: Step[] = ["welcome", "strategy", "income", "bills", "debts"];
    const i = seq.indexOf(step);
    if (i <= 0) { router.back(); return; }
    setStep(seq[i - 1]);
  };

  const Primary = ({ label, onPress, disabled, loading: l }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean }) => (
    <Pressable style={[S.primaryWrap, disabled && { opacity: 0.5 }]} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}>
      <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
        {l ? <ActivityIndicator color={colors.onBrand} /> : <Text style={[S.primaryTxt, { color: colors.onBrand }]}>{label}</Text>}
      </LinearGradient>
    </Pressable>
  );

  const Dots = () => {
    const idx = WIZARD_STEPS.indexOf(step);
    if (idx < 0) return null;
    return (
      <View style={S.dots}>
        {WIZARD_STEPS.map((_, i) => (
          <View key={i} style={[S.dot, { backgroundColor: i <= idx ? colors.primary : colors.border + "80" }]} />
        ))}
      </View>
    );
  };

  // ── Body per step ────────────────────────────────────────────────────────────
  let body: React.ReactNode;

  if (loading) {
    body = <View style={S.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  } else if (step === "welcome") {
    body = (
      <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={[S.hero, { backgroundColor: colors.primary + "12" }]}>
          <Ionicons name="trending-down-outline" size={40} color={colors.primary} />
        </View>
        <Text style={[S.h1, { color: colors.foreground }]}>Debt Payoff</Text>
        <Text style={[S.lede, { color: colors.foreground }]}>Build a personalized plan to become debt free together.</Text>
        <Text style={[S.body, { color: colors.mutedForeground }]}>
          No matter how much debt you have, consistency wins. We'll help you choose a proven strategy and build a plan you can follow together.
        </Text>
        <Primary label="Get Started" onPress={() => { haptic("medium"); setStep("strategy"); }} />
      </ScrollView>
    );

  } else if (step === "strategy") {
    body = (
      <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <Text style={[S.h2, { color: colors.foreground }]}>Choose your strategy</Text>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>Both work — pick the one that fits how you stay motivated. You can change it later.</Text>

        <StrategyCard
          selected={strategy === "snowball"} onPress={() => { haptic("light"); setStrategy("snowball"); }}
          title="Debt Snowball" recommended colors={colors} S={S}
          desc="Pay off your smallest balance first while making minimum payments on everything else. Each time you clear a debt, roll that payment into the next one."
          pros={["Builds momentum quickly", "Easy to stay motivated", "Recommended for most couples"]}
          cons={["May pay slightly more in interest"]}
        />
        <StrategyCard
          selected={strategy === "avalanche"} onPress={() => { haptic("light"); setStrategy("avalanche"); }}
          title="Debt Avalanche" colors={colors} S={S}
          desc="Pay off the highest interest rate first while making minimum payments on everything else."
          pros={["Saves the most money on interest", "Fastest mathematical payoff"]}
          cons={["Progress can feel slower at first"]}
        />
        <Primary label="Continue" onPress={() => setStep("income")} />
      </ScrollView>
    );

  } else if (step === "income") {
    body = (
      <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={[S.h2, { color: colors.foreground }]}>What's your average monthly household income?</Text>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>Take-home pay for both of you, combined. A rough average is fine.</Text>
        <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Monthly Household Income</Text>
        <MoneyField value={income} onChange={setIncome} placeholder="0" colors={colors} S={S} />
        <Primary label="Continue" onPress={() => setStep("bills")} disabled={parseMoney(income) <= 0} />
      </ScrollView>
    );

  } else if (step === "bills") {
    body = (
      <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={[S.h2, { color: colors.foreground }]}>What are your monthly bills?</Text>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>Rent or mortgage, utilities, groceries, subscriptions — everything except debt payments. Add each one so your plan is accurate.</Text>

        {billItems.map((b, i) => (
          <View key={b.id} style={[S.billRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
            <TextInput
              value={b.name} onChangeText={t => patchBill(b.id, { name: t })}
              placeholder={i === 0 ? "Rent / mortgage" : "Bill name"} placeholderTextColor={colors.mutedForeground}
              style={[S.billName, { color: colors.foreground }]} maxLength={40}
            />
            <View style={[S.billAmt, { borderColor: colors.border + "60" }]}>
              <Text style={[S.affix, { color: colors.mutedForeground }]}>$</Text>
              <TextInput value={b.amount ? String(b.amount) : ""} onChangeText={t => patchBill(b.id, { amount: parseMoney(t) })}
                keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.mutedForeground} style={[S.billAmtInput, { color: colors.foreground }]} maxLength={9} />
            </View>
            {billItems.length > 1 && (
              <Pressable onPress={() => removeBill(b.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${b.name || "bill"}`}>
                <Ionicons name="close-circle" size={20} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>
        ))}

        <Pressable onPress={addBill} style={[S.addBtn, { borderColor: colors.primary + "60" }]} accessibilityRole="button" accessibilityLabel="Add a bill">
          <Ionicons name="add" size={18} color={colors.primary} />
          <Text style={[S.addTxt, { color: colors.primary }]}>Add Bill</Text>
        </Pressable>

        <View style={S.totalRow}>
          <Text style={[S.totalLabel, { color: colors.mutedForeground }]}>Total monthly bills</Text>
          <Text style={[S.totalValue, { color: colors.foreground }]}>{money(billsTotal)}</Text>
        </View>

        <Primary label="Continue" onPress={() => setStep("debts")} disabled={validBills.length === 0} />
        {validBills.length === 0 && <Text style={[S.hint, { color: colors.mutedForeground }]}>Add at least one bill to continue.</Text>}
      </ScrollView>
    );

  } else if (step === "debts") {
    body = (
      <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={[S.h2, { color: colors.foreground }]}>Add your debts</Text>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>List each one — credit cards, loans, anything you owe. No judgment; this is just the starting line.</Text>

        {debts.map((d, i) => (
          <View key={d.id} style={[S.debtCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
            <View style={S.debtHead}>
              <Text style={[S.debtNum, { color: colors.mutedForeground }]}>Debt {i + 1}</Text>
              {debts.length > 1 && (
                <Pressable onPress={() => removeDebt(d.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove debt ${i + 1}`}>
                  <Ionicons name="close-circle" size={20} color={colors.mutedForeground} />
                </Pressable>
              )}
            </View>
            <TextInput
              value={d.name} onChangeText={t => patchDebt(d.id, { name: t })}
              placeholder="Debt name (e.g. Visa)" placeholderTextColor={colors.mutedForeground}
              style={[S.debtName, { color: colors.foreground, borderColor: colors.border + "50" }]} maxLength={40}
            />
            <View style={S.debtRow}>
              <MiniField label="Balance" prefix="$" value={d.balance ? String(d.balance) : ""} onChange={t => patchDebt(d.id, { balance: parseMoney(t) })} colors={colors} S={S} />
              <MiniField label="Interest" suffix="%" value={d.interestRate ? String(d.interestRate) : ""} onChange={t => patchDebt(d.id, { interestRate: parseMoney(t) })} colors={colors} S={S} />
            </View>
            <MiniField label="Minimum monthly payment" prefix="$" value={d.minPayment ? String(d.minPayment) : ""} onChange={t => patchDebt(d.id, { minPayment: parseMoney(t) })} colors={colors} S={S} full />
          </View>
        ))}

        <Pressable onPress={addDebt} style={[S.addBtn, { borderColor: colors.primary + "60" }]} accessibilityRole="button" accessibilityLabel="Add another debt">
          <Ionicons name="add" size={18} color={colors.primary} />
          <Text style={[S.addTxt, { color: colors.primary }]}>Add Another Debt</Text>
        </Pressable>

        <Primary label="Generate Plan" onPress={generate} disabled={validDebts.length === 0 || saving} loading={saving} />
        {validDebts.length === 0 && <Text style={[S.hint, { color: colors.mutedForeground }]}>Add at least one debt with a balance to continue.</Text>}
      </ScrollView>
    );

  } else if (step === "compare") {
    body = <CompareView plan={savedPlan ?? currentPlan} colors={colors} S={S} insetsBottom={insets.bottom}
      onUse={(s) => { haptic("medium"); if (coupleId) setDebtStrategy(coupleId, s); setStep("plan"); }} />;
  } else if (step === "schedule") {
    body = <ScheduleView plan={savedPlan ?? currentPlan} colors={colors} S={S} insetsBottom={insets.bottom} />;
  } else if (step === "history") {
    body = <HistoryView plan={savedPlan ?? currentPlan} colors={colors} S={S} insetsBottom={insets.bottom} />;
  } else if (step === "found") {
    body = <FoundMoneyView plan={savedPlan ?? currentPlan} colors={colors} S={S} insetsBottom={insets.bottom} Primary={Primary}
      onApply={async (debtId, amount) => { haptic("medium"); if (coupleId) await addExtraPayment(coupleId, debtId, amount).catch(() => {}); setStep("plan"); }} />;
  } else if (savedPlan) {
    // Tracking dashboard (Phase 2/3) — the live shared plan.
    body = <Dashboard plan={savedPlan} coupleId={coupleId ?? null} colors={colors} S={S} insetsBottom={insets.bottom}
      onEdit={() => setStep("strategy")} onExit={() => router.back()}
      onSwitch={(s) => { if (coupleId) setDebtStrategy(coupleId, s); }}
      onCompare={() => setStep("compare")} onSchedule={() => setStep("schedule")} onHistory={() => setStep("history")} onFound={() => setStep("found")} />;
  } else {
    // Freshly generated with no shared doc yet (e.g. solo) — static plan view.
    body = <PlanView plan={currentPlan} colors={colors} S={S} insetsBottom={insets.bottom} onEdit={() => setStep("strategy")} onExit={() => router.back()} />;
  }

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={back} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name={step === "welcome" || step === "plan" ? "chevron-back" : "arrow-back"} size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]}>Debt Payoff</Text>
        <View style={{ width: 40 }} />
      </View>
      <Dots />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={insets.top + 56}>
        {body}
      </KeyboardAvoidingView>
    </View>
  );
}

function StrategyCard({ selected, onPress, title, desc, pros, cons, recommended, colors, S }: {
  selected: boolean; onPress: () => void; title: string; desc: string; pros: string[]; cons: string[];
  recommended?: boolean; colors: FullThemeColors; S: any;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }}
      style={[S.stratCard, { backgroundColor: colors.card, borderColor: selected ? colors.primary : colors.border + "50" }]}>
      <View style={S.stratHead}>
        <Text style={[S.stratTitle, { color: colors.foreground }]}>{title}</Text>
        {recommended && (
          <View style={[S.recBadge, { backgroundColor: colors.gold + "22", borderColor: colors.gold + "55" }]}>
            <Ionicons name="star" size={12} color={colors.gold} />
            <Text style={[S.recTxt, { color: colors.gold }]}>Recommended</Text>
          </View>
        )}
        <View style={{ flex: 1 }} />
        <Ionicons name={selected ? "checkmark-circle" : "ellipse-outline"} size={22} color={selected ? colors.primary : colors.mutedForeground} />
      </View>
      <Text style={[S.stratDesc, { color: colors.mutedForeground }]}>{desc}</Text>
      {pros.map(p => (
        <View key={p} style={S.bulletRow}><Ionicons name="checkmark" size={15} color="#34C759" /><Text style={[S.bullet, { color: colors.foreground }]}>{p}</Text></View>
      ))}
      {cons.map(c => (
        <View key={c} style={S.bulletRow}><Ionicons name="remove" size={15} color={colors.mutedForeground} /><Text style={[S.bullet, { color: colors.mutedForeground }]}>{c}</Text></View>
      ))}
    </Pressable>
  );
}

// Module-level so the TextInput keeps focus across the parent's re-renders.
function MoneyField({ value, onChange, placeholder, colors, S }: {
  value: string; onChange: (t: string) => void; placeholder: string; colors: FullThemeColors; S: any;
}) {
  return (
    <View style={[S.inputWrap, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
      <Text style={[S.dollar, { color: colors.mutedForeground }]}>$</Text>
      <TextInput
        value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.mutedForeground}
        keyboardType="decimal-pad" style={[S.input, { color: colors.foreground }]} maxLength={12}
      />
    </View>
  );
}

function MiniField({ label, value, onChange, prefix, suffix, colors, S, full }: {
  label: string; value: string; onChange: (t: string) => void; prefix?: string; suffix?: string; colors: FullThemeColors; S: any; full?: boolean;
}) {
  return (
    <View style={[{ gap: 6 }, full ? { marginTop: 10 } : { flex: 1 }]}>
      <Text style={[S.miniLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <View style={[S.miniWrap, { backgroundColor: colors.background, borderColor: colors.border + "60" }]}>
        {!!prefix && <Text style={[S.affix, { color: colors.mutedForeground }]}>{prefix}</Text>}
        <TextInput value={value} onChangeText={onChange} placeholder="0" placeholderTextColor={colors.mutedForeground}
          keyboardType="decimal-pad" style={[S.miniInput, { color: colors.foreground }]} maxLength={10} />
        {!!suffix && <Text style={[S.affix, { color: colors.mutedForeground }]}>{suffix}</Text>}
      </View>
    </View>
  );
}

function PlanView({ plan, colors, S, insetsBottom, onEdit, onExit }: {
  plan: { strategy: DebtStrategy; monthlyIncome: number; monthlyBills: number; debts: Debt[] };
  colors: FullThemeColors; S: any; insetsBottom: number; onEdit: () => void; onExit: () => void;
}) {
  const rows = buildPlanRows(plan);
  const remaining = remainingCashFlow(plan.monthlyIncome, plan.monthlyBills, plan.debts);
  const stratLabel = plan.strategy === "snowball" ? "Debt Snowball" : "Debt Avalanche";

  return (
    <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insetsBottom + 24 }]} showsVerticalScrollIndicator={false}>
      <Text style={[S.h2, { color: colors.foreground }]}>Your payoff plan</Text>
      <Text style={[S.sub, { color: colors.mutedForeground }]}>Using the {stratLabel} strategy. Pay the minimum on every debt, then put your extra toward the one at the top.</Text>

      <View style={[S.summary, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
        <SummaryRow label="Total debt" value={money(totalDebt(plan.debts))} colors={colors} S={S} strong />
        <SummaryRow label="Monthly income" value={money(plan.monthlyIncome)} colors={colors} S={S} />
        <SummaryRow label="Monthly bills" value={money(plan.monthlyBills)} colors={colors} S={S} />
        <SummaryRow label="Minimum payments" value={money(totalMinPayments(plan.debts))} colors={colors} S={S} />
        <View style={[S.divider, { backgroundColor: colors.border + "40" }]} />
        <SummaryRow
          label="Left over each month" value={money(remaining)} colors={colors} S={S} strong
          valueColor={remaining >= 0 ? "#34C759" : "#E1607E"}
        />
      </View>
      {remaining <= 0 && (
        <Text style={[S.warn, { color: colors.mutedForeground }]}>
          Your minimum payments use up your spare cash right now — that's okay. Even paying the minimums, this order clears your debt. Freeing up a little more each month will speed it up.
        </Text>
      )}

      <Text style={[S.orderLabel, { color: colors.mutedForeground }]}>PAYOFF ORDER</Text>
      {rows.map((r, i) => (
        <View key={r.debt.id} style={[S.planRow, { backgroundColor: colors.card, borderColor: i === 0 ? colors.primary : colors.border + "40" }]}>
          <View style={[S.planNum, { backgroundColor: i === 0 ? colors.primary : colors.foreground + "0D" }]}>
            <Text style={[S.planNumTxt, { color: i === 0 ? colors.onBrand : colors.mutedForeground }]}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={S.planTop}>
              <Text style={[S.planName, { color: colors.foreground }]} numberOfLines={1}>{r.debt.name}</Text>
              {i === 0 && <Text style={[S.targetPill, { color: colors.primary }]}>Focus here</Text>}
            </View>
            <Text style={[S.planMeta, { color: colors.mutedForeground }]}>Balance {money(r.debt.balance)} · {r.debt.interestRate}% APR</Text>
            <View style={S.planPays}>
              <Text style={[S.payChip, { color: colors.foreground, backgroundColor: colors.foreground + "0D" }]}>Min {money(r.minPayment)}</Text>
              {r.suggestedExtra > 0 && (
                <Text style={[S.payChip, { color: colors.primary, backgroundColor: colors.primary + "16" }]}>+ {money(r.suggestedExtra)} extra</Text>
              )}
            </View>
          </View>
        </View>
      ))}

      <Pressable onPress={onEdit} style={[S.secondaryBtn, { borderColor: colors.border + "70" }]} accessibilityRole="button" accessibilityLabel="Edit plan">
        <Ionicons name="create-outline" size={17} color={colors.foreground} />
        <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Edit Plan</Text>
      </Pressable>
      <Pressable onPress={onExit} style={S.exitBtn} accessibilityRole="button" accessibilityLabel="Done">
        <Text style={[S.exitTxt, { color: colors.mutedForeground }]}>Done</Text>
      </Pressable>
    </ScrollView>
  );
}

// ── Phase 2 — Progress Dashboard ──────────────────────────────────────────────
function Dashboard({ plan, coupleId, colors, S, insetsBottom, onEdit, onExit, onSwitch, onCompare, onSchedule, onHistory, onFound }: {
  plan: DebtPlan; coupleId: string | null; colors: FullThemeColors; S: any; insetsBottom: number;
  onEdit: () => void; onExit: () => void; onSwitch: (s: DebtStrategy) => void;
  onCompare: () => void; onSchedule: () => void; onHistory: () => void; onFound: () => void;
}) {
  const remaining = totalRemaining(plan.debts);
  const paid = amountPaidOff(plan.debts);
  const starting = totalStarting(plan.debts);
  const frac = progressFraction(plan.debts);
  const target = currentTarget(plan);
  const months = simulateMonthsToDebtFree(plan);
  const ordered = payoffOrder(plan.debts, plan.strategy);
  const allDone = plan.debts.length > 0 && unpaidDebts(plan.debts).length === 0;

  const [payFor, setPayFor] = useState<Debt | null>(null);
  const [payAmt, setPayAmt] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<string | null>(null);

  const celebrateNow = (name: string) => { haptic("medium"); setCelebrate(name); setTimeout(() => setCelebrate(null), 2600); };
  const markPaid = async (d: Debt) => { if (!coupleId) return; setBusyId(d.id); const r = await markDebtPaid(coupleId, d.id); setBusyId(null); if (r.cleared) celebrateNow(d.name); };
  const applyPayment = async () => {
    const amt = parseMoney(payAmt); const d = payFor;
    setPayFor(null); setPayAmt("");
    if (!coupleId || !d || amt <= 0) return;
    setBusyId(d.id); const r = await addExtraPayment(coupleId, d.id, amt); setBusyId(null);
    if (r.cleared) celebrateNow(d.name);
  };
  const recalc = async () => { haptic("light"); if (coupleId) await recalcDebtPlan(coupleId); };

  const debtFree = months === 0 ? null : months != null ? formatMonthYear(addMonthsIso(months, Date.now())) : null;

  if (allDone) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingBottom: insetsBottom }}>
        <Confetti />
        <Text style={{ fontSize: 60 }}>🎉</Text>
        <Text style={[S.h1, { color: colors.foreground, marginTop: 8 }]}>You're debt free!</Text>
        <Text style={[S.body, { color: colors.mutedForeground }]}>You paid off {money(starting)} together. That's a huge deal — celebrate this one.</Text>
        <Pressable onPress={onEdit} style={[S.secondaryBtn, { borderColor: colors.border + "70", width: "100%" }]}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Start a New Plan</Text></Pressable>
        <Pressable onPress={onExit} style={S.exitBtn}><Text style={[S.exitTxt, { color: colors.mutedForeground }]}>Done</Text></Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insetsBottom + 24 }]} showsVerticalScrollIndicator={false}>
      {/* Progress hero */}
      <View style={[S.heroCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
        <Text style={[S.heroLabel, { color: colors.mutedForeground }]}>TOTAL DEBT REMAINING</Text>
        <Text style={[S.heroValue, { color: colors.foreground }]}>{money(remaining)}</Text>
        <View style={[S.progressTrack, { backgroundColor: colors.border + "50" }]}>
          <View style={[S.progressFill, { width: `${Math.round(frac * 100)}%`, backgroundColor: colors.primary }]} />
        </View>
        <View style={S.heroFoot}>
          <Text style={[S.heroFootTxt, { color: colors.primary }]}>{money(paid)} paid off</Text>
          <Text style={[S.heroFootTxt, { color: colors.mutedForeground }]}>of {money(starting)}</Text>
        </View>
      </View>

      {/* Strategy switch — change anytime */}
      <View style={[S.segment, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
        {(["snowball", "avalanche"] as DebtStrategy[]).map(s => {
          const on = plan.strategy === s;
          return (
            <Pressable key={s} onPress={() => { if (!on) { haptic("light"); onSwitch(s); } }} style={[S.segBtn, on && { backgroundColor: colors.primary }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={[S.segTxt, { color: on ? colors.onBrand : colors.mutedForeground }]}>{s === "snowball" ? "Snowball" : "Avalanche"}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={S.statRow}>
        <View style={[S.statCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <Ionicons name="flag-outline" size={16} color={colors.primary} />
          <Text style={[S.statLabel, { color: colors.mutedForeground }]}>Now attacking</Text>
          <Text style={[S.statValue, { color: colors.foreground }]} numberOfLines={1}>{target?.name ?? "—"}</Text>
        </View>
        <View style={[S.statCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          <Text style={[S.statLabel, { color: colors.mutedForeground }]}>Debt-free by</Text>
          <Text style={[S.statValue, { color: colors.foreground }]} numberOfLines={1}>{debtFree ?? "Add a little more"}</Text>
        </View>
      </View>
      {!debtFree && months == null && (
        <Text style={[S.warn, { color: colors.mutedForeground }]}>Your budget is only covering interest right now. Freeing up a bit more each month — or a "Found Money" boost — will unlock a payoff date.</Text>
      )}

      {/* Found Money — the encouraging nudge to throw windfalls at debt */}
      <Pressable onPress={onFound} style={[S.foundCard, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "33" }]} accessibilityRole="button" accessibilityLabel="Found money">
        <View style={[S.foundIcon, { backgroundColor: colors.primary + "20" }]}><Ionicons name="cash-outline" size={20} color={colors.primary} /></View>
        <View style={{ flex: 1 }}>
          <Text style={[S.foundTitle, { color: colors.foreground }]}>Found some extra money?</Text>
          <Text style={[S.foundSub, { color: colors.mutedForeground }]}>A refund or bonus — see how much sooner it gets you free.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.primary} />
      </Pressable>

      <Text style={[S.orderLabel, { color: colors.mutedForeground }]}>YOUR DEBTS</Text>
      {ordered.map((d) => {
        const paidRow = isPaid(d);
        const isTarget = !paidRow && target?.id === d.id;
        return (
          <View key={d.id} style={[S.debtTrack, { backgroundColor: colors.card, borderColor: isTarget ? colors.primary : colors.border + "40" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Ionicons name={paidRow ? "checkmark-circle" : "ellipse-outline"} size={22} color={paidRow ? "#34C759" : colors.mutedForeground} />
              <View style={{ flex: 1 }}>
                <Text style={[S.debtTrackName, { color: colors.foreground }, paidRow && { textDecorationLine: "line-through", color: colors.mutedForeground }]} numberOfLines={1}>{d.name}</Text>
                <Text style={[S.debtTrackMeta, { color: colors.mutedForeground }]}>
                  {paidRow ? "Paid off 🎉" : `${money(d.balance)} left · ${d.interestRate}% APR`}
                </Text>
              </View>
              {isTarget && <Text style={[S.targetPill, { color: colors.primary }]}>Focus</Text>}
            </View>
            {!paidRow && (
              <View style={S.debtActions}>
                <Pressable onPress={() => { setPayFor(d); setPayAmt(""); }} disabled={busyId === d.id} style={[S.actionBtn, { borderColor: colors.border + "70" }]} accessibilityRole="button" accessibilityLabel={`Add a payment to ${d.name}`}>
                  <Ionicons name="add" size={15} color={colors.foreground} /><Text style={[S.actionTxt, { color: colors.foreground }]}>Add Payment</Text>
                </Pressable>
                <Pressable onPress={() => markPaid(d)} disabled={busyId === d.id} style={[S.actionBtn, { borderColor: colors.primary + "60", backgroundColor: colors.primary + "12" }]} accessibilityRole="button" accessibilityLabel={`Mark ${d.name} paid off`}>
                  {busyId === d.id ? <ActivityIndicator size="small" color={colors.primary} /> : <><Ionicons name="checkmark" size={15} color={colors.primary} /><Text style={[S.actionTxt, { color: colors.primary }]}>Mark Paid</Text></>}
                </Pressable>
              </View>
            )}
          </View>
        );
      })}

      <View style={S.navRow}>
        {[
          { icon: "git-compare-outline", label: "Compare", onPress: onCompare },
          { icon: "list-outline", label: "Schedule", onPress: onSchedule },
          { icon: "time-outline", label: "History", onPress: onHistory },
        ].map(n => (
          <Pressable key={n.label} onPress={n.onPress} style={[S.navCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]} accessibilityRole="button" accessibilityLabel={n.label}>
            <Ionicons name={n.icon as any} size={18} color={colors.primary} />
            <Text style={[S.navCardTxt, { color: colors.foreground }]}>{n.label}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={recalc} style={[S.secondaryBtn, { borderColor: colors.border + "70" }]} accessibilityRole="button" accessibilityLabel="Recalculate plan">
        <Ionicons name="refresh" size={16} color={colors.foreground} /><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Recalculate Plan</Text>
      </Pressable>
      <Pressable onPress={onEdit} style={[S.secondaryBtn, { borderColor: colors.border + "70", marginTop: 10 }]} accessibilityRole="button" accessibilityLabel="Edit plan">
        <Ionicons name="create-outline" size={16} color={colors.foreground} /><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Edit Plan</Text>
      </Pressable>
      <Pressable onPress={onExit} style={S.exitBtn}><Text style={[S.exitTxt, { color: colors.mutedForeground }]}>Done</Text></Pressable>

      {/* Add Extra Payment */}
      <Modal visible={!!payFor} transparent animationType="fade" onRequestClose={() => setPayFor(null)}>
        <View style={S.modalOverlay}>
          <View style={[S.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[S.modalTitle, { color: colors.foreground }]}>Add a payment</Text>
            <Text style={[S.modalSub, { color: colors.mutedForeground }]}>Toward {payFor?.name}. Every extra dollar gets you there faster.</Text>
            <MoneyField value={payAmt} onChange={setPayAmt} placeholder="0" colors={colors} S={S} />
            <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
              <Pressable onPress={() => setPayFor(null)} style={[S.secondaryBtn, { flex: 1, marginTop: 0, borderColor: colors.border + "70" }]}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Cancel</Text></Pressable>
              <Pressable onPress={applyPayment} disabled={parseMoney(payAmt) <= 0} style={[S.applyBtn, { backgroundColor: colors.primary, opacity: parseMoney(payAmt) <= 0 ? 0.5 : 1 }]}><Text style={[S.applyTxt, { color: colors.onBrand }]}>Apply</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Payoff celebration */}
      {!!celebrate && (
        <View style={S.celebrateOverlay} pointerEvents="none">
          <Confetti />
          <View style={[S.celebrateCard, { backgroundColor: colors.card }]}>
            <Text style={{ fontSize: 40 }}>🎉</Text>
            <Text style={[S.celebrateTitle, { color: colors.foreground }]}>{celebrate} paid off!</Text>
            <Text style={[S.celebrateSub, { color: colors.mutedForeground }]}>One down. Roll that payment into the next one.</Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

// ── Phase 3 — Compare Snowball vs Avalanche ───────────────────────────────────
function CompareView({ plan, colors, S, insetsBottom, onUse }: {
  plan: PlanLike; colors: FullThemeColors; S: any; insetsBottom: number; onUse: (s: DebtStrategy) => void;
}) {
  const cmp = compareStrategies(plan);
  const interestSaved = Math.abs(Math.round((cmp.snowball.totalInterest || 0) - (cmp.avalanche.totalInterest || 0)));
  const card = (key: DebtStrategy, sim: typeof cmp.snowball, title: string, blurb: string) => (
    <View style={[S.compareCard, { backgroundColor: colors.card, borderColor: plan.strategy === key ? colors.primary : colors.border + "40" }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={[S.stratTitle, { color: colors.foreground }]}>{title}</Text>
        {plan.strategy === key && <Text style={[S.targetPill, { color: colors.primary }]}>Current</Text>}
      </View>
      <Text style={[S.stratDesc, { color: colors.mutedForeground }]}>{blurb}</Text>
      <SummaryRow label="Debt-free in" value={sim.months == null ? "—" : formatMonths(sim.months)} colors={colors} S={S} strong />
      <SummaryRow label="Total interest" value={sim.months == null ? "—" : money(sim.totalInterest)} colors={colors} S={S} />
      <Pressable onPress={() => onUse(key)} style={[S.useBtn, { backgroundColor: plan.strategy === key ? colors.border + "30" : colors.primary }]} disabled={plan.strategy === key} accessibilityRole="button" accessibilityLabel={`Use ${title}`}>
        <Text style={[S.useTxt, { color: plan.strategy === key ? colors.mutedForeground : colors.onBrand }]}>{plan.strategy === key ? "In use" : `Use ${title}`}</Text>
      </Pressable>
    </View>
  );
  return (
    <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insetsBottom + 24 }]} showsVerticalScrollIndicator={false}>
      <Text style={[S.h2, { color: colors.foreground }]}>Snowball vs Avalanche</Text>
      <Text style={[S.sub, { color: colors.mutedForeground }]}>Same debts and budget, two approaches. Pick whichever keeps you going — both get you there.</Text>
      {card("snowball", cmp.snowball, "Snowball", "Smallest balance first — quick wins and momentum.")}
      {card("avalanche", cmp.avalanche, "Avalanche", "Highest interest first — least interest paid.")}
      {cmp.snowball.months != null && cmp.avalanche.months != null && interestSaved > 0 && (
        <Text style={[S.warn, { color: colors.mutedForeground }]}>
          Avalanche saves about {money(interestSaved)} in interest here. Snowball can feel more motivating with earlier wins. There's no wrong choice.
        </Text>
      )}
    </ScrollView>
  );
}

// ── Phase 3 — Payoff schedule ─────────────────────────────────────────────────
function ScheduleView({ plan, colors, S, insetsBottom }: { plan: PlanLike; colors: FullThemeColors; S: any; insetsBottom: number }) {
  const sim = simulatePayoff(plan);
  return (
    <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insetsBottom + 24 }]} showsVerticalScrollIndicator={false}>
      <Text style={[S.h2, { color: colors.foreground }]}>Payoff schedule</Text>
      {sim.months == null ? (
        <Text style={[S.sub, { color: colors.mutedForeground }]}>We can't project a schedule yet — your budget is only covering interest. Freeing up a little more each month will unlock it.</Text>
      ) : (
        <>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>If you keep going at this pace, here's when each debt clears. Debt-free by <Text style={{ fontWeight: "800", color: colors.foreground }}>{formatMonthYear(addMonthsIso(sim.months, Date.now()))}</Text>.</Text>
          {sim.schedule.map((s, i) => (
            <View key={s.debtId} style={[S.timelineRow, { borderLeftColor: colors.primary + "40" }]}>
              <View style={[S.timelineDot, { backgroundColor: colors.primary }]} />
              <View style={{ flex: 1 }}>
                <Text style={[S.timelineName, { color: colors.foreground }]} numberOfLines={1}>{i + 1}. {s.debtName}</Text>
                <Text style={[S.timelineMeta, { color: colors.mutedForeground }]}>Cleared in {formatMonths(s.month)} · {formatMonthYear(addMonthsIso(s.month, Date.now()))}</Text>
              </View>
            </View>
          ))}
          <SummaryRow label="Total interest along the way" value={money(sim.totalInterest)} colors={colors} S={S} strong />
        </>
      )}
    </ScrollView>
  );
}

// ── Phase 3 — Payment history / timeline ──────────────────────────────────────
function HistoryView({ plan, colors, S, insetsBottom }: { plan: PlanLike; colors: FullThemeColors; S: any; insetsBottom: number }) {
  const payments: Payment[] = [...(plan.payments ?? [])].reverse(); // newest first
  const fmt = (iso: string) => { try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); } catch { return ""; } };
  return (
    <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insetsBottom + 24 }]} showsVerticalScrollIndicator={false}>
      <Text style={[S.h2, { color: colors.foreground }]}>Payment history</Text>
      {payments.length === 0 ? (
        <Text style={[S.sub, { color: colors.mutedForeground }]}>No payments logged yet. When you add an extra payment or mark a debt paid, it'll show up here as your timeline of wins.</Text>
      ) : (
        <>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>Every extra payment and payoff you've logged together.</Text>
          {payments.map(p => (
            <View key={p.id} style={[S.timelineRow, { borderLeftColor: colors.primary + "40" }]}>
              <View style={[S.timelineDot, { backgroundColor: p.kind === "paid_off" ? "#34C759" : colors.primary }]} />
              <View style={{ flex: 1 }}>
                <Text style={[S.timelineName, { color: colors.foreground }]} numberOfLines={1}>{money(p.amount)} → {p.debtName}</Text>
                <Text style={[S.timelineMeta, { color: colors.mutedForeground }]}>{p.kind === "paid_off" ? "Paid off 🎉" : "Extra payment"} · {fmt(p.at)}</Text>
              </View>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

// ── Phase 4 — "Found Money" ───────────────────────────────────────────────────
function FoundMoneyView({ plan, colors, S, insetsBottom, onApply, Primary }: {
  plan: PlanLike; colors: FullThemeColors; S: any; insetsBottom: number; onApply: (debtId: string, amount: number) => void; Primary: any;
}) {
  const [amt, setAmt] = useState("");
  const amount = parseMoney(amt);
  const impact = foundMoneyImpact(plan, amount);
  const target = impact.target;
  const now = Date.now();

  const message = (): string => {
    if (!target) return "Add a debt first — then any extra money can go straight at it.";
    if (amount <= 0) return "Even a small amount speeds things up. Enter what you found.";
    const lead = `Applying ${money(amount)} to ${target.name}${impact.clearsTarget ? " clears it completely and" : ""}`;
    const tail: string[] = [];
    if (impact.monthsSaved && impact.monthsSaved > 0) tail.push(`become debt free ${formatMonths(impact.monthsSaved)} sooner`);
    if (impact.interestSaved && impact.interestSaved > 0) tail.push(`save about ${money(impact.interestSaved)} in interest`);
    return tail.length ? `${lead} will help you ${tail.join(" and ")}.` : `${lead} gets you closer — every dollar counts.`;
  };

  return (
    <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insetsBottom + 24 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={[S.h2, { color: colors.foreground }]}>Found some extra money?</Text>
      <Text style={[S.sub, { color: colors.mutedForeground }]}>Tax refund, work bonus, birthday cash, a gift, side-hustle income — a one-time boost on your debt is the fastest way to get ahead.</Text>

      <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>How much did you find?</Text>
      <MoneyField value={amt} onChange={setAmt} placeholder="0" colors={colors} S={S} />
      <View style={S.chipRow}>
        {[100, 250, 500, 1000].map(v => (
          <Pressable key={v} onPress={() => { haptic("light"); setAmt(String(v)); }} style={[S.chip, { borderColor: colors.border + "70" }]} accessibilityRole="button" accessibilityLabel={`$${v}`}>
            <Text style={[S.chipTxt, { color: colors.foreground }]}>{money(v)}</Text>
          </Pressable>
        ))}
      </View>

      {amount > 0 && !!target && (
        <View style={[S.impactCard, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "2E" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="sparkles" size={16} color={colors.primary} />
            <Text style={[S.impactHead, { color: colors.primary }]}>Here's the boost</Text>
          </View>
          <Text style={[S.impactMsg, { color: colors.foreground }]}>{message()}</Text>
          {impact.baselineMonths != null && impact.newMonths != null && impact.monthsSaved! > 0 && (
            <Text style={[S.impactMeta, { color: colors.mutedForeground }]}>
              Debt-free {formatMonthYear(addMonthsIso(impact.baselineMonths, now))} → <Text style={{ fontWeight: "800", color: colors.foreground }}>{formatMonthYear(addMonthsIso(impact.newMonths, now))}</Text>
            </Text>
          )}
        </View>
      )}

      <Primary label={amount > 0 && target ? `Apply ${money(amount)} to ${target.name}` : "Apply to my debt"} onPress={() => target && onApply(target.id, amount)} disabled={amount <= 0 || !target} />
    </ScrollView>
  );
}

function SummaryRow({ label, value, colors, S, strong, valueColor }: { label: string; value: string; colors: FullThemeColors; S: any; strong?: boolean; valueColor?: string }) {
  return (
    <View style={S.sumRow}>
      <Text style={[S.sumLabel, { color: colors.mutedForeground }, strong && { color: colors.foreground, fontWeight: "700" }]}>{label}</Text>
      <Text style={[S.sumValue, { color: valueColor ?? colors.foreground }, strong && { fontWeight: "900" }]}>{value}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.border + "26" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "800", textAlign: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 7, paddingVertical: 12 },
  dot: { width: 7, height: 7, borderRadius: 4 },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { paddingHorizontal: 22, paddingTop: 8 },

  hero: { alignSelf: "center", width: 84, height: 84, borderRadius: 26, alignItems: "center", justifyContent: "center", marginTop: 20, marginBottom: 18 },
  h1: { fontSize: 30, fontWeight: "900", letterSpacing: -0.6, textAlign: "center" },
  lede: { fontSize: 17, fontWeight: "700", textAlign: "center", lineHeight: 24, marginTop: 10 },
  body: { fontSize: 15, fontWeight: "500", textAlign: "center", lineHeight: 22, marginTop: 12 },

  h2: { fontSize: 23, fontWeight: "900", letterSpacing: -0.4, lineHeight: 29 },
  sub: { fontSize: 14.5, fontWeight: "500", lineHeight: 21, marginTop: 8, marginBottom: 4 },
  fieldLabel: { fontSize: 12.5, fontWeight: "800", letterSpacing: 0.3, textTransform: "uppercase", marginTop: 22, marginBottom: 8 },
  hint: { fontSize: 12.5, fontWeight: "600", textAlign: "center", marginTop: 10 },

  inputWrap: { flexDirection: "row", alignItems: "center", borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 16, height: 60 },
  dollar: { fontSize: 22, fontWeight: "800", marginRight: 6 },
  input: { flex: 1, fontSize: 24, fontWeight: "800", paddingVertical: 0 },

  // strategy cards
  stratCard: { borderRadius: 20, borderWidth: 1.5, padding: 18, gap: 8, marginTop: 16 },
  stratHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  stratTitle: { fontSize: 18, fontWeight: "900" },
  recBadge: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 3 },
  recTxt: { fontSize: 11, fontWeight: "800" },
  stratDesc: { fontSize: 14, fontWeight: "500", lineHeight: 20, marginBottom: 4 },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  bullet: { flex: 1, fontSize: 13.5, fontWeight: "600", lineHeight: 19 },

  // debts
  debtCard: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 14 },
  debtHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  debtNum: { fontSize: 12.5, fontWeight: "800", letterSpacing: 0.3, textTransform: "uppercase" },
  debtName: { fontSize: 16, fontWeight: "700", borderBottomWidth: 1, paddingVertical: 8, marginBottom: 4 },
  debtRow: { flexDirection: "row", gap: 12, marginTop: 10 },
  miniLabel: { fontSize: 11.5, fontWeight: "700" },
  miniWrap: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, height: 46 },
  affix: { fontSize: 15, fontWeight: "700" },
  miniInput: { flex: 1, fontSize: 16, fontWeight: "700", paddingVertical: 0, marginHorizontal: 4 },

  addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", paddingVertical: 14, marginTop: 16 },
  addTxt: { fontSize: 15, fontWeight: "800" },

  // itemized bills
  billRow: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, marginTop: 10 },
  billName: { flex: 1, fontSize: 15, fontWeight: "700", paddingVertical: 8 },
  billAmt: { flexDirection: "row", alignItems: "center", borderRadius: 10, borderWidth: 1, paddingHorizontal: 10, height: 40, width: 108 },
  billAmtInput: { flex: 1, fontSize: 15, fontWeight: "700", paddingVertical: 0, marginLeft: 3 },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16, paddingHorizontal: 4 },
  totalLabel: { fontSize: 14, fontWeight: "700" },
  totalValue: { fontSize: 18, fontWeight: "900" },

  // strategy segment + nav cards
  segment: { flexDirection: "row", borderRadius: 14, borderWidth: 1, padding: 4, marginTop: 12 },
  segBtn: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: 10 },
  segTxt: { fontSize: 14, fontWeight: "800" },
  navRow: { flexDirection: "row", gap: 10, marginTop: 20 },
  navCard: { flex: 1, alignItems: "center", gap: 6, borderRadius: 14, borderWidth: 1, paddingVertical: 14 },
  navCardTxt: { fontSize: 13, fontWeight: "800" },

  // compare
  compareCard: { borderRadius: 18, borderWidth: 1.5, padding: 18, marginTop: 14, gap: 8 },
  useBtn: { alignItems: "center", justifyContent: "center", borderRadius: 14, paddingVertical: 13, marginTop: 6 },
  useTxt: { fontSize: 15, fontWeight: "800" },

  // found money
  foundCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 20 },
  foundIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  foundTitle: { fontSize: 15.5, fontWeight: "800" },
  foundSub: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  chip: { borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 10 },
  chipTxt: { fontSize: 14.5, fontWeight: "800" },
  impactCard: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 18, gap: 8 },
  impactHead: { fontSize: 12.5, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase" },
  impactMsg: { fontSize: 16, fontWeight: "700", lineHeight: 23 },
  impactMeta: { fontSize: 13, fontWeight: "600" },

  // timeline (schedule + history)
  timelineRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, borderLeftWidth: 2, marginLeft: 6, paddingLeft: 16, paddingVertical: 10 },
  timelineDot: { width: 12, height: 12, borderRadius: 6, marginLeft: -23, marginTop: 2 },
  timelineName: { fontSize: 15, fontWeight: "800" },
  timelineMeta: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },

  // plan
  summary: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 16, gap: 10 },
  sumRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sumLabel: { fontSize: 14, fontWeight: "600" },
  sumValue: { fontSize: 15, fontWeight: "700" },
  divider: { height: 1, marginVertical: 2 },
  warn: { fontSize: 13, fontWeight: "500", lineHeight: 19, marginTop: 12 },
  orderLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.6, marginTop: 22, marginBottom: 4 },
  planRow: { flexDirection: "row", gap: 12, borderRadius: 16, borderWidth: 1.5, padding: 14, marginTop: 10 },
  planNum: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  planNumTxt: { fontSize: 14, fontWeight: "900" },
  planTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  planName: { flex: 1, fontSize: 16, fontWeight: "800" },
  targetPill: { fontSize: 12, fontWeight: "800" },
  planMeta: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },
  planPays: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  payChip: { fontSize: 12.5, fontWeight: "800", borderRadius: 8, overflow: "hidden", paddingHorizontal: 9, paddingVertical: 4 },

  // dashboard
  heroCard: { borderRadius: 20, borderWidth: 1, padding: 20, marginTop: 12, gap: 10 },
  heroLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.6 },
  heroValue: { fontSize: 34, fontWeight: "900", letterSpacing: -0.8 },
  progressTrack: { height: 10, borderRadius: 6, overflow: "hidden", marginTop: 4 },
  progressFill: { height: "100%", borderRadius: 6 },
  heroFoot: { flexDirection: "row", justifyContent: "space-between" },
  heroFootTxt: { fontSize: 13, fontWeight: "700" },
  statRow: { flexDirection: "row", gap: 12, marginTop: 12 },
  statCard: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, gap: 5 },
  statLabel: { fontSize: 12, fontWeight: "600" },
  statValue: { fontSize: 15.5, fontWeight: "800" },
  debtTrack: { borderRadius: 16, borderWidth: 1.5, padding: 14, marginTop: 10, gap: 12 },
  debtTrackName: { fontSize: 16, fontWeight: "800" },
  debtTrackMeta: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },
  debtActions: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 12, borderWidth: 1.5, paddingVertical: 11 },
  actionTxt: { fontSize: 13.5, fontWeight: "800" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  modalCard: { width: "100%", borderRadius: 22, padding: 22 },
  modalTitle: { fontSize: 19, fontWeight: "900" },
  modalSub: { fontSize: 14, fontWeight: "500", lineHeight: 20, marginTop: 6, marginBottom: 14 },
  applyBtn: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 16, paddingVertical: 15 },
  applyTxt: { fontSize: 15, fontWeight: "800" },
  celebrateOverlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  celebrateCard: { alignItems: "center", gap: 6, borderRadius: 22, paddingVertical: 24, paddingHorizontal: 28, marginHorizontal: 40 },
  celebrateTitle: { fontSize: 19, fontWeight: "900", textAlign: "center" },
  celebrateSub: { fontSize: 13.5, fontWeight: "500", textAlign: "center", lineHeight: 19 },

  primaryWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 24 },
  primary: { alignItems: "center", justifyContent: "center", paddingVertical: 17 },
  primaryTxt: { fontSize: 16, fontWeight: "800" },
  secondaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, borderWidth: 1.5, paddingVertical: 15, marginTop: 20 },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  exitBtn: { alignItems: "center", paddingVertical: 12, marginTop: 4 },
  exitTxt: { fontSize: 14.5, fontWeight: "700" },
});

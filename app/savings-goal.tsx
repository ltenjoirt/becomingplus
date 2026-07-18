import React, { useState, useMemo } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal,
  TextInput, KeyboardAvoidingView, Platform, Alert,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useGoals } from "../context/GoalsContext";
import { useUser, getConnectionLabel } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { ProgressBar } from "../components/ui";
import { ThemeColors } from "../constants/Themes";

const SAVINGS_GRAD: [string, string] = ["#F59E0B", "#F97316"];
const MILESTONES = [25, 50, 75, 100];

function parseDaysLeft(targetDate?: string | null): number | null {
  if (!targetDate) return null;
  let d = new Date(targetDate);
  if (isNaN(d.getTime())) {
    // try "Mon YYYY" e.g. "Dec 2025"
    const parts = targetDate.trim().split(/\s+/);
    if (parts.length >= 2) {
      d = new Date(`${parts[0]} 1, ${parts[parts.length - 1]}`);
    }
  }
  if (isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

export default function SavingsGoalScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, mode } = useUser();
  const { goals, addContribution, deleteGoal } = useGoals();
  const { goalId } = useLocalSearchParams<{ goalId: string }>();

  const [showModal, setShowModal] = useState(false);
  const [contribPlayer, setContribPlayer] = useState<"p1" | "p2">("p1");
  const [amount, setAmount] = useState("");

  const S = useMemo(() => makeStyles(colors), [colors]);
  const goal = goals.find(g => g.id === goalId);
  const labels = getConnectionLabel(user?.relationshipType);
  const isPaired = mode === "paired";

  if (!goal || goal.type !== "savings") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: colors.mutedForeground, fontSize: 15 }}>Goal not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 15 }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const target = goal.targetAmount ?? 0;
  const current = goal.currentAmount ?? 0;
  const p1 = goal.p1Contribution ?? 0;
  const p2 = goal.p2Contribution ?? 0;
  const pct = target > 0 ? Math.min((current / target) * 100, 100) : 0;
  const remaining = Math.max(target - current, 0);
  const daysLeft = parseDaysLeft(goal.targetDate);

  const openContrib = (player: "p1" | "p2") => {
    setContribPlayer(player);
    setAmount("");
    setShowModal(true);
  };

  const handleAdd = () => {
    const n = parseFloat(amount);
    if (isNaN(n) || n <= 0) return;
    addContribution(goal.id, contribPlayer, n);
    setShowModal(false);
    setAmount("");
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Gradient header */}
        <LinearGradient
          colors={["#F59E0B22", "#F9731612", colors.background]}
          style={[S.headerGrad, { paddingTop: insets.top + 12 }]}
        >
          <View style={S.navRow}>
            <Pressable style={S.iconBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[S.navTitle, { color: colors.foreground }]}>Savings Goal</Text>
            <Pressable
              style={S.iconBtn}
              onPress={() =>
                Alert.alert("Delete Goal?", "This cannot be undone.", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => { deleteGoal(goal.id); router.back(); },
                  },
                ])
              }
            >
              <Ionicons name="trash-outline" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <View style={S.hero}>
            <Text style={{ fontSize: 52, marginBottom: 10 }}>{goal.emoji}</Text>
            <Text style={[S.heroTitle, { color: colors.foreground }]}>{goal.title}</Text>
            {goal.targetDate ? (
              <View style={[S.dateBadge, { backgroundColor: "#F59E0B18", borderColor: "#F59E0B35" }]}>
                <Ionicons name="calendar-outline" size={13} color="#F59E0B" />
                <Text style={{ fontSize: 12, color: "#F59E0B", fontWeight: "700" }}>By {goal.targetDate}</Text>
              </View>
            ) : null}
          </View>
        </LinearGradient>

        <View style={S.content}>
          {/* Main progress card */}
          <View style={[S.card, { backgroundColor: colors.card }]}>
            <View style={S.amountRow}>
              <View>
                <Text style={[S.label, { color: colors.mutedForeground }]}>Saved</Text>
                <Text style={[S.bigAmount, { color: "#F59E0B" }]}>${current.toLocaleString()}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[S.label, { color: colors.mutedForeground }]}>Goal</Text>
                <Text style={[S.targetAmount, { color: colors.foreground }]}>${target.toLocaleString()}</Text>
              </View>
            </View>

            <View style={{ marginVertical: 16 }}>
              <ProgressBar progress={pct} colors={SAVINGS_GRAD} height={16} />
            </View>

            <View style={S.pctRow}>
              <View style={S.pctBadge}>
                <Text style={S.pctText}>{Math.round(pct)}% complete</Text>
              </View>
              {remaining === 0 ? (
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#22C55E" }}>🎉 Goal reached!</Text>
              ) : (
                <Text style={[S.remainText, { color: colors.mutedForeground }]}>
                  ${remaining.toLocaleString()} to go
                </Text>
              )}
            </View>

            {/* Milestone track */}
            <View style={S.milestones}>
              {MILESTONES.map(m => {
                const hit = pct >= m;
                return (
                  <View key={m} style={[S.milestone, hit && { backgroundColor: "#F59E0B15" }]}>
                    <View style={[S.mDot, { backgroundColor: hit ? "#F59E0B" : colors.border }]} />
                    <Text style={[S.mLabel, { color: hit ? "#F59E0B" : colors.mutedForeground }]}>{m}%</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Days remaining */}
          {daysLeft !== null && (
            <View style={[S.card, S.row, { backgroundColor: colors.card, gap: 14 }]}>
              <View style={[
                S.daysIcon,
                { backgroundColor: daysLeft > 0 ? "#F59E0B15" : "#EF444415" },
              ]}>
                <Ionicons name="time-outline" size={24} color={daysLeft > 0 ? "#F59E0B" : "#EF4444"} />
              </View>
              <View style={{ flex: 1 }}>
                {daysLeft > 0 ? (
                  <>
                    <Text style={[S.daysNum, { color: colors.foreground }]}>{daysLeft} days left</Text>
                    <Text style={[S.daysSub, { color: colors.mutedForeground }]}>
                      to reach your {goal.targetDate} target
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={[S.daysNum, { color: "#EF4444" }]}>Target date passed</Text>
                    <Text style={[S.daysSub, { color: colors.mutedForeground }]}>
                      {goal.targetDate} · keep saving!
                    </Text>
                  </>
                )}
              </View>
              {daysLeft > 0 && remaining > 0 && (
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 10, color: colors.mutedForeground }}>needed/day</Text>
                  <Text style={{ fontSize: 15, fontWeight: "900", color: "#F59E0B" }}>
                    ${Math.ceil(remaining / daysLeft).toLocaleString()}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Partner contributions */}
          {isPaired ? (
            <View style={[S.card, { backgroundColor: colors.card }]}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>Contributions</Text>
              <View style={S.contribCards}>
                <View style={[S.contribCard, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "28" }]}>
                  <Text style={[S.contribName, { color: colors.mutedForeground }]}>You</Text>
                  <Text style={[S.contribAmt, { color: colors.primary }]}>${p1.toLocaleString()}</Text>
                  <View style={{ marginTop: 8 }}>
                    <ProgressBar
                      progress={target > 0 ? Math.min((p1 / target) * 100, 100) : 0}
                      colors={[colors.primary, colors.purple]}
                      height={5}
                    />
                  </View>
                  <Text style={[S.contribPct, { color: colors.mutedForeground }]}>
                    {target > 0 ? Math.round((p1 / target) * 100) : 0}% of goal
                  </Text>
                </View>
                <View style={[S.contribCard, { backgroundColor: colors.accent + "10", borderColor: colors.accent + "28" }]}>
                  <Text style={[S.contribName, { color: colors.mutedForeground }]}>{labels.PartnerWord}</Text>
                  <Text style={[S.contribAmt, { color: colors.accent }]}>${p2.toLocaleString()}</Text>
                  <View style={{ marginTop: 8 }}>
                    <ProgressBar
                      progress={target > 0 ? Math.min((p2 / target) * 100, 100) : 0}
                      colors={[colors.accent, colors.gold]}
                      height={5}
                    />
                  </View>
                  <Text style={[S.contribPct, { color: colors.mutedForeground }]}>
                    {target > 0 ? Math.round((p2 / target) * 100) : 0}% of goal
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={[S.card, { backgroundColor: colors.card }]}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>Your Progress</Text>
              <Text style={{ fontSize: 30, fontWeight: "900", color: "#F59E0B", marginTop: 4 }}>
                ${p1.toLocaleString()}
              </Text>
              <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: 2 }}>contributed so far</Text>
            </View>
          )}

          {/* Contribution buttons */}
          <View style={{ gap: 10 }}>
            <Pressable
              style={[S.addBtn, { backgroundColor: "#F59E0B18", borderColor: "#F59E0B45" }]}
              onPress={() => openContrib("p1")}
            >
              <Ionicons name="add-circle" size={20} color="#F59E0B" />
              <Text style={[S.addBtnText, { color: "#F59E0B" }]}>Add My Contribution</Text>
            </Pressable>
            {isPaired && (
              <Pressable
                style={[S.addBtn, { backgroundColor: colors.accent + "15", borderColor: colors.accent + "45" }]}
                onPress={() => openContrib("p2")}
              >
                <Ionicons name="add-circle" size={20} color={colors.accent} />
                <Text style={[S.addBtnText, { color: colors.accent }]}>
                  Add {labels.PartnerWord}'s Contribution
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Contribution modal */}
      <Modal visible={showModal} animationType="slide" transparent>
        <KeyboardAvoidingView style={S.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={[S.modalSheet, { backgroundColor: colors.background }]}>
            <View style={[S.handle, { backgroundColor: colors.border }]} />
            <Text style={[S.modalTitle, { color: colors.foreground }]}>
              Add Contribution
            </Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: -8 }}>
              {contribPlayer === "p1" ? "Your contribution" : `${labels.PartnerWord}'s contribution`} · {goal.title}
            </Text>

            <TextInput
              style={[S.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border + "60" }]}
              placeholder="Enter amount (e.g. 500)"
              placeholderTextColor={colors.mutedForeground}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              autoFocus
            />

            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              {["50", "100", "250", "500", "1000"].map(q => (
                <Pressable
                  key={q}
                  onPress={() => setAmount(q)}
                  style={[
                    S.quickChip,
                    {
                      backgroundColor: amount === q ? "#F59E0B18" : colors.surface,
                      borderColor: amount === q ? "#F59E0B55" : colors.border + "50",
                    },
                  ]}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: amount === q ? "#F59E0B" : colors.mutedForeground }}>
                    ${q}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={S.modalBtns}>
              <Pressable
                style={[S.cancelBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
                onPress={() => { setShowModal(false); setAmount(""); }}
              >
                <Text style={[S.cancelText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[S.confirmBtn, !amount.trim() && { opacity: 0.4 }]}
                onPress={handleAdd}
                disabled={!amount.trim()}
              >
                <LinearGradient colors={SAVINGS_GRAD} style={S.confirmGrad}>
                  <Text style={S.confirmText}>Add ${amount || "0"}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  headerGrad:   { paddingHorizontal: 20, paddingBottom: 28 },
  navRow:       { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  navTitle:     { fontSize: 16, fontWeight: "700" },
  iconBtn:      { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  hero:         { alignItems: "center", gap: 6, paddingBottom: 4 },
  heroTitle:    { fontSize: 26, fontWeight: "900", letterSpacing: -0.5, textAlign: "center" },
  dateBadge:    { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, marginTop: 4 },
  content:      { paddingHorizontal: 20, gap: 14 },
  card:         { borderRadius: 20, padding: 18, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  row:          { flexDirection: "row", alignItems: "center" },
  amountRow:    { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  label:        { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 },
  bigAmount:    { fontSize: 36, fontWeight: "900", letterSpacing: -1 },
  targetAmount: { fontSize: 20, fontWeight: "800" },
  pctRow:       { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pctBadge:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: "#F59E0B18" },
  pctText:      { fontSize: 13, fontWeight: "800", color: "#F59E0B" },
  remainText:   { fontSize: 13, fontWeight: "600" },
  milestones:   { flexDirection: "row", gap: 8, marginTop: 16, justifyContent: "space-between" },
  milestone:    { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 10, gap: 5 },
  mDot:         { width: 8, height: 8, borderRadius: 4 },
  mLabel:       { fontSize: 11, fontWeight: "700" },
  daysIcon:     { width: 50, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  daysNum:      { fontSize: 16, fontWeight: "800" },
  daysSub:      { fontSize: 12, marginTop: 2 },
  sectionLabel: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 },
  contribCards: { flexDirection: "row", gap: 10 },
  contribCard:  { flex: 1, borderRadius: 14, padding: 12, borderWidth: 1 },
  contribName:  { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.4 },
  contribAmt:   { fontSize: 22, fontWeight: "900", marginTop: 3 },
  contribPct:   { fontSize: 10, fontWeight: "600", marginTop: 5 },
  addBtn:       { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 18, paddingVertical: 16, borderRadius: 16, borderWidth: 1.5 },
  addBtnText:   { fontSize: 15, fontWeight: "700" },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  modalSheet:   { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 44, gap: 14 },
  handle:       { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 4 },
  modalTitle:   { fontSize: 20, fontWeight: "800" },
  input:        { borderRadius: 14, padding: 14, fontSize: 16, borderWidth: 1 },
  quickChip:    { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  modalBtns:    { flexDirection: "row", gap: 12, marginTop: 4 },
  cancelBtn:    { flex: 1, padding: 16, borderRadius: 14, alignItems: "center", borderWidth: 1 },
  cancelText:   { fontSize: 15, fontWeight: "700" },
  confirmBtn:   { flex: 1, borderRadius: 14, overflow: "hidden" },
  confirmGrad:  { padding: 16, alignItems: "center" },
  confirmText:  { fontSize: 15, fontWeight: "700", color: "#fff" },
});

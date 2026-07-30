import React, { useMemo } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useWorkload } from "../context/WorkloadContext";

// ── Split Ring ─────────────────────────────────────────────────────────────────

function SplitRing({
  userPct, partnerPct, size = 140, stroke = 14, userColor, partnerColor,
}: {
  userPct: number; partnerPct: number;
  size?: number; stroke?: number;
  userColor: string; partnerColor: string;
}) {
  const r   = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const cx  = size / 2;
  const cy  = size / 2;

  const userArc    = (userPct / 100) * circ;
  const partnerArc = (partnerPct / 100) * circ;

  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
      {/* Track */}
      <Circle cx={cx} cy={cy} r={r} stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} fill="none" />
      {/* Partner arc (draws first, underneath) */}
      <Circle
        cx={cx} cy={cy} r={r}
        stroke={partnerColor}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={`${partnerArc} ${circ - partnerArc}`}
        strokeDashoffset={-userArc}
        strokeLinecap="round"
      />
      {/* User arc */}
      <Circle
        cx={cx} cy={cy} r={r}
        stroke={userColor}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={`${userArc} ${circ - userArc}`}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function StatCard({ label, value, sub, icon, color, bg }: {
  label: string; value: string; sub?: string; icon: string; color: string; bg: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
      <View style={[styles.statIconWrap, { backgroundColor: bg }]}>
        <Ionicons name={icon as any} size={18} color={color} />
      </View>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {sub && <Text style={[styles.statSub, { color: color }]}>{sub}</Text>}
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────

export default function HouseholdBalanceScreen() {
  const insets   = useSafeAreaInsets();
  const router   = useRouter();
  const { colors } = useTheme();
  const { user, partner, mode } = useUser();
  const { tasks, progress, analytics } = useWorkload();

  const myName      = user?.name    ?? "You";
  const partnerName = partner?.name ?? "Partner";
  const isPaired    = mode === "paired";

  const completedThisWeek = useMemo(() => {
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const ws = weekStart.toISOString().split("T")[0];
    return {
      user:    tasks.filter(t => t.completed && t.assignedToUserId === (user?.inviteCode ?? "") && (t.completedAt ?? "") >= ws).length,
      partner: tasks.filter(t => t.completed && t.assignedToUserId === (partner?.inviteCode ?? "") && (t.completedAt ?? "") >= ws).length,
    };
  }, [tasks, user?.inviteCode, partner?.inviteCode]);

  const fairnessLabel = analytics?.fairness === "balanced" ? "Balanced ✓" : "Uneven";
  const fairnessColor = analytics?.fairness === "balanced" ? "#22C55E" : "#F59E0B";

  const carrierLabel = analytics?.carrier === "balanced"
    ? "Both pulling equally"
    : analytics?.carrier === "user"
      ? `${myName} is carrying the load`
      : `${partnerName} is carrying the load`;

  if (!isPaired) {
    return (
      <View style={[styles.emptyScreen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={[styles.screenTitle, { color: colors.foreground }]}>Household Balance</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.emptyCenter}>
          <Text style={{ fontSize: 52 }}>⚖️</Text>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Couple Feature</Text>
          <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>
            Connect with your partner to track household task balance, fairness scores, and contribution splits.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: 120 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <LinearGradient colors={["#1a1a0a", "#0d0d0d"]} style={[styles.heroHeader, { paddingTop: insets.top + 16 }]}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={24} color="rgba(255,255,255,0.8)" />
          </Pressable>
          <Text style={[styles.screenTitle, { color: "#fff" }]}>Household Balance</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Ring + Legend */}
        <View style={styles.ringSection}>
          <View style={{ position: "relative", alignItems: "center", justifyContent: "center" }}>
            <SplitRing
              userPct={analytics?.userCompletedPct ?? 50}
              partnerPct={analytics?.partnerCompletedPct ?? 50}
              size={160}
              stroke={16}
              userColor={colors.primary}
              partnerColor="#F0427A"
            />
            <View style={styles.ringCenter}>
              <Text style={styles.ringLabel}>Balance</Text>
              <Text style={[styles.ringFairness, { color: fairnessColor }]}>{fairnessLabel}</Text>
            </View>
          </View>

          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
              <Text style={styles.legendName}>{myName}</Text>
              <Text style={[styles.legendPct, { color: colors.primary }]}>{analytics?.userCompletedPct ?? 50}%</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: "#F0427A" }]} />
              <Text style={styles.legendName}>{partnerName}</Text>
              <Text style={[styles.legendPct, { color: "#F0427A" }]}>{analytics?.partnerCompletedPct ?? 50}%</Text>
            </View>
          </View>
        </View>

        {/* Carrier insight */}
        <View style={styles.insightBox}>
          <Ionicons name="sparkles" size={14} color="#F59E0B" />
          <Text style={styles.insightText}>{carrierLabel}</Text>
        </View>
      </LinearGradient>

      {/* Stats Grid */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>THIS WEEK</Text>
        <View style={styles.statsGrid}>
          <StatCard
            label={`${myName}'s Tasks`}
            value={String(completedThisWeek.user)}
            sub="completed"
            icon="person-outline"
            color={colors.primary}
            bg={colors.primary + "18"}
          />
          <StatCard
            label={`${partnerName}'s Tasks`}
            value={String(completedThisWeek.partner)}
            sub="completed"
            icon="person-outline"
            color="#F0427A"
            bg="#F0427A18"
          />
          <StatCard
            label="Fairness Score"
            value={fairnessLabel}
            icon="scale-outline"
            color={fairnessColor}
            bg={fairnessColor + "18"}
          />
          <StatCard
            label="Overall Done"
            value={`${progress.overallProgress}%`}
            sub="completion rate"
            icon="checkmark-circle-outline"
            color="#22C55E"
            bg="#22C55E18"
          />
        </View>
      </View>

      {/* Completion bars */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>TASK COMPLETION RATE</Text>
        <View style={[styles.barCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          {[
            { id: "me",      name: myName,      rate: progress.userRate,    done: progress.userDone,    total: progress.userTotal,    color: colors.primary },
            { id: "partner", name: partnerName, rate: progress.partnerRate, done: progress.partnerDone, total: progress.partnerTotal, color: "#F0427A"       },
          ].map(row => (
            <View key={row.id} style={styles.barRow}>
              <Text style={[styles.barName, { color: colors.foreground }]}>{row.name}</Text>
              <View style={styles.barTrack}>
                <View style={{ height: 8, backgroundColor: colors.border + "30", borderRadius: 4, overflow: "hidden" }}>
                  <LinearGradient
                    colors={[row.color, row.color + "AA"]}
                    style={[styles.barFill, { width: `${row.rate}%` as any }]}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  />
                </View>
              </View>
              <Text style={[styles.barPct, { color: row.color }]}>{row.rate}%</Text>
              <Text style={[styles.barCount, { color: colors.mutedForeground }]}>{row.done}/{row.total}</Text>
            </View>
          ))}

          {/* Shared tasks */}
          {progress.sharedTotal > 0 && (
            <View style={styles.barRow}>
              <Text style={[styles.barName, { color: colors.foreground }]}>Shared</Text>
              <View style={styles.barTrack}>
                <View style={{ height: 8, backgroundColor: colors.border + "30", borderRadius: 4, overflow: "hidden" }}>
                  <View style={[styles.barFill, { width: `${progress.sharedTotal > 0 ? Math.round((progress.sharedDone / progress.sharedTotal) * 100) : 0}%` as any, backgroundColor: "#F59E0B" }]} />
                </View>
              </View>
              <Text style={[styles.barPct, { color: "#F59E0B" }]}>
                {progress.sharedTotal > 0 ? Math.round((progress.sharedDone / progress.sharedTotal) * 100) : 0}%
              </Text>
              <Text style={[styles.barCount, { color: colors.mutedForeground }]}>{progress.sharedDone}/{progress.sharedTotal}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Share breakdown */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>CONTRIBUTION SPLIT</Text>
        <View style={[styles.splitCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          <View style={styles.splitBar}>
            <LinearGradient
              colors={[colors.primary, colors.accent]}
              style={[styles.splitSegment, { flex: progress.userSharePct }]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            />
            <View style={[styles.splitSegment, { flex: progress.partnerSharePct, backgroundColor: "#F0427A" }]} />
          </View>
          <View style={styles.splitLabels}>
            <Text style={[styles.splitPct, { color: colors.primary }]}>{myName}: {progress.userSharePct}%</Text>
            <Text style={[styles.splitPct, { color: "#F0427A" }]}>{partnerName}: {progress.partnerSharePct}%</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyScreen:  { flex: 1 },
  emptyCenter:  { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 12 },
  emptyTitle:   { fontSize: 22, fontWeight: "800", textAlign: "center" },
  emptySub:     { fontSize: 14, textAlign: "center", lineHeight: 22 },
  heroHeader:   { paddingBottom: 24, paddingHorizontal: 20, gap: 20 },
  headerRow:    { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  screenTitle:  { fontSize: 18, fontWeight: "800" },
  ringSection:  { flexDirection: "row", alignItems: "center", gap: 20, justifyContent: "center" },
  ringCenter:   { position: "absolute", alignItems: "center", gap: 2 },
  ringLabel:    { fontSize: 11, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: 0.5 },
  ringFairness: { fontSize: 14, fontWeight: "800" },
  legend:       { gap: 10 },
  legendItem:   { flexDirection: "row", alignItems: "center", gap: 8 },
  legendDot:    { width: 10, height: 10, borderRadius: 5 },
  legendName:   { flex: 1, fontSize: 14, color: "rgba(255,255,255,0.8)", fontWeight: "600" },
  legendPct:    { fontSize: 15, fontWeight: "800" },
  insightBox:   { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F59E0B10", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#F59E0B25" },
  insightText:  { fontSize: 13, color: "#F59E0B", fontWeight: "600", flex: 1 },
  section:      { padding: 20, gap: 12 },
  sectionTitle: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  statsGrid:    { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard:     { width: "47%", borderRadius: 14, padding: 14, gap: 6, borderWidth: 1, alignItems: "flex-start" },
  statIconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  statValue:    { fontSize: 20, fontWeight: "800" },
  statLabel:    { fontSize: 11, fontWeight: "600" },
  statSub:      { fontSize: 11, fontWeight: "700" },
  barCard:      { borderRadius: 16, padding: 16, gap: 14, borderWidth: 1 },
  barRow:       { flexDirection: "row", alignItems: "center", gap: 8 },
  barName:      { width: 60, fontSize: 13, fontWeight: "600" },
  barTrack:     { flex: 1 },
  barFill:      { height: 8, borderRadius: 4 },
  barPct:       { width: 36, fontSize: 12, fontWeight: "800", textAlign: "right" },
  barCount:     { width: 36, fontSize: 11, textAlign: "right" },
  splitCard:    { borderRadius: 16, padding: 16, gap: 12, borderWidth: 1 },
  splitBar:     { height: 14, flexDirection: "row", borderRadius: 7, overflow: "hidden", gap: 2 },
  splitSegment: { height: 14 },
  splitLabels:  { flexDirection: "row", justifyContent: "space-between" },
  splitPct:     { fontSize: 13, fontWeight: "700" },
});

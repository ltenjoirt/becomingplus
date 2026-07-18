import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useChallenges, ChecklistItem } from "../context/ChallengesContext";
import { ConfettiOverlay } from "../components/ConfettiOverlay";

// Home Project's dedicated screen — the AI-generated, phased roadmap lives
// here (not the generic GrowTogetherDashboard, which just shows a summary
// card that links in), since a project needs its own phase grouping,
// per-task assignment, and budget/timeframe chips that don't fit the
// universal ring/streak shell used by every other Grow Together activity.

type Assignee = "p1" | "p2" | "both";

function nextAssignment(current: Assignee | undefined, myPlayer: Assignee): Assignee {
  const otherPlayer: Assignee = myPlayer === "p1" ? "p2" : "p1";
  if (!current) return myPlayer;
  if (current === myPlayer) return otherPlayer;
  if (current === otherPlayer) return "both";
  return myPlayer;
}

function milestoneCopy(pct: number): string {
  if (pct >= 100) return "Project Finished 🎉";
  if (pct >= 50)  return "Halfway There";
  return "25% Complete";
}

export default function HomeProjectScreen() {
  const { challengeId } = useLocalSearchParams<{ challengeId: string }>();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const { activeChallenges, completedChallenges, toggleChecklistItem, assignChecklistItem } = useChallenges();
  const S = makeStyles(colors);

  const challenge = useMemo(
    () => [...activeChallenges, ...completedChallenges].find(c => c.id === challengeId),
    [activeChallenges, completedChallenges, challengeId]
  );

  const myPlayer: Assignee = challenge?.createdBy === user?.inviteCode ? "p1" : "p2";
  const partnerName = partner?.name ?? "Partner";

  const checklist = challenge?.checklist ?? [];
  const total     = Math.max(checklist.length, 1);
  const done      = checklist.filter(i => i.done).length;
  const pct       = Math.round((done / total) * 100);
  const isComplete = challenge?.status === "completed";

  // ── Milestone celebration: fire once per threshold crossing, this session ──
  const [celebrate, setCelebrate] = useState<string | null>(null);
  const prevPctRef = useRef(pct);
  useEffect(() => {
    const prev = prevPctRef.current;
    const crossed = [25, 50, 100].find(m => prev < m && pct >= m);
    if (crossed) {
      setCelebrate(milestoneCopy(crossed));
      const t = setTimeout(() => setCelebrate(null), 2600);
      prevPctRef.current = pct;
      return () => clearTimeout(t);
    }
    prevPctRef.current = pct;
  }, [pct]);

  const phases = useMemo(() => {
    const order: string[] = [];
    const byPhase: Record<string, ChecklistItem[]> = {};
    for (const item of checklist) {
      const key = item.phase ?? "Tasks";
      if (!byPhase[key]) { byPhase[key] = []; order.push(key); }
      byPhase[key].push(item);
    }
    return order.map(name => ({ name, items: byPhase[name] }));
  }, [checklist]);

  if (!challenge) {
    return (
      <View style={[S.screen, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }]}>
        <Ionicons name="construct-outline" size={40} color={colors.mutedForeground} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground, textAlign: "center" }}>No active Home Project</Text>
        <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center" }}>Start one from Grow Together → Home.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[S.screen, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.navBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <View style={{ alignItems: "center", flex: 1 }}>
          <Text style={S.headerEyebrow}>{isComplete ? "Project Finished" : "Home Project"}</Text>
          <Text style={[S.headerTitle, { color: colors.foreground }]} numberOfLines={1}>{challenge.title}</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 16 }} showsVerticalScrollIndicator={false}>
        {/* ── Overall progress ── */}
        <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>OVERALL PROGRESS</Text>
            <Text style={[S.pctText, { color: colors.primary }]}>{pct}%</Text>
          </View>
          <View style={[S.trackBg, { backgroundColor: colors.border + "30" }]}>
            <LinearGradient colors={[colors.primary, colors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[S.trackFill, { width: `${pct}%` }]} />
          </View>
          <Text style={{ fontSize: 12.5, fontWeight: "600", color: colors.mutedForeground }}>{done} of {checklist.length} tasks completed</Text>

          {(challenge.estimatedTimeframe || challenge.estimatedBudget) && (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
              {!!challenge.estimatedTimeframe && (
                <View style={[S.chip, { backgroundColor: colors.primary + "12" }]}>
                  <Ionicons name="time-outline" size={13} color={colors.primary} />
                  <Text style={[S.chipText, { color: colors.primary }]}>{challenge.estimatedTimeframe}</Text>
                </View>
              )}
              {!!challenge.estimatedBudget && (
                <View style={[S.chip, { backgroundColor: colors.gold + "16" }]}>
                  <Ionicons name="wallet-outline" size={13} color={colors.gold} />
                  <Text style={[S.chipText, { color: colors.gold }]}>{challenge.estimatedBudget}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {isComplete && (
          <View style={[S.card, { backgroundColor: "#22C55E12", borderColor: "#22C55E40", alignItems: "center", gap: 6 }]}>
            <Text style={{ fontSize: 32 }}>🎉</Text>
            <Text style={{ fontSize: 16, fontWeight: "800", color: colors.foreground }}>Project Finished!</Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center" }}>You tackled this one together.</Text>
          </View>
        )}

        {/* ── Phased roadmap ── */}
        {phases.map(phase => (
          <View key={phase.name} style={{ gap: 10 }}>
            <Text style={[S.phaseLabel, { color: colors.foreground }]}>{phase.name}</Text>
            <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "40", gap: 4 }]}>
              {phase.items.map(item => {
                const assignLabel = item.assignedTo === myPlayer ? "Me" : item.assignedTo === "both" ? "Both" : item.assignedTo ? partnerName : "Assign";
                return (
                  <View key={item.id} style={S.taskRow}>
                    <Pressable onPress={() => toggleChecklistItem(challenge.id, item.id)} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                      <Ionicons
                        name={item.done ? "checkbox" : "square-outline"}
                        size={21}
                        color={item.done ? colors.primary : colors.mutedForeground}
                      />
                      <Text
                        style={[
                          S.taskLabel,
                          { color: item.done ? colors.mutedForeground : colors.foreground, textDecorationLine: item.done ? "line-through" : "none" },
                        ]}
                        numberOfLines={2}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => assignChecklistItem(challenge.id, item.id, nextAssignment(item.assignedTo, myPlayer))}
                      style={[S.assignPill, { backgroundColor: item.assignedTo ? colors.primary + "16" : colors.border + "20" }]}
                    >
                      <Text style={[S.assignPillText, { color: item.assignedTo ? colors.primary : colors.mutedForeground }]}>{assignLabel}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>

      <ConfettiOverlay active={!!celebrate} palette={["#22C55E", colors.primary, colors.gold, colors.purple]} />
      {celebrate && (
        <View pointerEvents="none" style={S.milestoneBannerWrap}>
          <View style={[S.milestoneBanner, { backgroundColor: colors.foreground }]}>
            <Text style={[S.milestoneBannerText, { color: colors.background }]}>{celebrate}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingBottom: 12, gap: 4 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerEyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase", color: "#8B8B96" },
  headerTitle: { fontSize: 16, fontWeight: "800", marginTop: 1 },

  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  pctText: { fontSize: 15, fontWeight: "800" },
  trackBg: { height: 10, borderRadius: 6, overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 6 },

  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  chipText: { fontSize: 12, fontWeight: "700" },

  phaseLabel: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2, marginLeft: 2 },
  taskRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  taskLabel: { flex: 1, fontSize: 14.5, fontWeight: "600" },
  assignPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  assignPillText: { fontSize: 11.5, fontWeight: "800" },

  milestoneBannerWrap: { position: "absolute", top: "42%", left: 0, right: 0, alignItems: "center" },
  milestoneBanner: { paddingHorizontal: 22, paddingVertical: 14, borderRadius: 20 },
  milestoneBannerText: { fontSize: 18, fontWeight: "800" },
});

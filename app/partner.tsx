import React, { useState } from "react";
import {
  View, Text, ScrollView, Pressable, Image, StyleSheet, Alert, Share,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useGoals } from "../context/GoalsContext";
import { useChallenges } from "../context/ChallengesContext";
import { useStreak } from "../context/StreakContext";
import { ProgressBar } from "../components/ui";

function Avatar({ uri, name, size = 80 }: { uri?: string; name?: string; size?: number }) {
  const initials = (name ?? "?").split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
  if (uri) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  }
  return (
    <LinearGradient colors={["#F0427A", "#F4724A"]} style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.35, fontWeight: "800", color: "#fff" }}>{initials}</Text>
    </LinearGradient>
  );
}

function formatConnectedDate(isoDate?: string): string {
  if (!isoDate) return "Unknown";
  try {
    const d = new Date(isoDate);
    return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  } catch { return isoDate; }
}

function daysSince(isoDate?: string): number {
  if (!isoDate) return 0;
  try {
    return Math.floor((Date.now() - new Date(isoDate).getTime()) / 86_400_000);
  } catch { return 0; }
}

export default function PartnerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user, partner, mode } = useUser();
  const { goals } = useGoals();
  const { activeChallenges } = useChallenges();
  const { streak } = useStreak();

  const [nudgeSent, setNudgeSent] = useState(false);

  const activeGoals      = goals.filter(g => !g.paused && g.progress < 100);
  const connectedDays    = daysSince(partner?.connectedSince);

  const handleNudge = () => {
    setNudgeSent(true);
    Alert.alert("Nudge Sent", `${partner?.name} has been nudged to get back on track.`);
    setTimeout(() => setNudgeSent(false), 3000);
  };

  const handleEncouragement = () => {
    Alert.alert("Encouragement Sent", `A little love has been sent to ${partner?.name}.`);
  };

  const handleInviteChallenge = () => {
    router.push("/challenges" as any);
  };

  const handleShare = () => {
    Share.share({ message: `Connect with me on Us+! Use invite code: ${user?.inviteCode}` });
  };

  if (mode !== "paired" || !partner) {
    return (
      <View style={[styles.emptyScreen, { backgroundColor: colors.background, paddingTop: insets.top + 24 }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={styles.emptyCenter}>
          <Ionicons name="heart-outline" size={56} color={colors.primary} style={{ marginBottom: 16 }} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No Partner Yet</Text>
          <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>
            Connect with your partner to see their profile, goals, and activity here.
          </Text>
          <Pressable style={[styles.connectBtn, { backgroundColor: colors.primary }]} onPress={handleShare}>
            <Ionicons name="share-outline" size={16} color="#fff" />
            <Text style={styles.connectBtnText}>Share My Invite Code</Text>
          </Pressable>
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
      {/* Hero */}
      <LinearGradient colors={["#1a0a0f", "#0d0d0d"]} style={[styles.hero, { paddingTop: insets.top + 16 }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="rgba(255,255,255,0.8)" />
        </Pressable>

        <View style={styles.heroContent}>
          <View style={styles.avatarWrap}>
            <Avatar uri={partner.profilePicture} name={partner.name} size={88} />
            <LinearGradient colors={[colors.primary, colors.accent]} style={styles.avatarRing} />
          </View>
          <Text style={styles.heroName}>{partner.name}</Text>
          <View style={styles.heroBadge}>
            <Ionicons name="heart" size={12} color="#F0427A" />
            <Text style={styles.heroBadgeText}>Connected {connectedDays} days ago</Text>
          </View>
          <Text style={styles.heroDate}>Since {formatConnectedDate(partner.connectedSince)}</Text>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue} selectable={false}>{activeGoals.length}</Text>
            <Text style={styles.statLabel}>Active Goals</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{activeChallenges.length}</Text>
            <Text style={styles.statLabel}>Challenges</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, justifyContent: "center" }}>
              <Ionicons name="flame" size={14} color="#F59E0B" />
              <Text style={styles.statValue}>{streak.couple}</Text>
            </View>
            <Text style={styles.statLabel}>Couple Streak</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>QUICK ACTIONS</Text>
        <View style={styles.actionRow}>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
            onPress={handleNudge}
          >
            <Ionicons name="notifications-outline" size={24} color={nudgeSent ? "#22C55E" : colors.primary} />
            <Text style={[styles.actionLabel, { color: nudgeSent ? "#22C55E" : colors.foreground }]}>{nudgeSent ? "Sent!" : "Nudge"}</Text>
          </Pressable>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
            onPress={handleEncouragement}
          >
            <Ionicons name="heart-outline" size={24} color="#F0427A" />
            <Text style={[styles.actionLabel, { color: colors.foreground }]}>Encourage</Text>
          </Pressable>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
            onPress={handleInviteChallenge}
          >
            <Ionicons name="trophy-outline" size={24} color={colors.accent} />
            <Text style={[styles.actionLabel, { color: colors.foreground }]}>Challenge</Text>
          </Pressable>
        </View>
      </View>

      {/* Active Goals */}
      {activeGoals.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>SHARED GOALS</Text>
          <View style={{ gap: 10 }}>
            {activeGoals.slice(0, 4).map(goal => (
              <View key={goal.id} style={[styles.goalCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                <View style={styles.goalHeader}>
                  <Text style={{ fontSize: 20 }}>{goal.emoji}</Text>
                  <Text style={[styles.goalTitle, { color: colors.foreground }]} numberOfLines={1}>{goal.title}</Text>
                  <Text style={[styles.goalPct, { color: goal.gradientColors[0] }]}>{goal.progress}%</Text>
                </View>
                <ProgressBar progress={goal.progress} colors={goal.gradientColors} height={6} />
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Active Challenges */}
      {activeChallenges.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ACTIVE CHALLENGES</Text>
          <View style={{ gap: 8 }}>
            {activeChallenges.slice(0, 3).map(c => {
              const myPct = c.total > 0 ? Math.min((c.p1Progress / c.total) * 100, 100) : 0;
              const theirPct = c.total > 0 ? Math.min((c.p2Progress / c.total) * 100, 100) : 0;
              return (
                <View key={c.id} style={[styles.challengeCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                  <Text style={[styles.challengeTitle, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
                  <View style={styles.challengeRow}>
                    <Text style={[styles.challengeName, { color: colors.mutedForeground }]}>{user?.name ?? "You"}</Text>
                    <View style={styles.challengeBar}>
                      <View style={[styles.challengeFill, { width: `${myPct}%` as any, backgroundColor: colors.primary }]} />
                    </View>
                    <Text style={[styles.challengeCount, { color: colors.primary }]}>{c.p1Progress}/{c.total}</Text>
                  </View>
                  <View style={styles.challengeRow}>
                    <Text style={[styles.challengeName, { color: colors.mutedForeground }]}>{partner.name}</Text>
                    <View style={styles.challengeBar}>
                      <View style={[styles.challengeFill, { width: `${theirPct}%` as any, backgroundColor: "#F0427A" }]} />
                    </View>
                    <Text style={[styles.challengeCount, { color: "#F0427A" }]}>{c.p2Progress}/{c.total}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {activeGoals.length === 0 && activeChallenges.length === 0 && (
        <View style={styles.emptyState}>
          <Ionicons name="leaf-outline" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.mutedForeground }]}>No shared activity yet</Text>
          <Text style={[styles.emptySub, { color: colors.mutedForeground, fontSize: 13 }]}>
            Start a goal or challenge together to track your progress here.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyScreen:  { flex: 1 },
  emptyCenter:  { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 12 },
  emptyTitle:   { fontSize: 22, fontWeight: "800", textAlign: "center" },
  emptySub:     { fontSize: 14, textAlign: "center", lineHeight: 22 },
  connectBtn:   { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14, marginTop: 8 },
  connectBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  emptyState:   { alignItems: "center", paddingVertical: 48, gap: 10, paddingHorizontal: 32 },
  hero:         { paddingBottom: 24, paddingHorizontal: 24, gap: 20 },
  backBtn:      { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  heroContent:  { alignItems: "center", gap: 8 },
  avatarWrap:   { position: "relative" },
  avatarRing:   { position: "absolute", top: -3, left: -3, right: -3, bottom: -3, borderRadius: 50, opacity: 0.6, zIndex: -1 },
  heroName:     { fontSize: 24, fontWeight: "800", color: "#fff", marginTop: 8 },
  heroBadge:    { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#F0427A15", borderRadius: 20, paddingVertical: 4, paddingHorizontal: 10 },
  heroBadgeText:{ fontSize: 12, color: "#F0427A", fontWeight: "600" },
  heroDate:     { fontSize: 12, color: "rgba(255,255,255,0.4)" },
  statsRow:     { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 16, paddingVertical: 16, paddingHorizontal: 12 },
  statItem:     { flex: 1, alignItems: "center", gap: 3 },
  statValue:    { fontSize: 15, fontWeight: "800", color: "#fff" },
  statLabel:    { fontSize: 9, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: 0.4, fontWeight: "600" },
  statDivider:  { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: "rgba(255,255,255,0.15)" },
  section:      { padding: 20, gap: 12 },
  sectionTitle: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  actionRow:    { flexDirection: "row", gap: 10 },
  actionBtn:    { flex: 1, alignItems: "center", paddingVertical: 16, borderRadius: 16, gap: 6, borderWidth: 1 },
  actionLabel:  { fontSize: 12, fontWeight: "700" },
  goalCard:     { borderRadius: 14, padding: 14, gap: 10, borderWidth: 1 },
  goalHeader:   { flexDirection: "row", alignItems: "center", gap: 10 },
  goalTitle:    { flex: 1, fontSize: 14, fontWeight: "700" },
  goalPct:      { fontSize: 13, fontWeight: "800" },
  challengeCard:{ borderRadius: 14, padding: 14, gap: 10, borderWidth: 1 },
  challengeTitle:{ fontSize: 14, fontWeight: "700" },
  challengeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  challengeName:{ width: 60, fontSize: 11, fontWeight: "600" },
  challengeBar: { flex: 1, height: 6, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 3, overflow: "hidden" },
  challengeFill:{ height: 6, borderRadius: 3 },
  challengeCount:{ fontSize: 11, fontWeight: "700", width: 36, textAlign: "right" },
});

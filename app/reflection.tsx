import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import {
  useReflectionHistory, useSharedReflections, calcReflectionStreak,
} from "../lib/reflectionService";

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function ReflectionHomeScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const coupleId = user?.inviteCode
    ? (partner?.inviteCode ? [user.inviteCode, partner.inviteCode].sort().join("_") : user.inviteCode)
    : null;

  const { entries, loading } = useReflectionHistory(user?.inviteCode ?? null);
  const { entries: shared }  = useSharedReflections(coupleId);
  const streak = calcReflectionStreak(entries);
  const myName = user?.name ?? "You";

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <View style={S.header}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Reflection</Text>
          <View style={{ width: 40 }} />
        </View>

        <Text style={S.subtitle}>
          A quiet moment to check in with yourself, before you check in with each other.
        </Text>

        {/* Primary CTA */}
        <Pressable onPress={() => router.push("/reflection-session" as any)} style={S.cta}>
          <View style={S.ctaIconWrap}>
            <Ionicons name="moon-outline" size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.ctaTitle}>Start Reflection</Text>
            <Text style={S.ctaSub}>A few private prompts, just for you</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#fff" />
        </Pressable>

        {/* Stats */}
        {!loading && entries.length > 0 && (
          <View style={S.statsRow}>
            <View style={S.statCard}>
              <Text style={S.statValue}>{streak}</Text>
              <Text style={S.statLabel}>Day streak</Text>
            </View>
            <View style={S.statCard}>
              <Text style={S.statValue}>{entries.length}</Text>
              <Text style={S.statLabel}>Reflections</Text>
            </View>
          </View>
        )}

        {/* Private history */}
        <Text style={S.sectionLabel}>YOUR PRIVATE REFLECTIONS</Text>
        {!loading && entries.length === 0 ? (
          <View style={S.emptyWrap}>
            <Ionicons name="moon-outline" size={30} color={colors.mutedForeground} />
            <Text style={S.emptyText}>Nothing here yet — your reflections are just for you, unless you choose to share one.</Text>
          </View>
        ) : (
          entries.slice(0, 10).map(e => (
            <View key={e.id} style={S.entryCard}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={S.entryDate}>{fmtDate(e.createdAt)}</Text>
                {e.shared && (
                  <View style={S.sharedPill}>
                    <Ionicons name="people-outline" size={11} color={colors.primary} />
                    <Text style={S.sharedPillText}>Shared</Text>
                  </View>
                )}
              </View>
              <Text style={S.entryPrompt} numberOfLines={2}>{e.promptText}</Text>
              {!!e.notes && (
                <Text style={S.entryNotes} numberOfLines={3}>{e.notes}</Text>
              )}
            </View>
          ))
        )}

        {/* Shared with each other */}
        {shared.length > 0 && (
          <>
            <Text style={[S.sectionLabel, { marginTop: 24 }]}>SHARED WITH EACH OTHER</Text>
            {shared.slice(0, 10).map(e => (
              <View key={e.id} style={S.entryCard}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="heart" size={12} color={colors.primary} />
                  <Text style={S.entrySharedBy}>{e.sharedByName === myName ? "You shared" : `${e.sharedByName} shared`}</Text>
                </View>
                <Text style={S.entryPrompt} numberOfLines={2}>{e.promptText}</Text>
                {!!e.notes && <Text style={S.entryNotes} numberOfLines={4}>{e.notes}</Text>}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },
  subtitle: { fontSize: 13, color: c.mutedForeground, textAlign: "center", lineHeight: 19, paddingHorizontal: 32, marginTop: 10, marginBottom: 20 },

  cta: {
    flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: 20,
    backgroundColor: "#6366F1", borderRadius: 20, padding: 16,
  },
  ctaIconWrap: { width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  ctaTitle: { fontSize: 16, fontWeight: "800", color: "#fff" },
  ctaSub: { fontSize: 12, color: "rgba(255,255,255,0.8)", marginTop: 2 },

  statsRow: { flexDirection: "row", gap: 12, marginHorizontal: 20, marginTop: 14 },
  statCard: { flex: 1, backgroundColor: c.card, borderRadius: 16, paddingVertical: 14, alignItems: "center", borderWidth: 1, borderColor: c.border + "30" },
  statValue: { fontSize: 22, fontWeight: "900", color: c.foreground },
  statLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, marginTop: 2 },

  sectionLabel: { fontSize: 11, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8, marginHorizontal: 20, marginTop: 24, marginBottom: 10 },
  emptyWrap: { alignItems: "center", gap: 10, paddingHorizontal: 32, paddingVertical: 20 },
  emptyText: { fontSize: 13, color: c.mutedForeground, textAlign: "center", lineHeight: 19 },

  entryCard: { backgroundColor: c.card, borderRadius: 16, padding: 16, marginHorizontal: 20, marginBottom: 10, gap: 6, borderWidth: 1, borderColor: c.border + "30" },
  entryDate: { fontSize: 11, fontWeight: "700", color: c.mutedForeground },
  entryPrompt: { fontSize: 14, fontWeight: "700", color: c.foreground, lineHeight: 19 },
  entryNotes: { fontSize: 13, color: c.mutedForeground, lineHeight: 18 },
  sharedPill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: c.primary + "14", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  sharedPillText: { fontSize: 10, fontWeight: "800", color: c.primary },
  entrySharedBy: { fontSize: 11, fontWeight: "700", color: c.primary },
});

import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import { useUser } from "../context/UserContext";
import { WeeklyConnectionRecord, fmtDateLabel } from "../lib/weeklyConnection/model";
import { listCompletedConnections } from "../lib/weeklyConnection/service";
import { dateIdeaById } from "../lib/weeklyConnection/dateIdeas";

// ── Weekly Connection History ─────────────────────────────────────────────────
// Lists every COMPLETED weekly connection (newest first) — each week is its own
// doc keyed by weekKey and never overwritten, so this is just the subcollection.
// Tapping a week opens its read-only recap ("Review Our Connection").
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#FF6B5B";

export default function WeeklyConnectionHistoryScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const { coupleId } = useUser();

  const [rows, setRows] = useState<WeeklyConnectionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!coupleId) { setLoading(false); return; }
      const list = await listCompletedConnections(coupleId);
      if (alive) { setRows(list); setLoading(false); }
    })();
    return () => { alive = false; };
  }, [coupleId]);

  const header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Past Connections</Text>
      <View style={S.navBtn} />
    </View>
  );

  if (loading) {
    return <View style={[S.root, { backgroundColor: colors.background }]}>{header}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  }

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>{header}
      {rows.length === 0 ? (
        <View style={S.center}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A" }]}>
            <Ionicons name="albums-outline" size={28} color={ACCENT} />
          </View>
          <Text style={[S.body, { color: colors.mutedForeground, textAlign: "center", marginTop: 12 }]}>
            Your completed Weekly Connections will appear here so you can look back on them together.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
          {rows.map(r => {
            const idea = r.dateIdeaId ? dateIdeaById(r.dateIdeaId) : null;
            return (
              <Pressable key={r.weekKey}
                onPress={() => router.push({ pathname: "/weekly-connection-recap", params: { weekKey: r.weekKey } } as any)}
                style={[S.row, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
                accessibilityRole="button" accessibilityLabel={`Review connection from ${fmtDateLabel(r.weekKey)}`}>
                <View style={[S.rowIcon, { backgroundColor: ACCENT + "16" }]}>
                  <Ionicons name="heart-circle-outline" size={22} color={ACCENT} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.rowTitle, { color: colors.foreground }]}>{fmtDateLabel(r.weekKey)}</Text>
                  <Text style={[S.rowSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                    {idea ? idea.title : "Weekly Connection"}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 10 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  body: { fontSize: 15, fontWeight: "500", lineHeight: 22 },
  iconTile: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },

  row: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 10 },
  rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  rowSub: { fontSize: 13, fontWeight: "600", marginTop: 2 },
});

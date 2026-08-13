import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { FLAG_LEVELS, GREEN_FLAGS, RED_FLAGS, FLAGS_CLOSING } from "../constants/datingToolkitContent";

// ─────────────────────────────────────────────────────────────────────────────
// Green & Red Flags.
//
// The four-level distinction is placed FIRST and cannot be skipped past to get
// to the lists. Without it, a red-flag list turns a normal human being into a
// suspect, which is the exact failure mode this feature exists to avoid:
//
//   difference  →  concern  →  pattern  →  dealbreaker
//
// Nothing here diagnoses anyone or tells a user to end a relationship. The
// closing note points outward — to a real person the user trusts — rather than
// pretending an app can assess someone's safety.
// ─────────────────────────────────────────────────────────────────────────────

export default function DatingFlagsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [tab, setTab] = useState<"green" | "red">("green");
  const list = tab === "green" ? GREEN_FLAGS : RED_FLAGS;
  const accent = tab === "green" ? "#22A45D" : "#DC2626";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Green & Red Flags</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* The distinction comes first, deliberately. */}
        <Text style={S.introTitle}>Before the lists</Text>
        <Text style={S.introBody}>
          Most of what people call a red flag is a difference. Knowing which is which is the
          whole skill — it's what keeps you from discarding a good person over a personality
          trait, or explaining away something that actually matters.
        </Text>

        <View style={{ paddingHorizontal: 20, gap: 12, marginTop: 18 }}>
          {FLAG_LEVELS.map((l, i) => (
            <View key={l.id} style={[S.levelCard, { borderLeftColor: l.color }]}>
              <View style={S.levelHead}>
                <Text style={[S.levelLabel, { color: l.color }]}>{l.label}</Text>
                {i < FLAG_LEVELS.length - 1 && (
                  <Ionicons name="arrow-down" size={13} color={colors.mutedForeground} />
                )}
              </View>
              <Text style={S.levelBody}>{l.body}</Text>
            </View>
          ))}
        </View>

        {/* Lists */}
        <View style={S.tabRow}>
          {(["green", "red"] as const).map(t => {
            const on = tab === t;
            const c = t === "green" ? "#22A45D" : "#DC2626";
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                style={[S.tab, on && { backgroundColor: c + "14", borderColor: c }]}
              >
                <Ionicons name="flag" size={14} color={on ? c : colors.mutedForeground} />
                <Text style={[S.tabText, on && { color: c, fontWeight: "800" }]}>
                  {t === "green" ? "Green flags" : "Concerning patterns"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          {list.map(f => (
            <View key={f.title} style={S.flagCard}>
              <View style={S.flagHead}>
                <View style={[S.flagDot, { backgroundColor: accent }]} />
                <Text style={S.flagTitle}>{f.title}</Text>
              </View>
              <Text style={S.flagBody}>{f.body}</Text>
            </View>
          ))}
        </View>

        <View style={S.closing}>
          <Text style={S.closingText}>{FLAGS_CLOSING}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

  introTitle: { fontSize: 20, fontWeight: "800", color: c.foreground, paddingHorizontal: 20, marginTop: 12 },
  introBody:  { fontSize: 15, color: c.mutedForeground, lineHeight: 22, paddingHorizontal: 20, marginTop: 8 },

  levelCard: {
    backgroundColor: c.card, borderRadius: 16, padding: 15,
    borderLeftWidth: 3, borderWidth: 1, borderColor: c.border + "50",
  },
  levelHead:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  levelLabel: { fontSize: 14.5, fontWeight: "800" },
  levelBody:  { fontSize: 14, color: c.foreground, lineHeight: 20.5 },

  tabRow: { flexDirection: "row", gap: 10, paddingHorizontal: 20, marginTop: 32, marginBottom: 16 },
  tab: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
    paddingVertical: 12, borderRadius: 14, backgroundColor: c.surface,
    borderWidth: 1.5, borderColor: c.border,
  },
  tabText: { fontSize: 13.5, fontWeight: "600", color: c.foreground },

  flagCard: { backgroundColor: c.card, borderRadius: 16, padding: 15, borderWidth: 1, borderColor: c.border + "50" },
  flagHead:  { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 6 },
  flagDot:   { width: 8, height: 8, borderRadius: 4 },
  flagTitle: { fontSize: 15, fontWeight: "800", color: c.foreground },
  flagBody:  { fontSize: 14, color: c.mutedForeground, lineHeight: 20.5 },

  closing: { marginHorizontal: 20, marginTop: 28, padding: 17, borderRadius: 18, backgroundColor: c.surface },
  closingText: { fontSize: 13.5, color: c.foreground, lineHeight: 20 },
});

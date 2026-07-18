import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";

const ACCENT = "#0EA5E9";

const GROUND_RULES = [
  { icon: "hand-left-outline" as const,      text: "No blaming language" },
  { icon: "shield-checkmark-outline" as const, text: "No one takes sides — the app is a neutral coach" },
  { icon: "trophy-outline" as const,          text: "No score keeping, no winner or loser" },
];

export default function ConflictResolutionScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <View style={S.header}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Conflict Resolution</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 }}>
          <View style={[S.iconWrap, { backgroundColor: ACCENT + "18" }]}>
            <Ionicons name="hand-left-outline" size={38} color={ACCENT} />
          </View>
          <Text style={S.title}>A calmer way to disagree</Text>
          <Text style={S.subtitle}>
            A guided, step-by-step path back to each other after a hard moment. This isn't about being right —
            it's about understanding each other again.
          </Text>

          <View style={S.rulesCard}>
            {GROUND_RULES.map(r => (
              <View key={r.text} style={S.ruleRow}>
                <Ionicons name={r.icon} size={16} color={ACCENT} />
                <Text style={S.ruleText}>{r.text}</Text>
              </View>
            ))}
          </View>

          <Pressable style={[S.beginBtn, { backgroundColor: ACCENT }]} onPress={() => router.push("/conflict-resolution-session" as any)}>
            <Ionicons name="leaf-outline" size={18} color="#fff" />
            <Text style={S.beginBtnText}>Begin Session</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "800", color: c.foreground },

  iconWrap: { width: 84, height: 84, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  title: { fontSize: 23, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.3 },
  subtitle: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21, marginTop: 12 },

  rulesCard: { width: "100%", backgroundColor: c.card, borderRadius: 18, padding: 18, gap: 14, marginTop: 24, borderWidth: 1, borderColor: c.border + "30" },
  ruleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  ruleText: { flex: 1, fontSize: 13, fontWeight: "600", color: c.foreground, lineHeight: 18 },

  beginBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, paddingVertical: 17, paddingHorizontal: 32, marginTop: 28, width: "100%" },
  beginBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

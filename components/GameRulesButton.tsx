import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import type { GameRules } from "../constants/gameRules";

// Shared in-game Rules (?) control for EVERY game — icon-only button for the
// top-right of a game header, plus its own lightweight rules sheet. There are no
// standalone Rules screens: this drops straight into gameplay.
//
//   <GameRulesButton rules={GAME_RULES[session.gameType]} title={meta.label} color={accent} />
//
// The sheet is a transparent Modal (rendered at the native root, so it always
// covers the whole screen no matter where the button sits in the tree). It never
// navigates — opening and closing just toggles it, so closing returns to
// gameplay instantly without unmounting the game underneath.
export function GameRulesButton({ rules, title, color }: { rules?: GameRules; title?: string; color?: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  // Keep the 40px header slot balanced even if a game has no rules entry.
  if (!rules) return <View style={{ width: 40 }} />;
  const accent = color ?? colors.primary;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={12}
        style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
        accessibilityRole="button"
        accessibilityLabel="How to play"
      >
        <Ionicons name="help-circle-outline" size={24} color={accent} />
      </Pressable>
      <GameRulesSheet visible={open} onClose={() => setOpen(false)} rules={rules} title={title} accent={accent} />
    </>
  );
}

function GameRulesSheet({
  visible, onClose, rules, title, accent,
}: { visible: boolean; onClose: () => void; rules: GameRules; title?: string; accent: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const sections: { icon: keyof typeof Ionicons.glyphMap; label: string; text: string }[] = [
    { icon: "flag-outline",         label: "Objective",     text: rules.objective },
    { icon: "swap-vertical-outline", label: "Turn Order",   text: rules.turnOrder },
    { icon: "trophy-outline",       label: "Winning",       text: rules.winning },
    ...(rules.special ? [{ icon: "sparkles-outline" as const, label: "Special Rules", text: rules.special }] : []),
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={S.overlay}>
        {/* Tap outside to dismiss — straight back to gameplay. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close rules" />
        <View style={[S.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
          <View style={[S.grabber, { backgroundColor: colors.border }]} />
          <View style={S.head}>
            <Text style={[S.title, { color: colors.foreground }]}>{title ? `How to Play — ${title}` : "How to Play"}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 440 }} contentContainerStyle={{ gap: 18, paddingTop: 6 }}>
            {sections.map(s => (
              <View key={s.label} style={{ gap: 6 }}>
                <View style={S.sectionHead}>
                  <Ionicons name={s.icon} size={16} color={accent} />
                  <Text style={[S.sectionLabel, { color: accent }]}>{s.label.toUpperCase()}</Text>
                </View>
                <Text style={[S.sectionText, { color: colors.foreground }]}>{s.text}</Text>
              </View>
            ))}
          </ScrollView>
          <Pressable onPress={onClose} style={[S.gotIt, { backgroundColor: accent }]} accessibilityRole="button" accessibilityLabel="Got it">
            <Text style={S.gotItText}>Got it</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const S = StyleSheet.create({
  overlay:      { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet:        { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 22, paddingTop: 10, gap: 14 },
  grabber:      { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 4, opacity: 0.6 },
  head:         { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title:        { flex: 1, fontSize: 18, fontWeight: "900", letterSpacing: -0.3 },
  sectionHead:  { flexDirection: "row", alignItems: "center", gap: 7 },
  sectionLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.6 },
  sectionText:  { fontSize: 14.5, fontWeight: "500", lineHeight: 21 },
  gotIt:        { borderRadius: 16, paddingVertical: 15, alignItems: "center", marginTop: 4 },
  gotItText:    { fontSize: 15, fontWeight: "800", color: "#fff" },
});

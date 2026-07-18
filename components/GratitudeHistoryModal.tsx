import React, { useMemo } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { Challenge } from "../context/ChallengesContext";

interface Props {
  visible:     boolean;
  colors:      FullThemeColors;
  challenge:   Challenge;
  isP1:        boolean;
  partnerName: string;
  hasPartner:  boolean;
  onClose:     () => void;
}

// "Previous Entries" — a simple read-only journal history, kept out of the
// main screen entirely so today's entry stays the only focus there.
export function GratitudeHistoryModal({ visible, colors, challenge, isP1, partnerName, hasPartner, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const S = makeStyles(colors);
  const today = new Date().toISOString().split("T")[0];

  const entries = useMemo(() => {
    return Object.entries(challenge.gratitudeEntries ?? {})
      .filter(([date, e]) => date !== today && !!(isP1 ? e.p1 : e.p2) && (!hasPartner || !!(isP1 ? e.p2 : e.p1)))
      .sort((a, b) => b[0].localeCompare(a[0]));
  }, [challenge.gratitudeEntries, today, hasPartner, isP1]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={S.nav}>
          <Text style={[S.title, { color: colors.foreground }]}>Previous Entries</Text>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
            <Ionicons name="close" size={22} color={colors.foreground} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30, gap: 14 }} showsVerticalScrollIndicator={false}>
          {entries.length === 0 ? (
            <View style={{ alignItems: "center", gap: 8, paddingVertical: 40 }}>
              <Ionicons name="sunny-outline" size={28} color={colors.mutedForeground} />
              <Text style={{ fontSize: 13.5, color: colors.mutedForeground, textAlign: "center" }}>Your past entries will show up here.</Text>
            </View>
          ) : entries.map(([date, e]) => (
            <View key={date} style={[S.dayCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <Text style={[S.dayLabel, { color: colors.mutedForeground }]}>{date}</Text>
              <Text style={[S.entryText, { color: colors.foreground }]}>{isP1 ? e.p1 : e.p2}</Text>
              {hasPartner && (
                <>
                  <View style={[S.divider, { backgroundColor: colors.border + "30" }]} />
                  <Text style={[S.entryLabel, { color: colors.mutedForeground }]}>{partnerName}</Text>
                  <Text style={[S.entryText, { color: colors.mutedForeground }]}>{isP1 ? e.p2 : e.p1}</Text>
                </>
              )}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 8 },
  navBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: "800" },

  dayCard: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 4 },
  dayLabel: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
  entryLabel: { fontSize: 10.5, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.4, marginTop: 2 },
  entryText: { fontSize: 14, fontWeight: "500", lineHeight: 20 },
  divider: { height: 1, marginVertical: 8 },
});

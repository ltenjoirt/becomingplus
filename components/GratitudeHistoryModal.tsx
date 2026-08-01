import React, { useMemo } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { Challenge } from "../context/ChallengesContext";

// "Previous Entries" — a simple read-only journal history. The list is factored
// out (GratitudeHistoryList) so it can render inline under the Gratitude
// Journey screen's segmented control OR inside the legacy full-screen modal.

interface ListProps {
  colors:      FullThemeColors;
  challenge:   Challenge;
  isP1:        boolean;
  partnerName: string;
  hasPartner:  boolean;
  // Which day counts as "today" (excluded from history). Defaults to the ISO
  // UTC date to preserve the original modal behavior; the Gratitude Journey
  // screen passes its own day key so history matches what the Today tab shows.
  todayKey?:   string;
  contentContainerStyle?: ViewStyle;
}

export function GratitudeHistoryList({
  colors, challenge, isP1, partnerName, hasPartner, todayKey, contentContainerStyle,
}: ListProps) {
  const S = makeStyles(colors);
  const today = todayKey ?? new Date().toISOString().split("T")[0];

  const entries = useMemo(() => {
    return Object.entries(challenge.gratitudeEntries ?? {})
      .filter(([date, e]) => date !== today && !!(isP1 ? e.p1 : e.p2) && (!hasPartner || !!(isP1 ? e.p2 : e.p1)))
      .sort((a, b) => b[0].localeCompare(a[0]));
  }, [challenge.gratitudeEntries, today, hasPartner, isP1]);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[{ padding: 20, gap: 14 }, contentContainerStyle]}
      showsVerticalScrollIndicator={false}
    >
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
  );
}

interface Props extends ListProps {
  visible: boolean;
  onClose: () => void;
}

// Legacy full-screen modal wrapper — kept for backward compatibility; the
// Gratitude Journey screen now renders GratitudeHistoryList inline instead.
export function GratitudeHistoryModal({ visible, onClose, ...list }: Props) {
  const insets = useSafeAreaInsets();
  const S = makeStyles(list.colors);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: list.colors.background, paddingTop: insets.top + 8 }]}>
        <View style={S.nav}>
          <Text style={[S.title, { color: list.colors.foreground }]}>Previous Entries</Text>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
            <Ionicons name="close" size={22} color={list.colors.foreground} />
          </Pressable>
        </View>
        <GratitudeHistoryList {...list} contentContainerStyle={{ paddingBottom: insets.bottom + 30 }} />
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

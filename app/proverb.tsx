import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useWisdom } from "../context/WisdomContext";
import { proverbForDay, chapterForDate, scriptureText } from "../lib/proverbOfTheDay";
import { DEFAULT_TRANSLATION_ID, translation } from "../constants/bibleTranslations";
import { useLocalDateKey } from "../lib/dailyCycle";

// ─────────────────────────────────────────────────────────────────────────────
// 31 Days of Wisdom — the detail screen.
//
// A separate reading feature from the Foundation's RECEIVE step: this one is
// the same chapter for everyone (the day of the month), while Today's Scripture
// is chosen for the identity the user picked that morning.
//
// Part of the 31 Days of Wisdom system: the chapter is always the local day of
// the month, so opening this on the 9th always lands in Proverbs 9.
//
// Scripture and Before+ commentary stay visually and structurally distinct: the
// passage sits in its own card with its translation credited, and the takeaway
// and action are labelled as Before+'s words rather than running on from the
// verse as though they were part of it.
// ─────────────────────────────────────────────────────────────────────────────

const MONTHS = ["January", "February", "March", "April", "May", "June",
                "July", "August", "September", "October", "November", "December"];

export default function ProverbScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { isSaved, toggleSaved } = useWisdom();
  const S = useMemo(() => makeStyles(colors), [colors]);

  useLocalDateKey();                       // re-render when the local day rolls over
  const now     = new Date();
  const chapter = chapterForDate(now);
  const proverb = proverbForDay(now);
  const text    = proverb ? scriptureText(proverb) : null;
  const tr      = translation(DEFAULT_TRANSLATION_ID);
  const saved   = proverb ? isSaved(proverb.id) : false;

  const onSave = () => {
    if (!proverb) return;
    Haptics.selectionAsync().catch(() => {});
    toggleSaved({ passageId: proverb.id, reference: proverb.reference, chapter });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }} />
        {!!proverb && (
          <Pressable onPress={onSave} hitSlop={12} accessibilityRole="button"
            accessibilityLabel={saved ? "Remove from saved" : "Save this proverb"}
            accessibilityState={{ selected: saved }}>
            <Ionicons
              name={saved ? "bookmark" : "bookmark-outline"}
              size={22}
              color={saved ? colors.purple : colors.foreground}
            />
          </Pressable>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={S.iconTile}>
          <MaterialCommunityIcons name="cross-outline" size={26} color={colors.purple} />
        </View>

        <Text style={S.title}>31 Days of Wisdom</Text>
        <Text style={[S.dateLine, { color: colors.purple }]}>
          {MONTHS[now.getMonth()]} {now.getDate()} · Chapter {chapter}
        </Text>

        {!proverb ? (
          <Text style={S.body}>No proverb is available right now.</Text>
        ) : (
          <>
            {/* ── Scripture. Before+ never adds words inside this card. ── */}
            <View style={[S.scriptureCard, { borderColor: colors.purple + "35" }]}>
              {text
                ? <Text style={S.verse}>{text}</Text>
                : <Text style={S.body}>This passage is available at {proverb.reference}.</Text>}
              <Text style={[S.reference, { color: colors.purple }]}>{proverb.reference}</Text>
              {!!text && !!tr && <Text style={S.credit}>{tr.attribution}</Text>}
            </View>

            {/* ── Before+ commentary, clearly labelled as such. ── */}
            <Text style={S.sectionLabel}>TODAY'S TAKEAWAY</Text>
            <View style={S.card}>
              <Text style={S.body}>{proverb.takeaway}</Text>
            </View>

            {!!proverb.practicalAction && (
              <>
                <Text style={S.sectionLabel}>TODAY'S ACTION</Text>
                <View style={S.card}>
                  <Text style={S.body}>{proverb.practicalAction}</Text>
                </View>
              </>
            )}

            {/* ── Read the whole chapter ── */}
            <Pressable
              onPress={() => router.push({ pathname: "/proverbs-chapter", params: { chapter: String(chapter) } } as any)}
              style={{ marginTop: 28 }}
              accessibilityRole="button"
            >
              <LinearGradient
                colors={[colors.purple, colors.primary]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={S.primaryBtn}
              >
                <Text style={S.primaryBtnText}>Read Chapter {chapter}</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </LinearGradient>
            </Pressable>

            <Pressable onPress={onSave} style={S.secondaryBtn} accessibilityRole="button">
              <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={17} color={colors.foreground} />
              <Text style={[S.secondaryBtnText, { color: colors.foreground }]}>
                {saved ? "Saved" : "Save this proverb"}
              </Text>
            </Pressable>

            <Text style={S.footnote}>
              A chapter a day, through Proverbs, all month.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 20, paddingBottom: 8, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  iconTile: {
    width: 56, height: 56, borderRadius: 18, backgroundColor: c.purple + "16",
    alignItems: "center", justifyContent: "center", marginBottom: 18,
  },
  title:    { fontSize: 28, fontWeight: "800", color: c.foreground, letterSpacing: -0.6 },
  dateLine: { fontSize: 13.5, fontWeight: "700", marginTop: 6, marginBottom: 22 },

  scriptureCard: {
    backgroundColor: c.card, borderRadius: 20, padding: 22, borderWidth: 1,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  verse:     { fontSize: 19, lineHeight: 30, fontWeight: "600", fontStyle: "italic", color: c.foreground },
  reference: { fontSize: 13, fontWeight: "700", marginTop: 14 },
  credit:    { fontSize: 11, color: c.mutedForeground, marginTop: 6 },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.2, textTransform: "uppercase", marginTop: 26, marginBottom: 10,
  },
  card: {
    backgroundColor: c.card, borderRadius: 20, padding: 20,
    borderWidth: 1, borderColor: c.border + "50",
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  body: { fontSize: 15.5, lineHeight: 24, color: c.foreground },

  primaryBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 17, borderRadius: 16,
  },
  primaryBtnText: { fontSize: 15.5, fontWeight: "700", color: "#fff" },

  secondaryBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    marginTop: 12, paddingVertical: 16, borderRadius: 16,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "50",
  },
  secondaryBtnText: { fontSize: 15, fontWeight: "700" },

  footnote: { fontSize: 13, color: c.mutedForeground, marginTop: 22, textAlign: "center" },
});

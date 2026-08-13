import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { proverbForDay, scriptureText, chapterForDate } from "../lib/proverbOfTheDay";
import { useLocalDateKey } from "../lib/dailyCycle";

// ─────────────────────────────────────────────────────────────────────────────
// 31 Days of Wisdom — the COMPACT Home surface.
//
// NOT the Foundation's Scripture. This is the chapter-a-day reading everyone
// gets; RECEIVE picks its own verse for the chosen identity, and the two are
// deliberately different surfaces with different names.
//
// Deliberately small: Home already carries the priority carousel, Your Journey
// and Grow Today, and this is not meant to become a fourth large block. It shows
// the reference and the passage, and taps through to the full reading with the
// takeaway. Same card shell, radius, border and shadow as everything else.
//
// Scripture and Before+ commentary stay separate — this surface renders
// scripture only, and the takeaway lives on the screen behind it.
// ─────────────────────────────────────────────────────────────────────────────

export function ProverbOfTheDayCard() {
  const router = useRouter();
  const { colors } = useTheme();
  const S = React.useMemo(() => makeStyles(colors), [colors]);

  useLocalDateKey();                       // re-render when the local day rolls over
  const proverb = proverbForDay();
  if (!proverb) return null;

  const chapter = chapterForDate();

  const text = scriptureText(proverb);

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[S.sectionHeading, { color: colors.mutedForeground }]} accessibilityRole="header">
        31 DAYS OF WISDOM
      </Text>

      <Pressable
        onPress={() => router.push("/proverb" as any)}
        style={S.card}
        accessibilityRole="button"
        accessibilityLabel={`31 Days of Wisdom, ${proverb.reference}`}
      >
        <View style={S.iconTile}>
          <MaterialCommunityIcons name="cross-outline" size={18} color={colors.purple} />
        </View>

        <View style={{ flex: 1, gap: 6 }}>
          {text
            ? <Text style={[S.verse, { color: colors.foreground }]} numberOfLines={3}>{text}</Text>
            // No embeddable text for this translation — show the reference alone
            // rather than substituting different wording.
            : <Text style={[S.verse, { color: colors.foreground }]}>{proverb.reference}</Text>}
          {!!text && (
            <Text style={[S.reference, { color: colors.purple }]}>{proverb.reference}</Text>
          )}
          {/* Small marker that the month is a walk through Proverbs — the
              chapter always matches today's date. */}
          <Text style={[S.chapterHint, { color: colors.mutedForeground }]}>
            Today · Chapter {chapter}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  sectionHeading: {
    fontSize: 10, fontWeight: "800", letterSpacing: 1.2,
    textTransform: "uppercase", marginBottom: 10,
  },
  card: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: c.card, borderRadius: 20,
    paddingVertical: 16, paddingHorizontal: 18,
    borderWidth: 1, borderColor: c.border + "50",
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  iconTile: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: c.purple + "16",
    alignItems: "center", justifyContent: "center",
  },
  verse:     { fontSize: 14.5, lineHeight: 21, fontWeight: "600", fontStyle: "italic" },
  reference:   { fontSize: 12, fontWeight: "700" },
  chapterHint: { fontSize: 10.5, fontWeight: "600", letterSpacing: 0.3 },
});

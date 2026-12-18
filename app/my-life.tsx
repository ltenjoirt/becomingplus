import React, { useMemo } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useRouter, Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, type FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/haptics";
import { myLifeEnabled } from "../constants/myLifeFlag";
import { MY_LIFE_COPY } from "../constants/myLifeContent";
import { useMyLife } from "../lib/myLife/store";
import { dashboardSections, hasChosenAreas, isMeasured } from "../lib/myLife/model";
import type { BecomingArea } from "../constants/becomingAreas";

/**
 * My Life — the dashboard. (Phase 1: structure only, behind myLifeEnabled.)
 *
 * Shows only the areas the person chose, grouped the way the picker groups
 * them. Before anything is chosen it asks for that and nothing else.
 *
 * ── What it deliberately does not show ───────────────────────────────────────
 *
 * No totals, percentages, rings or streaks for the page as a whole, and none at
 * all on Faith (see lib/myLife/model `isMeasured`). The Foundation streak on
 * Words to Carry is unchanged and is not repeated here.
 */
export default function MyLifeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { accountId } = useUser();
  const { settings, loading } = useMyLife(accountId ?? null);
  const S = useMemo(() => makeStyles(colors), [colors]);
  const sections = useMemo(() => dashboardSections(settings), [settings]);

  if (!myLifeEnabled()) return <Redirect href="/" />;

  const openPicker = () => { haptic("light"); router.push("/my-life-areas" as never); };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>{MY_LIFE_COPY.title}</Text>
        {hasChosenAreas(settings) ? (
          <Pressable onPress={openPicker} hitSlop={12} style={S.editBtn}
            accessibilityRole="button" accessibilityLabel={MY_LIFE_COPY.editAreas}>
            <Ionicons name="options-outline" size={20} color={colors.foreground} />
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 48, gap: 22 }}
        showsVerticalScrollIndicator={false}
      >
        {loading ? null : !hasChosenAreas(settings) ? (
          <View style={S.empty}>
            <Ionicons name="leaf-outline" size={28} color={colors.primaryText} />
            <Text style={[S.emptyTitle, { color: colors.foreground }]}>{MY_LIFE_COPY.emptyTitle}</Text>
            <Text style={[S.emptyBody, { color: colors.mutedForeground }]}>{MY_LIFE_COPY.emptyBody}</Text>
            <Pressable onPress={openPicker}
              style={({ pressed }) => [S.cta, { backgroundColor: colors.primary }, pressed && { opacity: 0.85 }]}
              accessibilityRole="button" accessibilityLabel={MY_LIFE_COPY.emptyCta}>
              <Text style={[S.ctaText, { color: colors.onPrimary }]}>{MY_LIFE_COPY.emptyCta}</Text>
            </Pressable>
          </View>
        ) : (
          sections.map(sec => (
            <View key={sec.group.id} style={{ gap: 10 }}>
              <Text style={[S.groupTitle, { color: colors.mutedForeground }]}>
                {sec.group.title.toUpperCase()}
              </Text>
              {sec.areas.map(area => (
                <AreaCard key={area.id} area={area} colors={colors} S={S} />
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

/** One chosen area. Phase 1 shows what the area is; later phases fill it. */
function AreaCard({ area, colors, S }: {
  area: BecomingArea; colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      accessible accessibilityLabel={`${area.title}. ${area.question}`}>
      <View style={S.cardHead}>
        <View style={[S.icon, { backgroundColor: area.tint + "1F" }]}>
          <Ionicons name={area.icon as any} size={18} color={area.tint} />
        </View>
        <Text style={[S.cardTitle, { color: colors.foreground }]}>{area.title}</Text>
      </View>
      <Text style={[S.question, { color: colors.foreground }]}>{area.question}</Text>
      <Text style={[S.note, { color: colors.mutedForeground }]}>
        {isMeasured(area.id) ? MY_LIFE_COPY.areaPlaceholder : MY_LIFE_COPY.faithNote}
      </Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  editBtn: { width: 40, height: 40, alignItems: "flex-end", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },

  groupTitle: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },

  card: { borderRadius: 16, borderWidth: 1, padding: 18, gap: 10 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },
  question: { fontSize: 17, lineHeight: 25, fontWeight: "600", letterSpacing: -0.2 },
  note: { fontSize: 13.5, lineHeight: 20 },

  empty: { alignItems: "center", gap: 10, paddingTop: 72, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3, textAlign: "center" },
  emptyBody: { fontSize: 15, lineHeight: 23, textAlign: "center" },
  cta: { marginTop: 14, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999 },
  ctaText: { fontSize: 15, fontWeight: "700" },
});

import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { MY_LIFE_GROUPS, toggleArea } from "../lib/myLife/model";
import { becomingArea, type BecomingAreaId } from "../constants/becomingAreas";

/**
 * My Life — choose your areas.
 *
 * The twelve Becoming+ areas, shown in five short groups. People choose AREAS;
 * the groups only make the list easy to read. There is no maximum, no
 * recommended number and nothing to unlock — only "at least one", because a
 * dashboard of nothing has nothing to show.
 *
 * Nothing is written until Save. Back discards the change.
 */
export default function MyLifeAreasScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { accountId } = useUser();
  const { settings, loading, saveAreas } = useMyLife(accountId ?? null);
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [chosen, setChosen] = useState<BecomingAreaId[]>(settings.areas);
  // Start from what is saved, once it has loaded — not on every later change,
  // which would undo the person's taps while they are choosing.
  const seeded = useRef(!loading);
  useEffect(() => {
    if (!loading && !seeded.current) { seeded.current = true; setChosen(settings.areas); }
  }, [loading, settings.areas]);

  const saving = useRef(false);

  if (!myLifeEnabled()) return <Redirect href="/" />;

  const toggle = (id: BecomingAreaId) => { haptic("light"); setChosen(prev => toggleArea(prev, id)); };

  const canSave = chosen.length > 0;
  const onSave = async () => {
    if (!canSave || saving.current) return;
    saving.current = true;
    haptic("light");
    try { await saveAreas(chosen); } finally { saving.current = false; }
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>{MY_LIFE_COPY.pickTitle}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 120, gap: 22 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[S.intro, { color: colors.mutedForeground }]}>{MY_LIFE_COPY.pickIntro}</Text>

        {MY_LIFE_GROUPS.map(group => (
          <View key={group.id} style={{ gap: 10 }}>
            <Text style={[S.groupTitle, { color: colors.mutedForeground }]}>{group.title.toUpperCase()}</Text>
            {group.areas.map(id => {
              const area = becomingArea(id);
              if (!area) return null;
              const on = chosen.includes(id);
              return (
                <Pressable
                  key={id}
                  onPress={() => toggle(id)}
                  style={({ pressed }) => [
                    S.row,
                    { backgroundColor: colors.card, borderColor: on ? colors.primary : colors.border },
                    pressed && { opacity: 0.85 },
                  ]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={area.title}
                  accessibilityHint={area.blurb}
                >
                  <View style={[S.icon, { backgroundColor: area.tint + "1F" }]}>
                    <Ionicons name={area.icon as any} size={18} color={area.tint} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[S.rowTitle, { color: colors.foreground }]}>{area.title}</Text>
                    <Text style={[S.rowBlurb, { color: colors.mutedForeground }]} numberOfLines={2}>
                      {area.blurb}
                    </Text>
                  </View>
                  <Ionicons
                    name={on ? "checkmark-circle" : "ellipse-outline"}
                    size={22}
                    color={on ? colors.primaryText : colors.border}
                  />
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      <View style={[S.footer, { paddingBottom: insets.bottom + 14, backgroundColor: colors.background, borderTopColor: colors.border + "30" }]}>
        {!canSave && (
          <Text style={[S.hint, { color: colors.mutedForeground }]}>{MY_LIFE_COPY.pickNoneYet}</Text>
        )}
        <Pressable
          onPress={onSave}
          disabled={!canSave}
          style={({ pressed }) => [
            S.cta, { backgroundColor: colors.primary },
            !canSave && { opacity: 0.4 }, pressed && canSave && { opacity: 0.85 },
          ]}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          accessibilityLabel={MY_LIFE_COPY.pickSave}
        >
          <Text style={[S.ctaText, { color: colors.onPrimary }]}>{MY_LIFE_COPY.pickSave}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },

  intro: { fontSize: 15, lineHeight: 23 },
  groupTitle: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },

  row: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderRadius: 16, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 14,
  },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },
  rowBlurb: { fontSize: 13, lineHeight: 19 },

  footer: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingTop: 12, paddingHorizontal: 20, gap: 8, alignItems: "stretch",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hint: { fontSize: 13, textAlign: "center" },
  cta: { paddingVertical: 14, borderRadius: 999, alignItems: "center" },
  ctaText: { fontSize: 15, fontWeight: "700" },
});

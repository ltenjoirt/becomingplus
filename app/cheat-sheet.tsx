import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useCheatSheet } from "../context/CheatSheetContext";
import {
  CHEAT_CATEGORIES, CheatItem, CheatCategory,
  FAVORITE_SUGGESTIONS, LOVE_SUGGESTIONS, CLOTHING_SUGGESTIONS, DATE_SUGGESTIONS,
  labelEmoji,
} from "../constants/cheatSheet";
import { ThemeColors } from "../constants/Themes";
import { FadeIn } from "../components/FadeIn";
import Avatar from "../components/Avatar";

// ── Partner's Cheat Sheet (READ-ONLY view) ─────────────────────────────────────
// This screen ALWAYS shows the PARTNER's self-provided answers — never the
// signed-in user's own. My own answers are edited separately via /my-cheat-sheet
// (Us → Settings → My Cheat Sheet Info). The data comes from partnerItems, a
// different Firestore document than my own, so the current user's information can
// never appear here.

// Emoji lookup for a category's item, using that category's suggestion list.
const SUGGESTION_LISTS: Partial<Record<CheatCategory, { label: string; emoji: string }[]>> = {
  favorites: FAVORITE_SUGGESTIONS,
  love:      LOVE_SUGGESTIONS,
  clothing:  CLOTHING_SUGGESTIONS,
  dates:     DATE_SUGGESTIONS,
};

function itemEmoji(category: CheatCategory, item: CheatItem, fallback: string): string {
  const list = SUGGESTION_LISTS[category];
  if (list) return labelEmoji(list, item.label, fallback);
  return fallback;
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "long", day: "numeric" });
}

// The primary line (what it is) and secondary line (the value) for an item,
// resolved across all category shapes (label/value, title/notes, dates).
function itemLines(item: CheatItem): { primary: string; secondary: string } {
  const primary = (item.title ?? item.label ?? "").trim();
  const secondary = (item.value ?? item.notes ?? formatDate(item.date) ?? "").trim();
  // Notes with no title: promote the body to the primary line.
  if (!primary && secondary) return { primary: secondary, secondary: "" };
  return { primary: primary || "—", secondary };
}

export default function PartnerCheatSheetScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { partner } = useUser();
  const { partnerItems, loaded } = useCheatSheet();

  const S = useMemo(() => makeStyles(colors), [colors]);

  const firstName = partner?.name?.trim().split(/\s+/)[0] ?? "Your partner";

  // Group the partner's items by category, preserving the canonical category order.
  const sections = useMemo(() => {
    return CHEAT_CATEGORIES
      .map(cat => ({ cat, items: partnerItems.filter(it => it.category === cat.key) }))
      .filter(s => s.items.length > 0);
  }, [partnerItems]);

  const hasAny = partnerItems.length > 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      {/* Partner identity block */}
      <View style={S.identity}>
        <View style={[S.avatarRing, { borderColor: colors.primary + "40", backgroundColor: colors.primary + "12" }]}>
          <Avatar uri={partner?.profilePicture} name={firstName} textSize={34} textColor={colors.primary} />
        </View>
        <Text style={S.name}>{firstName}</Text>
        <Text style={S.subtitle}>Your cheat sheet for {firstName}</Text>
      </View>

      {!loaded ? (
        <View style={S.stateWrap}>
          <Text style={S.stateSub}>Loading…</Text>
        </View>
      ) : !hasAny ? (
        <View style={S.stateWrap}>
          <View style={[S.stateIcon, { backgroundColor: colors.primary + "12" }]}>
            <Text style={{ fontSize: 34 }}>📝</Text>
          </View>
          <Text style={S.stateTitle}>Nothing here yet</Text>
          <Text style={S.stateSub}>
            {firstName} hasn't filled in their cheat sheet yet. Check back soon — you'll see their
            favorites, sizes, important dates, and the little things here.
          </Text>
        </View>
      ) : (
        <View style={S.sections}>
          {sections.map((section, si) => (
            <FadeIn key={section.cat.key} delay={si * 55}>
              <View style={S.section}>
                <View style={S.sectionHead}>
                  <View style={[S.sectionIcon, { backgroundColor: section.cat.color + "1A" }]}>
                    <Text style={{ fontSize: 18 }}>{section.cat.emoji}</Text>
                  </View>
                  <Text style={S.sectionTitle}>{section.cat.title}</Text>
                </View>
                <View style={S.card}>
                  {section.items.map((item, i) => {
                    const { primary, secondary } = itemLines(item);
                    return (
                      <View key={item.id}>
                        {i > 0 && <View style={[S.divider, { backgroundColor: colors.border + "40" }]} />}
                        <View style={S.row}>
                          <Text style={S.rowEmoji}>{itemEmoji(section.cat.key, item, section.cat.emoji)}</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={S.rowPrimary}>{primary}</Text>
                            {secondary ? <Text style={S.rowSecondary}>{secondary}</Text> : null}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            </FadeIn>
          ))}
        </View>
      )}

      {/* Footer link — always give a path to edit your OWN answers. */}
      <Pressable style={S.editMine} onPress={() => router.push("/my-cheat-sheet" as any)}>
        <Ionicons name="create-outline" size={16} color={colors.primary} />
        <Text style={S.editMineText}>Edit your own cheat sheet</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: 20, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
    backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

    identity: { alignItems: "center", paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12 },
    avatarRing: {
      width: 84, height: 84, borderRadius: 42, borderWidth: 3,
      alignItems: "center", justifyContent: "center", overflow: "hidden", marginBottom: 12,
    },
    name: { fontSize: 26, fontWeight: "800", color: c.foreground, letterSpacing: -0.5 },
    subtitle: { fontSize: 14, color: c.mutedForeground, marginTop: 4 },

    sections: { paddingHorizontal: 20, paddingTop: 12, gap: 22 },
    section: { gap: 10 },
    sectionHead: { flexDirection: "row", alignItems: "center", gap: 10 },
    sectionIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    sectionTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

    card: {
      backgroundColor: c.card, borderRadius: 20,
      borderWidth: 1, borderColor: c.border + "50",
      paddingHorizontal: 18, paddingVertical: 4,
      shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
    rowEmoji: { fontSize: 22, width: 26, textAlign: "center" },
    rowPrimary: { fontSize: 15, fontWeight: "700", color: c.foreground },
    rowSecondary: { fontSize: 14, color: c.mutedForeground, marginTop: 2, lineHeight: 20 },
    divider: { height: 1, marginLeft: 40 },

    stateWrap: { alignItems: "center", paddingHorizontal: 40, paddingTop: 32, gap: 12 },
    stateIcon: { width: 76, height: 76, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    stateTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },
    stateSub: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },

    editMine: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
      marginTop: 32, marginHorizontal: 20, paddingVertical: 14,
      borderRadius: 14, borderWidth: 1, borderColor: c.border + "60",
    },
    editMineText: { fontSize: 14, fontWeight: "700", color: c.primary },
  });

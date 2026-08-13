import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Animated, Easing } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { faithEnabled as faithContentEnabled } from "../constants/onboardingContent";
import { pickGrowTodayItem, rememberShown, itemById } from "../lib/growToday";
import {
  CATEGORY_LABEL, TYPE_LABEL, type GrowTodayItem,
} from "../constants/growTodayContent";
import { useLocalDateKey } from "../lib/dailyCycle";

// ─────────────────────────────────────────────────────────────────────────────
// Grow Today — the Home content card.
//
// Replaces Today's Inspiration, whose content system was couple-built end to end
// (partner prompts, shared reactions, "both reflected", share-with-partner).
// The CARD is deliberately the same object visually: same rounded shell, same
// gradient wash and hairline border, same quote glyph, same circular refresh
// control top-right, same footer line. Only what's inside it changed.
//
// One item per local day, refreshed manually at any time. Selection, the
// no-repeat memory, and the day key are all local — there is nothing here for
// another person to see or wait for.
// ─────────────────────────────────────────────────────────────────────────────

const STORAGE_KEY = "beforeplus_grow_today_v1";

type Stored = {
  /** Local date key the current item was chosen for. */
  day:    string;
  /** Current item id. */
  id:     string;
  /** Most-recently-shown first, for the no-repeat rule. */
  recent: string[];
};

export function GrowTodayCard() {
  const { colors, darkMode } = useTheme();
  const { user } = useUser();
  const dayKey = useLocalDateKey();
  const S = React.useMemo(() => makeStyles(colors), [colors]);

  const faithOn = faithContentEnabled(user?.faithPreference);
  // Passed through but empty for now — Phase 4B rotates evenly. The seam is in
  // lib/growToday so a later phase can switch this on without reshaping this card.
  const preferredAreas: never[] = [];

  const [item,    setItem]    = useState<GrowTodayItem | null>(null);
  const recentRef = useRef<string[]>([]);
  const hydrated  = useRef(false);

  const fade  = useRef(new Animated.Value(1)).current;
  const spin  = useRef(new Animated.Value(0)).current;

  const persist = useCallback((next: GrowTodayItem, recent: string[]) => {
    const payload: Stored = { day: dayKey, id: next.id, recent };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
  }, [dayKey]);

  const choose = useCallback((animated: boolean) => {
    const next = pickGrowTodayItem(faithOn, recentRef.current, preferredAreas);
    if (!next) return;
    recentRef.current = rememberShown(recentRef.current, next.id);
    persist(next, recentRef.current);

    if (!animated) { setItem(next); return; }
    Animated.timing(fade, { toValue: 0, duration: 130, useNativeDriver: true }).start(() => {
      setItem(next);
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    });
  }, [faithOn, persist]);

  // ── Hydrate, then keep one item per local day ─────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (cancelled) return;
        const stored = raw ? (JSON.parse(raw) as Stored) : null;
        recentRef.current = stored?.recent ?? [];

        const sameDay = stored?.day === dayKey;
        const restored = sameDay && stored ? itemById(stored.id) : undefined;
        // A faith item stored before the preference changed must not resurface.
        const usable = restored && (faithOn || !restored.faithContent) ? restored : undefined;

        if (usable) setItem(usable);
        else choose(false);
      } catch {
        if (!cancelled) choose(false);
      } finally {
        hydrated.current = true;
      }
    })();
    return () => { cancelled = true; };
  }, [dayKey, faithOn]);

  const onRefresh = () => {
    Haptics.selectionAsync().catch(() => {});
    spin.setValue(0);
    Animated.timing(spin, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    choose(true);
  };

  if (!item) return null;

  const typeLabel = TYPE_LABEL[item.type];
  const label     = typeLabel ?? CATEGORY_LABEL[item.category];
  // Wisdom and scripture read as quotations; everything else is a statement the
  // app is making, and upright type suits that better.
  const quoteLike = item.type === "wisdom" || item.type === "faith";

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[S.sectionHeading, { color: colors.mutedForeground }]} accessibilityRole="header">
        GROW TODAY
      </Text>

      <View style={S.shell}>
        <LinearGradient
          colors={darkMode
            ? ["rgba(139,92,246,0.14)", "rgba(240,66,122,0.08)"]
            : ["rgba(139,92,246,0.08)", "rgba(240,66,122,0.05)"]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        <Animated.View style={{ opacity: fade }}>
          <View style={S.topRow}>
            <View style={{ flex: 1, gap: 10 }}>
              <Ionicons name="chatbox-ellipses-outline" size={20} color={colors.primary} />
              <Text style={[S.categoryLabel, { color: colors.primary }]}>{label}</Text>
            </View>
            <Pressable
              onPress={onRefresh}
              style={[S.refreshBtn, { borderColor: colors.border + "80" }]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Show another"
            >
              <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}>
                <Ionicons name="refresh" size={16} color={colors.primary} />
              </Animated.View>
            </Pressable>
          </View>

          <Text style={[quoteLike ? S.quoteText : S.statementText, { color: colors.foreground }]}>
            {quoteLike ? `"${item.content}"` : item.content}
          </Text>

          {!!item.source && (
            <Text style={[S.source, { color: colors.mutedForeground }]}>{item.source}</Text>
          )}

          {!!item.action && (
            <View style={[S.actionBox, { borderColor: colors.border + "60", backgroundColor: colors.background + "80" }]}>
              <Text style={[S.actionLabel, { color: colors.primary }]}>TRY IT TODAY</Text>
              <Text style={[S.actionText, { color: colors.foreground }]}>{item.action}</Text>
            </View>
          )}

          {/* Category attribution when the header already showed the type. */}
          {!!typeLabel && (
            <Text style={[S.footer, { color: colors.mutedForeground }]}>
              {CATEGORY_LABEL[item.category]}
            </Text>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  sectionHeading: {
    fontSize: 10, fontWeight: "800", letterSpacing: 1.2,
    textTransform: "uppercase", marginBottom: 10,
  },
  shell: {
    borderRadius: 22, padding: 22, overflow: "hidden",
    backgroundColor: c.card,
    borderWidth: 1, borderColor: c.border + "60",
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05, shadowRadius: 14, elevation: 3,
  },
  topRow:        { flexDirection: "row", alignItems: "flex-start", marginBottom: 14 },
  categoryLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  refreshBtn: {
    width: 34, height: 34, borderRadius: 17, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  quoteText: {
    fontSize: 19, fontWeight: "600", lineHeight: 30,
    fontStyle: "italic", letterSpacing: -0.2,
  },
  statementText: {
    fontSize: 18, fontWeight: "700", lineHeight: 28, letterSpacing: -0.3,
  },
  source: { fontSize: 12.5, fontWeight: "600", marginTop: 12 },
  actionBox: {
    marginTop: 18, borderRadius: 14, borderWidth: 1,
    paddingVertical: 14, paddingHorizontal: 16, gap: 5,
  },
  actionLabel: { fontSize: 9.5, fontWeight: "800", letterSpacing: 1 },
  actionText:  { fontSize: 14.5, fontWeight: "600", lineHeight: 21 },
  footer:      { fontSize: 11, fontWeight: "700", letterSpacing: 0.8, marginTop: 16 },
});

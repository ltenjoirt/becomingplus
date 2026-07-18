import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  Animated, Dimensions, PanResponder, Pressable, StyleSheet, Text, View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { FullThemeColors } from "../context/ThemeContext";
import { FamilyActivity } from "../lib/familyNightActivities";

// Tinder-style swipe deck. No reanimated in this project (see
// FullscreenPhotoViewer.tsx), so the drag/fling/snap-back gesture is
// hand-rolled with PanResponder + Animated, matching that established
// precedent rather than adding a new dependency.

const { width: SW, height: SH } = Dimensions.get("window");
// Card is sized off screen width AND height independently (not derived from
// each other) so it reads as a centered, floating Tinder card on every
// device — roughly 85% of width, 60% of height, comfortably shy of the
// screen edges on even the smallest iPhones.
const CARD_W = Math.round(SW * 0.85);
const CARD_H = Math.round(SH * 0.60);
const SWIPE_THRESHOLD = CARD_W * 0.32;
const SWIPE_VELOCITY   = 0.9;
const ROTATE_RANGE     = 12; // degrees at max drag
const ACTIONS_GAP      = 26;
const ACTIONS_HEIGHT   = 58;

export type FamilyNightCard =
  | { kind: "activity"; activity: FamilyActivity }
  | { kind: "ai_suggestion"; text: string; icon: string };

export type FamilyNightSwipeDeckHandle = {
  likeTop: () => void;
  skipTop: () => void;
};

interface Props {
  cards:        FamilyNightCard[];
  colors:       FullThemeColors;
  likedIds:     string[];
  onSwipe:      (card: FamilyNightCard, direction: "left" | "right") => void;
  onOpenDetail?: (activity: FamilyActivity) => void;
  onEmpty?:     () => void;
}

export const FamilyNightSwipeDeck = forwardRef<FamilyNightSwipeDeckHandle, Props>(function FamilyNightSwipeDeck(
  { cards, colors, likedIds, onSwipe, onOpenDetail, onEmpty }, ref,
) {
  const [index, setIndex] = useState(0);
  const position = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const nextScale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => { setIndex(0); }, [cards]);

  useEffect(() => {
    if (index >= cards.length && onEmpty) onEmpty();
  }, [index, cards.length]);

  const flyOff = (direction: "left" | "right", velocity = 1) => {
    const toX = direction === "right" ? SW * 1.4 : -SW * 1.4;
    Haptics.impactAsync(direction === "right" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.parallel([
      Animated.timing(position, { toValue: { x: toX, y: 40 }, duration: 260, useNativeDriver: true }),
      Animated.timing(nextScale, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      const card = cards[index];
      position.setValue({ x: 0, y: 0 });
      nextScale.setValue(0.94);
      setIndex(i => i + 1);
      if (card) onSwipe(card, direction);
    });
  };

  useImperativeHandle(ref, () => ({
    likeTop: () => flyOff("right"),
    skipTop: () => flyOff("left"),
  }));

  const snapBack = () => {
    Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: true, friction: 6 }).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      // Don't claim on mere touch-down — only once a real drag starts. This
      // lets a plain tap fall through to the nested Pressable (opens detail)
      // instead of the pan responder eating every touch immediately.
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evt, g) => Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,
      onPanResponderMove: (_evt, gesture) => {
        position.setValue({ x: gesture.dx, y: gesture.dy });
        const progress = Math.min(1, Math.abs(gesture.dx) / (CARD_W * 0.6));
        nextScale.setValue(0.94 + progress * 0.06);
      },
      onPanResponderRelease: (_evt, gesture) => {
        if (gesture.dx > SWIPE_THRESHOLD || gesture.vx > SWIPE_VELOCITY) flyOff("right");
        else if (gesture.dx < -SWIPE_THRESHOLD || gesture.vx < -SWIPE_VELOCITY) flyOff("left");
        else snapBack();
      },
    }),
  ).current;

  const rotate = position.x.interpolate({
    inputRange: [-CARD_W, 0, CARD_W],
    outputRange: [`-${ROTATE_RANGE}deg`, "0deg", `${ROTATE_RANGE}deg`],
  });
  const likeOpacity = position.x.interpolate({ inputRange: [20, CARD_W * 0.3], outputRange: [0, 1], extrapolate: "clamp" });
  const skipOpacity = position.x.interpolate({ inputRange: [-CARD_W * 0.3, -20], outputRange: [1, 0], extrapolate: "clamp" });

  const top    = cards[index];
  const second = cards[index + 1];
  const S = makeStyles(colors);

  if (!top) {
    return (
      <View style={[S.root, S.emptyWrap]}>
        <Ionicons name="checkmark-done-circle-outline" size={48} color={colors.mutedForeground} />
        <Text style={[S.emptyTitle, { color: colors.foreground }]}>You're all caught up</Text>
        <Text style={[S.emptySub, { color: colors.mutedForeground }]}>Check back later for more ideas, or adjust your filters.</Text>
      </View>
    );
  }

  return (
    <View style={S.root}>
      {/* Fixed-size stage — both cards are absolutely positioned inside it,
          so the deck's total footprint is always exactly CARD_W x CARD_H
          plus the actions row, and centers predictably in any screen. */}
      <View style={S.stage}>
        {second && (
          <Animated.View style={[S.card, { transform: [{ scale: nextScale }] }]}>
            <ActivityCardFace card={second} colors={colors} liked={false} />
          </Animated.View>
        )}

        <Animated.View
          style={[
            S.card,
            { transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }] },
          ]}
          {...panResponder.panHandlers}
        >
          <Pressable
            style={{ flex: 1 }}
            onPress={() => top.kind === "activity" && onOpenDetail?.(top.activity)}
          >
            <ActivityCardFace card={top} colors={colors} liked={top.kind === "activity" && likedIds.includes(top.activity.id)} />
          </Pressable>

          <Animated.View style={[S.stamp, S.stampLike, { opacity: likeOpacity }]} pointerEvents="none">
            <Text style={[S.stampText, { color: "#22C55E" }]}>LIKE</Text>
          </Animated.View>
          <Animated.View style={[S.stamp, S.stampSkip, { opacity: skipOpacity }]} pointerEvents="none">
            <Text style={[S.stampText, { color: "#EF4444" }]}>SKIP</Text>
          </Animated.View>
        </Animated.View>
      </View>

      <View style={S.actionsRow}>
        <Pressable style={[S.actionBtn, S.skipBtn]} onPress={() => flyOff("left")} hitSlop={10}>
          <Ionicons name="close" size={26} color="#EF4444" />
        </Pressable>
        <Pressable style={[S.actionBtn, S.likeBtn]} onPress={() => flyOff("right")} hitSlop={10}>
          <Ionicons name="heart" size={24} color="#22C55E" />
        </Pressable>
      </View>
    </View>
  );
});

function ActivityCardFace({ card, colors, liked }: { card: FamilyNightCard; colors: FullThemeColors; liked: boolean }) {
  const S = makeStyles(colors);

  if (card.kind === "ai_suggestion") {
    return (
      <LinearGradient colors={[colors.primary, colors.purple]} style={S.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={S.aiBadge}>
          <Ionicons name="sparkles" size={13} color="#fff" />
          <Text style={S.aiBadgeText}>FOR YOU</Text>
        </View>
        <Ionicons name={card.icon as any} size={64} color="#fff" style={{ opacity: 0.92 }} />
        <Text style={S.aiText}>{card.text}</Text>
      </LinearGradient>
    );
  }

  const a = card.activity;
  return (
    <>
      <LinearGradient colors={a.gradient} style={S.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        {/* Warm glow + string-light dots — a stand-in for real lifestyle
            photography (this app has no photo pipeline for content-library
            cards), tuned warmer/richer than a flat gradient block. */}
        <View style={S.heroGlow} pointerEvents="none" />
        <View style={S.heroLights} pointerEvents="none">
          {Array.from({ length: 7 }).map((_, i) => (
            <View key={i} style={[S.heroLightDot, { opacity: 0.55 + (i % 3) * 0.15 }]} />
          ))}
        </View>
        {liked && (
          <View style={S.likedBadge}>
            <Ionicons name="heart" size={13} color="#fff" />
            <Text style={S.aiBadgeText}>LIKED</Text>
          </View>
        )}
        <Text style={S.heroEmoji}>{a.emoji}</Text>
        <Ionicons name={a.icon as any} size={64} color="rgba(255,255,255,0.9)" />
      </LinearGradient>

      <View style={S.body}>
        <Text style={[S.title, { color: colors.foreground }]}>{a.emoji} {a.title}</Text>
        <Text style={[S.desc, { color: colors.mutedForeground }]} numberOfLines={2}>{a.description}</Text>

        <View style={S.metaRow}>
          <MetaChip icon="time-outline"     label={a.durationLabel} colors={colors} />
          <MetaChip icon="wallet-outline"   label={a.costLabel}     colors={colors} />
          <MetaChip icon={a.indoor ? "home-outline" : "sunny-outline"} label={a.indoor ? "Indoor" : "Outdoor"} colors={colors} />
        </View>
        <Text style={[S.bestFor, { color: colors.mutedForeground }]}>
          Best for: {a.ages.includes("all_ages") ? "All Ages" : a.ages.map(g => g.replace("_", " ")).join(", ")}
        </Text>
        <Text style={[S.tapHint, { color: colors.mutedForeground }]}>Tap for details</Text>
      </View>
    </>
  );
}

function MetaChip({ icon, label, colors }: { icon: string; label: string; colors: FullThemeColors }) {
  const S = makeStyles(colors);
  return (
    <View style={[S.metaChip, { backgroundColor: colors.border + "20" }]}>
      <Ionicons name={icon as any} size={12} color={colors.mutedForeground} />
      <Text style={[S.metaChipText, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  // Fills the available screen area and centers the whole deck (stage +
  // action buttons) both horizontally and vertically — a real Tinder-style
  // floating card, not anchored to the top.
  root: { flex: 1, alignItems: "center", justifyContent: "center" },
  // Exactly CARD_W x CARD_H — both cards are absolutely positioned inside
  // this, so the stage's own footprint never grows/shrinks with content.
  stage: { width: CARD_W, height: CARD_H },
  card: {
    width: CARD_W, height: CARD_H, borderRadius: 28, backgroundColor: c.card,
    overflow: "hidden", position: "absolute", top: 0, left: 0,
    shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8,
  },

  hero: { height: "56%", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  heroGlow: {
    position: "absolute", width: 260, height: 260, borderRadius: 130, top: -60,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  heroLights: { position: "absolute", top: 14, flexDirection: "row", gap: 14 },
  heroLightDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#FDE68A" },
  heroEmoji: { fontSize: 34, marginBottom: 2 },
  body: { flex: 1, padding: 20, gap: 6 },
  title: { fontSize: 21, fontWeight: "800", letterSpacing: -0.3 },
  desc:  { fontSize: 13.5, lineHeight: 19, fontWeight: "500" },

  metaRow: { flexDirection: "row", gap: 8, marginTop: 8, flexWrap: "wrap" },
  metaChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9 },
  metaChipText: { fontSize: 11.5, fontWeight: "700" },
  bestFor: { fontSize: 12, fontWeight: "600", marginTop: 6 },
  tapHint: { fontSize: 11, fontWeight: "600", marginTop: "auto", textAlign: "center", opacity: 0.7 },

  aiBadge: {
    position: "absolute", top: 16, left: 16, flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(255,255,255,0.22)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
  },
  likedBadge: {
    position: "absolute", top: 16, right: 16, flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(34,197,94,0.85)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
  },
  aiBadgeText: { fontSize: 10.5, fontWeight: "800", color: "#fff", letterSpacing: 0.4 },
  aiText: { fontSize: 17, fontWeight: "700", color: "#fff", textAlign: "center", marginTop: 14, paddingHorizontal: 24, lineHeight: 23 },

  stamp: { position: "absolute", top: 28, borderWidth: 3, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 4 },
  stampLike: { left: 22, borderColor: "#22C55E", transform: [{ rotate: "-18deg" }] },
  stampSkip: { right: 22, borderColor: "#EF4444", transform: [{ rotate: "18deg" }] },
  stampText: { fontSize: 24, fontWeight: "900" },

  actionsRow: { flexDirection: "row", gap: 22, marginTop: ACTIONS_GAP, height: ACTIONS_HEIGHT },
  actionBtn: {
    width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center",
    backgroundColor: c.card, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  skipBtn: {}, likeBtn: {},

  emptyWrap: { alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 60, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 17, fontWeight: "800" },
  emptySub: { fontSize: 13.5, textAlign: "center", lineHeight: 19 },
});

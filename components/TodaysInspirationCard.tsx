import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, Animated, Easing, LayoutChangeEvent,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import { reflectionPrompt, type Inspiration } from "../lib/inspiration";
import { useDevOverrides } from "../lib/devOverrides";
import { CATEGORY_LABEL, isQuotation } from "../constants/inspiration";

// ─────────────────────────────────────────────────────────────────────────────
// Today's Inspiration — one card, two states.
//
//   ┌──────────────────────┐        ┌──────────────────────┐
//   │ DISCIPLINE        ⌾ │        │ ⟨THINK ABOUT IT⟩   ✕ │
//   │                      │  tap   │                      │
//   │ Who you become is    │  ───▶  │ What is one choice   │
//   │ shaped by what you   │        │ you could make…      │
//   │ repeatedly choose.   │  ◀───  │                      │
//   │                      │ return │ Take a moment and    │
//   │                      │        │ answer honestly.     │
//   └──────────────────────┘        └──────────────────────┘
//
// The card transforms in place. No navigation, no modal — the point of the
// interaction is that the question arrives attached to the line that prompted
// it, and pushing a screen would break that connection.
//
// ── Why both faces are always mounted ────────────────────────────────────────
//
// The two faces are different heights, and animating a height is the one thing
// React Native's native driver cannot do — it would put a layout pass on the JS
// thread for every frame of the flip. So both faces are rendered, stacked
// absolutely, each measured once; the card takes the height of the taller and
// the two cross-fade. That keeps the whole transition on opacity and transform,
// and it also means the card never resizes mid-flip, which reads as a jolt even
// when it is smooth.
//
// ── What this is NOT ─────────────────────────────────────────────────────────
//
// Not a task. There is no input, no save-your-answer, no completion, and
// nothing here reports to the streak or to Today's Formation. The reflection is
// something to sit with for ten seconds and then close.
// ─────────────────────────────────────────────────────────────────────────────

/** Floor for the card, so it does not pop on the first render before measuring. */
const MIN_HEIGHT = 232;

const FLIP_IN = {
  duration: 340,
  // Decelerating, so the incoming face settles rather than arriving flat.
  easing: Easing.bezier(0.22, 1, 0.36, 1),
  useNativeDriver: true,
};

export type TodaysInspirationCardProps = {
  item: Inspiration;
  saved: boolean;
  onToggleSave: () => void;
  colors: FullThemeColors;
  /** Extra margin from the caller. The card owns everything inside its border. */
  style?: object;
};

export function TodaysInspirationCard({
  item, saved, onToggleSave, colors, style,
}: TodaysInspirationCardProps) {
  const S = useMemo(() => makeStyles(colors), [colors]);

  // `forceThinkAboutIt` is always false in a release build — see lib/devOverrides.
  // It lets the Dev Menu land straight on the second state without giving the
  // production card a second entry point.
  const { forceThinkAboutIt } = useDevOverrides();
  const [thinking, setThinking] = useState(forceThinkAboutIt);
  const flip = useRef(new Animated.Value(forceThinkAboutIt ? 1 : 0)).current;

  // Measured once per face. `height` is plain state, not animated — it settles
  // on the first layout and then never changes for a given inspiration.
  const [faceHeights, setFaceHeights] = useState({ front: 0, back: 0 });
  const measure = useCallback((face: "front" | "back") => (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    setFaceHeights(prev => (Math.abs(prev[face] - h) > 0.5 ? { ...prev, [face]: h } : prev));
  }, []);

  const turn = useCallback((toBack: boolean) => {
    haptic("light");
    setThinking(toBack);
    Animated.timing(flip, { ...FLIP_IN, toValue: toBack ? 1 : 0 }).start();
  }, [flip]);

  // One value drives both faces. The ranges overlap slightly so the card is
  // never momentarily blank in the middle of the turn.
  const frontOpacity = useMemo(() => flip.interpolate({
    inputRange: [0, 0.55], outputRange: [1, 0], extrapolate: "clamp",
  }), [flip]);
  const frontShift = useMemo(() => flip.interpolate({
    inputRange: [0, 1], outputRange: [0, -12], extrapolate: "clamp",
  }), [flip]);
  const backOpacity = useMemo(() => flip.interpolate({
    inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: "clamp",
  }), [flip]);
  const backShift = useMemo(() => flip.interpolate({
    inputRange: [0, 1], outputRange: [14, 0], extrapolate: "clamp",
  }), [flip]);

  const height = Math.max(faceHeights.front, faceHeights.back, MIN_HEIGHT);
  const quoted = isQuotation(item);

  return (
    <View style={[S.card, { height }, style]}>
      {/* ── State 1: today's inspiration ─────────────────────────────────── */}
      <Animated.View
        style={[S.face, { opacity: frontOpacity, transform: [{ translateY: frontShift }] }]}
        onLayout={measure("front")}
        pointerEvents={thinking ? "none" : "auto"}
        accessibilityElementsHidden={thinking}
        importantForAccessibility={thinking ? "no-hide-descendants" : "auto"}
      >
        <Pressable
          onPress={() => turn(true)}
          style={S.faceInner}
          accessibilityRole="button"
          accessibilityLabel={`${CATEGORY_LABEL[item.category]}. ${item.inspiration}`}
          accessibilityHint="Opens a question to think about"
        >
          <View style={S.topRow}>
            <Text style={S.eyebrow} numberOfLines={1}>{CATEGORY_LABEL[item.category]}</Text>
            <Pressable
              onPress={onToggleSave}
              hitSlop={14}
              accessibilityRole="button"
              accessibilityState={{ selected: saved }}
              accessibilityLabel={saved ? "Remove from saved" : "Save this inspiration"}
            >
              <Ionicons
                name={saved ? "bookmark" : "bookmark-outline"}
                size={19}
                color={saved ? colors.primaryText : colors.mutedForeground}
              />
            </Pressable>
          </View>

          {/* The footer label that used to sit under this is gone. Rather than
              leaving the space it held as a gap, the quote takes the whole of
              the card below the eyebrow and centres in it — so a two-line
              inspiration and a five-line one both sit deliberately, and the
              card keeps its height. */}
          <View style={S.frontBody}>
            <Text style={[S.inspiration, quoted && S.quoted]}>
              {quoted ? `“${item.inspiration}”` : item.inspiration}
            </Text>

            {!!item.reference && <Text style={S.reference}>{item.reference}</Text>}
          </View>
        </Pressable>
      </Animated.View>

      {/* ── State 2: think about it ──────────────────────────────────────── */}
      <Animated.View
        style={[S.face, { opacity: backOpacity, transform: [{ translateY: backShift }] }]}
        onLayout={measure("back")}
        pointerEvents={thinking ? "auto" : "none"}
        accessibilityElementsHidden={!thinking}
        importantForAccessibility={thinking ? "auto" : "no-hide-descendants"}
      >
        <View style={S.faceInner}>
          <View style={S.topRow}>
            <View style={S.pill}>
              <Text style={S.pillText}>THINK ABOUT IT</Text>
            </View>
            <Pressable
              onPress={() => turn(false)}
              hitSlop={14}
              accessibilityRole="button"
              accessibilityLabel="Back to today's inspiration"
            >
              <Ionicons name="close" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <Text style={S.question}>{item.reflection}</Text>

          <View style={S.spacer} />
          <Text style={S.prompt}>{reflectionPrompt(item)}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  // Becoming+ card language, unchanged: large radius, hairline border, card fill.
  card: {
    backgroundColor: c.card,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: c.border + "70",
    overflow: "hidden",
  },
  // Both faces occupy the same box and cross-fade.
  face:      { position: "absolute", left: 0, right: 0, top: 0 },
  faceInner: { paddingHorizontal: 24, paddingTop: 22, paddingBottom: 24, minHeight: MIN_HEIGHT },

  topRow:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 26 },
  eyebrow: { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.3, flex: 1 },

  // ── State 1 ────────────────────────────────────────────────────────────────
  // Takes the space under the eyebrow and centres the quote in it. `marginTop`
  // on the quote is now the gap BELOW the eyebrow at its tightest, so a long
  // inspiration still clears the category row.
  frontBody: { flex: 1, justifyContent: "center" },
  inspiration: {
    fontSize: 25, lineHeight: 35, fontWeight: "700",
    color: c.foreground, letterSpacing: -0.5, marginTop: 24,
  },
  quoted:    { fontStyle: "italic", fontWeight: "600" },
  reference: { fontSize: 13, fontWeight: "700", color: c.mutedForeground, marginTop: 16 },

  spacer: { flex: 1, minHeight: 26 },

  // ── State 2 ────────────────────────────────────────────────────────────────
  // An outlined pill, so the label reads as a mode the card is in rather than
  // as another eyebrow.
  pill: {
    paddingHorizontal: 11, paddingVertical: 5, borderRadius: 99,
    borderWidth: 1, borderColor: c.border,
  },
  pillText: { fontSize: 9.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.2 },

  question: {
    fontSize: 20, lineHeight: 30, fontWeight: "700",
    color: c.foreground, letterSpacing: -0.35, marginTop: 24,
  },
  prompt: { fontSize: 13.5, lineHeight: 20, color: c.mutedForeground },
});

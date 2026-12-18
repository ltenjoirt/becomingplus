import React, { useEffect, useRef } from "react";
import {
  View, Text, Pressable, StyleSheet, Animated, Easing, ScrollView,
} from "react-native";

import type { FullThemeColors } from "../context/ThemeContext";
import type { TutorialGuide as Guide } from "../constants/onboardingFlow";
import { haptic } from "../lib/haptics";

// ─────────────────────────────────────────────────────────────────────────────
// The guided explanation, as a sheet over the stage it explains.
//
//   ┌───────────────────────────┐
//   │                           │  ← the real screen, dimmed
//   │      RECEIVE              │
//   │      "He who is slow      │
//   │       to anger…"          │
//   ├───────────────────────────┤
//   │  RECEIVE                  │
//   │  Start with what          │
//   │  Scripture says about     │
//   │  the identity you're      │
//   │  practicing…              │
//   │  ┌─────────────────────┐  │
//   │  │      SHOW ME        │  │
//   │  └─────────────────────┘  │
//   └───────────────────────────┘
//
// ── Why a sheet and not a tooltip ────────────────────────────────────────────
//
// The thing being explained is the whole screen — a verse, a truth, an action —
// so there is no small target for a tooltip to point at, and a floating bubble
// over centred text would cover the words it is describing. A sheet leaves the
// stage visible above it and puts the explanation somewhere the eye already
// goes for a button.
//
// ── It blocks, deliberately ──────────────────────────────────────────────────
//
// The backdrop takes touches rather than passing them through. A first-time
// user who swipes past the explanation has been taught nothing, and the swipe
// they were about to learn is the one gesture the tutorial exists to teach. The
// backdrop is NOT itself a dismiss target for the same reason: the button is
// the way out, so a stray tap cannot skip the explanation by accident.
//
// ── Onboarding only ──────────────────────────────────────────────────────────
//
// Nothing renders this but app/onboarding. It is not reachable from the daily
// flow, because the daily flow does not import it.
// ─────────────────────────────────────────────────────────────────────────────

export type TutorialGuideProps = {
  guide: Guide;
  onDismiss: () => void;
  colors: FullThemeColors;
  bottomInset: number;
  /** Kept clear of the back button and the progress bar at the top. */
  topInset: number;
};

export function TutorialGuide({
  guide, onDismiss, colors, bottomInset, topInset,
}: TutorialGuideProps) {
  const S = React.useMemo(() => makeStyles(colors), [colors]);

  // Fade the dim, lift the card. 220ms — long enough to read as arriving,
  // short enough that it is never in the way of someone moving quickly.
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1, duration: 220, easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter, guide.title]);

  const dismiss = () => { haptic("light"); onDismiss(); };

  return (
    <Animated.View
      style={[S.root, { opacity: enter, paddingTop: topInset }]}
      // Everything behind is unreachable while this is up — including the
      // pager's swipe, which is the point.
      accessibilityViewIsModal
      accessibilityLiveRegion="polite"
    >
      {/* Not a dismiss target. See the note above. */}
      <View style={S.scrim} />

      <Animated.View style={[S.sheet, {
        paddingBottom: bottomInset + 22,
        transform: [{
          translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }),
        }],
      }]}>
        {/* A long description on a small phone scrolls INSIDE the card, so the
            button below it can never be pushed off the screen. `grow` keeps a
            short one from stretching to fill a height it does not need. */}
        <ScrollView
          style={S.bodyScroll}
          contentContainerStyle={S.body}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Text style={S.stage}>{guide.title.toUpperCase()}</Text>
          {!!guide.description && <Text style={S.description}>{guide.description}</Text>}
        </ScrollView>

        {!!guide.cta && (
          <Pressable
            onPress={dismiss}
            style={({ pressed }) => [S.cta, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel={guide.cta}
          >
            <Text style={S.ctaText}>{guide.cta}</Text>
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, justifyContent: "flex-end" },

  /* Dimmed, not blacked out: the stage behind stays legible, because the
     explanation is about what is on it. */
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.62)" },

  sheet: {
    backgroundColor: c.card,
    borderTopLeftRadius: 26, borderTopRightRadius: 26,
    borderTopWidth: 1, borderColor: c.border,
    paddingHorizontal: 26, paddingTop: 26,
    /* Never taller than half the screen, so the stage it explains is always
       visible above it — on a small phone as well as a large one. */
    maxHeight: "56%",
  },

  bodyScroll: { flexGrow: 0 },
  body: { paddingBottom: 4 },

  stage: {
    fontSize: 11, fontWeight: "800", color: c.primaryText, letterSpacing: 2,
  },
  description: {
    fontSize: 17, lineHeight: 26, color: c.foreground, marginTop: 12,
  },

  cta: {
    marginTop: 22, height: 54, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
    backgroundColor: c.primary,
  },
  ctaText: {
    fontSize: 13, fontWeight: "800", letterSpacing: 1.4, color: c.onPrimary,
  },
});

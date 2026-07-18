import React, { useRef, useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";
import { ONBOARDING_BRAND as colors } from "./onboardingTheme";
import { StoryCTAButton } from "./StoryCTAButton";
import { FRAME_HEIGHT, CONTENT_WIDTH, HEADER_MARGIN_TOP, HEADER_BLOCK_HEIGHT, GAP_TEXT_TO_ART, GAP_ART_TO_BUTTON, fitFrame } from "./storyFrame";

// Both poses are now normalized, standalone, transparent-background assets
// (couple-only ink content re-padded to match drift-couple-line.png's
// ink-to-canvas ratio exactly) — previously each was a crop out of a much
// larger canvas at an arbitrary zoom (0.176 and 0.561 native ink ratio
// respectively), which read noticeably larger than the other story screens
// even inside the same shared frame box.

// Starting frame: couple turned away, cracked heart between them.
const apart = require("../../assets/onboarding/apart.png");
const APART_W = 853;
const APART_H = 936;
const APART_ASPECT = APART_W / APART_H;

// Final resting frame: couple's hands meeting, heart whole and unbroken —
// a distinct, wider source image (not the same canvas as apart.png).
const HANDS = require("../../assets/onboarding/hands-meet-healed.png");
const HANDS_W = 1536;
const HANDS_H = 1656;
const HANDS_ASPECT = HANDS_W / HANDS_H;

// Fit into the shared illustration frame (same height/position on every
// story screen) — both poses share one width, sized against whichever of
// the two aspect ratios is taller at that width, so neither ever overflows.
// Each image's own height is then derived from its own (now near-identical)
// aspect ratio, so neither pose stretches during the crossfade.
const TALLEST_ASPECT = Math.min(APART_ASPECT, HANDS_ASPECT);
const { width: artWidth } = fitFrame(TALLEST_ASPECT, CONTENT_WIDTH, FRAME_HEIGHT);
const apartHeight = artWidth / APART_ASPECT;
const handsHeight  = artWidth / HANDS_ASPECT;

interface Props {
  insets: EdgeInsets;
  onNext: () => void;
}

// Slide 5 of 7 — "Choose each other. Every day." Disconnected (turned away,
// cracked heart) -> turning toward each other, arms extending -> hands meet,
// heart whole. Holds on the final frame until the user taps Continue, which
// advances to slide 6 ("Stronger together. Through every season.") — this is
// not the end of onboarding.
export function OnboardingPageFive({ insets, onNext }: Props) {
  const textOp = useRef(new Animated.Value(0)).current;
  const textTy = useRef(new Animated.Value(10)).current;

  const apartOp = useRef(new Animated.Value(1)).current;
  const handsOp = useRef(new Animated.Value(0)).current;
  const handsTx = useRef(new Animated.Value(-10)).current;
  const settlePulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(textOp, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(textTy, { toValue: 0, duration: 380, useNativeDriver: true }),
    ]).start();

    // The "apart" pose (turned away, cracked heart) is visible immediately on
    // mount — this short pause is just long enough to register it before
    // they turn in, reach, and their hands meet with the heart made whole.
    Animated.sequence([
      Animated.delay(150),
      Animated.parallel([
        Animated.timing(apartOp, { toValue: 0, duration: 450, useNativeDriver: true }),
        Animated.timing(handsOp, { toValue: 1, duration: 450, useNativeDriver: true }),
        Animated.spring(handsTx, { toValue: 0, friction: 8, tension: 80, useNativeDriver: true }),
      ]),
    ]).start(() => {
      // A very small settle once they've connected.
      Animated.loop(
        Animated.sequence([
          Animated.timing(settlePulse, { toValue: 1.015, duration: 900, useNativeDriver: true }),
          Animated.timing(settlePulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        ])
      ).start();
    });
  }, []);

  return (
    <View style={{ flex: 1, paddingHorizontal: 32 }}>
      {/* Absorbs any extra vertical room on taller devices — the fixed gaps
          around the illustration below stay exactly as sized either way. */}
      <View style={{ flex: 1 }} />

      <Animated.View style={{ marginTop: HEADER_MARGIN_TOP, minHeight: HEADER_BLOCK_HEIGHT, opacity: textOp, transform: [{ translateY: textTy }] }}>
        <Text style={s.headline}>
          <Text style={{ color: colors.primary }}>Choose each other.</Text>{"\n"}
          Every day.
        </Text>
        <Text style={s.body}>
          Great relationships don't happen by chance.{"\n\n"}
          They're built through the choices you make every day.
        </Text>
      </Animated.View>

      {/* Shared illustration frame — same fixed height/position as every
          other story screen (see storyFrame.ts), art centered within it. */}
      <View style={{ height: FRAME_HEIGHT, marginTop: GAP_TEXT_TO_ART, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: artWidth, height: Math.max(apartHeight, handsHeight), alignItems: "center", justifyContent: "center" }}>
          <Animated.Image
            source={apart}
            resizeMode="contain"
            fadeDuration={0}
            style={{ position: "absolute", width: artWidth, height: apartHeight, opacity: apartOp }}
          />
          <Animated.Image
            source={HANDS}
            resizeMode="contain"
            fadeDuration={0}
            style={{
              position: "absolute", width: artWidth, height: handsHeight, opacity: handsOp,
              transform: [{ translateX: handsTx }, { scale: settlePulse }],
            }}
          />
        </View>
      </View>

      <View style={{ height: GAP_ART_TO_BUTTON }} />

      <View style={{ paddingBottom: insets.bottom + 8 }}>
        <StoryCTAButton label="Continue" onPress={onNext} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  headline: { fontSize: 32, fontWeight: "800", letterSpacing: -0.6, lineHeight: 38, color: colors.foreground, marginBottom: 16 },
  body:     { fontSize: 16, lineHeight: 25, color: colors.mutedForeground },
});

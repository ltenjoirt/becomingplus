import React, { useRef, useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";
import { ONBOARDING_BRAND as colors } from "./onboardingTheme";
import { StoryCTAButton } from "./StoryCTAButton";
import { FRAME_HEIGHT, CONTENT_WIDTH, HEADER_MARGIN_TOP, HEADER_BLOCK_HEIGHT, GAP_TEXT_TO_ART, GAP_ART_TO_BUTTON, fitFrame } from "./storyFrame";

// Normalized standalone asset (couple + decorative sparkles/heart, transparent
// background) — replaces the old crop-band-from-full-illustration approach.
// The couple's own ink content used to fill ~85% of the displayed crop's
// height while Page Two's couple (the reference) only filled ~35% of its
// own canvas — same shared FRAME_HEIGHT box, but this screen's couple
// rendered dramatically larger. Re-padded so the couple-only ink-to-canvas
// ratio now matches drift-couple-line.png exactly.
const coffee = require("../../assets/onboarding/coffee.png");
const ART_W = 1023;
const ART_H = 1339;
const ART_ASPECT = ART_W / ART_H;

// Fit into the shared illustration frame (same height/position on every
// story screen).
const { width: artWidth, height: artHeight } = fitFrame(ART_ASPECT, CONTENT_WIDTH, FRAME_HEIGHT);

interface Props {
  insets: EdgeInsets;
  onNext: () => void;
}

// "Small moments. Big difference." — the coffee illustration, couple close,
// looking at one another.
export function OnboardingPageFour({ insets, onNext }: Props) {
  const textOp = useRef(new Animated.Value(0)).current;
  const textTy = useRef(new Animated.Value(10)).current;
  const artOp  = useRef(new Animated.Value(0)).current;
  const artScale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(textOp, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(textTy, { toValue: 0, duration: 380, useNativeDriver: true }),
    ]).start();

    // Art starts immediately alongside the text — no upfront hold.
    Animated.parallel([
      Animated.timing(artOp, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(artScale, { toValue: 1, friction: 8, tension: 90, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <View style={{ flex: 1, paddingHorizontal: 32 }}>
      {/* Absorbs any extra vertical room on taller devices — the fixed gaps
          around the illustration below stay exactly as sized either way. */}
      <View style={{ flex: 1 }} />

      <Animated.View style={{ marginTop: HEADER_MARGIN_TOP, minHeight: HEADER_BLOCK_HEIGHT, opacity: textOp, transform: [{ translateY: textTy }] }}>
        <Text style={s.headline}>
          Small moments.{"\n"}
          <Text style={{ color: colors.primary }}>Big difference.</Text>
        </Text>
        <Text style={s.body}>
          Connection isn't built{"\n"}
          through grand gestures.{"\n\n"}
          It's built through{"\n"}
          small intentional moments{"\n"}
          every single day.
        </Text>
      </Animated.View>

      {/* Shared illustration frame — same fixed height/position as every
          other story screen (see storyFrame.ts), art centered within it. */}
      <View style={{ height: FRAME_HEIGHT, marginTop: GAP_TEXT_TO_ART, alignItems: "center", justifyContent: "center" }}>
        <Animated.Image
          source={coffee}
          resizeMode="contain"
          fadeDuration={0}
          style={{
            width: artWidth,
            height: artHeight,
            opacity: artOp,
            transform: [{ scale: artScale }],
          }}
        />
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

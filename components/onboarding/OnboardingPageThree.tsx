import React, { useRef, useEffect } from "react";
import { View, Text, Image, StyleSheet, Animated } from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";
import { ONBOARDING_BRAND as colors } from "./onboardingTheme";
import { StoryCTAButton } from "./StoryCTAButton";
import { FRAME_HEIGHT, CONTENT_WIDTH, HEADER_MARGIN_TOP, HEADER_BLOCK_HEIGHT, GAP_TEXT_TO_ART, GAP_ART_TO_BUTTON, fitFrame } from "./storyFrame";

// Normalized standalone asset (couple + floating-worries icons, transparent
// background) — replaces the old approach of cropping a fixed 0.25-0.65 band
// out of a full mockup screenshot. That crop's own ink content filled ~90%
// of its band's height, while every other story screen's source art only
// filled ~35% of its own canvas — same shared FRAME_HEIGHT box, but this
// screen's couple rendered dramatically larger than the others. The asset
// itself has now been re-padded so its ink-to-canvas ratio matches
// drift-couple-line.png (Page Two) exactly, so no per-screen crop/bleed
// workaround is needed anymore — this page now follows the exact same
// pattern as every other story screen.
const driftIcons = require("../../assets/onboarding/drift-icons.png");
const ART_W = 853;
const ART_H = 1017;
const ART_ASPECT = ART_W / ART_H;

// Fit into the shared illustration frame (same height/position on every
// story screen).
const { width: artWidth, height: artHeight } = fitFrame(ART_ASPECT, CONTENT_WIDTH, FRAME_HEIGHT);

interface Props {
  insets: EdgeInsets;
  onNext: () => void;
}

// "It's not because you stopped loving each other..." — life's floating
// distractions (work, kids, calendar, bills, home) appear between them.
export function OnboardingPageThree({ insets, onNext }: Props) {
  const textOp = useRef(new Animated.Value(0)).current;
  const textTy = useRef(new Animated.Value(10)).current;
  const artOp  = useRef(new Animated.Value(0)).current;
  const artTy  = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(textOp, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(textTy, { toValue: 0, duration: 380, useNativeDriver: true }),
    ]).start();

    // Art starts immediately alongside the text — no upfront hold.
    Animated.parallel([
      Animated.timing(artOp, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(artTy, { toValue: 0, friction: 9, tension: 90, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <View style={{ flex: 1, paddingHorizontal: 32 }}>
      {/* Absorbs any extra vertical room on taller devices — the fixed gaps
          around the illustration below stay exactly as sized either way. */}
      <View style={{ flex: 1 }} />

      <Animated.View style={{ marginTop: HEADER_MARGIN_TOP, minHeight: HEADER_BLOCK_HEIGHT, opacity: textOp, transform: [{ translateY: textTy }] }}>
        <Text style={s.headline}>
          It's not because{"\n"}
          you didn't{"\n"}
          <Text style={{ color: colors.primary }}>loving each other...</Text>
        </Text>
        <Text style={s.body}>
          Nobody teaches you how to{"\n"}
          get ready for a whole person.
        </Text>
      </Animated.View>

      {/* Shared illustration frame — same fixed height/position as every
          other story screen (see storyFrame.ts), art centered within it. */}
      <View style={{ height: FRAME_HEIGHT, marginTop: GAP_TEXT_TO_ART, alignItems: "center", justifyContent: "center" }}>
        <Animated.Image
          source={driftIcons}
          resizeMode="contain"
          fadeDuration={0}
          style={{
            width: artWidth,
            height: artHeight,
            opacity: artOp,
            transform: [{ translateY: artTy }],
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

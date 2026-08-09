import React, { useRef, useEffect } from "react";
import { View, Text, Image, StyleSheet, Animated, Easing } from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";
import { ONBOARDING_BRAND as colors } from "./onboardingTheme";
import { StoryCTAButton } from "./StoryCTAButton";
import { FRAME_HEIGHT, CONTENT_WIDTH, HEADER_MARGIN_TOP, HEADER_BLOCK_HEIGHT, GAP_TEXT_TO_ART, GAP_ART_TO_BUTTON, fitFrame } from "./storyFrame";

// Continuous-line couple, back to back, both on their phones — used exactly
// as provided (no crop, no edge-bleed/clip like the previous asset). The
// connecting line already reaches this image's own left/right edges, so the
// full, unmodified image is shown via contain-fit rather than any cropping.
const driftCouple = require("../../assets/onboarding/drift-couple-line.png");
const ART_W = 1126;
const ART_H = 1397;
const ART_ASPECT = ART_W / ART_H;

// Fit into the shared illustration frame (same height/position on every
// story screen) — height-constrained here since this source image carries
// generous built-in whitespace above/below the figures, which keeps the
// full image safely clear of the Continue button on every device size.
const { width: artWidth, height: artHeight } = fitFrame(ART_ASPECT, CONTENT_WIDTH, FRAME_HEIGHT);

const BODY_LINES = [
  "You learn the patterns you grew up with.",
  "You carry what was never healed.",
  "You guess at what you actually want.",
  "And you find out far too late.",
];

interface Props {
  insets: EdgeInsets;
  onNext: () => void;
}

// "Every relationship drifts." — couple sitting together, both on their phones.
export function OnboardingPageTwo({ insets, onNext }: Props) {
  const headlineOp = useRef(new Animated.Value(0)).current;
  const headlineTy = useRef(new Animated.Value(14)).current;
  const lineAnims  = useRef(BODY_LINES.map(() => ({ op: new Animated.Value(0), ty: new Animated.Value(8) }))).current;

  // The line "draws itself" left to right: a fixed-position image inside a
  // container whose width animates 0 -> full, so more of the same static
  // image is progressively exposed — the woman resolves first (she's on the
  // left third of the art), the connecting line keeps going, then the man.
  const reveal = useRef(new Animated.Value(0)).current;
  const settle = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    // Text stagger (unchanged) runs independently of the art — the art no
    // longer waits for all four lines to finish before it even starts. It
    // used to not begin drawing until ~1.15s in and take another 1.4s to
    // finish (illustration fully visible only ~2.5s after mount); now it
    // starts at mount and finishes well under a second, while still reading
    // as a quick "drawing" motion rather than a hard pop.
    const REVEAL_DURATION = 550;

    Animated.parallel([
      Animated.timing(headlineOp, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(headlineTy, { toValue: 0, duration: 240, useNativeDriver: true }),
    ]).start();

    Animated.stagger(90, lineAnims.map(a =>
      Animated.parallel([
        Animated.timing(a.op, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(a.ty, { toValue: 0, duration: 220, useNativeDriver: true }),
      ])
    )).start();

    Animated.timing(reveal, {
      toValue: 1, duration: REVEAL_DURATION,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false, // width can't be driven natively
    }).start(() => {
      Animated.spring(settle, { toValue: 1, friction: 7, tension: 120, useNativeDriver: true }).start();
    });
  }, []);

  return (
    <View style={{ flex: 1 }}>
      {/* Absorbs any extra vertical room on taller devices, anchoring the
          text+illustration+button group toward the lower part of the
          screen rather than the very top — the fixed gaps around the
          illustration below stay exactly as sized either way. */}
      <View style={{ flex: 1 }} />

      <View style={{ paddingHorizontal: 32, minHeight: HEADER_BLOCK_HEIGHT + HEADER_MARGIN_TOP }}>
        <Animated.View style={{ marginTop: HEADER_MARGIN_TOP, opacity: headlineOp, transform: [{ translateY: headlineTy }] }}>
          <Text style={s.headline}>
            Most people prepare for{"\n"}
            <Text style={{ color: colors.primary }}>a wedding.</Text>
          </Text>
        </Animated.View>

        <View style={{ marginTop: 10 }}>
          {BODY_LINES.map((line, i) => (
            <Animated.Text
              key={line}
              style={[s.body, { opacity: lineAnims[i].op, transform: [{ translateY: lineAnims[i].ty }] }]}
            >
              {line}
            </Animated.Text>
          ))}
        </View>
      </View>

      {/* Shared illustration frame — same fixed height/position as every
          other story screen (see storyFrame.ts), full image centered within
          it (no crop, no edge-bleed). */}
      <View style={{ height: FRAME_HEIGHT, marginTop: GAP_TEXT_TO_ART, alignItems: "center", justifyContent: "center" }}>
        <Animated.View style={{ transform: [{ scale: settle }] }}>
          <View style={{ width: artWidth, height: artHeight, overflow: "hidden" }}>
            <Animated.View
              style={{
                width: reveal.interpolate({ inputRange: [0, 1], outputRange: [0, artWidth] }),
                height: artHeight,
                overflow: "hidden",
              }}
            >
              <Image
                source={driftCouple}
                style={{ width: artWidth, height: artHeight }}
                resizeMode="contain"
                fadeDuration={0}
              />
            </Animated.View>
          </View>
        </Animated.View>
      </View>

      <View style={{ height: GAP_ART_TO_BUTTON }} />

      <View style={{ paddingHorizontal: 32, paddingBottom: insets.bottom + 8 }}>
        <StoryCTAButton label="Continue" onPress={onNext} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  headline: { fontSize: 32, fontWeight: "800", letterSpacing: -0.6, lineHeight: 38, color: colors.foreground, marginBottom: 14 },
  body:     { fontSize: 16, lineHeight: 24, color: colors.mutedForeground },
});

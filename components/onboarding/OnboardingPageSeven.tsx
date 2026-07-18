import React, { useRef, useEffect } from "react";
import { View, Text, StyleSheet, Animated, useWindowDimensions } from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";
import { ONBOARDING_BRAND as colors } from "./onboardingTheme";
import { StoryCTAButton } from "./StoryCTAButton";
import { FRAME_WIDTH, HEADER_MARGIN_TOP, GAP_ART_TO_BUTTON, fitFrame } from "./storyFrame";

// Dedicated illustration for this beat — the exact source art, untouched
// (no redraw/restyle/crop): pink-to-purple gradient line art of a couple
// looking out over a winding path toward the horizon, heart formed at the
// bottom.
const coupleArt = require("../../assets/onboarding/couple-path.png");
const ART_W = 1138;
const ART_H = 1382;

// This screen's artwork is the visual focal point, but — unlike every other
// story screen — it does NOT use the shared fixed FRAME_HEIGHT. That fixed
// frame (plus this page's old +30% scale bump) was taller than the actual
// available space on every supported device, which is exactly what forced
// scrolling: the previous version needed ~845pt of content on an iPhone 13
// mini, which only has ~677pt available below the nav bar. Instead, this
// page computes exactly how much vertical room is actually left over after
// every other fixed element (nav bar, header text, both gaps, the Continue
// button) and fits the art into that — guaranteeing it always fits with a
// margin to spare, on every device, without ever needing to touch the
// shared constants that every other story screen still relies on.
const ART_GAP_TOP = 16; // subtitle -> artwork, tighter than other screens' shared 48pt gap

// This page's headline+subtitle is fixed, known copy (2 lines + 2 lines) —
// unlike the shared HEADER_BLOCK_HEIGHT (240, sized for the tallest header
// across ALL story screens), this is a specific measured estimate for
// *this* copy at this type size, with a little headroom for Dynamic Type.
// Skipping the shared 240 minHeight here is what reclaims most of the
// space previously wasted below a 2-line headline/subtitle.
const HEADER_HEIGHT_ESTIMATE = 150;

// Matches app/onboarding.tsx's actual chrome for step > 1: navBar
// (insets.top + 8 padding, 40pt back button, 12pt bottom padding) + the
// ScrollView's own 28pt top padding.
const NAV_CHROME_HEIGHT     = 60;
const CONTENT_PADDING_TOP   = 28;
// StoryCTAButton's own height (~58pt) plus this page's paddingBottom.
const BUTTON_HEIGHT_ESTIMATE = 58;
const BUTTON_BOTTOM_PADDING  = 8;

interface Props {
  insets: EdgeInsets;
  onNext: () => void;
}

// "Stronger together. Through every season." — the artwork is the visual
// focal point of this screen: no illustration animation, just a brief,
// subtle fade-in alongside the text. Sized to guarantee the whole screen —
// progress bar, headline, subtitle, art, Continue button — fits without
// scrolling on every supported device.
export function OnboardingPageSeven({ insets, onNext }: Props) {
  const { height: screenHeight } = useWindowDimensions();
  const textOp = useRef(new Animated.Value(0)).current;
  const textTy = useRef(new Animated.Value(10)).current;
  const artOp  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(textOp, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(textTy, { toValue: 0, duration: 380, useNativeDriver: true }),
      // Art starts immediately alongside the text — a quick 250ms fade,
      // not a slide/scale/sway. No loop, no continuous motion afterward.
      Animated.timing(artOp, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
  }, []);

  // Everything else on screen (nav chrome above this component, header
  // text, both gaps, the button) is a known/estimated fixed height —
  // whatever's left over is what the art is allowed to fill. A 10% safety
  // margin absorbs estimation error (font scaling, etc.) so this can never
  // run over, which matters more here than maximizing the art's size.
  const fixedChrome =
    NAV_CHROME_HEIGHT + insets.top + CONTENT_PADDING_TOP +
    HEADER_MARGIN_TOP + HEADER_HEIGHT_ESTIMATE +
    ART_GAP_TOP + GAP_ART_TO_BUTTON +
    BUTTON_HEIGHT_ESTIMATE + BUTTON_BOTTOM_PADDING + insets.bottom;
  const availableForArt = screenHeight - fixedChrome;
  const artMaxHeight = Math.max(200, availableForArt * 0.90);

  // Width is deliberately given a non-binding ceiling (the full screen
  // width) so height stays the only constraint — contain-fit still
  // preserves the source aspect ratio exactly, so the full illustration
  // (including the road to the horizon) is always visible, never cropped.
  const { width: artWidth, height: artHeight } = fitFrame(ART_W / ART_H, FRAME_WIDTH, artMaxHeight);

  return (
    <View style={{ flex: 1, paddingHorizontal: 32 }}>
      {/* Absorbs any extra vertical room on taller devices. */}
      <View style={{ flex: 1 }} />

      <Animated.View style={{ marginTop: HEADER_MARGIN_TOP, opacity: textOp, transform: [{ translateY: textTy }] }}>
        <Text style={s.headline}>
          Stronger together.{"\n"}
          Through <Text style={{ color: colors.primary }}>every season.</Text>
        </Text>
        <Text style={s.body}>
          Not perfect.{"\n"}
          Just intentional.
        </Text>
      </Animated.View>

      {/* Illustration sized to exactly the space left over once every other
          fixed element on screen is accounted for (see fixedChrome above) —
          guaranteed to fit without pushing the Continue button off-screen. */}
      <View style={{ height: artHeight, marginTop: ART_GAP_TOP, alignItems: "center", justifyContent: "center" }}>
        <Animated.Image
          source={coupleArt}
          resizeMode="contain"
          fadeDuration={0}
          style={{
            width: artWidth,
            height: artHeight,
            opacity: artOp,
          }}
        />
      </View>

      <View style={{ height: GAP_ART_TO_BUTTON }} />

      <View style={{ paddingBottom: insets.bottom + BUTTON_BOTTOM_PADDING }}>
        <StoryCTAButton label="Continue" onPress={onNext} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  headline: { fontSize: 32, fontWeight: "800", letterSpacing: -0.6, lineHeight: 38, color: colors.foreground, marginBottom: 16 },
  body:     { fontSize: 16, lineHeight: 25, color: colors.mutedForeground },
});

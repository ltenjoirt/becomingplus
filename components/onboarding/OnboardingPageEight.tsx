import React, { useRef, useEffect } from "react";
import { View, Text, Pressable, StyleSheet, Animated } from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";
import { ONBOARDING_BRAND as colors } from "./onboardingTheme";
import { StoryCTAButton } from "./StoryCTAButton";
import { HEADER_MARGIN_TOP } from "./storyFrame";

const logo = require("../../assets/logo.png");
const LOGO_SIZE = 108;

interface Props {
  insets: EdgeInsets;
  onNext: () => void;
  /** Navigates to the real Sign In screen — see onboarding.tsx's shared
   *  `goToSignIn` handler, the single navigation path every "Already have an
   *  account? Sign In" link in onboarding uses. */
  onSignIn: () => void;
}

// The emotional payoff of the story: logo, then headline, then the three
// supporting lines sitting close beneath it — deliberately pulled up into
// the space an illustration used to occupy, so the words read as the
// screen's visual centerpiece rather than a placeholder for missing
// artwork. Generous open space is reserved below, before the CTA, instead.
export function OnboardingPageEight({ insets, onNext, onSignIn }: Props) {
  const logoScale = useRef(new Animated.Value(0.82)).current;
  const logoOp    = useRef(new Animated.Value(0)).current;
  const textOp    = useRef(new Animated.Value(0)).current;
  const textTy    = useRef(new Animated.Value(12)).current;
  const btnOp     = useRef(new Animated.Value(0)).current;
  const btnTy     = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOp, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, friction: 6.5, tension: 70, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(textOp, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(textTy, { toValue: 0, duration: 450, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(btnOp, { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.timing(btnTy, { toValue: 0, duration: 350, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  return (
    <View style={{ flex: 1, paddingHorizontal: 32, alignItems: "center" }}>
      <Animated.Image
        source={logo}
        resizeMode="contain"
        fadeDuration={0}
        style={{
          width: LOGO_SIZE, height: LOGO_SIZE, marginTop: HEADER_MARGIN_TOP, opacity: logoOp,
          transform: [{ scale: logoScale }],
        }}
      />

      <Animated.Text style={[s.headline, { opacity: textOp, transform: [{ translateY: textTy }], marginTop: 28 }]}>
        Let's start growing together.
      </Animated.Text>

      <Animated.Text style={[s.body, { opacity: textOp, transform: [{ translateY: textTy }], marginTop: 48 }]}>
        Small moments.{"\n"}Stronger habits.{"\n"}A healthier relationship.
      </Animated.Text>

      {/* The illustration used to sit here — removed, not replaced. All the
          leftover space is reserved below the text instead, so the CTA
          still gets generous, prominent breathing room. */}
      <View style={{ flex: 1 }} />

      <Animated.View style={{ opacity: btnOp, transform: [{ translateY: btnTy }], position: "absolute", bottom: insets.bottom + 8, left: 32, right: 32, gap: 16 }}>
        <StoryCTAButton label="Let's Get Started" onPress={onNext} />
        <Pressable
          onPress={onSignIn}
          style={{ alignItems: "center" }}
          hitSlop={{ top: 14, bottom: 14, left: 24, right: 24 }}
          accessibilityRole="button"
          accessibilityLabel="Already have an account? Sign In"
        >
          <Text style={s.signInText}>
            Already have an account? <Text style={{ color: colors.primary, fontWeight: "700" }}>Sign In</Text>
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  headline: { fontSize: 27, fontWeight: "800", letterSpacing: -0.5, color: colors.foreground, textAlign: "center" },
  body:     { fontSize: 16, lineHeight: 30, color: colors.mutedForeground, textAlign: "center" },
  signInText: { fontSize: 14, color: colors.mutedForeground },
});

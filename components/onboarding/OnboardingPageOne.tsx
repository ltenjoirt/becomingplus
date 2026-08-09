import React, { useRef, useEffect } from "react";
import { View, Text, Pressable, StyleSheet, Animated } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { EdgeInsets } from "react-native-safe-area-context";

const coupleOutline = require("../../assets/couple-outline.png");

interface OnboardingPageOneProps {
  insets: EdgeInsets;
  onNext: () => void;
}

// FINAL / APPROVED — do not modify layout, illustration, copy, typography,
// colors, button, gradients, spacing, or animations. Extracted verbatim from
// the original step-1 block in app/onboarding.tsx (functionally identical,
// only moved into its own file so it can anchor the rest of the story).
export function OnboardingPageOne({ insets, onNext }: OnboardingPageOneProps) {
  // Welcome screen entrance animations
  const wSlogan1Op = useRef(new Animated.Value(0)).current;
  const wSlogan2Op = useRef(new Animated.Value(0)).current;
  const wLogoOp    = useRef(new Animated.Value(0)).current;
  const wCoupleOp  = useRef(new Animated.Value(0)).current;
  const wCoupleTy  = useRef(new Animated.Value(12)).current;
  const wDescOp    = useRef(new Animated.Value(0)).current;
  const wBtnOp     = useRef(new Animated.Value(0)).current;
  const wBtnTy     = useRef(new Animated.Value(20)).current;

  // Welcome entrance — same staged reveal, compressed to near-instant timing.
  // Logo/illustration used to not even start appearing until 800ms/1400ms in
  // (a visible "screen renders, then art pops in" gap) — every duration here
  // is now <=220ms and the gaps between stages are just enough to still read
  // as a sequence, not a dead pause.
  useEffect(() => {
    Animated.sequence([
      // 1. Tagline: BEFORE THEM. then BEFORE US.
      Animated.timing(wSlogan1Op, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.timing(wSlogan2Op, { toValue: 1, duration: 160, useNativeDriver: true }),
      // 2. Logo
      Animated.delay(40),
      Animated.timing(wLogoOp, { toValue: 1, duration: 200, useNativeDriver: true }),
      // 3. Couple illustration
      Animated.delay(40),
      Animated.parallel([
        Animated.timing(wCoupleOp, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.timing(wCoupleTy, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]),
      // 4. Description
      Animated.delay(40),
      Animated.timing(wDescOp, { toValue: 1, duration: 200, useNativeDriver: true }),
      // 5. Get Started button
      Animated.parallel([
        Animated.timing(wBtnOp, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(wBtnTy, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  return (
    <View style={{ flex: 1 }}>

      {/* Slogan */}
      <View style={{ alignItems: "center", marginBottom: 16, marginTop: 8 }}>
        <Animated.View style={{ opacity: wSlogan1Op }}>
          <Text style={O.sloganLine}>BEFORE THEM.</Text>
        </Animated.View>
        <Animated.View style={{ opacity: wSlogan2Op, marginTop: 3 }}>
          <Text style={O.sloganLine}>BEFORE US.</Text>
        </Animated.View>
      </View>

      {/* Logo */}
      <Animated.Image
        source={require("../../assets/logo.png")}
        style={{ width: 72, height: 72, opacity: wLogoOp, alignSelf: "center" }}
        resizeMode="contain"
        fadeDuration={0}
      />

      {/* Hero illustration */}
      <Animated.Image
        source={coupleOutline}
        style={[O.coupleOutline, { opacity: wCoupleOp, transform: [{ translateY: wCoupleTy }] }]}
        resizeMode="contain"
        fadeDuration={0}
      />

      {/* Description */}
      <Animated.View style={{ opacity: wDescOp, paddingHorizontal: 32 }}>
        <Text style={[O.welcomeSub, { color: "#667085", textAlign: "center", maxWidth: "80%", alignSelf: "center" }]}>
          Become the person you'd want to marry — through faith, self-awareness, and the work you do before anyone else is in the picture.
        </Text>
      </Animated.View>

      {/* Get Started button */}
      <Animated.View style={{
        opacity: wBtnOp,
        transform: [{ translateY: wBtnTy }],
        paddingBottom: insets.bottom + 8,
        marginTop: "auto",
      }}>
        <Pressable style={O.primaryBtn} onPress={onNext}>
          <LinearGradient
            colors={["#FF5E7E", "#FF4FA3", "#8B5CF6"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[O.primaryBtnGrad, { paddingVertical: 18 }]}
          >
            <Text style={O.primaryBtnText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </LinearGradient>
        </Pressable>
      </Animated.View>

    </View>
  );
}

const O = StyleSheet.create({
  sloganLine:    { fontSize: 13, fontWeight: "600", letterSpacing: 5.5, textAlign: "center", color: "#1D2857", textTransform: "uppercase" },
  coupleOutline: { width: "82%" as any, height: 440, marginTop: 10, marginBottom: 14, alignSelf: "center" },
  welcomeSub:    { fontSize: 16, fontWeight: "400", lineHeight: 26 },
  primaryBtn:    { borderRadius: 14, overflow: "hidden" },
  primaryBtnGrad:{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  primaryBtnText:{ fontSize: 16, fontWeight: "700", color: "#fff" },
});

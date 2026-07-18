import React from "react";
import { Pressable, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { ONBOARDING_BRAND as colors } from "./onboardingTheme";

interface StoryCTAButtonProps {
  label: string;
  onPress: () => void;
  showArrow?: boolean;
}

// Same gradient/shape/typography as Page One's "Get Started" button so pages
// 2-8 read as one continuous, visually identical button treatment.
export function StoryCTAButton({ label, onPress, showArrow = true }: StoryCTAButtonProps) {
  return (
    <Pressable style={s.btn} onPress={onPress}>
      <LinearGradient
        colors={colors.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={s.grad}
      >
        <Text style={s.text}>{label}</Text>
        {showArrow && <Ionicons name="arrow-forward" size={16} color="#fff" />}
      </LinearGradient>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn:  { borderRadius: 14, overflow: "hidden" },
  grad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 18 },
  text: { fontSize: 16, fontWeight: "700", color: "#fff" },
});

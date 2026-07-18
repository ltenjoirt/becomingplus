import React, { useRef, useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { EdgeInsets } from "react-native-safe-area-context";
import { ONBOARDING_BRAND as colors } from "./onboardingTheme";
import { StoryCTAButton } from "./StoryCTAButton";
import { FRAME_HEIGHT, HEADER_MARGIN_TOP, HEADER_BLOCK_HEIGHT, GAP_TEXT_TO_ART, GAP_ART_TO_BUTTON } from "./storyFrame";

interface Props {
  insets: EdgeInsets;
  onNext: () => void;
}

// "Us+ makes growing together simple." — the reference art bundles all 6 icons
// into one flat image, which can't stagger. Recreated as real vector icons
// (same choices as the generated art: heart / calendar / trophy / praying
// hands / house / target) so "icons appear one by one" is a real animation,
// not just a description — matching the icon+label pattern already used for
// the pairing preview later in this same onboarding flow.
const FEATURES: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string }[] = [
  { icon: "heart",             color: colors.primary,   label: "Daily Check-ins" },
  { icon: "calendar",          color: colors.primary,   label: "Date Wheel"      },
  { icon: "trophy",            color: colors.secondary, label: "Challenges"      },
  { icon: "sparkles",          color: colors.primary,   label: "Faith"           },
  { icon: "home",              color: colors.primary,   label: "Shared Tasks"    },
  { icon: "locate",            color: colors.secondary, label: "Goals"          },
];

export function OnboardingPageSix({ insets, onNext }: Props) {
  const textOp = useRef(new Animated.Value(0)).current;
  const textTy = useRef(new Animated.Value(10)).current;
  const items = useRef(
    FEATURES.map(() => ({ op: new Animated.Value(0), ty: new Animated.Value(14), scale: new Animated.Value(0.8) }))
  ).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(textOp, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(textTy, { toValue: 0, duration: 380, useNativeDriver: true }),
    ]).start();

    // Icons start immediately alongside the text; the 90ms stagger between
    // them is the intentional "appear one by one" effect, not a startup delay.
    Animated.stagger(90, items.map(it =>
      Animated.parallel([
        Animated.timing(it.op, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(it.ty, { toValue: 0, friction: 8, tension: 130, useNativeDriver: true }),
        Animated.spring(it.scale, { toValue: 1, friction: 7, tension: 140, useNativeDriver: true }),
      ])
    )).start();
  }, []);

  return (
    <View style={{ flex: 1, paddingHorizontal: 32 }}>
      {/* Absorbs any extra vertical room on taller devices — the fixed gaps
          around the illustration below stay exactly as sized either way. */}
      <View style={{ flex: 1 }} />

      <Animated.View style={{ marginTop: HEADER_MARGIN_TOP, minHeight: HEADER_BLOCK_HEIGHT, opacity: textOp, transform: [{ translateY: textTy }] }}>
        <Text style={s.headline}>
          Us+ makes{"\n"}
          <Text style={{ color: colors.primary }}>growing together</Text>{"\n"}
          simple.
        </Text>
        <Text style={s.body}>
          Small habits.{"\n"}
          Shared moments.{"\n"}
          One stronger relationship.
        </Text>
      </Animated.View>

      {/* Shared illustration frame — same fixed height/position as every
          other story screen (see storyFrame.ts), grid centered within it. */}
      <View style={{ height: FRAME_HEIGHT, marginTop: GAP_TEXT_TO_ART, alignItems: "center", justifyContent: "center" }}>
        <View style={s.grid}>
          {FEATURES.map((f, i) => (
            <Animated.View
              key={f.label}
              style={{
                width: "33.33%", alignItems: "center", gap: 8, marginBottom: 28,
                opacity: items[i].op,
                transform: [{ translateY: items[i].ty }, { scale: items[i].scale }],
              }}
            >
              <View style={[s.iconCircle, { backgroundColor: f.color + "12" }]}>
                <Ionicons name={f.icon} size={24} color={f.color} />
              </View>
              <Text style={s.iconLabel}>{f.label}</Text>
            </Animated.View>
          ))}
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
  headline:  { fontSize: 32, fontWeight: "800", letterSpacing: -0.6, lineHeight: 38, color: colors.foreground, marginBottom: 16 },
  body:      { fontSize: 16, lineHeight: 25, color: colors.mutedForeground },
  grid:      { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  iconCircle:{ width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  iconLabel: { fontSize: 12.5, fontWeight: "600", color: colors.foreground, textAlign: "center" },
});

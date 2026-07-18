import React, { useEffect, useRef } from "react";
import {
  Modal, View, Text, Pressable, StyleSheet, Animated, Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Avatar from "./Avatar";

const { width: SW } = Dimensions.get("window");
const AVATAR_SIZE = 80;
const SLIDE_DISTANCE = SW * 0.42;

type Props = {
  visible:       boolean;
  myName:        string;
  myPhoto?:      string | null;
  partnerName:   string;
  partnerPhoto?: string | null;
  challengeName: string;
  onDismiss:     () => void;
};

export function ChallengeAcceptedAnimation({
  visible, myName, myPhoto, partnerName, partnerPhoto, challengeName, onDismiss,
}: Props) {
  const myX        = useRef(new Animated.Value(-SLIDE_DISTANCE)).current;
  const partnerX   = useRef(new Animated.Value(SLIDE_DISTANCE)).current;
  const textScale  = useRef(new Animated.Value(0.6)).current;
  const textOp     = useRef(new Animated.Value(0)).current;
  const subOp      = useRef(new Animated.Value(0)).current;
  const bgOp       = useRef(new Animated.Value(0)).current;
  const vsScale    = useRef(new Animated.Value(0)).current;
  const vsOp       = useRef(new Animated.Value(0)).current;
  const timerRef   = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;

    // Reset all values
    myX.setValue(-SLIDE_DISTANCE);
    partnerX.setValue(SLIDE_DISTANCE);
    textScale.setValue(0.6);
    textOp.setValue(0);
    subOp.setValue(0);
    bgOp.setValue(0);
    vsScale.setValue(0);
    vsOp.setValue(0);

    Animated.sequence([
      // Fade background in
      Animated.timing(bgOp, { toValue: 1, duration: 220, useNativeDriver: true }),

      // Avatars slide in from opposite sides
      Animated.parallel([
        Animated.spring(myX,      { toValue: 0, speed: 18, bounciness: 6, useNativeDriver: true }),
        Animated.spring(partnerX, { toValue: 0, speed: 18, bounciness: 6, useNativeDriver: true }),
      ]),

      // VS badge pops in at collision point
      Animated.parallel([
        Animated.spring(vsScale, { toValue: 1, speed: 22, bounciness: 14, useNativeDriver: true }),
        Animated.timing(vsOp,    { toValue: 1, duration: 180, useNativeDriver: true }),
      ]),

      // "Challenge Accepted!" text springs up
      Animated.parallel([
        Animated.spring(textScale, { toValue: 1, speed: 14, bounciness: 10, useNativeDriver: true }),
        Animated.timing(textOp,    { toValue: 1, duration: 260, useNativeDriver: true }),
      ]),

      // Sub-line fades in
      Animated.timing(subOp, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();

    timerRef.current = setTimeout(onDismiss, 3200);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss} statusBarTranslucent>
      <Pressable style={{ flex: 1 }} onPress={onDismiss}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: bgOp }]}>
          {/* Dark overlay */}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,4,14,0.92)" }]} />

          {/* Radial gradient burst */}
          <LinearGradient
            colors={["#F0427A22", "#8B5CF618", "transparent"]}
            style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}
            start={{ x: 0.5, y: 0.5 }} end={{ x: 0, y: 0 }}
          />

          {/* Content */}
          <View style={S.content}>
            {/* ── Avatars & VS ─────────────────────────────────────────────── */}
            <View style={S.arenaRow}>
              <Animated.View style={[S.playerSlot, { transform: [{ translateX: myX }] }]}>
                <View style={[S.avatarRing, { borderColor: colors.GRADIENT_END, backgroundColor: "#F0427A18" }]}>
                  <Avatar uri={myPhoto} name={myName} textSize={30} textColor="#fff" />
                </View>
                <Text style={S.playerName}>{myName}</Text>
              </Animated.View>

              <Animated.View style={[S.vsWrap, { transform: [{ scale: vsScale }], opacity: vsOp }]}>
                <LinearGradient colors={["#F0427A", "#8B5CF6"]} style={S.vsCircle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <Text style={S.vsText}>⚔️</Text>
                </LinearGradient>
              </Animated.View>

              <Animated.View style={[S.playerSlot, { transform: [{ translateX: partnerX }] }]}>
                <View style={[S.avatarRing, { borderColor: "#8B5CF6", backgroundColor: "#8B5CF618" }]}>
                  <Avatar uri={partnerPhoto} name={partnerName} textSize={30} textColor="#fff" />
                </View>
                <Text style={S.playerName}>{partnerName}</Text>
              </Animated.View>
            </View>

            {/* ── Text ─────────────────────────────────────────────────────── */}
            <Animated.View style={[S.textBlock, { transform: [{ scale: textScale }], opacity: textOp }]}>
              <Text style={S.acceptedText}>Challenge Accepted!</Text>
            </Animated.View>

            <Animated.View style={{ opacity: subOp, alignItems: "center", gap: 6 }}>
              <Text style={S.challengeName} numberOfLines={2}>{challengeName}</Text>
              <Text style={S.tagline}>Let the games begin 🔥</Text>
            </Animated.View>

            <Animated.View style={{ opacity: subOp, marginTop: 32 }}>
              <Text style={S.tapToDismiss}>Tap anywhere to continue</Text>
            </Animated.View>
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

// Colour constants used inside the component (not from theme — this is always dark)
const colors = {
  GRADIENT_END: "#F0427A",
};

const S = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 28,
  },

  arenaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 0,
    width: "100%",
  },

  playerSlot: {
    alignItems: "center",
    gap: 10,
    flex: 1,
  },

  avatarRing: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  playerName: {
    fontSize: 14,
    fontWeight: "800",
    color: "rgba(255,255,255,0.9)",
    textAlign: "center",
  },

  vsWrap:   { alignItems: "center", justifyContent: "center", zIndex: 10 },
  vsCircle: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#F0427A", shadowOpacity: 0.6, shadowRadius: 16 },
  vsText:   { fontSize: 28 },

  textBlock: { alignItems: "center" },
  acceptedText: {
    fontSize: 32,
    fontWeight: "900",
    color: "#fff",
    textAlign: "center",
    letterSpacing: -0.5,
  },

  challengeName: {
    fontSize: 16,
    fontWeight: "700",
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
    letterSpacing: -0.2,
  },

  tagline: {
    fontSize: 14,
    color: "rgba(255,255,255,0.45)",
    textAlign: "center",
  },

  tapToDismiss: {
    fontSize: 12,
    color: "rgba(255,255,255,0.3)",
  },
});

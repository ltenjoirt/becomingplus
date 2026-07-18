import React, { useEffect, useRef } from "react";
import {
  Modal, View, Text, Pressable, StyleSheet, Animated, Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Avatar from "./Avatar";
import type { Challenge } from "../context/ChallengesContext";
import { useTheme } from "../context/ThemeContext";

const { width: SW } = Dimensions.get("window");
const AVATAR_SIZE = 80;
const SLIDE_DISTANCE = SW * 0.38;

type Props = {
  visible:        boolean;
  challenge:      Challenge | null;
  myName:         string;
  myPhoto?:       string | null;
  partnerName:    string;
  partnerPhoto?:  string | null;
  onDismiss:      () => void;
};

export function GrowTogetherCelebration({
  visible, challenge,
  myName, myPhoto,
  partnerName, partnerPhoto,
  onDismiss,
}: Props) {
  const { colors } = useTheme();
  const myX        = useRef(new Animated.Value(-SLIDE_DISTANCE)).current;
  const partnerX   = useRef(new Animated.Value(SLIDE_DISTANCE)).current;
  const heartScale = useRef(new Animated.Value(0)).current;
  const heartOp    = useRef(new Animated.Value(0)).current;
  const titleScale = useRef(new Animated.Value(0.5)).current;
  const titleOp    = useRef(new Animated.Value(0)).current;
  const bgOp       = useRef(new Animated.Value(0)).current;
  const detailsOp  = useRef(new Animated.Value(0)).current;
  const closingRef = useRef(false);

  // Fade out the overlay first, then call onDismiss so the parent can
  // immediately unmount. This prevents a residual opaque Animated.View
  // from blocking touches during the 600ms cleanup delay.
  const handleClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.timing(bgOp, { toValue: 0, duration: 260, useNativeDriver: true }).start(() => {
      closingRef.current = false;
      onDismiss();
    });
  };

  useEffect(() => {
    if (!visible) {
      // Reset closing guard when modal re-opens
      closingRef.current = false;
      return;
    }

    myX.setValue(-SLIDE_DISTANCE);
    partnerX.setValue(SLIDE_DISTANCE);
    heartScale.setValue(0); heartOp.setValue(0);
    titleScale.setValue(0.5); titleOp.setValue(0);
    bgOp.setValue(0); detailsOp.setValue(0);

    Animated.sequence([
      Animated.timing(bgOp, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(myX,      { toValue: 0, speed: 16, bounciness: 6, useNativeDriver: true }),
        Animated.spring(partnerX, { toValue: 0, speed: 16, bounciness: 6, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(heartScale, { toValue: 1, speed: 14, bounciness: 18, useNativeDriver: true }),
        Animated.timing(heartOp,    { toValue: 1, duration: 200, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(titleScale, { toValue: 1, speed: 12, bounciness: 12, useNativeDriver: true }),
        Animated.timing(titleOp,    { toValue: 1, duration: 280, useNativeDriver: true }),
      ]),
      Animated.timing(detailsOp, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [visible]);

  if (!challenge) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={handleClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: bgOp }]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,4,14,0.92)" }]} />
        <LinearGradient
          colors={[colors.purple + "22", colors.primary + "16", "transparent"]}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        />

        <View style={S.root}>
          {/* ── Avatar row ──────────────────────────────────────────────────── */}
          <View style={S.arenaRow}>
            <Animated.View style={[S.playerSlot, { transform: [{ translateX: myX }] }]}>
              <View style={[S.avatarRing, { borderColor: colors.primary, backgroundColor: colors.primary + "18" }]}>
                <Avatar uri={myPhoto} name={myName} textSize={30} textColor="#fff" />
              </View>
              <Text style={S.playerName}>{myName}</Text>
            </Animated.View>

            <Animated.View style={[S.heartWrap, { transform: [{ scale: heartScale }], opacity: heartOp }]}>
              <LinearGradient colors={[colors.primary, colors.purple]} style={[S.heartCircle, { shadowColor: colors.primary }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Text style={{ fontSize: 26 }}>❤️</Text>
              </LinearGradient>
            </Animated.View>

            <Animated.View style={[S.playerSlot, { transform: [{ translateX: partnerX }] }]}>
              <View style={[S.avatarRing, { borderColor: colors.purple, backgroundColor: colors.purple + "18" }]}>
                <Avatar uri={partnerPhoto} name={partnerName} textSize={30} textColor="#fff" />
              </View>
              <Text style={S.playerName}>{partnerName}</Text>
            </Animated.View>
          </View>

          {/* ── Title ───────────────────────────────────────────────────────── */}
          <Animated.View style={[S.titleWrap, { transform: [{ scale: titleScale }], opacity: titleOp }]}>
            <Text style={S.title}>You Did It Together!</Text>
          </Animated.View>

          {/* ── Details ─────────────────────────────────────────────────────── */}
          <Animated.View style={[S.detailsWrap, { opacity: detailsOp }]}>
            <View style={S.challengeCard}>
              <Text style={S.challengeTitle} numberOfLines={2}>{challenge.title}</Text>
              <Text style={S.challengeSub}>
                {challenge.total} — complete ✅
              </Text>
            </View>

            <View style={S.xpCard}>
              <Text style={{ fontSize: 22 }}>🌟</Text>
              <View style={{ flex: 1 }}>
                <Text style={S.xpTitle}>Relationship XP Earned</Text>
                <Text style={S.xpSub}>You both leveled up together</Text>
              </View>
            </View>

            <Pressable style={S.closeBtn} onPress={handleClose}>
              <LinearGradient
                colors={[colors.primary, colors.purple]}
                style={S.closeBtnGrad}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              >
                <Text style={S.closeBtnText}>Amazing! 🎉</Text>
              </LinearGradient>
            </Pressable>

            <Text style={S.tagline}>Not me. Not you. Us.</Text>
          </Animated.View>
        </View>
      </Animated.View>
    </Modal>
  );
}

const S = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 24,
  },

  arenaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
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

  heartWrap:   { alignItems: "center", justifyContent: "center", zIndex: 10 },
  heartCircle: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowOpacity: 0.6, shadowRadius: 16 },

  titleWrap: { alignItems: "center" },
  title:     { fontSize: 30, fontWeight: "900", color: "#fff", textAlign: "center", letterSpacing: -0.5 },

  detailsWrap: { width: "100%", gap: 14, alignItems: "center" },

  challengeCard: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    padding: 18,
    gap: 6,
  },
  challengeTitle: { fontSize: 20, fontWeight: "800", color: "#fff", letterSpacing: -0.5 },
  challengeSub:   { fontSize: 13, color: "rgba(255,255,255,0.55)" },

  xpCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(139,92,246,0.12)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(139,92,246,0.25)",
    padding: 14,
  },
  xpTitle: { fontSize: 14, fontWeight: "700", color: "#fff" },
  xpSub:   { fontSize: 12, color: "rgba(255,255,255,0.55)" },

  closeBtn:     { width: "100%", borderRadius: 18, overflow: "hidden" },
  closeBtnGrad: { paddingVertical: 18, alignItems: "center" },
  closeBtnText: { fontSize: 18, fontWeight: "800", color: "#fff" },

  tagline: { fontSize: 13, color: "rgba(255,255,255,0.35)", fontStyle: "italic" },
});

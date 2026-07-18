import React, { useEffect, useRef } from "react";
import {
  Modal, View, Text, Pressable, StyleSheet, Animated, Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Avatar from "./Avatar";
import type { Challenge } from "../context/ChallengesContext";
import type { FullThemeColors } from "../context/ThemeContext";

const { width: SW } = Dimensions.get("window");
const AVATAR_SIZE = 88;

type Props = {
  visible:         boolean;
  challenge:       Challenge | null;
  myName:          string;
  myPhoto?:        string | null;
  challengerName:  string;
  challengerPhoto?: string | null;
  colors:          FullThemeColors;
  onAccept:        () => void;
  onDecline:       () => void;
  onClose:         () => void;
};

export function ChallengeInvitationModal({
  visible, challenge,
  myName, myPhoto,
  challengerName, challengerPhoto,
  colors,
  onAccept, onDecline, onClose,
}: Props) {
  const insets = useSafeAreaInsets();

  const vsPulse   = useRef(new Animated.Value(1)).current;
  const vsOpacity = useRef(new Animated.Value(0.6)).current;
  const slideY    = useRef(new Animated.Value(40)).current;
  const fadeIn    = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    slideY.setValue(40);
    fadeIn.setValue(0);

    Animated.parallel([
      Animated.timing(fadeIn,  { toValue: 1, duration: 280, useNativeDriver: true }),
      Animated.spring(slideY,  { toValue: 0, speed: 14, bounciness: 6, useNativeDriver: true }),
    ]).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(vsPulse,   { toValue: 1.18, duration: 700, useNativeDriver: true }),
          Animated.timing(vsOpacity, { toValue: 1,    duration: 700, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(vsPulse,   { toValue: 1,    duration: 700, useNativeDriver: true }),
          Animated.timing(vsOpacity, { toValue: 0.55, duration: 700, useNativeDriver: true }),
        ]),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible]);

  if (!challenge) return null;

  const isMystery = challenge.revealMode === "mystery" || !challenge.revealMode;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[S.root, { backgroundColor: colors.background }]}>
        {/* ── Header ─────────────────────────────────────────────────────────── */}
        <View style={[S.header, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={onClose} hitSlop={14} style={S.closeBtn}>
            <Ionicons name="close" size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <Animated.View style={{ flex: 1, opacity: fadeIn, transform: [{ translateY: slideY }] }}>
          {/* ── Badge ───────────────────────────────────────────────────────── */}
          <View style={S.badgeWrap}>
            <View style={[S.badge, { backgroundColor: colors.brandTint, borderColor: colors.brandBorder }]}>
              <Text style={[S.badgeText, { color: colors.primary }]}>⚔️ Challenge Incoming!</Text>
            </View>
          </View>

          {/* ── VS Arena ────────────────────────────────────────────────────── */}
          <View style={[S.arena, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            {/* Subtle gradient wash */}
            <LinearGradient
              colors={[colors.primary + "08", colors.purple + "08", colors.primary + "04"]}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            />

            <View style={S.arenaInner}>
              {/* Left: challenger */}
              <View style={S.playerCol}>
                <View style={[S.avatarRing, { borderColor: colors.primary + "50", backgroundColor: colors.brandTint }]}>
                  <Avatar uri={challengerPhoto} name={challengerName} textSize={32} textColor="#fff" />
                </View>
                <Text style={[S.playerName, { color: colors.foreground }]} numberOfLines={1}>
                  {challengerName}
                </Text>
                <View style={[S.roleBadge, { backgroundColor: colors.brandTint }]}>
                  <Text style={[S.roleText, { color: colors.primary }]}>challenger</Text>
                </View>
              </View>

              {/* VS */}
              <Animated.View style={[S.vsWrap, { transform: [{ scale: vsPulse }], opacity: vsOpacity }]}>
                <LinearGradient colors={[colors.primary, colors.purple]} style={S.vsCircle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <Text style={S.vsText}>VS</Text>
                </LinearGradient>
              </Animated.View>

              {/* Right: me */}
              <View style={S.playerCol}>
                <View style={[S.avatarRing, { borderColor: colors.primary + "50", backgroundColor: colors.primary + "12" }]}>
                  <Avatar uri={myPhoto} name={myName} textSize={32} textColor="#fff" />
                </View>
                <Text style={[S.playerName, { color: colors.foreground }]} numberOfLines={1}>
                  {myName}
                </Text>
                <View style={[S.roleBadge, { backgroundColor: colors.primary + "15" }]}>
                  <Text style={[S.roleText, { color: colors.primary }]}>you</Text>
                </View>
              </View>
            </View>
          </View>

          {/* ── Challenge Details ────────────────────────────────────────────── */}
          <View style={[S.detailsCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={[S.challengeTitle, { color: colors.foreground }]} numberOfLines={2}>
              {challenge.title}
            </Text>
            <Text style={[S.challengeSub, { color: colors.mutedForeground }]}>
              First to reach <Text style={{ fontWeight: "800", color: colors.foreground }}>{challenge.total}</Text> wins
            </Text>

            {isMystery && (
              <View style={[S.mysteryNote, { backgroundColor: colors.purpleTint, borderColor: colors.purpleBorder }]}>
                <Ionicons name="lock-closed" size={13} color={colors.purple} />
                <Text style={[S.mysteryNoteText, { color: colors.purple }]}>
                  Stakes are hidden until the challenge ends.
                </Text>
              </View>
            )}
          </View>

          {/* ── Actions ──────────────────────────────────────────────────────── */}
          <View style={[S.actions, { paddingBottom: insets.bottom + 24 }]}>
            <Pressable style={S.acceptBtn} onPress={onAccept}>
              <LinearGradient
                colors={[colors.primary, colors.purple]}
                style={S.acceptBtnGrad}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              >
                <Text style={S.acceptBtnText}>⚔️  Accept Challenge</Text>
              </LinearGradient>
            </Pressable>
            <Pressable style={S.declineBtn} onPress={onDecline}>
              <Text style={[S.declineBtnText, { color: colors.mutedForeground }]}>Decline</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const S = StyleSheet.create({
  root:       { flex: 1 },
  header:     { paddingHorizontal: 20, paddingBottom: 8, alignItems: "flex-end" },
  closeBtn:   { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },

  badgeWrap:  { alignItems: "center", marginBottom: 20 },
  badge:      { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  badgeText:  { fontSize: 15, fontWeight: "800" },

  arena:       { marginHorizontal: 16, borderRadius: 24, borderWidth: 1, padding: 24, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 4 },
  arenaInner:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },

  playerCol:   { alignItems: "center", gap: 8, flex: 1 },
  avatarRing:  { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2, borderWidth: 3, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  playerName:  { fontSize: 15, fontWeight: "800", textAlign: "center", maxWidth: AVATAR_SIZE + 20 },
  roleBadge:   { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  roleText:    { fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },

  vsWrap:      { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  vsCircle:    { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  vsText:      { fontSize: 16, fontWeight: "900", color: "#fff", letterSpacing: 1 },

  detailsCard:  { marginHorizontal: 16, marginTop: 16, borderRadius: 20, borderWidth: 1, padding: 20, gap: 10 },
  challengeTitle: { fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  challengeSub:   { fontSize: 14 },

  mysteryNote:     { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, borderWidth: 1, padding: 10 },
  mysteryNoteText: { fontSize: 12, fontWeight: "600", flex: 1 },

  actions:     { paddingHorizontal: 16, paddingTop: 20, gap: 12 },
  acceptBtn:   { borderRadius: 18, overflow: "hidden" },
  acceptBtnGrad: { paddingVertical: 18, alignItems: "center" },
  acceptBtnText: { fontSize: 18, fontWeight: "800", color: "#fff" },
  declineBtn:  { alignItems: "center", paddingVertical: 14 },
  declineBtnText: { fontSize: 16, fontWeight: "600" },
});

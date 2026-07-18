import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Challenge, useChallenges } from "../context/ChallengesContext";
import {
  DuelVerse, VerseTheme, getVerseById, pickRandomVerse, estimateMemorizeMinutes,
} from "../constants/verseDuelVerses";
import { useTheme, FullThemeColors } from "../context/ThemeContext";

const THEME_META: Record<VerseTheme, { icon: React.ComponentProps<typeof Ionicons>["name"]; color: string }> = {
  Faith:       { icon: "flame-outline",      color: "#8B5CF6" },
  Trust:       { icon: "shield-checkmark-outline", color: "#06B6D4" },
  Love:        { icon: "heart-outline",      color: "#F0427A" },
  Forgiveness: { icon: "leaf-outline",       color: "#22C55E" },
  Marriage:    { icon: "infinite-outline",   color: "#F59E0B" },
  Wisdom:      { icon: "bulb-outline",       color: "#EAB308" },
};

// ── Public modal wrapper ──────────────────────────────────────────────────────

interface Props {
  visible:     boolean;
  challenge:   Challenge | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  onClose:     () => void;
  onSessionSubmitted?: () => void;
  autoStart?: boolean;
}

export function VerseDuelGameScreen({ visible, challenge, myCode, myName, partnerName, onClose, onSessionSubmitted, autoStart }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      {challenge && (
        <VerseDuelContent
          challenge={challenge}
          myCode={myCode}
          myName={myName}
          partnerName={partnerName}
          onClose={onClose}
          onSessionSubmitted={onSessionSubmitted}
          autoStart={autoStart}
        />
      )}
    </Modal>
  );
}

// ── Inner content ──────────────────────────────────────────────────────────────

interface ContentProps {
  challenge:   Challenge;
  myCode:      string;
  myName:      string;
  partnerName: string;
  onClose:     () => void;
  onSessionSubmitted?: () => void;
  autoStart?: boolean;
}

function VerseDuelContent({
  challenge, myCode, myName, partnerName, onClose, onSessionSubmitted, autoStart,
}: ContentProps) {
  const { colors } = useTheme();
  const insets     = useSafeAreaInsets();
  const { submitVerseSession } = useChallenges();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const difficulty = challenge.verseDifficulty ?? "easy";

  // Fixed verse chosen at send time; fall back to a fresh pick if the
  // challenge predates that field so the screen still works standalone.
  const verse = useMemo<DuelVerse>(() => {
    return (challenge.verseId && getVerseById(challenge.verseId)) || pickRandomVerse(difficulty);
  }, [challenge.id]);

  const themeMeta  = THEME_META[verse.theme];
  const estMinutes = useMemo(() => estimateMemorizeMinutes(verse.text), [verse.text]);

  const existingSession = challenge.verseSessions?.[myCode] ?? null;
  const [mySession, setMySession] = useState(existingSession);
  const [submitting, setSubmitting] = useState(false);

  // Entrance: launched straight off "Begin Challenge" — smooth card-in + haptic
  // instead of a static screen swap.
  const entranceAnim = useRef(new Animated.Value(autoStart ? 0 : 1)).current;
  useEffect(() => {
    if (!autoStart) return;
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
    Animated.spring(entranceAnim, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markComplete = async () => {
    if (mySession || submitting) return;
    setSubmitting(true);
    const session = { completedAt: new Date().toISOString() };
    await submitVerseSession(challenge.id, myCode, session).catch(() => {});
    setMySession(session);
    setSubmitting(false);
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    onSessionSubmitted?.();
  };

  // ── Partner comparison ────────────────────────────────────────────────────────
  const partnerCode    = Object.keys(challenge.verseSessions ?? {}).find(code => code !== myCode);
  const partnerSession = partnerCode ? challenge.verseSessions?.[partnerCode] : undefined;
  const bothDone = !!mySession && !!partnerSession;

  let resultBanner: { text: string; color: string } | null = null;
  if (bothDone && mySession) {
    if (mySession.completedAt === partnerSession!.completedAt) {
      resultBanner = { text: "⚔️  It's a tie!", color: colors.mutedForeground };
    } else if (mySession.completedAt < partnerSession!.completedAt) {
      resultBanner = { text: "🏆  You won — first to memorize it!", color: "#22C55E" };
    } else {
      resultBanner = { text: `😅  ${partnerName} got there first`, color: "#EF4444" };
    }
  }

  const prompt = useMemo(() => verse.prompts[Math.floor(Math.random() * verse.prompts.length)], [verse.id]);

  return (
    <Animated.View style={[S.root, {
      backgroundColor: colors.background,
      opacity: entranceAnim,
      transform: [{ scale: entranceAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
    }]}>

      {/* ── Nav ── */}
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>
          {challenge.title || "Verse Duel"}
        </Text>
        <View style={[S.themeBadge, { backgroundColor: themeMeta.color + "18", borderColor: themeMeta.color + "35" }]}>
          <Ionicons name={themeMeta.icon} size={12} color={themeMeta.color} />
          <Text style={[S.themeBadgeTxt, { color: themeMeta.color }]}>{verse.theme}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={S.scroll}>
        <Text style={[S.eyebrow, { color: colors.mutedForeground }]}>
          {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)} · Who can memorize it first?
        </Text>

        <View style={[S.verseCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <Text style={[S.verseReference, { color: themeMeta.color }]}>{verse.reference}</Text>
          <Text style={[S.verseText, { color: colors.foreground }]}>{verse.text}</Text>
        </View>

        <View style={[S.metaChip, { backgroundColor: colors.card, borderColor: colors.border + "40", alignSelf: "center" }]}>
          <Ionicons name="time-outline" size={14} color={colors.mutedForeground} />
          <Text style={[S.metaChipTxt, { color: colors.mutedForeground }]}>~{estMinutes} min to memorize</Text>
        </View>

        {/* ── Progress tracker ── */}
        <View style={[S.trackerCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <Text style={[S.trackerLabel, { color: colors.mutedForeground }]}>PROGRESS</Text>
          <View style={S.trackerRow}>
            <View style={S.trackerPlayer}>
              <Ionicons name={mySession ? "checkmark-circle" : "ellipse-outline"} size={22} color={mySession ? "#22C55E" : colors.mutedForeground} />
              <Text style={[S.trackerName, { color: colors.foreground }]}>{myName}</Text>
              <Text style={[S.trackerStatus, { color: mySession ? "#22C55E" : colors.mutedForeground }]}>
                {mySession ? "Memorized" : "In progress"}
              </Text>
            </View>
            <View style={S.trackerPlayer}>
              <Ionicons name={partnerSession ? "checkmark-circle" : "ellipse-outline"} size={22} color={partnerSession ? "#22C55E" : colors.mutedForeground} />
              <Text style={[S.trackerName, { color: colors.foreground }]}>{partnerName}</Text>
              <Text style={[S.trackerStatus, { color: partnerSession ? "#22C55E" : colors.mutedForeground }]}>
                {partnerSession ? "Memorized" : "In progress"}
              </Text>
            </View>
          </View>
        </View>

        {bothDone && resultBanner && (
          <View style={[S.resultBanner, { backgroundColor: resultBanner.color + "14", borderColor: resultBanner.color + "35" }]}>
            <Text style={[S.resultBannerTxt, { color: resultBanner.color }]}>{resultBanner.text}</Text>
          </View>
        )}

        {bothDone && (
          <View style={[S.devotionalCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
              <Ionicons name="heart" size={14} color={colors.primary} />
              <Text style={[S.promptLabel, { color: colors.primary }]}>Talk About It</Text>
            </View>
            <Text style={[S.promptText, { color: colors.foreground }]}>{prompt}</Text>
          </View>
        )}

        {!mySession ? (
          <Pressable style={S.primaryBtnWrap} onPress={markComplete} disabled={submitting}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Ionicons name="checkmark-circle-outline" size={19} color="#fff" />
              <Text style={S.primaryBtnTxt}>I've Memorized It</Text>
            </LinearGradient>
          </Pressable>
        ) : !bothDone ? (
          <View style={[S.waitingBadge, { backgroundColor: "#F59E0B14", borderColor: "#F59E0B35" }]}>
            <Ionicons name="hourglass-outline" size={15} color="#F59E0B" />
            <Text style={[S.waitingTxt, { color: "#F59E0B" }]}>Waiting for {partnerName} to finish</Text>
          </View>
        ) : (
          <Pressable style={S.primaryBtnWrap} onPress={onClose}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>Done</Text>
            </LinearGradient>
          </Pressable>
        )}
      </ScrollView>
    </Animated.View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },

  nav: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 20, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: c.border + "30",
  },
  navBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center", paddingHorizontal: 4 },
  themeBadge:    { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  themeBadgeTxt: { fontSize: 11, fontWeight: "800", letterSpacing: 0.3 },

  scroll: { padding: 24, paddingBottom: 48, gap: 16, alignItems: "center" },
  eyebrow: { fontSize: 12, fontWeight: "700", textAlign: "center" },

  verseCard: {
    width: "100%", borderRadius: 20, borderWidth: 1, padding: 22, gap: 10,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3,
  },
  verseReference: { fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
  verseText: { fontSize: 19, fontWeight: "700", lineHeight: 27 },

  metaChip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  metaChipTxt: { fontSize: 12, fontWeight: "700" },

  trackerCard: { width: "100%", borderRadius: 18, borderWidth: 1, padding: 18, gap: 12 },
  trackerLabel: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8 },
  trackerRow: { flexDirection: "row", justifyContent: "space-around" },
  trackerPlayer: { alignItems: "center", gap: 4 },
  trackerName: { fontSize: 14, fontWeight: "700" },
  trackerStatus: { fontSize: 11, fontWeight: "700" },

  resultBanner: { width: "100%", borderRadius: 12, borderWidth: 1, paddingVertical: 12, alignItems: "center" },
  resultBannerTxt: { fontSize: 14, fontWeight: "800" },

  devotionalCard: { width: "100%", borderRadius: 16, borderWidth: 1, padding: 18 },
  promptLabel: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6 },
  promptText: { fontSize: 15, fontWeight: "700", lineHeight: 21 },

  primaryBtnWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 4 },
  primaryBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  primaryBtnTxt:  { fontSize: 16, fontWeight: "800", color: "#fff" },

  waitingBadge: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10,
  },
  waitingTxt: { fontSize: 13, fontWeight: "700" },
});

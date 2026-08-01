import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View,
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
  onCancel?:   () => void;
  autoStart?: boolean;
}

export function VerseDuelGameScreen({ visible, challenge, myCode, myName, partnerName, onClose, onSessionSubmitted, onCancel, autoStart }: Props) {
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
          onCancel={onCancel}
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
  onCancel?:   () => void;
  autoStart?: boolean;
}

// Re-renders on an interval so the countdown ticks and the verse reveals the
// instant the shared challengeStartsAt is reached, without any user action.
// Stops itself once `until` passes, so the memorize screen isn't re-rendered
// forever after the reveal.
function useNow(active: boolean, until?: number | null, intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active || (until != null && Date.now() >= until)) { setNow(Date.now()); return; }
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (until != null && t >= until) clearInterval(id);
    }, intervalMs);
    return () => clearInterval(id);
  }, [active, until, intervalMs]);
  return now;
}

function VerseDuelContent({
  challenge, myCode, myName, partnerName, onClose, onSessionSubmitted, onCancel, autoStart,
}: ContentProps) {
  const { colors } = useTheme();
  const insets     = useSafeAreaInsets();
  const { submitVerseSession } = useChallenges();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const difficulty = challenge.verseDifficulty ?? "easy";

  // ── Lifecycle phase, derived purely from the shared challenge doc ───────────
  // Both partners compute the same phase from the same Firestore state, so the
  // waiting → countdown → active flow stays in lockstep and survives any
  // close/reopen (the correct phase is always re-derived on mount).
  const status    = challenge.status;
  const startsAt  = challenge.challengeStartsAt ?? null;
  const isCreator = challenge.createdBy === myCode;
  const isDeclined = status === "declined";
  const isWaiting  = status === "pending" || status === "accepted_confirmation";
  // Tick only during the pre-reveal countdown; auto-stops the moment it reveals.
  const now        = useNow(status === "active" && startsAt != null, startsAt);
  const isCountingDown = status === "active" && startsAt != null && now < startsAt;
  // The verse is revealed (and the memorize race is live) only once the shared
  // start instant has passed — or for an already-finished challenge.
  const isRevealed = (status === "active" && (startsAt == null || now >= startsAt))
    || status === "completed" || status === "expired";

  // 3-2-1 digit for the synchronized pre-reveal countdown, with a small pop.
  const countInt = isCountingDown && startsAt != null
    ? Math.min(3, Math.max(1, Math.ceil((startsAt - now) / 1000)))
    : 0;
  const countScale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!isCountingDown) return;
    countScale.setValue(1.35);
    Animated.spring(countScale, { toValue: 1, speed: 20, bounciness: 10, useNativeDriver: true }).start();
  }, [countInt, isCountingDown]);

  // Gentle haptic the instant the verse reveals — fires in sync on both phones.
  const revealedRef = useRef(isRevealed);
  useEffect(() => {
    if (isRevealed && !revealedRef.current) {
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    }
    revealedRef.current = isRevealed;
  }, [isRevealed]);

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
    // Button protection: never claim completion unless the challenge is active,
    // both accepted, and the shared start time has actually been reached. This
    // guards the UI path; submitVerseSession re-checks the same rules.
    if (!isRevealed || status !== "active") return;
    if (startsAt != null && Date.now() < startsAt) return;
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
        {/* Theme badge hints at the verse — kept hidden until it's revealed. */}
        {isRevealed ? (
          <View style={[S.themeBadge, { backgroundColor: themeMeta.color + "18", borderColor: themeMeta.color + "35" }]}>
            <Ionicons name={themeMeta.icon} size={12} color={themeMeta.color} />
            <Text style={[S.themeBadgeTxt, { color: themeMeta.color }]}>{verse.theme}</Text>
          </View>
        ) : (
          <View style={S.navBtn} />
        )}
      </View>

      {isDeclined ? (
        /* ── Declined ── */
        <View style={S.centerPane}>
          <View style={[S.phaseIconWrap, { backgroundColor: colors.mutedForeground + "14" }]}>
            <Ionicons name="close-circle-outline" size={40} color={colors.mutedForeground} />
          </View>
          <Text style={[S.phaseTitle, { color: colors.foreground }]}>Challenge Declined</Text>
          <Text style={[S.phaseSub, { color: colors.mutedForeground }]}>{partnerName} declined the Verse Duel.</Text>
          <Pressable style={S.primaryBtnWrap} onPress={onClose}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>Close</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : isWaiting ? (
        /* ── Waiting for partner to accept (verse stays hidden) ── */
        <View style={S.centerPane}>
          <View style={[S.phaseIconWrap, { backgroundColor: colors.primary + "14" }]}>
            <Ionicons name={isCreator ? "paper-plane-outline" : "hourglass-outline"} size={38} color={colors.primary} />
          </View>
          <Text style={[S.phaseTitle, { color: colors.foreground }]}>{isCreator ? "Challenge Sent" : "Verse Duel"}</Text>
          <Text style={[S.phaseSub, { color: colors.mutedForeground }]}>
            {isCreator
              ? `Waiting for ${partnerName} to accept the Verse Duel.`
              : "Get ready — the Verse Duel is about to begin."}
          </Text>
          <View style={[S.statusPill, { backgroundColor: "#F59E0B14", borderColor: "#F59E0B35" }]}>
            <ActivityIndicator size="small" color="#F59E0B" />
            <Text style={[S.statusPillTxt, { color: "#F59E0B" }]}>Waiting for partner…</Text>
          </View>
          {isCreator && !!onCancel && (
            <Pressable style={[S.cancelBtn, { borderColor: colors.border }]} onPress={onCancel}>
              <Ionicons name="close-circle-outline" size={18} color={colors.mutedForeground} />
              <Text style={[S.cancelBtnTxt, { color: colors.foreground }]}>Cancel Challenge</Text>
            </Pressable>
          )}
          <Pressable style={S.textBtn} onPress={onClose} hitSlop={10}>
            <Text style={[S.textBtnTxt, { color: colors.mutedForeground }]}>Back</Text>
          </Pressable>
        </View>
      ) : isCountingDown ? (
        /* ── Synchronized countdown (verse still hidden, button unavailable) ── */
        <View style={S.centerPane}>
          <Text style={[S.countLabel, { color: colors.mutedForeground }]}>Memorize together in…</Text>
          <Animated.Text style={[S.countNum, { color: colors.primary, transform: [{ scale: countScale }] }]}>
            {countInt}
          </Animated.Text>
          <Text style={[S.phaseSub, { color: colors.mutedForeground }]}>
            The verse reveals for both of you at the same moment.
          </Text>
        </View>
      ) : (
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
      )}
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

  // ── Waiting / countdown / declined phases ──
  centerPane:    { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 16 },
  phaseIconWrap: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  phaseTitle:    { fontSize: 26, fontWeight: "900", textAlign: "center", letterSpacing: -0.4 },
  phaseSub:      { fontSize: 15, fontWeight: "600", textAlign: "center", lineHeight: 22 },
  statusPill:    { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10, marginTop: 4 },
  statusPillTxt: { fontSize: 13, fontWeight: "800" },
  cancelBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, borderWidth: 1.5, paddingVertical: 15, paddingHorizontal: 24, marginTop: 12, width: "100%" },
  cancelBtnTxt:  { fontSize: 15, fontWeight: "800" },
  textBtn:       { paddingVertical: 10, paddingHorizontal: 16 },
  textBtnTxt:    { fontSize: 14, fontWeight: "700" },
  countLabel:    { fontSize: 15, fontWeight: "700", textAlign: "center" },
  countNum:      { fontSize: 96, fontWeight: "900", lineHeight: 104, textAlign: "center" },
});

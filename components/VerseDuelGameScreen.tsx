import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View,
  TextInput, KeyboardAvoidingView, Platform, Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Challenge, useChallenges, VerseAttemptInput } from "../context/ChallengesContext";
import {
  DuelVerse, VerseTheme, getVerseById, pickRandomVerse, estimateMemorizeMinutes,
} from "../constants/verseDuelVerses";
import { compareVerse, normalizeVerse } from "../lib/verseCompare";
import { useTheme, FullThemeColors } from "../context/ThemeContext";

// Shared 3-2-1-Go countdown length. Both phones compute the reveal instant from
// the same Firestore serverTimestamp (countdownStartedAt) + this, so a device
// that receives the update late still lands at the correct point.
const COUNTDOWN_MS = 3200;

// Firestore serverTimestamp reads back as a Timestamp ({toMillis}); tolerate a
// raw number or a pending (null) value.
function tsToMillis(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number") return v;
  const anyV = v as { toMillis?: () => number; seconds?: number };
  if (typeof anyV.toMillis === "function") return anyV.toMillis();
  if (typeof anyV.seconds === "number") return anyV.seconds * 1000;
  return null;
}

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
  const { submitVerseSession, setVerseReady, beginVerseMemorizing, setVerseReciting, submitVerseAttempt } = useChallenges();
  const S = useMemo(() => makeStyles(colors), [colors]);

  // Score a recitation (same for voice & typed) and submit it. Returns the
  // result so the recitation UI can show "Not quite—try again" on a miss. A
  // correct attempt claims the win via the Firestore transaction → the match
  // flips to completed and both phones route to the results branch.
  const handleRecite = async (method: "voice" | "typed", rawInput: string): Promise<VerseAttemptInput["result"]> => {
    const verseText = (challenge.verseId && getVerseById(challenge.verseId)?.text) || "";
    const { score, result } = compareVerse(verseText, rawInput);
    const { result: saved } = await submitVerseAttempt(challenge.id, myCode, {
      method,
      rawInput,
      normalizedInput: normalizeVerse(rawInput),
      similarityScore: score,
      result,
    });
    return saved;
  };

  const difficulty = challenge.verseDifficulty ?? "easy";

  // ── Lifecycle phase, derived purely from the shared challenge doc ───────────
  // Both partners compute the same phase from the same Firestore state, so the
  // waiting → countdown → active flow stays in lockstep and survives any
  // close/reopen (the correct phase is always re-derived on mount).
  const status    = challenge.status;
  const vStatus   = challenge.verseStatus;             // single shared source of truth
  const isCreator = challenge.createdBy === myCode;
  const isSolo    = (challenge.acceptedBy ?? []).length < 2;
  const isDeclined = status === "declined" || vStatus === "cancelled";
  // Waiting for the partner to accept (verse hidden). (Legacy docs with no
  // verseStatus still show waiting while pending, but NEVER reveal — see below.)
  const isWaiting  = vStatus === "pending" || (!vStatus && (status === "pending" || status === "accepted_confirmation"));
  // Ready room — both accepted, waiting for both to tap "I'm Ready".
  const isReadyRoom = vStatus === "waiting_for_ready";

  // ── Shared, server-timestamp countdown ──────────────────────────────────────
  const countdownStart = tsToMillis(challenge.countdownStartedAt);
  const countdownEnd   = countdownStart != null ? countdownStart + COUNTDOWN_MS : null;
  const isCountingDown = vStatus === "countdown";
  // Tick during the countdown; auto-stops at the reveal instant.
  const now = useNow(isCountingDown, countdownEnd ?? undefined);
  const countInt = countdownEnd != null ? Math.max(0, Math.ceil((countdownEnd - now) / 1000)) : 3;

  // Stage flags. "memorizing" is the whole active-race phase now — whether THIS
  // player sees the verse or their recitation screen is decided per-player by
  // recitingPlayers (derived below), NOT by a shared status, so one partner can
  // still be reading the verse while the other is already reciting.
  const isMemorizing = vStatus === "memorizing";
  // A duel is over if ANY completion marker is set. Including winnerId makes
  // "completed → results" hold on reopen even if a status field ever lagged, and
  // this branch is rendered FIRST (below) so a finished match can never land back
  // on the memorize/recite screens after a reconnect.
  const isCompleted  = vStatus === "completed" || status === "completed" || !!challenge.winnerId;
  const isRevealed   = isMemorizing || isCompleted; // any post-countdown stage

  // When the shared countdown elapses, flip the match to memorizing (transaction,
  // guarded to fire once). Both phones trigger this at the SAME computed instant.
  const beganMemorizingRef = useRef(false);
  useEffect(() => {
    if (vStatus !== "countdown" || countdownEnd == null) return;
    if (now < countdownEnd || beganMemorizingRef.current) return;
    beganMemorizingRef.current = true;
    beginVerseMemorizing(challenge.id).catch(() => {});
  }, [vStatus, countdownEnd, now, challenge.id, beginVerseMemorizing]);

  // NOTE: there is intentionally NO memorization timer and NO automatic
  // memorizing → reciting transition. The verse stays visible until each player
  // individually taps "Ready to Recite" (see recitingPlayers below).

  // ── Ready-room state (from the shared doc) ──────────────────────────────────
  const readyPlayers = (challenge.readyPlayers ?? {}) as Record<string, unknown>;
  const playerIds    = challenge.acceptedBy ?? [];
  const iAmReady     = !!readyPlayers[myCode];
  const partnerReadyCode = playerIds.find(c => c !== myCode);
  const partnerReady = partnerReadyCode ? !!readyPlayers[partnerReadyCode] : false;
  // Everyone who's supposed to play has tapped ready.
  const bothReady = playerIds.length >= 2 && playerIds.every(id => !!readyPlayers[id]);

  // ── Per-player recitation state ─────────────────────────────────────────────
  // Each player individually taps "Ready to Recite", which records ONLY them in
  // recitingPlayers. From that instant the verse hides for THEM and they enter
  // recitation, while the partner keeps memorizing. This is why hiding the verse
  // can't be a shared status — the two players are in different stages at once.
  const recitingPlayers = (challenge.recitingPlayers ?? {}) as Record<string, unknown>;
  const iAmReciting     = !!recitingPlayers[myCode];

  // HARD guard on the verse TEXT itself (independent of which branch renders):
  // the words appear only during the active memorize phase, only once both
  // players are ready (solo has no ready gate), and NEVER once I've committed to
  // reciting (a one-way lock — I can't look at the verse again).
  const mayDisplayVerse = vStatus === "memorizing" && !iAmReciting && (isSolo || bothReady);


  // Small pop on each countdown tick.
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
    // Solo self-confirm only (paired duels are decided by recitation, Phases 6-7).
    // Guarded by the revealed/memorizing state; submitVerseSession re-checks.
    if (!isRevealed || status !== "active") return;
    if (mySession || submitting) return;
    setSubmitting(true);
    const session = { completedAt: new Date().toISOString() };
    await submitVerseSession(challenge.id, myCode, session).catch(() => {});
    setMySession(session);
    setSubmitting(false);
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    onSessionSubmitted?.();
  };

  // ── Result (winner decided by the Firestore transaction, read from winnerId) ──
  const iWon        = !!challenge.winnerId && challenge.winnerId === myCode;
  const someoneWon  = !!challenge.winnerId;
  const resultBanner: { text: string; color: string } | null = !someoneWon
    ? null
    : iWon
      ? { text: "You won the Verse Duel", color: "#22C55E" }
      : { text: `${partnerName} won the Verse Duel`, color: "#EF4444" };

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
        {/* Theme hint — only while the verse is actually visible, or in results. */}
        {(mayDisplayVerse || isCompleted) ? (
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
      ) : isReadyRoom ? (
        /* ── Ready room (both accepted; verse hidden until BOTH tap ready) ── */
        <View style={S.centerPane}>
          <View style={[S.phaseIconWrap, { backgroundColor: colors.primary + "14" }]}>
            <Ionicons name="people-outline" size={38} color={colors.primary} />
          </View>
          <Text style={[S.phaseTitle, { color: colors.foreground }]}>Ready Room</Text>
          <Text style={[S.phaseSub, { color: colors.mutedForeground }]}>
            The verse stays hidden until you're both ready.
          </Text>

          {/* Both partners' readiness */}
          <View style={[S.trackerCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <View style={S.trackerRow}>
              <View style={S.trackerPlayer}>
                <Ionicons name={iAmReady ? "checkmark-circle" : "ellipse-outline"} size={22} color={iAmReady ? "#22C55E" : colors.mutedForeground} />
                <Text style={[S.trackerName, { color: colors.foreground }]}>{myName}</Text>
                <Text style={[S.trackerStatus, { color: iAmReady ? "#22C55E" : colors.mutedForeground }]}>
                  {iAmReady ? "Ready" : "Not ready"}
                </Text>
              </View>
              <View style={S.trackerPlayer}>
                <Ionicons name={partnerReady ? "checkmark-circle" : "ellipse-outline"} size={22} color={partnerReady ? "#22C55E" : colors.mutedForeground} />
                <Text style={[S.trackerName, { color: colors.foreground }]}>{partnerName}</Text>
                <Text style={[S.trackerStatus, { color: partnerReady ? "#22C55E" : colors.mutedForeground }]}>
                  {partnerReady ? "Ready" : "Not ready"}
                </Text>
              </View>
            </View>
          </View>

          {!iAmReady ? (
            <Pressable style={S.primaryBtnWrap} onPress={() => setVerseReady(challenge.id)}>
              <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="checkmark-circle-outline" size={19} color="#fff" />
                <Text style={S.primaryBtnTxt}>I'm Ready</Text>
              </LinearGradient>
            </Pressable>
          ) : (
            <View style={[S.statusPill, { backgroundColor: "#22C55E14", borderColor: "#22C55E35" }]}>
              <Ionicons name="checkmark-circle" size={15} color="#22C55E" />
              <Text style={[S.statusPillTxt, { color: "#22C55E" }]}>
                {partnerReady ? "Both ready — starting…" : `You're ready. Waiting for ${partnerName}…`}
              </Text>
            </View>
          )}

          <Pressable style={S.textBtn} onPress={onClose} hitSlop={10}>
            <Text style={[S.textBtnTxt, { color: colors.mutedForeground }]}>Back</Text>
          </Pressable>
        </View>
      ) : isCountingDown ? (
        /* ── Synchronized countdown (verse still hidden) — driven by the shared
              serverTimestamp so both phones show the same digit. ── */
        <View style={S.centerPane}>
          <Text style={[S.countLabel, { color: colors.mutedForeground }]}>Memorize together in…</Text>
          <Animated.Text style={[S.countNum, { color: colors.primary, transform: [{ scale: countScale }] }]}>
            {countInt > 0 ? countInt : "Go!"}
          </Animated.Text>
          <Text style={[S.phaseSub, { color: colors.mutedForeground }]}>
            The verse reveals for both of you at the same moment.
          </Text>
        </View>
      ) : !isCompleted && isMemorizing && iAmReciting ? (
        /* ── Recitation (THIS player committed; verse HIDDEN): Say It / Type It.
              The partner may still be on the memorize screen. ── */
        <VerseRecitation
          reference={verse.reference}
          onSubmit={handleRecite}
          onClose={onClose}
          colors={colors}
          S={S}
        />
      ) : !isCompleted && isMemorizing ? (
        /* ── Memorize (NO timer): read the verse as long as you want, then
              commit to reciting. Tapping "Ready to Recite" hides the verse for
              YOU only and can't be undone; your partner keeps memorizing. ── */
        <ScrollView contentContainerStyle={S.scroll}>
          <Text style={[S.eyebrow, { color: colors.mutedForeground }]}>
            {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)} · Memorize it, then recite from memory
          </Text>

          {/* HARD guard: reference AND text mount ONLY when mayDisplayVerse. */}
          {mayDisplayVerse && (
            <View style={[S.verseCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <Text style={[S.verseReference, { color: themeMeta.color }]}>{verse.reference}</Text>
              <Text style={[S.verseText, { color: colors.foreground }]}>{verse.text}</Text>
            </View>
          )}

          <Text style={[S.phaseSub, { color: colors.mutedForeground }]}>
            Take as long as you need. When you tap Ready to Recite, the verse hides
            for you — your partner keeps memorizing — and you can't view it again.
          </Text>

          <Pressable style={S.primaryBtnWrap} onPress={() => setVerseReciting(challenge.id)}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Ionicons name="mic-outline" size={19} color="#fff" />
              <Text style={S.primaryBtnTxt}>Ready to Recite</Text>
            </LinearGradient>
          </Pressable>

          <Text style={[S.eyebrow, { color: colors.mutedForeground }]}>First correct recitation wins</Text>
        </ScrollView>
      ) : isCompleted ? (
        /* ── Results (verse revealed, game over) ── */
        <ScrollView contentContainerStyle={S.scroll}>
          <View style={[S.verseCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={[S.verseReference, { color: themeMeta.color }]}>{verse.reference}</Text>
            <Text style={[S.verseText, { color: colors.foreground }]}>{verse.text}</Text>
          </View>
          {resultBanner && (
            <View style={[S.resultBanner, { backgroundColor: resultBanner.color + "14", borderColor: resultBanner.color + "35" }]}>
              <Text style={[S.resultBannerTxt, { color: resultBanner.color }]}>{resultBanner.text}</Text>
            </View>
          )}
          <View style={[S.devotionalCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
              <Ionicons name="heart" size={14} color={colors.primary} />
              <Text style={[S.promptLabel, { color: colors.primary }]}>Talk About It</Text>
            </View>
            <Text style={[S.promptText, { color: colors.foreground }]}>{prompt}</Text>
          </View>
          <Pressable style={S.primaryBtnWrap} onPress={onClose}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>Done</Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      ) : (
        /* ── Safe fallback: unknown/loading state — verse ALWAYS hidden ── */
        <View style={S.centerPane}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[S.phaseSub, { color: colors.mutedForeground, marginTop: 12 }]}>Loading match…</Text>
          <Pressable style={S.textBtn} onPress={onClose} hitSlop={10}>
            <Text style={[S.textBtnTxt, { color: colors.mutedForeground }]}>Back</Text>
          </Pressable>
        </View>
      )}
    </Animated.View>
  );
}

// ── Recitation: Say It / Type It ────────────────────────────────────────────────

function mapVoiceError(e: unknown): string {
  const anyE = e as { error?: { code?: string; message?: string }; code?: string; message?: string };
  const code = String(anyE?.error?.code ?? anyE?.code ?? "");
  const msg  = String(anyE?.error?.message ?? anyE?.message ?? "").toLowerCase();
  if (code.includes("permission") || msg.includes("permission") || msg.includes("denied") || msg.includes("not authorized")) {
    return "Microphone / speech permission is off. Enable it in Settings, or use Type It.";
  }
  if (msg.includes("no match") || msg.includes("no speech")) {
    return "Didn't catch that — tap the mic and try again, or use Type It.";
  }
  return "Speech recognition had a problem. Try again, or use Type It.";
}

function VerseRecitation({ reference, onSubmit, onClose, colors, S }: {
  reference: string;
  onSubmit: (method: "voice" | "typed", rawInput: string) => Promise<VerseAttemptInput["result"]>;
  onClose: () => void;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
}) {
  const [method, setMethod]         = useState<"voice" | "typed" | null>(null);
  const [typed, setTyped]           = useState("");
  const [transcript, setTranscript] = useState("");
  const [listening, setListening]   = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastMiss, setLastMiss]     = useState<null | "almost" | "incorrect">(null);
  const [voiceAvailable, setVoiceAvailable] = useState(true);

  // Lazy-load the native speech module. It builds a NativeEventEmitter at import,
  // which throws when the native module isn't in the current build — so we
  // require() it inside try/catch. If it's unavailable, "Say It" degrades to a
  // helpful message and "Type It" keeps working (no crash pre-rebuild).
  const voiceRef = useRef<any>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const V = require("@react-native-voice/voice").default;
      V.onSpeechResults        = (e: { value?: string[] }) => { const t = e?.value?.[0]; if (t) setTranscript(t); };
      V.onSpeechPartialResults = (e: { value?: string[] }) => { const t = e?.value?.[0]; if (t) setTranscript(t); };
      V.onSpeechError          = (e: unknown) => { setListening(false); setVoiceError(mapVoiceError(e)); };
      V.onSpeechEnd            = () => setListening(false);
      voiceRef.current = V;
      setVoiceAvailable(true);
    } catch {
      voiceRef.current = null;
      setVoiceAvailable(false);
    }
    return () => {
      const V = voiceRef.current;
      if (!V) return;
      try { V.stop?.().catch?.(() => {}); } catch {}
      try { V.destroy?.().then?.(() => V.removeAllListeners?.()).catch?.(() => {}); } catch {}
    };
  }, []);

  const startListening = async () => {
    const V = voiceRef.current;
    if (!V) { setVoiceError("Voice recitation needs an updated app build. Use Type It for now."); return; }
    setVoiceError(null); setTranscript(""); setLastMiss(null);
    try { await V.start("en-US"); setListening(true); }
    catch { setVoiceError("Couldn't start the microphone. Check permissions, or use Type It."); setListening(false); }
  };
  const stopListening = async () => { const V = voiceRef.current; try { await V?.stop?.(); } catch {} setListening(false); };

  const raw = (method === "voice" ? transcript : typed).trim();
  const canSubmit = !!method && raw.length > 0 && !submitting;

  const doSubmit = async () => {
    if (!method || !raw || submitting) return;
    if (listening) await stopListening();
    Keyboard.dismiss();
    setSubmitting(true);
    const result = await onSubmit(method, raw);
    setSubmitting(false);
    if (result !== "correct") {
      // Wrong: allow another attempt, but never reveal the verse or which words
      // were missed — clear the input so there's no partial-verse prompt.
      setLastMiss(result);
      setTranscript("");
      setTyped("");
    }
    // Correct → the match transitions to completed → this screen unmounts.
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={S.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[S.phaseIconWrap, { backgroundColor: colors.primary + "14", alignSelf: "center" }]}>
          <Ionicons name="mic-outline" size={34} color={colors.primary} />
        </View>
        <Text style={[S.phaseTitle, { color: colors.foreground, textAlign: "center" }]}>Recite the Verse</Text>
        <Text style={[S.eyebrow, { color: colors.mutedForeground }]}>{reference} · from memory · first correct wins</Text>

        {/* Method selector — nothing auto-opens until a method is chosen. */}
        <View style={S.methodRow}>
          {(["voice", "typed"] as const).map(m => {
            const active = method === m;
            return (
              <Pressable
                key={m}
                onPress={() => { setMethod(m); setLastMiss(null); if (m !== "voice" && listening) stopListening(); }}
                style={[S.methodBtn, active
                  ? { backgroundColor: colors.primary + "18", borderColor: colors.primary }
                  : { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
              >
                <Ionicons name={m === "voice" ? "mic" : "create"} size={18} color={active ? colors.primary : colors.mutedForeground} />
                <Text style={[S.methodBtnTxt, { color: active ? colors.primary : colors.foreground }]}>{m === "voice" ? "Say It" : "Type It"}</Text>
              </Pressable>
            );
          })}
        </View>

        {lastMiss && (
          <View style={[S.statusPill, { backgroundColor: "#EF444414", borderColor: "#EF444435", alignSelf: "center" }]}>
            <Ionicons name="close-circle-outline" size={15} color="#EF4444" />
            <Text style={[S.statusPillTxt, { color: "#EF4444" }]}>Not quite—try again.</Text>
          </View>
        )}

        {method === "voice" && (
          <View style={{ gap: 14, alignItems: "center", width: "100%" }}>
            <Pressable
              onPress={listening ? stopListening : startListening}
              style={[S.micBtn, { backgroundColor: listening ? "#EF444414" : colors.primary + "14", borderColor: listening ? "#EF4444" : colors.primary }]}
            >
              <Ionicons name={listening ? "stop" : "mic"} size={34} color={listening ? "#EF4444" : colors.primary} />
            </Pressable>
            <Text style={[S.phaseSub, { color: colors.mutedForeground }]}>
              {!voiceAvailable ? "Voice needs an updated app build — use Type It for now."
                : listening ? "Listening… tap to stop"
                : "Tap the mic and recite the verse"}
            </Text>
            {!!transcript && (
              <View style={[S.verseCard, { backgroundColor: colors.card, borderColor: colors.border + "40", width: "100%" }]}>
                <Text style={[S.trackerLabel, { color: colors.mutedForeground }]}>WHAT WE HEARD</Text>
                <Text style={{ fontSize: 16, fontWeight: "600", lineHeight: 23, color: colors.foreground, marginTop: 4 }}>{transcript}</Text>
              </View>
            )}
            {!!voiceError && <Text style={[S.phaseSub, { color: "#EF4444" }]}>{voiceError}</Text>}
          </View>
        )}

        {method === "typed" && (
          <TextInput
            style={[S.reciteInput, { backgroundColor: colors.card, borderColor: colors.border + "60", color: colors.foreground }]}
            value={typed}
            onChangeText={(t) => { setTyped(t); setLastMiss(null); }}
            placeholder="Type the verse from memory…"
            placeholderTextColor={colors.mutedForeground}
            autoFocus
            multiline
            textAlignVertical="top"
            autoCorrect={false}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            keyboardType="default"
            textContentType="none"
            importantForAutofill="no"
            accessibilityLabel="Type the verse"
          />
        )}

        {method && (
          <Pressable style={[S.primaryBtnWrap, { opacity: canSubmit ? 1 : 0.4 }]} disabled={!canSubmit} onPress={doSubmit}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>{submitting ? "Checking…" : "Submit Recitation"}</Text>
            </LinearGradient>
          </Pressable>
        )}

        <Pressable style={S.textBtn} onPress={onClose} hitSlop={10}>
          <Text style={[S.textBtnTxt, { color: colors.mutedForeground }]}>Back</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  methodRow:   { flexDirection: "row", gap: 10, width: "100%" },
  methodBtn:   { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, borderWidth: 1.5, paddingVertical: 14 },
  methodBtnTxt:{ fontSize: 15, fontWeight: "800" },
  micBtn:      { width: 92, height: 92, borderRadius: 46, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  reciteInput: { width: "100%", borderRadius: 16, borderWidth: 1, padding: 16, fontSize: 16, fontWeight: "500", lineHeight: 23, minHeight: 130 },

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

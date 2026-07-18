import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Animated, Easing } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Svg, { Defs, RadialGradient, Stop, Circle } from "react-native-svg";
import { useUser } from "../context/UserContext";
import {
  CONVERSATION_CATEGORIES, ConversationCategoryId, ConversationQuestion,
  getQuestionBank, getQuestionsForCategory,
} from "../lib/deepConversationsContent";
import { setFavoriteQuestion, useFavoriteConversationQuestions } from "../lib/deepConversationsService";
import { getConversationCategoryTheme } from "../constants/conversationCategories";
import { ConversationCardDeck, ConversationCardDeckHandle } from "../components/ConversationCardDeck";
import { LinearGradient } from "expo-linear-gradient";
import { themes, ThemeColors } from "../constants/Themes";

// Always the brand-locked Us+ dark palette, regardless of the app's own
// light/dark setting — this is a deliberately dark, cinematic moment (same
// "always dark" treatment as OnboardingTransitionOverlay/InspirationCard
// elsewhere in this app), not a screen that should turn white in light mode.
const DARK = themes.usplus.dark;
// Fixed Us+ brand gradient (not the per-category accent) for the progress
// bar's filled portion — matches the same two brand colors used for the
// deck's back-card outlines (see ConversationCardDeck.tsx).
const PROGRESS_GRADIENT: [string, string] = ["#FF4FA3", "#8B5CF6"];

// A "random" deck stays capped at a fixed sample — its true full bank spans
// every other category (~130+ questions) and isn't a coherent single deck.
// Every named category instead shows its FULL bank (see `questions` below).
const RANDOM_SAMPLE_SIZE = 12;

// Sized to stay well within the screen rather than sprawl edge-to-edge —
// "very subtle ambient light," not an oversized glowing circle.
const GLOW_SIZE = 520;

function haptic(style: "light" | "medium" | "success") {
  try {
    if (style === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(style === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

type Phase = "question" | "complete";

export default function DeepConversationsSessionScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { user, partner } = useUser();
  const { category: categoryParam } = useLocalSearchParams<{ category: string }>();
  const category = (categoryParam ?? "random") as ConversationCategoryId;

  const meta  = CONVERSATION_CATEGORIES.find(c => c.id === category) ?? CONVERSATION_CATEGORIES[0];
  const theme = getConversationCategoryTheme(category);
  const S = useMemo(() => makeStyles(DARK), []);

  const coupleId = user?.inviteCode
    ? (partner?.inviteCode ? [user.inviteCode, partner.inviteCode].sort().join("_") : user.inviteCode)
    : null;
  const { favorites } = useFavoriteConversationQuestions(coupleId);

  const bankSize = getQuestionBank(category).length;
  const questions = useMemo<ConversationQuestion[]>(
    () => getQuestionsForCategory(category, category === "random" ? RANDOM_SAMPLE_SIZE : bankSize),
    [category],
  );

  const [phase, setPhase] = useState<Phase>("question");
  const deckRef = useRef<ConversationCardDeckHandle>(null);

  // Progress now lives up here (screen-level header) instead of inside the
  // card itself — the deck reports its own index/total via onProgressChange
  // and this drives both the "Question {n} of {total}" text and the
  // gradient bar's animated fill, which re-animates every time `progress`
  // changes (i.e. after every completed/skipped card).
  const [progress, setProgress] = useState({ index: 0, total: 0 });
  const progressAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (progress.total === 0) return;
    Animated.timing(progressAnim, {
      toValue: progress.index / progress.total, duration: 380,
      easing: Easing.out(Easing.cubic), useNativeDriver: false,
    }).start();
  }, [progress]);

  const completeScale = useRef(new Animated.Value(0.85)).current;
  const completeOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (phase !== "complete") return;
    completeScale.setValue(0.85); completeOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(completeScale, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }),
      Animated.timing(completeOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
    haptic("success");
  }, [phase]);

  // Stable references (useCallback) — ConversationCardDeck now memoizes its
  // card components, and a freshly-recreated function prop on every render
  // of this screen would silently defeat that memoization.
  const isFavorited = useCallback((q: ConversationQuestion) => !!favorites[q.id], [favorites]);
  const toggleFavorite = useCallback((q: ConversationQuestion) => {
    if (!coupleId) return;
    haptic("light");
    setFavoriteQuestion(coupleId, q, !favorites[q.id]).catch(() => {});
  }, [coupleId, favorites]);

  const backToCategories = () => router.replace("/deep-conversations" as any);

  return (
    <View style={[S.root, { backgroundColor: DARK.background }]}>
      {/* Ambient background — kept deliberately understated: a very subtle
          category-tinted radial gradient (true soft falloff to fully
          transparent via SVG, not a flat-filled circle, which always shows
          a hard edge no matter how low its opacity) plus a four-corner
          vignette. The background stays mostly dark on purpose — its job is
          to give the floating card a sense of depth to sit in, never to
          compete with it. (No grain/noise texture here — that needs an
          actual texture asset, which isn't available to generate here.) */}
      <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
        <Svg
          width={GLOW_SIZE} height={GLOW_SIZE}
          style={{ position: "absolute", top: "18%", left: "50%", marginLeft: -GLOW_SIZE / 2 }}
        >
          <Defs>
            <RadialGradient id="ambientGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%"  stopColor={theme.accentColor} stopOpacity={0.028} />
              <Stop offset="55%" stopColor={theme.accentColor} stopOpacity={0.014} />
              <Stop offset="100%" stopColor={theme.accentColor} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={GLOW_SIZE / 2} cy={GLOW_SIZE / 2} r={GLOW_SIZE / 2} fill="url(#ambientGlow)" />
        </Svg>
        <LinearGradient colors={["rgba(0,0,0,0.35)", "rgba(0,0,0,0)"]} start={{ x: 0, y: 0 }} end={{ x: 0.55, y: 0.55 }} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={["rgba(0,0,0,0.35)", "rgba(0,0,0,0)"]} start={{ x: 1, y: 0 }} end={{ x: 0.45, y: 0.55 }} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={["rgba(0,0,0,0.35)", "rgba(0,0,0,0)"]} start={{ x: 0, y: 1 }} end={{ x: 0.55, y: 0.45 }} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={["rgba(0,0,0,0.35)", "rgba(0,0,0,0)"]} start={{ x: 1, y: 1 }} end={{ x: 0.45, y: 0.45 }} style={StyleSheet.absoluteFill} />
      </View>

      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.headerBtn}>
          <Ionicons name="close" size={22} color={DARK.foreground} />
        </Pressable>
        {phase === "question" && (
          <Text style={S.headerTitle} numberOfLines={1}>{meta.label}</Text>
        )}
        <View style={S.headerBtn} />
      </View>

      {/* ── Progress — replaces the old in-card "Prompt X of Y" pill.
          Us+ pink→purple gradient fill, rounded ends, animates smoothly as
          the deck advances (see progressAnim above). ── */}
      {phase === "question" && progress.total > 0 && (
        <View style={S.progressSection}>
          <View style={S.progressTrack}>
            <Animated.View
              style={{
                height: "100%", borderRadius: 3, overflow: "hidden",
                width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
              }}
            >
              <LinearGradient
                colors={PROGRESS_GRADIENT}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{ flex: 1 }}
              />
            </Animated.View>
          </View>
          <Text style={S.progressLabel}>Question {Math.min(progress.index + 1, progress.total)} of {progress.total}</Text>
        </View>
      )}

      {/* ── Card deck — a single static card; Skip/Mark Complete nudge it
          a short distance and fade, never off-screen. ── */}
      {phase === "question" && questions.length > 0 && (
        <>
          <View style={{ flex: 1 }}>
            <ConversationCardDeck
              ref={deckRef}
              questions={questions}
              theme={theme}
              categoryLabel={meta.label}
              categoryIcon={meta.icon}
              isFavorited={isFavorited}
              onToggleFavorite={toggleFavorite}
              onEmpty={() => setPhase("complete")}
              onProgressChange={(i, t) => setProgress({ index: i, total: t })}
            />
          </View>

          <View style={[S.footer, { paddingBottom: insets.bottom + 20 }]}>
            <Pressable style={S.skipBtn} onPress={() => deckRef.current?.skipTop()}>
              <Text style={S.skipBtnText}>Skip</Text>
            </Pressable>
            <Pressable style={[S.nextBtn, { backgroundColor: theme.accentColor }]} onPress={() => deckRef.current?.completeTop()}>
              <Ionicons name="checkmark" size={18} color="#fff" />
              <Text style={S.nextBtnText}>Mark Complete</Text>
            </Pressable>
          </View>
        </>
      )}

      {/* ── Completion ── */}
      {phase === "complete" && (
        <Animated.View style={[S.body, { opacity: completeOpacity, transform: [{ scale: completeScale }] }]}>
          <Text style={S.completeLead}>Great conversation.</Text>
          <View style={[S.completeIconWrap, { backgroundColor: theme.accentColor + "18" }]}>
            <Ionicons name="checkmark-circle" size={44} color={theme.accentColor} />
          </View>
          <Text style={S.completeTitle}>Conversation Complete</Text>

          <Pressable style={[S.nextBtn, { backgroundColor: theme.accentColor, width: "100%", marginTop: 28 }]} onPress={backToCategories}>
            <Text style={S.nextBtnText}>Back to Categories</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  // A bit more room below the header than before — clean separation from
  // the progress section beneath it, per "more spacing between sections."
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 14 },
  headerBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 14, fontWeight: "700", color: c.mutedForeground, flex: 1, textAlign: "center" },

  // Full-width progress bar directly under the header — pink→purple fill,
  // subtle dark-gray remaining track, rounded ends, plus the "Question N of
  // M" caption beneath it.
  progressSection: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 32, gap: 12 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.10)", overflow: "hidden" },
  progressLabel: { fontSize: 13, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },

  // Skip and Mark Complete are equal size (same flex, same height, same
  // spacing) rather than Mark Complete dominating the row. A generous gap
  // above them keeps the screen feeling open rather than cramped under the
  // card.
  footer: { flexDirection: "row", gap: 12, paddingHorizontal: 24, paddingTop: 32 },
  skipBtn: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 16, paddingVertical: 17, backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "60" },
  skipBtnText: { fontSize: 15, fontWeight: "700", color: c.mutedForeground },
  nextBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, paddingVertical: 17 },
  nextBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },

  body: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  completeLead: { fontSize: 17, fontWeight: "600", color: c.mutedForeground, textAlign: "center", marginBottom: 18 },
  completeIconWrap: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  completeTitle: { fontSize: 24, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.3 },
});

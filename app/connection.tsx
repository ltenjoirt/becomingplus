import React, { useRef, useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Platform, KeyboardAvoidingView, Animated,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import {
  useConnection, CATEGORY_LABELS, CATEGORY_COLORS,
} from "../context/ConnectionContext";
import { useUser } from "../context/UserContext";
import { useCompanion } from "../context/CompanionContext";
import { useStreak } from "../context/StreakContext";

const REACTIONS = ["❤️", "😂", "🥹", "👏"] as const;
const MAX_CHARS = 500;

// ── Answer screen ─────────────────────────────────────────────────────────────

function AnswerScreen({ colors }: { colors: ThemeColors }) {
  const { todayQuestion, draft, setDraft, submitAnswer, mySubmitted, partnerSubmitted } = useConnection();
  const [submitting, setSubmitting] = useState(false);

  if (!todayQuestion) return null;

  const catColor  = CATEGORY_COLORS[todayQuestion.category];
  const catLabel  = CATEGORY_LABELS[todayQuestion.category];
  const remaining = MAX_CHARS - draft.length;
  const canSubmit = draft.trim().length >= 3 && !submitting && !mySubmitted;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    await submitAnswer();
    setSubmitting(false);
  };

  if (mySubmitted) {
    return (
      <View style={[S.centerFill, { backgroundColor: colors.background }]}>
        <View style={[S.submittedCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          <View style={[S.submitIconWrap, { backgroundColor: "#22C55E20" }]}>
            <Ionicons name="checkmark-circle" size={48} color="#22C55E" />
          </View>
          <Text style={[S.submitTitle, { color: colors.foreground }]}>Your Answer Is Saved</Text>
          <Text style={[S.submitSub, { color: colors.mutedForeground }]}>
            We're waiting for your partner before revealing both responses.{"\n"}
            You'll be notified as soon as they answer.
          </Text>
        </View>
        <TouchableOpacity
          style={[S.doneBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.back()}
          activeOpacity={0.8}
        >
          <Text style={S.doneBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Category badge */}
        <View style={[S.catBadge, { backgroundColor: catColor + "20", borderColor: catColor + "50" }]}>
          <Text style={[S.catBadgeText, { color: catColor }]}>{catLabel.toUpperCase()}</Text>
        </View>

        {/* Question */}
        <Text style={[S.questionText, { color: colors.foreground }]}>{todayQuestion.text}</Text>

        {/* Time estimate */}
        <View style={S.timeRow}>
          <Ionicons name="time-outline" size={13} color={colors.mutedForeground} />
          <Text style={[S.timeLabel, { color: colors.mutedForeground }]}>~2 min</Text>
        </View>

        {/* Partner-answered nudge */}
        {partnerSubmitted && (
          <View style={[S.privacyNote, { backgroundColor: "#F59E0B15", borderColor: "#F59E0B50" }]}>
            <Ionicons name="checkmark-circle-outline" size={14} color="#F59E0B" />
            <Text style={[S.privacyText, { color: "#F59E0B" }]}>
              Your partner already answered — add yours to reveal both!
            </Text>
          </View>
        )}

        {/* Privacy note */}
        {!partnerSubmitted && (
          <View style={[S.privacyNote, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Ionicons name="lock-closed-outline" size={14} color={colors.mutedForeground} />
            <Text style={[S.privacyText, { color: colors.mutedForeground }]}>
              Your partner won't see your answer until they submit their own.
            </Text>
          </View>
        )}

        {/* Text input */}
        <TextInput
          style={[S.input, {
            backgroundColor: colors.card,
            borderColor: draft.length > 0 ? colors.primary + "60" : colors.border + "60",
            color: colors.foreground,
          }]}
          placeholder="Write your answer here…"
          placeholderTextColor={colors.mutedForeground + "80"}
          multiline
          value={draft}
          onChangeText={t => setDraft(t.slice(0, MAX_CHARS))}
          autoFocus
          textAlignVertical="top"
          scrollEnabled={false}
        />

        {/* Char count */}
        <Text style={[S.charCount, {
          color: remaining < 50 ? "#F59E0B" : colors.mutedForeground + "80",
          textAlign: "right",
        }]}>
          {remaining} left
        </Text>

        {/* Submit */}
        <TouchableOpacity
          style={[S.submitBtn, { opacity: canSubmit ? 1 : 0.45 }]}
          onPress={handleSubmit}
          disabled={!canSubmit}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={["#F0427A", "#8B5CF6"]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={S.submitBtnGrad}
          >
            <Text style={S.submitBtnText}>{submitting ? "Saving…" : "Submit My Answer"}</Text>
            <Ionicons name={submitting ? "hourglass-outline" : "arrow-forward"} size={16} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Waiting screen ────────────────────────────────────────────────────────────

function WaitingScreen({ colors }: { colors: ThemeColors }) {
  const { partner } = useUser();
  const { todayQuestion, myAnswer } = useConnection();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.08, duration: 1200, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1.00, duration: 1200, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  return (
    <ScrollView contentContainerStyle={[S.centerFill, { padding: 24, paddingBottom: 48 }]} showsVerticalScrollIndicator={false}>
      {/* Pulse icon */}
      <Animated.View style={[S.waitIconWrap, { transform: [{ scale: pulseAnim }] }]}>
        <LinearGradient colors={["#F0427A", "#8B5CF6"]} style={S.waitIconGrad}>
          <Text style={{ fontSize: 36 }}>❤️</Text>
        </LinearGradient>
      </Animated.View>

      <Text style={[S.waitTitle, { color: colors.foreground }]}>Your Answer Is In</Text>
      <Text style={[S.waitSub, { color: colors.mutedForeground }]}>
        We're waiting for {partner?.name ?? "your partner"} to finish their answer before revealing both responses.
      </Text>

      {/* My answer preview (locked) */}
      {myAnswer && (
        <View style={[S.myAnswerPreview, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <View style={S.myAnswerHeader}>
            <Ionicons name="lock-closed" size={14} color={colors.mutedForeground} />
            <Text style={[S.myAnswerLabel, { color: colors.mutedForeground }]}>Your Answer</Text>
          </View>
          <Text style={[S.myAnswerText, { color: colors.foreground }]} numberOfLines={4}>{myAnswer}</Text>
        </View>
      )}

      {/* Question context */}
      {todayQuestion && (
        <View style={[S.waitQuestionBubble, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <Text style={[S.waitQuestionText, { color: colors.mutedForeground }]} numberOfLines={2}>
            "{todayQuestion.text}"
          </Text>
        </View>
      )}

      <TouchableOpacity style={[S.doneBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => router.back()} activeOpacity={0.8}>
        <Text style={[S.doneBtnText, { color: colors.foreground }]}>Back to Home</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ── Reveal screen ─────────────────────────────────────────────────────────────

function RevealScreen({ colors }: { colors: ThemeColors }) {
  const { user, partner } = useUser();
  const { todayQuestion, myAnswer, partnerAnswer, myReaction, partnerReaction, setReaction } = useConnection();
  const insets = useSafeAreaInsets();

  if (!todayQuestion) return null;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 90 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Question */}
      <Text style={[S.revealQuestion, { color: colors.foreground }]}>"{todayQuestion.text}"</Text>

      {/* Answers */}
      <View style={S.answersWrap}>
        {/* My answer */}
        <View style={[S.answerCard, { backgroundColor: colors.card, borderColor: colors.primary + "40" }]}>
          <View style={S.answerCardHeader}>
            <View style={[S.answerAvatar, { backgroundColor: colors.primary + "20" }]}>
              <Text style={[S.answerAvatarText, { color: colors.primary }]}>
                {user?.name?.charAt(0).toUpperCase() ?? "Y"}
              </Text>
            </View>
            <Text style={[S.answerName, { color: colors.foreground }]}>{user?.name ?? "You"}</Text>
          </View>
          <Text style={[S.answerText, { color: colors.foreground }]}>{myAnswer}</Text>
        </View>

        {/* Divider heart */}
        <View style={S.revealDivider}>
          <View style={[S.revealDividerLine, { backgroundColor: colors.border + "60" }]} />
          <Text style={S.revealDividerHeart}>❤️</Text>
          <View style={[S.revealDividerLine, { backgroundColor: colors.border + "60" }]} />
        </View>

        {/* Partner answer */}
        <View style={[S.answerCard, { backgroundColor: colors.card, borderColor: "#8B5CF6" + "40" }]}>
          <View style={S.answerCardHeader}>
            <View style={[S.answerAvatar, { backgroundColor: "#8B5CF620" }]}>
              <Text style={[S.answerAvatarText, { color: "#8B5CF6" }]}>
                {partner?.name?.charAt(0).toUpperCase() ?? "P"}
              </Text>
            </View>
            <Text style={[S.answerName, { color: colors.foreground }]}>{partner?.name ?? "Partner"}</Text>
          </View>
          <Text style={[S.answerText, { color: colors.foreground }]}>{partnerAnswer}</Text>
        </View>
      </View>

      {/* Prompt */}
      <Text style={[S.discussLine, { color: colors.mutedForeground }]}>
        ❤️ Take a few minutes to talk about your answers together.
      </Text>

      {/* Reactions */}
      <View style={S.reactionsSection}>
        <Text style={[S.reactionsLabel, { color: colors.mutedForeground }]}>React to {partner?.name ?? "your partner"}'s answer</Text>
        <View style={S.reactionsRow}>
          {REACTIONS.map(emoji => {
            const active = myReaction === emoji;
            return (
              <TouchableOpacity
                key={emoji}
                style={[S.reactionBtn, active && { backgroundColor: colors.primary + "20", borderColor: colors.primary + "60" }, { borderColor: colors.border + "60" }]}
                onPress={() => setReaction(active ? "" : emoji)}
                activeOpacity={0.7}
              >
                <Text style={S.reactionEmoji}>{emoji}</Text>
                {active && <Text style={[S.reactionActiveLabel, { color: colors.primary }]}>✓</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
        {partnerReaction ? (
          <Text style={[S.partnerReactionNote, { color: colors.mutedForeground }]}>
            {partner?.name ?? "Partner"} reacted: {partnerReaction}
          </Text>
        ) : null}
      </View>

      <TouchableOpacity style={[S.doneBtn, { backgroundColor: colors.primary }]} onPress={() => router.back()} activeOpacity={0.8}>
        <Text style={S.doneBtnText}>Done</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function ConnectionScreen() {
  const { colors } = useTheme();
  const { status, todayQuestion, loaded, mySubmitted, revealed } = useConnection();
  const { addXP } = useCompanion();
  const { recordActivity } = useStreak();
  const awardedRef = useRef(false);

  // Award XP and record streak on first reveal (once per session)
  React.useEffect(() => {
    if (revealed && !awardedRef.current) {
      awardedRef.current = true;
      addXP("connection-complete");
      recordActivity().catch(() => {});
    }
  }, [revealed]);

  const catColor = todayQuestion ? CATEGORY_COLORS[todayQuestion.category] : colors.primary;

  return (
    <SafeAreaView style={[S.root, { backgroundColor: colors.background }]}>
      {/* Nav */}
      <View style={[S.nav, { borderBottomColor: colors.border + "40" }]}>
        <TouchableOpacity
          style={S.navBack}
          onPress={() => router.back()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </TouchableOpacity>

        <View style={S.navCenter}>
          <Text style={[S.navTitle, { color: colors.foreground }]}>Today's Connection</Text>
          {todayQuestion && (
            <View style={[S.navCatBadge, { backgroundColor: catColor + "20" }]}>
              <Text style={[S.navCatText, { color: catColor }]}>
                {CATEGORY_LABELS[todayQuestion.category]}
              </Text>
            </View>
          )}
        </View>

        <View style={{ width: 36 }} />
      </View>

      {/* Status bar */}
      {loaded && (
        <View style={[S.statusBar, {
          backgroundColor: revealed ? "#22C55E18" : mySubmitted ? colors.primary + "12" : colors.card,
          borderBottomColor: revealed ? "#22C55E30" : mySubmitted ? colors.primary + "25" : colors.border + "40",
        }]}>
          <Ionicons
            name={revealed ? "checkmark-circle" : mySubmitted ? "hourglass-outline" : "ellipse-outline"}
            size={14}
            color={revealed ? "#22C55E" : mySubmitted ? colors.primary : colors.mutedForeground}
          />
          <Text style={[S.statusText, {
            color: revealed ? "#22C55E" : mySubmitted ? colors.primary : colors.mutedForeground,
          }]}>
            {revealed  ? "Both answered — read together" :
             mySubmitted ? "Your answer is in — waiting for partner" :
             "Answer today's question"}
          </Text>
        </View>
      )}

      {/* Content */}
      {!loaded ? (
        <View style={S.centerFill} />
      ) : status === "revealed" ? (
        <RevealScreen colors={colors} />
      ) : status === "my-done" ? (
        <WaitingScreen colors={colors} />
      ) : (
        <AnswerScreen colors={colors} />
      )}
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  root: { flex: 1 },

  // Nav
  nav: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBack:     { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  navCenter:   { flex: 1, alignItems: "center", gap: 4 },
  navTitle:    { fontSize: 16, fontWeight: "700" },
  navCatBadge: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3 },
  navCatText:  { fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },

  // Status bar
  statusBar: {
    flexDirection: "row", alignItems: "center", gap: 7,
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statusText: { fontSize: 12, fontWeight: "600" },

  centerFill: { flex: 1, alignItems: "center", justifyContent: "center" },

  // Answer screen
  catBadge:     { alignSelf: "flex-start", borderRadius: 99, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 14 },
  catBadgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  questionText: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, lineHeight: 30, marginBottom: 10 },
  timeRow:      { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 14 },
  timeLabel:    { fontSize: 12, fontWeight: "500" },
  privacyNote:  { flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 16 },
  privacyText:  { flex: 1, fontSize: 12, lineHeight: 18, fontWeight: "500" },
  input: {
    borderRadius: 16, borderWidth: 1.5, padding: 16,
    fontSize: 16, lineHeight: 24, minHeight: 160,
    marginBottom: 8,
  },
  charCount: { fontSize: 11, marginBottom: 16 },
  submitBtn:     { borderRadius: 16, overflow: "hidden" },
  submitBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  submitBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },

  // Submitted card
  submittedCard: {
    borderRadius: 24, borderWidth: 1, padding: 28,
    alignItems: "center", gap: 12, marginBottom: 24, width: "100%",
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05, shadowRadius: 12, elevation: 3,
  },
  submitIconWrap: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  submitTitle:    { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, textAlign: "center" },
  submitSub:      { fontSize: 14, textAlign: "center", lineHeight: 21 },

  // Done button
  doneBtn:     { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 40, alignItems: "center", borderWidth: 1 },
  doneBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },

  // Waiting screen
  waitIconWrap: { width: 100, height: 100, borderRadius: 50, marginBottom: 20, overflow: "hidden" },
  waitIconGrad: { flex: 1, alignItems: "center", justifyContent: "center" },
  waitTitle:    { fontSize: 24, fontWeight: "800", letterSpacing: -0.5, textAlign: "center", marginBottom: 10 },
  waitSub:      { fontSize: 14, textAlign: "center", lineHeight: 22, marginBottom: 24 },
  myAnswerPreview: {
    borderRadius: 16, borderWidth: 1, padding: 16, width: "100%", marginBottom: 16,
  },
  myAnswerHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  myAnswerLabel:  { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  myAnswerText:   { fontSize: 14, lineHeight: 21 },
  waitQuestionBubble: { borderRadius: 14, borderWidth: 1, padding: 14, width: "100%", marginBottom: 24 },
  waitQuestionText:   { fontSize: 13, fontStyle: "italic", lineHeight: 20, textAlign: "center" },

  // Reveal screen
  revealQuestion: { fontSize: 16, fontWeight: "600", lineHeight: 24, textAlign: "center", marginBottom: 16, fontStyle: "italic" },

  answersWrap: { gap: 0, marginBottom: 16 },
  answerCard: {
    borderRadius: 18, borderWidth: 1.5, padding: 18,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  answerCardHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  answerAvatar:     { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  answerAvatarText: { fontSize: 15, fontWeight: "800" },
  answerName:       { fontSize: 14, fontWeight: "700" },
  answerText:       { fontSize: 15, lineHeight: 23 },

  revealDivider:     { flexDirection: "row", alignItems: "center", marginVertical: 14 },
  revealDividerLine: { flex: 1, height: 1 },
  revealDividerHeart:{ fontSize: 20, marginHorizontal: 12 },

  discussLine: { fontSize: 13, fontStyle: "italic", lineHeight: 19, textAlign: "center", marginBottom: 20 },

  reactionsSection: { marginBottom: 24, alignItems: "center", gap: 12 },
  reactionsLabel:   { fontSize: 12, fontWeight: "600" },
  reactionsRow:     { flexDirection: "row", gap: 12 },
  reactionBtn:      {
    width: 60, height: 60, borderRadius: 18,
    alignItems: "center", justifyContent: "center", borderWidth: 1.5,
    position: "relative",
  },
  reactionEmoji:       { fontSize: 28 },
  reactionActiveLabel: { position: "absolute", bottom: 4, right: 4, fontSize: 9, fontWeight: "800" },
  partnerReactionNote: { fontSize: 12, fontWeight: "500" },
});

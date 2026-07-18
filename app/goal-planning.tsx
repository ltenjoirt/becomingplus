import React, { useState, useRef } from "react";
import {
  View, Text, Pressable, TextInput, StyleSheet, ScrollView,
  ActivityIndicator, KeyboardAvoidingView, Platform, Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useGoals } from "../context/GoalsContext";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import {
  generateSoloPlan, facilitateCoupleplan,
  getSoloQuestions, GoalPlan,
} from "../lib/claudeService";

type Phase =
  | "offer"          // "Would you like help?"
  | "solo-questions" // collect answers
  | "couple-brainstorm" // both partners enter ideas
  | "generating"     // AI is thinking
  | "plan";          // show the final plan

export default function GoalPlanningScreen() {
  const { goalId } = useLocalSearchParams<{ goalId: string }>();
  const router    = useRouter();
  const insets    = useSafeAreaInsets();
  const { colors } = useTheme();
  const { goals, updateGoalPlan } = useGoals();
  const { user, partner, mode }   = useUser();

  const goal = goals.find(g => g.id === goalId);

  const [phase,      setPhase]      = useState<Phase>("offer");
  const [answers,    setAnswers]    = useState<string[]>([]);
  const [currentQ,   setCurrentQ]   = useState(0);
  const [currentAns, setCurrentAns] = useState("");
  const [p1Ideas,    setP1Ideas]    = useState<string[]>([]);
  const [p2Ideas,    setP2Ideas]    = useState<string[]>([]);
  const [p1Input,    setP1Input]    = useState("");
  const [p2Input,    setP2Input]    = useState("");
  const [plan,       setPlan]       = useState<GoalPlan | null>(null);
  const [error,      setError]      = useState("");

  const isSolo    = mode === "solo";
  const p1Name    = user?.name ?? "You";
  const p2Name    = partner?.name ?? "Partner";
  const goalTitle = goal?.title ?? "Your Goal";
  const goalType  = goal?.type  ?? "standard";

  const questions = getSoloQuestions(goalType, goalTitle);

  // ── Handlers ────────────────────────────────────────────────────────────────

  const skipPlanning = () => router.back();

  const startPlanning = () => {
    if (isSolo) {
      setPhase("solo-questions");
      setCurrentQ(0);
      setAnswers([]);
      setCurrentAns("");
    } else {
      setPhase("couple-brainstorm");
    }
  };

  const submitAnswer = () => {
    const newAnswers = [...answers, currentAns.trim()];
    setAnswers(newAnswers);
    setCurrentAns("");
    if (currentQ + 1 < questions.length) {
      setCurrentQ(q => q + 1);
    } else {
      generateSolo(newAnswers);
    }
  };

  const generateSolo = async (finalAnswers: string[]) => {
    setPhase("generating");
    setError("");
    try {
      const result = await generateSoloPlan({
        goalTitle,
        goalType,
        answers: questions.map((q, i) => ({ question: q, answer: finalAnswers[i] ?? "" })),
      });
      if (goalId) updateGoalPlan(goalId, result);
      setPlan(result);
      setPhase("plan");
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong. Try again.");
      setPhase("solo-questions");
    }
  };

  const addP1Idea = () => {
    if (!p1Input.trim()) return;
    setP1Ideas(prev => [...prev, p1Input.trim()]);
    setP1Input("");
  };
  const addP2Idea = () => {
    if (!p2Input.trim()) return;
    setP2Ideas(prev => [...prev, p2Input.trim()]);
    setP2Input("");
  };
  const removeP1Idea = (i: number) => setP1Ideas(prev => prev.filter((_, idx) => idx !== i));
  const removeP2Idea = (i: number) => setP2Ideas(prev => prev.filter((_, idx) => idx !== i));

  const generateCouple = async () => {
    if (p1Ideas.length === 0 && p2Ideas.length === 0) {
      Alert.alert("Add some ideas first", "At least one partner needs to submit an idea before generating a plan.");
      return;
    }
    setPhase("generating");
    setError("");
    try {
      const result = await facilitateCoupleplan({ goalTitle, goalType, p1Name, p2Name, p1Ideas, p2Ideas });
      if (goalId) updateGoalPlan(goalId, result);
      setPlan(result);
      setPhase("plan");
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong. Try again.");
      setPhase("couple-brainstorm");
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  if (!goal) {
    return (
      <View style={[S.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Goal not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: "700" }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 12, backgroundColor: colors.background, borderBottomColor: colors.border + "40" }]}>
        <Pressable onPress={() => router.back()} style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          <Ionicons name="arrow-back" size={18} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[S.headerTitle, { color: colors.foreground }]}>Goal Planning</Text>
          <Text style={[S.headerSub, { color: colors.mutedForeground }]} numberOfLines={1}>{goalTitle}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {/* ── OFFER ────────────────────────────────────────────────────────── */}
        {phase === "offer" && (
          <View style={S.phaseWrap}>
            <LinearGradient colors={colors.gradient} style={S.heroCard} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Text style={{ fontSize: 48 }}>🤖</Text>
              <Text style={S.heroTitle}>Build a Plan?</Text>
              <Text style={S.heroSub}>
                {isSolo
                  ? "Your AI coach will ask a few quick questions and generate a personalized plan for this goal."
                  : "Build this goal together. Each of you shares ideas, then your AI coach creates a shared plan."}
              </Text>
            </LinearGradient>

            <View style={[S.goalPreview, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <LinearGradient colors={goal.gradientColors} style={S.goalEmoji} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Text style={{ fontSize: 22 }}>{goal.emoji}</Text>
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={[S.goalPreviewTitle, { color: colors.foreground }]}>{goalTitle}</Text>
                <Text style={[S.goalPreviewSub, { color: colors.mutedForeground }]}>
                  {isSolo ? `${questions.length} quick questions` : "Shared brainstorm session"}
                </Text>
              </View>
            </View>

            <Pressable style={S.primaryBtn} onPress={startPlanning}>
              <LinearGradient colors={colors.gradient} style={S.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name={isSolo ? "sparkles" : "people"} size={18} color="#fff" />
                <Text style={S.btnText}>{isSolo ? "Build My Plan" : "Build It Together"}</Text>
              </LinearGradient>
            </Pressable>

            <Pressable onPress={skipPlanning} style={S.skipLink}>
              <Text style={[S.skipText, { color: colors.mutedForeground }]}>I'll do it myself</Text>
            </Pressable>
          </View>
        )}

        {/* ── SOLO QUESTIONS ────────────────────────────────────────────────── */}
        {phase === "solo-questions" && (
          <View style={S.phaseWrap}>
            <View style={[S.qProgress, { backgroundColor: colors.border + "40" }]}>
              <View style={[S.qProgressFill, { backgroundColor: colors.primary, width: `${((currentQ + 1) / questions.length) * 100}%` as any }]} />
            </View>
            <Text style={[S.qCounter, { color: colors.mutedForeground }]}>
              Question {currentQ + 1} of {questions.length}
            </Text>

            <View style={[S.questionBubble, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <View style={[S.coachAvatar, { backgroundColor: colors.primary + "15" }]}>
                <Text style={{ fontSize: 20 }}>🤖</Text>
              </View>
              <Text style={[S.questionText, { color: colors.foreground }]}>{questions[currentQ]}</Text>
            </View>

            {/* Previous answers */}
            {answers.length > 0 && (
              <View style={{ gap: 8 }}>
                {answers.map((ans, i) => (
                  <View key={i} style={[S.prevAnswer, { backgroundColor: colors.primary + "0C", borderColor: colors.primary + "25" }]}>
                    <Text style={[S.prevQ, { color: colors.mutedForeground }]}>{questions[i]}</Text>
                    <Text style={[S.prevA, { color: colors.foreground }]}>{ans}</Text>
                  </View>
                ))}
              </View>
            )}

            <TextInput
              style={[S.answerInput, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border + "60" }]}
              placeholder="Type your answer..."
              placeholderTextColor={colors.mutedForeground}
              value={currentAns}
              onChangeText={setCurrentAns}
              multiline
              autoFocus
            />

            {error ? (
              <View style={[S.errorBox, { backgroundColor: "#EF444415", borderColor: "#EF444440" }]}>
                <Ionicons name="alert-circle-outline" size={15} color="#EF4444" />
                <Text style={{ fontSize: 13, color: "#EF4444", flex: 1 }}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              style={[S.primaryBtn, !currentAns.trim() && { opacity: 0.45 }]}
              onPress={currentAns.trim() ? submitAnswer : undefined}
            >
              <LinearGradient colors={colors.gradient} style={S.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={S.btnText}>{currentQ + 1 < questions.length ? "Next Question" : "Generate My Plan"}</Text>
                <Ionicons name={currentQ + 1 < questions.length ? "arrow-forward" : "sparkles"} size={16} color="#fff" />
              </LinearGradient>
            </Pressable>

            <Pressable onPress={skipPlanning} style={S.skipLink}>
              <Text style={[S.skipText, { color: colors.mutedForeground }]}>Skip planning</Text>
            </Pressable>
          </View>
        )}

        {/* ── COUPLE BRAINSTORM ─────────────────────────────────────────────── */}
        {phase === "couple-brainstorm" && (
          <View style={S.phaseWrap}>
            <Text style={[S.brainstormTitle, { color: colors.foreground }]}>Build This Together</Text>
            <Text style={[S.brainstormSub, { color: colors.mutedForeground }]}>
              Share your ideas for how to accomplish this goal. Your AI coach will combine them into a shared plan.
            </Text>

            {/* P1 section */}
            <View style={[S.partnerSection, { backgroundColor: colors.card, borderColor: colors.primary + "30" }]}>
              <View style={S.partnerHeader}>
                <LinearGradient colors={colors.gradient} style={S.partnerAvatar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>{p1Name.charAt(0)}</Text>
                </LinearGradient>
                <Text style={[S.partnerName, { color: colors.foreground }]}>{p1Name}'s Ideas</Text>
              </View>

              <View style={S.ideaInputRow}>
                <TextInput
                  style={[S.ideaInput, { backgroundColor: colors.surface ?? colors.background, color: colors.foreground, borderColor: colors.border + "60" }]}
                  placeholder="Add an idea..."
                  placeholderTextColor={colors.mutedForeground}
                  value={p1Input}
                  onChangeText={setP1Input}
                  returnKeyType="done"
                  onSubmitEditing={addP1Idea}
                />
                <Pressable style={[S.addIdeaBtn, { backgroundColor: colors.primary }]} onPress={addP1Idea}>
                  <Ionicons name="add" size={20} color="#fff" />
                </Pressable>
              </View>

              {p1Ideas.map((idea, i) => (
                <View key={i} style={[S.ideaChip, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }]}>
                  <Text style={[S.ideaText, { color: colors.foreground, flex: 1 }]}>{idea}</Text>
                  <Pressable onPress={() => removeP1Idea(i)}>
                    <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              ))}

              {p1Ideas.length === 0 && (
                <Text style={[S.emptyIdeas, { color: colors.mutedForeground }]}>No ideas yet — add one above</Text>
              )}
            </View>

            {/* P2 section */}
            <View style={[S.partnerSection, { backgroundColor: colors.card, borderColor: "#F0427A30" }]}>
              <View style={S.partnerHeader}>
                <LinearGradient colors={["#F0427A", "#8B5CF6"]} style={S.partnerAvatar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>{p2Name.charAt(0)}</Text>
                </LinearGradient>
                <Text style={[S.partnerName, { color: colors.foreground }]}>{p2Name}'s Ideas</Text>
              </View>

              <View style={S.ideaInputRow}>
                <TextInput
                  style={[S.ideaInput, { backgroundColor: colors.surface ?? colors.background, color: colors.foreground, borderColor: colors.border + "60" }]}
                  placeholder="Add an idea..."
                  placeholderTextColor={colors.mutedForeground}
                  value={p2Input}
                  onChangeText={setP2Input}
                  returnKeyType="done"
                  onSubmitEditing={addP2Idea}
                />
                <Pressable style={[S.addIdeaBtn, { backgroundColor: "#F0427A" }]} onPress={addP2Idea}>
                  <Ionicons name="add" size={20} color="#fff" />
                </Pressable>
              </View>

              {p2Ideas.map((idea, i) => (
                <View key={i} style={[S.ideaChip, { backgroundColor: "#F0427A12", borderColor: "#F0427A30" }]}>
                  <Text style={[S.ideaText, { color: colors.foreground, flex: 1 }]}>{idea}</Text>
                  <Pressable onPress={() => removeP2Idea(i)}>
                    <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              ))}

              {p2Ideas.length === 0 && (
                <Text style={[S.emptyIdeas, { color: colors.mutedForeground }]}>No ideas yet — add one above</Text>
              )}
            </View>

            {error ? (
              <View style={[S.errorBox, { backgroundColor: "#EF444415", borderColor: "#EF444440" }]}>
                <Ionicons name="alert-circle-outline" size={15} color="#EF4444" />
                <Text style={{ fontSize: 13, color: "#EF4444", flex: 1 }}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              style={[S.primaryBtn, (p1Ideas.length === 0 && p2Ideas.length === 0) && { opacity: 0.45 }]}
              onPress={generateCouple}
            >
              <LinearGradient colors={colors.gradient} style={S.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={S.btnText}>Generate Our Plan</Text>
                <Ionicons name="sparkles" size={16} color="#fff" />
              </LinearGradient>
            </Pressable>

            <Pressable onPress={skipPlanning} style={S.skipLink}>
              <Text style={[S.skipText, { color: colors.mutedForeground }]}>Skip planning</Text>
            </Pressable>
          </View>
        )}

        {/* ── GENERATING ────────────────────────────────────────────────────── */}
        {phase === "generating" && (
          <View style={[S.center, { flex: 1, minHeight: 400 }]}>
            <LinearGradient colors={colors.gradient} style={S.loadingCircle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Text style={{ fontSize: 36 }}>🤖</Text>
            </LinearGradient>
            <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 24 }} />
            <Text style={[S.loadingTitle, { color: colors.foreground }]}>Building your plan...</Text>
            <Text style={[S.loadingSub, { color: colors.mutedForeground }]}>
              {isSolo ? "Your AI coach is crafting a personalized plan." : "Your AI coach is combining both of your ideas."}
            </Text>
          </View>
        )}

        {/* ── PLAN ──────────────────────────────────────────────────────────── */}
        {phase === "plan" && plan && (
          <View style={S.phaseWrap}>
            <LinearGradient colors={colors.gradient} style={S.planHero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Text style={{ fontSize: 36 }}>✨</Text>
              <Text style={S.planHeroTitle}>Your Plan is Ready!</Text>
              <Text style={S.planHeroSub}>{plan.summary}</Text>
            </LinearGradient>

            {/* Action Steps */}
            <View style={[S.planSection, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <View style={S.planSectionHeader}>
                <View style={[S.planSectionIcon, { backgroundColor: colors.primary + "15" }]}>
                  <Ionicons name="list" size={16} color={colors.primary} />
                </View>
                <Text style={[S.planSectionTitle, { color: colors.foreground }]}>Action Steps</Text>
              </View>
              <View style={{ gap: 10 }}>
                {plan.steps.map((step, i) => (
                  <View key={i} style={S.planItem}>
                    <LinearGradient colors={colors.gradient} style={S.stepNum} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                      <Text style={S.stepNumText}>{i + 1}</Text>
                    </LinearGradient>
                    <Text style={[S.planItemText, { color: colors.foreground }]}>{step}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Milestones */}
            <View style={[S.planSection, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <View style={S.planSectionHeader}>
                <View style={[S.planSectionIcon, { backgroundColor: "#F59E0B15" }]}>
                  <Ionicons name="trophy" size={16} color="#F59E0B" />
                </View>
                <Text style={[S.planSectionTitle, { color: colors.foreground }]}>Milestones</Text>
              </View>
              <View style={{ gap: 10 }}>
                {plan.milestones.map((ms, i) => (
                  <View key={i} style={S.planItem}>
                    <View style={[S.msDot, { backgroundColor: "#F59E0B" }]} />
                    <Text style={[S.planItemText, { color: colors.foreground }]}>{ms}</Text>
                  </View>
                ))}
              </View>
            </View>

            <Pressable style={S.primaryBtn} onPress={() => router.back()}>
              <LinearGradient colors={colors.gradient} style={S.btnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="checkmark-circle" size={18} color="#fff" />
                <Text style={S.btnText}>Start Working the Plan</Text>
              </LinearGradient>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const S = StyleSheet.create({
  center:         { flex: 1, alignItems: "center", justifyContent: "center" },
  header:         { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  backBtn:        { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  headerTitle:    { fontSize: 17, fontWeight: "800" },
  headerSub:      { fontSize: 12, marginTop: 1 },
  phaseWrap:      { gap: 16 },
  // Offer phase
  heroCard:       { borderRadius: 24, padding: 28, alignItems: "center", gap: 10 },
  heroTitle:      { fontSize: 24, fontWeight: "900", color: "#fff" },
  heroSub:        { fontSize: 14, color: "rgba(255,255,255,0.85)", textAlign: "center", lineHeight: 20 },
  goalPreview:    { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 18, padding: 16, borderWidth: 1 },
  goalEmoji:      { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  goalPreviewTitle:{ fontSize: 16, fontWeight: "700" },
  goalPreviewSub: { fontSize: 12, marginTop: 3 },
  // Questions
  qProgress:      { height: 4, borderRadius: 2, marginBottom: 4 },
  qProgressFill:  { height: 4, borderRadius: 2 },
  qCounter:       { fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  questionBubble: { flexDirection: "row", alignItems: "flex-start", gap: 12, borderRadius: 18, padding: 16, borderWidth: 1 },
  coachAvatar:    { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  questionText:   { fontSize: 16, fontWeight: "700", flex: 1, lineHeight: 22 },
  prevAnswer:     { borderRadius: 12, padding: 12, borderWidth: 1 },
  prevQ:          { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 4 },
  prevA:          { fontSize: 14, fontWeight: "600" },
  answerInput:    { borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1, minHeight: 80, textAlignVertical: "top" },
  errorBox:       { flexDirection: "row", gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, alignItems: "flex-start" },
  // Brainstorm
  brainstormTitle:{ fontSize: 24, fontWeight: "900", letterSpacing: -0.5 },
  brainstormSub:  { fontSize: 14, lineHeight: 20, marginTop: -8 },
  partnerSection: { borderRadius: 18, padding: 16, borderWidth: 1, gap: 10 },
  partnerHeader:  { flexDirection: "row", alignItems: "center", gap: 10 },
  partnerAvatar:  { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  partnerName:    { fontSize: 15, fontWeight: "800" },
  ideaInputRow:   { flexDirection: "row", gap: 8 },
  ideaInput:      { flex: 1, borderRadius: 12, padding: 12, fontSize: 14, borderWidth: 1 },
  addIdeaBtn:     { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  ideaChip:       { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, padding: 10, borderWidth: 1 },
  ideaText:       { fontSize: 14 },
  emptyIdeas:     { fontSize: 13, fontStyle: "italic" },
  // Generating
  loadingCircle:  { width: 100, height: 100, borderRadius: 50, alignItems: "center", justifyContent: "center" },
  loadingTitle:   { fontSize: 20, fontWeight: "800", marginTop: 16 },
  loadingSub:     { fontSize: 14, textAlign: "center", marginTop: 8, lineHeight: 20 },
  // Plan
  planHero:       { borderRadius: 24, padding: 24, alignItems: "center", gap: 8 },
  planHeroTitle:  { fontSize: 22, fontWeight: "900", color: "#fff" },
  planHeroSub:    { fontSize: 13, color: "rgba(255,255,255,0.85)", textAlign: "center", lineHeight: 19 },
  planSection:    { borderRadius: 18, padding: 16, borderWidth: 1, gap: 12 },
  planSectionHeader:{ flexDirection: "row", alignItems: "center", gap: 10 },
  planSectionIcon:{ width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  planSectionTitle:{ fontSize: 15, fontWeight: "800" },
  planItem:       { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  stepNum:        { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  stepNumText:    { fontSize: 12, fontWeight: "900", color: "#fff" },
  msDot:          { width: 10, height: 10, borderRadius: 5, marginTop: 5, flexShrink: 0 },
  planItemText:   { fontSize: 14, lineHeight: 20, flex: 1 },
  // Common
  primaryBtn:     { borderRadius: 16, overflow: "hidden" },
  btnGrad:        { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, paddingHorizontal: 24 },
  btnText:        { fontSize: 16, fontWeight: "700", color: "#fff" },
  skipLink:       { alignItems: "center", paddingVertical: 4 },
  skipText:       { fontSize: 13, fontWeight: "600", textDecorationLine: "underline" },
});

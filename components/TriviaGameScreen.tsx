import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Dimensions, Modal, Pressable,
  ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  Challenge, TriviaAnswer, TriviaDifficulty, TriviaSessionResult, useChallenges,
} from "../context/ChallengesContext";
import { TriviaQuestion, getTriviaQuestionsByIds, pickTriviaQuestions } from "../constants/triviaQuestions";
import { useTheme, FullThemeColors } from "../context/ThemeContext";

const { width: SW } = Dimensions.get("window");
const ANSWER_DELAY_MS = 1100;
const OPTION_LETTERS = ["A", "B", "C", "D"];

const DIFFICULTY_META: Record<TriviaDifficulty, { label: string; color: string }> = {
  easy:   { label: "Easy",   color: "#22C55E" },
  medium: { label: "Medium", color: "#F59E0B" },
  hard:   { label: "Hard",   color: "#EF4444" },
};

type Phase = "intro" | "countdown" | "playing" | "submitting" | "results";

// ── Public modal wrapper ──────────────────────────────────────────────────────

interface Props {
  visible:     boolean;
  challenge:   Challenge | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  onClose:     () => void;
  // Fired once, right after this player's session is successfully submitted —
  // distinct from onClose, which also fires when backing out before playing.
  onSessionSubmitted?: () => void;
  // When true, skips the "intro" phase entirely and drops straight into
  // Question 1 — used when launching directly from "Begin Challenge" so there
  // is never a second confirmation after the user has already committed to play.
  autoStart?: boolean;
}

export function TriviaGameScreen({ visible, challenge, myCode, myName, partnerName, onClose, onSessionSubmitted, autoStart }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      {challenge && (
        <TriviaGameContent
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

// ── Inner content (hooks live here, always mounted fresh per challenge) ────────

interface ContentProps {
  challenge:   Challenge;
  myCode:      string;
  myName:      string;
  partnerName: string;
  onClose:     () => void;
  onSessionSubmitted?: () => void;
  autoStart?: boolean;
}

function TriviaGameContent({
  challenge, myCode, myName, partnerName, onClose, onSessionSubmitted, autoStart,
}: ContentProps) {
  const { colors } = useTheme();
  const insets     = useSafeAreaInsets();
  const { submitTriviaSession, saveTriviaProgress } = useChallenges();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const difficulty = challenge.triviaDifficulty ?? "easy";
  const diffMeta   = DIFFICULTY_META[difficulty];

  // Fixed set chosen at send time; fall back to a fresh random pick if the
  // challenge predates that field so the screen still works standalone.
  const questions = useMemo<TriviaQuestion[]>(() => {
    if (challenge.triviaQuestionIds?.length) return getTriviaQuestionsByIds(challenge.triviaQuestionIds);
    return pickTriviaQuestions(difficulty, Math.max(1, challenge.total || 10));
  }, [challenge.id]);

  const existingSession = challenge.triviaSessions?.[myCode] ?? null;
  const shouldAutoStart = !!autoStart && !existingSession;

  // Isolated in-progress state saved for THIS player. Read ONCE at mount so a
  // resume (app restart, or reopening after the partner joins) restores my own
  // answers/index — and so a later Firestore update (e.g. the partner
  // accepting) can never clobber my live progress mid-game.
  const savedProgress = existingSession ? null : (challenge.triviaProgress?.[myCode] ?? null);
  const isResuming = !!savedProgress && (savedProgress.answers.length > 0 || savedProgress.currentQuestionIndex > 0);
  const resumeIndex = savedProgress ? Math.min(savedProgress.currentQuestionIndex, Math.max(0, (challenge.triviaQuestionIds?.length ?? challenge.total ?? 10) - 1)) : 0;

  const [phase,    setPhase]    = useState<Phase>(
    existingSession ? "results"
    : isResuming    ? "playing"
    : shouldAutoStart ? "countdown"
    : "intro",
  );
  const [countNum, setCountNum] = useState<3 | 2 | 1 | 0>(3);
  const [qIndex,   setQIndex]   = useState(isResuming ? resumeIndex : 0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers,  setAnswers]  = useState<TriviaAnswer[]>(isResuming ? (savedProgress?.answers ?? []) : []);
  const [mySession, setMySession] = useState<TriviaSessionResult | null>(existingSession);
  const startedAtRef = useRef(0);

  const question = questions[qIndex];
  const correctSoFar = answers.filter(a => a.correct).length;

  // ── Progress bar ─────────────────────────────────────────────────────────────
  const progressAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: questions.length > 0 ? qIndex / questions.length : 0,
      duration: 350, useNativeDriver: false,
    }).start();
  }, [qIndex, questions.length]);
  const progressWidth = progressAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });

  // ── Option press feedback ────────────────────────────────────────────────────
  const cardOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    cardOpacity.setValue(0);
    Animated.timing(cardOpacity, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [qIndex]);

  // ── Countdown: launched straight off "Begin Challenge" — no second confirmation,
  // just a quick 3-2-1-GO before Question 1, like opening a game rather than a form.
  // (A short battle sound effect was intentionally left out — there's no audio
  // playback in this app yet, and the spec marks the sound as optional.)
  const countScale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (phase !== "countdown") return;
    const tickIn = (n: 3 | 2 | 1 | 0) => {
      setCountNum(n);
      try { Haptics.impactAsync(n === 0 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light); } catch {}
      countScale.setValue(0.6);
      Animated.spring(countScale, { toValue: 1, speed: 20, bounciness: 10, useNativeDriver: true }).start();
    };
    tickIn(3);
    const timers = [
      setTimeout(() => tickIn(2), 650),
      setTimeout(() => tickIn(1), 1300),
      setTimeout(() => tickIn(0), 1950),
      setTimeout(() => {
        startedAtRef.current = Date.now();
        setPhase("playing");
      }, 2500),
    ];
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  // Smooth scale/fade card-in the moment Question 1 (or any autoStart entry) appears.
  const entranceAnim = useRef(new Animated.Value(shouldAutoStart ? 0 : 1)).current;
  useEffect(() => {
    if (phase !== "playing" || !shouldAutoStart) return;
    entranceAnim.setValue(0);
    Animated.spring(entranceAnim, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }).start();
  }, [phase]);

  const beginGame = () => {
    setQIndex(0); setSelected(null); setAnswers([]);
    startedAtRef.current = Date.now();
    setPhase("playing");
  };

  const finishGame = async (finalAnswers: TriviaAnswer[]) => {
    const session: TriviaSessionResult = {
      correctCount: finalAnswers.filter(a => a.correct).length,
      totalMs:      Date.now() - startedAtRef.current,
      completedAt:  new Date().toISOString(),
      answers:      finalAnswers,
    };
    setPhase("submitting");
    await submitTriviaSession(challenge.id, myCode, session).catch(() => {});
    setMySession(session);
    setPhase("results");
    onSessionSubmitted?.();
  };

  // Resume housekeeping (runs once): start the timer for a resumed game, and if
  // every question was already answered but the final submit never landed
  // (e.g. app closed mid-submit), finish now instead of re-asking.
  useEffect(() => {
    if (existingSession || !isResuming) return;
    startedAtRef.current = Date.now();
    if ((savedProgress?.answers.length ?? 0) >= questions.length && questions.length > 0) {
      finishGame(savedProgress!.answers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectAnswer = (choiceIndex: number) => {
    if (selected !== null || !question) return;
    const correct = choiceIndex === question.correctIndex;
    setSelected(choiceIndex);
    try {
      Haptics.notificationAsync(
        correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      );
    } catch {}
    const newAnswers = [...answers, { questionId: question.id, choiceIndex, correct }];
    setAnswers(newAnswers);
    // Persist my own progress immediately (isolated per player) so it survives
    // an app restart and the partner joining — resume index = answers logged.
    saveTriviaProgress(challenge.id, myCode, newAnswers.length, newAnswers).catch(() => {});
    setTimeout(() => {
      if (qIndex + 1 < questions.length) {
        setQIndex(i => i + 1);
        setSelected(null);
      } else {
        finishGame(newAnswers);
      }
    }, ANSWER_DELAY_MS);
  };

  // Consecutive correct answers, most recent first — resets on any miss
  const currentStreak = useMemo(() => {
    let streak = 0;
    for (let i = answers.length - 1; i >= 0; i--) {
      if (!answers[i].correct) break;
      streak++;
    }
    return streak;
  }, [answers]);

  const lastAnswerCorrect = selected !== null && question ? selected === question.correctIndex : null;

  // ── Partner comparison (available once both sessions exist in Firestore) ─────
  const partnerCode    = Object.keys(challenge.triviaSessions ?? {}).find(code => code !== myCode);
  const partnerSession = partnerCode ? challenge.triviaSessions?.[partnerCode] : undefined;
  const bothDone = !!mySession && !!partnerSession;

  let resultBanner: { text: string; color: string } | null = null;
  if (bothDone && mySession) {
    if (mySession.correctCount === partnerSession!.correctCount) {
      resultBanner = { text: "⚔️  It's a tie!", color: colors.mutedForeground };
    } else if (mySession.correctCount > partnerSession!.correctCount) {
      resultBanner = { text: `🏆  You won!`, color: "#22C55E" };
    } else {
      resultBanner = { text: `😅  ${partnerName} takes it`, color: "#EF4444" };
    }
  }

  const resultLine = useMemo(() => {
    if (!mySession || questions.length === 0) return "";
    const pct = mySession.correctCount / questions.length;
    if (pct === 1)   return "Perfect run! 🎉";
    if (pct >= 0.7)  return "Great job! 🙌";
    if (pct >= 0.5)  return "Nice effort!";
    return "Room to grow — try again next time!";
  }, [mySession, questions.length]);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ── Nav ── */}
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>
          {challenge.title || "Bible Trivia"}
        </Text>
        <View style={[S.diffBadge, { backgroundColor: diffMeta.color + "18", borderColor: diffMeta.color + "35" }]}>
          <Text style={[S.diffBadgeTxt, { color: diffMeta.color }]}>{diffMeta.label}</Text>
        </View>
      </View>

      {/* ── COUNTDOWN: 3-2-1-GO before Question 1 ── */}
      {phase === "countdown" && (
        <View style={S.centerWrap}>
          <Animated.Text style={[S.countdownNum, { color: countNum === 0 ? "#22C55E" : colors.foreground, transform: [{ scale: countScale }] }]}>
            {countNum === 0 ? "GO!" : countNum}
          </Animated.Text>
        </View>
      )}

      {/* ── INTRO ── */}
      {phase === "intro" && (
        <View style={S.centerWrap}>
          <Text style={{ fontSize: 64 }}>🧠</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>Bible Trivia</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground }]}>
            {questions.length} questions · {diffMeta.label} difficulty
          </Text>
          <Text style={[S.introBody, { color: colors.mutedForeground }]}>
            Answer every question — your final score is locked in and compared
            against {partnerName}'s once they've played too.
          </Text>
          <Pressable style={S.primaryBtnWrap} onPress={beginGame}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>Begin</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {/* ── PLAYING ── */}
      {phase === "playing" && question && (
        <Animated.View style={{
          flex: 1,
          opacity: entranceAnim,
          transform: [{ scale: entranceAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
        }}>
          <View style={S.progressRow}>
            <View style={[S.progressTrack, { backgroundColor: colors.border + "30" }]}>
              <Animated.View style={[S.progressFill, { width: progressWidth, backgroundColor: diffMeta.color }]} />
            </View>
            <Text style={[S.progressText, { color: colors.mutedForeground }]}>
              Question {qIndex + 1} of {questions.length}
            </Text>

            {/* Both players' scores, at a glance */}
            <View style={[S.scoreboardRow, { borderColor: colors.border + "35", backgroundColor: colors.card }]}>
              <View style={S.scoreboardPlayer}>
                <Text style={[S.scoreboardName, { color: colors.mutedForeground }]} numberOfLines={1}>{myName}</Text>
                <Text style={[S.scoreboardVal, { color: colors.primary }]}>{correctSoFar}</Text>
              </View>
              <Text style={[S.scoreboardVs, { color: colors.mutedForeground }]}>VS</Text>
              <View style={S.scoreboardPlayer}>
                <Text style={[S.scoreboardName, { color: colors.mutedForeground }]} numberOfLines={1}>{partnerName}</Text>
                <Text style={[S.scoreboardVal, { color: colors.foreground }]}>{partnerSession ? partnerSession.correctCount : "—"}</Text>
              </View>
            </View>
            {(currentStreak >= 2 || lastAnswerCorrect !== null) && (
              <View style={S.liveFeedbackRow}>
                {currentStreak >= 2 && (
                  <View style={[S.streakChip, { backgroundColor: "#F59E0B14", borderColor: "#F59E0B35" }]}>
                    <Text style={S.streakEmoji}>🔥</Text>
                    <Text style={[S.streakText, { color: "#F59E0B" }]}>{currentStreak} in a row</Text>
                  </View>
                )}
                {lastAnswerCorrect !== null && (
                  <View style={[
                    S.lastAnswerChip,
                    lastAnswerCorrect
                      ? { backgroundColor: "#22C55E14", borderColor: "#22C55E35" }
                      : { backgroundColor: "#EF444414", borderColor: "#EF444435" },
                  ]}>
                    <Ionicons name={lastAnswerCorrect ? "checkmark-circle" : "close-circle"} size={13} color={lastAnswerCorrect ? "#22C55E" : "#EF4444"} />
                    <Text style={[S.lastAnswerText, { color: lastAnswerCorrect ? "#22C55E" : "#EF4444" }]}>
                      {lastAnswerCorrect ? "Correct!" : "Incorrect"}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.scroll}>
            <Animated.View style={{ opacity: cardOpacity, gap: 14 }}>
              <View style={[S.questionCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                <Text style={[S.questionText, { color: colors.foreground }]}>{question.question}</Text>
              </View>

              <View style={{ gap: 10 }}>
                {question.options.map((opt, i) => {
                  const isSelected = selected === i;
                  const isCorrectOpt = i === question.correctIndex;
                  const revealed = selected !== null;
                  let bg = colors.card;
                  let border = colors.border + "40";
                  let textColor = colors.foreground;
                  if (revealed && isCorrectOpt) {
                    bg = "#22C55E14"; border = "#22C55E60"; textColor = "#22C55E";
                  } else if (revealed && isSelected && !isCorrectOpt) {
                    bg = "#EF444414"; border = "#EF444460"; textColor = "#EF4444";
                  } else if (revealed) {
                    bg = colors.card; border = colors.border + "25";
                  }
                  return (
                    <Pressable
                      key={i}
                      disabled={revealed}
                      onPress={() => selectAnswer(i)}
                      style={[S.optionRow, { backgroundColor: bg, borderColor: border, opacity: revealed && !isSelected && !isCorrectOpt ? 0.55 : 1 }]}
                    >
                      <View style={[S.optionLetter, { borderColor: textColor + "50" }]}>
                        <Text style={[S.optionLetterTxt, { color: textColor }]}>{OPTION_LETTERS[i]}</Text>
                      </View>
                      <Text style={[S.optionText, { color: textColor }]}>{opt}</Text>
                      {revealed && isCorrectOpt && <Ionicons name="checkmark-circle" size={20} color="#22C55E" />}
                      {revealed && isSelected && !isCorrectOpt && <Ionicons name="close-circle" size={20} color="#EF4444" />}
                    </Pressable>
                  );
                })}
              </View>

              {selected !== null && (
                <View style={[S.explainCard, { backgroundColor: colors.primary + "0F", borderColor: colors.primary + "30" }]}>
                  <Text style={[S.explainText, { color: colors.mutedForeground }]}>{question.explanation}</Text>
                </View>
              )}
            </Animated.View>
          </ScrollView>
        </Animated.View>
      )}

      {/* ── SUBMITTING ── */}
      {phase === "submitting" && (
        <View style={S.centerWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[S.introSub, { color: colors.mutedForeground, marginTop: 16 }]}>Saving your score...</Text>
        </View>
      )}

      {/* ── RESULTS ── */}
      {phase === "results" && mySession && (
        <View style={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>{bothDone ? (resultBanner?.color === "#22C55E" ? "🏆" : "🧠") : "🧠"}</Text>
          <Text style={[S.scoreBig, { color: colors.foreground }]}>
            {mySession.correctCount}/{questions.length}
          </Text>
          <Text style={[S.introSub, { color: colors.mutedForeground }]}>{resultLine}</Text>

          {bothDone ? (
            <View style={[S.compareCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <View style={S.compareRow}>
                <View style={S.compareCol}>
                  <Text style={[S.compareName, { color: colors.foreground }]}>{myName}</Text>
                  <Text style={[S.compareScore, { color: colors.primary }]}>{mySession.correctCount}</Text>
                </View>
                <Text style={[S.compareVs, { color: colors.mutedForeground }]}>VS</Text>
                <View style={S.compareCol}>
                  <Text style={[S.compareName, { color: colors.foreground }]}>{partnerName}</Text>
                  <Text style={[S.compareScore, { color: colors.primary }]}>{partnerSession!.correctCount}</Text>
                </View>
              </View>
              {resultBanner && (
                <View style={[S.resultBanner, { backgroundColor: resultBanner.color + "14", borderColor: resultBanner.color + "35" }]}>
                  <Text style={[S.resultBannerTxt, { color: resultBanner.color }]}>{resultBanner.text}</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={[S.waitingBadge, { backgroundColor: "#F59E0B14", borderColor: "#F59E0B35" }]}>
              <Ionicons name="hourglass-outline" size={15} color="#F59E0B" />
              <Text style={[S.waitingTxt, { color: "#F59E0B" }]}>Waiting for {partnerName} to play</Text>
            </View>
          )}

          <Pressable style={S.primaryBtnWrap} onPress={onClose}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>Done</Text>
            </LinearGradient>
          </Pressable>
        </View>
      )}
    </View>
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
  diffBadge:    { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  diffBadgeTxt: { fontSize: 11, fontWeight: "800", letterSpacing: 0.3 },

  centerWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 10 },
  introTitle: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5, marginTop: 4 },
  countdownNum: { fontSize: 96, fontWeight: "900", letterSpacing: -2 },
  introSub:   { fontSize: 14, fontWeight: "600", textAlign: "center" },
  introBody:  { fontSize: 13, lineHeight: 20, textAlign: "center", marginTop: 6, marginBottom: 10 },

  primaryBtnWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 16 },
  primaryBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  primaryBtnTxt:  { fontSize: 16, fontWeight: "800", color: "#fff" },

  progressRow: { paddingHorizontal: 20, paddingTop: 16, gap: 10 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill:  { height: 6, borderRadius: 3 },
  progressText: { fontSize: 12, fontWeight: "700" },

  scoreboardRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderRadius: 14, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 14,
  },
  scoreboardPlayer: { flex: 1, alignItems: "center", gap: 2 },
  scoreboardName:   { fontSize: 11, fontWeight: "700" },
  scoreboardVal:    { fontSize: 20, fontWeight: "900" },
  scoreboardVs:     { fontSize: 11, fontWeight: "800", letterSpacing: 0.5, paddingHorizontal: 10 },

  liveFeedbackRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  streakChip: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 10, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  streakEmoji: { fontSize: 12 },
  streakText:  { fontSize: 12, fontWeight: "800" },
  lastAnswerChip: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 10, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  lastAnswerText: { fontSize: 12, fontWeight: "800" },

  scroll: { padding: 20, paddingBottom: 48 },

  questionCard: {
    borderRadius: 20, borderWidth: 1, padding: 22,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3,
  },
  questionText: { fontSize: 19, fontWeight: "700", lineHeight: 26 },

  optionRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderRadius: 14, borderWidth: 1, padding: 14,
  },
  optionLetter: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 1.5,
    alignItems: "center", justifyContent: "center",
  },
  optionLetterTxt: { fontSize: 12, fontWeight: "800" },
  optionText: { flex: 1, fontSize: 15, fontWeight: "600", lineHeight: 20 },

  explainCard: { borderRadius: 14, borderWidth: 1, padding: 14 },
  explainText: { fontSize: 13, lineHeight: 19 },

  scoreBig: { fontSize: 56, fontWeight: "900", letterSpacing: -2 },

  compareCard: { width: "100%", borderRadius: 20, borderWidth: 1, padding: 20, gap: 14, marginTop: 8 },
  compareRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-around" },
  compareCol: { alignItems: "center", gap: 6 },
  compareName: { fontSize: 13, fontWeight: "700" },
  compareScore: { fontSize: 32, fontWeight: "900" },
  compareVs: { fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  resultBanner: { borderRadius: 12, borderWidth: 1, paddingVertical: 10, alignItems: "center" },
  resultBannerTxt: { fontSize: 14, fontWeight: "800" },

  waitingBadge: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, marginTop: 8,
  },
  waitingTxt: { fontSize: 13, fontWeight: "700" },
});

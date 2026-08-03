import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, Animated, ActivityIndicator, ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { GameArtwork } from "../components/play/GameArtwork";
import { Confetti } from "../components/multiplayer/Confetti";
import { GameRulesButton } from "../components/GameRulesButton";
import { GAME_RULES } from "../constants/gameRules";
import { getGameById } from "../constants/playGames";
import {
  getPartnerQuizQuestion, renderQuizText, discussionForRound,
  PARTNER_QUIZ_CATEGORY_LABEL,
} from "../constants/partnerQuizQuestions";
import {
  PARTNER_QUIZ_COLLECTION, PQ_TOTAL_QUESTIONS,
  findOrCreatePartnerQuizMatch, listenActivePartnerQuizMatch, usePartnerQuizMatch,
  submitPartnerAnswer, bothAnswered, advancePartnerQuiz,
  pqEndView, isPartnerQuizOver, requestPlayAgainPartnerQuiz,
  subjectForRound, guesserForRound, outcomeForRound, computeResults,
} from "../lib/partnerQuiz";
import { useMatchPresence, isPresent } from "../lib/matchPresence";

const ACCENT  = getGameById("know-your-partner")?.accent ?? "#FF4FA3";
const ACCENT2 = "#B98BF8";

const haptic = (t: "light" | "select" | "success" | "warn" = "light") => {
  try {
    if (t === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else if (t === "warn") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    else if (t === "select") Haptics.selectionAsync().catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } catch {}
};

export default function PartnerQuizScreen() {
  const { colors, darkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const S = useMemo(() => makeStyles(colors, darkMode), [colors, darkMode]);
  const { user, partner, coupleId } = useUser();

  const myCode = user?.inviteCode ?? null;
  const partnerCode = partner?.inviteCode ?? null;
  const myName = user?.name ?? "You";
  const partnerName = partner?.name ?? "Partner";

  const params = useLocalSearchParams<{ matchId?: string }>();
  const [matchId, setMatchId] = useState<string | null>(params.matchId ?? null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // LOCAL (per-device) gate into the results screen — never written to Firestore,
  // so one player tapping "See Results" never moves the other into results.
  const [viewedResults, setViewedResults] = useState(false);

  const { match } = usePartnerQuizMatch(matchId);
  useMatchPresence(PARTNER_QUIZ_COLLECTION, matchId, myCode);

  // On the intro (no explicit match), LIVE-subscribe to the couple's active game
  // so the SECOND partner auto-joins the SAME match the instant the first creates
  // it — no tap, no duplicate. Unsubscribes as soon as we're in a match.
  useEffect(() => {
    if (matchId || !coupleId) return;
    const unsub = listenActivePartnerQuizMatch(coupleId, m => { if (m) setMatchId(m.id); });
    return () => unsub();
  }, [matchId, coupleId]);

  const startGame = async () => {
    if (starting) return;
    if (!coupleId || !myCode || !partnerCode) { setError("You need to be paired with your partner to play."); return; }
    setStarting(true); setError(null); haptic("light");
    try {
      // Race-safe: first tap creates the ONE shared match; a simultaneous second
      // tap JOINS it (serialized on the couple's shared pointer) — never a duplicate.
      const id = await findOrCreatePartnerQuizMatch(coupleId, [myCode, partnerCode], myCode);
      setMatchId(id);
    } catch {
      setError("Couldn't start the game. Please try again.");
    } finally {
      setStarting(false);
    }
  };

  const exit = () => { haptic("light"); router.back(); };

  // ── Phase routing ───────────────────────────────────────────────────────────
  const round = match?.index ?? 0;
  const q = match ? getPartnerQuizQuestion(match.questionIds[round]) : null;
  const iAmSubject = match && myCode ? subjectForRound(match.participants, round) === myCode : false;
  const myAnswered = !!(match && myCode && match.answers?.[round]?.[myCode] != null);
  const both = match ? bothAnswered(match, round) : false;

  // Game over is derived from the SHARED answer data (both answered the final
  // round) — NOT a shared "completed" status flag — so reaching the end never
  // writes a phase that would navigate both devices.
  const gameOver = !!(match && isPartnerQuizOver(match));
  // Advancing INTO results is LOCAL per player (viewedResults is device-only):
  // one player pressing "See Results" / "Play Again" never moves the other.
  const inPlayAgain = !!(match && myCode && (match.playAgainBy ?? []).includes(myCode));
  const endView = gameOver ? pqEndView({ viewedResults, inPlayAgain }) : null;

  // Reset the local gate whenever we're NOT at the end (fresh game after a
  // Play Again), so the next end-screen starts on the final reveal again.
  useEffect(() => { if (!gameOver) setViewedResults(false); }, [gameOver]);

  const phase: "intro" | "question" | "waiting" | "reveal" | "results" | "waiting_play_again" =
    !match ? "intro"
    : gameOver ? (endView === "reveal" ? "reveal" : (endView as "results" | "waiting_play_again"))
    : both ? "reveal"
    : myAnswered ? "waiting"
    : "question";

  const partnerOnline = isPresent(match?.presence, partnerCode);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {/* Header — heart-left brand mark + close (kept minimal, like the app) */}
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <View style={S.navBrand}>
          <Ionicons name="heart" size={18} color={ACCENT} />
          {(phase === "question" || phase === "waiting" || phase === "reveal") && (
            <Text style={[S.navTitle, { color: colors.mutedForeground }]}>Question {round + 1} of {match?.questionIds.length ?? PQ_TOTAL_QUESTIONS}</Text>
          )}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <GameRulesButton rules={GAME_RULES["know-your-partner"]} title="Know Your Partner" color={ACCENT} />
          <Pressable onPress={exit} hitSlop={12} style={[S.navClose, { backgroundColor: colors.foreground + (darkMode ? "16" : "0C") }]} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={20} color={colors.foreground} />
          </Pressable>
        </View>
      </View>

      {/* Slim progress bar during play */}
      {(phase === "question" || phase === "waiting" || phase === "reveal") && match && (
        <View style={[S.progressTrack, { backgroundColor: colors.border + "40" }]}>
          <View style={{ width: `${(round / match.questionIds.length) * 100}%`, height: "100%", borderRadius: 2, backgroundColor: ACCENT }} />
        </View>
      )}

      {phase === "intro" && (
        <Intro colors={colors} darkMode={darkMode} S={S} starting={starting} error={error} onStart={startGame} insetsBottom={insets.bottom} />
      )}

      {phase !== "intro" && !q && !gameOver && (
        <View style={S.center}><ActivityIndicator color={ACCENT} /></View>
      )}

      {(phase === "question" || phase === "waiting") && q && match && (
        <PlayRound
          key={`round-${round}`}
          colors={colors} darkMode={darkMode} S={S}
          question={q} round={round}
          iAmSubject={iAmSubject} subjectName={partnerName}
          waiting={phase === "waiting"} partnerOnline={partnerOnline} partnerName={partnerName}
          insetsBottom={insets.bottom}
          onLock={(optIdx) => { if (myCode) submitPartnerAnswer(match.id, round, myCode, optIdx); }}
        />
      )}

      {phase === "reveal" && q && match && (
        <Reveal
          key={`reveal-${round}`}
          colors={colors} darkMode={darkMode} S={S}
          match={match} round={round} question={q}
          myCode={myCode} myName={myName} partnerName={partnerName}
          insetsBottom={insets.bottom}
          onNext={() => {
            haptic("light");
            // FINAL round → "See Results" is a LOCAL move (this device only, no
            // shared write). Earlier rounds → shared advance to the next question.
            if (round >= match.questionIds.length - 1) setViewedResults(true);
            else advancePartnerQuiz(match.id, round);
          }}
        />
      )}

      {phase === "results" && match && (
        <Results
          colors={colors} darkMode={darkMode} S={S}
          match={match} insetsBottom={insets.bottom}
          onPlayAgain={() => { if (myCode) { haptic("light"); requestPlayAgainPartnerQuiz(match.id, myCode); } }}
          onReturn={exit}
        />
      )}

      {/* Play Again is a SHARED handshake: this player has opted in and is waiting
          for the partner. When both opt in, the match resets and both re-enter. */}
      {phase === "waiting_play_again" && match && (
        <View style={[S.center, { paddingBottom: insets.bottom + 24 }]}>
          <View style={[S.waitGlow, { backgroundColor: ACCENT + "1A" }]}>
            <Ionicons name="refresh" size={28} color={ACCENT} />
          </View>
          <Text style={[S.waitTitle, { color: colors.foreground }]}>Ready for another round</Text>
          <View style={S.waitRow}>
            <ActivityIndicator color={ACCENT} />
            <Text style={[S.waitHint, { color: colors.mutedForeground }]}>Waiting for {partnerName}…</Text>
          </View>
          <Pressable onPress={exit} hitSlop={8} style={{ marginTop: 22, paddingVertical: 10, paddingHorizontal: 20 }} accessibilityRole="button" accessibilityLabel="Back to games">
            <Text style={{ fontSize: 15, fontWeight: "800", color: colors.mutedForeground }}>Back to Games</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ── Intro / Setup (Phase 2) ───────────────────────────────────────────────────
function Intro({ colors, darkMode, S, starting, error, onStart, insetsBottom }: {
  colors: FullThemeColors; darkMode: boolean; S: any; starting: boolean; error: string | null; onStart: () => void; insetsBottom: number;
}) {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(16)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 420, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 460, useNativeDriver: true }),
    ]).start();
  }, [fade, rise]);

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 26, paddingBottom: insetsBottom + 24 }} showsVerticalScrollIndicator={false}>
      <Animated.View style={{ alignItems: "center", opacity: fade, transform: [{ translateY: rise }], width: "100%" }}>
        <GameArtwork icon="heart-half" accent={ACCENT} gameId="know-your-partner" category="Conversation" radius={28} iconSize={72} darkMode={darkMode} style={{ width: 200, height: 200, marginBottom: 26 } as any} />

        <Text style={[S.introTitle, { color: colors.foreground }]}>How Well Do You Know Your Partner?</Text>
        <Text style={[S.introBody, { color: colors.mutedForeground }]}>
          Guess your partner's answers.{"\n"}The better you know each other, the higher your score.
        </Text>

        <View style={S.introMetaRow}>
          <View style={[S.introChip, { backgroundColor: colors.card, borderColor: colors.border + (darkMode ? "60" : "70") }]}>
            <Ionicons name="help-circle-outline" size={16} color={ACCENT} />
            <Text style={[S.introChipText, { color: colors.foreground }]}>{PQ_TOTAL_QUESTIONS} Questions</Text>
          </View>
          <View style={[S.introChip, { backgroundColor: colors.card, borderColor: colors.border + (darkMode ? "60" : "70") }]}>
            <Ionicons name="time-outline" size={16} color={ACCENT} />
            <Text style={[S.introChipText, { color: colors.foreground }]}>5 minutes</Text>
          </View>
        </View>

        {error && <Text style={S.err}>{error}</Text>}

        <Pressable onPress={onStart} disabled={starting} style={({ pressed }) => [S.primaryWrap, { transform: [{ scale: pressed ? 0.97 : 1 }] }, starting && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="Start Game">
          <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
            {starting ? <ActivityIndicator color="#fff" /> : <><Ionicons name="play" size={18} color="#fff" /><Text style={S.primaryTxt}>Start Game</Text></>}
          </LinearGradient>
        </Pressable>
      </Animated.View>
    </ScrollView>
  );
}

// ── A round: pick your answer, lock in, then wait (Phase 3) ───────────────────
function PlayRound({ colors, darkMode, S, question, round, iAmSubject, subjectName, waiting, partnerOnline, partnerName, insetsBottom, onLock }: {
  colors: FullThemeColors; darkMode: boolean; S: any; question: ReturnType<typeof getPartnerQuizQuestion>; round: number;
  iAmSubject: boolean; subjectName: string; waiting: boolean; partnerOnline: boolean; partnerName: string; insetsBottom: number;
  onLock: (optionIndex: number) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 360, useNativeDriver: true }).start();
  }, [round, enter]);

  const q = question!;
  const prompt = renderQuizText(q.text, subjectName, iAmSubject);
  const eyebrow = iAmSubject ? "ANSWER HONESTLY" : "YOUR GUESS";
  const sub = iAmSubject
    ? `${partnerName} is guessing what you'll pick.`
    : `Pick what you think ${partnerName} will choose.`;

  const slide = enter.interpolate({ inputRange: [0, 1], outputRange: [36, 0] });

  if (waiting) {
    return (
      <View style={[S.center, { paddingBottom: insetsBottom + 24 }]}>
        <View style={[S.waitGlow, { backgroundColor: ACCENT + "1A" }]}>
          <Ionicons name="checkmark" size={30} color={ACCENT} />
        </View>
        <Text style={[S.waitTitle, { color: colors.foreground }]}>Locked in.</Text>
        <Text style={[S.waitSub, { color: colors.mutedForeground }]}>Waiting for your partner…</Text>
        <View style={S.waitRow}>
          <ActivityIndicator color={ACCENT} />
          <Text style={[S.waitHint, { color: colors.mutedForeground }]}>
            {partnerOnline ? `${partnerName} is answering` : `We'll continue as soon as ${partnerName} answers`}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <Animated.View style={{ flex: 1, opacity: enter, transform: [{ translateX: slide }] }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingTop: 8, paddingBottom: insetsBottom + 24 }} showsVerticalScrollIndicator={false}>
        <View style={{ flex: 1, justifyContent: "center", paddingVertical: 10 }}>
          <View style={[S.eyebrowChip, { backgroundColor: ACCENT + (darkMode ? "22" : "16"), borderColor: ACCENT + "33" }]}>
            <Ionicons name={iAmSubject ? "person-outline" : "sparkles-outline"} size={13} color={ACCENT} />
            <Text style={[S.eyebrowText, { color: ACCENT }]}>{eyebrow}</Text>
          </View>
          <Text style={[S.question, { color: colors.foreground }]}>{prompt}</Text>
          <Text style={[S.questionSub, { color: colors.mutedForeground }]}>{sub}</Text>

          <View style={{ gap: 12, marginTop: 22 }}>
            {q.options.map((opt, i) => {
              const on = selected === i;
              return (
                <Pressable
                  key={i}
                  onPress={() => { haptic("select"); setSelected(i); }}
                  style={({ pressed }) => [
                    S.option,
                    { backgroundColor: on ? ACCENT + (darkMode ? "26" : "16") : colors.card, borderColor: on ? ACCENT : colors.border + (darkMode ? "50" : "70"), transform: [{ scale: pressed ? 0.98 : 1 }] },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={opt}
                  accessibilityState={{ selected: on }}
                >
                  <View style={[S.optionDot, { borderColor: on ? ACCENT : colors.border + "90", backgroundColor: on ? ACCENT : "transparent" }]}>
                    {on && <Ionicons name="checkmark" size={14} color="#fff" />}
                  </View>
                  <Text style={[S.optionText, { color: colors.foreground, fontWeight: on ? "800" : "600" }]}>{opt}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable
          onPress={() => { if (selected != null) { haptic("light"); onLock(selected); } }}
          disabled={selected == null}
          style={({ pressed }) => [S.primaryWrap, { marginTop: 18, transform: [{ scale: pressed ? 0.97 : 1 }] }, selected == null && { opacity: 0.45 }]}
          accessibilityRole="button"
          accessibilityLabel="Lock in your answer"
        >
          <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
            <Ionicons name="lock-closed" size={17} color="#fff" />
            <Text style={S.primaryTxt}>Lock In</Text>
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </Animated.View>
  );
}

// ── Reveal (Phase 4) ──────────────────────────────────────────────────────────
function Reveal({ colors, darkMode, S, match, round, question, myCode, myName, partnerName, insetsBottom, onNext }: {
  colors: FullThemeColors; darkMode: boolean; S: any; match: any; round: number; question: ReturnType<typeof getPartnerQuizQuestion>;
  myCode: string | null; myName: string; partnerName: string; insetsBottom: number; onNext: () => void;
}) {
  const q = question!;
  const outcome = outcomeForRound(match, round)!;
  const iAmGuesser = guesserForRound(match.participants, round) === myCode;
  const correct = outcome.correct;
  const subjectName = outcome.subject === myCode ? "You" : partnerName;

  const pop = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    haptic(correct ? "success" : "warn");
    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
    ]).start();
  }, [fade, pop, correct]);

  const guessLabel = iAmGuesser ? "Your Guess" : `${partnerName}'s Guess`;
  const actualLabel = outcome.subject === myCode ? "Your Answer" : `${partnerName}'s Actual Answer`;
  const guessText = outcome.guessPick != null ? q.options[outcome.guessPick] : "—";
  const actualText = outcome.subjectPick != null ? q.options[outcome.subjectPick] : "—";
  const badge = correct
    ? (iAmGuesser ? "You got it!" : `${partnerName} knows you!`)
    : (iAmGuesser ? "Not quite!" : `${partnerName} wasn't sure!`);
  const isLast = round + 1 >= match.questionIds.length;

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingTop: 8, paddingBottom: insetsBottom + 24 }} showsVerticalScrollIndicator={false}>
      <Animated.View style={{ flex: 1, justifyContent: "center", opacity: fade }}>
        <Text style={[S.revealLead, { color: colors.mutedForeground }]}>Let's see what {subjectName === "You" ? "you" : subjectName} chose…</Text>

        <Animated.View style={{ alignItems: "center", transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
          <View style={[S.badge, { backgroundColor: (correct ? "#22C55E" : ACCENT) + (darkMode ? "22" : "16"), borderColor: (correct ? "#22C55E" : ACCENT) + "44" }]}>
            <Ionicons name={correct ? "checkmark-circle" : "heart"} size={20} color={correct ? "#22C55E" : ACCENT} />
            <Text style={[S.badgeText, { color: correct ? "#22C55E" : ACCENT }]}>{badge}</Text>
          </View>
        </Animated.View>

        <Text style={[S.revealQ, { color: colors.foreground }]}>{renderQuizText(q.text, partnerName, outcome.subject === myCode)}</Text>

        <View style={{ gap: 12, marginTop: 8 }}>
          <RevealRow S={S} colors={colors} darkMode={darkMode} label={guessLabel} value={guessText} tone="neutral" />
          <RevealRow S={S} colors={colors} darkMode={darkMode} label={actualLabel} value={actualText} tone={correct ? "good" : "accent"} />
        </View>

        {/* Talk about it (Phase 4) */}
        <View style={[S.talkCard, { backgroundColor: ACCENT + (darkMode ? "14" : "0E"), borderColor: ACCENT + "2E" }]}>
          <View style={S.talkHead}>
            <Ionicons name="chatbubbles-outline" size={15} color={ACCENT} />
            <Text style={[S.talkTitle, { color: ACCENT }]}>Talk about it</Text>
          </View>
          <Text style={[S.talkPrompt, { color: colors.foreground }]}>{discussionForRound(q, round)}</Text>
        </View>
      </Animated.View>

      <Pressable onPress={onNext} style={({ pressed }) => [S.primaryWrap, { marginTop: 20, transform: [{ scale: pressed ? 0.97 : 1 }] }]} accessibilityRole="button" accessibilityLabel={isLast ? "See results" : "Next question"}>
        <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
          <Text style={S.primaryTxt}>{isLast ? "See Results" : "Next Question"}</Text>
          <Ionicons name="arrow-forward" size={17} color="#fff" />
        </LinearGradient>
      </Pressable>
    </ScrollView>
  );
}

function RevealRow({ S, colors, darkMode, label, value, tone }: {
  S: any; colors: FullThemeColors; darkMode: boolean; label: string; value: string; tone: "neutral" | "good" | "accent";
}) {
  const border = tone === "good" ? "#22C55E" : tone === "accent" ? ACCENT : colors.border + (darkMode ? "50" : "70");
  const tint = tone === "good" ? "#22C55E" + (darkMode ? "14" : "0E") : tone === "accent" ? ACCENT + (darkMode ? "12" : "0A") : colors.card;
  return (
    <View style={[S.revealRow, { backgroundColor: tint, borderColor: border }]}>
      <Text style={[S.revealRowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[S.revealRowValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

// ── Results (Phase 6) ─────────────────────────────────────────────────────────
function Results({ colors, darkMode, S, match, insetsBottom, onPlayAgain, onReturn }: {
  colors: FullThemeColors; darkMode: boolean; S: any; match: any; insetsBottom: number; onPlayAgain: () => void; onReturn: () => void;
}) {
  const r = useMemo(() => computeResults(match), [match]);
  const fade = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    haptic("success");
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 420, useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
    ]).start();
  }, [fade, pop]);

  return (
    <View style={{ flex: 1 }}>
      <Confetti />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: insetsBottom + 28 }} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity: fade }}>
          <Text style={[S.resultsEyebrow, { color: ACCENT }]}>ALL DONE</Text>
          <Text style={[S.resultsTitle, { color: colors.foreground }]}>
            Together you guessed {r.correct} out of {r.total} correctly.
          </Text>

          <Animated.View style={{ alignItems: "center", marginTop: 18, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
            <View style={[S.scoreRing, { borderColor: ACCENT + "33", backgroundColor: ACCENT + (darkMode ? "12" : "0A") }]}>
              <Text style={[S.scorePercent, { color: colors.foreground }]}>{r.percent}%</Text>
              <Text style={[S.scoreSub, { color: colors.mutedForeground }]}>in sync</Text>
            </View>
          </Animated.View>

          <Text style={[S.breakdownHead, { color: colors.mutedForeground }]}>CATEGORY BREAKDOWN</Text>
          <View style={{ gap: 14 }}>
            {r.byCategory.map(c => (
              <View key={c.category} style={{ gap: 7 }}>
                <View style={S.breakdownRow}>
                  <Text style={[S.breakdownLabel, { color: colors.foreground }]}>{PARTNER_QUIZ_CATEGORY_LABEL[c.category]}</Text>
                  <Text style={[S.breakdownPct, { color: colors.mutedForeground }]}>{c.correct}/{c.total} · {c.percent}%</Text>
                </View>
                <SegmentBar percent={c.percent} colors={colors} darkMode={darkMode} />
              </View>
            ))}
          </View>
        </Animated.View>

        <View style={{ gap: 12, marginTop: 30 }}>
          <Pressable onPress={onPlayAgain} style={({ pressed }) => [S.primaryWrap, { transform: [{ scale: pressed ? 0.97 : 1 }] }]} accessibilityRole="button" accessibilityLabel="Play again">
            <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
              <Ionicons name="refresh" size={17} color="#fff" />
              <Text style={S.primaryTxt}>Play Again</Text>
            </LinearGradient>
          </Pressable>
          <Pressable onPress={onReturn} style={({ pressed }) => [S.secondary, { borderColor: colors.border + "80", transform: [{ scale: pressed ? 0.98 : 1 }] }]} accessibilityRole="button" accessibilityLabel="Return to games">
            <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Return to Games</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

// A 10-segment block bar (■■■■■□□□□□) that fills by percent.
function SegmentBar({ percent, colors, darkMode }: { percent: number; colors: FullThemeColors; darkMode: boolean }) {
  const filled = Math.round(percent / 10);
  return (
    <View style={{ flexDirection: "row", gap: 4 }}>
      {Array.from({ length: 10 }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 8, borderRadius: 3, backgroundColor: i < filled ? ACCENT : colors.border + (darkMode ? "40" : "60") }} />
      ))}
    </View>
  );
}

const makeStyles = (c: FullThemeColors, dark: boolean) => StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 26 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingBottom: 10 },
  navBrand: { flexDirection: "row", alignItems: "center", gap: 8 },
  navTitle: { fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
  navClose: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  progressTrack: { height: 4, borderRadius: 2, marginHorizontal: 18, marginBottom: 6, overflow: "hidden" },

  // Intro
  introTitle: { fontSize: 27, fontWeight: "900", letterSpacing: -0.6, textAlign: "center", lineHeight: 33 },
  introBody: { fontSize: 15.5, fontWeight: "500", lineHeight: 23, textAlign: "center", marginTop: 12 },
  introMetaRow: { flexDirection: "row", gap: 10, marginTop: 22 },
  introChip: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1 },
  introChipText: { fontSize: 13.5, fontWeight: "700" },

  err: { color: "#EF4444", fontSize: 13.5, fontWeight: "600", textAlign: "center", marginTop: 16 },

  // Shared buttons
  primaryWrap: { width: "100%", borderRadius: 18, overflow: "hidden", marginTop: 26 },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 56 },
  primaryTxt: { fontSize: 17, fontWeight: "800", color: "#fff" },
  secondary: { height: 54, borderRadius: 18, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  secondaryTxt: { fontSize: 16, fontWeight: "800" },

  // Question
  eyebrowChip: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 11, borderWidth: 1 },
  eyebrowText: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.8 },
  question: { fontSize: 27, fontWeight: "900", letterSpacing: -0.5, lineHeight: 34, marginTop: 16 },
  questionSub: { fontSize: 14.5, fontWeight: "500", lineHeight: 21, marginTop: 10 },
  option: { flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 16, paddingVertical: 17, borderRadius: 18, borderWidth: 1.5 },
  optionDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  optionText: { flex: 1, fontSize: 16.5 },

  // Waiting
  waitGlow: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  waitTitle: { fontSize: 22, fontWeight: "900", letterSpacing: -0.4 },
  waitSub: { fontSize: 15.5, fontWeight: "600" },
  waitRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  waitHint: { fontSize: 13.5, fontWeight: "500" },

  // Reveal
  revealLead: { fontSize: 15, fontWeight: "600", textAlign: "center", marginBottom: 14 },
  badge: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 24, borderWidth: 1.5, marginBottom: 18 },
  badgeText: { fontSize: 17, fontWeight: "900" },
  revealQ: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3, lineHeight: 27, textAlign: "center", marginBottom: 16 },
  revealRow: { borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 14 },
  revealRowLabel: { fontSize: 11.5, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  revealRowValue: { fontSize: 18, fontWeight: "800", marginTop: 4 },
  talkCard: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 20 },
  talkHead: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 8 },
  talkTitle: { fontSize: 12, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  talkPrompt: { fontSize: 16.5, fontWeight: "700", lineHeight: 23 },

  // Results
  resultsEyebrow: { fontSize: 11.5, fontWeight: "800", letterSpacing: 1.4, textAlign: "center" },
  resultsTitle: { fontSize: 25, fontWeight: "900", letterSpacing: -0.5, lineHeight: 32, textAlign: "center", marginTop: 8 },
  scoreRing: { width: 148, height: 148, borderRadius: 74, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  scorePercent: { fontSize: 44, fontWeight: "900", letterSpacing: -1 },
  scoreSub: { fontSize: 13, fontWeight: "700", marginTop: 2 },
  breakdownHead: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginTop: 30, marginBottom: 14 },
  breakdownRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  breakdownLabel: { fontSize: 15, fontWeight: "800" },
  breakdownPct: { fontSize: 13, fontWeight: "700" },
});

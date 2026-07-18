import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { GameSession, GameMode, useGameSessionActions } from "../context/GameSessionContext";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/playTogetherHaptics";
import { GameResultsComparison } from "./GameResultsComparison";

export type Side = "left" | "right" | "both";

export type RoundPrompt = {
  id:   string;
  prompt?: string; // per-round statement/question, e.g. "...gone skydiving" or "Who's more likely to lose their keys?"
  left:  { emoji: string; label: string };
  right: { emoji: string; label: string };
};

// loading   — figuring out whose turn it is / where to resume, from Firestore
// playing   — answering questions as `answeringAs`
// pending   — separate mode: I've finished, partner hasn't yet
// handoff   — local mode: I've finished, about to pass the phone
// results   — everyone required has finished; comparison is shown
type ViewPhase = "loading" | "playing" | "pending" | "handoff" | "results";

export interface RoundRevealGameProps {
  visible:     boolean;
  session:     GameSession | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  hasPartner:  boolean;
  onClose:     () => void;
  onPlayAgain?: () => void;
  onGameCompleted?: () => void;

  title:        string;
  emoji:        string;
  accentColor:  string;
  accentColor2: string;
  rounds:       RoundPrompt[];
  promptPrefix?: string;
  unitLabel?:    string; // "Round" by default; e.g. "Question" for Would You Rather
  // Most Likely To's 3-way vote — adds a "Both" choice alongside left/right.
  allowBoth?:   boolean;
}

// ── Public modal wrapper ──────────────────────────────────────────────────────
// Shared engine for every answer-comparison Play Together game (Would You
// Rather, This or That, Never Have I Ever, Most Likely To). Each game is a
// thin content/copy wrapper around this. Instant, asynchronous play: no
// waiting room, no invitation — a session is already "in_progress" the
// moment this ever renders (created by app/play-game-setup.tsx). Each
// answer autosaves the instant it's picked; the couple's comparison only
// ever unlocks once every required participant has answered every
// question, tracked server-side via a Firestore transaction
// (GameSessionContext.markParticipantComplete) so neither device is the
// sole source of truth for "are we both done."
export function RoundRevealGame(props: RoundRevealGameProps) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="fullScreen">
      {props.session ? (
        <RoundRevealGameContent {...props} session={props.session} />
      ) : (
        props.visible && <LoadingFallback title={props.title} onClose={props.onClose} />
      )}
    </Modal>
  );
}

function LoadingFallback({ title, onClose }: { title: string; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 14, padding: 28 }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground, textAlign: "center" }}>
        Loading {title}...
      </Text>
      <Pressable onPress={onClose} style={{ marginTop: 8, paddingVertical: 10, paddingHorizontal: 20 }}>
        <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Back</Text>
      </Pressable>
    </View>
  );
}

function RoundRevealGameContent(props: RoundRevealGameProps & { session: GameSession }) {
  const {
    session, myCode, myName, partnerName, onClose, onGameCompleted,
    title, emoji, accentColor, accentColor2, rounds, promptPrefix, unitLabel = "Round", allowBoth,
  } = props;
  const { colors } = useTheme();
  const insets      = useSafeAreaInsets();
  const { submitAnswer, getAnswers, markParticipantComplete, finalizeSession } = useGameSessionActions();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const mode: GameMode = session.mode;
  const otherCode = session.participantIds.find(id => id !== myCode);
  const allDone = session.participantIds.every(id => session.completedBy.includes(id));
  const questionIds = session.questionIds.length > 0 ? session.questionIds : rounds.map(r => r.id);
  const roundById = useMemo(() => new Map(rounds.map(r => [r.id, r])), [rounds]);
  const total = questionIds.length;

  const [phase, setPhase] = useState<ViewPhase>("loading");
  const [answeringAs, setAnsweringAs] = useState(myCode);
  const [roundIndex, setRoundIndex] = useState(0);
  const [selectedSide, setSelectedSide] = useState<Side | null>(null);

  const [myAnswers, setMyAnswers] = useState<Record<string, string> | null>(null);
  const [partnerAnswers, setPartnerAnswers] = useState<Record<string, string> | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);

  // ── Resolve which phase we're in and where to resume — runs whenever the
  // live session status changes (i.e. whenever anyone finishes their part),
  // never leaving the user staring at a stale phase. ─────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function resolve() {
      if (allDone) { setPhase("results"); return; }

      if (mode === "local") {
        if (!session.completedBy.includes(myCode)) {
          const mine = await getAnswers(session.id, myCode);
          if (cancelled) return;
          const firstUnanswered = questionIds.findIndex(qid => !(qid in mine));
          setAnsweringAs(myCode);
          setRoundIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
          setSelectedSide(null);
          setPhase("playing");
          return;
        }
        if (!otherCode) { setPhase("pending"); return; } // defensive — shouldn't happen for local without a partner
        const theirs = await getAnswers(session.id, otherCode);
        if (cancelled) return;
        if (Object.keys(theirs).length === 0) {
          setPhase("handoff");
        } else {
          const firstUnanswered = questionIds.findIndex(qid => !(qid in theirs));
          setAnsweringAs(otherCode);
          setRoundIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
          setSelectedSide(null);
          setPhase("playing");
        }
        return;
      }

      // separate mode
      if (session.completedBy.includes(myCode)) { setPhase("pending"); return; }
      const mine = await getAnswers(session.id, myCode);
      if (cancelled) return;
      const firstUnanswered = questionIds.findIndex(qid => !(qid in mine));
      setAnsweringAs(myCode);
      setRoundIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
      setSelectedSide(null);
      setPhase("playing");
    }

    setPhase("loading");
    resolve();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, session.status, mode, myCode, otherCode]);

  // ── Once results are unlocked, fetch both answer sets (a one-time read,
  // not a live listener — there's nothing left to change) and finalize the
  // session (idempotent — see finalizeSession). ────────────────────────────
  const finalizedRef = useRef(false);
  useEffect(() => {
    if (phase !== "results" || !otherCode) return;
    let cancelled = false;
    setResultsLoading(true);
    Promise.all([getAnswers(session.id, myCode), getAnswers(session.id, otherCode)]).then(([mine, theirs]) => {
      if (cancelled) return;
      setMyAnswers(mine);
      setPartnerAnswers(theirs);
      setResultsLoading(false);
      const matches = questionIds.filter(qid => mine[qid] && mine[qid] === theirs[qid]).length;
      const percent = total > 0 ? Math.round((matches / total) * 100) : 0;
      if (!finalizedRef.current) {
        finalizedRef.current = true;
        finalizeSession(session.id, `${matches} of ${total} matched (${percent}%)`).then(() => onGameCompleted?.()).catch(() => {});
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, otherCode]);

  // Solo (no partner) completion — no comparison possible, just a summary.
  useEffect(() => {
    if (phase !== "results" || otherCode || finalizedRef.current) return;
    finalizedRef.current = true;
    finalizeSession(session.id, `Completed all ${total} ${unitLabel.toLowerCase()}s solo`).then(() => onGameCompleted?.()).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, otherCode]);

  // Card entrance per round
  const cardOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    cardOpacity.setValue(0);
    Animated.timing(cardOpacity, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [roundIndex, answeringAs]);

  const progressAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: total > 0 ? roundIndex / total : 0,
      duration: 350, useNativeDriver: false,
    }).start();
  }, [roundIndex, total]);
  const progressWidth = progressAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });

  const currentQuestionId = questionIds[roundIndex];
  const round = currentQuestionId ? roundById.get(currentQuestionId) : undefined;

  const chooseSide = (side: Side) => {
    haptic("light");
    setSelectedSide(side);
    if (currentQuestionId) submitAnswer(session.id, currentQuestionId, answeringAs, side).catch(() => {});
  };

  const goNext = async () => {
    if (!selectedSide) return; // Next only ever appears once a pick is made — this is a defensive double-guard
    haptic("medium");
    if (roundIndex + 1 < total) {
      setRoundIndex(i => i + 1);
      setSelectedSide(null);
    } else {
      await markParticipantComplete(session.id, answeringAs);
      // The live session listener updates completedBy/status, which
      // re-runs the phase-resolution effect above and moves us to
      // pending/handoff/results automatically.
    }
  };

  const beginPartnerTurn = () => {
    if (!otherCode) return;
    haptic("medium");
    setAnsweringAs(otherCode);
    setRoundIndex(0);
    setSelectedSide(null);
    setPhase("playing");
  };

  if (total === 0) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
            <Ionicons name="close" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>{emoji}</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>{title}</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground }]}>No questions found.</Text>
          <Pressable style={S.doneBtn} onPress={onClose}>
            <Text style={[S.doneBtnTxt, { color: colors.mutedForeground }]}>Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── RESULTS ── full comparison screen for a paired session; a simple
  // completion summary for a solo one (nothing to compare).
  if (phase === "results") {
    if (otherCode) {
      if (resultsLoading || !myAnswers || !partnerAnswers) {
        return (
          <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
            <ActivityIndicator size="large" color={accentColor} />
          </View>
        );
      }
      return (
        <GameResultsComparison
          rounds={rounds}
          myAnswers={myAnswers}
          partnerAnswers={partnerAnswers}
          myName={myName}
          partnerName={partnerName}
          accentColor={accentColor}
          allowBoth={allowBoth}
          unitLabel={unitLabel}
          onDone={onClose}
        />
      );
    }
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
          <View style={{ width: 40 }} />
          <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>🎉</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>Nicely done!</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground, textAlign: "center" }]}>
            You completed all {total} {unitLabel.toLowerCase()}{total === 1 ? "" : "s"}!
          </Text>
          <Pressable style={S.doneBtn} onPress={onClose}>
            <Text style={[S.doneBtnTxt, { color: colors.mutedForeground }]}>Done</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
        <View style={{ width: 40 }} />
      </View>

      {phase === "loading" && (
        <View style={S.centerWrap}>
          <ActivityIndicator size="large" color={accentColor} />
        </View>
      )}

      {/* ── PENDING (separate mode) — "You're all done." ── */}
      {phase === "pending" && (
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>✅</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>You're all done</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground, textAlign: "center" }]}>
            Your answers are saved. We'll compare them after {partnerName} finishes.
          </Text>
          <Pressable style={S.doneBtn} onPress={onClose}>
            <Text style={[S.doneBtnTxt, { color: colors.mutedForeground }]}>Done for now</Text>
          </Pressable>
        </ScrollView>
      )}

      {/* ── HANDOFF (local mode) — pass the phone ── */}
      {phase === "handoff" && (
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>🤝</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>Pass the phone to {partnerName}</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground, textAlign: "center" }]}>
            {myName}'s answers are locked. Tap when you're ready.
          </Text>
          <Pressable style={S.primaryBtnWrap} onPress={beginPartnerTurn}>
            <LinearGradient colors={[accentColor, accentColor2]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>I'm Ready</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </LinearGradient>
          </Pressable>
        </ScrollView>
      )}

      {/* ── PLAYING ── */}
      {phase === "playing" && round && (
        <View style={{ flex: 1 }}>
          <View style={S.progressRow}>
            <View style={[S.progressTrack, { backgroundColor: colors.border + "30" }]}>
              <Animated.View style={[S.progressFill, { width: progressWidth, backgroundColor: accentColor }]} />
            </View>
            <Text style={[S.progressText, { color: colors.mutedForeground }]}>
              {unitLabel} {roundIndex + 1} of {total}
            </Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.scroll}>
            <Animated.View style={{ opacity: cardOpacity, gap: 14 }}>
              {promptPrefix && (
                <Text style={[S.promptPrefix, { color: colors.mutedForeground }]}>{promptPrefix}</Text>
              )}
              {round.prompt && (
                <View style={[S.promptCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                  <Text style={[S.promptCardText, { color: colors.foreground }]}>{round.prompt}</Text>
                </View>
              )}

              {([["left", round.left], ["right", round.right]] as const).map(([side, opt]) => {
                const chosen = selectedSide === side;
                return (
                  <Pressable
                    key={side}
                    onPress={() => chooseSide(side)}
                    style={[
                      S.optionCard,
                      {
                        backgroundColor: chosen ? accentColor + "1E" : colors.card,
                        borderColor: chosen ? accentColor + "70" : colors.border + "40",
                        opacity: selectedSide && !chosen ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 34 }}>{opt.emoji}</Text>
                    <Text style={[S.optionText, { color: colors.foreground }]}>{opt.label}</Text>
                  </Pressable>
                );
              })}

              {allowBoth && (
                <Pressable
                  onPress={() => chooseSide("both")}
                  style={[
                    S.bothCard,
                    {
                      backgroundColor: selectedSide === "both" ? accentColor + "1E" : colors.card,
                      borderColor: selectedSide === "both" ? accentColor + "70" : colors.border + "40",
                      opacity: selectedSide && selectedSide !== "both" ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text style={[S.optionText, { color: colors.foreground }]}>Both of us</Text>
                </Pressable>
              )}
            </Animated.View>
          </ScrollView>

          {/* Next only ever appears once a pick has been made for this
              question — never enabled beforehand. */}
          {selectedSide && (
            <View style={[S.footer, { paddingBottom: insets.bottom + 16 }]}>
              <Pressable style={S.nextBtnWrap} onPress={goNext}>
                <LinearGradient colors={[accentColor, accentColor2]} style={S.nextBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Text style={S.nextBtnTxt}>{roundIndex + 1 < total ? "Next Question" : "Finish"}</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" />
                </LinearGradient>
              </Pressable>
            </View>
          )}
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

  centerWrap: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingVertical: 28, gap: 10 },
  introTitle: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5, marginTop: 4, textAlign: "center" },
  introSub:   { fontSize: 14, fontWeight: "600", textAlign: "center" },

  primaryBtnWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 16 },
  primaryBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  primaryBtnTxt:  { fontSize: 16, fontWeight: "800", color: "#fff" },
  doneBtn:        { marginTop: 14, paddingVertical: 10 },
  doneBtnTxt:     { fontSize: 14, fontWeight: "700" },

  progressRow: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill:  { height: 6, borderRadius: 3 },
  progressText:  { fontSize: 12, fontWeight: "700" },

  scroll: { padding: 20, paddingBottom: 24 },

  promptPrefix: { fontSize: 15, fontWeight: "700", textAlign: "center", marginBottom: 2 },
  promptCard: {
    borderRadius: 20, borderWidth: 1, padding: 22,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3,
  },
  promptCardText: { fontSize: 19, fontWeight: "700", lineHeight: 26, textAlign: "center" },

  optionCard: {
    borderRadius: 20, borderWidth: 1.5, padding: 22, alignItems: "center", gap: 8,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
  },
  optionText: { fontSize: 17, fontWeight: "700", textAlign: "center" },
  bothCard: {
    borderRadius: 16, borderWidth: 1.5, paddingVertical: 14, alignItems: "center",
  },

  footer: { paddingHorizontal: 20, paddingTop: 8 },
  nextBtnWrap: { borderRadius: 16, overflow: "hidden" },
  nextBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  nextBtnTxt:  { fontSize: 16, fontWeight: "800", color: "#fff" },
});

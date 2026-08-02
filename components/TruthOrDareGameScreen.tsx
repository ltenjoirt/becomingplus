import React, { useMemo, useState } from "react";
import {
  ActivityIndicator, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useStreak } from "../context/StreakContext";
import { ConfettiOverlay } from "./ConfettiOverlay";
import { haptic } from "../lib/playTogetherHaptics";
import { useGameRestart } from "./useGameRestart";
import { GameRestartButton, StartingOverOverlay } from "./GameRestartButton";
import { GameRulesButton } from "./GameRulesButton";
import { GAME_RULES } from "../constants/gameRules";
import { TRUTHS, DARES, TruthOrDarePrompt } from "../lib/playTogetherContent/truthOrDare";

const SESSION_GOAL = 5;
const ACCENT  = "#EF4444";
const ACCENT2 = "#F97316";

type Phase = "intro" | "playing" | "results";
type Tab = "truth" | "dare";

interface Props {
  visible:     boolean;
  session:     GameSession | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  onClose:     () => void;
  onPlayAgain?: () => void;
  onGameCompleted?: () => void;
}

export function TruthOrDareGameScreen({ visible, session, ...rest }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={rest.onClose} presentationStyle="fullScreen">
      {session ? (
        <TruthOrDareContent {...rest} session={session} />
      ) : (
        visible && <TruthOrDareLoadingFallback onClose={rest.onClose} />
      )}
    </Modal>
  );
}

function TruthOrDareLoadingFallback({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 14, padding: 28 }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground, textAlign: "center" }}>
        Loading Truth or Dare...
      </Text>
      <Pressable onPress={onClose} style={{ marginTop: 8, paddingVertical: 10, paddingHorizontal: 20 }}>
        <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Back</Text>
      </Pressable>
    </View>
  );
}

function TruthOrDareContent({
  session, myCode, myName, partnerName, onClose, onPlayAgain, onGameCompleted,
}: Omit<Props, "visible" | "session"> & { session: GameSession }) {
  const { colors } = useTheme();
  const insets      = useSafeAreaInsets();
  const { restart, restarting } = useGameRestart(session.id);
  const { submitTruthOrDareCompletion, completeTruthOrDareSession } = useGameSessionActions();
  const { recordActivity } = useStreak();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const alreadyCompleted = session.status === "completed";
  const [phase, setPhase] = useState<Phase>(alreadyCompleted ? "results" : "intro");
  const [tab, setTab] = useState<Tab>("truth");
  const [openPrompt, setOpenPrompt] = useState<TruthOrDarePrompt | null>(null);
  const [sessionCount, setSessionCount]   = useState(0);
  const [sessionPoints, setSessionPoints] = useState(0);

  const doneIds = new Set(session.truthOrDareDone?.[myCode] ?? []);
  const points  = session.truthOrDarePoints ?? { p1: 0, p2: 0 };
  const isP1    = myCode === session.createdBy;
  const myTotalPoints = isP1 ? points.p1 : points.p2;

  const list = tab === "truth" ? TRUTHS : DARES;

  const markComplete = async (prompt: TruthOrDarePrompt) => {
    if (doneIds.has(prompt.id)) return;
    haptic("success");
    await submitTruthOrDareCompletion(session.id, myCode, prompt.id, prompt.points).catch(() => {});
    await recordActivity().catch(() => {});
    setOpenPrompt(null);
    setSessionPoints(p => p + prompt.points);
    setSessionCount(n => {
      const next = n + 1;
      if (next >= SESSION_GOAL) {
        setTimeout(() => setPhase("results"), 300);
      }
      return next;
    });
  };

  const completedRef = React.useRef(false);
  React.useEffect(() => {
    if (phase !== "results" || alreadyCompleted || completedRef.current) return;
    completedRef.current = true;
    const summary = `Completed ${sessionCount} truths & dares — ${sessionPoints} points earned`;
    completeTruthOrDareSession(session.id, summary, sessionCount).then(() => onGameCompleted?.()).catch(() => {});
  }, [phase]);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <ConfettiOverlay active={phase === "results" && !alreadyCompleted} palette={[ACCENT, ACCENT2]} />

      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Truth or Dare</Text>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <GameRulesButton rules={GAME_RULES.truth_or_dare} title="Truth or Dare" color={ACCENT} />
          <GameRestartButton onPress={restart} color={colors.mutedForeground} disabled={restarting} />
        </View>
      </View>

      {phase === "intro" && (
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 64 }}>🔥</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>Truth or Dare</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground }]}>Relationship Edition</Text>
          <Text style={[S.introBody, { color: colors.mutedForeground }]}>
            No party-game silliness here — just truths and dares built to bring you closer. Complete
            {" "}{SESSION_GOAL} together to finish this round and earn relationship streak points.
          </Text>
          <View style={[S.rulesCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <View style={S.rulesRow}>
              <Ionicons name="chatbubble-ellipses-outline" size={16} color={ACCENT} />
              <Text style={[S.rulesText, { color: colors.foreground }]}>Pick Truth or Dare, then open any prompt</Text>
            </View>
            <View style={S.rulesRow}>
              <Ionicons name="checkmark-circle-outline" size={16} color={ACCENT} />
              <Text style={[S.rulesText, { color: colors.foreground }]}>Mark it complete once you've done it together</Text>
            </View>
            <View style={S.rulesRow}>
              <Ionicons name="flame-outline" size={16} color={ACCENT} />
              <Text style={[S.rulesText, { color: colors.foreground }]}>Every completion earns points toward your streak</Text>
            </View>
          </View>
          <Pressable style={S.primaryBtnWrap} onPress={() => setPhase("playing")}>
            <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>Start Game</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </LinearGradient>
          </Pressable>
        </ScrollView>
      )}

      {phase === "playing" && (
        <View style={{ flex: 1 }}>
          <View style={S.progressRow}>
            <View style={[S.progressTrack, { backgroundColor: colors.border + "30" }]}>
              <Animated.View style={[S.progressFill, { width: `${Math.min(100, (sessionCount / SESSION_GOAL) * 100)}%`, backgroundColor: ACCENT }]} />
            </View>
            <Text style={[S.progressText, { color: colors.mutedForeground }]}>
              {sessionCount} of {SESSION_GOAL} completed this round · {myTotalPoints} pts total
            </Text>
          </View>

          <View style={S.tabRow}>
            {(["truth", "dare"] as Tab[]).map(t => (
              <Pressable
                key={t}
                style={[S.tabBtn, { backgroundColor: tab === t ? ACCENT : colors.card, borderColor: tab === t ? ACCENT : colors.border + "40" }]}
                onPress={() => setTab(t)}
              >
                <Text style={[S.tabBtnTxt, { color: tab === t ? "#fff" : colors.foreground }]}>
                  {t === "truth" ? "💬 Truth" : "🔥 Dare"}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView contentContainerStyle={S.scroll}>
            {list.map(prompt => {
              const done = doneIds.has(prompt.id);
              return (
                <Pressable
                  key={prompt.id}
                  onPress={() => setOpenPrompt(prompt)}
                  style={[S.promptRow, { backgroundColor: colors.card, borderColor: colors.border + "40", opacity: done ? 0.55 : 1 }]}
                >
                  <Text style={[S.promptRowText, { color: colors.foreground }]} numberOfLines={2}>{prompt.text}</Text>
                  <View style={S.promptRowRight}>
                    <Text style={[S.promptPts, { color: ACCENT }]}>+{prompt.points}</Text>
                    {done && <Ionicons name="checkmark-circle" size={18} color="#22C55E" />}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* ── Open prompt detail ── */}
      {openPrompt && (
        <View style={S.promptOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpenPrompt(null)} />
          <View style={[S.promptCard, { backgroundColor: colors.card }]}>
            <Text style={{ fontSize: 40 }}>{tab === "truth" ? "💬" : "🔥"}</Text>
            <Text style={[S.promptCardText, { color: colors.foreground }]}>{openPrompt.text}</Text>
            <Text style={[S.promptCardPts, { color: ACCENT }]}>+{openPrompt.points} points</Text>
            <Pressable style={S.primaryBtnWrap} onPress={() => markComplete(openPrompt)}>
              <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="checkmark" size={18} color="#fff" />
                <Text style={S.primaryBtnTxt}>We Did This</Text>
              </LinearGradient>
            </Pressable>
            <Pressable style={S.doneBtn} onPress={() => setOpenPrompt(null)}>
              <Text style={[S.doneBtnTxt, { color: colors.mutedForeground }]}>Not Now</Text>
            </Pressable>
          </View>
        </View>
      )}

      {phase === "results" && (
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>🔥</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>
            {alreadyCompleted ? "Game complete" : "Nicely done!"}
          </Text>
          <Text style={[S.introSub, { color: colors.mutedForeground, textAlign: "center" }]}>
            {alreadyCompleted ? (session.resultSummary ?? "You've already played this round.") : `You completed ${sessionCount} truths & dares and earned ${sessionPoints} points.`}
          </Text>
          {onPlayAgain && (
            <Pressable style={S.primaryBtnWrap} onPress={onPlayAgain}>
              <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="refresh" size={17} color="#fff" />
                <Text style={S.primaryBtnTxt}>Play Again</Text>
              </LinearGradient>
            </Pressable>
          )}
          <Pressable style={S.doneBtn} onPress={onClose}>
            <Text style={[S.doneBtnTxt, { color: colors.mutedForeground }]}>Done</Text>
          </Pressable>
        </ScrollView>
      )}
      <StartingOverOverlay visible={restarting} />
    </View>
  );
}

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
  introBody:  { fontSize: 13, lineHeight: 20, textAlign: "center", marginTop: 6, marginBottom: 4 },

  rulesCard: { width: "100%", borderRadius: 18, borderWidth: 1, padding: 16, gap: 12, marginTop: 8 },
  rulesRow:  { flexDirection: "row", alignItems: "center", gap: 10 },
  rulesText: { flex: 1, fontSize: 13, fontWeight: "600", lineHeight: 18 },

  primaryBtnWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 16 },
  primaryBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  primaryBtnTxt:  { fontSize: 16, fontWeight: "800", color: "#fff" },
  doneBtn:        { marginTop: 14, paddingVertical: 10 },
  doneBtnTxt:     { fontSize: 14, fontWeight: "700" },

  progressRow: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill:  { height: 6, borderRadius: 3 },
  progressText:  { fontSize: 12, fontWeight: "700" },

  tabRow: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 16 },
  tabBtn: { flex: 1, borderRadius: 14, borderWidth: 1, paddingVertical: 12, alignItems: "center" },
  tabBtnTxt: { fontSize: 14, fontWeight: "800" },

  scroll: { padding: 20, paddingBottom: 48, gap: 10 },
  promptRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: 14, borderWidth: 1, padding: 14,
  },
  promptRowText: { flex: 1, fontSize: 14, fontWeight: "600", lineHeight: 19 },
  promptRowRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  promptPts: { fontSize: 12, fontWeight: "800" },

  promptOverlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center", justifyContent: "center", padding: 28,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  promptCard: {
    width: "100%", borderRadius: 24, padding: 26, alignItems: "center", gap: 10,
  },
  promptCardText: { fontSize: 18, fontWeight: "700", lineHeight: 25, textAlign: "center" },
  promptCardPts: { fontSize: 13, fontWeight: "800" },
});

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Challenge, useChallenges } from "../context/ChallengesContext";
import { useWorkload, Task } from "../context/WorkloadContext";
import { CHORE_POOL } from "../constants/chorePool";
import { useTheme, FullThemeColors } from "../context/ThemeContext";

type Phase = "intro" | "countdown" | "race";

function iconFor(id: string): keyof typeof Ionicons.glyphMap {
  return CHORE_POOL.find(c => c.id === id)?.icon ?? "checkbox-outline";
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// ── Public modal wrapper ──────────────────────────────────────────────────────

interface Props {
  visible:     boolean;
  challenge:   Challenge | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  isP1:        boolean;
  onClose:     () => void;
  onSessionSubmitted?: () => void;
  autoStart?: boolean;
}

export function ChoreRaceGameScreen(props: Props) {
  const { visible, challenge, onClose } = props;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      {challenge && (
        // New assigned-chore challenges are backed by real Shared Workload
        // tasks; legacy shared-checklist relays keep their original flow.
        challenge.choreAssigned
          ? <AssignedChoreContent {...props} challenge={challenge} />
          : <LegacyRelayContent {...props} challenge={challenge} />
      )}
    </Modal>
  );
}

// ── Assigned-chore content (current) ─────────────────────────────────────────
// Each partner completes the chores assigned to THEM. The task records in
// Shared Workload are the single source of truth: toggling here calls the same
// toggleTask that the Workload screen uses, so a chore is never checked twice
// and completing in either place updates both. First partner to clear their
// assigned share wins (winner is resolved by WorkloadContext.toggleTask).

function AssignedChoreContent({
  challenge, myCode, myName, partnerName, isP1, onClose, onSessionSubmitted,
}: Props & { challenge: Challenge }) {
  const { colors } = useTheme();
  const insets     = useSafeAreaInsets();
  const { tasks, toggleTask } = useWorkload();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const myTasks      = tasks.filter(t => t.challengeId === challenge.id && t.assignedToUserId === myCode);
  const partnerTasks = tasks.filter(t => t.challengeId === challenge.id && t.assignedToUserId !== myCode);

  const myDone      = myTasks.filter(t => t.completed).length;
  const partnerDone = partnerTasks.filter(t => t.completed).length;

  const isCompleted = challenge.status === "completed";
  const iWon = isCompleted && ((isP1 && challenge.winner === "p1") || (!isP1 && challenge.winner === "p2"));
  const isTie = isCompleted && challenge.winner === "tie";

  const handleToggle = async (task: Task) => {
    if (isCompleted) return;
    try { Haptics.impactAsync(task.completed ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium); } catch {}
    const wasLast = !task.completed && myDone + 1 >= myTasks.length && myTasks.length > 0;
    await toggleTask(task);
    if (wasLast) {
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
      onSessionSubmitted?.();
    }
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>
          {challenge.title || "Chore Blitz"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={S.scroll}>
        <Text style={[S.eyebrow, { color: colors.mutedForeground }]}>YOUR CHORES</Text>
        <Text style={[S.assignedHint, { color: colors.mutedForeground }]}>
          {myDone} of {myTasks.length} done
        </Text>

        <View style={[S.checklistCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          {myTasks.length === 0 ? (
            <Text style={[S.emptyAssigned, { color: colors.mutedForeground }]}>No chores assigned to you this round.</Text>
          ) : myTasks.map(task => (
            <Pressable
              key={task.id}
              onPress={() => handleToggle(task)}
              disabled={isCompleted}
              style={[S.checkRow, { borderColor: colors.border + "30" }]}
            >
              <Ionicons
                name={task.completed ? "checkmark-circle" : "ellipse-outline"}
                size={22}
                color={task.completed ? "#22C55E" : colors.mutedForeground}
              />
              <Text style={[S.checkLabel, { color: task.completed ? colors.mutedForeground : colors.foreground, textDecorationLine: task.completed ? "line-through" : "none" }]}>
                {task.title}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Progress bars — mine + partner's assigned share */}
        <View style={[S.trackerCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <Text style={[S.trackerLabel, { color: colors.mutedForeground }]}>PROGRESS</Text>
          <ProgressBarRow name={myName} done={myDone} total={myTasks.length} color={colors.primary} colors={colors} />
          <ProgressBarRow name={partnerName} done={partnerDone} total={partnerTasks.length} color={colors.purple} colors={colors} />
        </View>

        {isCompleted && (
          <View style={[S.resultBanner, {
            backgroundColor: (isTie ? colors.primary : iWon ? "#22C55E" : "#EF4444") + "14",
            borderColor: (isTie ? colors.primary : iWon ? "#22C55E" : "#EF4444") + "35",
          }]}>
            <Text style={[S.resultBannerTxt, { color: isTie ? colors.primary : iWon ? "#22C55E" : "#EF4444" }]}>
              {isTie ? "Great teamwork — you both finished!" : iWon ? "You completed your Chore Blitz first!" : `${partnerName} finished first — great teamwork!`}
            </Text>
          </View>
        )}

        {isCompleted && (
          <Pressable style={S.primaryBtnWrap} onPress={onClose}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>Done</Text>
            </LinearGradient>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

// ── Legacy shared-checklist relay (pre-redesign challenges only) ──────────────

function LegacyRelayContent({
  challenge, myCode, myName, partnerName, isP1, onClose, onSessionSubmitted, autoStart,
}: Props & { challenge: Challenge }) {
  const { colors } = useTheme();
  const insets     = useSafeAreaInsets();
  const { toggleChoreRelayItem } = useChallenges();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const items = challenge.choreRelayItems ?? [];
  const total = items.length;

  const myDone      = challenge.choreRelayDone?.[myCode] ?? [];
  const partnerCode = Object.keys(challenge.choreRelayDone ?? {}).find(code => code !== myCode);
  const partnerDone = partnerCode ? challenge.choreRelayDone?.[partnerCode] ?? [] : [];

  const isCompleted = challenge.status === "completed";
  const iWon = isCompleted && ((isP1 && challenge.winner === "p1") || (!isP1 && challenge.winner === "p2"));

  const shouldAutoStart = !!autoStart && myDone.length === 0 && !isCompleted;
  const initialPhase: Phase = (myDone.length > 0 || isCompleted)
    ? "race"
    : shouldAutoStart ? "countdown" : "intro";

  const [phase, setPhase]       = useState<Phase>(initialPhase);
  const [countNum, setCountNum] = useState<3 | 2 | 1 | 0>(3);
  const [elapsedSec, setElapsedSec] = useState(0);

  const raceStartRef = useRef(0);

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
      setTimeout(() => setPhase("race"), 2500),
    ];
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  const entranceAnim = useRef(new Animated.Value(shouldAutoStart ? 0 : 1)).current;
  useEffect(() => {
    if (phase !== "race" || !shouldAutoStart) return;
    entranceAnim.setValue(0);
    Animated.spring(entranceAnim, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }).start();
  }, [phase]);

  useEffect(() => {
    if (phase !== "race" || isCompleted) return;
    if (!raceStartRef.current) raceStartRef.current = Date.now();
    const t = setInterval(() => setElapsedSec(Math.floor((Date.now() - raceStartRef.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [phase, isCompleted]);

  const handleStart = () => setPhase("countdown");

  const handleToggle = async (itemId: string) => {
    if (isCompleted || myDone.includes(itemId)) return;
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    await toggleChoreRelayItem(challenge.id, myCode, itemId, true).catch(() => {});
    if (myDone.length + 1 >= total) {
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
      onSessionSubmitted?.();
    }
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>
          {challenge.title || "Chore Relay"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {phase === "intro" && (
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 64 }}>🧹</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>Chore Relay</Text>
          <Text style={[S.introBody, { color: colors.mutedForeground }]}>
            You and {partnerName} race through the same {total}-chore checklist.{"\n"}First to check off everything wins.
          </Text>
          <View style={[S.previewCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            {items.map(item => (
              <View key={item.id} style={S.previewRow}>
                <Ionicons name={iconFor(item.id)} size={16} color={colors.primary} />
                <Text style={[S.previewLabel, { color: colors.foreground }]}>{item.label}</Text>
              </View>
            ))}
          </View>
          <Pressable style={S.primaryBtnWrap} onPress={handleStart}>
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Ionicons name="flag-outline" size={19} color="#fff" />
              <Text style={S.primaryBtnTxt}>Start Relay</Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      )}

      {phase === "countdown" && (
        <View style={S.centerWrap}>
          <Animated.Text style={[S.countdownNum, { color: countNum === 0 ? "#22C55E" : colors.foreground, transform: [{ scale: countScale }] }]}>
            {countNum === 0 ? "GO!" : countNum}
          </Animated.Text>
        </View>
      )}

      {phase === "race" && (
        <Animated.View style={{
          flex: 1,
          opacity: entranceAnim,
          transform: [{ scale: entranceAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
        }}>
          <ScrollView contentContainerStyle={S.scroll}>
            {!isCompleted && (
              <View style={[S.timerChip, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                <Ionicons name="stopwatch-outline" size={14} color={colors.primary} />
                <Text style={[S.timerText, { color: colors.primary }]}>{formatElapsed(elapsedSec)}</Text>
              </View>
            )}

            <Text style={[S.eyebrow, { color: colors.mutedForeground }]}>
              {myDone.length} of {total} complete
            </Text>

            <View style={[S.checklistCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              {items.map(item => {
                const done = myDone.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handleToggle(item.id)}
                    disabled={done || isCompleted}
                    style={[S.checkRow, { borderColor: colors.border + "30" }]}
                  >
                    <Ionicons name={done ? "checkmark-circle" : "ellipse-outline"} size={22} color={done ? "#22C55E" : colors.mutedForeground} />
                    <Ionicons name={iconFor(item.id)} size={16} color={done ? colors.mutedForeground : colors.primary} />
                    <Text style={[S.checkLabel, { color: done ? colors.mutedForeground : colors.foreground, textDecorationLine: done ? "line-through" : "none" }]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[S.trackerCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <Text style={[S.trackerLabel, { color: colors.mutedForeground }]}>PROGRESS</Text>
              <ProgressBarRow name={myName} done={myDone.length} total={total} color={colors.primary} colors={colors} />
              <ProgressBarRow name={partnerName} done={partnerDone.length} total={total} color={colors.purple} colors={colors} />
            </View>

            {isCompleted && (
              <View style={[S.resultBanner, {
                backgroundColor: (iWon ? "#22C55E" : "#EF4444") + "14",
                borderColor: (iWon ? "#22C55E" : "#EF4444") + "35",
              }]}>
                <Text style={[S.resultBannerTxt, { color: iWon ? "#22C55E" : "#EF4444" }]}>
                  {iWon ? "🏆  You won the relay!" : `😅  ${partnerName} finished first`}
                </Text>
              </View>
            )}

            {isCompleted && (
              <Pressable style={S.primaryBtnWrap} onPress={onClose}>
                <LinearGradient colors={[colors.primary, colors.accent]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Text style={S.primaryBtnTxt}>Done</Text>
                </LinearGradient>
              </Pressable>
            )}
          </ScrollView>
        </Animated.View>
      )}
    </View>
  );
}

function ProgressBarRow({ name, done, total, color, colors }: { name: string; done: number; total: number; color: string; colors: FullThemeColors }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.foreground }}>{name}</Text>
        <Text style={{ fontSize: 12, fontWeight: "700", color: colors.mutedForeground }}>{done}/{total}</Text>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: color + "16", overflow: "hidden" }}>
        <View style={{ height: "100%", width: `${pct}%`, borderRadius: 4, backgroundColor: color }} />
      </View>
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

  centerWrap: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, paddingVertical: 24, gap: 10 },
  introTitle: { fontSize: 26, fontWeight: "900", letterSpacing: -0.5, marginTop: 4 },
  introBody:  { fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 4, marginBottom: 6 },
  countdownNum: { fontSize: 96, fontWeight: "900", letterSpacing: -2 },

  previewCard: { width: "100%", borderRadius: 18, borderWidth: 1, padding: 16, gap: 12, marginBottom: 6 },
  previewRow:  { flexDirection: "row", alignItems: "center", gap: 10 },
  previewLabel: { fontSize: 14, fontWeight: "600" },

  scroll: { padding: 24, paddingBottom: 48, gap: 16, alignItems: "center" },
  eyebrow: { fontSize: 12, fontWeight: "700", textAlign: "center", textTransform: "uppercase", letterSpacing: 0.8 },
  assignedHint: { fontSize: 13, fontWeight: "600", textAlign: "center", marginTop: -8 },
  emptyAssigned: { fontSize: 14, fontWeight: "600", textAlign: "center", padding: 18 },

  timerChip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  timerText: { fontSize: 15, fontWeight: "800", fontVariant: ["tabular-nums"] },

  checklistCard: { width: "100%", borderRadius: 20, borderWidth: 1, padding: 8, gap: 2 },
  checkRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  checkLabel: { fontSize: 15, fontWeight: "700", flex: 1 },

  trackerCard: { width: "100%", borderRadius: 18, borderWidth: 1, padding: 18, gap: 14 },
  trackerLabel: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8 },

  resultBanner: { width: "100%", borderRadius: 12, borderWidth: 1, paddingVertical: 12, alignItems: "center" },
  resultBannerTxt: { fontSize: 14, fontWeight: "800" },

  primaryBtnWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 4 },
  primaryBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  primaryBtnTxt:  { fontSize: 16, fontWeight: "800", color: "#fff" },
});

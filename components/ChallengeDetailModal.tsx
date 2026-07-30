import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated, Dimensions, Modal, Pressable, ScrollView,
  StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Challenge, ChallengeCategory, CHALLENGE_CATEGORIES, LogEntry } from "../context/ChallengesContext";
import { ThemeColors } from "../constants/Themes";

const { width: SW } = Dimensions.get("window");

// ── Category metadata ─────────────────────────────────────────────────────────

const CATEGORY_GRADIENTS: Record<ChallengeCategory, [string, string]> = {
  Fitness:     ["#22C55E", "#16A34A"],
  Nutrition:   ["#10B981", "#059669"],
  Chores:      ["#F97316", "#EF4444"],
  Devotionals: ["#8B5CF6", "#6366F1"],
  Reading:     ["#06B6D4", "#0284C7"],
  Custom:      ["#F0427A", "#F4724A"],
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

function daysAgoFromStr(dateStr: string): number {
  const d     = new Date(dateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((today.getTime() - d.getTime()) / 86400000);
}

function dayLabel(n: number) {
  if (n === 0) return "Today";
  if (n === 1) return "Yesterday";
  return `${n} days ago`;
}

type TimelineDay = {
  label:    string;
  daysAgo:  number;
  p1Amount: number;
  p2Amount: number;
};

function buildTimeline(logs: LogEntry[]): TimelineDay[] {
  const byDate: Record<string, { p1: number; p2: number }> = {};
  for (const log of logs) {
    if (!byDate[log.date]) byDate[log.date] = { p1: 0, p2: 0 };
    byDate[log.date][log.player === "p1" ? "p1" : "p2"] += log.amount;
  }
  return Object.keys(byDate)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 7)
    .map(dateStr => ({
      label:    dayLabel(daysAgoFromStr(dateStr)),
      daysAgo:  daysAgoFromStr(dateStr),
      p1Amount: byDate[dateStr].p1,
      p2Amount: byDate[dateStr].p2,
    }));
}

// ── Animated score counter ────────────────────────────────────────────────────

function ScoreCount({ target, color }: { target: number; color: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [disp, setDisp] = useState(0);

  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setDisp(Math.round(v)));
    anim.setValue(0);
    Animated.spring(anim, { toValue: target, useNativeDriver: false, tension: 40, friction: 8 }).start();
    return () => anim.removeListener(id);
  }, [target]);

  return (
    <Text style={{ fontSize: 72, fontWeight: "900", color, letterSpacing: -4, lineHeight: 80 }}>
      {disp}
    </Text>
  );
}

// ── Race track ────────────────────────────────────────────────────────────────

const AVATAR_SIZE = 30;
const TRACK_W     = SW - 96; // card padding

function RaceTrack({
  p1Pct, p2Pct, p1Name, p2Name, p1Color, p2Color, colors,
}: {
  p1Pct: number; p2Pct: number;
  p1Name: string; p2Name: string;
  p1Color: string; p2Color: string;
  colors: ThemeColors;
}) {
  const MAX  = TRACK_W - AVATAR_SIZE;
  const p1Av = useRef(new Animated.Value(0)).current;
  const p2Av = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(p1Av, { toValue: (p1Pct / 100) * MAX, useNativeDriver: false, tension: 38, friction: 9 }),
      Animated.spring(p2Av, { toValue: (p2Pct / 100) * MAX, useNativeDriver: false, tension: 38, friction: 9 }),
    ]).start();
  }, [p1Pct, p2Pct]);

  const p1FillW = Animated.add(p1Av, AVATAR_SIZE / 2);
  const p2FillW = Animated.add(p2Av, AVATAR_SIZE / 2);

  const LANE1_TOP = 8;
  const LANE2_TOP = 52;
  const TRACK_Y   = AVATAR_SIZE / 2 - 2;

  return (
    <View style={{ height: 96 }}>
      {/* Track backgrounds */}
      <View style={{ position: "absolute", top: LANE1_TOP + TRACK_Y, left: 0, right: 0, height: 3, borderRadius: 2, backgroundColor: colors.border + "25" }} />
      <View style={{ position: "absolute", top: LANE2_TOP + TRACK_Y, left: 0, right: 0, height: 3, borderRadius: 2, backgroundColor: colors.border + "25" }} />

      {/* Track fills */}
      <Animated.View style={{ position: "absolute", top: LANE1_TOP + TRACK_Y, left: 0, height: 3, borderRadius: 2, backgroundColor: p1Color, width: p1FillW }} />
      <Animated.View style={{ position: "absolute", top: LANE2_TOP + TRACK_Y, left: 0, height: 3, borderRadius: 2, backgroundColor: p2Color, width: p2FillW }} />

      {/* P1 avatar */}
      <Animated.View style={{
        position: "absolute", top: LANE1_TOP, left: p1Av,
        width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2,
        backgroundColor: p1Color, alignItems: "center", justifyContent: "center",
        shadowColor: p1Color, shadowOpacity: 0.7, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 8,
      }}>
        <Text style={{ fontSize: 11, fontWeight: "900", color: "#fff" }}>{p1Name.charAt(0).toUpperCase()}</Text>
      </Animated.View>

      {/* P2 avatar */}
      <Animated.View style={{
        position: "absolute", top: LANE2_TOP, left: p2Av,
        width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2,
        backgroundColor: p2Color, alignItems: "center", justifyContent: "center",
        shadowColor: p2Color, shadowOpacity: 0.7, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 8,
      }}>
        <Text style={{ fontSize: 11, fontWeight: "900", color: "#fff" }}>{p2Name.charAt(0).toUpperCase()}</Text>
      </Animated.View>

      {/* Finish flag */}
      <View style={{ position: "absolute", right: 0, top: 0, bottom: 8, width: 2, backgroundColor: colors.border + "35" }} />
      <Text style={{ position: "absolute", top: -6, right: -2, fontSize: 16 }}>🏁</Text>

      {/* Name labels */}
      <Text style={{ position: "absolute", top: LANE1_TOP - 2, right: AVATAR_SIZE + 8, fontSize: 9, fontWeight: "700", color: p1Color, letterSpacing: 0.4 }}>{p1Name.toUpperCase()}</Text>
      <Text style={{ position: "absolute", top: LANE2_TOP - 2, right: AVATAR_SIZE + 8, fontSize: 9, fontWeight: "700", color: p2Color, letterSpacing: 0.4 }}>{p2Name.toUpperCase()}</Text>
    </View>
  );
}

// ── Inner content (hooks live here, always rendered when visible) ──────────────

interface ContentProps {
  challenge:      Challenge;
  myName:         string;
  partnerName:    string;
  colors:         ThemeColors;
  onClose:        () => void;
  onLog:          () => void;
  onDeclareWinner:() => void;
  onMenu:         () => void;
}

function ChallengeContent({ challenge: c, myName, partnerName, colors, onClose, onLog, onDeclareWinner, onMenu }: ContentProps) {
  const insets = useSafeAreaInsets();
  const S      = useMemo(() => makeStyles(colors), [colors]);

  const P1_COLOR = colors.primary;
  const P2_COLOR = colors.primary;

  const p1    = c.p1Progress;
  const p2    = c.p2Progress;
  // Gym Gauntlet adaptive ability balancing: each partner's bar fills toward
  // their OWN target when p1Target/p2Target are set, not a shared total.
  const p1Target = c.p1Target ?? c.total;
  const p2Target = c.p2Target ?? c.total;
  const isAdaptiveTargets = !!(c.p1Target || c.p2Target);
  const p1Pct = p1Target > 0 ? Math.min((p1 / p1Target) * 100, 100) : 0;
  const p2Pct = p2Target > 0 ? Math.min((p2 / p2Target) * 100, 100) : 0;
  // Adaptive targets make raw score difference meaningless (different
  // targets aren't comparable) — use % progress toward each person's own
  // target instead, same basis as the progress bars themselves.
  const diff  = isAdaptiveTargets ? Math.round(p1Pct - p2Pct) : p1 - p2;

  const catInfo  = CHALLENGE_CATEGORIES.find(x => x.key === c.category);
  const gradient = CATEGORY_GRADIENTS[c.category] ?? [colors.primary, colors.accent];

  const daysElapsed = useMemo(() => {
    const start = new Date(c.createdAt + "T00:00:00");
    return Math.max(1, Math.ceil((Date.now() - start.getTime()) / 86400000));
  }, [c.createdAt]);

  const today       = todayStr();
  const p1Today     = c.lastLogP1 === today;
  const p2Today     = c.lastLogP2 === today;

  const timeline = useMemo(() => buildTimeline(c.recentLogs ?? []), [c.recentLogs]);

  // Leader line
  const leaderColor = diff > 0 ? P1_COLOR : diff < 0 ? P2_COLOR : colors.mutedForeground;
  const diffSuffix = isAdaptiveTargets ? "%" : "";
  const leaderText  = diff === 0
    ? "⚔️  It's a tie — anyone can win"
    : diff > 0
      ? `🏆  ${myName} is leading by ${Math.abs(diff)}${diffSuffix}`
      : `🔥  ${partnerName} is leading by ${Math.abs(diff)}${diffSuffix}`;

  // Trophy glow
  const glowAnim = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(glowAnim, { toValue: 1,   duration: 1200, useNativeDriver: true }),
      Animated.timing(glowAnim, { toValue: 0.4, duration: 1200, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);

  // Timeline fade-in
  const TIMELINE_MAX = 7;
  const fadeAnims = useRef(Array.from({ length: TIMELINE_MAX }, () => new Animated.Value(0))).current;
  useEffect(() => {
    const anims = fadeAnims.slice(0, timeline.length).map((a, i) =>
      Animated.sequence([
        Animated.delay(i * 90 + 200),
        Animated.spring(a, { toValue: 1, useNativeDriver: true, tension: 60, friction: 10 }),
      ])
    );
    Animated.parallel(anims).start();
    return () => fadeAnims.forEach(a => a.setValue(0));
  }, [timeline.length]);

  // Log button press
  const logScale = useRef(new Animated.Value(1)).current;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>

      {/* ── Nav ── */}
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
          <Ionicons name="chevron-down" size={26} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
        <Pressable onPress={onMenu} hitSlop={16} style={S.navBtn}>
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.scroll}>

        {/* ── 1. Hero Banner ── */}
        <View style={[S.card, { overflow: "hidden", padding: 0 }]}>
          <LinearGradient colors={[gradient[0] + "28", gradient[1] + "08"]} style={S.heroBg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
          <View style={S.heroContent}>
            <View style={[S.catBadge, { backgroundColor: (catInfo?.color ?? colors.primary) + "20" }]}>
              <Ionicons name={catInfo?.icon as any ?? "sparkles-outline"} size={18} color={catInfo?.color ?? colors.primary} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[S.heroTitle, { color: colors.foreground }]}>{c.title}</Text>
              <Text style={[S.heroSub, { color: colors.mutedForeground }]}>
                {isAdaptiveTargets
                  ? `Goal: ${myName} ${p1Target} · ${partnerName} ${p2Target} (balanced)`
                  : `Goal: ${c.total}`} · Day {daysElapsed} of challenge
              </Text>
            </View>
            <View style={[S.liveBadge, { borderColor: "#22C55E35", backgroundColor: "#22C55E12" }]}>
              <View style={[S.liveDot, { backgroundColor: "#22C55E" }]} />
              <Text style={[S.liveText, { color: "#22C55E" }]}>In Progress</Text>
            </View>
          </View>
        </View>

        {/* ── 2. Scoreboard ── */}
        <View style={[S.card, { gap: 16 }]}>
          <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>SCOREBOARD</Text>

          <View style={S.scoreRow}>
            {/* P1 */}
            <View style={S.scoreCol}>
              <View style={[S.scoreAvatar, { backgroundColor: P1_COLOR, shadowColor: P1_COLOR }]}>
                <Text style={S.scoreAvatarTxt}>{myName.charAt(0).toUpperCase()}</Text>
              </View>
              <Text style={[S.scoreName, { color: colors.foreground }]}>{myName}</Text>
              <ScoreCount target={p1} color={diff >= 0 ? P1_COLOR : colors.mutedForeground} />
              {diff > 0 && (
                <Animated.Text style={[S.trophyEmoji, { opacity: glowAnim }]}>🏆</Animated.Text>
              )}
            </View>

            {/* VS divider */}
            <View style={S.vsCol}>
              <View style={[S.vsDividerV, { backgroundColor: colors.border + "40" }]} />
              <Text style={[S.vsText, { color: colors.border }]}>VS</Text>
              <View style={[S.vsDividerV, { backgroundColor: colors.border + "40" }]} />
            </View>

            {/* P2 */}
            <View style={S.scoreCol}>
              <View style={[S.scoreAvatar, { backgroundColor: P2_COLOR, shadowColor: P2_COLOR }]}>
                <Text style={S.scoreAvatarTxt}>{partnerName.charAt(0).toUpperCase()}</Text>
              </View>
              <Text style={[S.scoreName, { color: colors.foreground }]}>{partnerName}</Text>
              <ScoreCount target={p2} color={diff <= 0 ? P2_COLOR : colors.mutedForeground} />
              {diff < 0 && (
                <Animated.Text style={[S.trophyEmoji, { opacity: glowAnim }]}>🏆</Animated.Text>
              )}
            </View>
          </View>

          <View style={[S.leaderBanner, { backgroundColor: leaderColor + "14", borderColor: leaderColor + "30" }]}>
            <Text style={[S.leaderText, { color: leaderColor }]}>{leaderText}</Text>
          </View>
        </View>

        {/* ── 3. Race Track ── */}
        <View style={[S.card, { gap: 14 }]}>
          <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>RACE TO THE FINISH</Text>
          <RaceTrack
            p1Pct={p1Pct} p2Pct={p2Pct}
            p1Name={myName} p2Name={partnerName}
            p1Color={P1_COLOR} p2Color={P2_COLOR}
            colors={colors}
          />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color: colors.mutedForeground, letterSpacing: 0.5 }}>START</Text>
            <Text style={{ fontSize: 10, fontWeight: "700", color: colors.mutedForeground, letterSpacing: 0.5 }}>FINISH</Text>
          </View>
        </View>

        {/* ── 4. Log CTA ── */}
        <Animated.View style={{ transform: [{ scale: logScale }] }}>
          <Pressable
            onPressIn={() => Animated.spring(logScale, { toValue: 0.97, useNativeDriver: true }).start()}
            onPressOut={() => Animated.spring(logScale, { toValue: 1, useNativeDriver: true }).start()}
            onPress={onLog}
            style={S.logBtnWrap}
          >
            <LinearGradient colors={[colors.primary, colors.accent]} style={S.logBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Ionicons name={c.gameType === "trivia" ? "play-circle" : "add-circle"} size={22} color="#fff" />
              <Text style={S.logBtnText}>
                {c.gameType === "trivia" ? "Play Bible Trivia" : "Log Today's Progress"}
              </Text>
            </LinearGradient>
          </Pressable>
        </Animated.View>

        {/* ── 5. Today's Status ── */}
        <View style={[S.card, { gap: 14 }]}>
          <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>TODAY'S STATUS</Text>
          {[
            { id: "me",      name: myName,      logged: p1Today, color: P1_COLOR },
            { id: "partner", name: partnerName, logged: p2Today, color: P2_COLOR },
          ].map(({ id, name, logged, color }) => (
            <View key={id} style={S.todayRow}>
              <View style={[S.todayAvatar, { backgroundColor: color }]}>
                <Text style={S.todayAvatarTxt}>{name.charAt(0).toUpperCase()}</Text>
              </View>
              <Text style={[S.todayName, { color: colors.foreground }]}>{name}</Text>
              <View style={{ flex: 1 }} />
              <View style={[
                S.todayBadge,
                logged
                  ? { backgroundColor: "#22C55E14", borderColor: "#22C55E35" }
                  : { backgroundColor: "#EF444414", borderColor: "#EF444435" },
              ]}>
                <Text style={{ fontSize: 13 }}>{logged ? "✅" : "❌"}</Text>
                <Text style={[S.todayBadgeTxt, { color: logged ? "#22C55E" : "#EF4444" }]}>
                  {logged ? "Completed" : "Not yet"}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ── 6. Timeline ── */}
        {timeline.length > 0 ? (
          <View style={[S.card, { gap: 4 }]}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>CHALLENGE TIMELINE</Text>
            {timeline.map((day, i) => (
              <Animated.View
                key={day.label + i}
                style={{
                  opacity: fadeAnims[i] ?? 1,
                  transform: [{
                    translateY: (fadeAnims[i] ?? new Animated.Value(1)).interpolate({
                      inputRange: [0, 1], outputRange: [10, 0],
                    }),
                  }],
                }}
              >
                <View style={{ paddingTop: i === 0 ? 8 : 0 }}>
                  {i > 0 && <View style={[S.timelineDivider, { backgroundColor: colors.border + "30" }]} />}
                  <Text style={[S.timelineDayLabel, {
                    color: day.daysAgo === 0 ? colors.primary : colors.mutedForeground,
                    fontWeight: day.daysAgo === 0 ? "800" : "700",
                  }]}>
                    {day.label}
                  </Text>
                  <View style={{ gap: 5, paddingLeft: 4 }}>
                    {day.p1Amount > 0 && day.p2Amount > 0 ? (
                      <View style={S.tlRow}>
                        <Text style={S.tlEmoji}>🤝</Text>
                        <Text style={[S.tlText, { color: colors.primary }]}>Both logged today — great teamwork!</Text>
                      </View>
                    ) : (
                      <>
                        {day.p1Amount > 0 && (
                          <View style={S.tlRow}>
                            <Text style={S.tlEmoji}>✅</Text>
                            <Text style={[S.tlText, { color: colors.foreground }]}>
                              {myName} logged +{day.p1Amount}
                            </Text>
                          </View>
                        )}
                        {day.p2Amount > 0 && (
                          <View style={S.tlRow}>
                            <Text style={S.tlEmoji}>✅</Text>
                            <Text style={[S.tlText, { color: colors.foreground }]}>
                              {partnerName} logged +{day.p2Amount}
                            </Text>
                          </View>
                        )}
                        {day.p1Amount === 0 && (
                          <View style={S.tlRow}>
                            <Text style={S.tlEmoji}>⏸️</Text>
                            <Text style={[S.tlText, { color: colors.mutedForeground }]}>
                              {myName} — no progress logged
                            </Text>
                          </View>
                        )}
                        {day.p2Amount === 0 && (
                          <View style={S.tlRow}>
                            <Text style={S.tlEmoji}>⏸️</Text>
                            <Text style={[S.tlText, { color: colors.mutedForeground }]}>
                              {partnerName} — no progress logged
                            </Text>
                          </View>
                        )}
                      </>
                    )}
                  </View>
                </View>
              </Animated.View>
            ))}
          </View>
        ) : (
          <View style={[S.card, { alignItems: "center", paddingVertical: 20 }]}>
            <Text style={{ fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, color: colors.mutedForeground }}>CHALLENGE TIMELINE</Text>
            <Text style={{ fontSize: 28, marginTop: 12 }}>🚀</Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: 6 }}>Log progress to see your timeline</Text>
          </View>
        )}

        {/* ── Declare Winner (subtle) ── */}
        <Pressable style={[S.declareBtn, { borderColor: colors.border + "50" }]} onPress={onDeclareWinner}>
          <Ionicons name="flag-outline" size={15} color={colors.mutedForeground} />
          <Text style={[S.declareBtnTxt, { color: colors.mutedForeground }]}>Declare Winner Manually</Text>
        </Pressable>

      </ScrollView>
    </View>
  );
}

// ── Public modal wrapper ──────────────────────────────────────────────────────

interface Props {
  visible:         boolean;
  challenge:       Challenge | null;
  myName:          string;
  partnerName:     string;
  colors:          ThemeColors;
  onClose:         () => void;
  onLog:           () => void;
  onDeclareWinner: () => void;
  onMenu:          () => void;
}

export function ChallengeDetailModal(props: Props) {
  return (
    <Modal
      visible={props.visible}
      animationType="slide"
      onRequestClose={props.onClose}
      presentationStyle="pageSheet"
    >
      {props.challenge && (
        <ChallengeContent
          challenge={props.challenge}
          myName={props.myName}
          partnerName={props.partnerName}
          colors={props.colors}
          onClose={props.onClose}
          onLog={props.onLog}
          onDeclareWinner={props.onDeclareWinner}
          onMenu={props.onMenu}
        />
      )}
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root:  { flex: 1, backgroundColor: c.background },

  nav: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 20, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: c.border + "30",
  },
  navBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center", paddingHorizontal: 8 },

  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 48, gap: 14 },

  card: {
    backgroundColor: c.card, borderRadius: 20,
    padding: 20, borderWidth: 1, borderColor: c.border + "40",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 12, elevation: 4,
  },

  // Hero
  heroBg:      { ...StyleSheet.absoluteFillObject },
  heroContent: { flexDirection: "row", alignItems: "flex-start", gap: 14, padding: 20 },
  catBadge:    { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  heroTitle:   { fontSize: 18, fontWeight: "800", letterSpacing: -0.4 },
  heroSub:     { fontSize: 12, fontWeight: "500" },
  liveBadge:   { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  liveDot:     { width: 6, height: 6, borderRadius: 3 },
  liveText:    { fontSize: 10, fontWeight: "800", letterSpacing: 0.3 },

  sectionLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },

  // Scoreboard
  scoreRow: { flexDirection: "row", alignItems: "center" },
  scoreCol: { flex: 1, alignItems: "center", gap: 8 },
  scoreAvatar: {
    width: 56, height: 56, borderRadius: 28,
    alignItems: "center", justifyContent: "center",
    shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  scoreAvatarTxt: { fontSize: 22, fontWeight: "900", color: "#fff" },
  scoreName:      { fontSize: 14, fontWeight: "700" },
  trophyEmoji:    { fontSize: 22, marginTop: -4 },

  vsCol:     { width: 48, alignItems: "center", gap: 6 },
  vsDividerV:{ width: 1, flex: 1 },
  vsText:    { fontSize: 13, fontWeight: "900", letterSpacing: 2 },

  leaderBanner: {
    borderRadius: 12, borderWidth: 1,
    paddingVertical: 10, paddingHorizontal: 16, alignItems: "center",
  },
  leaderText: { fontSize: 14, fontWeight: "800", textAlign: "center" },

  // Log button
  logBtnWrap: { borderRadius: 18, overflow: "hidden" },
  logBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 18 },
  logBtnText: { fontSize: 17, fontWeight: "800", color: "#fff" },

  // Today's status
  todayRow:      { flexDirection: "row", alignItems: "center", gap: 12 },
  todayAvatar:   { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  todayAvatarTxt:{ fontSize: 15, fontWeight: "800", color: "#fff" },
  todayName:     { fontSize: 15, fontWeight: "700" },
  todayBadge:    { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  todayBadgeTxt: { fontSize: 12, fontWeight: "700" },

  // Timeline
  timelineDivider:  { height: 1, marginVertical: 12 },
  timelineDayLabel: { fontSize: 13, marginBottom: 8, letterSpacing: 0.2 },
  tlRow:  { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  tlEmoji:{ fontSize: 13, lineHeight: 20 },
  tlText: { fontSize: 13, lineHeight: 20, flex: 1 },

  // Declare winner
  declareBtn:    { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1 },
  declareBtnTxt: { fontSize: 14, fontWeight: "600" },
});

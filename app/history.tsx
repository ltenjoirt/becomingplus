import React, { useEffect, useRef, useState } from "react";
import {
  Animated, Easing, Pressable, ScrollView, StyleSheet,
  Text, TouchableOpacity, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useGoals } from "../context/GoalsContext";
import { useChallenges } from "../context/ChallengesContext";
import { useStreak, formatActivityDate } from "../context/StreakContext";

type HistoryTab = "challenges" | "goals" | "streak";
type SortMode   = "newest" | "oldest" | "won" | "lost";

const SORT_CYCLE:  SortMode[]                = ["newest", "oldest", "won", "lost"];
const SORT_LABELS: Record<SortMode, string>  = { newest: "Newest", oldest: "Oldest", won: "Won", lost: "Lost" };

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  catch { return iso ?? "—"; }
}
function fmtLong(iso: string | null | undefined): string {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); }
  catch { return iso ?? "—"; }
}
function buildSummary(c: any, myName: string, partnerName: string): string {
  const parts: string[] = [];
  if      (c.winner === "p1")  parts.push(`${myName} won`);
  else if (c.winner === "p2")  parts.push(`${partnerName} won`);
  else if (c.winner === "tie") parts.push("Tied");
  if (c.reward)      parts.push(c.reward);
  if (c.consequence) parts.push(c.consequence);
  return parts.join("  ·  ") || "—";
}
function sortList(list: any[], mode: SortMode): any[] {
  return [...list].sort((a, b) => {
    const tA = new Date(a.createdAt ?? a.dueDate ?? 0).getTime();
    const tB = new Date(b.createdAt ?? b.dueDate ?? 0).getTime();
    if (mode === "newest") return tB - tA;
    if (mode === "oldest") return tA - tB;
    if (mode === "won")    return (b.winner === "p1" ? 1 : 0) - (a.winner === "p1" ? 1 : 0);
    if (mode === "lost")   return (b.winner === "p2" ? 1 : 0) - (a.winner === "p2" ? 1 : 0);
    return 0;
  });
}

// ── Animated Score Bars ───────────────────────────────────────────────────────

function ScoreBars({ p1Name, p2Name, p1Score, p2Score }: {
  p1Name: string; p2Name: string; p1Score: number; p2Score: number;
}) {
  const max = Math.max(p1Score, p2Score, 1);
  const p1W = useRef(new Animated.Value(0)).current;
  const p2W = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(80, [
      Animated.timing(p1W, { toValue: p1Score / max, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(p2W, { toValue: p2Score / max, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]).start();
  }, []);

  return (
    <View style={sb.wrap}>
      {([
        { id: "p1", name: p1Name, score: p1Score, anim: p1W, color: "#6C63FF" },
        { id: "p2", name: p2Name, score: p2Score, anim: p2W, color: "#EC4899" },
      ] as const).map(({ id, name, score, anim, color }) => (
        <View key={id} style={sb.row}>
          <Text style={sb.name}>{name}</Text>
          <View style={sb.track}>
            <Animated.View
              style={[sb.fill, {
                backgroundColor: color,
                width: (anim as any).interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
              }]}
            />
          </View>
          <Text style={[sb.val, { color }]}>{score}</Text>
        </View>
      ))}
    </View>
  );
}

const sb = StyleSheet.create({
  wrap:  { gap: 7 },
  row:   { flexDirection: "row", alignItems: "center", gap: 8 },
  name:  { width: 50, fontSize: 11, fontWeight: "700", color: "#666", textAlign: "right" },
  track: { flex: 1, height: 5, backgroundColor: "#1E1E34", borderRadius: 3, overflow: "hidden" },
  fill:  { height: 5, borderRadius: 3 },
  val:   { width: 20, fontSize: 12, fontWeight: "900", textAlign: "right" },
});

// ── Collapsible Challenge Card ─────────────────────────────────────────────────

function ChallengeCard({ c, myName, partnerName, onRematch }: {
  c: any; myName: string; partnerName: string; onRematch: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const winnerName = c.winner === "tie" ? "Tied"
    : c.winner === "p1" ? myName
    : c.winner === "p2" ? partnerName
    : null;
  const isMyWin   = c.winner === "p1";
  const isTie     = c.winner === "tie";
  const color     = isTie ? "#F59E0B" : isMyWin ? "#6C63FF" : "#EC4899";
  const summary   = buildSummary(c, myName, partnerName);
  const p1Score   = c.p1Progress ?? 0;
  const p2Score   = c.p2Progress ?? 0;

  return (
    <View style={ch.card}>
      {/* ── Collapsed row ── */}
      <Pressable
        style={ch.collapsed}
        onPress={() => setExpanded(e => !e)}
        android_ripple={{ color: "#ffffff06" }}
      >
        {/* Row 1: title + winner + chevron */}
        <View style={ch.r1}>
          <Text style={ch.title} numberOfLines={1}>{c.title}</Text>
          {winnerName && (
            <View style={[ch.badge, { backgroundColor: color + "1A", borderColor: color + "45" }]}>
              <Ionicons name={isTie ? "remove" : "trophy"} size={9} color={color} />
              <Text style={[ch.badgeTxt, { color }]}>{winnerName}</Text>
            </View>
          )}
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={12}
            color="#3A3A58"
            style={{ marginLeft: 2 }}
          />
        </View>

        {/* Row 2: date + compact score */}
        <View style={ch.r2}>
          <Text style={ch.date}>{fmtShort(c.dueDate ?? c.createdAt)}</Text>
          <Text style={ch.score}>{myName} {p1Score}  ·  {partnerName} {p2Score}</Text>
        </View>

        {/* Row 3: summary sentence + rematch */}
        <View style={ch.r3}>
          <Text style={ch.summary} numberOfLines={1}>{summary}</Text>
          <TouchableOpacity
            style={ch.rematch}
            onPress={onRematch}
            hitSlop={8}
            activeOpacity={0.7}
          >
            <Text style={ch.rematchTxt}>Rematch</Text>
          </TouchableOpacity>
        </View>
      </Pressable>

      {/* ── Expanded detail ── */}
      {expanded && (
        <View style={ch.expandWrap}>
          <View style={ch.sep} />

          <ScoreBars
            p1Name={myName} p2Name={partnerName}
            p1Score={p1Score} p2Score={p2Score}
          />

          <View style={{ gap: 6, marginTop: 4 }}>
            {c.reward && (
              <View style={ch.detRow}>
                <View style={[ch.detIcon, { backgroundColor: "#22C55E15" }]}>
                  <Ionicons name="gift-outline" size={12} color="#22C55E" />
                </View>
                <View>
                  <Text style={ch.detLabel}>Prize</Text>
                  <Text style={ch.detVal}>{c.reward}</Text>
                </View>
              </View>
            )}
            {c.consequence && (
              <View style={ch.detRow}>
                <View style={[ch.detIcon, { backgroundColor: "#EF444415" }]}>
                  <Ionicons name="sad-outline" size={12} color="#EF4444" />
                </View>
                <View>
                  <Text style={ch.detLabel}>Consequence</Text>
                  <Text style={ch.detVal}>{c.consequence}</Text>
                </View>
              </View>
            )}
          </View>

          {(c.createdAt || c.dueDate) && (
            <Text style={ch.ts}>{fmtLong(c.createdAt ?? c.dueDate)}</Text>
          )}
        </View>
      )}
    </View>
  );
}

const ch = StyleSheet.create({
  card:       { backgroundColor: "#1A1A2E", borderRadius: 14, borderWidth: 1.5, borderColor: "#252540", overflow: "hidden" },
  collapsed:  { paddingHorizontal: 13, paddingTop: 10, paddingBottom: 10, gap: 4 },
  r1:         { flexDirection: "row", alignItems: "center", gap: 6 },
  title:      { flex: 1, fontSize: 13, fontWeight: "800", color: "#FFF", letterSpacing: -0.2 },
  badge:      { flexDirection: "row", alignItems: "center", gap: 3, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1 },
  badgeTxt:   { fontSize: 9, fontWeight: "800", letterSpacing: 0.1 },
  r2:         { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  date:       { fontSize: 11, color: "#484870", fontWeight: "500" },
  score:      { fontSize: 11, color: "#666", fontWeight: "700" },
  r3:         { flexDirection: "row", alignItems: "center" },
  summary:    { flex: 1, fontSize: 11, color: "#484870", fontWeight: "500" },
  rematch:    { borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3, borderWidth: 1, borderColor: "#2E2E4A" },
  rematchTxt: { fontSize: 9, fontWeight: "700", color: "#555" },
  expandWrap: { paddingHorizontal: 13, paddingBottom: 12, gap: 10 },
  sep:        { height: 1, backgroundColor: "#252540" },
  detRow:     { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  detIcon:    { width: 26, height: 26, borderRadius: 7, alignItems: "center", justifyContent: "center", marginTop: 2 },
  detLabel:   { fontSize: 9, fontWeight: "700", color: "#555", textTransform: "uppercase", letterSpacing: 0.4 },
  detVal:     { fontSize: 12, fontWeight: "600", color: "#CCC", marginTop: 1 },
  ts:         { fontSize: 10, color: "#333", textAlign: "center", marginTop: 2 },
});

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function HistoryScreen() {
  const insets            = useSafeAreaInsets();
  const router            = useRouter();
  const { colors }        = useTheme();
  const { user, partner } = useUser();
  const { goals }         = useGoals();
  const { completedChallenges } = useChallenges();
  const { streak }        = useStreak();

  const [tab,  setTab]  = useState<HistoryTab>("challenges");
  const [sort, setSort] = useState<SortMode>("newest");

  const myName      = user?.name    ?? "You";
  const partnerName = partner?.name ?? "Partner";

  const completedGoals   = goals.filter(g => g.progress >= 100);
  const sortedChallenges = sortList(completedChallenges, sort);

  const cycleSort = () =>
    setSort(s => SORT_CYCLE[(SORT_CYCLE.indexOf(s) + 1) % SORT_CYCLE.length]);

  const milestones = [
    { label: "7-day streak",   achieved: streak.personalBest >= 7   },
    { label: "14-day streak",  achieved: streak.personalBest >= 14  },
    { label: "30-day streak",  achieved: streak.personalBest >= 30  },
    { label: "60-day streak",  achieved: streak.personalBest >= 60  },
    { label: "100-day streak", achieved: streak.personalBest >= 100 },
  ];

  const TABS: { id: HistoryTab; label: string; count: number }[] = [
    { id: "challenges", label: "Challenges", count: completedChallenges.length },
    { id: "goals",      label: "Goals",      count: completedGoals.length      },
    { id: "streak",     label: "Streak",     count: streak.personalBest        },
  ];

  return (
    <ScrollView
      style={[s.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Header ── */}
      <LinearGradient
        colors={["#0a0a1a", "#0d0d1a"]}
        style={[s.hero, { paddingTop: insets.top + 14 }]}
      >
        <View style={s.heroNav}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={22} color="rgba(255,255,255,0.75)" />
          </Pressable>
          <Text style={s.heroTitle}>History</Text>
          <View style={{ width: 22 }} />
        </View>

        <View style={s.statsRow}>
          <View style={s.statItem}>
            <View style={s.statIconRow}>
              <Ionicons name="trophy" size={12} color="#F59E0B" />
              <Text style={s.statVal}>{completedChallenges.length}</Text>
            </View>
            <Text style={s.statLbl}>Challenges</Text>
          </View>
          <View style={s.statDiv} />
          <View style={s.statItem}>
            <View style={s.statIconRow}>
              <Ionicons name="flag" size={12} color="#22C55E" />
              <Text style={s.statVal}>{completedGoals.length}</Text>
            </View>
            <Text style={s.statLbl}>Goals</Text>
          </View>
          <View style={s.statDiv} />
          <View style={s.statItem}>
            <View style={s.statIconRow}>
              <Ionicons name="flame" size={12} color="#F97316" />
              <Text style={s.statVal}>{streak.personalBest}</Text>
            </View>
            <Text style={s.statLbl}>Best Streak</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── Compact tab pills ── */}
      <View style={s.tabRow}>
        {TABS.map(t => (
          <Pressable
            key={t.id}
            style={[s.pill, tab === t.id && s.pillActive]}
            onPress={() => setTab(t.id)}
          >
            <Text style={[s.pillTxt, tab === t.id && s.pillTxtActive]}>{t.label}</Text>
            {t.count > 0 && (
              <View style={[s.pillCount, tab === t.id && s.pillCountActive]}>
                <Text style={[s.pillCountTxt, tab === t.id && s.pillCountTxtActive]}>
                  {t.count}
                </Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>

      {/* ── Content ── */}
      <View style={s.body}>

        {/* ── Challenges ── */}
        {tab === "challenges" && (
          completedChallenges.length === 0 ? (
            <View style={s.empty}>
              <Ionicons name="trophy-outline" size={44} color={colors.border} />
              <Text style={[s.emptyTitle, { color: colors.mutedForeground }]}>No completed challenges</Text>
              <Text style={[s.emptySub,   { color: colors.mutedForeground }]}>
                Finish a challenge to see it here.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {/* Sort control */}
              <View style={s.filterRow}>
                <Text style={[s.filterCount, { color: colors.mutedForeground }]}>
                  {sortedChallenges.length} {sortedChallenges.length === 1 ? "challenge" : "challenges"}
                </Text>
                <Pressable style={s.filterBtn} onPress={cycleSort} hitSlop={8}>
                  <Text style={[s.filterBtnTxt, { color: colors.mutedForeground }]}>
                    {SORT_LABELS[sort]}
                  </Text>
                  <Ionicons name="chevron-down" size={10} color={colors.mutedForeground} />
                </Pressable>
              </View>

              {/* Cards */}
              {sortedChallenges.map(c => (
                <ChallengeCard
                  key={c.id}
                  c={c}
                  myName={myName}
                  partnerName={partnerName}
                  onRematch={() => router.push("/(tabs)/challenges" as any)}
                />
              ))}
            </View>
          )
        )}

        {/* ── Goals ── */}
        {tab === "goals" && (
          completedGoals.length === 0 ? (
            <View style={s.empty}>
              <Ionicons name="flag-outline" size={44} color={colors.border} />
              <Text style={[s.emptyTitle, { color: colors.mutedForeground }]}>No completed goals</Text>
              <Text style={[s.emptySub,   { color: colors.mutedForeground }]}>
                Reach 100% on a goal to see it here.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              <View style={s.filterRow}>
                <Text style={[s.filterCount, { color: colors.mutedForeground }]}>
                  {completedGoals.length} {completedGoals.length === 1 ? "goal" : "goals"}
                </Text>
              </View>
              {completedGoals.map(goal => (
                <View key={goal.id} style={[s.goalCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                  <Text style={{ fontSize: 22 }}>{goal.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.goalTitle, { color: colors.foreground }]}>{goal.title}</Text>
                    {goal.dueDate && (
                      <Text style={[s.goalDate, { color: colors.mutedForeground }]}>
                        {fmtShort(goal.dueDate)}
                      </Text>
                    )}
                  </View>
                  <LinearGradient colors={["#22C55E", "#16A34A"]} style={s.doneBadge}>
                    <Ionicons name="checkmark" size={12} color="#fff" />
                    <Text style={s.doneTxt}>Done</Text>
                  </LinearGradient>
                </View>
              ))}
            </View>
          )
        )}

        {/* ── Streak ── */}
        {tab === "streak" && (
          <View style={{ gap: 12 }}>
            {/* Current stats */}
            <View style={[s.streakCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <View style={s.streakRow}>
                <View style={s.streakStat}>
                  <Text style={[s.streakBig, { color: colors.primary }]}>🔥 {streak.personal}</Text>
                  <Text style={[s.streakLbl, { color: colors.mutedForeground }]}>Current</Text>
                </View>
                <View style={[s.streakDiv, { backgroundColor: colors.border + "50" }]} />
                <View style={s.streakStat}>
                  <Text style={[s.streakBig, { color: "#F59E0B" }]}>⭐ {streak.personalBest}</Text>
                  <Text style={[s.streakLbl, { color: colors.mutedForeground }]}>Best</Text>
                </View>
              </View>
              {streak.lastActiveDate && (
                <Text style={[s.streakSub, { color: colors.mutedForeground }]}>
                  Last active: {formatActivityDate(streak.lastActiveDate)}
                </Text>
              )}
            </View>

            {partner && (
              <View style={[s.streakCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                <Text style={[s.streakCardTitle, { color: colors.foreground }]}>Couple Streak</Text>
                <View style={s.streakRow}>
                  <View style={s.streakStat}>
                    <Text style={[s.streakBig, { color: "#F0427A" }]}>🔥 {streak.couple}</Text>
                    <Text style={[s.streakLbl, { color: colors.mutedForeground }]}>Current</Text>
                  </View>
                  <View style={[s.streakDiv, { backgroundColor: colors.border + "50" }]} />
                  <View style={s.streakStat}>
                    <Text style={[s.streakBig, { color: "#F59E0B" }]}>⭐ {streak.coupleBest}</Text>
                    <Text style={[s.streakLbl, { color: colors.mutedForeground }]}>Best Together</Text>
                  </View>
                </View>
              </View>
            )}

            {/* Milestones */}
            <View style={s.filterRow}>
              <Text style={[s.filterCount, { color: colors.mutedForeground }]}>
                MILESTONES
              </Text>
              <Text style={[s.filterBtnTxt, { color: colors.mutedForeground }]}>
                {milestones.filter(m => m.achieved).length} / {milestones.length}
              </Text>
            </View>
            {milestones.map(m => (
              <View
                key={m.label}
                style={[
                  s.milestone,
                  { backgroundColor: colors.card, borderColor: colors.border + "50", opacity: m.achieved ? 1 : 0.35 },
                ]}
              >
                <View style={[s.milestoneIcon, { backgroundColor: m.achieved ? "#F59E0B18" : colors.border + "20" }]}>
                  <Text style={{ fontSize: 16 }}>{m.achieved ? "⭐" : "🔒"}</Text>
                </View>
                <Text style={[s.milestoneLbl, { color: m.achieved ? colors.foreground : colors.mutedForeground }]}>
                  {m.label}
                </Text>
                {m.achieved && <Ionicons name="checkmark-circle" size={18} color="#22C55E" />}
              </View>
            ))}

            {streak.freezeCount > 0 && (
              <View style={[s.freezeCard, { backgroundColor: "#06B6D415", borderColor: "#06B6D430" }]}>
                <Text style={{ fontSize: 22 }}>🧊</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[s.freezeTitle, { color: colors.foreground }]}>Streak Freezes</Text>
                  <Text style={[s.freezeSub, { color: colors.mutedForeground }]}>
                    {streak.freezeCount} freeze{streak.freezeCount !== 1 ? "s" : ""} available — auto-activate on missed days.
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  screen:       { flex: 1 },

  // Header
  hero:         { paddingHorizontal: 20, paddingBottom: 20, gap: 16 },
  heroNav:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroTitle:    { fontSize: 18, fontWeight: "800", color: "#FFF" },
  statsRow:     { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 14, paddingVertical: 12, paddingHorizontal: 12 },
  statItem:     { flex: 1, alignItems: "center", gap: 4 },
  statIconRow:  { flexDirection: "row", alignItems: "center", gap: 5 },
  statVal:      { fontSize: 16, fontWeight: "900", color: "#FFF" },
  statLbl:      { fontSize: 9, color: "rgba(255,255,255,0.38)", textTransform: "uppercase", letterSpacing: 0.4, fontWeight: "600" },
  statDiv:      { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: "rgba(255,255,255,0.14)" },

  // Tab pills
  tabRow:       { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingVertical: 14 },
  pill:         { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: "#1A1A2E", borderWidth: 1.5, borderColor: "#252540" },
  pillActive:   { backgroundColor: "#6C63FF1A", borderColor: "#6C63FF55" },
  pillTxt:      { fontSize: 12, fontWeight: "700", color: "#555" },
  pillTxtActive:{ color: "#6C63FF" },
  pillCount:    { backgroundColor: "#252540", borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 },
  pillCountActive:   { backgroundColor: "#6C63FF30" },
  pillCountTxt:      { fontSize: 10, fontWeight: "800", color: "#555" },
  pillCountTxtActive:{ color: "#6C63FF" },

  // Body
  body:         { paddingHorizontal: 16, paddingTop: 0 },

  // Filter row
  filterRow:    { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 2, marginBottom: 2 },
  filterCount:  { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  filterBtn:    { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: "#1A1A2E", borderWidth: 1, borderColor: "#252540" },
  filterBtnTxt: { fontSize: 11, fontWeight: "700" },

  // Empty state
  empty:        { alignItems: "center", paddingVertical: 48, gap: 8 },
  emptyTitle:   { fontSize: 16, fontWeight: "700" },
  emptySub:     { fontSize: 13, textAlign: "center" },

  // Goal cards
  goalCard:     { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, padding: 12, borderWidth: 1 },
  goalTitle:    { fontSize: 14, fontWeight: "700" },
  goalDate:     { fontSize: 11, marginTop: 2 },
  doneBadge:    { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 8, paddingVertical: 4, paddingHorizontal: 8 },
  doneTxt:      { fontSize: 10, fontWeight: "800", color: "#fff" },

  // Streak
  streakCard:      { borderRadius: 14, padding: 16, gap: 10, borderWidth: 1 },
  streakCardTitle: { fontSize: 13, fontWeight: "800" },
  streakRow:       { flexDirection: "row", alignItems: "center" },
  streakStat:      { flex: 1, alignItems: "center", gap: 3 },
  streakBig:       { fontSize: 20, fontWeight: "800" },
  streakLbl:       { fontSize: 10, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.3 },
  streakDiv:       { width: StyleSheet.hairlineWidth, height: 32, marginHorizontal: 8 },
  streakSub:       { fontSize: 11, textAlign: "center" },
  milestone:       { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
  milestoneIcon:   { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  milestoneLbl:    { flex: 1, fontSize: 13, fontWeight: "600" },
  freezeCard:      { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  freezeTitle:     { fontSize: 13, fontWeight: "700" },
  freezeSub:       { fontSize: 11, lineHeight: 16, marginTop: 2 },
});

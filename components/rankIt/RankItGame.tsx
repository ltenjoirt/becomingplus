import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../../context/GameSessionContext";
import { RANK_IT_END_ACTIONS, rankItEndView } from "../../lib/rankIt/endScreen";
import { useRankIt } from "../../lib/rankIt/useRankIt";
import { buildRankItInsights } from "../../lib/rankIt/model";
import { rankItCategoryById } from "../../constants/rankItCategories";
import { DraggableRankList } from "./DraggableRankList";
import { useGameRestart } from "../useGameRestart";
import { GameRestartButton, StartingOverOverlay } from "../GameRestartButton";
import { GameRulesButton } from "../GameRulesButton";
import { GAME_RULES } from "../../constants/gameRules";

// ── Rank It — game screen ─────────────────────────────────────────────────────
// Both partners drag the same 5 items into order; when both submit, the round
// reveals both rankings side by side with conversation insights. 3 rounds, then
// a completion screen. Theme tokens only; Continue Playing / Start Over / Delete
// come from the shared game-management system.
// ──────────────────────────────────────────────────────────────────────────────

interface Props {
  visible:     boolean;
  session:     GameSession | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  hasPartner:  boolean;
  onClose:     () => void;
  onPlayAgain?: () => void;
  onGameCompleted?: () => void;
}

export function RankItGame(props: Props) {
  const { visible, onClose } = props;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      {props.session ? <RankItContent {...props} session={props.session} /> : <Fallback onClose={onClose} />}
    </Modal>
  );
}

function Fallback({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 14 }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Pressable onPress={onClose} style={{ paddingVertical: 10, paddingHorizontal: 20 }}>
        <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Back</Text>
      </Pressable>
    </View>
  );
}

function RankItContent(props: Props & { session: GameSession }) {
  const { session, myCode, myName, partnerName, onClose } = props;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();

  const { view, busy, submit, advance } = useRankIt(session, session.id, myCode);
  const { restart, restarting } = useGameRestart(session.id);   // header Start Over (unchanged)
  const { playAgainSession } = useGameSessionActions();
  const [again, setAgain] = useState(false);
  // LOCAL (per-device) gate into the results screen. Never written to Firestore,
  // so one player tapping "See Results" never moves the other into results.
  const [viewedResults, setViewedResults] = useState(false);

  // Play Again (results screen): create ONE fresh shared session (race-safe) and
  // let play-game-session's guarded auto-hop move BOTH partners in. No explicit
  // navigation here (that would double-navigate the initiator).
  const playAgain = async () => {
    if (again) return;
    setAgain(true);
    const newId = await playAgainSession(session.id);
    if (!newId) { setAgain(false); Alert.alert("Couldn't start a new game", "Please try again."); }
  };

  // Final-round "See Results": record shared completion (advance — unchanged) AND
  // reveal results LOCALLY for the presser only. The partner is moved to the
  // See Results GATE (not results) and stays there until they tap it themselves.
  const seeResults = () => { setViewedResults(true); advance(); };

  const category = view.category;
  const [order, setOrder] = useState<string[]>([]);
  // Reset the working order to the category's default whenever a new round's
  // ranking begins.
  useEffect(() => {
    if (view.state === "ranking" && category) setOrder(category.items.map(i => i.id));
  }, [category?.id, view.state]);

  const Header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
        <Ionicons name="close" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Rank It</Text>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <GameRulesButton rules={GAME_RULES.rank_it} title="Rank It" color={colors.primary} />
        <GameRestartButton onPress={restart} color={colors.mutedForeground} disabled={restarting} />
      </View>
    </View>
  );

  const RoundBadge = view.roundNumber > 0
    ? <Text style={[S.roundBadge, { color: colors.mutedForeground }]}>ROUND {view.roundNumber} OF {view.totalRounds}</Text>
    : null;

  const Primary = ({ label, onPress, disabled, loading, style }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; style?: any }) => (
    <Pressable style={[S.primaryWrap, style, disabled && { opacity: 0.5 }]} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}>
      <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
        {loading ? <ActivityIndicator color={colors.onBrand} /> : <Text style={S.primaryTxt}>{label}</Text>}
      </LinearGradient>
    </Pressable>
  );

  // Synchronized results content (same rankings/winner/scores for both players).
  const resultsBody = (
    <View style={S.center}>
      <Text style={{ fontSize: 56 }}>🎉</Text>
      <Text style={[S.title, { color: colors.foreground }]}>Great conversation!</Text>
      <Text style={[S.sub, { color: colors.mutedForeground }]}>You explored {view.totalRounds} categories together.</Text>
      {RANK_IT_END_ACTIONS.map(a =>
        a.kind === "play_again"
          ? <Primary key={a.label} label={a.label} onPress={playAgain} disabled={again} loading={again} />
          : <Primary key={a.label} label={a.label} onPress={() => router.replace(a.route as any)} />
      )}
    </View>
  );

  // The one unsynchronized screen: each player taps "See Results" on their own.
  const seeResultsGate = (
    <View style={S.center}>
      <Text style={{ fontSize: 56 }}>📊</Text>
      <Text style={[S.title, { color: colors.foreground }]}>Your results are ready</Text>
      <Text style={[S.sub, { color: colors.mutedForeground }]}>See how you both ranked it — {partnerName} will see theirs whenever they're ready.</Text>
      <Primary label="See Results" onPress={() => setViewedResults(true)} />
    </View>
  );

  let body: React.ReactNode;
  switch (view.state) {
    case "loading":
      body = <View style={S.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
      break;

    case "ranking":
      body = category ? (
        <View style={{ flex: 1 }}>
          {/* Cards scroll; the Submit button + hint stay pinned above the safe area. */}
          <ScrollView contentContainerStyle={S.scroll} showsVerticalScrollIndicator={false}>
            {RoundBadge}
            <Text style={[S.title, { color: colors.foreground }]}>{category.title}</Text>
            <Text style={[S.sub, { color: colors.mutedForeground }]}>{category.prompt} — drag into your order.</Text>
            <View style={{ marginTop: 18 }}>
              <DraggableRankList items={category.items} order={order} onChange={setOrder} disabled={busy} />
            </View>
          </ScrollView>
          <View style={[S.footer, { paddingBottom: insets.bottom + 14, backgroundColor: colors.background, borderTopColor: colors.border + "26" }]}>
            <Primary label="Submit Ranking" onPress={() => submit(order)} disabled={busy || order.length !== category.items.length} loading={busy} style={{ marginTop: 0 }} />
            <Text style={[S.hint, { color: colors.mutedForeground }]}>{partnerName} won't see your order until you both submit.</Text>
          </View>
        </View>
      ) : <View style={S.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
      break;

    case "waiting_for_partner":
      body = (
        <View style={S.center}>
          {RoundBadge}
          <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 10 }} />
          <Text style={[S.title, { color: colors.foreground }]}>Ranking locked in</Text>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>Waiting for {partnerName} to finish ranking…</Text>
        </View>
      );
      break;

    case "reveal": {
      const cat = category!;
      const mine = view.myOrder ?? [];
      const theirs = view.partnerOrder ?? [];
      const insights = buildRankItInsights(mine, theirs, cat, myName, partnerName);
      const isFinal = view.roundNumber >= view.totalRounds;
      // On the FINAL round, "See Results" is a local transition — if this device
      // already tapped it, show the (synchronized) results now, optimistically,
      // without waiting for the shared completion write to round-trip.
      if (rankItEndView({ completed: false, isFinalReveal: isFinal, viewedResults }) === "results") {
        body = resultsBody; break;
      }
      body = (
        <ScrollView contentContainerStyle={[S.scroll, { paddingBottom: insets.bottom + 28 }]} showsVerticalScrollIndicator={false}>
          {RoundBadge}
          <Text style={[S.title, { color: colors.foreground }]}>{cat.title}</Text>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>Here's how you each ranked it.</Text>

          <View style={S.columns}>
            <RankColumn title={myName} order={mine} categoryId={cat.id} colors={colors} S={S} />
            <RankColumn title={partnerName} order={theirs} categoryId={cat.id} colors={colors} S={S} />
          </View>

          <InsightBlock label="You agree on" icon="checkmark-circle-outline" lines={insights.agreements} empty="No exact matches this round." colors={colors} S={S} />
          <InsightBlock label="Biggest difference" icon="swap-vertical-outline" lines={insights.differences} empty="You were pretty aligned!" colors={colors} S={S} />
          <InsightBlock label="Worth talking about" icon="chatbubbles-outline" lines={insights.observations} empty="" colors={colors} S={S} />

          {/* Final round → local "See Results"; earlier rounds → shared "Next Round". */}
          <Primary label={isFinal ? "See Results" : "Next Round"} onPress={isFinal ? seeResults : advance} disabled={busy} loading={busy} />
        </ScrollView>
      );
      break;
    }

    case "completed":
      // The game is completed (synchronized). Whether this device sees the results
      // or the local "See Results" gate depends ONLY on this device's own tap —
      // one player viewing results never pulls the other in.
      body = rankItEndView({ completed: true, isFinalReveal: false, viewedResults }) === "results"
        ? resultsBody
        : seeResultsGate;
      break;

    default:
      body = <View style={S.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  return (
    <GestureHandlerRootView style={[S.root, { backgroundColor: colors.background }]}>
      {Header}
      <View style={{ flex: 1 }}>{body}</View>
      <StartingOverOverlay visible={restarting} />
    </GestureHandlerRootView>
  );
}

function RankColumn({ title, order, categoryId, colors, S }: { title: string; order: string[]; categoryId: string; colors: FullThemeColors; S: any }) {
  const cat = rankItCategoryById(categoryId);
  const itemById = useMemo(() => Object.fromEntries((cat?.items ?? []).map(i => [i.id, i])), [categoryId]);
  return (
    <View style={{ flex: 1 }}>
      <Text style={[S.colTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
      <View style={{ gap: 8 }}>
        {order.map((id, i) => {
          const item = itemById[id];
          if (!item) return null;
          return (
            <View key={id} style={[S.revealRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[S.revealRank, { color: colors.mutedForeground }]}>{i + 1}</Text>
              <Text style={[S.revealLabel, { color: colors.foreground }]} numberOfLines={1}>{item.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function InsightBlock({ label, icon, lines, empty, colors, S }: { label: string; icon: any; lines: string[]; empty: string; colors: FullThemeColors; S: any }) {
  const shown = lines.length > 0 ? lines : (empty ? [empty] : []);
  if (shown.length === 0) return null;
  return (
    <View style={[S.insight, { backgroundColor: colors.primary + "0E", borderColor: colors.primary + "24" }]}>
      <View style={S.insightHead}>
        <Ionicons name={icon} size={16} color={colors.primary} />
        <Text style={[S.insightLabel, { color: colors.primary }]}>{label.toUpperCase()}</Text>
      </View>
      {shown.map((l, i) => (
        <Text key={i} style={[S.insightText, { color: colors.foreground }]}>{`•  ${l}`}</Text>
      ))}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },

  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 10 },
  scroll: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 16 },
  roundBadge: { fontSize: 12, fontWeight: "800", letterSpacing: 0.8, textAlign: "center", marginBottom: 10 },
  title: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5, textAlign: "center" },
  // Instructional text: lighter weight than the title so the category leads.
  sub: { fontSize: 14, fontWeight: "500", textAlign: "center", lineHeight: 20, marginTop: 4 },
  hint: { fontSize: 12.5, fontWeight: "500", textAlign: "center", marginTop: 10 },
  link: { fontSize: 14, fontWeight: "700" },

  // Pinned footer — always clear of the home indicator, button never obstructed.
  footer: { paddingHorizontal: 22, paddingTop: 14, borderTopWidth: 1 },

  columns: { flexDirection: "row", gap: 12, marginTop: 18 },
  colTitle: { fontSize: 13, fontWeight: "800", textAlign: "center", marginBottom: 10 },
  revealRow: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 10 },
  revealRank: { fontSize: 13, fontWeight: "700", width: 16 },
  revealLabel: { flex: 1, fontSize: 13.5, fontWeight: "600" },

  insight: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 5, marginTop: 14 },
  insightHead: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 2 },
  insightLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.5 },
  insightText: { fontSize: 14, fontWeight: "500", lineHeight: 20 },

  primaryWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 24 },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 17 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: c.onBrand },
});

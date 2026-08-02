import React, { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { GameRulesButton } from "./GameRulesButton";
import { GAME_RULES } from "../constants/gameRules";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import { buildSessionQuestionIds, PLAY_GAME_META } from "../lib/playTogetherGames";
import { useTurnGameFlow } from "./useTurnGameFlow";
import { dotsAndBoxes, dbScores, hIndex, vIndex, bIndex, DB_ROWS, DB_COLS, DBBoard } from "../lib/games/dotsAndBoxes";

// ── Dots & Boxes (Phase 5C) — reuses the Turn-Based Game Engine ───────────────
// Only board UI + rules-binding are new; turns (incl. the extra-turn mechanic),
// sync, replay, and history all come from useTurnGameFlow + GameSessionContext.
// A responsive 5×5 grid of dots with tappable edges (large touch bands), live
// scores, captured boxes tinted + initialed by owner, and end-game by score.
// ──────────────────────────────────────────────────────────────────────────────

const P1 = "#8B5CF6", P2 = "#EC4899", ACCENT = "#EC4899", ACCENT2 = "#F977B6";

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

export function DotsAndBoxesGameScreen(props: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);

  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="fullScreen">
      {!props.session ? (
        <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 28, gap: 14 }]}>
          <Ionicons name="alert-circle-outline" size={44} color={colors.mutedForeground} />
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>This game couldn't be found.</Text>
          <Pressable onPress={props.onClose} style={{ paddingVertical: 12, paddingHorizontal: 24 }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: ACCENT }}>Back to Play Together</Text>
          </Pressable>
        </View>
      ) : (
        <Content {...props} session={props.session} colors={colors} insets={insets} S={S} />
      )}
    </Modal>
  );
}

function Content(props: Props & { session: GameSession; colors: FullThemeColors; insets: any; S: ReturnType<typeof makeStyles> }) {
  const { session, myCode, myName, partnerName, onClose, colors, insets, S } = props;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { startSession } = useGameSessionActions();

  const flow = useTurnGameFlow<DBBoard, { kind: "h" | "v"; index: number }>({
    session, myCode, myName, partnerName, def: dotsAndBoxes, onGameCompleted: props.onGameCompleted,
  });

  const [submitting, setSubmitting] = useState(false);
  const board = flow.board as DBBoard;
  const { s0, s1 } = dbScores(board);
  const myScore = flow.mySeat === 0 ? s0 : s1;
  const partnerScore = flow.mySeat === 0 ? s1 : s0;

  // Geometry
  const PAD = 18, DOT = 7, TOUCH = 26, EDGE_INSET = 6;
  const boardPx = Math.min(width - 40, 320);
  const step = boardPx / DB_COLS;
  const canvas = boardPx + PAD * 2;

  const seatColor = (seat: 0 | 1) => (seat === 0 ? P1 : P2);
  const seatInitial = (seat: 0 | 1) => ((seat === flow.mySeat ? myName : partnerName) || (seat === 0 ? "A" : "B")).charAt(0).toUpperCase();

  const tapEdge = async (kind: "h" | "v", index: number) => {
    if (submitting || !flow.myTurn || flow.phase !== "playing") return;
    const drawn = kind === "h" ? board.h[index] !== null : board.v[index] !== null;
    if (drawn) return;
    setSubmitting(true);
    await flow.move({ kind, index });
    setSubmitting(false);
  };

  const playAgain = async () => {
    const id = await startSession("dots_and_boxes", PLAY_GAME_META.dots_and_boxes.label, "separate", buildSessionQuestionIds("dots_and_boxes"));
    if (id) router.replace({ pathname: "/play-game-session", params: { sessionId: id } } as any);
  };

  const status =
    flow.phase === "loading" ? "Setting up the board…" :
    flow.phase === "over"    ? (flow.iWon ? `You won ${myScore}–${partnerScore}!` : flow.isDraw ? `It's a tie, ${myScore}–${partnerScore}.` : `${partnerName} won ${partnerScore}–${myScore}.`) :
    flow.myTurn ? "Your turn" : `${partnerName}'s turn`;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]}>Dots & Boxes</Text>
        <GameRulesButton rules={GAME_RULES.dots_and_boxes} title="Dots & Boxes" color={ACCENT} />
      </View>

      <ScrollView contentContainerStyle={{ alignItems: "center", padding: 16, paddingBottom: insets.bottom + 24, gap: 16 }} showsVerticalScrollIndicator={false}>
        {/* Scoreboard */}
        <View style={S.scoreRow}>
          <View style={[S.scoreCard, { backgroundColor: P1 + "16", borderColor: flow.mySeat === 0 && flow.myTurn && flow.phase === "playing" ? P1 : "transparent" }]}>
            <View style={[S.scoreDot, { backgroundColor: P1 }]} />
            <Text style={[S.scoreName, { color: colors.foreground }]} numberOfLines={1}>{flow.mySeat === 0 ? "You" : partnerName}</Text>
            <Text style={[S.scoreVal, { color: colors.foreground }]}>{s0}</Text>
          </View>
          <View style={[S.scoreCard, { backgroundColor: P2 + "16", borderColor: flow.mySeat === 1 && flow.myTurn && flow.phase === "playing" ? P2 : "transparent" }]}>
            <View style={[S.scoreDot, { backgroundColor: P2 }]} />
            <Text style={[S.scoreName, { color: colors.foreground }]} numberOfLines={1}>{flow.mySeat === 1 ? "You" : partnerName}</Text>
            <Text style={[S.scoreVal, { color: colors.foreground }]}>{s1}</Text>
          </View>
        </View>

        <View style={[S.statusChip, { backgroundColor: (flow.myTurn && flow.phase === "playing") ? ACCENT + "16" : colors.card, borderColor: (flow.myTurn && flow.phase === "playing") ? ACCENT + "40" : colors.border + "40" }]}>
          <Text style={[S.statusText, { color: colors.foreground }]} accessibilityLiveRegion="polite">{status}</Text>
        </View>

        {/* Board */}
        <View style={{ width: canvas, height: canvas }}>
          {/* Boxes (bottom layer) */}
          {Array.from({ length: DB_ROWS * DB_COLS }).map((_, i) => {
            const r = Math.floor(i / DB_COLS), c = i % DB_COLS;
            const owner = board.boxes[bIndex(r, c)];
            if (owner == null) return null;
            return (
              <View key={`b${i}`} pointerEvents="none" style={{
                position: "absolute", left: PAD + c * step + EDGE_INSET, top: PAD + r * step + EDGE_INSET,
                width: step - EDGE_INSET * 2, height: step - EDGE_INSET * 2, borderRadius: 8,
                backgroundColor: seatColor(owner) + "2E", alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ fontSize: step * 0.34, fontWeight: "900", color: seatColor(owner) }}>{seatInitial(owner)}</Text>
              </View>
            );
          })}

          {/* Horizontal edges */}
          {Array.from({ length: (DB_ROWS + 1) * DB_COLS }).map((_, i) => {
            const hr = Math.floor(i / DB_COLS), hc = i % DB_COLS;
            const seat = board.h[hIndex(hr, hc)];
            const drawn = seat !== null;
            const playable = flow.myTurn && flow.phase === "playing" && !drawn && !submitting;
            return (
              <Pressable key={`h${i}`} onPress={() => tapEdge("h", hIndex(hr, hc))} disabled={!playable} hitSlop={6}
                accessibilityRole="button" accessibilityState={{ disabled: !playable }}
                accessibilityLabel={`Horizontal edge row ${hr + 1}, column ${hc + 1}${drawn ? ", drawn" : playable ? ", tap to draw" : ""}`}
                style={{ position: "absolute", left: PAD + hc * step, top: PAD + hr * step - TOUCH / 2, width: step, height: TOUCH, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: step - DOT * 1.6, height: drawn ? 6 : 4, borderRadius: 3, backgroundColor: drawn ? seatColor(seat as 0 | 1) : colors.border + "70" }} />
              </Pressable>
            );
          })}

          {/* Vertical edges */}
          {Array.from({ length: DB_ROWS * (DB_COLS + 1) }).map((_, i) => {
            const vr = Math.floor(i / (DB_COLS + 1)), vc = i % (DB_COLS + 1);
            const seat = board.v[vIndex(vr, vc)];
            const drawn = seat !== null;
            const playable = flow.myTurn && flow.phase === "playing" && !drawn && !submitting;
            return (
              <Pressable key={`v${i}`} onPress={() => tapEdge("v", vIndex(vr, vc))} disabled={!playable} hitSlop={6}
                accessibilityRole="button" accessibilityState={{ disabled: !playable }}
                accessibilityLabel={`Vertical edge row ${vr + 1}, column ${vc + 1}${drawn ? ", drawn" : playable ? ", tap to draw" : ""}`}
                style={{ position: "absolute", left: PAD + vc * step - TOUCH / 2, top: PAD + vr * step, width: TOUCH, height: step, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: drawn ? 6 : 4, height: step - DOT * 1.6, borderRadius: 3, backgroundColor: drawn ? seatColor(seat as 0 | 1) : colors.border + "70" }} />
              </Pressable>
            );
          })}

          {/* Dots (top layer, non-interactive) */}
          {Array.from({ length: (DB_ROWS + 1) * (DB_COLS + 1) }).map((_, i) => {
            const r = Math.floor(i / (DB_COLS + 1)), c = i % (DB_COLS + 1);
            return (
              <View key={`d${i}`} pointerEvents="none" style={{
                position: "absolute", left: PAD + c * step - DOT / 2, top: PAD + r * step - DOT / 2,
                width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.foreground,
              }} />
            );
          })}
        </View>

        {flow.phase === "over" && (
          <View style={{ width: "100%", maxWidth: 340, gap: 10, marginTop: 2 }}>
            <Pressable style={S.primaryWrap} onPress={playAgain} accessibilityRole="button" accessibilityLabel="Play again">
              <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Play Again</Text></LinearGradient>
            </Pressable>
            <Pressable style={[S.secondary, { borderColor: colors.border + "80" }]} onPress={() => router.replace("/play-together" as any)} accessibilityRole="button" accessibilityLabel="Back to Play Together"><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Back to Play Together</Text></Pressable>
            <Pressable style={S.doneBtn} onPress={() => router.replace("/(tabs)" as any)} accessibilityRole="button" accessibilityLabel="Return home"><Text style={[S.doneTxt, { color: colors.mutedForeground }]}>Return Home</Text></Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },

  scoreRow: { flexDirection: "row", gap: 12, width: "100%", maxWidth: 340 },
  scoreCard: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, borderWidth: 2, paddingHorizontal: 14, paddingVertical: 11 },
  scoreDot: { width: 12, height: 12, borderRadius: 6 },
  scoreName: { flex: 1, fontSize: 14, fontWeight: "700" },
  scoreVal: { fontSize: 20, fontWeight: "900" },

  statusChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  statusText: { fontSize: 17, fontWeight: "800" },

  primaryWrap: { borderRadius: 16, overflow: "hidden", width: "100%" },
  primary: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondary: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 15, alignItems: "center" },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  doneBtn: { marginTop: 4, paddingVertical: 10, alignItems: "center" },
  doneTxt: { fontSize: 14, fontWeight: "700" },
});

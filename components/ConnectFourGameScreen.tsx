import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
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
import { connectFour, CFBoard, CF_ROWS, CF_COLS, lowestEmptyRow } from "../lib/games/connectFour";

// ── Connect Four (Phase 5B) — reuses the Turn-Based Game Engine ───────────────
// Only the board UI + drop animation are new; turns, sync, replay, history all
// come from useTurnGameFlow + GameSessionContext (identical to Tic Tac Toe). A
// responsive 6×7 grid of column tap-targets (tap a column → gravity drop), full
// columns disabled, off-turn board disabled, a quick natural checker-drop
// animation that never blocks play, and the winning four highlighted.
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

export function ConnectFourGameScreen(props: Props) {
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

  const flow = useTurnGameFlow<CFBoard, { col: number }>({
    session, myCode, myName, partnerName, def: connectFour, onGameCompleted: props.onGameCompleted,
  });

  const [submitting, setSubmitting] = useState(false);
  const board = flow.board as CFBoard;
  const line = flow.outcome.line ?? [];

  // Board sizing — fit 7 columns to the screen (small iPhones included).
  const gap = 5;
  const boardInner = Math.min(width - 28, 372);
  const cell = Math.floor((boardInner - gap * (CF_COLS + 1)) / CF_COLS);
  const colHeight = cell * CF_ROWS + gap * (CF_ROWS + 1);

  // ── Drop animation ──────────────────────────────────────────────────────────
  // Detect the newly filled cell by diffing the previous board, then drop that
  // one checker in from above. Purely visual — state is already committed, so
  // play is never blocked (the next move can start mid-animation).
  const prevBoard = useRef<CFBoard>(board);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const dropY = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const prev = prevBoard.current;
    let changed = -1;
    for (let i = 0; i < board.length; i++) { if (prev[i] === null && board[i] !== null) { changed = i; break; } }
    prevBoard.current = board;
    if (changed >= 0) {
      const row = Math.floor(changed / CF_COLS);
      setDropIndex(changed);
      dropY.setValue(-(row + 1) * (cell + gap));            // start above the board
      Animated.timing(dropY, { toValue: 0, duration: 420, easing: Easing.bounce, useNativeDriver: true })
        .start(() => setDropIndex(prev2 => (prev2 === changed ? null : prev2)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board]);

  const myMark = flow.mySeat === 0 ? P1 : P2;

  const dropInColumn = async (col: number) => {
    if (submitting || !flow.myTurn) return;
    if (lowestEmptyRow(board, col) < 0) return;             // full column
    setSubmitting(true);
    await flow.move({ col });
    setSubmitting(false);
  };

  const playAgain = async () => {
    const id = await startSession("connect_four", PLAY_GAME_META.connect_four.label, "separate", buildSessionQuestionIds("connect_four"));
    if (id) router.replace({ pathname: "/play-game-session", params: { sessionId: id } } as any);
  };

  const status =
    flow.phase === "loading" ? "Setting up the board…" :
    flow.phase === "over"    ? (flow.iWon ? "You won! 🎉" : flow.isDraw ? "It's a draw." : `${partnerName} won.`) :
    flow.myTurn ? "Your turn" : `${partnerName}'s turn`;

  const discColor = (v: 0 | 1 | null) => (v === 0 ? P1 : v === 1 ? P2 : null);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]}>Connect Four</Text>
        <GameRulesButton rules={GAME_RULES.connect_four} title="Connect Four" color={ACCENT} />
      </View>

      <ScrollView contentContainerStyle={{ alignItems: "center", padding: 14, paddingBottom: insets.bottom + 24, gap: 16 }} showsVerticalScrollIndicator={false}>
        <View style={[S.statusChip, { backgroundColor: (flow.myTurn && flow.phase === "playing") ? ACCENT + "16" : colors.card, borderColor: (flow.myTurn && flow.phase === "playing") ? ACCENT + "40" : colors.border + "40" }]}>
          {flow.phase === "playing" && <View style={[S.turnDot, { backgroundColor: flow.myTurn ? myMark : colors.mutedForeground }]} />}
          <Text style={[S.statusText, { color: colors.foreground }]} accessibilityLiveRegion="polite">{status}</Text>
        </View>
        {flow.phase === "playing" && (
          <View style={S.youAreRow}>
            <View style={[S.youDot, { backgroundColor: myMark }]} />
            <Text style={[S.youAre, { color: colors.mutedForeground }]}>You are the {flow.mySeat === 0 ? "purple" : "pink"} checkers</Text>
          </View>
        )}

        {/* Board — 7 column tap-targets, each a stack of 6 slots */}
        <View style={[S.board, { padding: gap, backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          {Array.from({ length: CF_COLS }).map((_, col) => {
            const full = lowestEmptyRow(board, col) < 0;
            const playable = flow.myTurn && flow.phase === "playing" && !full && !submitting;
            const nextRow = lowestEmptyRow(board, col);
            return (
              <Pressable
                key={col}
                onPress={() => dropInColumn(col)}
                disabled={!playable}
                accessibilityRole="button"
                accessibilityState={{ disabled: !playable }}
                accessibilityLabel={full ? `Column ${col + 1}, full` : `Column ${col + 1}${playable ? `, tap to drop your checker` : ""}`}
                style={[S.column, { width: cell + gap, height: colHeight, opacity: full && flow.phase === "playing" ? 0.55 : 1 }]}
              >
                {Array.from({ length: CF_ROWS }).map((__, row) => {
                  const i = row * CF_COLS + col;
                  const v = board[i] as 0 | 1 | null;
                  const c = discColor(v);
                  const inWin = line.includes(i);
                  const isDropping = dropIndex === i;
                  const disc = (
                    <View style={[S.disc, { width: cell * 0.82, height: cell * 0.82, backgroundColor: c ?? "transparent", borderColor: inWin ? "#FFFFFF" : "transparent", borderWidth: inWin ? 3 : 0 }]} />
                  );
                  return (
                    <View key={row} style={[S.slot, { width: cell, height: cell, marginTop: gap, borderRadius: cell / 2, backgroundColor: colors.background }]}>
                      {c && (isDropping
                        ? <Animated.View style={{ transform: [{ translateY: dropY }] }}>{disc}</Animated.View>
                        : disc)}
                    </View>
                  );
                })}
              </Pressable>
            );
          })}
        </View>

        {flow.phase === "over" && (
          <View style={{ width: "100%", maxWidth: 372, gap: 10, marginTop: 2 }}>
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

  statusChip: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  turnDot: { width: 9, height: 9, borderRadius: 5 },
  statusText: { fontSize: 17, fontWeight: "800" },
  youAreRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  youDot: { width: 12, height: 12, borderRadius: 6 },
  youAre: { fontSize: 13, fontWeight: "600" },

  board: { flexDirection: "row", borderRadius: 18, borderWidth: 1 },
  column: { alignItems: "center", justifyContent: "flex-start" },
  slot: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  disc: { borderRadius: 999 },

  primaryWrap: { borderRadius: 16, overflow: "hidden", width: "100%" },
  primary: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondary: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 15, alignItems: "center" },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  doneBtn: { marginTop: 4, paddingVertical: 10, alignItems: "center" },
  doneTxt: { fontSize: 14, fontWeight: "700" },
});

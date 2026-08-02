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
import { ticTacToe, TTTBoard } from "../lib/games/ticTacToe";

// ── Tic Tac Toe (Phase 5A) — the first game on the Turn-Based Engine ──────────
// UI + rules-binding only; all multiplayer logic lives in useTurnGameFlow +
// GameSessionContext. Renders a responsive 3×3 board (large tap targets, light/
// dark, small iPhones), a live "Your turn / Partner's turn" status, disables the
// board for the inactive player, highlights the winning line, and offers Play
// Again / Back to Play Together / Return Home when the game ends.
// ──────────────────────────────────────────────────────────────────────────────

const X_COLOR = "#8B5CF6", O_COLOR = "#EC4899", ACCENT = "#EC4899", ACCENT2 = "#F977B6";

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

export function TicTacToeGameScreen(props: Props) {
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

  const flow = useTurnGameFlow<TTTBoard, { cell: number }>({
    session, myCode, myName, partnerName, def: ticTacToe, onGameCompleted: props.onGameCompleted,
  });

  const [submitting, setSubmitting] = useState(false);

  const boardSize = Math.min(width - 40, 360);
  const gap = 10;
  const cell = (boardSize - gap * 2) / 3;
  const line = flow.outcome.line ?? [];

  const myMark = flow.mySeat === 0 ? "✕" : "◯";

  const tapCell = async (i: number) => {
    if (submitting || !flow.myTurn) return;
    if ((flow.board as TTTBoard)[i] !== null) return; // occupied cells only
    setSubmitting(true);
    await flow.move({ cell: i });
    setSubmitting(false);
  };

  const playAgain = async () => {
    const id = await startSession("tic_tac_toe", PLAY_GAME_META.tic_tac_toe.label, "separate", buildSessionQuestionIds("tic_tac_toe"));
    if (id) router.replace({ pathname: "/play-game-session", params: { sessionId: id } } as any);
  };

  const status =
    flow.phase === "loading" ? "Setting up the board…" :
    flow.phase === "over"    ? (flow.iWon ? "You won! 🎉" : flow.isDraw ? "It's a draw." : `${partnerName} won.`) :
    flow.myTurn ? "Your turn" : `${partnerName}'s turn`;

  const markFor = (v: 0 | 1 | null) => (v === null ? "" : v === 0 ? "✕" : "◯");
  const markColor = (v: 0 | 1 | null) => (v === 0 ? X_COLOR : O_COLOR);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]}>Tic Tac Toe</Text>
        <GameRulesButton rules={GAME_RULES.tic_tac_toe} title="Tic Tac Toe" color={ACCENT} />
      </View>

      <ScrollView contentContainerStyle={{ alignItems: "center", padding: 20, paddingBottom: insets.bottom + 28, gap: 18 }} showsVerticalScrollIndicator={false}>
        {/* Status / turn indicator */}
        <View style={[S.statusChip, { backgroundColor: (flow.myTurn && flow.phase === "playing") ? ACCENT + "16" : colors.card, borderColor: (flow.myTurn && flow.phase === "playing") ? ACCENT + "40" : colors.border + "40" }]}>
          {flow.phase === "playing" && (
            <View style={[S.turnDot, { backgroundColor: flow.myTurn ? ACCENT : colors.mutedForeground }]} />
          )}
          <Text style={[S.statusText, { color: colors.foreground }]} accessibilityLiveRegion="polite">{status}</Text>
        </View>
        {flow.phase === "playing" && (
          <Text style={[S.youAre, { color: colors.mutedForeground }]}>You are {myMark === "✕" ? "✕ (X)" : "◯ (O)"}</Text>
        )}

        {/* Board */}
        <View style={[S.board, { width: boardSize, height: boardSize, gap }]}>
          {(flow.board as TTTBoard).map((v, i) => {
            const inWin = line.includes(i);
            const playable = flow.myTurn && flow.phase === "playing" && v === null && !submitting;
            return (
              <Pressable
                key={i}
                onPress={() => tapCell(i)}
                disabled={!playable}
                accessibilityRole="button"
                accessibilityState={{ disabled: !playable }}
                accessibilityLabel={
                  v === null
                    ? `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}, empty${playable ? ", tap to place your mark" : ""}`
                    : `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}, ${v === flow.mySeat ? "your" : `${partnerName}'s`} ${markFor(v)}`
                }
                style={[
                  S.cell,
                  { width: cell, height: cell, backgroundColor: inWin ? ACCENT + "22" : colors.card, borderColor: inWin ? ACCENT : colors.border + "50" },
                ]}
              >
                <Text style={[S.mark, { color: markColor(v), fontSize: cell * 0.5 }]}>{markFor(v)}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* End-game actions */}
        {flow.phase === "over" && (
          <View style={{ width: "100%", maxWidth: 360, gap: 10, marginTop: 4 }}>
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
  youAre: { fontSize: 13, fontWeight: "600" },

  board: { flexDirection: "row", flexWrap: "wrap" },
  cell: { borderRadius: 16, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  mark: { fontWeight: "900" },

  primaryWrap: { borderRadius: 16, overflow: "hidden", width: "100%" },
  primary: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondary: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 15, alignItems: "center" },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  doneBtn: { marginTop: 4, paddingVertical: 10, alignItems: "center" },
  doneTxt: { fontSize: 14, fontWeight: "700" },
});

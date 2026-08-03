import React, { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { GameRulesButton } from "./GameRulesButton";
import { GAME_RULES } from "../constants/gameRules";
import Svg, { Line, Circle } from "react-native-svg";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import { buildSessionQuestionIds, PLAY_GAME_META } from "../lib/playTogetherGames";
import { useTurnGameFlow } from "./useTurnGameFlow";
import { hangman, HANGMAN_MAX_WRONG, HANGMAN_CATEGORIES, hangmanBoardForCategory, HangmanCategoryKey } from "../lib/games/hangman";
import { WordGameState, maskedWord, wrongCount, wrongGuesses, isCorrectGuess } from "../lib/wordGame";

// ── Hangman (Phase 5D) — reuses the Word Game + Turn-Based engines ────────────
// Only the board UI + rules-binding are new. Cooperative: both partners guess
// letters toward one hidden word, alternating turns; correct guesses reveal all
// matches, wrong guesses add a gallows part; solved = shared win, out of guesses
// = shared loss. All sync/turns/replay/history come from useTurnGameFlow.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#EC4899", ACCENT2 = "#F977B6", WRONG = "#E1607E";
const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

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

export function HangmanGameScreen(props: Props) {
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

// Progressive gallows figure — parts appear as wrong guesses accumulate.
function HangmanFigure({ wrong, color }: { wrong: number; color: string }) {
  return (
    <Svg width={132} height={150} viewBox="0 0 132 150">
      {/* gallows */}
      <Line x1={12} y1={144} x2={86} y2={144} stroke={color} strokeWidth={4} strokeLinecap="round" />
      <Line x1={34} y1={144} x2={34} y2={12} stroke={color} strokeWidth={4} strokeLinecap="round" />
      <Line x1={34} y1={12} x2={92} y2={12} stroke={color} strokeWidth={4} strokeLinecap="round" />
      <Line x1={92} y1={12} x2={92} y2={26} stroke={color} strokeWidth={3} strokeLinecap="round" />
      {/* figure */}
      {wrong >= 1 && <Circle cx={92} cy={38} r={12} stroke={color} strokeWidth={3} fill="none" />}
      {wrong >= 2 && <Line x1={92} y1={50} x2={92} y2={92} stroke={color} strokeWidth={3} strokeLinecap="round" />}
      {wrong >= 3 && <Line x1={92} y1={62} x2={74} y2={78} stroke={color} strokeWidth={3} strokeLinecap="round" />}
      {wrong >= 4 && <Line x1={92} y1={62} x2={110} y2={78} stroke={color} strokeWidth={3} strokeLinecap="round" />}
      {wrong >= 5 && <Line x1={92} y1={92} x2={76} y2={116} stroke={color} strokeWidth={3} strokeLinecap="round" />}
      {wrong >= 6 && <Line x1={92} y1={92} x2={108} y2={116} stroke={color} strokeWidth={3} strokeLinecap="round" />}
    </Svg>
  );
}

function Content(props: Props & { session: GameSession; colors: FullThemeColors; insets: any; S: ReturnType<typeof makeStyles> }) {
  const { session, myCode, myName, partnerName, onClose, colors, insets, S } = props;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { startSession, findOrStartSession } = useGameSessionActions();

  // Deferred board init: the word is only drawn AFTER the starter picks a category.
  const flow = useTurnGameFlow<WordGameState, { letter: string }>({
    session, myCode, myName, partnerName, def: hangman, onGameCompleted: props.onGameCompleted,
    autoInit: false,
  });

  const isChooser = session.createdBy === myCode;   // only the starter picks the category
  const [choosing, setChoosing] = useState(false);
  const chooseCategory = async (key: HangmanCategoryKey) => {
    if (choosing) return;
    setChoosing(true);
    // initBoard is race-safe (engine writes the board only if none exists), so
    // both partners end up on the ONE shared word from the chosen category.
    await flow.initBoard(hangmanBoardForCategory(key));
    setChoosing(false);
  };

  const [submitting, setSubmitting] = useState(false);
  const state = flow.board as WordGameState;
  const wrong = wrongCount(state);
  const wrongList = wrongGuesses(state);
  const masked = maskedWord(state);

  const kbWidth = Math.min(width - 24, 360);
  const gap = 6;
  const keyW = Math.floor((kbWidth - gap * 6) / 7);

  const tapLetter = async (L: string) => {
    if (submitting || !flow.myTurn || flow.phase !== "playing") return;
    if (state.guessed.includes(L)) return;      // no repeated guesses
    setSubmitting(true);
    await flow.move({ letter: L });
    setSubmitting(false);
  };

  const playAgain = async () => {
    // Race-safe shared create/join so both partners land in ONE new session.
    const id = await findOrStartSession("hangman", PLAY_GAME_META.hangman.label, "separate", buildSessionQuestionIds("hangman"));
    if (id) router.replace({ pathname: "/play-game-session", params: { sessionId: id } } as any);
  };

  // ── Pre-game: the STARTER picks a category; the partner waits (Phase 3) ──
  // Until the shared board (word) exists, no gameplay is shown. Only the starter
  // sees the picker, so both partners can't choose different categories.
  if (!flow.initialized) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={[S.navTitle, { color: colors.foreground }]}>Hangman</Text>
          <View style={{ width: 40 }} />
        </View>
        {isChooser ? (
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
            <Text style={[S.selTitle, { color: colors.foreground }]}>Choose a category</Text>
            <Text style={[S.selSub, { color: colors.mutedForeground }]}>Pick the theme for your word — {partnerName} is waiting for you.</Text>
            <View style={{ gap: 10, marginTop: 18 }}>
              {HANGMAN_CATEGORIES.map(c => (
                <Pressable key={c.key} onPress={() => chooseCategory(c.key)} disabled={choosing} style={[S.catRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }, choosing && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={c.label}>
                  <View style={[S.catIcon, { backgroundColor: ACCENT + "16" }]}><Ionicons name={c.icon as any} size={18} color={ACCENT} /></View>
                  <Text style={[S.catLabel, { color: colors.foreground }]}>{c.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
                </Pressable>
              ))}
            </View>
          </ScrollView>
        ) : (
          <View style={S.selWait}>
            <Ionicons name="hourglass-outline" size={40} color={ACCENT} />
            <Text style={[S.selTitle, { color: colors.foreground, marginTop: 12, textAlign: "center" }]}>Getting the game ready</Text>
            <Text style={[S.selSub, { color: colors.mutedForeground, textAlign: "center" }]}>{partnerName} is choosing a category…</Text>
          </View>
        )}
      </View>
    );
  }

  const status =
    flow.phase === "loading" ? "Setting up the word…" :
    flow.phase === "over"    ? (flow.isWin ? "You solved it together! 🎉" : "Out of guesses.") :
    flow.myTurn ? "Your turn to guess" : `${partnerName}'s turn`;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]}>Hangman</Text>
        <GameRulesButton rules={GAME_RULES.hangman} title="Hangman" color={ACCENT} />
      </View>

      <ScrollView contentContainerStyle={{ alignItems: "center", padding: 16, paddingBottom: insets.bottom + 24, gap: 14 }} showsVerticalScrollIndicator={false}>
        {flow.phase !== "loading" && (
          <Text style={[S.category, { color: ACCENT }]}>{state.category.toUpperCase()}</Text>
        )}

        <HangmanFigure wrong={wrong} color={colors.foreground} />
        <Text style={[S.misses, { color: colors.mutedForeground }]}>Misses: {wrong} / {HANGMAN_MAX_WRONG}</Text>

        <View style={[S.statusChip, { backgroundColor: (flow.myTurn && flow.phase === "playing") ? ACCENT + "16" : colors.card, borderColor: (flow.myTurn && flow.phase === "playing") ? ACCENT + "40" : colors.border + "40" }]}>
          <Text style={[S.statusText, { color: colors.foreground }]} accessibilityLiveRegion="polite">{status}</Text>
        </View>

        {/* Masked word */}
        <View style={S.wordWrap} accessibilityLabel={`Word: ${masked.map(m => (m.revealed ? m.ch : "blank")).join(" ")}`}>
          {masked.map((m, i) => (
            !m.isLetter
              ? <View key={i} style={{ width: keyW * 0.5 }} />
              : <View key={i} style={S.letterSlot}>
                  <Text style={[S.letterChar, { color: colors.foreground }]}>{m.revealed ? m.ch : ""}</Text>
                  <View style={[S.letterUnderline, { backgroundColor: colors.foreground + "88" }]} />
                </View>
          ))}
        </View>

        {/* Wrong letters */}
        {wrongList.length > 0 && (
          <Text style={[S.wrongList, { color: WRONG }]}>Not in the word: {wrongList.join(" ")}</Text>
        )}

        {/* Keyboard */}
        {flow.phase !== "over" && (
          <View style={[S.keyboard, { width: kbWidth, gap }]}>
            {LETTERS.map(L => {
              const guessed = state.guessed.includes(L);
              const correct = guessed && isCorrectGuess(state, L);
              const disabled = guessed || !flow.myTurn || flow.phase !== "playing" || submitting;
              return (
                <Pressable
                  key={L}
                  onPress={() => tapLetter(L)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ disabled }}
                  accessibilityLabel={guessed ? `${L}, already guessed, ${correct ? "correct" : "not in word"}` : `Guess ${L}`}
                  style={[
                    S.key,
                    { width: keyW, height: keyW * 1.15 },
                    guessed
                      ? { backgroundColor: correct ? ACCENT : colors.card, borderColor: correct ? ACCENT : colors.border + "40", opacity: correct ? 1 : 0.5 }
                      : { backgroundColor: colors.card, borderColor: colors.border + "70", opacity: (!flow.myTurn || flow.phase !== "playing") ? 0.55 : 1 },
                  ]}
                >
                  <Text style={[S.keyText, { color: guessed && correct ? "#fff" : colors.foreground }]}>{L}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* End game */}
        {flow.phase === "over" && (
          <View style={{ width: "100%", maxWidth: 360, gap: 10, marginTop: 6, alignItems: "center" }}>
            {flow.isLost && <Text style={[S.revealWord, { color: colors.foreground }]}>The word was “{state.answer}”.</Text>}
            <Pressable style={S.primaryWrap} onPress={playAgain} accessibilityRole="button" accessibilityLabel="Play again">
              <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Play Again</Text></LinearGradient>
            </Pressable>
            <Pressable style={[S.secondary, { borderColor: colors.border + "80", width: "100%" }]} onPress={() => router.replace("/play-together" as any)} accessibilityRole="button" accessibilityLabel="Back to Play Together"><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Back to Play Together</Text></Pressable>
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

  category: { fontSize: 12.5, fontWeight: "800", letterSpacing: 1 },
  misses: { fontSize: 13, fontWeight: "600" },

  // Category selection / waiting
  selTitle: { fontSize: 22, fontWeight: "900", letterSpacing: -0.4 },
  selSub: { fontSize: 14.5, fontWeight: "500", lineHeight: 21, marginTop: 8 },
  selWait: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 32 },
  catRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  catIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  catLabel: { flex: 1, fontSize: 16, fontWeight: "700" },
  statusChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  statusText: { fontSize: 16, fontWeight: "800" },

  wordWrap: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "flex-end", gap: 8, paddingHorizontal: 8 },
  letterSlot: { alignItems: "center", width: 24 },
  letterChar: { fontSize: 24, fontWeight: "900", height: 30 },
  letterUnderline: { width: 22, height: 3, borderRadius: 2 },
  wrongList: { fontSize: 13.5, fontWeight: "700", letterSpacing: 1 },

  keyboard: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  key: { alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1.5 },
  keyText: { fontSize: 18, fontWeight: "800" },

  revealWord: { fontSize: 16, fontWeight: "700", textAlign: "center", marginBottom: 2 },
  primaryWrap: { borderRadius: 16, overflow: "hidden", width: "100%" },
  primary: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondary: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 15, alignItems: "center" },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  doneBtn: { marginTop: 4, paddingVertical: 10, alignItems: "center" },
  doneTxt: { fontSize: 14, fontWeight: "700" },
});

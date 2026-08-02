import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Animated, Dimensions, Easing, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../../context/GameSessionContext";
import { useFinishSentence } from "../../lib/finishSentence/useFinishSentence";
import { FTS_RESPONSE_MAX } from "../../lib/finishSentence/model";
import { useReducedMotion } from "../../lib/useReducedMotion";
import { FinishSentenceFlipCard } from "./FinishSentenceCard";
import { FinishSentenceHistory } from "./FinishSentenceHistory";
import { FTS_REACTIONS } from "./reactions";
import { useGameRestart } from "../useGameRestart";
import { GameRestartButton, StartingOverOverlay } from "../GameRestartButton";
import { GameRulesButton } from "../GameRulesButton";
import { GAME_RULES } from "../../constants/gameRules";

// ── Finish the Sentence — TURN-BASED game screen (Phase 3, temporary UI) ──────
// This is a FUNCTIONAL but intentionally minimal presentation used to verify the
// multiplayer turn logic with two accounts. It renders every state of the round
// model and drives the shared service. Phases 4–8 replace the visuals (premium
// card + deck, draw/flip animation, polished selection / response / reveal
// screens) — the logic and this component's wiring stay the same. It uses ONLY
// centralized theme tokens (no hardcoded colors).
// ──────────────────────────────────────────────────────────────────────────────

// Per-round local draft key. Contains "::${sessionId}::" so the shared
// clearLocalGameState() purges it on Start Over / Delete like every other game.
const ftsDraftKey = (sessionId: string, roundId: string) => `usplus_ftsdraft::${sessionId}::${roundId}`;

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

export function FinishSentenceGame(props: Props) {
  const { visible, onClose } = props;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      {props.session
        ? <FinishSentenceContent {...props} session={props.session} />
        : <Fallback onClose={onClose} />}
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

function FinishSentenceContent(props: Props & { session: GameSession }) {
  const { session, myCode, myName, partnerName, onClose } = props;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = React.useMemo(() => makeStyles(colors), [colors]);

  const { view, busy, draw, choose, submit, advance, react } = useFinishSentence(session, session.id, myCode);
  const { restart, restarting } = useGameRestart(session.id);
  const { restartConversationGame } = useGameSessionActions();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [restartingGame, setRestartingGame] = useState(false);

  // Play Again — a brand-new game with fresh prompts. If the partner already
  // started it, hop into theirs instead of creating a duplicate.
  const playAgain = async () => {
    if (restartingGame) return;
    if (session.replacedBy) {
      router.replace({ pathname: "/play-game-session", params: { sessionId: session.replacedBy } } as any);
      return;
    }
    setRestartingGame(true);
    const newId = await restartConversationGame(session.id);
    if (newId) router.replace({ pathname: "/play-game-session", params: { sessionId: newId } } as any);
    else { setRestartingGame(false); Alert.alert("Couldn't start a new game", "Please try again."); }
  };

  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pendingDraw, setPendingDraw] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const hasHistory = (session.finishSentence?.rounds ?? []).some(r => r.status === "completed" && !!r.response);

  const round = view.round;
  const roundNo = view.roundNumber;
  const isCardPhase = view.state === "waiting_to_draw" || view.state === "choosing_prompt";

  const { width: screenW, height: screenH } = Dimensions.get("window");
  // Prominent centerpiece deck — larger than the original but dialed back ~10-15%
  // from the oversized version, occupying ~55-60% of the vertical space with
  // breathing room around it. Same premium aspect ratio; height-bounded so it
  // never overflows shorter devices.
  const cardW = Math.min(screenW - 64, 340);
  const cardH = Math.min(Math.round(cardW * 1.42), Math.round(screenH * 0.56));

  // Reset the prompt selection whenever the round or phase changes.
  useEffect(() => { setSelected(null); }, [round?.roundId, round?.status]);

  // ── Response draft preservation (Phase 7) ────────────────────────────────────
  // Restore any locally-saved draft when landing on the response for this round
  // (survives the app briefly backgrounding mid-typing); persist on every
  // keystroke; cleared on successful submit / Start Over / Delete.
  const isResponder = view.state === "waiting_for_response";
  useEffect(() => {
    let cancelled = false;
    setDraft("");
    if (isResponder && round?.roundId) {
      AsyncStorage.getItem(ftsDraftKey(session.id, round.roundId))
        .then(v => { if (!cancelled && v != null) setDraft(v); })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [round?.roundId, isResponder, session.id]);
  useEffect(() => {
    if (isResponder && round?.roundId) {
      AsyncStorage.setItem(ftsDraftKey(session.id, round.roundId), draft).catch(() => {});
    }
  }, [draft, isResponder, round?.roundId, session.id]);

  const handleSubmit = async () => {
    const text = draft.trim();
    if (!text || busy) return;             // prevent empty / duplicate submits
    const res = await submit(text);
    if (res.ok && round?.roundId) {
      setDraft("");
      AsyncStorage.removeItem(ftsDraftKey(session.id, round.roundId)).catch(() => {});
    }
  };

  // ── Flip animation (Phases 5–6) — native-driven RN Animated, no new deps ─────
  // The card flips IN PLACE to reveal the two prompts on the card: 0 = logo face
  // up, 1 = chooser face up. Driven by the live game state (choosing_prompt = 1),
  // so the flip reveals exactly when the drawn prompts arrive, and reconnection
  // restores the correct face instantly. Reduce Motion → snap, no flip.
  const flip  = useRef(new Animated.Value(view.state === "choosing_prompt" ? 1 : 0)).current;
  const lift  = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const flipAnim = useRef<Animated.CompositeAnimation | null>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    const target = view.state === "choosing_prompt" ? 1 : 0;
    if (firstRender.current || reduceMotion) {
      firstRender.current = false;
      flip.setValue(target); lift.setValue(0); scale.setValue(1);
      return;
    }
    flipAnim.current = Animated.sequence([
      Animated.parallel([
        Animated.timing(lift,  { toValue: target ? -22 : 0,  duration: 180, useNativeDriver: true }),
        Animated.timing(scale, { toValue: target ? 1.04 : 1, duration: 180, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(flip,  { toValue: target, duration: 460, useNativeDriver: true }),
        Animated.timing(lift,  { toValue: 0, duration: 460, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 460, useNativeDriver: true }),
      ]),
    ]);
    flipAnim.current.start();
    return () => flipAnim.current?.stop();
  }, [view.state, reduceMotion, flip, lift, scale]);

  // Gentle cross-fade between NON-flip state changes (the draw flip animates
  // itself, so skip fading that specific transition to avoid double motion).
  const bodyFade = useRef(new Animated.Value(1)).current;
  const prevState = useRef(view.state);
  useEffect(() => {
    const prev = prevState.current; prevState.current = view.state;
    const isDrawFlip = prev === "waiting_to_draw" && view.state === "choosing_prompt";
    if (reduceMotion || isDrawFlip) { bodyFade.setValue(1); return; }
    bodyFade.setValue(0);
    const a = Animated.timing(bodyFade, { toValue: 1, duration: 200, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [view.state, reduceMotion, bodyFade]);

  useEffect(() => () => { flipAnim.current?.stop(); }, []);

  // Smooth "grow" of the selected prompt (150–200ms ease). One Animated scale per
  // option; selecting one animates it up and the other back down. Reduce Motion → snap.
  const optScales = useRef<Record<string, Animated.Value>>({}).current;
  const getScale = (id: string) => {
    if (!optScales[id]) optScales[id] = new Animated.Value(1);
    return optScales[id];
  };
  useEffect(() => {
    (round?.promptOptions ?? []).forEach(o => {
      const target = selected === o.id ? 1.04 : 1;
      if (reduceMotion) { getScale(o.id).setValue(target); return; }
      Animated.timing(getScale(o.id), { toValue: target, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, round?.roundId, reduceMotion]);

  // Draw is triggered by tapping the deck; the flip is driven by the resulting
  // state change (above). Guarded so repeat taps can't fire a second draw.
  const handleDraw = async () => {
    if (busy || pendingDraw || view.state !== "waiting_to_draw") return;
    setPendingDraw(true);
    const res = await draw();
    if (!res.ok) setPendingDraw(false); // failed → allow retry; success → cleared on state change
  };
  useEffect(() => { if (view.state !== "waiting_to_draw") setPendingDraw(false); }, [view.state]);

  const Header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
        <Ionicons name="close" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Finish the Sentence</Text>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {hasHistory && (
          <Pressable onPress={() => setHistoryOpen(true)} hitSlop={12} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Round history">
            <Ionicons name="time-outline" size={22} color={colors.mutedForeground} />
          </Pressable>
        )}
        <GameRulesButton rules={GAME_RULES.finish_sentence} title="Finish the Sentence" color={colors.primary} />
        <GameRestartButton onPress={restart} color={colors.mutedForeground} disabled={restarting} />
      </View>
    </View>
  );

  const RoundBadge = roundNo > 0 ? (
    <Text style={[S.roundBadge, { color: colors.mutedForeground }]}>ROUND {roundNo} OF {view.totalRounds}</Text>
  ) : null;

  const Primary = ({ label, onPress, disabled, loading }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean }) => (
    <Pressable style={[S.primaryWrap, disabled && { opacity: 0.5 }]} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}>
      <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
        {loading ? <ActivityIndicator color={colors.onBrand} /> : <Text style={S.primaryTxt}>{label}</Text>}
      </LinearGradient>
    </Pressable>
  );

  const Waiting = ({ text }: { text: string }) => (
    <View style={S.center}>
      {RoundBadge}
      <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 10 }} />
      <Text style={[S.title, { color: colors.foreground }]}>Hang tight</Text>
      <Text style={[S.sub, { color: colors.mutedForeground }]}>{text}</Text>
    </View>
  );

  // The chooser lives on the BACK of the card (revealed by the flip). Options
  // come from the live round; selecting one highlights it with the brand
  // gradient; Send is disabled until a choice is made and locks it in.
  const chooserBack = (
    <View style={{ flex: 1 }}>
      <Text style={[S.backHeading, { color: colors.foreground }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
        Choose one for {partnerName}
      </Text>
      {/* Prompts fill the vertical space between title and button — no empty gap. */}
      <View style={{ flex: 1, gap: 14, marginTop: 18, marginBottom: 18 }}>
        {(round?.promptOptions ?? []).map(opt => {
          const on = selected === opt.id;
          return (
            <Animated.View key={opt.id} style={{ flex: 1, transform: [{ scale: getScale(opt.id) }] }}>
              <Pressable
                style={{ flex: 1 }}
                onPress={() => setSelected(opt.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={opt.text}
              >
                {on ? (
                  <LinearGradient
                    colors={colors.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[S.optionFill, S.optionSelected, { shadowColor: colors.brandGlow }]}
                  >
                    <Text style={S.backOptionOnText} numberOfLines={4} maxFontSizeMultiplier={1.3}>{opt.text}</Text>
                  </LinearGradient>
                ) : (
                  <View style={[S.optionFill, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}>
                    <Text style={[S.backOptionOffText, { color: colors.foreground }]} numberOfLines={4} maxFontSizeMultiplier={1.3}>{opt.text}</Text>
                  </View>
                )}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
      <Pressable
        onPress={() => selected && choose(selected)}
        disabled={!selected || busy}
        style={[S.sendBtnWrap, (!selected || busy) && { opacity: 0.5 }]}
        accessibilityRole="button"
        accessibilityLabel="Send to Partner"
      >
        <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.sendBtn}>
          {busy ? <ActivityIndicator color={colors.onBrand} /> : <Text style={S.sendBtnText}>Send to Partner</Text>}
        </LinearGradient>
      </Pressable>
    </View>
  );

  // The selector's card — same element in both waiting_to_draw and
  // choosing_prompt, so it FLIPS in place (not remount) between the two.
  const selectorCard = (
    <View style={S.center}>
      {RoundBadge}
      <Pressable
        onPress={handleDraw}
        disabled={view.state !== "waiting_to_draw" || busy || pendingDraw}
        accessibilityRole="button"
        accessibilityLabel={view.state === "waiting_to_draw" ? "Draw a card" : undefined}
      >
        <Animated.View style={{ transform: [{ translateY: lift }, { scale }] }}>
          <FinishSentenceFlipCard
            flip={flip}
            width={cardW}
            height={cardH}
            back={chooserBack}
            faceUp={view.state === "choosing_prompt" ? "back" : "front"}
          />
        </Animated.View>
      </Pressable>
      {view.state === "waiting_to_draw" && (
        <View style={{ alignItems: "center", marginTop: 36 }}>
          <Text style={[S.title, { color: colors.foreground }]}>Your Turn</Text>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>
            Tap the deck to draw a card for {partnerName}.
          </Text>
        </View>
      )}
    </View>
  );

  let body: React.ReactNode;
  switch (view.state) {
    case "loading":
      body = <View style={S.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
      break;

    case "waiting_to_draw":
    case "choosing_prompt":
      body = selectorCard;
      break;

    case "waiting_for_response":
      body = (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={insets.top + 8}>
          <ScrollView
            contentContainerStyle={[S.scroll, { paddingBottom: insets.bottom + 24 }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            {RoundBadge}
            <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center" }]}>
              {partnerName} chose this for you
            </Text>
            <View style={[S.promptCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <Text style={[S.promptText, { color: colors.foreground }]}>{round?.selectedPromptText}</Text>
            </View>
            <TextInput
              style={[S.input, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.primary + "40" }]}
              value={draft}
              onChangeText={setDraft}
              placeholder="Finish the sentence…"
              placeholderTextColor={colors.mutedForeground}
              multiline
              autoFocus
              maxLength={FTS_RESPONSE_MAX}
              accessibilityLabel={`Finish the sentence: ${round?.selectedPromptText ?? ""}`}
              returnKeyType="default"
            />
            <Text
              style={[S.count, { color: draft.length >= FTS_RESPONSE_MAX ? colors.primary : colors.mutedForeground }]}
              accessibilityLabel={`${draft.length} of ${FTS_RESPONSE_MAX} characters`}
            >
              {draft.length}/{FTS_RESPONSE_MAX}
            </Text>
            <Text style={[S.privacyHint, { color: colors.mutedForeground }]}>
              {partnerName} won't see your answer until you send it.
            </Text>
            <View style={{ marginTop: 14 }}>
              <Primary label="Submit" onPress={handleSubmit} disabled={!draft.trim() || busy} loading={busy} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      );
      break;

    case "round_reveal": {
      const selectorName  = round?.selectorUserId === myCode ? myName : partnerName;
      const responderName = round?.responderUserId === myCode ? myName : partnerName;
      const otherCode     = round?.selectorUserId === myCode ? round?.responderUserId : round?.selectorUserId;
      const myReaction    = round?.reactions?.[myCode];
      const theirReaction = otherCode ? round?.reactions?.[otherCode] : undefined;
      const theirReactionLabel = FTS_REACTIONS.find(r => r.id === theirReaction)?.label;
      body = (
        <ScrollView contentContainerStyle={S.scroll}>
          {RoundBadge}
          <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>The completed sentence</Text>

          {/* Both partners see the identical completed sentence. */}
          <View style={[S.promptCard, { backgroundColor: colors.card, borderColor: colors.border + "40", marginTop: 16 }]}>
            <Text style={[S.promptText, { color: colors.foreground }]}>{round?.selectedPromptText}</Text>
            <Text style={[S.answerText, { color: colors.primary }]}>{round?.response}</Text>
          </View>

          {/* Who chose it / who answered it. */}
          <View style={S.creditRow}>
            <View style={S.credit}>
              <Ionicons name="albums-outline" size={14} color={colors.mutedForeground} />
              <Text style={[S.creditText, { color: colors.mutedForeground }]}>{selectorName} chose</Text>
            </View>
            <View style={[S.creditDot, { backgroundColor: colors.border }]} />
            <View style={S.credit}>
              <Ionicons name="create-outline" size={14} color={colors.mutedForeground} />
              <Text style={[S.creditText, { color: colors.mutedForeground }]}>{responderName} finished</Text>
            </View>
          </View>

          <View style={S.reactionRow}>
            {FTS_REACTIONS.map(r => {
              const on = myReaction === r.id;
              return (
                <Pressable key={r.id} onPress={() => react(on ? null : r.id)} hitSlop={8}
                  style={[S.reactionChip, { borderColor: on ? colors.primary : colors.border + "60", backgroundColor: on ? colors.primary + "1A" : "transparent" }]}
                  accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={r.label}>
                  <Ionicons name={r.icon as any} size={15} color={on ? colors.primary : colors.mutedForeground} />
                  <Text style={[S.reactionText, { color: on ? colors.primary : colors.mutedForeground }]}>{r.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {theirReactionLabel && (
            <Text style={[S.partnerReacted, { color: colors.mutedForeground }]}>
              {partnerName} reacted: {theirReactionLabel}
            </Text>
          )}

          {view.isMyTurn
            ? <View style={{ marginTop: 22 }}>
                <Primary
                  label={view.roundNumber >= view.totalRounds ? "See Results" : "Next Turn"}
                  onPress={advance}
                  disabled={busy}
                  loading={busy}
                />
              </View>
            : <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center", marginTop: 20 }]}>
                {view.roundNumber >= view.totalRounds
                  ? `Waiting for ${partnerName} to finish the game…`
                  : `Waiting for ${partnerName} to start the next turn…`}
              </Text>}
        </ScrollView>
      );
      break;
    }

    case "completed":
      body = (
        <View style={S.center}>
          <Text style={{ fontSize: 56 }}>🎉</Text>
          <Text style={[S.title, { color: colors.foreground }]}>Great conversation!</Text>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>You completed {view.totalRounds} rounds.</Text>
          <Primary label="Play Again" onPress={playAgain} disabled={restartingGame} loading={restartingGame} />
          <Pressable onPress={() => router.replace("/play-together" as any)} style={{ paddingVertical: 12 }} accessibilityRole="button" accessibilityLabel="Try another game">
            <Text style={[S.link, { color: colors.primary }]}>Try Another Game</Text>
          </Pressable>
          <Pressable onPress={() => router.replace("/(tabs)" as any)} style={{ paddingVertical: 8 }} accessibilityRole="button" accessibilityLabel="Exit">
            <Text style={[S.link, { color: colors.mutedForeground }]}>Exit</Text>
          </Pressable>
        </View>
      );
      break;

    case "out_of_cards":
      body = (
        <View style={S.center}>
          <Text style={{ fontSize: 52 }}>🎉</Text>
          <Text style={[S.title, { color: colors.foreground }]}>You've used every card!</Text>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>Start over for a fresh set, or head back.</Text>
          <Primary label="Start Over" onPress={restart} loading={restarting} />
          <Pressable onPress={onClose} style={{ paddingVertical: 12 }}><Text style={[S.link, { color: colors.mutedForeground }]}>Back to Play Together</Text></Pressable>
        </View>
      );
      break;

    case "waiting_for_partner":
    default: {
      const waitText = round?.status === "choosing_prompt"
        ? `${partnerName} is choosing a sentence for you…`
        : round?.status === "waiting_for_response"
          ? `${partnerName} is finishing the sentence…`
          : `It's ${partnerName}'s turn to draw…`;
      body = <Waiting text={waitText} />;
      break;
    }
  }

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {Header}
      {/* Card phases animate via the flip itself, so they skip the cross-fade. */}
      {isCardPhase
        ? <View style={{ flex: 1 }}>{body}</View>
        : <Animated.View style={{ flex: 1, opacity: bodyFade }}>{body}</Animated.View>}
      <StartingOverOverlay visible={restarting} />
      <FinishSentenceHistory
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
        state={session.finishSentence}
        myCode={myCode}
        myName={myName}
        partnerName={partnerName}
      />
    </View>
  );
}


const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },

  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 10 },
  scroll: { padding: 22, paddingBottom: 40 },
  roundBadge: { fontSize: 12, fontWeight: "800", letterSpacing: 0.8, textAlign: "center", marginBottom: 8 },
  title: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5, textAlign: "center" },
  sub: { fontSize: 14.5, fontWeight: "600", textAlign: "center", lineHeight: 21, marginTop: 4 },
  link: { fontSize: 14, fontWeight: "700" },

  // On-card chooser (the flip card's back face)
  backHeading: { fontSize: 17, fontWeight: "900", letterSpacing: -0.3, textAlign: "center" },
  // Each option fills its share of the vertical space; centered text with roomy padding.
  optionFill: { flex: 1, borderRadius: 18, paddingHorizontal: 20, paddingVertical: 18, alignItems: "center", justifyContent: "center" },
  // Selected: brand gradient + a slightly stronger glow (scale handled via Animated).
  optionSelected: { shadowOpacity: 0.32, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  backOptionOffText: { fontSize: 17, fontWeight: "700", lineHeight: 23, textAlign: "center" },
  backOptionOnText: { fontSize: 17, fontWeight: "800", lineHeight: 23, textAlign: "center", color: c.onBrand },
  sendBtnWrap: { borderRadius: 16, overflow: "hidden" },
  sendBtn: { alignItems: "center", justifyContent: "center", paddingVertical: 15 },
  sendBtnText: { fontSize: 15.5, fontWeight: "800", color: c.onBrand },

  promptCard: { borderRadius: 20, borderWidth: 1, padding: 22, gap: 10 },
  promptText: { fontSize: 19, fontWeight: "700", lineHeight: 26 },
  answerText: { fontSize: 18, fontWeight: "700", lineHeight: 25 },
  creditRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 14 },
  credit: { flexDirection: "row", alignItems: "center", gap: 5 },
  creditText: { fontSize: 12.5, fontWeight: "700" },
  creditDot: { width: 3, height: 3, borderRadius: 1.5 },

  input: { minHeight: 120, borderRadius: 18, borderWidth: 1.5, padding: 16, fontSize: 16, lineHeight: 22, textAlignVertical: "top", marginTop: 16 },
  count: { fontSize: 12, fontWeight: "700", textAlign: "right", marginTop: 6 },
  privacyHint: { fontSize: 12.5, fontWeight: "600", textAlign: "center", marginTop: 10 },

  reactionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 18 },
  reactionChip: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  reactionText: { fontSize: 12.5, fontWeight: "700" },
  partnerReacted: { fontSize: 12.5, fontWeight: "600", fontStyle: "italic", textAlign: "center", marginTop: 10 },

  primaryWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 22 },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 17 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: c.onBrand },
});

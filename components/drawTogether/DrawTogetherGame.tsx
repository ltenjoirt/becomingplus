import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Animated, Dimensions, Easing, Modal, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../../context/GameSessionContext";
import { useReducedMotion } from "../../lib/useReducedMotion";
import { haptic } from "../../lib/playTogetherHaptics";
import type { SGStroke } from "../../lib/sketchGuess";
import {
  deriveView, totalDrawTimeMs, DT_TURN_SECONDS, DT_HANDOFF_SECONDS, isTurnExpired,
  DRAW_REACTIONS, DrawReactionId, DrawRound,
} from "../../lib/drawTogether/model";
import {
  ensureDrawTogetherInitialized, commitDrawStrokes, streamDrawStroke,
  beginDrawTurn, endDrawTurn, reactToDrawing, toggleDrawFavorite, saveDrawingToGallery,
  finalizeDrawTogether, setDrawReady, chooseDrawTopic,
} from "../../lib/drawTogether/service";
import { DRAW_CATEGORY_META, sampleDrawTopics } from "../../constants/drawPrompts";
import { SketchCanvas } from "../sketch/SketchCanvas";
import { SketchDrawTools } from "../sketch/SketchDrawTools";
import { GameTimer } from "../multiplayer/GameTimer";
import { useGameRestart } from "../useGameRestart";
import { GameRestartButton, StartingOverOverlay } from "../GameRestartButton";
import { GameRulesButton } from "../GameRulesButton";
import { GAME_RULES } from "../../constants/gameRules";

// ── Draw Together — "pass the sketch" collaborative drawing ───────────────────
// TWO separate drawings, 2 turns each: P1 starts drawing 1 → P2 finishes it;
// then P2 starts drawing 2 → P1 finishes it (roles switch). Each player draws
// twice total; no extra swaps. When both are done, the reveal shows them side by
// side to react to and save. Only the active player draws; the other watches
// live. Theme tokens only. Reuses the SketchCanvas primitive (Sketch untouched).
// ──────────────────────────────────────────────────────────────────────────────

interface Props {
  visible: boolean; session: GameSession | null; myCode: string; myName: string;
  partnerName: string; hasPartner: boolean; onClose: () => void;
  onPlayAgain?: () => void; onGameCompleted?: () => void;
}

export function DrawTogetherGame(props: Props) {
  const { visible, onClose } = props;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      {props.session ? <Content {...props} session={props.session} /> : <Fallback onClose={onClose} />}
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

function Content({ session, myCode, myName, partnerName, onClose }: Props & { session: GameSession }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = React.useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { restartConversationGame } = useGameSessionActions();
  const { restart, restarting } = useGameRestart(session.id);

  const dt = session.drawTogether ?? null;
  const view = deriveView(dt, myCode);
  const activeName = view.activePlayerId === myCode ? myName : partnerName;

  // Lazily initialize on legacy/uninitialized sessions.
  const initedRef = useRef<string | null>(null);
  useEffect(() => {
    if (initedRef.current === session.id) return;
    initedRef.current = session.id;
    if (!session.drawTogether) ensureDrawTogetherInitialized(session.id);
  }, [session.id, session.drawTogether]);

  // ── Drawing tools + per-turn history (additive only; never erases prior turns) ─
  const [color, setColor] = useState("#1E1E1E");
  const [size, setSize] = useState(10);
  const [region, setRegion] = useState({ w: 0, h: 0 });
  const baseRef = useRef<SGStroke[]>([]);       // strokes at the start of MY turn
  const [localStrokes, setLocalStrokes] = useState<SGStroke[]>([]);
  const pastRef = useRef<SGStroke[][]>([]);
  const futureRef = useRef<SGStroke[][]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // When my turn begins, baseline on the CURRENT drawing so far (if I'm the
  // finisher I see + build on the starter's work; a fresh round starts empty). I
  // can only add/undo strokes from THIS turn — my partner's work is protected.
  useEffect(() => {
    if (view.state === "your_turn") {
      baseRef.current = view.currentStrokes ?? [];
      setLocalStrokes(view.currentStrokes ?? []);
      pastRef.current = []; futureRef.current = [];
      setCanUndo(false); setCanRedo(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.state, view.roundNumber, view.turnInRound]);

  // Write `strokes` into the CURRENT drawing (round) and commit the whole rounds
  // array — only the active player writes, so there's no contention.
  const commitCurrent = (strokes: SGStroke[]) => {
    const rounds: DrawRound[] = (dt?.rounds ?? []).map((r, i) => (i === view.roundNumber - 1 ? { ...r, strokes } : r));
    commitDrawStrokes(session.id, rounds);
  };
  const onCanvasChange = (next: SGStroke[]) => {
    // Tag strokes added THIS turn (beyond the baseline) with my code, so the saved
    // drawing records which partner drew each stroke. Prior strokes keep their author.
    const stamped = next.map((s, i) => (i >= baseRef.current.length && !s.by ? { ...s, by: myCode } : s));
    pastRef.current.push(localStrokes); futureRef.current = [];
    setCanUndo(stamped.length > baseRef.current.length); setCanRedo(false);
    setLocalStrokes(stamped);
    commitCurrent(stamped);
  };
  const undo = () => {
    if (localStrokes.length <= baseRef.current.length || !pastRef.current.length) return;
    const prev = pastRef.current.pop()!;
    futureRef.current.push(localStrokes);
    setLocalStrokes(prev); commitCurrent(prev);
    setCanUndo(prev.length > baseRef.current.length); setCanRedo(true);
  };
  const redo = () => {
    if (!futureRef.current.length) return;
    const nxt = futureRef.current.pop()!;
    pastRef.current.push(localStrokes);
    setLocalStrokes(nxt); commitCurrent(nxt);
    setCanUndo(true); setCanRedo(futureRef.current.length > 0);
  };
  const lastStream = useRef(0);
  const onLive = (stroke: SGStroke | null) => {
    if (!stroke) return;
    const t = Date.now(); if (t - lastStream.current < 90) return; lastStream.current = t;
    streamDrawStroke(session.id, stroke);
  };

  // ── Turn timers / recovery (a turn can never get stuck) ──────────────────────
  // Auto-end on expiry — either device can drive it (no ownership needed).
  useEffect(() => {
    if (!dt || dt.status !== "drawing" || !dt.turnStartedAt) return;
    if (isTurnExpired(dt)) { endDrawTurn(session.id, myCode).catch(() => {}); return; }
    const target = Date.parse(dt.turnStartedAt) + DT_TURN_SECONDS * 1000;
    const t = setTimeout(() => endDrawTurn(session.id, myCode).catch(() => {}), Math.max(0, target - Date.now()) + 250);
    return () => clearTimeout(t);
  }, [dt?.status, dt?.turnStartedAt, session.id, myCode]);

  // Handoff between turns → after the transition, start the next turn (either device).
  useEffect(() => {
    if (view.state !== "handoff") return;
    const t = setTimeout(() => beginDrawTurn(session.id).catch(() => {}), DT_HANDOFF_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [view.state, view.roundNumber, view.turnInRound, session.id]);

  // Handoff countdown display.
  const [count, setCount] = useState(DT_HANDOFF_SECONDS);
  useEffect(() => {
    if (view.state !== "handoff") return;
    setCount(DT_HANDOFF_SECONDS);
    const iv = setInterval(() => setCount(c => Math.max(0, c - 1)), 1000);
    return () => clearInterval(iv);
  }, [view.state, view.roundNumber, view.turnInRound]);

  // Smooth "Partner's Turn" transition: the handoff card fades + springs in each
  // time control passes, so the swap feels polished, never abrupt.
  const handoffAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (view.state !== "handoff") return;
    if (reduceMotion) { handoffAnim.setValue(1); return; }
    handoffAnim.setValue(0);
    Animated.spring(handoffAnim, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }).start();
  }, [view.state, view.roundNumber, view.turnInRound, reduceMotion, handoffAnim]);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [restartingGame, setRestartingGame] = useState(false);
  const savePromiseRef = useRef<Promise<boolean> | null>(null);

  // Names for the shared Play History card (p1 = creator).
  const p1Name = myCode === session.createdBy ? myName : partnerName;
  const p2Name = myCode === session.createdBy ? partnerName : myName;

  // Save the finished artwork to Firestore (durable doc + Play History). Concurrent
  // callers (auto-save + a Play Again/Close tap) share ONE in-flight save and all
  // await its real result — never a false failure. Idempotent on the service side.
  const persistArtwork = React.useCallback((): Promise<boolean> => {
    if (savePromiseRef.current) return savePromiseRef.current;
    setSaveState("saving");
    const p = finalizeDrawTogether(session, { p1Name, p2Name }).then(({ ok }) => {
      setSaveState(ok ? "saved" : "error");
      savePromiseRef.current = null;
      return ok;
    });
    savePromiseRef.current = p;
    return p;
  }, [session, p1Name, p2Name]);

  // Auto-save the moment the game completes — once per session, before the user
  // can navigate away. The artwork is never left only in component/session state.
  const autoSavedRef = useRef<string | null>(null);
  useEffect(() => {
    if (view.state !== "completed") return;
    if (autoSavedRef.current === session.id) return;
    autoSavedRef.current = session.id;
    persistArtwork();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.state, session.id]);

  // Ensure the artwork is safely in Firestore before leaving the results screen.
  // If saving fails, offer Retry rather than silently losing the drawing.
  const ensureSavedThen = (action: () => void) => {
    if (saveState === "saved") { action(); return; }
    persistArtwork().then(ok => {
      if (ok) action();
      else Alert.alert(
        "Couldn't save your drawing",
        "Your artwork hasn't been saved yet. Try again so it's kept in your history.",
        [
          { text: "Retry", onPress: () => ensureSavedThen(action) },
          { text: "Leave anyway", style: "destructive", onPress: action },
        ],
      );
    });
  };

  const doRestart = async () => {
    if (restartingGame) return;
    if (session.replacedBy) { router.replace({ pathname: "/play-game-session", params: { sessionId: session.replacedBy } } as any); return; }
    setRestartingGame(true);
    const newId = await restartConversationGame(session.id);
    if (newId) router.replace({ pathname: "/play-game-session", params: { sessionId: newId } } as any);
    else { setRestartingGame(false); Alert.alert("Couldn't start a new game", "Please try again."); }
  };
  // Play Again from the results screen must not discard the finished artwork —
  // confirm the save landed first (Start Over from the header behaves the same
  // way only after completion; mid-game it just restarts).
  const playAgain = () => ensureSavedThen(doRestart);
  const onViewGallery = () => router.push("/draw-together-gallery" as any);
  const onShare = () => { Share.share({ message: `We drew together on Us+ 🎨` }).catch(() => {}); };

  // Closing the results screen also confirms the save first.
  const guardedClose = () => { if (view.state === "completed") ensureSavedThen(onClose); else onClose(); };

  // ── Layout helpers ───────────────────────────────────────────────────────────
  const canvasBox = (() => {
    const w = region.w, h = region.h;
    if (w <= 0 || h <= 0) return { w: 0, h: 0 };
    const side = Math.min(w, h);
    return { w: side, h: side };
  })();

  const Primary = ({ label, onPress, loading, disabled }: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean }) => (
    <Pressable style={[S.primaryWrap, disabled && { opacity: 0.5 }]} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}>
      <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
        {loading ? <ActivityIndicator color={colors.onBrand} /> : <Text style={[S.primaryTxt, { color: colors.onBrand }]}>{label}</Text>}
      </LinearGradient>
    </Pressable>
  );

  const Header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={guardedClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
        <Ionicons name="close" size={24} color={colors.foreground} />
      </Pressable>
      <View style={{ flex: 1, alignItems: "center" }}>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Draw Together</Text>
        {view.state !== "intro" && view.state !== "completed" && view.roundNumber > 0 && (
          <Text style={[S.navSub, { color: colors.mutedForeground }]}>Drawing {view.roundNumber} of {view.totalRounds}</Text>
        )}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <GameRulesButton rules={GAME_RULES.draw_together} title="Draw Together" color={colors.primary} />
        <GameRestartButton onPress={restart} color={colors.mutedForeground} disabled={restarting} />
      </View>
    </View>
  );

  // ── Screens ──────────────────────────────────────────────────────────────────
  let body: React.ReactNode;

  if (view.state === "loading") {
    body = <View style={S.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  } else if (view.state === "category_select") {
    body = <DrawCategorySelect sessionId={session.id} myCode={myCode} partnerName={partnerName} colors={colors} S={S} insetsBottom={insets.bottom} />;
  } else if (view.state === "waiting_host") {
    body = <DrawWaitingHost partnerName={partnerName} colors={colors} S={S} />;
  } else if (view.state === "intro") {
    body = (
      <View style={S.center}>
        <Text style={{ fontSize: 56 }}>🎨</Text>
        <Text style={[S.title, { color: colors.foreground }]}>Draw together</Text>
        <View style={[S.promptCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          {!!view.category && (
            <View style={[S.catBadge, { backgroundColor: colors.primary + "14", borderColor: colors.primary + "33" }]}>
              <Text style={[S.catBadgeTxt, { color: colors.primary }]}>{view.category}</Text>
            </View>
          )}
          <Text style={[S.promptBig, { color: colors.foreground }]}>Two drawings await</Text>
          <Text style={[S.sub, { color: colors.mutedForeground, marginTop: -2 }]}>Each prompt is revealed as its drawing begins.</Text>
          {!!view.modifier && (
            <View style={[S.modifierChip, { backgroundColor: colors.primary + "14", borderColor: colors.primary + "33" }]}>
              <Ionicons name="sparkles" size={13} color={colors.primary} />
              <Text style={[S.modifierText, { color: colors.primary }]}>{view.modifier}</Text>
            </View>
          )}
        </View>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>
          Two quick drawings: you each start one and finish the other. {DT_TURN_SECONDS}s per turn — like passing a sketch back and forth.
        </Text>
        {view.iAmReady ? (
          <View style={{ alignItems: "center", gap: 6, marginTop: 8 }}>
            <View style={[S.readyChip, { borderColor: colors.primary, backgroundColor: colors.primary + "1A" }]}>
              <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
              <Text style={[S.readyChipTxt, { color: colors.primary }]}>You're Ready</Text>
            </View>
            <Text style={[S.sub, { color: colors.mutedForeground }]}>Waiting for {partnerName}…</Text>
          </View>
        ) : (
          <>
            {view.partnerReady && (
              <Text style={[S.sub, { color: colors.primary, fontWeight: "800" }]}>{partnerName} is waiting for you.</Text>
            )}
            <Primary label="I'm Ready" onPress={() => { haptic("medium"); setDrawReady(session.id, myCode); }} />
          </>
        )}
      </View>
    );
  } else if (view.state === "handoff") {
    const veryFirst = view.roundNumber === 1 && view.turnInRound === 1;
    const newDrawing = view.turnInRound === 1;                 // starting a fresh drawing
    const mine = view.isActive;
    const headline = veryFirst ? "Both ready!" : newDrawing ? "New drawing!" : "Time to finish!";
    const whoseTurn = mine ? "Your turn!" : `${activeName}'s turn`;
    const subtitle = newDrawing ? `Start “${view.prompt}”` : `Finish “${view.prompt}”`;
    body = (
      <View style={S.center}>
        <Animated.View
          style={{
            alignItems: "center", gap: 8,
            opacity: handoffAnim,
            transform: [
              { scale: handoffAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
              { translateY: handoffAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
            ],
          }}
        >
          <Text style={[S.sub, { color: colors.mutedForeground }]}>{headline}</Text>
          <View style={[S.handoffPill, { backgroundColor: colors.primary + "14", borderColor: colors.primary + "33" }]}>
            <Ionicons name="brush" size={18} color={colors.primary} />
            <Text style={[S.handoffName, { color: colors.primary }]}>{whoseTurn}</Text>
          </View>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>{subtitle}</Text>
          <Text style={[S.handoffCount, { color: colors.foreground }]}>{count > 0 ? count : "Go!"}</Text>
        </Animated.View>
      </View>
    );
  } else if (view.state === "completed") {
    body = <Completed
      session={session} myCode={myCode} partnerName={partnerName}
      colors={colors} S={S} onViewGallery={onViewGallery}
      onShare={onShare} onPlayAgain={playAgain} playingAgain={restartingGame}
      Primary={Primary} insetsBottom={insets.bottom}
    />;
  } else {
    // your_turn / watching
    const mine = view.state === "your_turn";
    body = (
      <View style={{ flex: 1 }}>
        <View style={S.bannerRow}>
          <View style={[S.promptChip, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "2A" }]}>
            <Ionicons name="color-palette-outline" size={14} color={colors.primary} />
            <Text style={[S.promptText, { color: colors.foreground }]} numberOfLines={1}>{view.prompt}</Text>
          </View>
        </View>
        {!!view.modifier && (
          <Text style={[S.modifierInline, { color: colors.primary }]} numberOfLines={1}>✨ {view.modifier}</Text>
        )}
        <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
          <GameTimer startedAt={dt?.turnStartedAt ?? null} durationSec={DT_TURN_SECONDS} accent={colors.primary} />
          <Text style={[S.turnHint, { color: colors.mutedForeground }]}>
            {mine
              ? (view.isStarter ? "Your turn — start this drawing!" : "Your turn — finish this drawing!")
              : `${partnerName} is drawing…`}
          </Text>
        </View>

        <View style={S.canvasRegion} onLayout={e => setRegion({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          {canvasBox.w > 0 && (
            <View style={[S.canvasCard, { width: canvasBox.w, height: canvasBox.h, borderColor: colors.border + "70" }]}>
              {mine
                ? <SketchCanvas strokes={localStrokes} onChange={onCanvasChange} onLiveStroke={onLive} color={color} size={size} tool="pen" />
                : <SketchCanvas strokes={view.currentStrokes} remoteLive={dt?.liveStroke ?? null} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />}
            </View>
          )}
        </View>

        {mine && (
          <View style={{ paddingHorizontal: 8, paddingBottom: insets.bottom + 6 }}>
            <SketchDrawTools
              color={color} setColor={setColor} size={size} setSize={setSize} tool="pen" setTool={() => {}}
              onUndo={undo} onRedo={redo} canUndo={canUndo} canRedo={canRedo}
              onDone={() => endDrawTurn(session.id, myCode, { force: true })}
              doneLabel={view.isStarter ? "Done — Pass to Partner" : "Done — Finish Drawing"} allowEraser={false}
            />
          </View>
        )}
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={[S.root, { backgroundColor: colors.background }]}>
      {Header}
      <View style={{ flex: 1 }}>{body}</View>
      <StartingOverOverlay visible={restarting} />
    </GestureHandlerRootView>
  );
}

// ── Host category + topic picker (only the host mounts this) ──────────────────
// Category and topic are chosen in LOCAL state; nothing is written until the host
// taps Continue, which runs the single host-verified transaction. So the partner
// (who sees the waiting screen) can never write a conflicting category/topic.
function DrawCategorySelect({ sessionId, myCode, partnerName, colors, S, insetsBottom }: {
  sessionId: string; myCode: string; partnerName: string; colors: FullThemeColors; S: any; insetsBottom: number;
}) {
  const [catId, setCatId] = useState<string | null>(null);
  const [topics, setTopics] = useState<string[]>([]);
  const [topic, setTopic] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pickCategory = (id: string) => { haptic("light"); setCatId(id); setTopics(sampleDrawTopics(id, 12)); setTopic(null); };
  const shuffle = () => { if (!catId) return; haptic("light"); setTopics(sampleDrawTopics(catId, 12)); setTopic(null); };
  const cont = async () => {
    if (!catId || !topic || submitting) return;
    setSubmitting(true); haptic("medium");
    const res = await chooseDrawTopic(sessionId, myCode, catId, topic);
    if (!res.ok) setSubmitting(false); // success → listener flips to intro and unmounts this
  };
  const canContinue = !!catId && !!topic && !submitting;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: insetsBottom + 92 }} showsVerticalScrollIndicator={false}>
        <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Choose a category</Text>
        <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center", marginBottom: 12 }]}>
          You're the host — pick what you'll draw. {partnerName} is waiting.
        </Text>

        <View style={S.catGrid}>
          {DRAW_CATEGORY_META.map(c => {
            const on = catId === c.id;
            return (
              <Pressable
                key={c.id} onPress={() => pickCategory(c.id)}
                accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={c.name}
                style={[S.catCard, { backgroundColor: on ? colors.primary : colors.card, borderColor: on ? colors.primary : colors.border + "60" }]}
              >
                <Text style={[S.catCardTxt, { color: on ? colors.onBrand : colors.foreground }]}>{c.name}</Text>
              </Pressable>
            );
          })}
        </View>

        {!!catId && (
          <>
            <View style={S.sectionRow}>
              <Text style={[S.sectionLabel, { color: colors.foreground }]}>Pick a topic</Text>
              <Pressable onPress={shuffle} hitSlop={8} accessibilityRole="button" accessibilityLabel="Shuffle topics" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Ionicons name="shuffle" size={15} color={colors.primary} />
                <Text style={[S.shuffleTxt, { color: colors.primary }]}>Shuffle</Text>
              </Pressable>
            </View>
            <View style={S.topicWrap}>
              {topics.map(t => {
                const on = topic === t;
                return (
                  <Pressable
                    key={t} onPress={() => { haptic("light"); setTopic(t); }}
                    accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t}
                    style={[S.topicChip, { backgroundColor: on ? colors.primary + "1A" : colors.card, borderColor: on ? colors.primary : colors.border + "60" }]}
                  >
                    <Text style={[S.topicChipTxt, { color: on ? colors.primary : colors.foreground }]}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      <View style={[S.bottomBar, { paddingBottom: insetsBottom + 12, backgroundColor: colors.background, borderTopColor: colors.border + "40" }]}>
        <Pressable onPress={cont} disabled={!canContinue} style={[S.continueWrap, !canContinue && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel="Continue">
          <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.continueBtn}>
            {submitting ? <ActivityIndicator color={colors.onBrand} /> : <Text style={[S.continueTxt, { color: colors.onBrand }]}>Continue</Text>}
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

// ── Partner waiting screen (shown while the host chooses) ──────────────────────
function DrawWaitingHost({ partnerName, colors, S }: { partnerName: string; colors: FullThemeColors; S: any }) {
  return (
    <View style={S.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>{partnerName} is choosing a category</Text>
      <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center" }]}>You'll see the category and topic once they're ready.</Text>
    </View>
  );
}

// The reveal: BOTH finished drawings side-by-side, each with its prompt, quick
// emoji reactions (per partner), and a Save-to-gallery heart. No scores.
function Completed({
  session, myCode, partnerName, colors, S, onViewGallery, onShare, onPlayAgain, playingAgain, Primary, insetsBottom,
}: any) {
  const dt = session.drawTogether;
  const rounds: DrawRound[] = dt?.rounds ?? [];
  const reactions: Record<string, Record<string, DrawReactionId>> = dt?.reactions ?? {};
  const favorites: string[] = dt?.favorites ?? [];
  const otherCode: string | undefined = (dt?.playerIds ?? []).find((p: string) => p !== myCode);
  const { width } = useWindowDimensions();
  const tile = Math.min((width - 44) / 2, 200); // two columns side-by-side

  const react = (roundIdx: number, id: DrawReactionId) => { haptic("light"); reactToDrawing(session.id, myCode, roundIdx + 1, id).catch(() => {}); };
  const toggleFav = (roundIdx: number) => {
    haptic("light");
    const key = String(roundIdx + 1);
    const wasFav = favorites.includes(key);
    toggleDrawFavorite(session.id, roundIdx + 1).catch(() => {});
    if (!wasFav) saveDrawingToGallery(session, roundIdx).catch(() => {}); // persist to the gallery on save
  };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insetsBottom + 20 }} showsVerticalScrollIndicator={false}>
      <Text style={[S.title, { color: colors.foreground, textAlign: "center", marginTop: 6 }]}>You made it together! 🎉</Text>
      <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center" }]}>Two drawings, passed back and forth. Tap a heart to save your favorites.</Text>

      <View style={S.revealRow}>
        {rounds.map((r, i) => {
          const key = String(i + 1);
          const myReaction = reactions[key]?.[myCode] ?? null;
          const partnerReaction = otherCode ? reactions[key]?.[otherCode] ?? null : null;
          const isFav = favorites.includes(key);
          return (
            <View key={i} style={{ width: tile }}>
              <View style={[S.canvasCard, { width: tile, height: tile, borderColor: colors.border + "70" }]}>
                <SketchCanvas strokes={r.strokes ?? []} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
              </View>
              <View style={S.revealHead}>
                <Text style={[S.revealPrompt, { color: colors.foreground }]} numberOfLines={2}>{r.prompt}</Text>
                <Pressable onPress={() => toggleFav(i)} hitSlop={8} accessibilityRole="button" accessibilityLabel={isFav ? "Unsave drawing" : "Save drawing"}>
                  <Ionicons name={isFav ? "heart" : "heart-outline"} size={22} color={colors.primary} />
                </Pressable>
              </View>
              <View style={S.reactWrap}>
                {DRAW_REACTIONS.map(rx => {
                  const on = myReaction === rx.id;
                  return (
                    <Pressable
                      key={rx.id} onPress={() => react(i, rx.id)}
                      accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={rx.label}
                      style={[S.reactChip, { backgroundColor: on ? colors.primary + "1A" : colors.card, borderColor: on ? colors.primary : colors.border + "55" }]}
                    >
                      <Text style={{ fontSize: 17 }}>{rx.emoji}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {!!partnerReaction && (
                <Text style={[S.partnerReact, { color: colors.mutedForeground }]}>
                  {partnerName} {DRAW_REACTIONS.find(x => x.id === partnerReaction)?.emoji}
                </Text>
              )}
            </View>
          );
        })}
      </View>

      <View style={[S.actionRow, { marginTop: 20 }]}>
        <Pressable onPress={onViewGallery} style={[S.secondaryBtn, { borderColor: colors.border }]} accessibilityRole="button" accessibilityLabel="View gallery">
          <Ionicons name="images-outline" size={16} color={colors.foreground} />
          <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Gallery</Text>
        </Pressable>
        <Pressable onPress={onShare} style={[S.secondaryBtn, { borderColor: colors.border }]} accessibilityRole="button" accessibilityLabel="Share">
          <Ionicons name="share-outline" size={16} color={colors.foreground} />
          <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Share</Text>
        </Pressable>
      </View>
      <Primary label="Play Again" onPress={onPlayAgain} loading={playingAgain} />
    </ScrollView>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  navSub: { fontSize: 11.5, fontWeight: "700", marginTop: 1 },

  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 10 },
  title: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5, textAlign: "center" },
  sub: { fontSize: 14, fontWeight: "600", textAlign: "center", lineHeight: 20, marginTop: 4 },

  promptCard: { width: "100%", borderRadius: 20, borderWidth: 1, padding: 20, gap: 12, alignItems: "center", marginTop: 8 },
  promptBig: { fontSize: 21, fontWeight: "800", lineHeight: 28, textAlign: "center" },
  catBadge: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 5 },
  catBadgeTxt: { fontSize: 12, fontWeight: "800", letterSpacing: 0.3, textTransform: "uppercase" },

  // Host category + topic picker
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" },
  catCard: { width: "48%", borderRadius: 14, borderWidth: 1.5, paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  catCardTxt: { fontSize: 15, fontWeight: "800" },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 20, marginBottom: 10 },
  sectionLabel: { fontSize: 15, fontWeight: "800" },
  shuffleTxt: { fontSize: 13.5, fontWeight: "800" },
  topicWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  topicChip: { borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 9 },
  topicChipTxt: { fontSize: 14, fontWeight: "700" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1 },
  continueWrap: { width: "100%", borderRadius: 16, overflow: "hidden" },
  continueBtn: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  continueTxt: { fontSize: 16, fontWeight: "800" },
  modifierChip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  modifierText: { fontSize: 12.5, fontWeight: "800" },

  bannerRow: { paddingHorizontal: 16, paddingTop: 8 },
  promptChip: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9 },
  promptText: { flex: 1, fontSize: 14.5, fontWeight: "700" },
  modifierInline: { fontSize: 12.5, fontWeight: "800", textAlign: "center", marginTop: 6 },
  turnHint: { fontSize: 12.5, fontWeight: "700", textAlign: "center", marginTop: 6 },

  canvasRegion: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8 },
  revealRegion: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 10 },
  canvasCard: { borderRadius: 20, borderWidth: 1, overflow: "hidden", backgroundColor: "#FFFFFF" },
  revealRow: { flexDirection: "row", justifyContent: "center", gap: 12, marginTop: 16 },
  revealHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 8 },
  revealPrompt: { flex: 1, fontSize: 14, fontWeight: "800" },
  reactWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  reactChip: { width: 38, height: 34, borderRadius: 999, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  partnerReact: { fontSize: 12, fontWeight: "700", marginTop: 6 },

  handoffPill: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 10, marginTop: 2 },
  handoffName: { fontSize: 26, fontWeight: "900", letterSpacing: -0.6 },
  handoffCount: { fontSize: 44, fontWeight: "900", marginTop: 8 },
  readyChip: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 18, paddingVertical: 11 },
  readyChipTxt: { fontSize: 16, fontWeight: "900" },

  saveRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 10, minHeight: 22 },
  saveTxt: { fontSize: 13, fontWeight: "800" },
  retryChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4, paddingHorizontal: 4 },

  rateLabel: { fontSize: 15, fontWeight: "800", textAlign: "center", marginTop: 10 },
  starsRow: { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 8 },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  secondaryBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 14, borderWidth: 1, paddingVertical: 13 },
  secondaryTxt: { fontSize: 14.5, fontWeight: "800" },

  primaryWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 12 },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800" },
});

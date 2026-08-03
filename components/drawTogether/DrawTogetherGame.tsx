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
  finalizeDrawTogether, setDrawReady, chooseDrawCategory,
} from "../../lib/drawTogether/service";
import { DRAW_CATEGORY_META } from "../../constants/drawPrompts";
import { SketchCanvas } from "../sketch/SketchCanvas";
import { SketchDrawTools } from "../sketch/SketchDrawTools";
import { GameTimer } from "../multiplayer/GameTimer";
import { useGameRestart } from "../useGameRestart";
import { GameRestartButton, StartingOverOverlay } from "../GameRestartButton";
import { GameRulesButton } from "../GameRulesButton";
import { GAME_RULES } from "../../constants/gameRules";

// ── Draw Together — "pass the sketch" collaborative drawing ───────────────────
// ONE shared drawing, 4 turns (P1 → P2 → P1 → P2 — each player draws twice) on a
// single canvas that's never cleared. The host picks only a CATEGORY; the app
// auto-picks one shared prompt after both are ready, then reveals it with a
// premium 3·2·1·Draw sequence. Only the active player draws; the other watches
// live. Theme tokens only. Reuses the SketchCanvas primitive (Sketch untouched).
// ──────────────────────────────────────────────────────────────────────────────

// Duration of the first-turn prompt reveal + countdown (fade → prompt → 3·2·1·Draw),
// after which the shared drawing clock starts. Later handoffs use DT_HANDOFF_SECONDS.
const DT_REVEAL_SECONDS = 5;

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

  // Handoff between turns → after the transition, start the next turn (either
  // device). The FIRST turn waits out the full prompt-reveal + countdown; later
  // handoffs use the short pass-the-pencil beat.
  useEffect(() => {
    if (view.state !== "handoff") return;
    const first = view.roundNumber === 1 && view.turnInRound === 1;
    const delayMs = (first ? DT_REVEAL_SECONDS : DT_HANDOFF_SECONDS) * 1000;
    const t = setTimeout(() => beginDrawTurn(session.id).catch(() => {}), delayMs);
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
        {view.state !== "intro" && view.state !== "completed" && view.turnInRound > 0 && (
          <Text style={[S.navSub, { color: colors.mutedForeground }]}>Turn {view.turnInRound} of {view.totalTurns}</Text>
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
    // Synced ready gate. The prompt is HIDDEN here — it's revealed only after both
    // players are ready. Host sees "Waiting for your partner…"; the partner sees
    // "{host} chose {category}". A live "Players Ready" checklist reflects readyBy.
    const readyBy = dt?.readyBy ?? [];
    const players = (dt?.playerIds ?? []).map(code => ({ code, name: code === myCode ? myName : partnerName, ready: readyBy.includes(code) }));
    body = (
      <View style={S.center}>
        <View style={[S.catBadge, { backgroundColor: colors.primary + "14", borderColor: colors.primary + "33" }]}>
          <Text style={[S.catBadgeTxt, { color: colors.primary }]}>{view.category ?? "Category"}</Text>
        </View>
        <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>
          {view.isHost ? "Waiting for your partner…" : `${partnerName} chose ${view.category}.`}
        </Text>
        <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center" }]}>Tap Ready — your prompt is revealed the moment you both are.</Text>

        <View style={[S.readyList, { borderColor: colors.border + "50", backgroundColor: colors.card }]}>
          <Text style={[S.readyListLabel, { color: colors.mutedForeground }]}>PLAYERS READY</Text>
          {players.map(p => (
            <View key={p.code} style={S.readyRow}>
              <Ionicons name={p.ready ? "checkmark-circle" : "ellipse-outline"} size={20} color={p.ready ? colors.primary : colors.mutedForeground} />
              <Text style={[S.readyName, { color: colors.foreground }]}>{p.name}{p.code === myCode ? " (You)" : ""}</Text>
            </View>
          ))}
        </View>

        {view.iAmReady
          ? <Text style={[S.sub, { color: colors.mutedForeground }]}>Waiting for {partnerName}…</Text>
          : <Primary label="I'm Ready" onPress={() => { haptic("medium"); setDrawReady(session.id, myCode); }} />}
      </View>
    );
  } else if (view.state === "handoff" && view.roundNumber === 1 && view.turnInRound === 1) {
    // First turn → the premium prompt reveal + 3·2·1·Draw countdown (both devices
    // play it locally; the shared clock starts when it ends — see the handoff timer).
    body = <DrawRevealSequence prompt={view.prompt} colors={colors} />;
  } else if (view.state === "handoff") {
    const mine = view.isActive;
    const headline = view.isStarter ? "Both ready!" : view.isLastTurn ? "Last turn!" : "Pass the pencil!";
    const whoseTurn = mine ? "Your turn!" : `${activeName}'s turn`;
    const verb = view.isStarter ? "Start" : view.isLastTurn ? "Finish" : "Add to";
    const subtitle = `${verb} “${view.prompt}”`;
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
              ? (view.isStarter ? "Your turn — start the drawing!" : view.isLastTurn ? "Your turn — finish the drawing!" : "Your turn — add to the drawing!")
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
              doneLabel={view.isLastTurn ? "Done — Finish Drawing" : "Done — Pass to Partner"} allowEraser={false}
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

// ── Host category picker — CATEGORY ONLY (only the host mounts this) ───────────
// Tapping a category immediately writes it (a single host-verified transaction)
// and moves BOTH players to the ready gate. There is no topic browsing / shuffle /
// Continue — the app auto-picks ONE shared prompt from the category once both are
// ready, so it feels like a party game, not a word list.
function DrawCategorySelect({ sessionId, myCode, partnerName, colors, S, insetsBottom }: {
  sessionId: string; myCode: string; partnerName: string; colors: FullThemeColors; S: any; insetsBottom: number;
}) {
  const [submitting, setSubmitting] = useState<string | null>(null);
  const choose = async (id: string) => {
    if (submitting) return;
    setSubmitting(id); haptic("medium");
    const res = await chooseDrawCategory(sessionId, myCode, id);
    if (!res.ok) setSubmitting(null); // success → listener flips to intro and unmounts this
  };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: insetsBottom + 24 }} showsVerticalScrollIndicator={false}>
      <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Choose a category</Text>
      <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center", marginBottom: 14 }]}>
        You're the host — pick a theme. {partnerName} is waiting.
      </Text>

      <View style={S.catGrid}>
        {DRAW_CATEGORY_META.map(c => {
          const busy = submitting === c.id;
          return (
            <Pressable
              key={c.id} onPress={() => choose(c.id)} disabled={!!submitting}
              accessibilityRole="button" accessibilityLabel={c.name}
              style={[S.catCard, { backgroundColor: busy ? colors.primary : colors.card, borderColor: busy ? colors.primary : colors.border + "60" }, !!submitting && !busy && { opacity: 0.5 }]}
            >
              {busy
                ? <ActivityIndicator color={colors.onBrand} />
                : <Text style={[S.catCardTxt, { color: colors.foreground }]}>{c.name}</Text>}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

// ── Partner waiting screen (shown while the host is still choosing a category) ──
function DrawWaitingHost({ partnerName, colors, S }: { partnerName: string; colors: FullThemeColors; S: any }) {
  return (
    <View style={S.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>{partnerName} is choosing a category</Text>
      <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center" }]}>Hang tight — you'll both get ready in a moment.</Text>
    </View>
  );
}

// ── Prompt reveal + countdown (first turn only) ───────────────────────────────
// Fade in from black → the shared prompt with a scale/fade pop → 3·2·1·Draw!.
// Purely local presentation; both devices play it in sync and the shared drawing
// clock starts when it ends (parent's handoff timer, DT_REVEAL_SECONDS).
function DrawRevealSequence({ prompt, colors }: { prompt: string; colors: FullThemeColors }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.7)).current;
  const [phase, setPhase] = useState<"black" | "prompt" | "count">("black");
  const [count, setCount] = useState("3");

  useEffect(() => {
    const timers: any[] = [];
    // ~500ms of black, then the prompt pops in.
    timers.push(setTimeout(() => {
      setPhase("prompt");
      haptic("success");
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
      ]).start();
    }, 500));
    // Hold the prompt ~1.5s, then 3·2·1·Draw! (≈800ms each).
    timers.push(setTimeout(() => { setPhase("count"); setCount("3"); haptic("light"); }, 2000));
    timers.push(setTimeout(() => { setCount("2"); haptic("light"); }, 2800));
    timers.push(setTimeout(() => { setCount("1"); haptic("light"); }, 3600));
    timers.push(setTimeout(() => { setCount("Draw!"); haptic("medium"); }, 4400));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0B0B0D", alignItems: "center", justifyContent: "center", padding: 24 }]}>
      {phase !== "black" && (
        <Animated.View style={{ alignItems: "center", opacity, transform: [{ scale }] }}>
          <Text style={{ fontSize: 68 }}>🎨</Text>
          <Text style={{ fontSize: 34, fontWeight: "900", letterSpacing: 1.5, color: "#fff", textAlign: "center", marginTop: 10 }}>
            {(prompt || "Your prompt").toUpperCase()}
          </Text>
          {phase === "prompt"
            ? <Text style={{ fontSize: 16, fontWeight: "600", color: "rgba(255,255,255,0.72)", marginTop: 14 }}>Get ready to draw!</Text>
            : <Text style={{ fontSize: count === "Draw!" ? 46 : 84, fontWeight: "900", color: colors.primary ?? "#fff", marginTop: 18 }}>{count}</Text>}
        </Animated.View>
      )}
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
  // ONE shared drawing → show it large; fall back to a grid if there's ever more.
  const tile = rounds.length <= 1 ? Math.min(width - 44, 320) : Math.min((width - 44) / 2, 200);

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
      <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center" }]}>One drawing, passed back and forth. Tap the heart to save it to Memories.</Text>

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
  readyList: { width: "100%", maxWidth: 320, borderRadius: 18, borderWidth: 1, padding: 16, gap: 12, marginTop: 6 },
  readyListLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2, textAlign: "center" },
  readyRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  readyName: { fontSize: 16, fontWeight: "700" },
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

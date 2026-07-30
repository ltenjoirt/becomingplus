import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import { drawPromptText } from "../constants/drawPrompts";
import { PLAY_GAME_META, buildSessionQuestionIds } from "../lib/playTogetherGames";
import { DrawingCanvas } from "./DrawingCanvas";
import { useDrawingBoard, CANVAS_BG } from "./useDrawingBoard";
import { useDraftAutosave } from "./useDraftAutosave";
import { useCreativeGameFlow } from "./useCreativeGameFlow";
import { DrawingRenderer, DrawingRendererHandle } from "./DrawingRenderer";
import { DrawTogetherReveal } from "./DrawTogetherReveal";
import { loadDraft, deleteDraft } from "../lib/drawTogetherDraft";

// ── Draw Together (Phases 3B–3D) — prompt, canvas, local draft, submission ─────
// Reuses the Phase-3A session/prompt foundation, the 3B board/canvas, the 3C
// local draft persistence, and the Creative Game Engine (useCreativeGameFlow +
// creativeGame storage). Phase 3D adds FINAL SUBMISSION: render the strokes to a
// PNG, upload to Firebase Storage, save the submission to the session (answers),
// mark this partner complete (results become ready once both submit + the
// existing push fires), lock the drawing, and delete the local draft ONLY after
// the whole flow succeeds. The reveal UI itself is Phase 3E — here a submitted
// partner just sees a completion screen.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#8B5CF6", ACCENT2 = "#B98BF8";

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

export function DrawTogetherGameScreen(props: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const promptId = props.session?.questionIds[0];
  const missing = !props.session || !promptId;

  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="fullScreen">
      {missing ? (
        <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 28, gap: 14 }]}>
          <Ionicons name="alert-circle-outline" size={44} color={colors.mutedForeground} />
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>
            {props.session ? "This drawing prompt couldn't be loaded." : "This drawing session couldn't be found."}
          </Text>
          <Pressable onPress={props.onClose} style={{ paddingVertical: 12, paddingHorizontal: 24 }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: ACCENT }}>Back to Play Together</Text>
          </Pressable>
        </View>
      ) : (
        <Content {...props} session={props.session!} promptId={promptId!} colors={colors} insets={insets} S={S} />
      )}
    </Modal>
  );
}

function Content(props: Props & { session: GameSession; promptId: string; colors: FullThemeColors; insets: any; S: ReturnType<typeof makeStyles> }) {
  const { session, myCode, myName, partnerName, onClose, promptId, colors, insets, S } = props;
  const promptText = drawPromptText(promptId);
  const router = useRouter();

  const board = useDrawingBoard();
  const flow = useCreativeGameFlow({ session, myCode, myName, questionId: promptId, onGameCompleted: props.onGameCompleted });
  const { startSession } = useGameSessionActions();
  const rendererRef = useRef<DrawingRendererHandle>(null);

  // Play Again — a brand-NEW session (fresh prompt). The finished/completed
  // session is never touched (findActiveSession excludes it too).
  const playAgain = async () => {
    const id = await startSession("draw_together", PLAY_GAME_META.draw_together.label, "separate", buildSessionQuestionIds("draw_together"));
    if (id) router.replace({ pathname: "/play-game-session", params: { sessionId: id } } as any);
  };

  const [view, setView] = useState<"prompt" | "canvas">("prompt");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmBlank, setConfirmBlank] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitState, setSubmitState] = useState<"idle" | "submitting" | "error">("idle");
  const [dims, setDims] = useState({ w: 0, h: 0 });

  // ── Restore local draft (Phase 3C) ──────────────────────────────────────────
  const [restore, setRestore] = useState<"loading" | "ready" | "corrupt">("loading");
  const [recovery, setRecovery] = useState<{ reason: string; recoverableStrokes: number } | null>(null);
  const runRestore = useCallback(async () => {
    setRestore("loading"); setRecovery(null);
    const res = await loadDraft(myCode, session.id, session.coupleId);
    if (res.status === "ok") { board.hydrate({ strokes: res.draft.strokes, undo: res.draft.undo, redo: res.draft.redo, color: res.draft.color, size: res.draft.size, tool: res.draft.tool }); setRestore("ready"); }
    else if (res.status === "empty") { setRestore("ready"); }
    else { setRecovery({ reason: res.reason, recoverableStrokes: res.recoverableStrokes }); setRestore("corrupt"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myCode, session.id, session.coupleId]);
  useEffect(() => { void runRestore(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Autosave only while still drawing (never after submission, when it's locked).
  const autosave = useDraftAutosave({
    board, userId: myCode, sessionId: session.id, coupleId: session.coupleId, promptId,
    dims, enabled: restore === "ready" && flow.phase === "draw",
  });

  const startBlank = () => { void deleteDraft(myCode, session.id); setConfirmBlank(false); setRecovery(null); setRestore("ready"); };
  const backToPrompt = () => { void autosave.flush(); setView("prompt"); };

  // ── Submit (Phase 3D) — render → upload → save → mark complete → delete draft.
  const doSubmit = async () => {
    setConfirmSubmit(false);
    if (submitState === "submitting" || board.isEmpty || dims.w === 0) return; // no empty / duplicate
    setSubmitState("submitting");
    await autosave.flush(); // keep the latest work safe before we try to submit
    const cap = await rendererRef.current?.capture();
    if (!cap) { setSubmitState("error"); return; }
    const res = await flow.submit(cap.base64, cap.w, cap.h);
    if (!res.ok) { setSubmitState("error"); return; } // KEEP the draft; offer retry
    await deleteDraft(myCode, session.id).catch(() => {}); // only after full success
    setSubmitState("idle"); // phase flips via the live session → completion screen (locked)
  };

  // ── REVEAL (both submitted) — the payoff (Phase 3E) ──────────────────────────
  if (flow.phase === "reveal") {
    return (
      <DrawTogetherReveal
        session={session} myCode={myCode} partnerName={partnerName}
        promptId={promptId} promptText={promptText}
        mySubmission={flow.mySubmission} partnerSubmission={flow.partnerSubmission}
        loading={flow.revealLoading}
        onFinalize={() => flow.finalize(`You both drew: ${promptText}`)}
        onPlayAgain={playAgain}
        onClose={onClose}
      />
    );
  }

  // ── PENDING — this partner submitted; drawing is locked; free to leave ───────
  if (flow.phase === "pending") {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
          <View style={{ width: 40 }} />
          <Text style={[S.navTitle, { color: colors.foreground }]}>Draw Together</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={S.center}>
          <Text style={{ fontSize: 60 }}>🎨</Text>
          <Text style={[S.bigTitle, { color: colors.foreground, textAlign: "center" }]}>Drawing submitted.</Text>
          <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center" }]}>We'll reveal both drawings once {partnerName} finishes. We'll let you both know — no need to wait here.</Text>
          <Pressable style={S.primaryWrap} onPress={() => router.replace("/play-together" as any)}>
            <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Back to Play Together</Text></LinearGradient>
          </Pressable>
          <Pressable style={S.doneBtn} onPress={() => router.replace("/(tabs)" as any)}><Text style={[S.doneTxt, { color: colors.mutedForeground }]}>Return Home</Text></Pressable>
        </ScrollView>
      </View>
    );
  }

  // ── PROMPT SCREEN ──
  if (view === "prompt") {
    const loading = restore === "loading";
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={24} color={colors.foreground} /></Pressable>
          <Text style={[S.navTitle, { color: colors.foreground }]}>Draw Together</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={S.center}>
          <Text style={{ fontSize: 60 }}>🎨</Text>
          <View style={[S.promptCard, { backgroundColor: ACCENT + "12", borderColor: ACCENT + "2A" }]}>
            <Text style={[S.promptBig, { color: colors.foreground }]}>{promptText}</Text>
          </View>
          <Text style={[S.sub, { color: colors.mutedForeground }]}>Create your own version.</Text>
          <Pressable style={[S.primaryWrap, loading && { opacity: 0.6 }]} disabled={loading} onPress={() => setView("canvas")} accessibilityRole="button" accessibilityLabel="Start drawing">
            <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              {loading ? <ActivityIndicator color="#fff" /> : (<><Ionicons name="brush" size={18} color="#fff" /><Text style={S.primaryTxt}>{!board.isEmpty ? "Continue Drawing" : "Start Drawing"}</Text></>)}
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  // ── CANVAS SCREEN ──
  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={backToPrompt} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back to prompt"><Ionicons name="arrow-back" size={22} color={colors.foreground} /></Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]}>Draw Together</Text>
        <Pressable onPress={() => setConfirmClear(true)} disabled={board.isEmpty || restore !== "ready"} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Clear drawing"><Ionicons name="trash-outline" size={20} color={board.isEmpty || restore !== "ready" ? colors.border : "#EF4444"} /></Pressable>
      </View>

      <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 4 }}>
        <View style={S.promptRow}>
          <View style={[S.promptChip, { backgroundColor: ACCENT + "12", borderColor: ACCENT + "2A" }]}>
            <Ionicons name="brush" size={13} color={ACCENT} />
            <Text style={[S.promptText, { color: colors.foreground }]} numberOfLines={2}>{promptText}</Text>
          </View>
          {restore === "ready" && autosave.status !== "idle" && (
            <Text style={[S.saveStatus, { color: autosave.status === "error" ? "#EF4444" : colors.mutedForeground }]}>
              {autosave.status === "saving" ? "Saving…" : autosave.status === "saved" ? "Saved" : "Save failed"}
            </Text>
          )}
        </View>

        {restore === "loading" ? (
          <View style={[S.skeleton, { borderColor: colors.border + "60" }]}><ActivityIndicator size="large" color={ACCENT} /><Text style={{ fontSize: 13, fontWeight: "600", color: "#8A8A8A", marginTop: 10 }}>Restoring your drawing…</Text></View>
        ) : restore === "corrupt" ? (
          <View style={[S.skeleton, { borderColor: colors.border + "60", gap: 12 }]}>
            <Ionicons name="warning-outline" size={38} color="#EF4444" />
            <Text style={{ fontSize: 15, fontWeight: "800", color: "#1E1E1E", textAlign: "center" }}>Your saved drawing couldn't be read.</Text>
            {recovery && recovery.recoverableStrokes > 0 && <Text style={{ fontSize: 12.5, color: "#6A6A6A" }}>{recovery.recoverableStrokes} strokes may be recoverable.</Text>}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable style={[S.secondary, { borderColor: "#8A8A8A" }]} onPress={runRestore}><Text style={[S.secondaryTxt, { color: "#1E1E1E" }]}>Try Again</Text></Pressable>
              <Pressable style={[S.secondary, { borderColor: "#EF4444", backgroundColor: "#EF444414" }]} onPress={() => recovery && recovery.recoverableStrokes > 0 ? setConfirmBlank(true) : startBlank()}><Text style={[S.secondaryTxt, { color: "#EF4444" }]}>Start Blank</Text></Pressable>
            </View>
          </View>
        ) : (
          <>
            <DrawingCanvas board={board} colors={colors} onSize={(w, h) => setDims({ w, h })} />
            <DrawingRenderer ref={rendererRef} strokes={board.strokes} canvasW={dims.w} canvasH={dims.h} bg={CANVAS_BG} />
          </>
        )}
      </View>

      <View style={[S.footer, { paddingBottom: insets.bottom + 14 }]}>
        {submitState === "error" ? (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#EF4444", textAlign: "center" }}>Upload failed. Your drawing is safe.</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable style={[S.secondary, { flex: 1, borderColor: colors.border + "80" }]} onPress={() => { setSubmitState("idle"); backToPrompt(); }}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Return Later</Text></Pressable>
              <Pressable style={[S.primaryWrap, { flex: 1, marginTop: 0 }]} onPress={() => { setSubmitState("idle"); setConfirmSubmit(true); }}><LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Retry</Text></LinearGradient></Pressable>
            </View>
          </View>
        ) : (
          <Pressable style={[S.primaryWrap, (board.isEmpty || submitState === "submitting") && { opacity: 0.5 }]} disabled={board.isEmpty || submitState === "submitting" || restore !== "ready"} onPress={() => setConfirmSubmit(true)} accessibilityRole="button" accessibilityLabel="Submit drawing">
            <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              {submitState === "submitting" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Submit Drawing</Text>}
            </LinearGradient>
          </Pressable>
        )}
      </View>

      {/* Submit confirm */}
      <Modal visible={confirmSubmit} transparent animationType="fade" onRequestClose={() => setConfirmSubmit(false)}>
        <View style={S.overlay}>
          <View style={[S.confirmCard, { backgroundColor: colors.card }]}>
            <Text style={[S.confirmTitle, { color: colors.foreground }]}>Submit your drawing?</Text>
            <Text style={[S.confirmSub, { color: colors.mutedForeground }]}>Once submitted you won't be able to edit it.</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Pressable style={[S.secondary, { borderColor: colors.border + "80" }]} onPress={() => setConfirmSubmit(false)}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Cancel</Text></Pressable>
              <Pressable style={[S.primaryWrap, { flex: 1, marginTop: 0 }]} onPress={doSubmit}><LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Submit</Text></LinearGradient></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Clear confirm */}
      <Modal visible={confirmClear} transparent animationType="fade" onRequestClose={() => setConfirmClear(false)}>
        <View style={S.overlay}>
          <View style={[S.confirmCard, { backgroundColor: colors.card }]}>
            <Text style={[S.confirmTitle, { color: colors.foreground }]}>Clear your drawing?</Text>
            <Text style={[S.confirmSub, { color: colors.mutedForeground }]}>This will remove everything currently on the canvas.</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Pressable style={[S.secondary, { borderColor: colors.border + "80" }]} onPress={() => setConfirmClear(false)}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Cancel</Text></Pressable>
              <Pressable style={[S.secondary, { flex: 1, borderColor: "#EF4444", backgroundColor: "#EF444414" }]} onPress={() => { board.clear(); setConfirmClear(false); }}><Text style={[S.secondaryTxt, { color: "#EF4444" }]}>Clear Drawing</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Start-blank confirm (recovery) */}
      <Modal visible={confirmBlank} transparent animationType="fade" onRequestClose={() => setConfirmBlank(false)}>
        <View style={S.overlay}>
          <View style={[S.confirmCard, { backgroundColor: colors.card }]}>
            <Text style={[S.confirmTitle, { color: colors.foreground }]}>Start with a blank canvas?</Text>
            <Text style={[S.confirmSub, { color: colors.mutedForeground }]}>Your unreadable saved drawing will be discarded. This can't be undone.</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Pressable style={[S.secondary, { borderColor: colors.border + "80" }]} onPress={() => setConfirmBlank(false)}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Cancel</Text></Pressable>
              <Pressable style={[S.secondary, { flex: 1, borderColor: "#EF4444", backgroundColor: "#EF444414" }]} onPress={startBlank}><Text style={[S.secondaryTxt, { color: "#EF4444" }]}>Start Blank</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },

  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingVertical: 28, gap: 14 },
  bigTitle: { fontSize: 22, fontWeight: "900", letterSpacing: -0.4 },
  promptCard: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 22, paddingVertical: 20 },
  promptBig: { fontSize: 21, fontWeight: "800", lineHeight: 28, textAlign: "center" },
  sub: { fontSize: 15, fontWeight: "600", lineHeight: 21 },

  promptRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  promptChip: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9 },
  promptText: { flex: 1, fontSize: 14.5, fontWeight: "700", lineHeight: 19 },
  saveStatus: { fontSize: 12, fontWeight: "700" },

  skeleton: { flex: 1, borderRadius: 18, borderWidth: 1, backgroundColor: "#F6F6F7", alignItems: "center", justifyContent: "center", padding: 24 },

  footer: { paddingHorizontal: 16, paddingTop: 8 },
  primaryWrap: { borderRadius: 16, overflow: "hidden", marginTop: 14, width: "100%" },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondary: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 18, alignItems: "center" },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  doneBtn: { marginTop: 12, paddingVertical: 10 },
  doneTxt: { fontSize: 14, fontWeight: "700" },

  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  confirmCard: { width: "100%", borderRadius: 22, padding: 22, gap: 10 },
  confirmTitle: { fontSize: 19, fontWeight: "800" },
  confirmSub: { fontSize: 14, lineHeight: 20 },
});

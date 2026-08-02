import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/playTogetherHaptics";
import { useRevealGameFlow } from "./useRevealGameFlow";
import { useGameRestart } from "./useGameRestart";
import { GameRestartButton, StartingOverOverlay } from "./GameRestartButton";
import { GameRulesButton } from "./GameRulesButton";
import { GAME_RULES } from "../constants/gameRules";

// ── Free-text reveal engine ───────────────────────────────────────────────────
// The reusable player for every WRITE-then-REVEAL conversation game (Finish the
// Sentence, Caption This, and any future text-answer game). It shares the exact
// same session model as the choice games — instant/async play, per-answer save,
// race-safe "both done", delayed reveal, notifications — via the ONE shared flow
// hook (useRevealGameFlow). It only ADDS free-text response support:
//   • configurable character limit + remaining-count,
//   • local draft preservation across backgrounding / app close,
//   • a SAFE submit: it never advances or locks a response until the save is
//     persisted-or-queued, and keeps the draft + offers retry on a hard failure,
//   • an optional per-round image (Caption This) resolved from a stable id in
//     the session, so both partners always see the identical image,
//   • per-response reactions on the reveal screen (react / favorite / vote).
// Each game is a thin content/copy wrapper around this — no game re-implements
// multiplayer, saving, or results.
// ──────────────────────────────────────────────────────────────────────────────

export type FreeTextPrompt = {
  id:      string;
  prompt:  string;   // sentence starter, caption instruction, etc.
  // Optional bundled/local image for the round (Caption This). Rendered from
  // this stable descriptor — never a remote URL — and the round id lives in the
  // session, so both partners always get the identical image, even after reopen.
  image?:  { emoji: string; accent: string; alt: string };
};

export type FreeTextReaction = { id: string; label: string; icon: string };

type SaveStatus = "idle" | "saving" | "error";

export interface FreeTextRevealGameProps {
  visible:     boolean;
  session:     GameSession | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  hasPartner:  boolean;
  onClose:     () => void;
  onPlayAgain?: () => void;
  onGameCompleted?: () => void;

  title:        string;
  emoji:        string;
  accentColor:  string;
  accentColor2: string;
  prompts:      FreeTextPrompt[];
  placeholder:  string;
  unitLabel?:   string;              // "Prompt" by default
  charLimit?:   number;              // configurable; default 200
  conversationStarters?: string[];
  reactions?:   FreeTextReaction[];  // results reactions (react / vote)
}

export function FreeTextRevealGame(props: FreeTextRevealGameProps) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="fullScreen">
      {props.session
        ? <FreeTextRevealContent {...props} session={props.session} />
        : props.visible && <LoadingFallback title={props.title} onClose={props.onClose} />}
    </Modal>
  );
}

function LoadingFallback({ title, onClose }: { title: string; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 14, padding: 28 }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>Loading {title}...</Text>
      <Pressable onPress={onClose} style={{ marginTop: 8, paddingVertical: 10, paddingHorizontal: 20 }}>
        <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Back</Text>
      </Pressable>
    </View>
  );
}

const draftKey = (sessionId: string, user: string, qid: string) => `usplus_ftdraft::${sessionId}::${user}::${qid}`;

function FreeTextRevealContent(props: FreeTextRevealGameProps & { session: GameSession }) {
  const {
    session, myCode, myName, partnerName, onClose, onGameCompleted,
    title, emoji, accentColor, accentColor2, prompts, placeholder,
    unitLabel = "Prompt", charLimit = 200, conversationStarters = [], reactions = [],
  } = props;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { restart, restarting } = useGameRestart(session.id);
  const { setResponseReaction } = useGameSessionActions();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const promptById = useMemo(() => new Map(prompts.map(p => [p.id, p])), [prompts]);

  // The single shared engine flow. This presenter only adds the free-text input,
  // safe submit + draft handling, and the reveal-with-reactions.
  const flow = useRevealGameFlow({
    session, myCode,
    fallbackIds: prompts.map(p => p.id),
    unitLabel,
    buildPairedSummary: (ids) => `Shared ${ids.length} responses together`,
    onGameCompleted,
  });
  const {
    phase, answeringAs, index, total, currentId, otherCode,
    myAnswers, partnerAnswers, resultsLoading,
  } = flow;
  const questionIds = flow.questionIds;

  const [draft, setDraft] = useState("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const submittingRef = useRef(false);

  // ── Draft preservation ──────────────────────────────────────────────────────
  // Restore any locally-saved draft whenever we land on a prompt (covers app
  // close / background mid-typing — the text is never silently lost). Cleared
  // synchronously first so the previous prompt's text never flashes.
  useEffect(() => {
    let cancelled = false;
    setDraft("");
    setSaveStatus("idle");
    submittingRef.current = false;
    if (currentId) {
      AsyncStorage.getItem(draftKey(session.id, answeringAs, currentId))
        .then(v => { if (!cancelled && v != null) setDraft(v); })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [currentId, answeringAs, session.id]);

  // Persist the draft on every keystroke so backgrounding can't lose it.
  useEffect(() => {
    if (!currentId) return;
    AsyncStorage.setItem(draftKey(session.id, answeringAs, currentId), draft).catch(() => {});
  }, [draft, currentId, answeringAs, session.id]);

  const cardOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    cardOpacity.setValue(0);
    Animated.timing(cardOpacity, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [index, answeringAs]);

  const current = currentId ? promptById.get(currentId) : undefined;
  const trimmed = draft.trim();
  const canSubmit = trimmed.length > 0 && saveStatus !== "saving";
  const remaining = charLimit - draft.length;
  const isLast = index + 1 >= total;

  // ── Safe submit: save first, only advance/lock once persisted-or-queued.
  const submit = async () => {
    if (!canSubmit || !currentId || submittingRef.current) return; // guards double-submit
    submittingRef.current = true;
    haptic("medium");
    setSaveStatus("saving");
    const ok = await flow.saveResponse(trimmed);
    if (!ok) {
      // Hard failure — keep the draft, surface it, allow retry. Do NOT advance.
      setSaveStatus("error");
      submittingRef.current = false;
      return;
    }
    // Persisted (or durably queued). Lock it in: clear the draft + advance.
    await AsyncStorage.removeItem(draftKey(session.id, answeringAs, currentId)).catch(() => {});
    setSaveStatus("idle");
    if (!isLast) setDraft("");
    submittingRef.current = false;
    await flow.advance(); // moves to next prompt, or finishes (no re-save)
  };

  const beginPartnerTurn = () => {
    haptic("medium");
    flow.beginPartnerTurn();
  };

  const Header = ({ showClose = true }: { showClose?: boolean }) => (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      {showClose
        ? <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}><Ionicons name="close" size={24} color={colors.foreground} /></Pressable>
        : <View style={{ width: 40 }} />}
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <GameRulesButton rules={GAME_RULES[session.gameType]} title={title} color={accentColor} />
        <GameRestartButton onPress={restart} color={colors.mutedForeground} disabled={restarting} />
      </View>
    </View>
  );

  if (total === 0) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header />
        <View style={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>{emoji}</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>{title}</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground }]}>No prompts found.</Text>
          <Pressable style={S.doneBtn} onPress={onClose}><Text style={[S.doneBtnTxt, { color: colors.mutedForeground }]}>Back</Text></Pressable>
        </View>
      </View>
    );
  }

  // ── RESULTS — reveal both responses + reactions ──
  if (phase === "results") {
    if (otherCode) {
      if (resultsLoading || !myAnswers || !partnerAnswers) {
        return <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}><ActivityIndicator size="large" color={accentColor} /></View>;
      }
      return (
        <View style={[S.root, { backgroundColor: colors.background }]}>
          <Header showClose={false} />
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
            <View style={{ alignItems: "center", gap: 6, marginBottom: 18 }}>
              <Text style={{ fontSize: 52 }}>{emoji}</Text>
              <Text style={[S.introTitle, { color: colors.foreground }]}>You both finished!</Text>
              <Text style={[S.introSub, { color: colors.mutedForeground, textAlign: "center" }]}>Here's what you each wrote.</Text>
            </View>

            {questionIds.map((qid, i) => {
              const p = promptById.get(qid);
              if (!p) return null;
              return (
                <View key={qid} style={[S.revealCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                  <Text style={[S.revealPrompt, { color: colors.mutedForeground }]}>{unitLabel} {i + 1}</Text>
                  {p.image
                    ? <CaptionImage image={p.image} S={S} />
                    : <Text style={[S.revealPromptText, { color: colors.foreground }]}>{p.prompt}</Text>}
                  <View style={{ gap: 12, marginTop: 12 }}>
                    <ResponseBlock
                      label={myName} labelColor={accentColor} bg={accentColor + "12"} border={accentColor + "33"}
                      text={myAnswers[qid] || "—"} S={S} colors={colors} accentColor={accentColor}
                      reactions={reactions} session={session} qid={qid} authorCode={myCode} myCode={myCode} otherCode={otherCode} partnerName={partnerName}
                      onReact={(r) => setResponseReaction(session.id, `${qid}::${myCode}::${myCode}`, r)}
                    />
                    <ResponseBlock
                      label={partnerName} labelColor={colors.mutedForeground} bg={colors.surface} border={colors.border + "50"}
                      text={partnerAnswers[qid] || "—"} S={S} colors={colors} accentColor={accentColor}
                      reactions={reactions} session={session} qid={qid} authorCode={otherCode} myCode={myCode} otherCode={otherCode} partnerName={partnerName}
                      onReact={(r) => setResponseReaction(session.id, `${qid}::${otherCode}::${myCode}`, r)}
                    />
                  </View>
                </View>
              );
            })}

            {conversationStarters.length > 0 && (
              <View style={[S.startersCard, { backgroundColor: accentColor + "10", borderColor: accentColor + "2A" }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 8 }}>
                  <Ionicons name="chatbubbles-outline" size={16} color={accentColor} />
                  <Text style={[S.startersTitle, { color: accentColor }]}>Talk about it</Text>
                </View>
                {conversationStarters.map((s, i) => (
                  <Text key={i} style={[S.starterText, { color: colors.foreground }]}>{`•  ${s}`}</Text>
                ))}
              </View>
            )}

            <Pressable style={S.primaryBtnWrap} onPress={onClose}>
              <LinearGradient colors={[accentColor, accentColor2]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={S.primaryBtnTxt}>Done</Text>
              </LinearGradient>
            </Pressable>
          </ScrollView>
        </View>
      );
    }
    // solo completion
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header showClose={false} />
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>🎉</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>Nicely done!</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground, textAlign: "center" }]}>You completed all {total} {unitLabel.toLowerCase()}{total === 1 ? "" : "s"}.</Text>
          <Pressable style={S.doneBtn} onPress={onClose}><Text style={[S.doneBtnTxt, { color: colors.mutedForeground }]}>Done</Text></Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[S.root, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Header />

      {phase === "loading" && <View style={S.centerWrap}><ActivityIndicator size="large" color={accentColor} /></View>}

      {phase === "pending" && (
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>✅</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>You're all done.</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground, textAlign: "center" }]}>
            Your shared responses will unlock after {partnerName} finishes. We'll let you both know — no need to wait here.
          </Text>
          <Pressable style={S.primaryBtnWrap} onPress={() => router.replace("/play-together" as any)}>
            <LinearGradient colors={[accentColor, accentColor2]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>Back to Play Together</Text>
            </LinearGradient>
          </Pressable>
          <Pressable style={S.doneBtn} onPress={() => router.replace("/(tabs)" as any)}>
            <Text style={[S.doneBtnTxt, { color: colors.mutedForeground }]}>Return Home</Text>
          </Pressable>
        </ScrollView>
      )}

      {phase === "handoff" && (
        <ScrollView contentContainerStyle={S.centerWrap}>
          <Text style={{ fontSize: 56 }}>🤝</Text>
          <Text style={[S.introTitle, { color: colors.foreground }]}>Pass the phone to {partnerName}</Text>
          <Text style={[S.introSub, { color: colors.mutedForeground, textAlign: "center" }]}>{myName}'s responses are locked. Tap when you're ready.</Text>
          <Pressable style={S.primaryBtnWrap} onPress={beginPartnerTurn}>
            <LinearGradient colors={[accentColor, accentColor2]} style={S.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnTxt}>I'm Ready</Text><Ionicons name="arrow-forward" size={18} color="#fff" />
            </LinearGradient>
          </Pressable>
        </ScrollView>
      )}

      {phase === "playing" && current && (
        <View style={{ flex: 1 }}>
          <View style={S.progressRow}>
            <View style={[S.progressTrack, { backgroundColor: colors.border + "30" }]}>
              <View style={[S.progressFill, { width: `${total > 0 ? (index / total) * 100 : 0}%`, backgroundColor: accentColor }]} />
            </View>
            <Text style={[S.progressText, { color: colors.mutedForeground }]}>{unitLabel} {index + 1} of {total}</Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
            <Animated.View style={{ opacity: cardOpacity, gap: 16 }}>
              {current.image
                ? <CaptionImage image={current.image} S={S} caption={current.prompt} />
                : (
                  <View style={[S.promptCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                    <Text style={[S.promptCardText, { color: colors.foreground }]}>{current.prompt}</Text>
                  </View>
                )}
              <TextInput
                style={[S.input, { backgroundColor: colors.surface, color: colors.foreground, borderColor: (saveStatus === "error" ? "#EF4444" : accentColor) + "40" }]}
                value={draft}
                onChangeText={setDraft}
                placeholder={placeholder}
                placeholderTextColor={colors.mutedForeground}
                multiline
                autoFocus
                maxLength={charLimit}
                editable={saveStatus !== "saving"}
              />
              <View style={S.metaRow}>
                {saveStatus === "error"
                  ? <Text style={[S.saveError]}>Couldn't save — tap Retry.</Text>
                  : <View />}
                <Text style={[S.charCount, { color: remaining <= 15 ? "#EF4444" : colors.mutedForeground }]}>{draft.length}/{charLimit}</Text>
              </View>
            </Animated.View>
          </ScrollView>

          {trimmed.length > 0 && (
            <View style={[S.footer, { paddingBottom: insets.bottom + 16 }]}>
              <Pressable style={S.nextBtnWrap} onPress={submit} disabled={saveStatus === "saving"}>
                <LinearGradient colors={[accentColor, accentColor2]} style={S.nextBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  {saveStatus === "saving"
                    ? <ActivityIndicator color="#fff" />
                    : (
                      <>
                        <Text style={S.nextBtnTxt}>{saveStatus === "error" ? "Retry" : isLast ? "Finish" : "Save & Continue"}</Text>
                        <Ionicons name={saveStatus === "error" ? "refresh" : "arrow-forward"} size={18} color="#fff" />
                      </>
                    )}
                </LinearGradient>
              </Pressable>
            </View>
          )}
        </View>
      )}
      <StartingOverOverlay visible={restarting} />
    </KeyboardAvoidingView>
  );
}

// A bundled/local "image" for Caption This — a framed scene drawn from a stable
// emoji descriptor (no remote URL). Falls back gracefully if somehow missing.
function CaptionImage({ image, S, caption }: { image?: FreeTextPrompt["image"]; S: any; caption?: string }) {
  if (!image) return <View style={S.imageFallback}><Ionicons name="image-outline" size={40} color="#fff" /></View>;
  return (
    <View>
      <LinearGradient colors={[image.accent, image.accent + "AA"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.imageCard}>
        <Text style={{ fontSize: 72 }}>{image.emoji}</Text>
      </LinearGradient>
      <Text style={S.imageAlt}>{caption || image.alt}</Text>
    </View>
  );
}

// One partner's response bubble on the reveal screen, with a reaction bar.
function ResponseBlock(props: {
  label: string; labelColor: string; bg: string; border: string; text: string;
  S: any; colors: FullThemeColors; accentColor: string;
  reactions: FreeTextReaction[]; session: GameSession; qid: string;
  authorCode: string; myCode: string; otherCode: string; partnerName: string;
  onReact: (reaction: string | null) => void;
}) {
  const { label, labelColor, bg, border, text, S, colors, accentColor, reactions, session, qid, authorCode, myCode, otherCode, partnerName, onReact } = props;
  const mine = session.responseReactions?.[`${qid}::${authorCode}::${myCode}`];
  const theirs = session.responseReactions?.[`${qid}::${authorCode}::${otherCode}`];
  return (
    <View style={[S.answerBubble, { backgroundColor: bg, borderColor: border }]}>
      <Text style={[S.answerName, { color: labelColor }]}>{label}</Text>
      <Text style={[S.answerText, { color: colors.foreground }]}>{text}</Text>
      {reactions.length > 0 && (
        <View style={S.reactionRow}>
          {reactions.map(r => {
            const on = mine === r.id;
            return (
              <Pressable
                key={r.id}
                onPress={() => { haptic("light"); onReact(on ? null : r.id); }}
                style={[S.reactionChip, { borderColor: on ? accentColor : colors.border + "60", backgroundColor: on ? accentColor + "1A" : "transparent" }]}
              >
                <Ionicons name={r.icon as any} size={13} color={on ? accentColor : colors.mutedForeground} />
                <Text style={[S.reactionText, { color: on ? accentColor : colors.mutedForeground }]}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {theirs && (
        <Text style={[S.partnerReacted, { color: colors.mutedForeground }]}>
          {partnerName} reacted: {reactions.find(r => r.id === theirs)?.label ?? theirs}
        </Text>
      )}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center", paddingHorizontal: 4 },

  centerWrap: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingVertical: 28, gap: 10 },
  introTitle: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5, marginTop: 4, textAlign: "center" },
  introSub: { fontSize: 14, fontWeight: "600", textAlign: "center", lineHeight: 20 },

  primaryBtnWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 20 },
  primaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  primaryBtnTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  doneBtn: { marginTop: 14, paddingVertical: 10 },
  doneBtnTxt: { fontSize: 14, fontWeight: "700" },

  progressRow: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 12, fontWeight: "700" },

  scroll: { padding: 20, paddingBottom: 24 },
  promptCard: { borderRadius: 20, borderWidth: 1, padding: 22, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3 },
  promptCardText: { fontSize: 19, fontWeight: "700", lineHeight: 26, textAlign: "center" },
  input: { minHeight: 120, borderRadius: 18, borderWidth: 1.5, padding: 16, fontSize: 16, lineHeight: 22, textAlignVertical: "top" },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 18 },
  charCount: { fontSize: 12, fontWeight: "700" },
  saveError: { fontSize: 12.5, fontWeight: "700", color: "#EF4444", flex: 1 },

  // Caption This image
  imageCard: { height: 190, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  imageFallback: { height: 190, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#64748B" },
  imageAlt: { fontSize: 13, fontWeight: "600", color: c.mutedForeground, textAlign: "center", marginTop: 8 },

  footer: { paddingHorizontal: 20, paddingTop: 8 },
  nextBtnWrap: { borderRadius: 16, overflow: "hidden" },
  nextBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  nextBtnTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },

  revealCard: { borderRadius: 18, borderWidth: 1, padding: 18, marginBottom: 12 },
  revealPrompt: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5, textTransform: "uppercase" },
  revealPromptText: { fontSize: 16, fontWeight: "700", lineHeight: 22, marginTop: 4 },
  answerBubble: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 4 },
  answerName: { fontSize: 11, fontWeight: "800" },
  answerText: { fontSize: 15, lineHeight: 21 },
  reactionRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  reactionChip: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  reactionText: { fontSize: 11.5, fontWeight: "700" },
  partnerReacted: { fontSize: 11.5, fontWeight: "600", marginTop: 4, fontStyle: "italic" },

  startersCard: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 4, marginBottom: 8, gap: 6 },
  startersTitle: { fontSize: 13, fontWeight: "800" },
  starterText: { fontSize: 14, lineHeight: 21 },
});

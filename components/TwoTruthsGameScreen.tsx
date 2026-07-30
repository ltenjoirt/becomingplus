import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform,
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

// ── Two Truths & a Lie ────────────────────────────────────────────────────────
// A two-phase, asymmetric game built entirely on the EXISTING conversation-game
// engine — it reuses shared sessions, the answers subcollection, completion
// tracking, resume, delayed reveal, notifications and finalize. It only leans on
// two minimal engine extensions for its first phase-gate: session.createdBy +
// recordTwoTruthsCreated (both submitted their statements → guessing unlocks),
// and setTwoTruthsFavorite. The second gate reuses the standard completedBy /
// status (who has guessed → reveal). No new engine.
//
// Flow (each partner, independently, at their own pace):
//   CREATE  → write two truths + one lie (saved as the "create" answer)
//   (gate: both created)
//   GUESS   → pick which of the partner's three statements is the lie
//   (gate: both guessed — reuses markParticipantComplete)
//   REVEAL  → who guessed right + conversation starters; not competitive.
// ──────────────────────────────────────────────────────────────────────────────

type Statement = { id: string; text: string };
type CreatePayload = { statements: Statement[]; lieId: string };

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
  charLimit?:  number; // per statement; default 100
}

const CONVO_STARTERS = [
  "What made you think that one was true?",
  "Tell the full story behind your funniest truth.",
  "What surprised you most?",
];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}
function parseCreate(v: string | undefined): CreatePayload | null {
  if (!v) return null;
  try { const p = JSON.parse(v); return Array.isArray(p?.statements) && p?.lieId ? p as CreatePayload : null; }
  catch { return null; }
}
const draftKey = (sid: string, code: string, f: string) => `usplus_ttl::${sid}::${code}::${f}`;

export function TwoTruthsGameScreen(props: Props) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="fullScreen">
      {props.session ? <Content {...props} session={props.session} /> : null}
    </Modal>
  );
}

function Content(props: Props & { session: GameSession }) {
  const { session, myCode, myName, partnerName, onClose, onGameCompleted, charLimit = 100 } = props;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { submitAnswer, getAnswers, markParticipantComplete, finalizeSession, recordTwoTruthsCreated, setTwoTruthsFavorite } = useGameSessionActions();

  const accent = "#FF4FA3", accent2 = "#FF7AC0";
  const otherCode = session.participantIds.find(id => id !== myCode);

  // ── Phase, derived from the LIVE session (createdBy = statements submitted,
  //    completedBy = guess submitted) so both partners react without polling. ──
  const createdBy = session.twoTruthsCreatedBy ?? [];
  const iCreated = createdBy.includes(myCode);
  const partnerCreated = !!otherCode && createdBy.includes(otherCode);
  const iGuessed = session.completedBy.includes(myCode);
  const partnerGuessed = !!otherCode && session.completedBy.includes(otherCode);
  const bothCreated = iCreated && (!otherCode || partnerCreated);
  const bothGuessed = iGuessed && (!otherCode || partnerGuessed);

  const phase: "create" | "wait_create" | "guess" | "wait_guess" | "reveal" | "solo_done" =
    !iCreated ? "create"
    : !otherCode ? "solo_done"
    : !bothCreated ? "wait_create"
    : !iGuessed ? "guess"
    : !bothGuessed ? "wait_guess"
    : "reveal";

  // ── CREATE form ─────────────────────────────────────────────────────────────
  const [t1, setT1] = useState(""); const [t2, setT2] = useState(""); const [lie, setLie] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "error">("idle");
  const submittingRef = useRef(false);

  // Restore drafts (survives app close mid-typing).
  useEffect(() => {
    if (phase !== "create") return;
    let cancelled = false;
    Promise.all([
      AsyncStorage.getItem(draftKey(session.id, myCode, "t1")),
      AsyncStorage.getItem(draftKey(session.id, myCode, "t2")),
      AsyncStorage.getItem(draftKey(session.id, myCode, "lie")),
    ]).then(([a, b, c]) => { if (cancelled) return; if (a != null) setT1(a); if (b != null) setT2(b); if (c != null) setLie(c); }).catch(() => {});
    return () => { cancelled = true; };
  }, [phase, session.id, myCode]);
  useEffect(() => { if (phase === "create") AsyncStorage.setItem(draftKey(session.id, myCode, "t1"), t1).catch(() => {}); }, [t1]);
  useEffect(() => { if (phase === "create") AsyncStorage.setItem(draftKey(session.id, myCode, "t2"), t2).catch(() => {}); }, [t2]);
  useEffect(() => { if (phase === "create") AsyncStorage.setItem(draftKey(session.id, myCode, "lie"), lie).catch(() => {}); }, [lie]);

  const vals = [t1.trim(), t2.trim(), lie.trim()];
  const allFilled = vals.every(v => v.length > 0);
  const distinct = new Set(vals.map(v => v.toLowerCase())).size === 3;
  const createValid = allFilled && distinct;
  const createError = !allFilled ? "" : !distinct ? "All three statements must be different." : "";

  const submitCreate = async () => {
    if (!createValid || submittingRef.current) return;
    submittingRef.current = true; haptic("medium"); setSaveStatus("saving");
    const payload: CreatePayload = {
      statements: [
        { id: `${myCode}::0`, text: t1.trim() },
        { id: `${myCode}::1`, text: t2.trim() },
        { id: `${myCode}::2`, text: lie.trim() },
      ],
      lieId: `${myCode}::2`,
    };
    const ok = await submitAnswer(session.id, "create", myCode, JSON.stringify(payload));
    if (!ok) { setSaveStatus("error"); submittingRef.current = false; return; }
    await Promise.all([
      AsyncStorage.removeItem(draftKey(session.id, myCode, "t1")),
      AsyncStorage.removeItem(draftKey(session.id, myCode, "t2")),
      AsyncStorage.removeItem(draftKey(session.id, myCode, "lie")),
    ]).catch(() => {});
    setSaveStatus("idle"); submittingRef.current = false;
    await recordTwoTruthsCreated(session.id, myCode); // updates createdBy live + notifies partner
  };

  // ── GUESS ─ load partner's statements (shuffled, lie hidden) ─────────────────
  const [partnerStatements, setPartnerStatements] = useState<Statement[] | null>(null);
  const [partnerLoadErr, setPartnerLoadErr] = useState(false);
  const [guessPick, setGuessPick] = useState<string | null>(null);
  const loadPartner = () => {
    if (!otherCode) return;
    setPartnerLoadErr(false);
    getAnswers(session.id, otherCode).then(a => {
      const p = parseCreate(a["create"]);
      if (!p) { setPartnerLoadErr(true); return; }
      setPartnerStatements([...p.statements].sort((x, y) => hashStr(x.id) - hashStr(y.id)));
    }).catch(() => setPartnerLoadErr(true));
  };
  useEffect(() => { if (phase === "guess") { setGuessPick(null); loadPartner(); } }, [phase, session.id, otherCode]);

  const submitGuess = async () => {
    if (!guessPick || submittingRef.current) return;
    submittingRef.current = true; haptic("medium"); setSaveStatus("saving");
    const ok = await submitAnswer(session.id, "guess", myCode, guessPick);
    if (!ok) { setSaveStatus("error"); submittingRef.current = false; return; }
    setSaveStatus("idle"); submittingRef.current = false;
    await markParticipantComplete(session.id, myCode, {
      waiting: { title: `${myName} made their guess.`, body: `Guess ${myName}'s lie to unlock your results.` },
      ready:   { title: "Your Two Truths & a Lie results are ready.", body: "See who spotted the lie." },
    });
  };

  // ── REVEAL ─ load both create payloads + both guesses ────────────────────────
  const [reveal, setReveal] = useState<{ mine: CreatePayload | null; theirs: CreatePayload | null; myGuess?: string; partnerGuess?: string } | null>(null);
  const finalizedRef = useRef(false);
  useEffect(() => {
    if (phase !== "reveal" || !otherCode) return;
    let cancelled = false;
    Promise.all([getAnswers(session.id, myCode), getAnswers(session.id, otherCode)]).then(([mine, theirs]) => {
      if (cancelled) return;
      const data = { mine: parseCreate(mine["create"]), theirs: parseCreate(theirs["create"]), myGuess: mine["guess"], partnerGuess: theirs["guess"] };
      setReveal(data);
      if (!finalizedRef.current) {
        finalizedRef.current = true;
        finalizeSession(session.id, "Two truths, one lie — and something new learned").then(() => onGameCompleted?.()).catch(() => {});
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [phase, otherCode, session.id]);

  // ── Chrome ────────────────────────────────────────────────────────────────
  const Header = ({ showClose = true }: { showClose?: boolean }) => (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      {showClose
        ? <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}><Ionicons name="close" size={24} color={colors.foreground} /></Pressable>
        : <View style={{ width: 40 }} />}
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Two Truths & a Lie</Text>
      <View style={{ width: 40 }} />
    </View>
  );
  const LeaveButtons = () => (
    <>
      <Pressable style={S.primaryWrap} onPress={() => router.replace("/play-together" as any)}>
        <LinearGradient colors={[accent, accent2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <Text style={S.primaryTxt}>Back to Play Together</Text>
        </LinearGradient>
      </Pressable>
      <Pressable style={S.doneBtn} onPress={() => router.replace("/(tabs)" as any)}>
        <Text style={[S.doneTxt, { color: colors.mutedForeground }]}>Return Home</Text>
      </Pressable>
    </>
  );

  // ── CREATE ──
  if (phase === "create") {
    const field = (label: string, hint: string, value: string, set: (v: string) => void, icon: string, tint: string) => (
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name={icon as any} size={15} color={tint} />
          <Text style={[S.fieldLabel, { color: tint }]}>{label}</Text>
        </View>
        <TextInput
          style={[S.field, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border + "60" }]}
          value={value} onChangeText={set} placeholder={hint} placeholderTextColor={colors.mutedForeground}
          maxLength={charLimit} multiline
        />
      </View>
    );
    return (
      <KeyboardAvoidingView style={[S.root, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Header />
        <ScrollView contentContainerStyle={S.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false}>
          <Text style={[S.stepTitle, { color: colors.foreground }]}>Write two truths and a lie</Text>
          <Text style={[S.stepSub, { color: colors.mutedForeground }]}>Two real things about you, one convincing fib. {partnerName} will try to spot the lie.</Text>
          <View style={{ gap: 16, marginTop: 8 }}>
            {field("Truth #1", "Something true about you…", t1, setT1, "checkmark-circle-outline", "#22C55E")}
            {field("Truth #2", "Another true thing…", t2, setT2, "checkmark-circle-outline", "#22C55E")}
            {field("The lie", "Something believable but false…", lie, setLie, "close-circle-outline", accent)}
          </View>
          {!!createError && <Text style={S.errText}>{createError}</Text>}
          {saveStatus === "error" && <Text style={S.errText}>Couldn't save — tap Submit to retry.</Text>}
          <Text style={[S.hint, { color: colors.mutedForeground }]}>Up to {charLimit} characters each.</Text>
        </ScrollView>
        <View style={[S.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Pressable style={[S.primaryWrap, !createValid && { opacity: 0.5 }]} onPress={submitCreate} disabled={!createValid || saveStatus === "saving"}>
            <LinearGradient colors={[accent, accent2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              {saveStatus === "saving" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>{saveStatus === "error" ? "Retry" : "Submit Statements"}</Text>}
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ── WAIT for partner to create ──
  if (phase === "wait_create" || phase === "solo_done") {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header showClose={false} />
        <ScrollView contentContainerStyle={S.center}>
          <Text style={{ fontSize: 56 }}>📝</Text>
          <Text style={[S.stepTitle, { color: colors.foreground, textAlign: "center" }]}>Statements locked in.</Text>
          <Text style={[S.stepSub, { color: colors.mutedForeground, textAlign: "center" }]}>
            {phase === "solo_done"
              ? "Connect with your partner to play the guessing round together."
              : `Guessing unlocks once ${partnerName} writes theirs. We'll let you both know — no need to wait here.`}
          </Text>
          <LeaveButtons />
        </ScrollView>
      </View>
    );
  }

  // ── GUESS ──
  if (phase === "guess") {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header />
        {partnerLoadErr ? (
          <View style={S.center}>
            <Ionicons name="cloud-offline-outline" size={40} color={colors.mutedForeground} />
            <Text style={[S.stepSub, { color: colors.mutedForeground, textAlign: "center" }]}>Couldn't load {partnerName}'s statements.</Text>
            <Pressable style={S.primaryWrap} onPress={loadPartner}><LinearGradient colors={[accent, accent2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Retry</Text></LinearGradient></Pressable>
          </View>
        ) : !partnerStatements ? (
          <View style={S.center}><ActivityIndicator size="large" color={accent} /></View>
        ) : (
          <>
            <ScrollView contentContainerStyle={S.scroll} showsVerticalScrollIndicator={false}>
              <Text style={[S.stepTitle, { color: colors.foreground }]}>Spot {partnerName}'s lie</Text>
              <Text style={[S.stepSub, { color: colors.mutedForeground }]}>Two are true, one is a fib. Which one don't you believe?</Text>
              <View style={{ gap: 12, marginTop: 10 }}>
                {partnerStatements.map(s => {
                  const on = guessPick === s.id;
                  return (
                    <Pressable key={s.id} onPress={() => { haptic("light"); setGuessPick(s.id); }}
                      style={[S.stmtCard, { backgroundColor: on ? accent + "1A" : colors.card, borderColor: on ? accent : colors.border + "40" }]}>
                      <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={20} color={on ? accent : colors.mutedForeground} />
                      <Text style={[S.stmtText, { color: colors.foreground }]}>{s.text}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {saveStatus === "error" && <Text style={S.errText}>Couldn't save your guess — tap to retry.</Text>}
            </ScrollView>
            {guessPick && (
              <View style={[S.footer, { paddingBottom: insets.bottom + 16 }]}>
                <Pressable style={S.primaryWrap} onPress={submitGuess} disabled={saveStatus === "saving"}>
                  <LinearGradient colors={[accent, accent2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    {saveStatus === "saving" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>{saveStatus === "error" ? "Retry" : "Lock In Guess"}</Text>}
                  </LinearGradient>
                </Pressable>
              </View>
            )}
          </>
        )}
      </View>
    );
  }

  // ── WAIT for partner to guess ──
  if (phase === "wait_guess") {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header showClose={false} />
        <ScrollView contentContainerStyle={S.center}>
          <Text style={{ fontSize: 56 }}>🕵️</Text>
          <Text style={[S.stepTitle, { color: colors.foreground, textAlign: "center" }]}>Guess locked in.</Text>
          <Text style={[S.stepSub, { color: colors.mutedForeground, textAlign: "center" }]}>
            Your shared results unlock after {partnerName} guesses. We'll let you both know.
          </Text>
          <LeaveButtons />
        </ScrollView>
      </View>
    );
  }

  // ── REVEAL ──
  if (!reveal || !reveal.mine || !reveal.theirs) {
    return <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}><ActivityIndicator size="large" color={accent} /></View>;
  }
  const { mine, theirs, myGuess, partnerGuess } = reveal;
  const myGuessRight = myGuess === theirs.lieId;         // I guessed the partner's lie
  const partnerGuessRight = partnerGuess === mine.lieId; // partner guessed my lie
  const bothRight = myGuessRight && partnerGuessRight;
  const myFav = session.twoTruthsFavorites?.[myCode];

  const favorite = (s: Statement, author: string) => {
    haptic("light");
    if (myFav?.id === s.id) setTwoTruthsFavorite(session.id, myCode, null);
    else setTwoTruthsFavorite(session.id, myCode, { id: s.id, text: s.text, author });
  };

  const StatementList = ({ payload, guessedId, label }: { payload: CreatePayload; guessedId?: string; label: string }) => (
    <View style={[S.revealCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
      <Text style={[S.revealLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {payload.statements.map(s => {
        const isLie = s.id === payload.lieId;
        const wasGuessed = guessedId === s.id;
        const author = payload.lieId.split("::")[0];
        const canFav = !isLie; // favorite a TRUTH
        return (
          <View key={s.id} style={[S.revealStmt, { borderColor: (isLie ? accent : "#22C55E") + "40", backgroundColor: (isLie ? accent : "#22C55E") + "0E" }]}>
            <Ionicons name={isLie ? "close-circle" : "checkmark-circle"} size={18} color={isLie ? accent : "#22C55E"} />
            <View style={{ flex: 1 }}>
              <Text style={[S.revealStmtText, { color: colors.foreground }]}>{s.text}</Text>
              <View style={S.tagRow}>
                {isLie && <Text style={[S.tag, { color: accent }]}>The lie</Text>}
                {wasGuessed && <Text style={[S.tag, { color: colors.mutedForeground }]}>· guessed this</Text>}
              </View>
            </View>
            {canFav && (
              <Pressable onPress={() => favorite(s, author)} hitSlop={8}>
                <Ionicons name={myFav?.id === s.id ? "heart" : "heart-outline"} size={18} color={myFav?.id === s.id ? accent : colors.mutedForeground} />
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <Header showClose={false} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", gap: 6, marginBottom: 16 }}>
          <Text style={{ fontSize: 52 }}>🕵️</Text>
          <Text style={[S.stepTitle, { color: colors.foreground, textAlign: "center" }]}>{bothRight ? "You both spotted the lie!" : "The lies are revealed"}</Text>
          <Text style={[S.stepSub, { color: colors.mutedForeground, textAlign: "center" }]}>The fun part isn't who won — it's what you learned about each other.</Text>
        </View>

        <View style={S.scoreRow}>
          <View style={[S.scoreCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Ionicons name={myGuessRight ? "checkmark-circle" : "close-circle"} size={20} color={myGuessRight ? "#22C55E" : accent} />
            <Text style={[S.scoreText, { color: colors.foreground }]}>You {myGuessRight ? "spotted" : "missed"} {partnerName}'s lie</Text>
          </View>
          <View style={[S.scoreCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Ionicons name={partnerGuessRight ? "checkmark-circle" : "close-circle"} size={20} color={partnerGuessRight ? "#22C55E" : accent} />
            <Text style={[S.scoreText, { color: colors.foreground }]}>{partnerName} {partnerGuessRight ? "spotted" : "missed"} your lie</Text>
          </View>
        </View>

        <StatementList payload={theirs} guessedId={myGuess} label={`${partnerName.toUpperCase()}'S STATEMENTS`} />
        <StatementList payload={mine} guessedId={partnerGuess} label="YOUR STATEMENTS" />

        <Text style={[S.favHint, { color: colors.mutedForeground }]}>Tap the heart on a truth to keep it as a favorite.</Text>

        <View style={[S.startersCard, { backgroundColor: accent + "10", borderColor: accent + "2A" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 8 }}>
            <Ionicons name="chatbubbles-outline" size={16} color={accent} />
            <Text style={[S.startersTitle, { color: accent }]}>Keep talking</Text>
          </View>
          {CONVO_STARTERS.map((s, i) => <Text key={i} style={[S.starterText, { color: colors.foreground }]}>{`•  ${s}`}</Text>)}
        </View>

        <Pressable style={S.primaryWrap} onPress={onClose}>
          <LinearGradient colors={[accent, accent2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Text style={S.primaryTxt}>Done</Text>
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },

  scroll: { padding: 20, paddingBottom: 24, gap: 6 },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingVertical: 28, gap: 12 },
  stepTitle: { fontSize: 22, fontWeight: "900", letterSpacing: -0.4 },
  stepSub: { fontSize: 14, fontWeight: "500", lineHeight: 20, marginTop: 6 },
  hint: { fontSize: 12, fontWeight: "600", marginTop: 12, textAlign: "center" },
  errText: { fontSize: 13, fontWeight: "700", color: "#EF4444", marginTop: 12 },

  fieldLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase" },
  field: { minHeight: 52, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, lineHeight: 21, textAlignVertical: "top" },

  stmtCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1.5, padding: 16 },
  stmtText: { flex: 1, fontSize: 16, fontWeight: "600", lineHeight: 22 },

  footer: { paddingHorizontal: 20, paddingTop: 8 },
  primaryWrap: { borderRadius: 16, overflow: "hidden", marginTop: 18, width: "100%" },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  doneBtn: { marginTop: 12, paddingVertical: 10 },
  doneTxt: { fontSize: 14, fontWeight: "700" },

  scoreRow: { flexDirection: "row", gap: 10, marginBottom: 18 },
  scoreCard: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, gap: 8, alignItems: "flex-start" },
  scoreText: { fontSize: 13, fontWeight: "700", lineHeight: 18 },

  revealCard: { borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 12, gap: 10 },
  revealLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  revealStmt: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, borderWidth: 1, padding: 12 },
  revealStmtText: { fontSize: 14.5, fontWeight: "600", lineHeight: 20 },
  tagRow: { flexDirection: "row", gap: 6, marginTop: 3 },
  tag: { fontSize: 11.5, fontWeight: "700" },
  favHint: { fontSize: 12, fontWeight: "600", textAlign: "center", marginBottom: 8 },

  startersCard: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 4, gap: 6 },
  startersTitle: { fontSize: 13, fontWeight: "800" },
  starterText: { fontSize: 14, lineHeight: 21 },
});

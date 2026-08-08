import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import { useUser } from "../context/UserContext";
import { useWeeklyConnection } from "../context/WeeklyConnectionContext";
import { WeeklyConnectionStep } from "../lib/weeklyConnection/model";
import { haptic } from "../lib/playTogetherHaptics";

// ── Weekly Connection — guided weekly ritual (Date → Conversation → Prayer →
// Reflection). Phase 1 delivers the entry: the intro, starting the shared ritual,
// and the completed state. The individual steps arrive in Phases 3–7; a temporary
// "Mark as Complete" makes the full loop demoable now (replaced by the real flow).
// One route, status-driven; peaceful, minimal, light/dark. ─────────────────────

const ACCENT = "#FF6B5B", ACCENT2 = "#FF8A7D";

const STEPS = [
  { icon: "restaurant-outline", label: "A simple date together" },
  { icon: "chatbubbles-outline", label: "A guided conversation" },
  { icon: "heart-outline", label: "Pray together" },
  { icon: "sparkles-outline", label: "A short reflection" },
];

export default function WeeklyConnectionScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const wc = useWeeklyConnection();
  const [busy, setBusy] = useState<string | null>(null);

  // ── LOCAL navigation (Problem 1 fix) ────────────────────────────────────────
  // Each partner moves through the ritual INDEPENDENTLY. Step + conversation index
  // are LOCAL to this device, NOT read from the shared record — so one partner
  // tapping Continue can never move the other partner's screen. Answers still sync
  // to Firestore in real time (that's shared session data, kept separate from
  // per-user navigation). Only the joint transitions stay shared: status
  // not_started→in_progress (Start) and →completed (the final "Continue Together").
  const [step, setStep] = useState<WeeklyConnectionStep>("date");
  const [convIndex, setConvIndex] = useState(0);

  const header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Weekly Connection</Text>
      <Pressable onPress={() => router.push("/weekly-connection-settings" as any)} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Weekly Connection settings">
        <Ionicons name="settings-outline" size={20} color={colors.foreground} />
      </Pressable>
    </View>
  );

  if (!wc.available) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header}
        <View style={S.center}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A" }]}>
            <Ionicons name="heart-circle-outline" size={30} color={ACCENT} />
          </View>
          <Text style={[S.body, { color: colors.mutedForeground, textAlign: "center" }]}>
            Your Weekly Connection appears on {wc.dayLabel}s. Come back then to begin this week's ritual together.
          </Text>
          <Pressable style={S.ghostBtn} onPress={() => router.push("/weekly-connection-history" as any)} accessibilityRole="button" accessibilityLabel="View past connections">
            <Text style={[S.ghostTxt, { color: ACCENT }]}>View Past Connections</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (wc.loading) {
    return <View style={[S.root, { backgroundColor: colors.background }]}>{header}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  }

  const onStart = async () => {
    if (busy) return;
    setBusy("start"); haptic("medium");
    await wc.startConnection();
    setBusy(null);
  };
  const onComplete = async () => {
    if (busy) return;
    setBusy("complete"); haptic("medium");
    await wc.completeConnection();
    setBusy(null);
  };
  const onShuffle = async () => {
    if (busy) return;
    setBusy("shuffle"); haptic("light");
    await wc.shuffleDate();
    setBusy(null);
  };
  const onConfirmDate = async () => {
    if (busy) return;
    setBusy("confirm"); haptic("medium");
    await wc.confirmDate();     // persist the shared date choice
    setStep("conversation");    // advance THIS device only
    setBusy(null);
  };

  // ── COMPLETED ──
  if (wc.status === "completed") {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28, alignItems: "center" }} showsVerticalScrollIndicator={false}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A", marginTop: 8 }]}>
            <Ionicons name="checkmark-done" size={30} color={ACCENT} />
          </View>
          <Text style={[S.h1, { color: colors.foreground, textAlign: "center", marginTop: 16 }]}>Weekly Connection Complete</Text>
          <Text style={[S.body, { color: ACCENT, textAlign: "center", marginTop: 6, fontWeight: "700" }]}>Small moments create strong marriages.</Text>

          {/* What you did together tonight */}
          <View style={[S.checklistCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
            {[
              { label: "Date Completed", done: !!wc.record?.dateIdeaId },
              { label: "Conversation Completed", done: Object.keys(wc.conversationAnswers).length > 0 },
              { label: wc.prayerRequests.length > 0 ? "Prayer Together" : "Prayer Together (skipped)", done: true },
              { label: "Reflection Saved", done: !!wc.record?.memoryId },
            ].map((item, i) => (
              <View key={i} style={S.checkRow}>
                <View style={[S.checkDot, { backgroundColor: item.done ? ACCENT : colors.border + "50" }]}>
                  <Ionicons name="checkmark" size={13} color="#fff" />
                </View>
                <Text style={[S.checkLabel, { color: colors.foreground }]}>{item.label}</Text>
              </View>
            ))}
          </View>

          <View style={[S.nextCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
            <Text style={[S.nextLabel, { color: colors.mutedForeground }]}>Next Connection</Text>
            <Text style={[S.nextValue, { color: colors.foreground }]}>{wc.dayLabel}</Text>
          </View>

          <Pressable style={[S.primaryWrap, { width: "100%", marginTop: 24 }]}
            onPress={() => router.push({ pathname: "/weekly-connection-recap", params: { weekKey: wc.weekKey } } as any)}
            accessibilityRole="button" accessibilityLabel="Review our connection">
            <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
              <Ionicons name="albums-outline" size={18} color="#fff" />
              <Text style={S.primaryTxt}>Review Our Connection</Text>
            </LinearGradient>
          </Pressable>

          <Pressable style={[S.secondaryBtn, { width: "100%", borderColor: colors.border + "90", marginTop: 10 }]} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="See you next week">
            <Text style={[S.secondaryTxt, { color: colors.foreground }]}>See You Next Week</Text>
          </Pressable>

          <Pressable style={S.ghostBtn} onPress={() => router.push("/weekly-connection-history" as any)} accessibilityRole="button" accessibilityLabel="View past connections">
            <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>View Past Connections</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  // ── IN PROGRESS — guided ritual step machine (LOCAL step per device) ──
  if (wc.status === "in_progress") {
    // Step 1: Date suggestion ("Tonight's Date").
    if (step === "date") {
      const idea = wc.dateIdea;
      return (
        <View style={[S.root, { backgroundColor: colors.background }]}>{header}
          <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
            <Text style={[S.h1, { color: colors.foreground }]}>Tonight's Date</Text>
            <Text style={[S.body, { color: colors.mutedForeground, marginTop: 8 }]}>Start with a simple date together. Not feeling it? Shuffle for another idea.</Text>

            <View style={[S.ideaCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
              <Text style={[S.ideaTitle, { color: colors.foreground }]}>{idea.title}</Text>
              <View style={S.ideaMetaRow}>
                <View style={[S.metaChip, { backgroundColor: ACCENT + "12" }]}>
                  <Ionicons name="time-outline" size={13} color={ACCENT} />
                  <Text style={[S.metaTxt, { color: ACCENT }]}>{idea.time}</Text>
                </View>
                <View style={[S.metaChip, { backgroundColor: ACCENT + "12" }]}>
                  <Ionicons name="wallet-outline" size={13} color={ACCENT} />
                  <Text style={[S.metaTxt, { color: ACCENT }]}>{idea.budget}</Text>
                </View>
                <View style={[S.metaChip, { backgroundColor: ACCENT + "12" }]}>
                  <Ionicons name={idea.location === "Home" ? "home-outline" : "navigate-outline"} size={13} color={ACCENT} />
                  <Text style={[S.metaTxt, { color: ACCENT }]}>{idea.location}</Text>
                </View>
              </View>
              <Text style={[S.body, { color: colors.foreground, marginTop: 14 }]}>{idea.description}</Text>
            </View>

            <View style={{ gap: 10, marginTop: 24 }}>
              <Pressable style={S.primaryWrap} onPress={onConfirmDate} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Let's do it">
                <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                  {busy === "confirm" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Let's Do It</Text>}
                </LinearGradient>
              </Pressable>
              <Pressable style={[S.secondaryBtn, { borderColor: ACCENT + "80", flexDirection: "row", justifyContent: "center", gap: 8 }]} onPress={onShuffle} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Shuffle idea">
                {busy === "shuffle" ? <ActivityIndicator color={ACCENT} /> : (<><Ionicons name="shuffle" size={18} color={ACCENT} /><Text style={[S.secondaryTxt, { color: ACCENT }]}>Shuffle Idea</Text></>)}
              </Pressable>
              <Pressable style={S.ghostBtn} onPress={() => router.push("/date-wheel" as any)} accessibilityRole="button" accessibilityLabel="Use date night wheel">
                <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Use Date Night Wheel</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      );
    }

    // Step 2: Guided conversation (one question at a time). Local index + advance.
    if (step === "conversation") {
      return <ConversationStep wc={wc} colors={colors} S={S} insets={insets} header={header}
        index={convIndex} setIndex={setConvIndex} onDone={() => setStep("prayer")} />;
    }

    // Step 3: Pray together.
    if (step === "prayer") {
      return <PrayerStep wc={wc} colors={colors} S={S} insets={insets} header={header} onDone={() => setStep("reflection")} />;
    }

    // Step 4: Weekly reflection + the joint "Continue Together" finish.
    if (step === "reflection") {
      return <ReflectionStep wc={wc} colors={colors} S={S} insets={insets} header={header} />;
    }

    // Fallback (e.g. a transient summary state before completion) — allow finishing.
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
          <Text style={[S.h1, { color: colors.foreground }]}>Almost done</Text>
          <View style={[S.startedBanner, { backgroundColor: colors.card, borderColor: ACCENT + "40", marginTop: 16 }]}>
            <Ionicons name="time-outline" size={20} color={ACCENT} />
            <Text style={[S.startedTxt, { color: colors.foreground }]}>
              The closing reflection arrives in the next update. For now, you can wrap up your connection.
            </Text>
          </View>
          <View style={{ gap: 10, marginTop: 20 }}>
            <Pressable style={S.primaryWrap} onPress={onComplete} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Mark as complete">
              <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                {busy === "complete" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Mark as Complete</Text>}
              </LinearGradient>
            </Pressable>
            <Pressable style={S.ghostBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to home">
              <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Back to Home</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ── NOT STARTED — intro ──
  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>{header}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <View style={S.hero} accessible accessibilityLabel="Weekly Connection">
          <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={S.heroGlyph}><Ionicons name="heart-circle-outline" size={40} color="#fff" /></View>
        </View>

        <Text style={[S.h1, { color: colors.foreground, marginTop: 18 }]}>Weekly Connection</Text>
        <Text style={[S.subtitle, { color: ACCENT }]}>Set aside intentional time together.</Text>
        <Text style={[S.body, { color: colors.mutedForeground, marginTop: 12 }]}>Reconnect, reflect, and enjoy a simple date together.</Text>

        {/* Schedule + setup entry point (first-run couples confirm their day/time) */}
        <Pressable onPress={() => router.push("/weekly-connection-settings" as any)} style={[S.scheduleRow, { borderColor: colors.border + "60" }]} accessibilityRole="button" accessibilityLabel="Change day and time">
          <Ionicons name="calendar-outline" size={16} color={ACCENT} />
          <Text style={[S.scheduleTxt, { color: colors.foreground }]}>Every {wc.dayLabel} at {wc.timeLabel}</Text>
          <Text style={[S.scheduleChange, { color: ACCENT }]}>{wc.settingsConfigured ? "Change" : "Set up"}</Text>
        </Pressable>

        {/* The ritual flow */}
        <View style={{ gap: 10, marginTop: 22 }}>
          {STEPS.map((s, i) => (
            <View key={i} style={[S.stepRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <View style={[S.stepIcon, { backgroundColor: ACCENT + "16" }]}>
                <Ionicons name={s.icon as any} size={18} color={ACCENT} />
              </View>
              <Text style={[S.stepLabel, { color: colors.foreground }]}>{s.label}</Text>
            </View>
          ))}
        </View>

        <Pressable style={[S.primaryWrap, { marginTop: 26 }]} onPress={onStart} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Start weekly connection">
          <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
            {busy === "start" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Start Weekly Connection</Text>}
          </LinearGradient>
        </Pressable>
        <Pressable style={S.ghostBtn} onPress={() => router.push("/weekly-connection-history" as any)} accessibilityRole="button" accessibilityLabel="View past connections">
          <Text style={[S.ghostTxt, { color: ACCENT }]}>View Past Connections</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

// ── Guided conversation step (one question at a time; both partners answer) ────
function ConversationStep({ wc, colors, S, insets, header, index: rawIndex, setIndex, onDone }: {
  wc: ReturnType<typeof useWeeklyConnection>; colors: ThemeColors; S: any; insets: any; header: React.ReactNode;
  index: number; setIndex: (i: number) => void; onDone: () => void;
}) {
  const { partner } = useUser();
  const partnerName = partner?.name ?? "your partner";
  const questions = wc.conversationQuestions;
  const total = questions.length;
  const index = Math.min(Math.max(rawIndex, 0), Math.max(total - 1, 0));
  const q = questions[index];
  const isLast = index >= total - 1;

  const savedMine = (q && wc.myCode) ? (wc.conversationAnswers[q.id]?.[wc.myCode] ?? "") : "";
  const partnerAnswer = (q && wc.partnerCode) ? (wc.conversationAnswers[q.id]?.[wc.partnerCode] ?? "") : "";

  const [text, setText] = useState(savedMine);
  const [busy, setBusy] = useState<string | null>(null);
  // Reset the field to this question's saved answer whenever MY local index changes
  // (or the partner's live answer to the current question arrives).
  useEffect(() => { setText(savedMine); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [index, q?.id]);

  if (!q) {
    return <View style={[S.root, { backgroundColor: colors.background }]}>{header}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  }

  const saveAnswer = async () => { if (q) await wc.saveConversationAnswer(q.id, text.trim()); };
  const onNext = async () => {
    if (busy) return;
    setBusy("next"); haptic("light");
    await saveAnswer();               // answer syncs to Firestore (shared)
    if (isLast) onDone();             // advance THIS device only → prayer
    else setIndex(index + 1);         // advance THIS device only → next question
    setBusy(null);
  };
  const onBack = async () => {
    if (busy || index === 0) return;
    setBusy("back");
    await saveAnswer();
    setIndex(index - 1);              // THIS device only
    setBusy(null);
  };

  return (
    <KeyboardAvoidingView style={[S.root, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={S.convTopRow}>
          <Text style={[S.convProgress, { color: colors.mutedForeground }]}>Question {index + 1} of {total}</Text>
          <View style={[S.metaChip, { backgroundColor: ACCENT + "12" }]}>
            <Text style={[S.metaTxt, { color: ACCENT }]}>{q.category}</Text>
          </View>
        </View>

        <Text style={[S.convQuestion, { color: colors.foreground }]}>{q.text}</Text>

        <Text style={[S.answerLabel, { color: colors.foreground }]}>Your answer</Text>
        <TextInput
          value={text} onChangeText={setText} onEndEditing={saveAnswer}
          placeholder="Share your thoughts…" placeholderTextColor={colors.mutedForeground}
          multiline textAlignVertical="top"
          style={[S.answerInput, { backgroundColor: colors.card, borderColor: colors.border + "70", color: colors.foreground }]}
          accessibilityLabel="Your answer"
        />

        {/* Partner's answer (revealed as they respond) */}
        <View style={[S.partnerCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          <Text style={[S.answerLabel, { color: colors.mutedForeground, marginTop: 0 }]}>{partnerName}</Text>
          {partnerAnswer
            ? <Text style={[S.body, { color: colors.foreground, marginTop: 4 }]}>{partnerAnswer}</Text>
            : <Text style={[S.body, { color: colors.mutedForeground, marginTop: 4, fontStyle: "italic" }]}>Waiting for {partnerName} to answer…</Text>}
        </View>

        <View style={{ flexDirection: "row", gap: 10, marginTop: 24 }}>
          {index > 0 && (
            <Pressable style={[S.secondaryBtn, { flex: 1, borderColor: colors.border + "90" }]} onPress={onBack} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Previous question">
              <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Back</Text>
            </Pressable>
          )}
          <Pressable style={[S.primaryWrap, { flex: 1 }]} onPress={onNext} disabled={!!busy} accessibilityRole="button" accessibilityLabel={isLast ? "Continue to prayer" : "Next question"}>
            <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
              {busy === "next" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>{isLast ? "Continue" : "Next"}</Text>}
            </LinearGradient>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Pray together step ────────────────────────────────────────────────────────
function PrayerStep({ wc, colors, S, insets, header, onDone }: {
  wc: ReturnType<typeof useWeeklyConnection>; colors: ThemeColors; S: any; insets: any; header: React.ReactNode;
  onDone: () => void;
}) {
  // Seed from any already-saved requests, else one empty field.
  const initial = wc.prayerRequests.length ? wc.prayerRequests.map((r, i) => ({ key: `s${i}`, text: r.text })) : [{ key: "k0", text: "" }];
  const [rows, setRows] = useState<{ key: string; text: string }[]>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const seq = React.useRef(1);

  const setText = (key: string, text: string) => setRows(rs => rs.map(r => r.key === key ? { ...r, text } : r));
  const addRow = () => { haptic("light"); setRows(rs => [...rs, { key: `k${seq.current++}`, text: "" }]); };
  const removeRow = (key: string) => setRows(rs => rs.length > 1 ? rs.filter(r => r.key !== key) : rs);

  const onSave = async () => {
    if (busy) return;
    setBusy("save"); haptic("medium");
    await wc.savePrayer(rows.map(r => r.text));   // prayer requests sync (shared)
    onDone();                                     // advance THIS device only → reflection
    setBusy(null);
  };
  const onSkip = async () => {
    if (busy) return;
    setBusy("skip");
    onDone();                                     // skip = advance THIS device only, save nothing
    setBusy(null);
  };

  return (
    <KeyboardAvoidingView style={[S.root, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={[S.hero, { height: 110 }]} accessible accessibilityLabel="Pray together">
          <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={S.heroGlyph}><Ionicons name="heart-outline" size={36} color="#fff" /></View>
        </View>

        <Text style={[S.h1, { color: colors.foreground, marginTop: 18 }]}>Pray Together</Text>
        <Text style={[S.body, { color: colors.mutedForeground, marginTop: 8 }]}>
          Take a few minutes to pray together before ending your Weekly Connection.
        </Text>

        <Text style={[S.answerLabel, { color: colors.foreground }]}>Prayer requests (optional)</Text>
        <View style={{ gap: 10 }}>
          {rows.map(r => (
            <View key={r.key} style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
              <TextInput
                value={r.text} onChangeText={t => setText(r.key, t)}
                placeholder="Something to pray about together…" placeholderTextColor={colors.mutedForeground}
                multiline textAlignVertical="top"
                style={[S.answerInput, { flex: 1, minHeight: 56, backgroundColor: colors.card, borderColor: colors.border + "70", color: colors.foreground }]}
                accessibilityLabel="Prayer request"
              />
              {rows.length > 1 && (
                <Pressable onPress={() => removeRow(r.key)} hitSlop={10} style={S.prayerRemove} accessibilityRole="button" accessibilityLabel="Remove prayer request">
                  <Ionicons name="close-circle" size={22} color={colors.mutedForeground} />
                </Pressable>
              )}
            </View>
          ))}
        </View>

        <Pressable onPress={addRow} style={S.addRow} accessibilityRole="button" accessibilityLabel="Add prayer request">
          <Ionicons name="add-circle-outline" size={18} color={ACCENT} />
          <Text style={[S.addRowTxt, { color: ACCENT }]}>Add Prayer Request</Text>
        </Pressable>

        <View style={{ gap: 10, marginTop: 24 }}>
          <Pressable style={S.primaryWrap} onPress={onSave} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Save prayer">
            <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
              {busy === "save" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Save Prayer</Text>}
            </LinearGradient>
          </Pressable>
          <Pressable style={S.ghostBtn} onPress={onSkip} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Skip">
            <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Skip</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Weekly reflection step (connection rating + favorite; saves to Memories) ───
function ReflectionStep({ wc, colors, S, insets, header }: {
  wc: ReturnType<typeof useWeeklyConnection>; colors: ThemeColors; S: any; insets: any; header: React.ReactNode;
}) {
  const { partner } = useUser();
  const partnerName = partner?.name ?? "your partner";
  const myRatingSaved = wc.myCode ? wc.reflection.connection[wc.myCode] : undefined;
  const partnerRating = wc.partnerCode ? wc.reflection.connection[wc.partnerCode] : undefined;
  const myFavSaved = wc.myCode ? (wc.reflection.favorite[wc.myCode] ?? "") : "";

  // The joint gate: each partner marks themselves done; nobody's screen advances
  // until BOTH are done and someone taps "Continue Together" (which completes the
  // shared record → both flip to the recap together via the listener).
  const iAmDone = !!(wc.myCode && wc.reflection.done?.[wc.myCode]);
  const partnerDone = !!(wc.partnerCode && wc.reflection.done?.[wc.partnerCode]);

  const [rating, setRating] = useState<number | undefined>(myRatingSaved);
  const [fav, setFav] = useState(myFavSaved);
  const [busy, setBusy] = useState<string | null>(null);

  const pickRating = (n: number) => { setRating(n); haptic("light"); wc.saveConnectionRating(n); };
  const saveFav = () => wc.saveFavorite(fav.trim());

  const onImDone = async () => {
    if (busy || rating == null) return;
    setBusy("done"); haptic("medium");
    await saveFav();                 // per-user, syncs
    await wc.markReflectionDone();   // per-user done flag, syncs (does NOT navigate the partner)
    setBusy(null);
  };
  const onContinueTogether = async () => {
    if (busy) return;
    setBusy("finish"); haptic("medium");
    await wc.finishConnection();     // marks the shared record completed → BOTH flip to the recap
    setBusy(null);
  };

  // ── After I've marked done: waiting state, then the joint "Continue Together" ──
  if (iAmDone) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A", alignSelf: "center", marginTop: 16 }]}>
            <Ionicons name={partnerDone ? "heart" : "checkmark"} size={28} color={ACCENT} />
          </View>
          <Text style={[S.h1, { color: colors.foreground, textAlign: "center", marginTop: 16 }]}>You're done</Text>
          <Text style={[S.body, { color: colors.mutedForeground, textAlign: "center", marginTop: 8 }]}>
            {partnerDone
              ? `${partnerName} is ready too. Finish your Weekly Connection together.`
              : `Waiting for ${partnerName} to finish their reflection…`}
          </Text>

          {partnerDone ? (
            <Pressable style={[S.primaryWrap, { marginTop: 26 }]} onPress={onContinueTogether} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Continue together">
              <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                {busy === "finish" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Continue Together</Text>}
              </LinearGradient>
            </Pressable>
          ) : (
            <View style={[S.startedBanner, { backgroundColor: colors.card, borderColor: ACCENT + "40", marginTop: 26 }]}>
              <ActivityIndicator color={ACCENT} />
              <Text style={[S.startedTxt, { color: colors.foreground }]}>We'll move on together as soon as {partnerName} is done.</Text>
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[S.root, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={[S.h1, { color: colors.foreground }]}>How connected do you feel after tonight?</Text>
        <View style={S.ratingRow}>
          {[1, 2, 3, 4, 5].map(n => {
            const active = rating === n;
            return (
              <Pressable key={n} onPress={() => pickRating(n)}
                accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${n} out of 5`}
                style={[S.ratingBtn, { borderColor: active ? ACCENT : colors.border + "70", backgroundColor: active ? ACCENT : colors.card }]}>
                <Text style={[S.ratingNum, { color: active ? "#fff" : colors.foreground }]}>{n}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={S.ratingEndsRow}>
          <Text style={[S.ratingEnd, { color: colors.mutedForeground }]}>Not very</Text>
          <Text style={[S.ratingEnd, { color: colors.mutedForeground }]}>Deeply</Text>
        </View>
        <Text style={[S.body, { color: colors.mutedForeground, marginTop: 8 }]}>
          {partnerRating != null ? `${partnerName} felt ${partnerRating}/5 connected.` : `Waiting for ${partnerName}'s answer…`}
        </Text>

        <Text style={[S.reflectSubQ, { color: colors.foreground }]}>What was your favorite part of tonight?</Text>
        <TextInput
          value={fav} onChangeText={setFav} onEndEditing={saveFav}
          placeholder="An optional note to remember tonight by…" placeholderTextColor={colors.mutedForeground}
          multiline textAlignVertical="top"
          style={[S.answerInput, { marginTop: 8, backgroundColor: colors.card, borderColor: colors.border + "70", color: colors.foreground }]}
          accessibilityLabel="Favorite part of tonight"
        />

        <View style={{ gap: 10, marginTop: 24 }}>
          <Pressable style={[S.primaryWrap, { opacity: rating == null ? 0.5 : 1 }]} onPress={onImDone} disabled={!!busy || rating == null} accessibilityRole="button" accessibilityLabel="I'm done">
            <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
              {busy === "done" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>I'm Done</Text>}
            </LinearGradient>
          </Pressable>
          <Text style={[S.savedHint, { color: colors.mutedForeground }]}>
            {rating == null ? "Pick how connected you feel to continue." : `You'll finish together once ${partnerName} is done too.`}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 10 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 12 },

  iconTile: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  hero: { height: 130, borderRadius: 22, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  heroGlyph: { width: 76, height: 76, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },

  h1: { fontSize: 26, fontWeight: "900", letterSpacing: -0.6 },
  subtitle: { fontSize: 15, fontWeight: "700", marginTop: 8 },
  body: { fontSize: 15, fontWeight: "500", lineHeight: 22 },

  scheduleRow: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, paddingVertical: 11, paddingHorizontal: 14, marginTop: 16 },
  scheduleTxt: { fontSize: 13.5, fontWeight: "700", flex: 1 },
  scheduleChange: { fontSize: 13, fontWeight: "800" },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  stepIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  stepLabel: { fontSize: 15, fontWeight: "700", flex: 1 },

  startedBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 16, borderWidth: 1, padding: 16 },
  startedTxt: { fontSize: 14, fontWeight: "600", lineHeight: 20, flex: 1 },

  checklistCard: { width: "100%", borderRadius: 20, borderWidth: 1, padding: 18, marginTop: 24, gap: 14 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  checkDot: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  checkLabel: { fontSize: 15, fontWeight: "700" },
  nextCard: { width: "100%", alignItems: "center", borderRadius: 20, borderWidth: 1, padding: 20, marginTop: 16, gap: 2 },
  nextLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  nextValue: { fontSize: 22, fontWeight: "900", letterSpacing: -0.4 },

  convTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  convProgress: { fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
  convQuestion: { fontSize: 23, fontWeight: "900", letterSpacing: -0.5, lineHeight: 30, marginTop: 16 },
  answerLabel: { fontSize: 13, fontWeight: "800", letterSpacing: 0.3, marginTop: 22, marginBottom: 8 },
  answerInput: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 15, minHeight: 96, lineHeight: 21 },
  partnerCard: { borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 18 },
  prayerRemove: { paddingTop: 16 },
  addRow: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 12, marginTop: 4 },
  addRowTxt: { fontSize: 14.5, fontWeight: "800" },
  ratingRow: { flexDirection: "row", gap: 10, marginTop: 20 },
  ratingBtn: { flex: 1, aspectRatio: 1, borderRadius: 16, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  ratingNum: { fontSize: 20, fontWeight: "900" },
  ratingEndsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  ratingEnd: { fontSize: 12, fontWeight: "600" },
  reflectSubQ: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3, marginTop: 28 },
  savedHint: { fontSize: 12.5, fontWeight: "600", textAlign: "center" },

  ideaCard: { borderRadius: 20, borderWidth: 1, padding: 20, marginTop: 20 },
  ideaTitle: { fontSize: 22, fontWeight: "900", letterSpacing: -0.5 },
  ideaMetaRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  metaChip: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 11 },
  metaTxt: { fontSize: 12.5, fontWeight: "800" },

  primaryWrap: { borderRadius: 16, overflow: "hidden" },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondaryBtn: { borderWidth: 1.5, borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  secondaryTxt: { fontSize: 15.5, fontWeight: "800" },
  ghostBtn: { paddingVertical: 12, alignItems: "center" },
  ghostTxt: { fontSize: 14.5, fontWeight: "700" },
});

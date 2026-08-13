import React, { useMemo, useRef, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput, Animated,
  KeyboardAvoidingView, Platform, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useMyThree } from "../context/MyThreeContext";
import { useStreak } from "../context/StreakContext";
import {
  dayKey, createDay, canSetDay, withToggled, withDayFinished, withReviewed,
  needsYesterdayReview, unfinishedItems, carriedTexts, prefillFrom,
  completedCount, allComplete, hasSetToday, canEditItem, withEditedText,
  CARRY_REASONS, PRIORITY_COUNT, PRIORITY_MAX_LENGTH, REFLECTION_MAX_LENGTH,
  type CarryReason,
} from "../lib/myThree";

// ─────────────────────────────────────────────────────────────────────────────
// My 3 — three priorities a day.
//
// Stages: review (only when yesterday left something unfinished) → intro (first
// run only) → choose → today → done.
//
// Two rules shape the whole screen:
//   • Nothing punishes a missed day. Yesterday's question is "what got in the
//     way?", asked once, with no streak to break and no failure language.
//   • Carrying a priority forward only PREFILLS today's inputs. The user still
//     presses Set My 3, so today's three are always deliberately chosen.
// ─────────────────────────────────────────────────────────────────────────────

const PLACEHOLDER_SETS = [
  ["Finish something I've been putting off", "Spend 20 minutes reading", "Review my budget"],
  ["Have the conversation I've been avoiding", "Move my body for 30 minutes", "Plan tomorrow before bed"],
  ["Clear one thing off my list", "Call someone I've lost touch with", "Put money aside"],
];

type Stage = "review" | "intro" | "choose" | "today" | "done";

export default function MyThreeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { today, yesterday, loading, introSeen, markIntroSeen, saveDay } = useMyThree();
  const { recordActivity } = useStreak();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const reviewNeeded = needsYesterdayReview(yesterday) && !hasSetToday(today);
  const isSet        = hasSetToday(today);

  const [stage, setStage]   = useState<Stage | null>(null);
  const [texts, setTexts]   = useState<string[]>(["", "", ""]);
  const [reason, setReason] = useState<CarryReason | null>(null);
  const [carried, setCarried] = useState<string[]>([]);
  const [reflection, setReflection] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;

  const resolved: Stage = stage
    ?? (reviewNeeded ? "review"
      : !introSeen   ? "intro"
      : isSet        ? (today!.dayCompleted ? "done" : "today")
      :                "choose");

  // Placeholders rotate by day so the screen doesn't feel canned, without
  // changing while the user is typing.
  const placeholders = PLACEHOLDER_SETS[
    (new Date().getDate()) % PLACEHOLDER_SETS.length
  ];

  const go = (next: Stage) => {
    Animated.timing(fade, { toValue: 0, duration: 110, useNativeDriver: true }).start(() => {
      setStage(next);
      Animated.timing(fade, { toValue: 1, duration: 170, useNativeDriver: true }).start();
    });
  };

  // ── Yesterday's review ────────────────────────────────────────────────────
  const finishReview = async () => {
    if (!yesterday) return;
    await saveDay(withReviewed(yesterday, reason ?? undefined, carried));
    setTexts(prefillFrom(carriedTexts(yesterday, carried)));
    go(introSeen ? "choose" : "intro");
  };

  // ── Setting today's three ─────────────────────────────────────────────────
  const setMyThree = async () => {
    if (!canSetDay(texts) || saving) return;
    setSaving(true);
    try {
      const day = createDay(texts, dayKey());
      if (!day) return;
      await saveDay(day);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      go("today");
    } finally { setSaving(false); }
  };

  const toggle = async (id: string) => {
    if (!today) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await saveDay(withToggled(today, id));
  };

  const commitEdit = async () => {
    if (!today || !editingId) return;
    await saveDay(withEditedText(today, editingId, editDraft));
    setEditingId(null);
    setEditDraft("");
  };

  const finishToday = async () => {
    if (!today || saving) return;
    setSaving(true);
    try {
      await saveDay(withDayFinished(today, reflection));
      recordActivity().catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      go("done");
    } finally { setSaving(false); }
  };

  const done  = completedCount(today);
  const perfect = allComplete(today);

  const Header = (
    <View style={[S.header, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={14} style={S.backBtn}
        accessibilityRole="button" accessibilityLabel="Go back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <View style={{ flex: 1 }} />
      {resolved === "today" && (
        <Text style={S.progressPill}>{done}/{PRIORITY_COUNT}</Text>
      )}
    </View>
  );

  if (loading && !today && !yesterday) {
    return <View style={{ flex: 1, backgroundColor: colors.background }}>{Header}</View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {Header}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={{ flex: 1, opacity: fade }}>

          {/* ── Yesterday ────────────────────────────────────────────── */}
          {resolved === "review" && !!yesterday && (
            <View style={{ gap: 20, paddingTop: 8 }}>
              <Text style={S.title}>
                Yesterday you completed {completedCount(yesterday)} of {PRIORITY_COUNT}.
              </Text>
              <Text style={S.body}>What got in the way?</Text>

              <View style={{ gap: 10 }}>
                {CARRY_REASONS.map(r => (
                  <Pressable
                    key={r.id}
                    onPress={() => { Haptics.selectionAsync().catch(() => {}); setReason(r.id); }}
                    style={[S.optionRow, reason === r.id && { borderColor: colors.primary, backgroundColor: colors.primary + "0E" }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: reason === r.id }}
                  >
                    <Text style={S.optionText}>{r.label}</Text>
                    <Ionicons
                      name={reason === r.id ? "checkmark-circle" : "ellipse-outline"}
                      size={20}
                      color={reason === r.id ? colors.primary : colors.mutedForeground + "80"}
                    />
                  </Pressable>
                ))}
              </View>

              <Text style={S.sectionLabel}>WHAT'S LEFT</Text>
              <View style={{ gap: 10 }}>
                {unfinishedItems(yesterday).map(item => {
                  const on = carried.includes(item.id);
                  return (
                    <View key={item.id} style={S.carryCard}>
                      <Text style={S.carryText}>{item.text}</Text>
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        <Pressable
                          onPress={() => setCarried(c => on ? c.filter(x => x !== item.id) : [...c, item.id])}
                          style={[S.carryBtn, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                          accessibilityRole="button"
                        >
                          <Text style={[S.carryBtnText, { color: on ? "#fff" : colors.foreground }]}>
                            Carry forward
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setCarried(c => c.filter(x => x !== item.id))}
                          style={[S.carryBtn, !on && { borderColor: colors.mutedForeground + "60" }]}
                          accessibilityRole="button"
                        >
                          <Text style={[S.carryBtnText, { color: colors.mutedForeground }]}>Let it go</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>

              <Text style={S.hint}>
                Anything you carry forward is only a suggestion — you'll still choose today's three.
              </Text>

              <View style={{ flex: 1 }} />
              <Primary label="Continue" onPress={finishReview} colors={colors} S={S} />
            </View>
          )}

          {/* ── First run ────────────────────────────────────────────── */}
          {resolved === "intro" && (
            <View style={{ flex: 1, justifyContent: "center", gap: 20 }}>
              <View style={S.iconTile}>
                <Ionicons name="checkmark-done-outline" size={26} color={colors.primary} />
              </View>
              <Text style={S.title}>Your future is built through ordinary days.</Text>
              <Text style={S.body}>
                Before+ isn't only about knowing who you want to become. It's about
                practicing being that person now.
              </Text>
              <Text style={S.body}>
                Choose three things that would make today meaningful — and follow through.
              </Text>
              <View style={{ flex: 1 }} />
              <Primary label="Choose My 3" onPress={() => { markIntroSeen(); go("choose"); }} colors={colors} S={S} />
            </View>
          )}

          {/* ── Choose ───────────────────────────────────────────────── */}
          {resolved === "choose" && (
            <View style={{ flex: 1, gap: 18, paddingTop: 8 }}>
              <Text style={S.title}>What are the 3 things you want to accomplish today?</Text>

              <View style={{ gap: 12 }}>
                {[0, 1, 2].map(i => (
                  <View key={i} style={S.inputRow}>
                    <Text style={S.inputNum}>{i + 1}</Text>
                    <TextInput
                      value={texts[i]}
                      onChangeText={t => setTexts(prev => {
                        const next = [...prev];
                        next[i] = t.slice(0, PRIORITY_MAX_LENGTH);
                        return next;
                      })}
                      placeholder={placeholders[i]}
                      placeholderTextColor={colors.mutedForeground + "88"}
                      maxLength={PRIORITY_MAX_LENGTH}
                      multiline
                      style={[S.input, { color: colors.foreground, borderColor: colors.border + "70", backgroundColor: colors.card }]}
                      accessibilityLabel={`Priority ${i + 1}`}
                    />
                  </View>
                ))}
              </View>

              <Text style={S.hint}>Three is the limit on purpose.</Text>

              <View style={{ flex: 1 }} />
              <Primary
                label={saving ? "Saving…" : "Set My 3"}
                onPress={setMyThree}
                disabled={!canSetDay(texts)}
                colors={colors} S={S}
              />
            </View>
          )}

          {/* ── Today ────────────────────────────────────────────────── */}
          {resolved === "today" && !!today && (
            <View style={{ flex: 1, gap: 20, paddingTop: 8 }}>
              <View style={{ gap: 4 }}>
                <Text style={S.eyebrow}>MY 3</Text>
                <Text style={S.title}>Today's Priorities</Text>
              </View>

              <View style={{ gap: 12 }}>
                {today.items.map(item => (
                  <View key={item.id}>
                    {editingId === item.id ? (
                      <View style={{ gap: 10 }}>
                        <TextInput
                          value={editDraft}
                          onChangeText={t => setEditDraft(t.slice(0, PRIORITY_MAX_LENGTH))}
                          multiline
                          autoFocus
                          style={[S.input, { color: colors.foreground, borderColor: colors.primary, backgroundColor: colors.card }]}
                          accessibilityLabel="Edit priority"
                        />
                        <View style={{ flexDirection: "row", gap: 10 }}>
                          <Pressable onPress={commitEdit} style={[S.carryBtn, { borderColor: colors.primary }]}>
                            <Text style={[S.carryBtnText, { color: colors.primary }]}>Save</Text>
                          </Pressable>
                          <Pressable onPress={() => setEditingId(null)} style={S.carryBtn}>
                            <Text style={[S.carryBtnText, { color: colors.mutedForeground }]}>Cancel</Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => toggle(item.id)}
                        onLongPress={() => {
                          if (!canEditItem(today, item.id)) {
                            Alert.alert(
                              "Already done",
                              "Uncomplete this first if you want to change what it says — otherwise your history would claim you finished something you never wrote.",
                            );
                            return;
                          }
                          setEditingId(item.id);
                          setEditDraft(item.text);
                        }}
                        style={[S.itemRow, item.completed && { borderColor: colors.primary + "50" }]}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: item.completed }}
                        accessibilityLabel={item.text}
                        accessibilityHint="Tap to toggle. Long press to edit."
                      >
                        <Ionicons
                          name={item.completed ? "checkmark-circle" : "ellipse-outline"}
                          size={24}
                          color={item.completed ? colors.primary : colors.mutedForeground + "80"}
                        />
                        <Text style={[
                          S.itemText,
                          item.completed && { textDecorationLine: "line-through", color: colors.mutedForeground },
                        ]}>
                          {item.text}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ))}
              </View>

              <Text style={S.hint}>
                {perfect
                  ? "You did what you said you would do."
                  : "Tap to complete. Long press to edit."}
              </Text>

              <View style={{ flex: 1 }} />

              {perfect && (
                <View style={{ gap: 12 }}>
                  <Text style={S.sectionLabel}>WHAT HELPED YOU FOLLOW THROUGH TODAY?</Text>
                  <TextInput
                    value={reflection}
                    onChangeText={t => setReflection(t.slice(0, REFLECTION_MAX_LENGTH))}
                    placeholder="Optional"
                    placeholderTextColor={colors.mutedForeground + "88"}
                    multiline
                    style={[S.input, { color: colors.foreground, borderColor: colors.border + "70", backgroundColor: colors.card }]}
                    accessibilityLabel="What helped you follow through today"
                  />
                </View>
              )}

              <Primary
                label={saving ? "Saving…" : "Finish Today"}
                onPress={finishToday}
                colors={colors} S={S}
              />
            </View>
          )}

          {/* ── Done ─────────────────────────────────────────────────── */}
          {resolved === "done" && !!today && (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 18 }}>
              <Text style={S.bigCount}>{completedCount(today)}/{PRIORITY_COUNT}</Text>
              <Text style={[S.title, { textAlign: "center" }]}>
                {allComplete(today)
                  ? "You did what you said you would do."
                  : "That's today, honestly counted."}
              </Text>
              <Text style={[S.body, { textAlign: "center" }]}>
                {allComplete(today)
                  ? "Consistency builds trust with yourself."
                  : "Tomorrow is another ordinary day. That's where it's built."}
              </Text>
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => router.back()} style={{ paddingVertical: 14 }}
                accessibilityRole="button">
                <Text style={[S.linkText, { color: colors.primary }]}>Back to Home</Text>
              </Pressable>
            </View>
          )}

        </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Primary({ label, onPress, disabled, colors, S }: {
  label: string; onPress: () => void; disabled?: boolean; colors: FullThemeColors; S: any;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button">
      <LinearGradient colors={[colors.primary, colors.purple]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={[S.primaryBtn, disabled && { opacity: 0.4 }]}>
        <Text style={S.primaryBtnText}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 20, paddingBottom: 8, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  progressPill: { fontSize: 15, fontWeight: "800", color: c.mutedForeground },

  iconTile: {
    width: 56, height: 56, borderRadius: 18, backgroundColor: c.primary + "16",
    alignItems: "center", justifyContent: "center",
  },
  eyebrow: { fontSize: 10, fontWeight: "800", color: c.primary, letterSpacing: 1.4 },
  title:   { fontSize: 26, fontWeight: "800", color: c.foreground, letterSpacing: -0.6, lineHeight: 34 },
  body:    { fontSize: 15.5, lineHeight: 24, color: c.mutedForeground },
  hint:    { fontSize: 13, lineHeight: 19, color: c.mutedForeground },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.2, textTransform: "uppercase",
  },

  inputRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  inputNum: { fontSize: 15, fontWeight: "800", color: c.mutedForeground, marginTop: 18, width: 14 },
  input: {
    flex: 1, borderRadius: 16, borderWidth: 1, padding: 16,
    fontSize: 15.5, lineHeight: 22, minHeight: 56, textAlignVertical: "top",
  },

  itemRow: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: c.card, borderRadius: 18, padding: 18,
    borderWidth: 1, borderColor: c.border + "50",
  },
  itemText: { flex: 1, fontSize: 16, lineHeight: 23, fontWeight: "600", color: c.foreground },

  optionRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: c.card, borderRadius: 16, paddingVertical: 15, paddingHorizontal: 18,
    borderWidth: 1, borderColor: c.border + "50",
  },
  optionText: { fontSize: 15, fontWeight: "600", color: c.foreground },

  carryCard: {
    gap: 12, backgroundColor: c.card, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: c.border + "50",
  },
  carryText:    { fontSize: 15, fontWeight: "600", lineHeight: 21, color: c.foreground },
  carryBtn: {
    paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12,
    borderWidth: 1, borderColor: c.border + "70",
  },
  carryBtnText: { fontSize: 13.5, fontWeight: "700" },

  bigCount: { fontSize: 56, fontWeight: "800", color: c.primary, letterSpacing: -1.5 },

  primaryBtn:     { alignItems: "center", justifyContent: "center", paddingVertical: 18, borderRadius: 16 },
  primaryBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
  linkText:       { fontSize: 14.5, fontWeight: "700" },
});

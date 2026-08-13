import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput, Modal,
  Alert, KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useDatingToolkit } from "../context/DatingToolkitContext";
import { haptic } from "../lib/haptics";
import {
  NN_TITLE, NN_EDUCATION, NN_EMPTY, NN_KEEP_INTENTIONAL,
  NN_EXAMPLES, NN_EXAMPLES_LABEL, NN_EXAMPLES_NOTE, NN_CATEGORIES,
  NN_CHALLENGE, NN_WHY_PROMPT, NN_WHY_HINT, NN_WHY_PLACEHOLDER,
  NN_MIRROR_HEADING, NN_MIRROR_NOTE, NN_REVIEW_INTRO,
  SAFETY_HEADING, SAFETY_BODY, SAFETY_ITEMS, SAFETY_CLOSING, SAFETY_INLINE_NOTE,
  NN_TEXT_MAX, NN_WHY_MAX,
} from "../constants/nonNegotiablesContent";
import {
  createNonNegotiable, canSaveNonNegotiable, withEdits, withMirrorNote,
  withChallengeAnswer, withMoved, withoutItem, nextOrder, sortNonNegotiables,
  mirrorQuestionForNonNegotiable, standardLevelForAnswer, toStandard,
  looksLikeSafetyConcern, shouldSuggestIntentional, hasWhy,
  type NonNegotiable, type NonNegotiableCategoryId, type ChallengeAnswer,
} from "../lib/nonNegotiables";

// ─────────────────────────────────────────────────────────────────────────────
// My Non-Negotiables.
//
// The short, deliberate list — decided before attraction makes deciding harder.
//
// Three things this screen does that a plain list wouldn't:
//
//   1. It challenges every addition once ("would I genuinely walk away?"), and
//      neither answer is treated as the right one. "No" saves a preference;
//      "not sure" parks it in My Standards. Both are real outcomes.
//   2. It asks the mirror question — am I holding myself to this too.
//   3. It refuses to treat safety as compatibility. Abuse, coercion, and
//      control get their own panel, and writing one into the list surfaces that
//      framing rather than filing it next to "wants children".
//
// Before+ never decides anyone's list, and never evaluates another person
// against it.
// ─────────────────────────────────────────────────────────────────────────────

type Stage = "education" | "list";

export default function NonNegotiablesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const {
    nonNegotiables, saveNonNegotiable, saveNonNegotiables, removeNonNegotiable,
    saveStandard, newId,
  } = useDatingToolkit();

  // First run shows the teaching; anyone with a list goes straight to it.
  const [stage, setStage] = useState<Stage>(() => (nonNegotiables.length ? "list" : "education"));

  const [adding, setAdding]     = useState(false);
  const [editing, setEditing]   = useState<NonNegotiable | null>(null);
  const [text, setText]         = useState("");
  const [why, setWhy]           = useState("");
  const [category, setCategory] = useState<NonNegotiableCategoryId | undefined>();

  const [challengeFor, setChallengeFor] = useState<NonNegotiable | null>(null);
  const [mirrorFor, setMirrorFor]       = useState<NonNegotiable | null>(null);
  const [mirrorNote, setMirrorNote]     = useState("");
  const [showSafety, setShowSafety]     = useState(false);

  const list = useMemo(() => sortNonNegotiables(nonNegotiables), [nonNegotiables]);
  const intentionalNote = shouldSuggestIntentional(list);

  const resetForm = () => { setText(""); setWhy(""); setCategory(undefined); setEditing(null); };

  const openAdd = () => { resetForm(); setAdding(true); };

  const openEdit = (nn: NonNegotiable) => {
    setEditing(nn);
    setText(nn.text);
    setWhy(nn.why ?? "");
    setCategory(nn.category);
    setAdding(true);
  };

  const onSave = async () => {
    if (!canSaveNonNegotiable(text)) return;

    if (editing) {
      await saveNonNegotiable(withEdits(editing, { text, category, why }));
      haptic("success");
      setAdding(false);
      resetForm();
      return;
    }

    const nn = createNonNegotiable({ text, category, why }, newId(), nextOrder(list));
    if (!nn) return;
    await saveNonNegotiable(nn);
    haptic("success");
    setAdding(false);
    resetForm();
    // Straight into the challenge — this is the moment the question matters.
    setChallengeFor(nn);
  };

  const answerChallenge = async (answer: ChallengeAnswer) => {
    const nn = challengeFor;
    if (!nn) return;
    setChallengeFor(null);

    const level = standardLevelForAnswer(answer);
    if (level) {
      // Leaves the non-negotiable list and lands in My Standards, carrying the
      // user's own words with it.
      await saveStandard(toStandard(nn, level, newId()));
      await removeNonNegotiable(nn.id);
      haptic("light");
      Alert.alert(
        answer === "no" ? "Saved as a preference" : "Moved to My Standards",
        answer === "no" ? NN_CHALLENGE.noNote : NN_CHALLENGE.notSureNote,
      );
      return;
    }

    await saveNonNegotiable(withChallengeAnswer(nn, "yes"));
    haptic("success");
    // Confirmed — now the mirror.
    setMirrorNote(nn.mirrorNote ?? "");
    setMirrorFor(nn);
  };

  const onSaveMirror = async () => {
    if (!mirrorFor) return;
    await saveNonNegotiable(withMirrorNote(mirrorFor, mirrorNote));
    setMirrorFor(null);
    setMirrorNote("");
  };

  const move = async (nn: NonNegotiable, direction: -1 | 1) => {
    haptic("light");
    await saveNonNegotiables(withMoved(list, nn.id, direction));
  };

  const onDelete = (nn: NonNegotiable) => {
    Alert.alert("Remove this?", nn.text, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove", style: "destructive",
        onPress: async () => {
          await removeNonNegotiable(nn.id);
          const remaining = withoutItem(list, nn.id);
          if (remaining.length) await saveNonNegotiables(remaining);
        },
      },
    ]);
  };

  const demote = (nn: NonNegotiable) => {
    Alert.alert("Move this to My Standards?", nn.text, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Save as preference",
        onPress: async () => {
          await saveStandard(toStandard(nn, "preference", newId()));
          await removeNonNegotiable(nn.id);
          haptic("light");
        },
      },
      {
        text: "Save as a standard",
        onPress: async () => {
          await saveStandard(toStandard(nn, "value", newId()));
          await removeNonNegotiable(nn.id);
          haptic("light");
        },
      },
    ]);
  };

  // ── Education ──────────────────────────────────────────────────────────────
  if (stage === "education") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        >
          <Header S={S} colors={colors} onBack={() => router.back()} title="" />

          <View style={{ paddingHorizontal: 24, paddingTop: 20 }}>
            <Text style={S.eduTitle}>{NN_TITLE}</Text>
            <Text style={S.eduLead}>{NN_EDUCATION.lead}</Text>
            <Text style={S.eduBody}>{NN_EDUCATION.body}</Text>

            <View style={S.eduCaution}>
              <Ionicons name="information-circle-outline" size={17} color={colors.gold} />
              <Text style={S.eduCautionText}>{NN_EDUCATION.caution}</Text>
            </View>

            <Pressable onPress={() => { setStage("list"); openAdd(); }} style={{ marginTop: 30 }}>
              <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.cta}>
                <Text style={S.ctaText}>{NN_EDUCATION.cta.toUpperCase()}</Text>
              </LinearGradient>
            </Pressable>

            <Pressable onPress={() => setStage("list")} hitSlop={8} style={{ marginTop: 14 }}>
              <Text style={S.skip}>Skip for now</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ── List ───────────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
      >
        <Header S={S} colors={colors} onBack={() => router.back()} title={NN_TITLE} />

        {list.length === 0 ? (
          <View style={S.empty}>
            <View style={[S.emptyIcon, { backgroundColor: colors.primary + "14" }]}>
              <Ionicons name="lock-closed-outline" size={30} color={colors.primary} />
            </View>
            <Text style={S.emptyTitle}>{NN_EMPTY.title}</Text>
            <Text style={S.emptyBody}>{NN_EMPTY.body}</Text>
            <Pressable onPress={openAdd} style={{ width: "100%", marginTop: 26 }}>
              <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.cta}>
                <Text style={S.ctaText}>{NN_EMPTY.cta.toUpperCase()}</Text>
              </LinearGradient>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={S.reviewIntro}>{NN_REVIEW_INTRO}</Text>

            {intentionalNote && (
              <View style={S.intentionalNote}>
                <Ionicons name="information-circle-outline" size={16} color={colors.mutedForeground} />
                <Text style={S.intentionalText}>{NN_KEEP_INTENTIONAL}</Text>
              </View>
            )}

            <View style={{ paddingHorizontal: 20, gap: 12, marginTop: 20 }}>
              {list.map((nn, i) => {
                const cat = nn.category ? NN_CATEGORIES.find(c => c.id === nn.category) : null;
                const tint = cat?.color ?? colors.primary;
                return (
                  <View key={nn.id} style={[S.card, { borderLeftColor: tint }]}>
                    <View style={S.cardTop}>
                      <View style={{ flex: 1 }}>
                        {!!cat && (
                          <View style={S.catRow}>
                            <Ionicons name={cat.icon as any} size={11} color={tint} />
                            <Text style={[S.catText, { color: tint }]}>{cat.label}</Text>
                          </View>
                        )}
                        <Text style={S.cardText}>{nn.text}</Text>
                      </View>

                      {/* Reorder */}
                      <View style={S.reorder}>
                        <Pressable onPress={() => move(nn, -1)} disabled={i === 0} hitSlop={6}>
                          <Ionicons name="chevron-up" size={17}
                            color={i === 0 ? colors.border : colors.mutedForeground} />
                        </Pressable>
                        <Pressable onPress={() => move(nn, 1)} disabled={i === list.length - 1} hitSlop={6}>
                          <Ionicons name="chevron-down" size={17}
                            color={i === list.length - 1 ? colors.border : colors.mutedForeground} />
                        </Pressable>
                      </View>
                    </View>

                    {looksLikeSafetyConcern(nn.text) && (
                      <Pressable onPress={() => setShowSafety(true)} style={S.safetyInline}>
                        <Ionicons name="shield-outline" size={14} color="#DC2626" />
                        <Text style={S.safetyInlineText}>{SAFETY_INLINE_NOTE}</Text>
                      </Pressable>
                    )}

                    {hasWhy(nn) ? (
                      <View style={S.whyBox}>
                        <Text style={S.whyTag}>WHY THIS MATTERS TO ME</Text>
                        <Text style={S.whyText}>{nn.why}</Text>
                      </View>
                    ) : (
                      <Pressable onPress={() => openEdit(nn)} style={{ marginTop: 10 }}>
                        <Text style={S.addWhy}>+ Add why this matters</Text>
                      </Pressable>
                    )}

                    {/* Mirror */}
                    <Pressable
                      onPress={() => { setMirrorNote(nn.mirrorNote ?? ""); setMirrorFor(nn); }}
                      style={S.mirrorRow}
                    >
                      <Ionicons
                        name={nn.mirrorNote ? "checkmark-circle" : "return-down-back"}
                        size={14}
                        color={nn.mirrorNote ? colors.primary : colors.mutedForeground}
                      />
                      <Text style={[S.mirrorText, nn.mirrorNote && { color: colors.primary }]} numberOfLines={2}>
                        {nn.mirrorNote || mirrorQuestionForNonNegotiable(nn)}
                      </Text>
                    </Pressable>

                    <View style={S.actions}>
                      <Pressable onPress={() => openEdit(nn)} hitSlop={8}>
                        <Text style={S.action}>Edit</Text>
                      </Pressable>
                      <Pressable onPress={() => demote(nn)} hitSlop={8}>
                        <Text style={S.action}>Move to standards</Text>
                      </Pressable>
                      <Pressable onPress={() => onDelete(nn)} hitSlop={8}>
                        <Text style={[S.action, { color: colors.mutedForeground }]}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* Safety — always reachable, never mixed into the list */}
        <Pressable onPress={() => setShowSafety(true)} style={S.safetyEntry}>
          <Ionicons name="shield-outline" size={17} color="#DC2626" />
          <View style={{ flex: 1 }}>
            <Text style={S.safetyEntryTitle}>{SAFETY_HEADING}</Text>
            <Text style={S.safetyEntrySub}>Some things aren't compatibility questions.</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
        </Pressable>
      </ScrollView>

      {list.length > 0 && (
        <View style={[S.footer, { paddingBottom: insets.bottom + 14 }]}>
          <Pressable onPress={openAdd}>
            <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.cta}>
              <Ionicons name="add" size={19} color="#fff" />
              <Text style={S.ctaText}>ADD ONE</Text>
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {/* ── Add / edit ────────────────────────────────────────────────────── */}
      <Modal visible={adding} animationType="slide" transparent onRequestClose={() => setAdding(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.backdrop}>
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.sheetHead}>
              <Text style={S.sheetTitle}>{editing ? "Edit" : "Add a non-negotiable"}</Text>
              <Pressable onPress={() => { setAdding(false); resetForm(); }} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <TextInput
                value={text}
                onChangeText={t => setText(t.slice(0, NN_TEXT_MAX))}
                placeholder="In your own words."
                placeholderTextColor={colors.mutedForeground}
                style={S.input}
                autoFocus={!editing}
                multiline
              />

              {looksLikeSafetyConcern(text) && (
                <View style={S.safetyWarn}>
                  <Ionicons name="shield-outline" size={15} color="#DC2626" />
                  <Text style={S.safetyWarnText}>{SAFETY_INLINE_NOTE}</Text>
                </View>
              )}

              {/* Examples — clearly labelled, never adopted automatically */}
              {!editing && (
                <View style={{ marginTop: 22 }}>
                  <Text style={S.fieldLabel}>{NN_EXAMPLES_LABEL}</Text>
                  <Text style={S.exampleNote}>{NN_EXAMPLES_NOTE}</Text>
                  <View style={S.exampleWrap}>
                    {NN_EXAMPLES.map(ex => (
                      <Pressable
                        key={ex.text}
                        onPress={() => { setText(ex.text); setCategory(ex.category); }}
                        style={S.exampleChip}
                      >
                        <Text style={S.exampleText}>{ex.text}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              <Text style={[S.fieldLabel, { marginTop: 22 }]}>Category <Text style={S.optional}>Optional</Text></Text>
              <View style={S.catWrap}>
                {NN_CATEGORIES.map(c => {
                  const on = c.id === category;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setCategory(on ? undefined : c.id)}
                      style={[S.catChip, on && { backgroundColor: c.color + "18", borderColor: c.color }]}
                    >
                      <Ionicons name={c.icon as any} size={12} color={on ? c.color : colors.mutedForeground} />
                      <Text style={[S.catChipText, on && { color: c.color, fontWeight: "800" }]}>{c.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[S.fieldLabel, { marginTop: 22 }]}>
                {NN_WHY_PROMPT} <Text style={S.optional}>Optional</Text>
              </Text>
              <Text style={S.exampleNote}>{NN_WHY_HINT}</Text>
              <TextInput
                value={why}
                onChangeText={t => setWhy(t.slice(0, NN_WHY_MAX))}
                placeholder={NN_WHY_PLACEHOLDER}
                placeholderTextColor={colors.mutedForeground}
                style={[S.input, { minHeight: 100, marginTop: 10 }]}
                multiline
              />

              <Pressable
                onPress={onSave}
                disabled={!canSaveNonNegotiable(text)}
                style={{ opacity: canSaveNonNegotiable(text) ? 1 : 0.5, marginTop: 22, marginBottom: 10 }}
              >
                <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.cta}>
                  <Text style={S.ctaText}>{editing ? "SAVE CHANGES" : "NEXT"}</Text>
                </LinearGradient>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Non-negotiable or preference? ─────────────────────────────────── */}
      <Modal visible={!!challengeFor} animationType="fade" transparent onRequestClose={() => setChallengeFor(null)}>
        <View style={S.backdropCenter}>
          <View style={S.challengeCard}>
            <Text style={S.challengeHeading}>{NN_CHALLENGE.heading}</Text>
            <Text style={S.challengeItem}>{challengeFor?.text}</Text>

            <View style={S.defBlock}>
              <Text style={S.defLabel}>{NN_CHALLENGE.preference}</Text>
              <Text style={S.defBody}>{NN_CHALLENGE.preferenceBody}</Text>
            </View>
            <View style={S.defBlock}>
              <Text style={S.defLabel}>{NN_CHALLENGE.nonNegotiable}</Text>
              <Text style={S.defBody}>{NN_CHALLENGE.nonNegotiableBody}</Text>
            </View>

            <Text style={S.challengeTest}>{NN_CHALLENGE.test}</Text>

            <Pressable onPress={() => answerChallenge("yes")} style={{ marginTop: 16 }}>
              <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.cta}>
                <Text style={S.ctaText}>{NN_CHALLENGE.yes.toUpperCase()}</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => answerChallenge("not_sure")} style={S.altBtn}>
              <Text style={S.altText}>{NN_CHALLENGE.notSure}</Text>
            </Pressable>
            <Pressable onPress={() => answerChallenge("no")} style={S.altBtn}>
              <Text style={S.altText}>{NN_CHALLENGE.no}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ── The mirror ────────────────────────────────────────────────────── */}
      <Modal visible={!!mirrorFor} animationType="fade" transparent onRequestClose={() => setMirrorFor(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.backdropCenter}>
          <View style={S.challengeCard}>
            <Text style={S.mirrorHeading}>{NN_MIRROR_HEADING}</Text>
            <Text style={S.mirrorRequire}>You require:</Text>
            <Text style={S.challengeItem}>{mirrorFor?.text}</Text>

            <Text style={S.mirrorQ}>
              {mirrorFor ? mirrorQuestionForNonNegotiable(mirrorFor) : ""}
            </Text>

            <TextInput
              value={mirrorNote}
              onChangeText={t => setMirrorNote(t.slice(0, NN_WHY_MAX))}
              placeholder="Answer honestly. Only you will read this."
              placeholderTextColor={colors.mutedForeground}
              style={[S.input, { minHeight: 100, marginTop: 14 }]}
              multiline
            />

            <Text style={S.mirrorNote}>{NN_MIRROR_NOTE}</Text>

            <Pressable onPress={onSaveMirror} style={{ marginTop: 16 }}>
              <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.cta}>
                <Text style={S.ctaText}>SAVE</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => setMirrorFor(null)} hitSlop={8} style={{ marginTop: 12 }}>
              <Text style={S.skip}>Not now</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Safety ────────────────────────────────────────────────────────── */}
      <Modal visible={showSafety} animationType="slide" transparent onRequestClose={() => setShowSafety(false)}>
        <View style={S.backdrop}>
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.sheetHead}>
              <Text style={S.sheetTitle}>{SAFETY_HEADING}</Text>
              <Pressable onPress={() => setShowSafety(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.foreground} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={S.safetyBody}>{SAFETY_BODY}</Text>
              <View style={{ marginTop: 18, gap: 11 }}>
                {SAFETY_ITEMS.map(item => (
                  <View key={item} style={S.safetyRow}>
                    <View style={S.safetyDot} />
                    <Text style={S.safetyItem}>{item}</Text>
                  </View>
                ))}
              </View>
              <View style={S.safetyClosing}>
                <Text style={S.safetyClosingText}>{SAFETY_CLOSING}</Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Header({ S, colors, onBack, title }: { S: any; colors: FullThemeColors; onBack: () => void; title: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[S.header, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={onBack} hitSlop={12} style={{ padding: 6 }}>
        <Ionicons name="chevron-back" size={26} color={colors.foreground} />
      </Pressable>
      <Text style={S.headerTitle}>{title}</Text>
      <View style={{ width: 38 }} />
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

  // Education
  eduTitle: { fontSize: 28, fontWeight: "800", color: c.foreground, letterSpacing: -0.6 },
  eduLead:  { fontSize: 18, fontWeight: "700", color: c.foreground, lineHeight: 26, marginTop: 22 },
  eduBody:  { fontSize: 16, color: c.mutedForeground, lineHeight: 24, marginTop: 14 },
  eduCaution: {
    flexDirection: "row", gap: 10, marginTop: 24,
    padding: 16, borderRadius: 18, backgroundColor: c.goldTint,
  },
  eduCautionText: { flex: 1, fontSize: 14.5, color: c.foreground, lineHeight: 21 },

  cta:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17, borderRadius: 20 },
  ctaText: { fontSize: 15.5, fontWeight: "800", color: "#fff", letterSpacing: 0.4 },
  skip:    { fontSize: 14.5, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },

  // Empty
  empty:     { alignItems: "center", paddingHorizontal: 32, paddingTop: 40 },
  emptyIcon: { width: 74, height: 74, borderRadius: 37, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  emptyTitle:{ fontSize: 21, fontWeight: "800", color: c.foreground, textAlign: "center" },
  emptyBody: { fontSize: 15.5, color: c.mutedForeground, textAlign: "center", lineHeight: 22, marginTop: 10 },

  reviewIntro: { fontSize: 14.5, color: c.mutedForeground, lineHeight: 21, paddingHorizontal: 20, marginTop: 8 },
  intentionalNote: {
    flexDirection: "row", gap: 9, marginHorizontal: 20, marginTop: 16,
    padding: 13, borderRadius: 15, backgroundColor: c.surface,
  },
  intentionalText: { flex: 1, fontSize: 13, color: c.mutedForeground, lineHeight: 19 },

  // Card
  card: {
    backgroundColor: c.card, borderRadius: 18, padding: 16,
    borderLeftWidth: 3, borderWidth: 1, borderColor: c.border + "55",
  },
  cardTop:  { flexDirection: "row", gap: 10 },
  catRow:   { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 6 },
  catText:  { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  cardText: { fontSize: 16, fontWeight: "700", color: c.foreground, lineHeight: 22 },
  reorder:  { gap: 2, paddingTop: 2 },

  whyBox:  { marginTop: 12, padding: 12, borderRadius: 13, backgroundColor: c.surface },
  whyTag:  { fontSize: 9.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 0.9 },
  whyText: { fontSize: 14, color: c.foreground, lineHeight: 20, marginTop: 4 },
  addWhy:  { fontSize: 13, fontWeight: "700", color: c.primary },

  mirrorRow:  { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 12 },
  mirrorText: { flex: 1, fontSize: 12.5, color: c.mutedForeground, lineHeight: 17 },

  actions: {
    flexDirection: "row", gap: 18, marginTop: 14,
    paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border + "60",
  },
  action: { fontSize: 12.5, fontWeight: "700", color: c.primary },

  // Safety
  safetyInline: {
    flexDirection: "row", gap: 8, marginTop: 11,
    padding: 11, borderRadius: 12, backgroundColor: "#DC262610",
  },
  safetyInlineText: { flex: 1, fontSize: 12.5, color: c.foreground, lineHeight: 18 },
  safetyEntry: {
    flexDirection: "row", alignItems: "center", gap: 12,
    marginHorizontal: 20, marginTop: 30, padding: 16, borderRadius: 18,
    backgroundColor: c.card, borderWidth: 1, borderColor: "#DC262633",
  },
  safetyEntryTitle: { fontSize: 15, fontWeight: "800", color: c.foreground },
  safetyEntrySub:   { fontSize: 12.5, color: c.mutedForeground, marginTop: 2 },
  safetyBody:  { fontSize: 15, color: c.foreground, lineHeight: 22 },
  safetyRow:   { flexDirection: "row", gap: 11, alignItems: "flex-start" },
  safetyDot:   { width: 6, height: 6, borderRadius: 3, backgroundColor: "#DC2626", marginTop: 8 },
  safetyItem:  { flex: 1, fontSize: 15, color: c.foreground, lineHeight: 22 },
  safetyClosing: { marginTop: 22, marginBottom: 10, padding: 16, borderRadius: 16, backgroundColor: "#DC262610" },
  safetyClosingText: { fontSize: 14, color: c.foreground, lineHeight: 20.5 },
  safetyWarn: {
    flexDirection: "row", gap: 9, marginTop: 12,
    padding: 13, borderRadius: 14, backgroundColor: "#DC262610",
  },
  safetyWarnText: { flex: 1, fontSize: 13, color: c.foreground, lineHeight: 19 },

  footer: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 20, paddingTop: 12, backgroundColor: c.background + "F5",
  },

  // Sheets
  backdrop:       { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  backdropCenter: { flex: 1, backgroundColor: "#00000088", justifyContent: "center", paddingHorizontal: 22 },
  sheet: {
    backgroundColor: c.background, borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 20, paddingTop: 18, maxHeight: "92%",
  },
  sheetHead:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  sheetTitle: { fontSize: 19, fontWeight: "800", color: c.foreground },

  input: {
    backgroundColor: c.surface, borderRadius: 14, padding: 14, fontSize: 16,
    color: c.foreground, borderWidth: 1, borderColor: c.border,
    minHeight: 56, textAlignVertical: "top",
  },
  fieldLabel:  { fontSize: 13.5, fontWeight: "800", color: c.foreground, marginBottom: 6 },
  optional:    { fontSize: 12, fontWeight: "600", color: c.mutedForeground },
  exampleNote: { fontSize: 12.5, color: c.mutedForeground, lineHeight: 18, marginBottom: 10 },
  exampleWrap: { gap: 8 },
  exampleChip: {
    paddingHorizontal: 13, paddingVertical: 11, borderRadius: 13,
    backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
  },
  exampleText: { fontSize: 13.5, color: c.foreground, lineHeight: 19 },

  catWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catChip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12,
    backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.border,
  },
  catChipText: { fontSize: 12.5, fontWeight: "600", color: c.foreground },

  // Challenge / mirror
  challengeCard:    { backgroundColor: c.card, borderRadius: 22, padding: 22 },
  challengeHeading: { fontSize: 20, fontWeight: "800", color: c.foreground, lineHeight: 27 },
  challengeItem:    { fontSize: 16, fontWeight: "700", color: c.primary, lineHeight: 23, marginTop: 8 },
  defBlock:  { marginTop: 16 },
  defLabel:  { fontSize: 10.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1 },
  defBody:   { fontSize: 14, color: c.foreground, lineHeight: 20, marginTop: 3 },
  challengeTest: {
    fontSize: 15.5, fontWeight: "700", color: c.foreground, lineHeight: 23,
    marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: c.border,
  },
  altBtn:  { paddingVertical: 13, alignItems: "center", marginTop: 8 },
  altText: { fontSize: 14.5, fontWeight: "700", color: c.mutedForeground },

  mirrorHeading: { fontSize: 19, fontWeight: "800", color: c.foreground, lineHeight: 26 },
  mirrorRequire: { fontSize: 11, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1, textTransform: "uppercase", marginTop: 16 },
  mirrorQ:       { fontSize: 16, fontWeight: "700", color: c.foreground, lineHeight: 24, marginTop: 16 },
  mirrorNote:    { fontSize: 13, color: c.mutedForeground, lineHeight: 19, marginTop: 14 },
});

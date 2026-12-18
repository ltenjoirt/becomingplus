import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme, type FullThemeColors } from "../context/ThemeContext";
import { useToday } from "../context/TodayContext";
import { DID_LIVE_IT_OPTIONS, isFlowComplete, type DidLiveIt } from "../lib/todayFlow";
import {
  reflectPromptsFor, REFLECT_COPY, REFLECT_MAX_LENGTH,
  draftFrom, canSubmit, withReflection, type ReflectionDraft,
} from "../lib/reflection";
import { haptic } from "../lib/haptics";

/**
 * Reflect on today — the evening half of the day.
 *
 * A screen of its own rather than a step of the morning flow. Receive → Carry
 * → Live is something you finish in the morning; this is something you come
 * back to, and joining them meant the day could not be closed until night.
 *
 * ── It cannot affect the streak ─────────────────────────────────────────────
 *
 * Saving here writes `reflection` and nothing else. `livedAt` — the field the
 * streak reads — is set by the morning flow and never touched from this screen,
 * so a missed or edited reflection cannot add or remove a day.
 *
 * ── Reopening ───────────────────────────────────────────────────────────────
 *
 * The draft is seeded from whatever was saved, so coming back edits rather than
 * starts over, and `completedAt` keeps its original value: the day is stamped
 * when it was first closed, not when it was last touched.
 */
export default function ReflectScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { today, save } = useToday();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [draft, setDraft] = useState<ReflectionDraft>(() => draftFrom(today ?? null));
  const [saved, setSaved] = useState(false);
  const inFlight = React.useRef(false);

  const identity = today?.identity ?? null;
  const ready = canSubmit(draft);

  const set = <K extends keyof ReflectionDraft>(k: K, v: ReflectionDraft[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const submit = async () => {
    // A ref, not state: two fast taps both read state's old value and both
    // would write.
    if (inFlight.current || !today || !ready) return;
    inFlight.current = true;
    try {
      await save(withReflection(today, draft, new Date()));
      haptic("success");
      setSaved(true);
    } finally {
      inFlight.current = false;
    }
  };

  // Nothing to reflect on until the morning flow is finished. Shown rather
  // than redirected: arriving here from a stale notification should explain
  // itself, not bounce.
  if (today && !isFlowComplete(today)) {
    return (
      <Shell colors={colors} insets={insets} S={S} onBack={() => router.back()}>
        <Text style={[S.empty, { color: colors.mutedForeground }]}>
          Reflection opens once you've completed today's Foundation.
        </Text>
      </Shell>
    );
  }

  if (saved) {
    return (
      <Shell colors={colors} insets={insets} S={S} onBack={() => router.back()}>
        <View style={S.doneWrap}>
          <Ionicons name="checkmark-circle" size={56} color={colors.primary} />
          <Text style={[S.doneTitle, { color: colors.foreground }]}>{REFLECT_COPY.done}</Text>
          {!!identity && (
            <Text style={[S.doneSub, { color: colors.mutedForeground }]}>
              {REFLECT_COPY.identity(identity)}
            </Text>
          )}
          <Pressable
            onPress={() => setSaved(false)}
            style={({ pressed }) => [S.secondary, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel={REFLECT_COPY.reopen}
          >
            <Text style={[S.secondaryText, { color: colors.primaryText }]}>
              {REFLECT_COPY.reopen}
            </Text>
          </Pressable>
        </View>
      </Shell>
    );
  }

  // The first question is written for the day's identity — REFLECT is the
  // Foundation's sixth step, and its whole job is to ask this person about the
  // word they chose this morning. The stored answer ids do not change.
  const prompts = reflectPromptsFor(identity);

  return (
    <Shell colors={colors} insets={insets} S={S} onBack={() => router.back()} keyboardAware>
      {!!identity && (
        <Text style={[S.identity, { color: colors.primaryText }]}>
          {REFLECT_COPY.identity(identity)}
        </Text>
      )}

      {/* 1 — the one required answer, as choices rather than a blank field. */}
      <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
        <Text style={[S.question, { color: colors.foreground }]}>
          {prompts[0].question}
        </Text>
        <View style={S.options}>
          {DID_LIVE_IT_OPTIONS.map((o) => {
            const on = draft.didLiveItAnswer === o.id;
            return (
              <Pressable
                key={o.id}
                onPress={() => { haptic("light"); set("didLiveItAnswer", o.id as DidLiveIt); }}
                style={({ pressed }) => [
                  S.option,
                  { borderColor: on ? colors.primary : colors.border,
                    backgroundColor: on ? colors.primary : "transparent" },
                  pressed && { opacity: 0.7 },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={o.label}
              >
                <Text style={[S.optionText, { color: on ? colors.onPrimary : colors.foreground }]}>
                  {o.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Field
          S={S} colors={colors}
          value={draft.didLiveItNotes ?? ""}
          onChange={(v) => set("didLiveItNotes", v)}
          placeholder={prompts[0].placeholder}
          label={prompts[0].question}
        />
      </View>

      {/* 2 and 3 — open questions. */}
      {([1, 2] as const).map((i) => {
        const p = prompts[i];
        const key = p.id as "memorableMoment" | "carryIntoTomorrow";
        return (
          <View key={p.id}
            style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
            <Text style={[S.question, { color: colors.foreground }]}>{p.question}</Text>
            <Field
              S={S} colors={colors}
              value={draft[key] ?? ""}
              onChange={(v) => set(key, v)}
              placeholder={p.placeholder}
              label={p.question}
            />
          </View>
        );
      })}

      <Pressable
        onPress={submit}
        disabled={!ready}
        style={({ pressed }) => [
          S.cta,
          { backgroundColor: ready ? colors.primary : colors.border },
          pressed && ready && { opacity: 0.75 },
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}
        accessibilityLabel={REFLECT_COPY.cta}
      >
        <Text style={[S.ctaText, { color: ready ? colors.onPrimary : colors.mutedForeground }]}>
          {REFLECT_COPY.cta}
        </Text>
      </Pressable>
    </Shell>
  );
}

/** The header, background and scroll behaviour every state shares. */
function Shell({ colors, insets, S, onBack, children, keyboardAware }: {
  colors: FullThemeColors; insets: { top: number; bottom: number };
  S: ReturnType<typeof makeStyles>; onBack: () => void;
  children: React.ReactNode; keyboardAware?: boolean;
}) {
  const body = (
    <ScrollView
      contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 64, gap: 16 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
    >
      {children}
    </ScrollView>
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={onBack} hitSlop={12} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>{REFLECT_COPY.title}</Text>
        <View style={{ width: 40 }} />
      </View>
      {/* The keyboard must not sit over the prompt being answered or the
          button that submits it, so the whole scroll area lifts with it. */}
      {keyboardAware ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={insets.top + 52}
        >
          {body}
        </KeyboardAvoidingView>
      ) : body}
    </View>
  );
}

function Field({ S, colors, value, onChange, placeholder, label }: {
  S: ReturnType<typeof makeStyles>; colors: FullThemeColors;
  value: string; onChange: (v: string) => void; placeholder: string; label: string;
}) {
  return (
    <TextInput
      style={[S.input, { color: colors.foreground, borderColor: colors.border,
                         backgroundColor: colors.background }]}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.mutedForeground}
      multiline
      maxLength={REFLECT_MAX_LENGTH}
      accessibilityLabel={label}
    />
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },

  identity: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2, marginBottom: 2 },

  card: { borderRadius: 16, borderWidth: 1, padding: 18, gap: 12 },
  question: { fontSize: 16.5, lineHeight: 24, fontWeight: "700", letterSpacing: -0.2 },

  options: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  option: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5,
  },
  optionText: { fontSize: 14, fontWeight: "700" },

  input: {
    borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 84,
    fontSize: 15, lineHeight: 22, textAlignVertical: "top",
  },

  cta: {
    height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center", marginTop: 4,
  },
  ctaText: { fontSize: 13, fontWeight: "800", letterSpacing: 1.4 },

  doneWrap: { alignItems: "center", gap: 12, paddingTop: 48 },
  doneTitle: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5 },
  doneSub: { fontSize: 15, fontWeight: "600" },
  secondary: { marginTop: 18, height: 48, justifyContent: "center", paddingHorizontal: 16 },
  secondaryText: { fontSize: 16, fontWeight: "700" },

  empty: { fontSize: 15.5, lineHeight: 24, textAlign: "center", paddingTop: 48 },
});

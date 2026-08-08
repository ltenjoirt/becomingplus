import React, { useState } from "react";
import {
  View, Text, TextInput, Pressable, ScrollView, StyleSheet,
  KeyboardAvoidingView, Platform, Keyboard,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "../context/ThemeContext";
import { useChallenges } from "../context/ChallengesContext";
import { useUser } from "../context/UserContext";
import { useStreak } from "../context/StreakContext";
import { sendConnectionPush } from "../lib/pairingService";

// ─────────────────────────────────────────────────────────────────────────────
// Custom Challenge — a deliberately minimal creation flow:
//   CHALLENGE → RULES → END DATE → REWARD → CONSEQUENCE → REVIEW → Send.
// No points, goal types, categories, or auto-interpretation — every field is
// free text/choice the couple sets. The optional End Date is the ONLY thing
// that ends a custom challenge automatically (totals decide the winner at the
// deadline); otherwise it stays active until manually ended. On send it saves
// through the existing `addChallenge` architecture (pairing acceptance +
// Firestore sync) and pushes the invite to the partner.
// ─────────────────────────────────────────────────────────────────────────────

type Step = 1 | 2 | 3 | 4 | 5 | 6;

function defaultEndDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  d.setHours(20, 0, 0, 0); // a week out at 8:00 PM
  return d;
}

function formatEndDate(d: Date): string {
  return d.toLocaleString(undefined, {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}

export default function CustomChallengeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, darkMode } = useTheme();
  const { addChallenge } = useChallenges();
  const { user, partner } = useUser();
  const { recordActivity } = useStreak();

  const [step, setStep]                 = useState<Step>(1);
  const [challenge, setChallenge]       = useState("");
  const [rules, setRules]               = useState("");
  const [endDate, setEndDate]           = useState<Date>(defaultEndDate);
  const [noEndDate, setNoEndDate]       = useState(false);
  const [reward, setReward]             = useState("");
  const [noReward, setNoReward]         = useState(false);
  const [consequence, setConsequence]   = useState("");
  const [noConsequence, setNoConsequence] = useState(false);
  const [sending, setSending]           = useState(false);

  const isPaired = !!partner;
  const rewardReady      = noReward || reward.trim().length > 0;
  const consequenceReady = noConsequence || consequence.trim().length > 0;

  const goBack = () => {
    Keyboard.dismiss();
    if (step === 1) { router.back(); return; }
    setStep((s) => (s - 1) as Step);
  };

  const handleSend = async () => {
    if (sending) return;
    Keyboard.dismiss();
    setSending(true);
    const newId = await addChallenge({
      title:        challenge.trim(),
      category:     "Custom",
      mode:         "compete",
      reward:       noReward ? "" : reward.trim(),
      consequence:  noConsequence ? "" : consequence.trim(),
      rules:        rules.trim(),
      revealMode:   "revealed",
      total:        1,
      verification: "self_confirmed",
      // The couple's chosen deadline (date + time) — the ONLY auto-completion
      // trigger for custom challenges. null = no end date (ends manually).
      dueDate:      noEndDate ? null : endDate.toISOString(),
    });
    if (!newId) { setSending(false); return; }
    recordActivity();
    if (isPaired && partner?.inviteCode) {
      sendConnectionPush(
        partner.inviteCode,
        `${user?.name ?? "Your partner"} challenged you!`,
        `"${challenge.trim()}" — do you accept?`,
        { type: "challenge_invite", challengeId: newId },
      ).catch(() => {});
    }
    router.back();
  };

  // Per-step primary button (label + enabled + action).
  const primary =
    step === 1 ? { label: "Continue",         enabled: challenge.trim().length > 0, onPress: () => setStep(2) }
    : step === 2 ? { label: "Continue",         enabled: rules.trim().length > 0,     onPress: () => setStep(3) }
    : step === 3 ? { label: "Continue",         enabled: true,                        onPress: () => setStep(4) }
    : step === 4 ? { label: "Continue",         enabled: rewardReady,                 onPress: () => setStep(5) }
    : step === 5 ? { label: "Review Challenge", enabled: consequenceReady,            onPress: () => setStep(6) }
    :              { label: "Send Challenge",   enabled: !sending,                    onPress: handleSend };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header row */}
      <View style={[S.navRow, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={goBack} hitSlop={12} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.foreground} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {step === 1 && (
            <>
              <Text style={[S.header, { color: colors.foreground }]}>What&apos;s the challenge?</Text>
              <TextInput
                style={[S.titleInput, { backgroundColor: colors.card, borderColor: colors.border + "60", color: colors.foreground }]}
                value={challenge}
                onChangeText={setChallenge}
                placeholder="Enter your challenge..."
                placeholderTextColor={colors.mutedForeground}
                autoFocus
                multiline
                returnKeyType="done"
                blurOnSubmit
                accessibilityLabel="Challenge"
              />
            </>
          )}

          {step === 2 && (
            <>
              <Text style={[S.header, { color: colors.foreground, marginBottom: 8 }]}>What are the rules?</Text>
              <Text style={[S.helper, { color: colors.mutedForeground }]}>
                Keep it simple. What does each person need to do?
              </Text>
              <TextInput
                style={[S.bodyInput, { backgroundColor: colors.card, borderColor: colors.border + "60", color: colors.foreground }]}
                value={rules}
                onChangeText={setRules}
                placeholder="Enter your rules..."
                placeholderTextColor={colors.mutedForeground}
                autoFocus
                multiline
                textAlignVertical="top"
                accessibilityLabel="Rules"
              />
            </>
          )}

          {step === 3 && (
            <>
              <Text style={[S.header, { color: colors.foreground, marginBottom: 8 }]}>When does it end?</Text>
              <Text style={[S.helper, { color: colors.mutedForeground }]}>
                Pick a deadline, or keep it open-ended.
              </Text>
              {!noEndDate && (
                <View style={[S.pickerWrap, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
                  <DateTimePicker
                    value={endDate}
                    mode="datetime"
                    display={Platform.OS === "ios" ? "inline" : "default"}
                    minimumDate={new Date()}
                    onChange={(_e, d) => { if (d) setEndDate(d); }}
                    themeVariant={darkMode ? "dark" : "light"}
                  />
                </View>
              )}
              <Pressable
                onPress={() => { setNoEndDate((v) => !v); Keyboard.dismiss(); }}
                style={S.noConseqRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: noEndDate }}
                accessibilityLabel="No end date"
              >
                <Ionicons
                  name={noEndDate ? "checkmark-circle" : "ellipse-outline"}
                  size={20}
                  color={noEndDate ? colors.primary : colors.mutedForeground}
                />
                <Text style={[S.noConseqText, { color: colors.mutedForeground }]}>No end date</Text>
              </Pressable>
            </>
          )}

          {step === 4 && (
            <>
              <Text style={[S.header, { color: colors.foreground }]}>What&apos;s the reward?</Text>
              <TextInput
                style={[
                  S.bodyInput,
                  { backgroundColor: colors.card, borderColor: colors.border + "60", color: colors.foreground },
                  noReward && { opacity: 0.45 },
                ]}
                value={reward}
                onChangeText={(t) => { setReward(t); if (t.length > 0) setNoReward(false); }}
                placeholder="Enter your reward..."
                placeholderTextColor={colors.mutedForeground}
                autoFocus
                multiline
                textAlignVertical="top"
                editable={!noReward}
                accessibilityLabel="Reward"
              />
              <Pressable
                onPress={() => { setNoReward((v) => !v); Keyboard.dismiss(); }}
                style={S.noConseqRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: noReward }}
                accessibilityLabel="No reward"
              >
                <Ionicons
                  name={noReward ? "checkmark-circle" : "ellipse-outline"}
                  size={20}
                  color={noReward ? colors.primary : colors.mutedForeground}
                />
                <Text style={[S.noConseqText, { color: colors.mutedForeground }]}>No reward</Text>
              </Pressable>
            </>
          )}

          {step === 5 && (
            <>
              <Text style={[S.header, { color: colors.foreground }]}>What&apos;s the consequence?</Text>
              <TextInput
                style={[
                  S.bodyInput,
                  { backgroundColor: colors.card, borderColor: colors.border + "60", color: colors.foreground },
                  noConsequence && { opacity: 0.45 },
                ]}
                value={consequence}
                onChangeText={(t) => { setConsequence(t); if (t.length > 0) setNoConsequence(false); }}
                placeholder="Enter your consequence..."
                placeholderTextColor={colors.mutedForeground}
                autoFocus
                multiline
                textAlignVertical="top"
                editable={!noConsequence}
                accessibilityLabel="Consequence"
              />
              <Pressable
                onPress={() => { setNoConsequence((v) => !v); Keyboard.dismiss(); }}
                style={S.noConseqRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: noConsequence }}
                accessibilityLabel="No consequence"
              >
                <Ionicons
                  name={noConsequence ? "checkmark-circle" : "ellipse-outline"}
                  size={20}
                  color={noConsequence ? colors.primary : colors.mutedForeground}
                />
                <Text style={[S.noConseqText, { color: colors.mutedForeground }]}>No consequence</Text>
              </Pressable>
            </>
          )}

          {step === 6 && (
            <View style={{ gap: 14 }}>
              <Text style={[S.header, { color: colors.foreground }]}>Review challenge</Text>
              <ReviewRow label="CHALLENGE"   value={challenge.trim()} onPress={() => setStep(1)} colors={colors} />
              <ReviewRow label="RULES"       value={rules.trim()}     onPress={() => setStep(2)} colors={colors} />
              <ReviewRow label="ENDS"        value={noEndDate ? "No end date" : formatEndDate(endDate)} onPress={() => setStep(3)} colors={colors} />
              <ReviewRow label="REWARD"      value={noReward ? "No reward" : reward.trim()} onPress={() => setStep(4)} colors={colors} />
              <ReviewRow label="CONSEQUENCE" value={noConsequence ? "No consequence" : consequence.trim()} onPress={() => setStep(5)} colors={colors} />
            </View>
          )}
        </ScrollView>

        {/* Primary button — stays above the keyboard via KeyboardAvoidingView. */}
        <View style={[S.footer, { paddingBottom: Math.max(insets.bottom, 8) + 12 }]}>
          <Pressable
            disabled={!primary.enabled}
            onPress={primary.onPress}
            style={[S.primaryBtn, { opacity: primary.enabled ? 1 : 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel={primary.label}
          >
            <LinearGradient
              colors={[colors.primary, colors.accent]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.primaryGrad}
            >
              <Text style={S.primaryText}>{primary.label}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function ReviewRow({ label, value, onPress, colors }: {
  label: string; value: string; onPress: () => void; colors: any;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[S.reviewCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${label.toLowerCase()}`}
    >
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={[S.reviewLabel, { color: colors.mutedForeground }]}>{label}</Text>
        <Text style={[S.reviewValue, { color: value ? colors.foreground : colors.mutedForeground }]}>
          {value || "—"}
        </Text>
      </View>
      <Ionicons name="create-outline" size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

const S = StyleSheet.create({
  navRow: {
    paddingHorizontal: 12,
    paddingBottom: 4,
    flexDirection: "row",
    alignItems: "center",
  },
  navBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.6,
    marginBottom: 20,
  },
  helper: {
    fontSize: 15,
    fontWeight: "500",
    lineHeight: 20,
    marginBottom: 20,
  },
  pickerWrap: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginBottom: 4,
  },
  titleInput: {
    fontSize: 22,
    fontWeight: "700",
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 72,
  },
  bodyInput: {
    fontSize: 17,
    fontWeight: "500",
    lineHeight: 24,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 150,
  },
  noConseqRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginTop: 16,
    paddingVertical: 6,
  },
  noConseqText: {
    fontSize: 15,
    fontWeight: "600",
  },
  reviewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  reviewLabel: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  reviewValue: {
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  primaryBtn: {
    borderRadius: 16,
    overflow: "hidden",
  },
  primaryGrad: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    fontSize: 17,
    fontWeight: "800",
    color: "#fff",
  },
});

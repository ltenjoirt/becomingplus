import React, { useState } from "react";
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useChallenges } from "../context/ChallengesContext";
import { GratitudeHistoryModal } from "../components/GratitudeHistoryModal";

// Gratitude Journey's dedicated screen — deliberately NOT the generic Grow
// Together dashboard (no hero/ring/streak/XP chrome). Less dashboard, more
// journaling: one question, one box, one button. See
// context/ChallengesContext.tsx's submitGratitudeEntry for the blind-reveal
// write (my entry locks in immediately but stays hidden from my partner,
// and theirs from me, until we've both written today's).

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

export default function GratitudeJourneyScreen() {
  const { challengeId } = useLocalSearchParams<{ challengeId: string }>();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const { activeChallenges, completedChallenges, submitGratitudeEntry } = useChallenges();
  const S = makeStyles(colors);

  const [draft, setDraft]         = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const challenge = [...activeChallenges, ...completedChallenges].find(c => c.id === challengeId);

  if (!challenge) {
    return (
      <View style={[S.screen, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }]}>
        <Ionicons name="sunny-outline" size={40} color={colors.mutedForeground} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground, textAlign: "center" }}>No active Gratitude Journey</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const isP1        = user?.inviteCode === challenge.createdBy;
  const partnerName = partner?.name ?? "your partner";
  const hasPartner   = !!partner;
  const today        = todayStr();
  const todayEntry   = challenge.gratitudeEntries?.[today] ?? {};
  const myEntry      = isP1 ? todayEntry.p1 : todayEntry.p2;
  const partnerEntry = isP1 ? todayEntry.p2 : todayEntry.p1;
  const revealed     = !!myEntry && (!hasPartner || !!partnerEntry);
  const day          = Math.min((challenge.sharedProgress ?? 0) + (myEntry ? 0 : 1), challenge.total);

  const handleSubmit = async () => {
    if (!draft.trim() || submitting) return;
    setSubmitting(true);
    await submitGratitudeEntry(challenge.id, draft.trim());
    setDraft("");
    setSubmitting(false);
  };

  return (
    <View style={[S.screen, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.navBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <View style={{ alignItems: "center" }}>
          <Text style={[S.headerTitle, { color: colors.foreground }]}>Gratitude Journey</Text>
          <Text style={[S.headerSub, { color: colors.mutedForeground }]}>Day {day} of {challenge.total}</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={S.body} keyboardShouldPersistTaps="handled">
          {!myEntry ? (
            <>
              <TextInput
                style={[S.journalBox, { backgroundColor: colors.card, borderColor: colors.border + "50", color: colors.foreground }]}
                value={draft}
                onChangeText={setDraft}
                placeholder="What are you grateful for today?"
                placeholderTextColor={colors.mutedForeground}
                multiline
                textAlignVertical="top"
                autoFocus
              />
              <Pressable
                disabled={!draft.trim() || submitting}
                onPress={handleSubmit}
                style={{ borderRadius: 18, overflow: "hidden", opacity: draft.trim() ? 1 : 0.5, marginTop: 18 }}
              >
                <LinearGradient colors={[colors.primary, colors.purple]} style={S.submitBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Text style={S.submitBtnText}>{submitting ? "Submitting…" : "Submit Today's Gratitude"}</Text>
                </LinearGradient>
              </Pressable>
            </>
          ) : (
            <>
              <View style={[S.entryCard, { backgroundColor: colors.primary + "0F", borderColor: colors.primary + "30" }]}>
                <Text style={[S.entryLabel, { color: colors.primary }]}>You</Text>
                <Text style={[S.entryText, { color: colors.foreground }]}>{myEntry}</Text>
              </View>

              <View style={[S.confirmRow]}>
                <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
                <Text style={S.confirmText}>Today's gratitude completed</Text>
              </View>

              {hasPartner && (
                revealed ? (
                  <View style={[S.entryCard, { backgroundColor: (colors.gold ?? "#F59E0B") + "14", borderColor: (colors.gold ?? "#F59E0B") + "35", marginTop: 14 }]}>
                    <Text style={[S.entryLabel, { color: colors.gold ?? "#F59E0B" }]}>{partner?.name ?? "Partner"}</Text>
                    <Text style={[S.entryText, { color: colors.foreground }]}>{partnerEntry}</Text>
                  </View>
                ) : (
                  <View style={[S.waitingRow, { borderColor: colors.border + "40" }]}>
                    <Ionicons name="hourglass-outline" size={15} color={colors.mutedForeground} />
                    <Text style={[S.waitingText, { color: colors.mutedForeground }]}>Waiting for {partnerName}...</Text>
                  </View>
                )
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Pressable onPress={() => setShowHistory(true)} style={S.historyLink}>
        <Ionicons name="time-outline" size={14} color={colors.mutedForeground} />
        <Text style={[S.historyLinkText, { color: colors.mutedForeground }]}>Previous Entries</Text>
      </Pressable>

      <GratitudeHistoryModal
        visible={showHistory}
        colors={colors}
        challenge={challenge}
        isP1={isP1}
        partnerName={partnerName}
        hasPartner={hasPartner}
        onClose={() => setShowHistory(false)}
      />
    </View>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingBottom: 12 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800" },
  headerSub: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },

  body: { flexGrow: 1, padding: 24, paddingTop: 20, justifyContent: "center" },

  journalBox: { borderWidth: 1.5, borderRadius: 20, padding: 18, fontSize: 16, fontWeight: "500", lineHeight: 23, minHeight: 180 },
  submitBtn: { paddingVertical: 17, alignItems: "center" },
  submitBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },

  entryCard: { borderWidth: 1, borderRadius: 18, padding: 18, gap: 6 },
  entryLabel: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },
  entryText: { fontSize: 15.5, fontWeight: "500", lineHeight: 22 },

  confirmRow: { flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center", marginTop: 14 },
  confirmText: { fontSize: 13.5, fontWeight: "700", color: "#22C55E" },

  waitingRow: { flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center", borderWidth: 1, borderRadius: 14, paddingVertical: 14, marginTop: 14 },
  waitingText: { fontSize: 13.5, fontWeight: "600" },

  historyLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 18 },
  historyLinkText: { fontSize: 13, fontWeight: "700" },
});

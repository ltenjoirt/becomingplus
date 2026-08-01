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
import { GratitudeHistoryList } from "../components/GratitudeHistoryModal";
import { gratitudeDayKey } from "../lib/gratitudeDay";

type GratitudeTab = "today" | "history";

// Remembers the selected segment per challenge for the app session, so the tab
// state is restored when the user navigates away and comes back to this screen
// (useState alone resets on each fresh mount).
const rememberedTab: Record<string, GratitudeTab> = {};

// Gratitude Journey's dedicated screen — deliberately NOT the generic Grow
// Together dashboard (no hero/ring/streak/XP chrome). Less dashboard, more
// journaling: one question, one box, one button. See
// context/ChallengesContext.tsx's submitGratitudeEntry for the blind-reveal
// write (my entry locks in immediately but stays hidden from my partner,
// and theirs from me, until we've both written today's).

export default function GratitudeJourneyScreen() {
  const { challengeId, firstJourney } = useLocalSearchParams<{ challengeId: string; firstJourney?: string }>();
  // First Journey mode is passed ONLY via this explicit route param — never
  // inferred from global state — so normal gratitude behavior is untouched.
  const isFirstJourney = firstJourney === "true";
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const { activeChallenges, completedChallenges, submitGratitudeEntry } = useChallenges();
  const S = makeStyles(colors);

  const [draft, setDraft]         = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [navigating, setNavigating] = useState(false);

  // Segmented control: Today vs Previous Entries. First Journey never shows
  // history, so it's pinned to "today" there. Restored from rememberedTab so
  // the choice survives navigating back to this screen.
  const tabKey = challengeId ?? "gratitude";
  const [tab, setTab] = useState<GratitudeTab>(() => (isFirstJourney ? "today" : rememberedTab[tabKey] ?? "today"));
  const selectTab = (t: GratitudeTab) => { rememberedTab[tabKey] = t; setTab(t); };

  React.useEffect(() => {
    if (__DEV__ && isFirstJourney) {
      console.log("[FirstJourney] gratitude mode detected");
      console.log("[FirstJourney] Previous Entries hidden");
    }
  }, [isFirstJourney]);

  const challenge = [...activeChallenges, ...completedChallenges].find(c => c.id === challengeId);

  if (!challenge) {
    return (
      <View style={[S.screen, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }]}>
        <Ionicons name="sunny-outline" size={40} color={colors.mutedForeground} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground, textAlign: "center" }}>No active Gratitude Journey</Text>
        <Pressable onPress={() => (isFirstJourney ? router.replace("/(tabs)/" as any) : router.back())} style={{ marginTop: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const isP1        = user?.inviteCode === challenge.createdBy;
  const partnerName = partner?.name ?? "your partner";
  const hasPartner   = !!partner;
  const today        = gratitudeDayKey();
  const todayEntry   = challenge.gratitudeEntries?.[today] ?? {};
  const myEntry      = isP1 ? todayEntry.p1 : todayEntry.p2;
  const partnerEntry = isP1 ? todayEntry.p2 : todayEntry.p1;
  const revealed     = !!myEntry && (!hasPartner || !!partnerEntry);
  const day          = Math.min((challenge.sharedProgress ?? 0) + (myEntry ? 0 : 1), challenge.total);

  const handleSubmit = async () => {
    if (!draft.trim() || submitting) return;   // prevents duplicate submissions
    setSubmitting(true);
    if (__DEV__) console.log("[FirstJourney] gratitude save started");
    await submitGratitudeEntry(challenge.id, draft.trim());
    if (__DEV__) console.log("[FirstJourney] gratitude save succeeded");
    // In First Journey mode, keep the typed response until the saved entry is
    // reflected back (the myEntry branch takes over) so a failed write leaves
    // it intact for retry; normal mode clears optimistically as before.
    if (!isFirstJourney) setDraft("");
    setSubmitting(false);
  };

  // First Journey ONLY: gratitude was entered via router.replace, so there is
  // no back entry — navigate EXPLICITLY to the devotional (never router.back()).
  // router.replace() so the back gesture can't return to the completed step.
  const handleContinueToDevotional = () => {
    if (navigating) return;                    // prevents duplicate navigation from multiple taps
    if (__DEV__) console.log("[FirstJourney] Continue button pressed");
    setNavigating(true);
    const devotionalRoute = "/devotional";     // verified existing route (app/devotional.tsx)
    if (__DEV__) console.log("[FirstJourney] devotional route selected:", devotionalRoute);
    try {
      router.replace({ pathname: devotionalRoute, params: { firstJourney: "true" } } as any);
      if (__DEV__) console.log("[FirstJourney] devotional navigation completed");
    } catch (e) {
      if (__DEV__) console.warn("[FirstJourney] caught navigation error:", e);
      setNavigating(false);                    // allow retry if navigation threw
    }
  };

  return (
    <View style={[S.screen, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 10 }]}>
        {isFirstJourney ? (
          // Guided flow — no back destination; keep the header balanced.
          <View style={S.navBtn} />
        ) : (
          <Pressable onPress={() => router.back()} hitSlop={12} style={S.navBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.foreground} />
          </Pressable>
        )}
        <View style={{ alignItems: "center" }}>
          <Text style={[S.headerTitle, { color: colors.foreground }]}>Gratitude Journey</Text>
          <Text style={[S.headerSub, { color: colors.mutedForeground }]}>Day {day} of {challenge.total}</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      {/* Segmented control — the ONLY way to switch Today ⇄ Previous Entries.
          Hidden during First Journey (no history to review on the guided day). */}
      {!isFirstJourney && (
        <View style={[S.segWrap, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          {(["today", "history"] as GratitudeTab[]).map(t => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => selectTab(t)}
                style={[S.seg, active && { backgroundColor: colors.primary + "18" }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[S.segText, { color: active ? colors.primary : colors.mutedForeground }]}>
                  {t === "today" ? "Today" : "Previous Entries"}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {tab === "history" && !isFirstJourney ? (
        <GratitudeHistoryList
          colors={colors}
          challenge={challenge}
          isP1={isP1}
          partnerName={partnerName}
          hasPartner={hasPartner}
          todayKey={today}
          contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
        />
      ) : (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={S.body} keyboardShouldPersistTaps="handled">
          {!myEntry ? (
            <>
              {/* Partner submitted first — show their completion (never their
                  words: the blind-reveal still requires my entry) and prompt me
                  to add mine. Replaces the old generic waiting state for B. */}
              {hasPartner && !!partnerEntry && (
                <View style={[S.partnerStatusRow, { backgroundColor: colors.primary + "0F", borderColor: colors.primary + "2A" }]}>
                  <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
                  <Text style={[S.partnerStatusText, { color: colors.foreground }]}>
                    {partnerName} added today's gratitude. Add yours to reveal both.
                  </Text>
                </View>
              )}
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

              {/* Completion confirmation — beneath both gratitude cards. */}
              <View style={[S.confirmRow]}>
                <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
                <Text style={S.confirmText}>Today's gratitude completed</Text>
              </View>

              {/* First Journey ONLY: explicit forward navigation to the
                  devotional — the screen stays usable and this stays enabled
                  after a successful save (no lock, no router.back()). */}
              {isFirstJourney && (
                <Pressable
                  disabled={navigating}
                  onPress={handleContinueToDevotional}
                  style={{ borderRadius: 18, overflow: "hidden", marginTop: 22, opacity: navigating ? 0.7 : 1 }}
                  accessibilityRole="button"
                  accessibilityLabel="Continue to Today's Journey"
                >
                  <LinearGradient colors={[colors.primary, colors.purple]} style={S.submitBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    <Text style={S.submitBtnText}>Continue to Today's Journey</Text>
                  </LinearGradient>
                </Pressable>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      )}
    </View>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingBottom: 12 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800" },
  headerSub: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },

  // Segmented control (Today / Previous Entries)
  segWrap: { flexDirection: "row", marginHorizontal: 24, marginBottom: 4, borderRadius: 14, padding: 4, borderWidth: 1 },
  seg:     { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 9, borderRadius: 10 },
  segText: { fontSize: 13.5, fontWeight: "700" },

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

  partnerStatusRow: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 16 },
  partnerStatusText: { flex: 1, fontSize: 13.5, fontWeight: "600", lineHeight: 19 },
});

import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { LOVE_LANGUAGES, getLoveLanguage, getTodaySuggestion, LoveLanguageId } from "../lib/loveLanguagesContent";
import { useLoveLanguageResults, useDailyActs, markDailyActDone } from "../lib/loveLanguagesService";

function haptic() {
  try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
}

function LanguageResultCard({ label, primaryId, secondaryId, colors, S }: {
  label: string; primaryId: LoveLanguageId; secondaryId: LoveLanguageId; colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  const primary   = getLoveLanguage(primaryId);
  const secondary = getLoveLanguage(secondaryId);
  return (
    <View style={S.resultCard}>
      <Text style={S.resultLabel}>{label}</Text>
      <View style={S.resultRow}>
        <View style={[S.resultIconTile, { backgroundColor: primary.color + "18" }]}>
          <Ionicons name={primary.icon} size={22} color={primary.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={S.resultPrimaryLabel}>{primary.label}</Text>
          <Text style={S.resultDesc} numberOfLines={2}>{primary.description}</Text>
        </View>
      </View>
      <View style={S.secondaryRow}>
        <Ionicons name={secondary.icon} size={13} color={colors.mutedForeground} />
        <Text style={S.secondaryText}>Secondary: {secondary.label}</Text>
      </View>
    </View>
  );
}

export default function LoveLanguagesScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner, mode } = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const isPaired = mode === "paired";
  const myId = user?.accountId ?? "";
  const accountId = myId
    ? (partner?.accountId ? [myId, partner.accountId].sort().join("_") : myId)
    : null;

  const { results } = useLoveLanguageResults(accountId);
  const myResult      = results[myId];
  const partnerResult = partner?.accountId ? results[partner.accountId] : undefined;
  const doneMap = useDailyActs(accountId);

  // Prefer suggesting what to do FOR your partner (the whole point of
  // knowing their language); fall back to your own for solo/self-awareness.
  const suggestFor = partnerResult ?? myResult;
  const suggestions = suggestFor
    ? [getTodaySuggestion(suggestFor.primary), getTodaySuggestion(suggestFor.secondary)]
    : [];
  const suggestFrame = partnerResult ? `For ${partner?.name ?? "your partner"} today` : "For you today";

  const toggleAct = (key: string, next: boolean) => {
    if (!accountId || !myId) return;
    haptic();
    markDailyActDone(accountId, myId, key, next);
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <View style={S.header}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Love Languages</Text>
          <View style={{ width: 40 }} />
        </View>

        {!myResult ? (
          <View style={{ paddingHorizontal: 28, alignItems: "center", paddingTop: 20 }}>
            <View style={[S.introIconWrap, { backgroundColor: "#EC489918" }]}>
              <Ionicons name="heart-half-outline" size={36} color="#EC4899" />
            </View>
            <Text style={S.introTitle}>Discover how you feel loved</Text>
            <Text style={S.introBody}>
              Everyone gives and receives love differently. Take a short quiz — alone or together — to find your
              love language and learn small, specific ways to love each other better.
            </Text>
            <Pressable style={S.beginBtn} onPress={() => router.push("/love-languages-quiz" as any)}>
              <Ionicons name="play" size={17} color="#fff" />
              <Text style={S.beginBtnText}>Take the Quiz</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 20, gap: 14 }}>
            <LanguageResultCard label={user?.name ?? "You"} primaryId={myResult.primary} secondaryId={myResult.secondary} colors={colors} S={S} />

            {isPaired && (
              partnerResult ? (
                <LanguageResultCard label={partner?.name ?? "Partner"} primaryId={partnerResult.primary} secondaryId={partnerResult.secondary} colors={colors} S={S} />
              ) : (
                <View style={S.waitingCard}>
                  <Ionicons name="hourglass-outline" size={16} color={colors.mutedForeground} />
                  <Text style={S.waitingText}>Waiting for {partner?.name ?? "your partner"} to take the quiz</Text>
                </View>
              )
            )}

            {suggestions.length > 0 && (
              <>
                <Text style={S.sectionLabel}>{suggestFrame.toUpperCase()}</Text>
                {suggestions.map((s, i) => {
                  const meta = getLoveLanguage(s.languageId);
                  const key  = `${s.languageId}_${i}`;
                  const isDone = !!doneMap[`${myId}_${key}`];
                  return (
                    <Pressable key={key} onPress={() => toggleAct(key, !isDone)} style={S.suggestionCard}>
                      <View style={[S.suggestionIconTile, { backgroundColor: meta.color + "18" }]}>
                        <Ionicons name={meta.icon} size={18} color={meta.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={S.suggestionLang}>{meta.label}</Text>
                        <Text style={S.suggestionText}>{s.text}</Text>
                      </View>
                      <Ionicons name={isDone ? "checkmark-circle" : "ellipse-outline"} size={22} color={isDone ? meta.color : colors.mutedForeground} />
                    </Pressable>
                  );
                })}
              </>
            )}

            <Pressable style={S.retakeBtn} onPress={() => router.push("/love-languages-quiz" as any)}>
              <Text style={S.retakeBtnText}>Retake the Quiz</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "800", color: c.foreground },

  introIconWrap: { width: 84, height: 84, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  introTitle: { fontSize: 21, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.3 },
  introBody: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21, marginTop: 12 },
  beginBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#EC4899", borderRadius: 16, paddingVertical: 17, paddingHorizontal: 32, marginTop: 26, width: "100%" },
  beginBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },

  resultCard: { backgroundColor: c.card, borderRadius: 20, padding: 18, gap: 12, borderWidth: 1, borderColor: c.border + "30" },
  resultLabel: { fontSize: 11, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.6 },
  resultRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  resultIconTile: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  resultPrimaryLabel: { fontSize: 17, fontWeight: "800", color: c.foreground },
  resultDesc: { fontSize: 12.5, color: c.mutedForeground, lineHeight: 17, marginTop: 2 },
  secondaryRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  secondaryText: { fontSize: 12, fontWeight: "600", color: c.mutedForeground },

  waitingCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border + "30" },
  waitingText: { fontSize: 13, color: c.mutedForeground, flex: 1 },

  sectionLabel: { fontSize: 11, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.6, marginTop: 8 },
  suggestionCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: c.border + "30" },
  suggestionIconTile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  suggestionLang: { fontSize: 11, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.4 },
  suggestionText: { fontSize: 14, fontWeight: "600", color: c.foreground, marginTop: 2, lineHeight: 19 },

  retakeBtn: { alignItems: "center", paddingVertical: 14, marginTop: 4 },
  retakeBtnText: { fontSize: 13, fontWeight: "700", color: c.mutedForeground },
});

import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import { useUser } from "../context/UserContext";
import {
  WeeklyConnectionRecord, fmtDateLabel, reflectionOf, conversationAnswersOf, prayerRequestsOf,
} from "../lib/weeklyConnection/model";
import { getConnection } from "../lib/weeklyConnection/service";
import { buildConversationQuestionIds, resolveQuestions } from "../lib/weeklyConnection/conversation";
import { dateIdeaById } from "../lib/weeklyConnection/dateIdeas";

// ── Weekly Connection Recap (read-only) ───────────────────────────────────────
// A meaningful end-of-connection review: each question/section with BOTH partners'
// responses side by side (YOU / YOUR PARTNER), plus the date, prayer, and
// reflection. Reads the ONE shared record for a given weekKey — the doc is never
// overwritten, so this doubles as the History detail for any past week. Purely
// read-only; exposes only data that was intentionally shared to the record.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#FF6B5B";

// One partner's response line (or a "Skipped" placeholder when empty).
function ResponseLine({ label, value, colors, S }: { label: string; value: string; colors: ThemeColors; S: any }) {
  const empty = !value.trim();
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={[S.who, { color: ACCENT }]}>{label}</Text>
      <Text style={[S.response, { color: empty ? colors.mutedForeground : colors.foreground, fontStyle: empty ? "italic" : "normal" }]}>
        {empty ? "Skipped" : value.trim()}
      </Text>
    </View>
  );
}

export default function WeeklyConnectionRecapScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const { user, partner, coupleId } = useUser();
  const params = useLocalSearchParams<{ weekKey?: string }>();
  const weekKey = typeof params.weekKey === "string" ? params.weekKey : "";

  const [record, setRecord] = useState<WeeklyConnectionRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!coupleId || !weekKey) { setLoading(false); return; }
      const r = await getConnection(coupleId, weekKey);
      if (alive) { setRecord(r); setLoading(false); }
    })();
    return () => { alive = false; };
  }, [coupleId, weekKey]);

  const myCode = user?.inviteCode ?? "";
  const partnerCode = partner?.inviteCode ?? "";
  const youName = user?.name ?? "You";
  const partnerName = partner?.name ?? "Your partner";

  const questions = useMemo(() => (weekKey ? resolveQuestions(buildConversationQuestionIds(weekKey)) : []), [weekKey]);

  const header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Our Weekly Connection</Text>
      <View style={S.navBtn} />
    </View>
  );

  if (loading) {
    return <View style={[S.root, { backgroundColor: colors.background }]}>{header}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  }
  if (!record) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header}
        <View style={S.center}><Text style={[S.body, { color: colors.mutedForeground, textAlign: "center" }]}>We couldn't find this Weekly Connection.</Text></View>
      </View>
    );
  }

  const answers = conversationAnswersOf(record);
  const reflection = reflectionOf(record);
  const prayers = prayerRequestsOf(record);
  const dateIdea = record.dateIdeaId ? dateIdeaById(record.dateIdeaId) : null;

  // Only questions that actually got at least one response (per spec).
  const answeredQuestions = questions.filter(q => {
    const a = answers[q.id] ?? {};
    return !!(a[myCode]?.trim() || a[partnerCode]?.trim());
  });

  const myRating = reflection.connection[myCode];
  const partnerRating = reflection.connection[partnerCode];
  const myFav = reflection.favorite[myCode] ?? "";
  const partnerFav = reflection.favorite[partnerCode] ?? "";
  const hasReflection = myRating != null || partnerRating != null || !!myFav.trim() || !!partnerFav.trim();

  const SectionLabel = ({ children }: { children: React.ReactNode }) => (
    <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>{children}</Text>
  );

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>{header}
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
        <Text style={[S.title, { color: colors.foreground }]}>Our Weekly Connection</Text>
        <Text style={[S.subtitle, { color: ACCENT }]}>{fmtDateLabel(record.weekKey)}</Text>

        {/* DATE */}
        <SectionLabel>DATE</SectionLabel>
        <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          <Text style={[S.response, { color: dateIdea ? colors.foreground : colors.mutedForeground, fontStyle: dateIdea ? "normal" : "italic", marginTop: 0 }]}>
            {dateIdea ? dateIdea.title : "Skipped"}
          </Text>
        </View>

        {/* CONVERSATION */}
        {answeredQuestions.length > 0 && <SectionLabel>CONVERSATION</SectionLabel>}
        {answeredQuestions.map(q => {
          const a = answers[q.id] ?? {};
          return (
            <View key={q.id} style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <Text style={[S.question, { color: colors.foreground }]}>{q.text}</Text>
              <ResponseLine label={youName} value={a[myCode] ?? ""} colors={colors} S={S} />
              <ResponseLine label={partnerName} value={a[partnerCode] ?? ""} colors={colors} S={S} />
            </View>
          );
        })}

        {/* PRAYER */}
        <SectionLabel>PRAYER</SectionLabel>
        <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          {prayers.length === 0 ? (
            <Text style={[S.response, { color: colors.mutedForeground, fontStyle: "italic", marginTop: 0 }]}>Skipped</Text>
          ) : (
            prayers.map((p, i) => (
              <View key={p.id} style={{ marginTop: i === 0 ? 0 : 12 }}>
                <Text style={[S.who, { color: ACCENT }]}>{p.by === myCode ? youName : p.by === partnerCode ? partnerName : "Together"}</Text>
                <Text style={[S.response, { color: colors.foreground }]}>{p.text}</Text>
              </View>
            ))
          )}
        </View>

        {/* REFLECTION */}
        <SectionLabel>REFLECTION</SectionLabel>
        <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          {!hasReflection ? (
            <Text style={[S.response, { color: colors.mutedForeground, fontStyle: "italic", marginTop: 0 }]}>Skipped</Text>
          ) : (
            <>
              <View>
                <Text style={[S.who, { color: ACCENT }]}>{youName}</Text>
                <Text style={[S.response, { color: myRating != null ? colors.foreground : colors.mutedForeground, fontStyle: myRating != null ? "normal" : "italic" }]}>
                  {myRating != null ? `Felt ${myRating}/5 connected` : "Skipped"}
                </Text>
                {!!myFav.trim() && <Text style={[S.favNote, { color: colors.foreground }]}>“{myFav.trim()}”</Text>}
              </View>
              <View style={{ marginTop: 14 }}>
                <Text style={[S.who, { color: ACCENT }]}>{partnerName}</Text>
                <Text style={[S.response, { color: partnerRating != null ? colors.foreground : colors.mutedForeground, fontStyle: partnerRating != null ? "normal" : "italic" }]}>
                  {partnerRating != null ? `Felt ${partnerRating}/5 connected` : "Skipped"}
                </Text>
                {!!partnerFav.trim() && <Text style={[S.favNote, { color: colors.foreground }]}>“{partnerFav.trim()}”</Text>}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 10 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  body: { fontSize: 15, fontWeight: "500", lineHeight: 22 },

  title: { fontSize: 26, fontWeight: "900", letterSpacing: -0.6 },
  subtitle: { fontSize: 15, fontWeight: "700", marginTop: 6 },

  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase", marginTop: 26, marginBottom: 10 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 10 },
  question: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, lineHeight: 23 },
  who: { fontSize: 12, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase" },
  response: { fontSize: 15, fontWeight: "500", lineHeight: 22, marginTop: 3 },
  favNote: { fontSize: 15, fontWeight: "500", lineHeight: 22, marginTop: 6, fontStyle: "italic" },
});

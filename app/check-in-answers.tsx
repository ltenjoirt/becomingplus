import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useCheckIn, todayStr } from "../context/CheckInContext";
import type { CoupleMood, ConnectionLevel, IntimacyStatus } from "../context/CheckInContext";

// ── Display maps ────────────────────────────────────────────────────────────────

const MOOD_EMOJI: Record<CoupleMood, string> = {
  great: "😊", good: "🙂", okay: "😐", down: "😔", stressed: "😣", frustrated: "😡", need_support: "💙",
};
const MOOD_LABEL: Record<CoupleMood, string> = {
  great: "Feeling great", good: "Feeling good", okay: "Feeling okay",
  down: "Feeling down", stressed: "Feeling stressed", frustrated: "Feeling frustrated", need_support: "Needs some support",
};
const CONN_EMOJI: Record<ConnectionLevel, string> = {
  very_connected: "🔥", connected: "💜", neutral: "💙", distant: "💛",
};
const CONN_LABEL: Record<ConnectionLevel, string> = {
  very_connected: "Very connected", connected: "Connected", neutral: "Neutral", distant: "A bit distant",
};
const INTIMACY_EMOJI: Record<IntimacyStatus, string> = {
  feeling_connected: "❤️", open_to_affection: "🥰", neutral: "😊",
  not_today: "🤍", lets_talk: "💬",
};
const INTIMACY_LABEL: Record<IntimacyStatus, string> = {
  feeling_connected: "Feeling connected",
  open_to_affection: "Open to affection",
  neutral: "Neutral",
  not_today: "Not today",
  lets_talk: "Let's talk",
};

// ── Screen ──────────────────────────────────────────────────────────────────────

export default function CheckInAnswersScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { partner } = useUser();
  const { myCheckIn, partnerCheckIn } = useCheckIn();

  const today    = todayStr();
  const myCI     = myCheckIn?.date === today && myCheckIn.mode === "couple" ? myCheckIn : null;
  const partnerCI = partnerCheckIn?.date === today && partnerCheckIn.mode === "couple" ? partnerCheckIn : null;

  const formattedTime = React.useMemo(() => {
    if (!myCI?.timestamp) return null;
    try {
      const d = new Date(myCI.timestamp);
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch { return null; }
  }, [myCI?.timestamp]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Your Check-In</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {!myCI ? (
          /* No check-in yet */
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border + "30" }]}>
            <Text style={{ fontSize: 36, textAlign: "center", marginBottom: 12 }}>🤍</Text>
            <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground, textAlign: "center" }}>
              You haven't checked in yet today
            </Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", marginTop: 6, lineHeight: 20 }}>
              Your daily check-in helps you both stay connected.
            </Text>
          </View>
        ) : (
          <>
            {/* Submitted banner */}
            <View style={[styles.successBanner, { backgroundColor: "#22C55E12", borderColor: "#22C55E30" }]}>
              <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
              <Text style={{ fontSize: 13, color: "#22C55E", fontWeight: "600" }}>
                Submitted{formattedTime ? ` at ${formattedTime}` : " today"}
              </Text>
            </View>

            {/* Mood */}
            {myCI.coupleMood && (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: "#8B5CF630" }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: "#8B5CF618", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="heart-outline" size={14} color="#8B5CF6" />
                  </View>
                  <Text style={[styles.cardLabel, { color: "#8B5CF6", marginBottom: 0 }]}>FEELING</Text>
                </View>
                <View style={styles.answerRow}>
                  <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: "#8B5CF614", alignItems: "center", justifyContent: "center" }}>
                    <Text style={styles.answerEmoji}>{MOOD_EMOJI[myCI.coupleMood]}</Text>
                  </View>
                  <Text style={[styles.answerText, { color: colors.foreground }]}>
                    {MOOD_LABEL[myCI.coupleMood]}
                  </Text>
                </View>
              </View>
            )}

            {/* Connection */}
            {myCI.connectionLevel && (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: "#06B6D430" }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: "#06B6D418", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="link-outline" size={14} color="#06B6D4" />
                  </View>
                  <Text style={[styles.cardLabel, { color: "#06B6D4", marginBottom: 0 }]}>CONNECTION</Text>
                </View>
                <View style={styles.answerRow}>
                  <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: "#06B6D414", alignItems: "center", justifyContent: "center" }}>
                    <Text style={styles.answerEmoji}>{CONN_EMOJI[myCI.connectionLevel]}</Text>
                  </View>
                  <Text style={[styles.answerText, { color: colors.foreground }]}>
                    {CONN_LABEL[myCI.connectionLevel]}
                  </Text>
                </View>
              </View>
            )}

            {/* Intimacy */}
            {myCI.intimacyStatus && (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: "#EC489930" }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: "#EC489918", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="rose-outline" size={14} color="#EC4899" />
                  </View>
                  <Text style={[styles.cardLabel, { color: "#EC4899", marginBottom: 0 }]}>INTIMACY</Text>
                </View>
                <View style={styles.answerRow}>
                  <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: "#EC489914", alignItems: "center", justifyContent: "center" }}>
                    <Text style={styles.answerEmoji}>{INTIMACY_EMOJI[myCI.intimacyStatus]}</Text>
                  </View>
                  <Text style={[styles.answerText, { color: colors.foreground }]}>
                    {INTIMACY_LABEL[myCI.intimacyStatus]}
                  </Text>
                </View>
              </View>
            )}

            {/* Optional note */}
            {!!myCI.optionalNote && (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border + "30" }]}>
                <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>YOUR NOTE</Text>
                <Text style={{ fontSize: 14, color: colors.foreground, lineHeight: 22, marginTop: 6, fontStyle: "italic" }}>
                  "{myCI.optionalNote}"
                </Text>
              </View>
            )}

            {/* Partner status + reflection CTA */}
            {partnerCI ? (
              <Pressable
                onPress={() => router.push("/check-in-reflection" as any)}
                style={{ borderRadius: 18, overflow: "hidden", marginTop: 4 }}
              >
                <LinearGradient
                  colors={["#8B5CF6", "#F0427A"]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={styles.ctaGrad}
                >
                  <Text style={styles.ctaText}>View Our Reflection Together</Text>
                  <Ionicons name="heart" size={16} color="#fff" />
                </LinearGradient>
              </Pressable>
            ) : (
              <View style={[styles.waitingBox, { backgroundColor: colors.card, borderColor: colors.border + "25" }]}>
                <Ionicons name="time-outline" size={16} color={colors.mutedForeground} />
                <Text style={{ fontSize: 13, color: colors.mutedForeground, flex: 1, lineHeight: 19 }}>
                  {partner?.name ?? "Your partner"} hasn't checked in yet. You'll get a notification when they do. 💜
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },
  successBanner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderRadius: 12, padding: 12, borderWidth: 1,
  },
  card: {
    borderRadius: 18, padding: 18, borderWidth: 1,
  },
  cardLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6, marginBottom: 10 },
  answerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  answerEmoji: { fontSize: 28 },
  answerText: { fontSize: 17, fontWeight: "700" },
  ctaGrad: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 18, paddingHorizontal: 20,
  },
  ctaText: { fontSize: 16, fontWeight: "800", color: "#fff" },
  waitingBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    borderRadius: 14, padding: 14, borderWidth: 1, marginTop: 4,
  },
});

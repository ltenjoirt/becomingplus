import React, { useEffect } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useCheckIn, todayStr } from "../context/CheckInContext";
import type { CheckIn, CoupleMood, ConnectionLevel } from "../context/CheckInContext";

// ── Display maps ────────────────────────────────────────────────────────────────

const MOOD_EMOJI: Record<CoupleMood, string> = {
  great: "😊", good: "🙂", okay: "😐", down: "😔", stressed: "😣", frustrated: "😡", need_support: "💙",
};
const MOOD_LABEL: Record<CoupleMood, string> = {
  great: "Feeling great", good: "Feeling good", okay: "Feeling okay",
  down: "Feeling down", stressed: "Feeling stressed", frustrated: "Feeling frustrated", need_support: "Needs support",
};
const CONN_EMOJI: Record<ConnectionLevel, string> = {
  very_connected: "🔥", connected: "💜", neutral: "💙", distant: "💛",
};
const CONN_LABEL: Record<ConnectionLevel, string> = {
  very_connected: "Very connected", connected: "Connected", neutral: "Neutral", distant: "A bit distant",
};

// ── Helpers ─────────────────────────────────────────────────────────────────────

function buildConnectionScore(a: CheckIn, b: CheckIn): number {
  const ms = (m?: CoupleMood) =>
    ({ great: 100, good: 85, okay: 70, down: 50, stressed: 45, frustrated: 40, need_support: 50 } as Record<string, number>)[m ?? ""] ?? 70;
  const cs = (c?: ConnectionLevel) =>
    ({ very_connected: 100, connected: 80, neutral: 55, distant: 30 } as Record<string, number>)[c ?? ""] ?? 70;
  return Math.round((ms(a.coupleMood) + ms(b.coupleMood) + cs(a.connectionLevel) + cs(b.connectionLevel)) / 4);
}

function buildReflectionText(a: CheckIn, b: CheckIn, aName: string, bName: string): string {
  const am = a.coupleMood, bm = b.coupleMood;
  const ac = a.connectionLevel, bc = b.connectionLevel;
  if (am === "need_support" || bm === "need_support") {
    const who = am === "need_support" ? aName : bName;
    const other = am === "need_support" ? bName : aName;
    return `${who} could use some extra love today. A small gesture from ${other} — a hug, a kind word, or just listening — can make all the difference.`;
  }
  if (am === "great" && bm === "great")
    return `${aName} and ${bName} are both feeling great today. You're in sync — lean into that energy and make a memory together.`;
  if ((am === "stressed" || am === "down") && (bm === "stressed" || bm === "down"))
    return `You're both navigating a challenging day. That shared honesty takes courage. Lean on each other — that's exactly what you're there for.`;
  if (am === "stressed" || am === "down" || bm === "stressed" || bm === "down") {
    const struggling = (am === "stressed" || am === "down") ? aName : bName;
    const support    = (am === "stressed" || am === "down") ? bName : aName;
    return `${struggling} is carrying a bit of weight today. A little extra patience and care from ${support} will go a long way tonight.`;
  }
  if ((ac === "very_connected" || ac === "connected") && (bc === "very_connected" || bc === "connected"))
    return `${aName} and ${bName} both feel close today. You're in a strong place — this kind of mutual awareness is what keeps love growing.`;
  if (ac === "distant" || bc === "distant")
    return `One of you is feeling a little distant today — and naming that takes honesty. Tonight, try just a few minutes of being fully present together.`;
  return `${aName} and ${bName} both checked in today. That simple act of intentionality is what keeps love alive. You're building something real, one day at a time.`;
}

// ── Partner Card ────────────────────────────────────────────────────────────────

function PartnerCard({
  ci, name, photoUri, initials, accentColor, colors,
}: {
  ci: CheckIn;
  name: string;
  photoUri?: string | null;
  initials: string;
  accentColor: string;
  colors: any;
}) {
  return (
    <View style={[cardStyles.container, { backgroundColor: accentColor + "10", borderColor: accentColor + "25" }]}>
      <View style={cardStyles.avatarRow}>
        <View style={[cardStyles.avatar, { backgroundColor: accentColor }]}>
          {photoUri
            ? <Image source={{ uri: photoUri }} style={cardStyles.avatarImg} />
            : <Text style={cardStyles.avatarInitial}>{initials}</Text>}
        </View>
        <Text style={[cardStyles.name, { color: colors.foreground }]}>{name}</Text>
      </View>
      {ci.coupleMood && (
        <View style={cardStyles.row}>
          <Text style={cardStyles.emoji}>{MOOD_EMOJI[ci.coupleMood]}</Text>
          <Text style={[cardStyles.label, { color: colors.foreground }]}>{MOOD_LABEL[ci.coupleMood]}</Text>
        </View>
      )}
      {ci.connectionLevel && (
        <View style={cardStyles.row}>
          <Text style={cardStyles.emoji}>{CONN_EMOJI[ci.connectionLevel]}</Text>
          <Text style={[cardStyles.label, { color: colors.mutedForeground }]}>{CONN_LABEL[ci.connectionLevel]}</Text>
        </View>
      )}
      {!!ci.optionalNote && (
        <Text style={[cardStyles.note, { color: colors.mutedForeground }]}>
          "{ci.optionalNote}"
        </Text>
      )}
    </View>
  );
}
const cardStyles = StyleSheet.create({
  container: { flex: 1, borderRadius: 16, padding: 14, borderWidth: 1, gap: 8 },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImg: { width: "100%", height: "100%", borderRadius: 16 },
  avatarInitial: { fontSize: 14, fontWeight: "800", color: "#fff" },
  name: { fontSize: 13, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  emoji: { fontSize: 18 },
  label: { fontSize: 13, fontWeight: "600", flex: 1 },
  note: { fontSize: 12, fontStyle: "italic", lineHeight: 18, marginTop: 4 },
});

// ── Screen ──────────────────────────────────────────────────────────────────────

export default function CheckInReflectionScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const { myCheckIn, partnerCheckIn, pulseMessage, insightLoading, markReflectionViewed } = useCheckIn();

  const today     = todayStr();
  const myCI      = myCheckIn?.date === today && myCheckIn.mode === "couple" ? myCheckIn : null;
  const partnerCI = partnerCheckIn?.date === today && partnerCheckIn.mode === "couple" ? partnerCheckIn : null;
  const bothDone  = !!myCI && !!partnerCI;

  // Clears the Home screen's NEW/READY badge the moment this screen is
  // actually opened with both responses present — not before, since we only
  // want to mark today's reflection as read once there's something to read.
  useEffect(() => {
    if (bothDone) markReflectionViewed();
  }, [bothDone]);

  const connScore  = bothDone ? buildConnectionScore(myCI!, partnerCI!) : null;
  const scoreColor = connScore !== null
    ? (connScore >= 80 ? "#22C55E" : connScore >= 60 ? "#A07AFF" : connScore >= 40 ? "#F59E0B" : "#F0427A")
    : "#F0427A";

  const reflectionText = bothDone
    ? (pulseMessage?.insight ?? buildReflectionText(myCI!, partnerCI!, user?.name ?? "You", partner?.name ?? "Partner"))
    : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Today's Reflection</Text>
        <View style={{ width: 40 }} />
      </View>

      {!bothDone ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 36, marginBottom: 12 }}>⏳</Text>
          <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground, textAlign: "center" }}>
            Waiting for both check-ins
          </Text>
          <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", marginTop: 6, lineHeight: 20 }}>
            This page unlocks once you've both submitted today's check-in.
          </Text>
          <Pressable onPress={() => router.back()} style={{ marginTop: 20 }}>
            <Text style={{ fontSize: 14, color: colors.primary, fontWeight: "700" }}>Go Back</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 16 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Date badge */}
          <View style={styles.dateBadge}>
            <Text style={[styles.dateBadgeText, { color: colors.mutedForeground }]}>
              {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            </Text>
          </View>

          {/* Connection score */}
          {connScore !== null && (
            <View style={styles.scoreRow}>
              <View style={[styles.scoreOrb, { backgroundColor: scoreColor + "18", borderColor: scoreColor + "40", shadowColor: scoreColor }]}>
                <Text style={[styles.scoreNum, { color: scoreColor }]}>{connScore}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.scoreLabel, { color: colors.foreground }]}>Connection Score</Text>
                <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
                  {connScore >= 80 ? "You're deeply in sync today ❤️"
                    : connScore >= 60 ? "Strong connection — keep it up 💜"
                    : connScore >= 40 ? "A decent day — a little extra love helps 💛"
                    : "It's been a tough day. Reach out tonight 💙"}
                </Text>
              </View>
            </View>
          )}

          {/* AI reflection text */}
          <View style={[styles.reflectionBox, { backgroundColor: "#A07AFF0E", borderColor: "#A07AFF28" }]}>
            <View style={styles.reflectionHeader}>
              <Text style={{ fontSize: 14 }}>✨</Text>
              <Text style={[styles.reflectionLabel, { color: "#A07AFF" }]}>Today's Reflection</Text>
              {insightLoading && <ActivityIndicator size="small" color="#A07AFF" style={{ marginLeft: "auto" }} />}
            </View>
            <Text style={[styles.reflectionText, { color: colors.foreground }]}>
              "{reflectionText}"
            </Text>
          </View>

          {/* Both partner cards */}
          <View style={styles.cardsRow}>
            {myCI && (
              <PartnerCard
                ci={myCI}
                name={user?.name ?? "You"}
                photoUri={user?.profilePicture}
                initials={(user?.name ?? "U")[0].toUpperCase()}
                accentColor={colors.primary}
                colors={colors}
              />
            )}
            {partnerCI && (
              <PartnerCard
                ci={partnerCI}
                name={partner?.name ?? "Partner"}
                photoUri={partner?.profilePicture}
                initials={(partner?.name ?? "P")[0].toUpperCase()}
                accentColor="#8B5CF6"
                colors={colors}
              />
            )}
          </View>

          {/* Pulse message if available */}
          {pulseMessage && (
            <View style={[styles.pulseBox, { backgroundColor: pulseMessage.color + "10", borderColor: pulseMessage.color + "28" }]}>
              <Text style={[styles.pulseText, { color: pulseMessage.color }]}>
                {pulseMessage.emoji}  {pulseMessage.text}
              </Text>
            </View>
          )}

          {/* Footer CTA */}
          <Pressable
            onPress={() => router.back()}
            style={{ borderRadius: 18, overflow: "hidden", marginTop: 4 }}
          >
            <LinearGradient
              colors={["#F0427A", "#8B5CF6"]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={styles.ctaGrad}
            >
              <Text style={styles.ctaText}>Back to Home</Text>
              <Ionicons name="home-outline" size={16} color="#fff" />
            </LinearGradient>
          </Pressable>
        </ScrollView>
      )}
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  dateBadge: { alignItems: "center", marginBottom: 4 },
  dateBadgeText: { fontSize: 13, fontWeight: "600", letterSpacing: 0.3 },
  scoreRow: {
    flexDirection: "row", alignItems: "center", gap: 16,
    padding: 16, borderRadius: 18,
  },
  scoreOrb: {
    width: 70, height: 70, borderRadius: 35, borderWidth: 2,
    alignItems: "center", justifyContent: "center",
    shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 8,
  },
  scoreNum: { fontSize: 26, fontWeight: "800" },
  scoreLabel: { fontSize: 15, fontWeight: "700" },
  reflectionBox: { borderRadius: 18, padding: 18, borderWidth: 1, gap: 10 },
  reflectionHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  reflectionLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.5 },
  reflectionText: { fontSize: 15, lineHeight: 24, fontStyle: "italic" },
  cardsRow: { flexDirection: "row", gap: 10 },
  pulseBox: { borderRadius: 14, padding: 14, borderWidth: 1 },
  pulseText: { fontSize: 14, fontWeight: "600", lineHeight: 20 },
  ctaGrad: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 17,
  },
  ctaText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

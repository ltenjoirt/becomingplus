import React, { useMemo, useRef, useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, Image, FlatList, ActivityIndicator, Animated, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useChallenges } from "../context/ChallengesContext";
import { useWorkoutProofs, addWorkoutProofToMemory, removeWorkoutProofFromMemory, WorkoutProofRecord } from "../lib/workoutProof";
import Avatar from "../components/Avatar";

// Heart = the ONLY Our Memories action on this screen. Outline = not saved; tap →
// fills Us+ pink + saves + a subtle scale pop; tap again → outline + removes from
// Memories (the original proof/photos are never deleted).
function HeartButton({ saved, saving, onPress, colors, S }: {
  saved: boolean; saving: boolean; onPress: () => void; colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const handle = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.25, duration: 110, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
    ]).start();
    onPress();
  };
  return (
    <Pressable
      onPress={handle}
      disabled={saving}
      style={[S.heartBtn, { borderColor: (saved ? colors.primary : colors.border) + (saved ? "" : "70"), backgroundColor: saved ? colors.primary + "14" : "transparent" }]}
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from Our Memories" : "Add to Our Memories"}
    >
      {saving ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Animated.View style={{ transform: [{ scale }] }}>
          <Ionicons name={saved ? "heart" : "heart-outline"} size={24} color={colors.primary} />
        </Animated.View>
      )}
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Workout Proof Detail — full-screen viewer for a PARTNER's submitted proof.
//
// VIEW-ONLY. Reuses everything: proofs come from useWorkoutProofs (the same live
// listener the Fitness Challenge carousel uses), the challenge from useChallenges,
// the partner identity/photo from useUser, and "Add to Our Memories" from the
// existing addWorkoutProofToMemory helper. No camera, no upload, no new Firestore
// writes beyond the existing Memories action. Selfie is the MAIN image, the
// surroundings are the inset — matching the rest of the app.
// ─────────────────────────────────────────────────────────────────────────────

function tsToDate(ts: any): Date | null {
  return ts?.toDate?.() ?? (ts?.seconds ? new Date(ts.seconds * 1000) : null);
}
const fmtDate = (d: Date | null) => d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
const fmtTime = (d: Date | null) => d ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";

export default function WorkoutProofDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = makeStyles(colors);
  const { user, partner } = useUser();
  const { activeChallenges, completedChallenges } = useChallenges();
  const { width: screenW } = useWindowDimensions();

  const { challengeId, proofId } = useLocalSearchParams<{ challengeId?: string; proofId?: string }>();
  const id = typeof challengeId === "string" ? challengeId : "";

  const challenge = [...activeChallenges, ...completedChallenges].find(c => c.id === id) ?? null;
  const isStreak  = challenge?.fitnessVariantId === "workoutStreak";
  const goal      = Math.max(1, (isStreak ? (challenge?.targetDays ?? challenge?.total) : challenge?.total) || 1);
  const challengeTitle = challenge?.title ?? "Fitness Challenge";

  // Live proofs (same source as the carousel). This viewer only ever shows the
  // PARTNER's proofs — never the current user's own — so filter to the partner's
  // code, exactly like the Fitness Challenge carousel does.
  const { proofs: allProofs } = useWorkoutProofs(id || null);
  const partnerCode = partner?.inviteCode;
  const partnerName = partner?.name ?? "Partner";
  const proofs = useMemo(
    () => allProofs.filter(p => p.userId && p.userId === partnerCode && p.surroundingsUrl && p.selfieUrl),
    [allProofs, partnerCode],
  );

  const startIndex = useMemo(() => {
    const i = proofs.findIndex(p => p.id === proofId);
    return i >= 0 ? i : 0;
  }, [proofs, proofId]);

  const listRef = useRef<FlatList<WorkoutProofRecord>>(null);
  const [savingProofId, setSavingProofId] = useState<string | null>(null);

  const goTo = (i: number) => {
    if (i < 0 || i >= proofs.length) return;
    listRef.current?.scrollToIndex({ index: i, animated: true });
  };

  // Toggle Our Memories: save if not saved, remove if already saved. Haptic on tap.
  const toggleMemory = async (p: WorkoutProofRecord) => {
    if (savingProofId) return;
    setSavingProofId(p.id);
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    try {
      if (p.memoryId) await removeWorkoutProofFromMemory(p);
      else            await addWorkoutProofToMemory(p, user?.inviteCode ?? "", {
        title: `${partnerName}'s Workout ${p.workoutNumber}`,
        challengeTitle,
        target: goal,
        submittedByName: partnerName,
      });
    } catch { /* the live subscription reflects the true saved state either way */ }
    finally { setSavingProofId(null); }
  };

  // Always "Workout X of Y" (Y = the challenge's target days), for every streak length.
  const workoutLabel = (p: WorkoutProofRecord) => `Workout ${p.workoutNumber} of ${goal}`;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {/* Top nav */}
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Pressable hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="More">
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.mutedForeground} />
        </Pressable>
      </View>

      {proofs.length === 0 ? (
        <View style={S.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={proofs}
          keyExtractor={p => p.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(startIndex, proofs.length - 1)}
          getItemLayout={(_, i) => ({ length: screenW, offset: screenW * i, index: i })}
          renderItem={({ item: p, index }) => {
            const d = tsToDate(p.createdAt);
            const saved  = !!p.memoryId;
            const saving = savingProofId === p.id;
            return (
              <ScrollView style={{ width: screenW }} contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
                {/* ── Proof photo: selfie MAIN, surroundings INSET (bottom-right) ── */}
                <View style={S.photoFrame}>
                  <Image source={{ uri: p.selfieUrl }} style={S.photoMain} resizeMode="cover" />
                  <View style={S.counterPill}>
                    <Text style={S.counterTxt}>{`${index + 1} / ${proofs.length}`}</Text>
                  </View>
                  <View style={[S.envInset, { borderColor: "#fff" }]}>
                    <Image source={{ uri: p.surroundingsUrl }} style={S.envInsetImg} resizeMode="cover" />
                  </View>
                </View>

                {/* ── Detail card ── */}
                <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                  <View style={S.cardTopRow}>
                    <View style={[S.kicker, { backgroundColor: colors.primary + "16" }]}>
                      <Ionicons name="barbell-outline" size={14} color={colors.primary} />
                      <Text style={[S.kickerTxt, { color: colors.primary }]}>Fitness Challenge</Text>
                    </View>
                  </View>

                  <Text style={[S.workoutTitle, { color: colors.foreground }]}>{workoutLabel(p)}</Text>
                  <Text style={[S.challengeTitle, { color: colors.mutedForeground }]}>{challengeTitle}</Text>

                  <View style={[S.divider, { backgroundColor: colors.border + "40" }]} />

                  {/* Completed by */}
                  <View style={S.metaRow}>
                    <View style={[S.avatarWrap, { backgroundColor: colors.primary + "16" }]}>
                      <Avatar uri={partner?.profilePicture} name={partnerName} textSize={16} textColor={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[S.metaLabel, { color: colors.mutedForeground }]}>Completed by</Text>
                      <Text style={[S.metaValue, { color: colors.foreground }]} numberOfLines={1}>{partnerName}</Text>
                    </View>
                  </View>

                  {/* Date / time */}
                  <View style={S.metaRow}>
                    <View style={[S.iconTile, { backgroundColor: colors.primary + "16" }]}>
                      <Ionicons name="calendar-outline" size={18} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[S.metaValue, { color: colors.foreground }]}>{fmtDate(d)}</Text>
                      <Text style={[S.metaLabel, { color: colors.mutedForeground }]}>{fmtTime(d)}</Text>
                    </View>
                  </View>

                  <View style={[S.divider, { backgroundColor: colors.border + "40" }]} />

                  {/* Prev · Memories · Next */}
                  <View style={S.controlsRow}>
                    <Pressable
                      onPress={() => goTo(index - 1)}
                      disabled={index === 0}
                      style={[S.circleBtn, { borderColor: colors.border + "70", opacity: index === 0 ? 0.35 : 1 }]}
                      accessibilityRole="button" accessibilityLabel="Previous proof"
                    >
                      <Ionicons name="chevron-back" size={22} color={colors.foreground} />
                    </Pressable>

                    <HeartButton saved={saved} saving={saving} onPress={() => toggleMemory(p)} colors={colors} S={S} />

                    <Pressable
                      onPress={() => goTo(index + 1)}
                      disabled={index === proofs.length - 1}
                      style={[S.circleBtn, { borderColor: colors.border + "70", opacity: index === proofs.length - 1 ? 0.35 : 1 }]}
                      accessibilityRole="button" accessibilityLabel="Next proof"
                    >
                      <Ionicons name="chevron-forward" size={22} color={colors.foreground} />
                    </Pressable>
                  </View>
                </View>
              </ScrollView>
            );
          }}
        />
      )}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root:     { flex: 1 },
  center:   { flex: 1, alignItems: "center", justifyContent: "center" },
  nav:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 8 },
  navBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },

  // ── Photo ──
  photoFrame: { width: "100%", aspectRatio: 4 / 5, borderRadius: 24, overflow: "hidden", position: "relative", backgroundColor: "#000" },
  photoMain:  { width: "100%", height: "100%" },
  counterPill:{ position: "absolute", top: 14, left: 14, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 5 },
  counterTxt: { color: "#fff", fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
  envInset:   { position: "absolute", right: 14, bottom: 14, width: 116, height: 88, borderRadius: 12, overflow: "hidden", borderWidth: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 6 },
  envInsetImg:{ width: "100%", height: "100%" },

  // ── Detail card ──
  card:       { borderRadius: 24, borderWidth: 1, padding: 20, marginTop: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 14, elevation: 3 },
  cardTopRow: { flexDirection: "row", alignItems: "center" },
  kicker:     { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 },
  kickerTxt:  { fontSize: 13, fontWeight: "800" },
  workoutTitle:   { fontSize: 26, fontWeight: "900", letterSpacing: -0.5, marginTop: 14 },
  challengeTitle: { fontSize: 15, fontWeight: "600", marginTop: 4 },
  divider:    { height: 1, marginVertical: 18 },

  metaRow:    { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 },
  avatarWrap: { width: 44, height: 44, borderRadius: 22, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  iconTile:   { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  metaLabel:  { fontSize: 12.5, fontWeight: "600" },
  metaValue:  { fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },

  controlsRow:{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 },
  circleBtn:  { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  heartBtn:   { width: 60, height: 60, borderRadius: 30, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  memoryHint: { fontSize: 12.5, fontWeight: "700", textAlign: "center", marginTop: 10 },
});

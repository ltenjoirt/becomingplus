import React, { useState, useEffect, useRef } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, ActivityIndicator, Image, FlatList, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useChallenges } from "../context/ChallengesContext";
import { optimizeForUpload, deleteOptimized } from "../lib/photoOptimize";
import { submitWorkoutProof, useWorkoutProofs, addWorkoutProofToMemory, WorkoutProofRecord } from "../lib/workoutProof";
import { WorkoutProofCamera, CapturedPhoto } from "../components/WorkoutProofCamera";
import { effectiveStreak, completedToday, localDayKey } from "../lib/workoutStreak";
import Avatar from "../components/Avatar";

// Firestore Timestamp → Date, and compact date/time formatters for the proof card.
const tsToDate    = (ts: any): Date | null => ts?.toDate?.() ?? (ts?.seconds ? new Date(ts.seconds * 1000) : null);
const fmtCardDate = (d: Date | null) => d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
const fmtCardTime = (d: Date | null) => d ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";

// ─────────────────────────────────────────────────────────────────────────────
// Fitness Challenge — in-challenge tracking + WORKOUT PROOF (one-tap capture).
//
// "Mark Workout Done" opens the one-tap proof camera (front selfie → auto rear
// surroundings). ONLY after the proof uploads + the proof record saves does the
// workout count toward progress. All Storage / submission / progress logic below
// is unchanged — only the CAPTURE step is the new expo-camera flow.
// ─────────────────────────────────────────────────────────────────────────────

type Proof = { surroundings: string; selfie: string };

export default function FitnessChallengeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = makeStyles(colors);
  const { user, partner } = useUser();
  const { activeChallenges, completedChallenges, incrementProgress, submitWorkoutStreakDay } = useChallenges();

  const { challengeId } = useLocalSearchParams<{ challengeId?: string }>();
  const id = typeof challengeId === "string" ? challengeId : "";
  const challenge = [...activeChallenges, ...completedChallenges].find(c => c.id === id) ?? null;

  const [showCamera, setShowCamera] = useState(false);   // one-tap capture sheet
  const [cameraSession, setCameraSession] = useState(0); // bumps → fresh CameraView per workout
  const [processing, setProcessing] = useState(false);   // optimizing captured photos
  const [proof,      setProof]      = useState<Proof | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const [savingProofId, setSavingProofId] = useState<string | null>(null);
  const { width: screenW } = useWindowDimensions();

  // Partner's workout proofs for THIS challenge (live, couple-only).
  const { proofs: allProofs } = useWorkoutProofs(id || null);

  // Trace the camera → preview handoff (temporary DEV logs).
  useEffect(() => {
    if (!__DEV__) return;
    console.log("[WorkoutProof] preview render condition — showPreview:", showPreview, "hasProof:", !!proof, "processing:", processing);
    if (showPreview && proof) console.log("[WorkoutProof] PREVIEW MOUNTED");
  }, [showPreview, proof, processing]);

  const myName      = user?.name    ?? "You";
  const partnerName = partner?.name ?? "Partner";

  if (!challenge) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header colors={colors} S={S} insets={insets} onBack={() => router.back()} title="Fitness Challenge" />
        <View style={S.center}><ActivityIndicator color={colors.primary} size="large" /></View>
      </View>
    );
  }

  // ── Workout Streak vs. legacy workout-count ──────────────────────────────────
  // A "workoutStreak" challenge tracks CONSECUTIVE local-calendar days (progress =
  // current streak, goal = targetDays). Any other fitnessVariantId (e.g. legacy
  // "fc_3workouts" / "fc_5days" docs still active) keeps the original count model,
  // untouched. All calendar math is shared with the context via lib/workoutStreak.
  const isStreak        = challenge.fitnessVariantId === "workoutStreak";
  const todayKey        = localDayKey();
  const iAmP1           = challenge.createdBy === user?.inviteCode;
  const myPlayer        = iAmP1 ? "p1" : "p2";
  const goal            = Math.max(1, (isStreak ? (challenge.targetDays ?? challenge.total) : challenge.total) || 1);

  const mySlot          = isStreak ? challenge.streakProgress?.[user?.inviteCode ?? ""] : undefined;
  const partnerSlot     = isStreak ? challenge.streakProgress?.[partner?.inviteCode ?? ""] : undefined;

  const myProgress      = isStreak ? effectiveStreak(mySlot, todayKey)      : (iAmP1 ? challenge.p1Progress : challenge.p2Progress);
  const partnerProgress = isStreak ? effectiveStreak(partnerSlot, todayKey) : (iAmP1 ? challenge.p2Progress : challenge.p1Progress);
  const isCompleted     = !!challenge.winnerId || challenge.status === "completed";
  const iWon            = !!challenge.winnerId && challenge.winnerId === user?.inviteCode;
  const isTie           = challenge.winner === "tie";
  const doneToday       = isStreak && completedToday(mySlot, todayKey);
  const iFinished       = myProgress >= goal;
  // Streak: log unless already won or already logged today (one counts per day).
  // Count: log unless you've reached the goal.
  const canLog          = challenge.status === "active" && !isCompleted && (isStreak ? !doneToday : !iFinished);
  // Proof ordering key — cumulative workouts logged so far, +1 (monotonic even
  // across streak resets, so proofs sort stably).
  const nextWorkoutNo   = isStreak ? (mySlot?.completedDates?.length ?? 0) + 1 : myProgress + 1;

  // Partner's verified proofs for this challenge (never the user's own). Requires
  // both photo URLs so a partial/invalid record never renders a broken card.
  const partnerCode   = partner?.inviteCode;
  const partnerProofs = allProofs.filter(p => p.userId && p.userId === partnerCode && p.surroundingsUrl && p.selfieUrl);

  const addToMemories = async (p: WorkoutProofRecord) => {
    if (p.memoryId || savingProofId) return;
    setSavingProofId(p.id);
    try {
      await addWorkoutProofToMemory(p, user?.inviteCode ?? "", {
        title: `${partnerName}'s Workout ${p.workoutNumber}`,
        challengeTitle: challenge?.title ?? "Fitness Challenge",
        target: goal,
        submittedByName: partnerName,
      });
    } catch { /* the subscription reflects the true saved state either way */ }
    finally { setSavingProofId(null); }
  };

  const formatProofDate = (ts: any): string => {
    const d = ts?.toDate?.() ?? (ts?.seconds ? new Date(ts.seconds * 1000) : null);
    if (!d) return "";
    return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} • ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  };

  const clearProof = () => {
    if (proof) { deleteOptimized(proof.surroundings); deleteOptimized(proof.selfie); }
    setProof(null);
  };

  const openCamera = () => {
    if (__DEV__) console.log("[WorkoutProof] Mark Workout Done tapped — canLog:", canLog, "showCamera(before):", showCamera);
    if (!canLog) return;
    setError(null);
    clearProof();                       // never carry a previous workout's photos
    // Force a GENUINELY fresh session, robust to a stuck showCamera (where
    // setShowCamera(true) would be a no-op) and to the native camera not being
    // released yet: (1) tear any prior overlay down THIS frame, (2) bump the
    // session key, (3) mount a brand-new overlay/CameraView on the NEXT frame.
    setShowCamera(false);
    setCameraSession(n => {
      const next = n + 1;
      if (__DEV__) console.log("[WorkoutProof] new proof session #", next, "— tearing down, remount next frame");
      return next;
    });
    requestAnimationFrame(() => {
      setShowCamera(true);
      if (__DEV__) console.log("[WorkoutProof] showCamera → true (fresh camera overlay mounting)");
    });
  };

  // Capture done (selfie first, surroundings second) → optimize both → preview.
  const handleCaptured = async ({ selfie, surroundings }: { selfie: CapturedPhoto; surroundings: CapturedPhoto }) => {
    if (__DEV__) console.log("[WorkoutProof] handleCaptured received — selfie:", selfie.uri, "surroundings:", surroundings.uri);
    setShowCamera(false);
    setProcessing(true);
    try {
      const [selfieOpt, envOpt] = await Promise.all([
        optimizeForUpload(selfie.uri, selfie.width, selfie.height),
        optimizeForUpload(surroundings.uri, surroundings.width, surroundings.height),
      ]);
      if (__DEV__) console.log("[WorkoutProof] selfie URI stored:", selfieOpt.uri);
      if (__DEV__) console.log("[WorkoutProof] surroundings URI stored:", envOpt.uri);
      clearProof();
      setProof({ surroundings: envOpt.uri, selfie: selfieOpt.uri });
      setShowPreview(true);
      if (__DEV__) console.log("[WorkoutProof] transitioning CAMERA → PREVIEW");
    } catch (e) {
      if (__DEV__) console.log("[WorkoutProof] optimize/preview FAILED:", e);
      setError("Couldn't process the photos. Please try again.");
    } finally {
      setProcessing(false);
    }
  };

  const retake = () => {
    setShowPreview(false);
    clearProof();
    setCameraSession(n => n + 1);       // fresh CameraView for the retake too
    setTimeout(() => setShowCamera(true), 200);
  };

  // Submit: upload the proof FIRST; only if that succeeds do we count the workout.
  const submitProof = async () => {
    if (!proof || submitting) return;
    if (!challenge.coupleId) { setError("Missing couple info — can't submit proof."); return; }
    setSubmitting(true);
    setError(null);
    try {
      await submitWorkoutProof({
        challengeId:     challenge.id,
        coupleId:        challenge.coupleId,
        userCode:        user?.inviteCode ?? "",
        workoutNumber:   nextWorkoutNo,
        surroundingsUri: proof.surroundings,
        selfieUri:       proof.selfie,
      });
      // Proof stored → NOW the workout counts. Streak challenges advance the
      // consecutive-day streak (with same-day / missed-day / win logic in the
      // context transaction); legacy count challenges just increment.
      if (isStreak) {
        await submitWorkoutStreakDay(challenge.id, user?.inviteCode ?? "");
      } else {
        await incrementProgress(challenge.id, myPlayer);
      }
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
      clearProof();
      setShowPreview(false);
    } catch {
      setError("Upload failed — your workout was NOT counted. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const pct = (v: number) => Math.min(100, Math.round((v / goal) * 100));
  const cardWidth = Math.round(screenW * 0.91);   // one unified proof card, centered

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <Header colors={colors} S={S} insets={insets} onBack={() => router.back()} title="Fitness Challenge" />

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        {/* FIXED partner-proof slot (active challenge). The media area + detail card
            ALWAYS occupy this position: a premium blank placeholder before the
            partner submits, replaced live (useWorkoutProofs) by the swipeable
            carousel once they do — the layout never jumps. */}
        {!isCompleted && (
          partnerProofs.length > 0 ? (
            <PartnerProofCarousel
              proofs={partnerProofs} partnerName={partnerName} partnerPhoto={partner?.profilePicture}
              challengeTitle={challenge.title} target={goal}
              colors={colors} S={S} width={screenW} cardWidth={cardWidth} savingProofId={savingProofId}
              onAdd={addToMemories}
              onOpenProof={(proofId) => router.push({ pathname: "/workout-proof", params: { challengeId: id, proofId } } as any)}
            />
          ) : (
            <BlankProofCard partnerName={partnerName} challengeTitle={challenge.title} colors={colors} S={S} cardWidth={cardWidth} />
          )
        )}
        {/* The proof card (above) is the primary interface. The redundant streak
            progress section that used to sit here — challenge title, "First to
            complete N…", the partner progress card + streak circles — was removed;
            the underlying streak data/calculations are unchanged (they still power
            "Workout X of Y" and completion). Only the WINNER banner + recap remain,
            and only once the challenge is completed (no proof card in that state). */}
        {isCompleted && (
          <Text style={[S.h1, { color: colors.foreground }]}>{challenge.title}</Text>
        )}

        {isCompleted && (
          <View style={[S.banner, { backgroundColor: (isTie ? colors.mutedForeground : iWon ? "#22C55E" : "#EF4444") + "14", borderColor: (isTie ? colors.mutedForeground : iWon ? "#22C55E" : "#EF4444") + "35" }]}>
            <Text style={[S.bannerTxt, { color: isTie ? colors.foreground : iWon ? "#22C55E" : "#EF4444" }]}>
              {isTie ? "It's a tie!" : iWon ? "You won the challenge!" : `${partnerName} won the challenge`}
            </Text>
          </View>
        )}

        {!!error && !showPreview && (
          <Text style={[S.errorTxt, { color: "#EF4444" }]}>{error}</Text>
        )}

        {canLog ? (
          <Pressable style={S.primaryWrap} onPress={openCamera} disabled={processing} accessibilityRole="button" accessibilityLabel="Mark workout done">
            <LinearGradient colors={[colors.primary, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
              {processing ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="camera" size={19} color="#fff" />
                  <Text style={S.primaryTxt}>Mark Workout Done</Text>
                </>
              )}
            </LinearGradient>
          </Pressable>
        ) : (isStreak ? doneToday : iFinished) && !isCompleted ? (
          // Minimal completed-today (streak) / all-logged (count) state — no paragraph.
          <View style={[S.doneChip, { backgroundColor: "#22C55E14", borderColor: "#22C55E35" }]}>
            <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
            <Text style={[S.doneChipTxt, { color: "#22C55E" }]}>
              {isStreak ? "Workout counted for today" : `You've logged all ${goal}`}
            </Text>
          </View>
        ) : null}

        {isCompleted && (
          <Pressable style={[S.secondaryBtn, { borderColor: colors.border + "70" }]} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to Challenges">
            <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Back to Challenges</Text>
          </Pressable>
        )}

        {/* ── Partner's Workouts (completed recap only) ── the partner's verified
            proof photos for THIS challenge; each can be saved to Our Memories. ── */}
        {isCompleted && (
          <View style={{ marginTop: 26 }}>
            <Text style={[S.sectionHeading, { color: colors.mutedForeground }]}>{`${partnerName.toUpperCase()}'S WORKOUTS`}</Text>
            {partnerProofs.length === 0 ? (
              <Text style={[S.emptyProof, { color: colors.mutedForeground }]}>No workout proofs submitted.</Text>
            ) : (
              partnerProofs.map(p => (
                <View key={p.id} style={[S.proofItem, { backgroundColor: colors.card, borderColor: colors.border + "30" }]}>
                  <View style={S.proofFrame}>
                    <Image source={{ uri: p.selfieUrl }} style={S.proofMain} resizeMode="cover" />
                    <View style={[S.proofInset, { borderColor: "#fff" }]}>
                      <Image source={{ uri: p.surroundingsUrl }} style={S.proofInsetImg} resizeMode="cover" />
                    </View>
                  </View>
                  <Text style={[S.proofLabel, { color: colors.foreground }]}>{isStreak ? `Workout ${p.workoutNumber}` : `Workout ${p.workoutNumber} of ${goal}`}</Text>
                  <Text style={[S.proofDate, { color: colors.mutedForeground }]}>{formatProofDate(p.createdAt)}</Text>
                  <Pressable
                    onPress={() => addToMemories(p)}
                    disabled={!!p.memoryId || savingProofId === p.id}
                    style={[S.memoryBtn, { borderColor: (p.memoryId ? "#22C55E" : colors.primary) + "55", backgroundColor: (p.memoryId ? "#22C55E" : colors.primary) + "12" }]}
                    accessibilityRole="button"
                    accessibilityLabel={p.memoryId ? "Added to Our Memories" : "Add to Our Memories"}
                  >
                    {savingProofId === p.id ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <>
                        <Ionicons name={p.memoryId ? "checkmark-circle" : "heart-outline"} size={16} color={p.memoryId ? "#22C55E" : colors.primary} />
                        <Text style={[S.memoryBtnTxt, { color: p.memoryId ? "#22C55E" : colors.primary }]}>
                          {p.memoryId ? "Added to Our Memories" : "Add to Our Memories"}
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* ── One-tap proof camera ── rendered as a full-screen OVERLAY, NOT a RN
          <Modal>: expo-camera's CameraView does not reliably mount/present inside
          a Modal on iOS (the modal fails to appear). An absolute-fill View keeps
          the camera in the normal view hierarchy where it attaches correctly. */}
      {showCamera && (
        <View style={S.cameraOverlay}>
          <WorkoutProofCamera key={cameraSession} sessionKey={cameraSession} onCaptured={handleCaptured} onCancel={() => setShowCamera(false)} />
        </View>
      )}

      {/* ── Optimizing the just-captured photos (brief) ── OVERLAY, not a Modal:
          dismissing a Modal here while presenting the preview Modal in the same
          frame is the iOS presentation race that swallowed the preview. */}
      {processing && (
        <View style={S.processingOverlay}>
          <ActivityIndicator color="#fff" size="large" />
          <Text style={S.processingTxt}>Preparing your proof…</Text>
        </View>
      )}

      {/* ── Proof review ── surroundings main + selfie inset, then Submit ──
          Rendered as a full-screen OVERLAY (not a Modal) so the CAMERA → PREVIEW
          handoff has no Modal presentation race — the camera overlay unmounts and
          this overlay mounts, both plain Views. Captured URIs live in `proof` and
          are only cleared on Retake / Cancel / successful Submit. */}
      {showPreview && !!proof && (
        <View style={[S.previewOverlay, { backgroundColor: colors.background }]}>
          <Header colors={colors} S={S} insets={insets} onBack={() => { if (!submitting) setShowPreview(false); }} title="Review Proof" />
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
            <Text style={[S.reviewLead, { color: colors.foreground }]}>{`Workout ${nextWorkoutNo} of ${goal}`}</Text>

            {proof && (
              <View style={S.proofFrame}>
                <Image source={{ uri: proof.selfie }} style={S.proofMain} resizeMode="cover" />
                <View style={[S.proofInset, { borderColor: "#fff" }]}>
                  <Image source={{ uri: proof.surroundings }} style={S.proofInsetImg} resizeMode="cover" />
                </View>
              </View>
            )}

            {!!error && <Text style={[S.errorTxt, { color: "#EF4444", textAlign: "center" }]}>{error}</Text>}

            <Pressable style={S.primaryWrap} onPress={submitProof} disabled={submitting} accessibilityRole="button" accessibilityLabel="Submit workout">
              <LinearGradient colors={[colors.primary, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Submit Workout</Text>}
              </LinearGradient>
            </Pressable>

            <Pressable style={[S.secondaryBtn, { borderColor: colors.border + "70", opacity: submitting ? 0.5 : 1 }]} onPress={retake} disabled={submitting} accessibilityRole="button" accessibilityLabel="Retake proof">
              <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Retake</Text>
            </Pressable>
          </ScrollView>
        </View>
      )}
    </View>
  );
}

function Header({ colors, S, insets, onBack, title }: {
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>; insets: { top: number }; onBack: () => void; title: string;
}) {
  return (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={onBack} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
      <View style={S.navBtn} />
    </View>
  );
}

function ProgressCard({ name, value, goal, pct, colors, S, highlight }: {
  name: string; value: number; goal: number; pct: number;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>; highlight?: boolean;
}) {
  return (
    <View style={[S.progCard, { backgroundColor: colors.card, borderColor: (highlight ? colors.primary : colors.border) + (highlight ? "40" : "30") }]}>
      <View style={S.progTop}>
        <Text style={[S.progName, { color: colors.foreground }]} numberOfLines={1}>{name}</Text>
        <Text style={[S.progCount, { color: colors.primary }]}>{`${value} / ${goal}`}</Text>
      </View>
      <View style={[S.progTrack, { backgroundColor: colors.border + "35" }]}>
        <LinearGradient colors={[colors.primary, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[S.progFill, { width: `${pct}%` as any }]} />
      </View>
    </View>
  );
}

// ── Streak progress card ── "X / Y days" + a filled/empty dot per target day ──
function StreakProgressCard({ name, streak, total, colors, S, highlight }: {
  name: string; streak: number; total: number;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>; highlight?: boolean;
}) {
  return (
    <View style={[S.progCard, { backgroundColor: colors.card, borderColor: (highlight ? colors.primary : colors.border) + (highlight ? "40" : "30") }]}>
      <View style={S.progTop}>
        <Text style={[S.progName, { color: colors.foreground }]} numberOfLines={1}>{name}</Text>
        <Text style={[S.progCount, { color: colors.primary }]}>{`${streak} / ${total} days`}</Text>
      </View>
      <View style={S.streakDotsRow}>
        {Array.from({ length: total }).map((_, i) => {
          const filled = i < streak;
          return (
            <View key={i} style={[S.streakDot, { borderColor: colors.primary + (filled ? "" : "55"), backgroundColor: filled ? colors.primary : "transparent" }]}>
              {filled && <Ionicons name="checkmark" size={11} color="#fff" />}
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ── Blank partner-proof card ── premium placeholder shown in the SAME fixed slot
// (media + detail card + disabled controls) before the partner has submitted any
// proof, so the layout doesn't jump when their first proof arrives live.
function BlankProofCard({ partnerName, challengeTitle, colors, S, cardWidth }: {
  partnerName: string; challengeTitle: string; colors: FullThemeColors; S: ReturnType<typeof makeStyles>; cardWidth: number;
}) {
  return (
    // Break out of the ScrollView's 24px padding so the card column can be centered at 91%.
    <View style={{ marginHorizontal: -24, alignItems: "center" }}>
      <View style={{ width: cardWidth }}>
        {/* Photo placeholder — the exact focal portrait dimensions of a real proof */}
        <View style={S.photoArea}>
          <View style={[S.photoCard, { backgroundColor: colors.border + "22", borderColor: colors.border + "40", borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }]}>
            <Ionicons name="image-outline" size={40} color={colors.mutedForeground + "66"} />
            <Text style={[S.blankTitle, { color: colors.foreground }]}>{`Waiting for ${partnerName}'s workout`}</Text>
            <Text style={[S.blankSub, { color: colors.mutedForeground }]}>Their proof will appear here.</Text>
          </View>
        </View>

        {/* Info card underneath (unchanged) */}
        <View style={[S.infoCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <View style={[S.kicker, { backgroundColor: colors.primary + "16" }]}>
            <Ionicons name="barbell-outline" size={13} color={colors.primary} />
            <Text style={[S.kickerTxt, { color: colors.primary }]}>Fitness Challenge</Text>
          </View>
          <Text style={[S.cardWorkout, { color: colors.foreground }]}>{`Waiting for ${partnerName}`}</Text>
          <Text style={[S.cardChallengeTitle, { color: colors.mutedForeground }]} numberOfLines={1}>{challengeTitle}</Text>

          <View style={[S.cardDivider, { backgroundColor: colors.border + "40" }]} />

          {/* Disabled controls (plain Views — non-interactive until a proof exists) */}
          <View style={S.cardControls}>
            <View style={[S.circleSm, { borderColor: colors.border + "70", opacity: 0.35 }]}><Ionicons name="chevron-back" size={20} color={colors.foreground} /></View>
            <View style={[S.heartSm, { borderColor: colors.border + "70", opacity: 0.35 }]}><Ionicons name="heart-outline" size={22} color={colors.primary} /></View>
            <View style={[S.circleSm, { borderColor: colors.border + "70", opacity: 0.35 }]}><Ionicons name="chevron-forward" size={20} color={colors.foreground} /></View>
          </View>
        </View>
      </View>
    </View>
  );
}

// ── Partner proof carousel ── the screen's FOCUS: partner's latest proof (selfie
// MAIN, surroundings INSET) + a compact detail card (who / when / Memories) with
// prev·heart·next controls. Swipe or arrows move between the partner's proofs; the
// image is tappable to open the full-screen detail. Real-time via useWorkoutProofs.
function PartnerProofCarousel({ proofs, partnerName, partnerPhoto, challengeTitle, target, colors, S, width, cardWidth, savingProofId, onAdd, onOpenProof }: {
  proofs: WorkoutProofRecord[]; partnerName: string; partnerPhoto?: string | null; challengeTitle: string; target: number;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>; width: number; cardWidth: number;
  savingProofId: string | null;
  onAdd: (p: WorkoutProofRecord) => void; onOpenProof: (proofId: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<WorkoutProofRecord>>(null);
  const goTo = (i: number) => {
    if (i < 0 || i >= proofs.length) return;
    listRef.current?.scrollToIndex({ index: i, animated: true });
  };
  // Subtle stacked-card hint that MORE real proofs exist (1–2 peeking layers).
  const stackCount = Math.min(proofs.length - 1, 2);
  return (
    <View style={{ marginBottom: 2 }}>
      <FlatList
        ref={listRef}
        data={proofs}
        keyExtractor={p => p.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -24 }}   // full-bleed inside the padded ScrollView
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={e => {
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          if (i !== index) setIndex(i);
        }}
        // Defensive: if an arrow scrolls to a page not yet laid out, retry once
        // (getItemLayout makes this rare, but this guarantees arrows never throw).
        onScrollToIndexFailed={info => {
          setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, animated: true }), 60);
        }}
        renderItem={({ item: p, index: i }) => {
          const d = tsToDate(p.createdAt);
          const saved  = !!p.memoryId;
          const saving = savingProofId === p.id;
          return (
            <View style={{ width, alignItems: "center" }}>
              <View style={{ width: cardWidth }}>
                {/* PHOTO — the focal portrait card. Subtle stacked layers peek behind
                    it (top-right) ONLY when more real proofs exist. */}
                <View style={S.photoArea}>
                  {stackCount >= 2 && (
                    <View style={[S.stackLayer, { backgroundColor: colors.card, borderColor: colors.border + "45", opacity: 0.5, transform: [{ translateX: 12 }, { translateY: -12 }] }]} />
                  )}
                  {stackCount >= 1 && (
                    <View style={[S.stackLayer, { backgroundColor: colors.card, borderColor: colors.border + "55", opacity: 0.8, transform: [{ translateX: 6 }, { translateY: -6 }] }]} />
                  )}
                  <Pressable
                    style={[S.photoCard, { backgroundColor: colors.border + "22", borderColor: colors.border + "40", borderWidth: 1 }]}
                    onPress={() => onOpenProof(p.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${partnerName}'s workout ${p.workoutNumber}`}
                  >
                    <Image source={{ uri: p.selfieUrl }} style={S.proofMain} resizeMode="cover" />
                    <View style={S.counterPill}><Text style={S.counterTxt}>{`${i + 1} / ${proofs.length}`}</Text></View>
                    <View style={[S.envInsetBR, { borderColor: "#fff" }]}>
                      <Image source={{ uri: p.surroundingsUrl }} style={S.proofInsetImg} resizeMode="cover" />
                    </View>
                  </Pressable>
                </View>

                {/* INFO CARD — unchanged content, its own card below the photo */}
                <View style={[S.infoCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                  <View style={[S.kicker, { backgroundColor: colors.primary + "16" }]}>
                    <Ionicons name="barbell-outline" size={13} color={colors.primary} />
                    <Text style={[S.kickerTxt, { color: colors.primary }]}>Fitness Challenge</Text>
                  </View>
                  <Text style={[S.cardWorkout, { color: colors.foreground }]}>{`Workout ${p.workoutNumber} of ${target}`}</Text>
                  <Text style={[S.cardChallengeTitle, { color: colors.mutedForeground }]} numberOfLines={1}>{challengeTitle}</Text>

                  <View style={[S.cardDivider, { backgroundColor: colors.border + "40" }]} />

                  <View style={S.cardMetaRow}>
                    <View style={[S.cardAvatar, { backgroundColor: colors.primary + "16" }]}>
                      <Avatar uri={partnerPhoto} name={partnerName} textSize={14} textColor={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[S.cardMetaLabel, { color: colors.mutedForeground }]}>Completed by</Text>
                      <Text style={[S.cardMetaValue, { color: colors.foreground }]} numberOfLines={1}>{partnerName}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={[S.cardMetaValueSm, { color: colors.foreground }]}>{fmtCardDate(d)}</Text>
                      <Text style={[S.cardMetaLabel, { color: colors.mutedForeground }]}>{fmtCardTime(d)}</Text>
                    </View>
                  </View>

                  <View style={[S.cardDivider, { backgroundColor: colors.border + "40" }]} />

                  {/* prev · Memories (heart) · next */}
                  <View style={S.cardControls}>
                    <Pressable onPress={() => goTo(i - 1)} disabled={i === 0}
                      style={[S.circleSm, { borderColor: colors.border + "70", opacity: i === 0 ? 0.35 : 1 }]}
                      accessibilityRole="button" accessibilityLabel="Previous proof">
                      <Ionicons name="chevron-back" size={20} color={colors.foreground} />
                    </Pressable>
                    <Pressable onPress={() => onAdd(p)} disabled={saved || saving}
                      style={[S.heartSm, { borderColor: (saved ? colors.primary : colors.border) + (saved ? "" : "70"), backgroundColor: saved ? colors.primary + "14" : "transparent" }]}
                      accessibilityRole="button" accessibilityLabel={saved ? "Added to Our Memories" : "Add to Our Memories"}>
                      {saving ? <ActivityIndicator color={colors.primary} /> : <Ionicons name={saved ? "heart" : "heart-outline"} size={22} color={colors.primary} />}
                    </Pressable>
                    <Pressable onPress={() => goTo(i + 1)} disabled={i === proofs.length - 1}
                      style={[S.circleSm, { borderColor: colors.border + "70", opacity: i === proofs.length - 1 ? 0.35 : 1 }]}
                      accessibilityRole="button" accessibilityLabel="Next proof">
                      <Ionicons name="chevron-forward" size={20} color={colors.foreground} />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          );
        }}
      />
      {proofs.length > 1 && (
        <View style={S.dotsRow}>
          {proofs.map((_, i) => (
            <View key={i} style={[S.dot, { backgroundColor: i === index ? colors.primary : colors.border + "70" }]} />
          ))}
        </View>
      )}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root:     { flex: 1 },
  center:   { flex: 1, alignItems: "center", justifyContent: "center" },
  nav:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  navBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center", paddingHorizontal: 4 },
  iconTile: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  h1:       { fontSize: 23, fontWeight: "900", letterSpacing: -0.4, marginTop: 14 },
  goalLine: { fontSize: 13.5, fontWeight: "600", marginTop: 6 },
  banner:   { borderRadius: 12, borderWidth: 1, paddingVertical: 12, alignItems: "center", marginTop: 18 },
  bannerTxt:{ fontSize: 14, fontWeight: "800" },
  progCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10, marginTop: 14 },
  progTop:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  progName: { flex: 1, fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  progCount:{ fontSize: 15, fontWeight: "900" },
  progTrack:{ height: 8, borderRadius: 4, overflow: "hidden" },
  progFill: { height: "100%", borderRadius: 4 },
  streakDotsRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  streakDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  errorTxt: { fontSize: 13, fontWeight: "600", marginTop: 14 },
  hint:     { fontSize: 12.5, fontWeight: "500", textAlign: "center", marginTop: 12 },
  primaryWrap: { borderRadius: 16, overflow: "hidden", marginTop: 22 },
  primary:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  doneChip: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, borderWidth: 1, paddingVertical: 14, marginTop: 22 },
  doneChipTxt: { fontSize: 14, fontWeight: "800" },
  secondaryBtn: { borderRadius: 16, borderWidth: 1.5, paddingVertical: 15, alignItems: "center", marginTop: 12 },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  cameraOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 50, elevation: 50, backgroundColor: "#000" },
  previewOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 70, elevation: 70 },
  processingOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 60, elevation: 60, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", gap: 14 },
  processingTxt: { color: "#fff", fontSize: 14, fontWeight: "700" },
  // ── Proof review ──
  reviewLead: { fontSize: 15, fontWeight: "800", marginBottom: 14 },
  proofFrame: { width: "100%", aspectRatio: 3 / 4, borderRadius: 20, overflow: "hidden", position: "relative", backgroundColor: "#000" },
  proofMain:  { width: "100%", height: "100%" },
  // Environment picture-in-picture inset (selfie is the MAIN image now). Rounded
  // rectangle, light border + subtle shadow, upper-left. Shared by the review
  // screen, the partner carousel, and the completed recap gallery.
  proofInset: { position: "absolute", top: 12, left: 12, width: 126, height: 96, borderRadius: 12, overflow: "hidden", borderWidth: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 5 },
  proofInsetImg: { width: "100%", height: "100%" },
  // ── Partner's Workouts gallery ──
  sectionHeading: { fontSize: 12, fontWeight: "800", letterSpacing: 1, marginBottom: 12 },
  emptyProof:     { fontSize: 14, fontWeight: "600", paddingVertical: 8 },
  proofItem:      { borderRadius: 20, borderWidth: 1, padding: 12, gap: 10, marginBottom: 14 },
  proofLabel:     { fontSize: 15, fontWeight: "800", letterSpacing: -0.2, marginTop: 2 },
  proofDate:      { fontSize: 12.5, fontWeight: "600" },
  memoryBtn:      { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, borderWidth: 1.5, paddingVertical: 12, marginTop: 2 },
  memoryBtnTxt:   { fontSize: 14, fontWeight: "800" },
  // ── Partner proof carousel ── COMPACT landscape card (supporting content, not
  // the focus): a wide 4:3 surroundings photo with a LARGE circular selfie PiP
  // top-left so it's instantly clear who logged the workout.
  carouselFrame:  { width: "100%", aspectRatio: 4 / 3, borderRadius: 22, overflow: "hidden", position: "relative", backgroundColor: "#000", borderWidth: 1 },
  carouselOverlay:{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 30, paddingBottom: 12, gap: 2 },
  carouselName:   { color: "#fff", fontSize: 17, fontWeight: "900", letterSpacing: -0.3 },
  carouselMeta:   { color: "rgba(255,255,255,0.92)", fontSize: 12.5, fontWeight: "700" },
  dotsRow:        { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, marginTop: 12 },
  dot:            { width: 7, height: 7, borderRadius: 4 },
  // ── Active screen: prominent partner proof + compact detail card ──
  activeProofFrame: { width: "100%", aspectRatio: 4 / 5, borderRadius: 24, overflow: "hidden", position: "relative", backgroundColor: "#000" },
  // ── Focal portrait photo card (with peeking stacked layers) + info card below ──
  photoArea:  { width: "100%", marginTop: 14, position: "relative" },
  photoCard:  { width: "100%", aspectRatio: 4 / 5, borderRadius: 24, overflow: "hidden", position: "relative", gap: 6 },
  stackLayer: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 24, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.12, shadowRadius: 6, elevation: 2 },
  infoCard:   { width: "100%", borderRadius: 20, borderWidth: 1, padding: 14, marginTop: 13 },
  counterPill:    { position: "absolute", top: 14, left: 14, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 5 },
  counterTxt:     { color: "#fff", fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
  envInsetBR:     { position: "absolute", right: 14, bottom: 14, width: 116, height: 88, borderRadius: 12, overflow: "hidden", borderWidth: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 6 },
  activeCard:     { borderRadius: 20, borderWidth: 1, padding: 18, marginTop: 14 },
  kicker:         { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 11, paddingVertical: 6, borderRadius: 11 },
  kickerTxt:      { fontSize: 12.5, fontWeight: "800" },
  cardWorkout:    { fontSize: 21, fontWeight: "900", letterSpacing: -0.4, marginTop: 10 },
  cardChallengeTitle: { fontSize: 13, fontWeight: "600", marginTop: 3 },
  cardDivider:    { height: 1, marginVertical: 11 },
  cardMetaRow:    { flexDirection: "row", alignItems: "center", gap: 12 },
  cardAvatar:     { width: 40, height: 40, borderRadius: 20, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  cardMetaLabel:  { fontSize: 12, fontWeight: "600" },
  cardMetaValue:  { fontSize: 15.5, fontWeight: "800", letterSpacing: -0.2, marginTop: 1 },
  cardMetaValueSm:{ fontSize: 13.5, fontWeight: "800", letterSpacing: -0.2 },
  cardControls:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  circleSm:       { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  heartSm:        { width: 54, height: 54, borderRadius: 27, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  blankMedia:     { alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 24, borderWidth: 1 },
  blankTitle:     { fontSize: 15, fontWeight: "800", textAlign: "center", marginTop: 4, letterSpacing: -0.2 },
  blankSub:       { fontSize: 12.5, fontWeight: "500", textAlign: "center" },
});

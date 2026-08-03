import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Modal, Alert, Animated, ActivityIndicator, Linking, Share } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NAV_CLEARANCE } from "../../constants/navigation";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useUser } from "../../context/UserContext";
import { useTheme } from "../../context/ThemeContext";
import { LEGAL_URLS } from "../../constants/legal";
import { useStreak } from "../../context/StreakContext";
import { useGoals } from "../../context/GoalsContext";
import { useChallenges } from "../../context/ChallengesContext";
import { useUsScore, getTier } from "../../context/UsScoreContext";
import { usePlannedDates } from "../../context/PlannedDatesContext";
import Avatar from "../../components/Avatar";
import { FullscreenPhotoViewer } from "../../components/FullscreenPhotoViewer";
import { ThemeColors } from "../../constants/Themes";
import { makeCoupleId, uploadProfilePhotoToStorage, writePartnerRecord, updateUserPhotoUrl } from "../../lib/pairingService";
import { ACHIEVEMENTS, isEarned, computeEarnedBadgeIds, Badge, AchievementStats } from "../../constants/achievements";
import { usePlayTogetherStats, useFavoriteGame } from "../../lib/playTogetherStatsService";
import { PLAY_GAME_META } from "../../lib/playTogetherGames";

const SEEN_BADGES_KEY = "usplus_seen_badges_v1";

// ── Date helpers ──────────────────────────────────────────────────────────────

function parseRelDate(s: string): Date | null {
  const months = [
    "january","february","march","april","may","june",
    "july","august","september","october","november","december",
  ];
  const parts = s.trim().split(/[\s,]+/);
  if (parts.length >= 2) {
    const mIdx = months.indexOf(parts[0].toLowerCase());
    const yr   = parseInt(parts[parts.length - 1]);
    if (mIdx >= 0 && !isNaN(yr) && yr > 1900 && yr <= new Date().getFullYear())
      return new Date(yr, mIdx, 1);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function getRelDuration(s: string): string {
  const d = parseRelDate(s);
  if (!d) return s;
  const now         = new Date();
  const totalMonths = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
  if (totalMonths < 1) return "< 1 month";
  const yrs = Math.floor(totalMonths / 12);
  const mo  = totalMonths % 12;
  if (yrs > 0 && mo > 0) return `${yrs} yr ${mo} mo`;
  if (yrs > 0) return `${yrs} yr${yrs > 1 ? "s" : ""}`;
  return `${mo} mo`;
}

// ── Dynamic status helper ─────────────────────────────────────────────────────
// Picks the single most relevant status to surface under the hero streak badge.

type DynamicStatus = { emoji: string; text: string };

function getDynamicStatus(opts: {
  activeChallenges: number;
  completedChallenges: { completedAt?: string }[];
  activeGoals: number;
  streak: number;
}): DynamicStatus {
  // Recent challenge win (within 48 h)
  const recent = opts.completedChallenges
    .filter(c => c.completedAt)
    .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime())[0];
  if (recent?.completedAt) {
    const hoursAgo = (Date.now() - new Date(recent.completedAt).getTime()) / 3_600_000;
    if (hoursAgo < 48) return { emoji: "🏆", text: "New Achievement Unlocked!" };
  }
  if (opts.activeChallenges > 0) {
    return {
      emoji: "🏆",
      text: `${opts.activeChallenges} Active Challenge${opts.activeChallenges !== 1 ? "s" : ""}`,
    };
  }
  if (opts.activeGoals > 0) {
    return {
      emoji: "🎯",
      text: `${opts.activeGoals} Active Goal${opts.activeGoals !== 1 ? "s" : ""}`,
    };
  }
  if (opts.streak >= 14) {
    return { emoji: "🔥", text: `${opts.streak} Day Streak — You're on fire!` };
  }
  return { emoji: "❤️", text: "Building something beautiful together" };
}

// ── Settings rows ─────────────────────────────────────────────────────────────

type SettingsRow = {
  icon:  keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  sub?:  string;
  onPress: () => void;
};

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function UsScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { user, partner, mode, updateUser, unpair, hasRealAccount, signOutOfAccount } = useUser();
  const { streak } = useStreak();
  const { goals }  = useGoals();
  const { completedChallenges, activeChallenges } = useChallenges();
  const { score }  = useUsScore();
  const { completedDates } = usePlannedDates();

  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [viewerPhoto, setViewerPhoto] = useState<{ uri: string | null | undefined; name: string } | null>(null);
  const photoFade = useRef(new Animated.Value(1)).current;

  // ── Unpair flow — moved in from the removed side drawer ───────────────────
  const [showUnpairConfirm, setShowUnpairConfirm] = useState(false);
  const [showUnpairSuccess, setShowUnpairSuccess] = useState(false);
  const [isUnpairing,       setIsUnpairing]       = useState(false);

  const handleConfirmUnpair = async () => {
    setIsUnpairing(true);
    setShowUnpairConfirm(false);
    try {
      await unpair();
    } catch {
      // unpair() already clears local state even if the Firestore write is
      // still pending — the next pair attempt overwrites any stale remote
      // state, so it's safe to still show success here.
    } finally {
      setIsUnpairing(false);
      setShowUnpairSuccess(true);
    }
  };

  const shareInviteCode = () => {
    if (!user?.inviteCode) return;
    Share.share({ message: `Join me on Us+! Use my invite code to pair up: ${user.inviteCode}` }).catch(() => {});
  };

  const S = useMemo(() => makeStyles(colors), [colors]);

  // ── Own profile photo: pick / upload / remove ──────────────────────────────
  // Storage + Firestore write pattern matches lib/pairingService.ts exactly —
  // writePartnerRecord is the single source of truth the existing realtime
  // listener in UserContext already watches, so once paired this local write
  // is all that's needed for both devices (including this one) to update.
  const myCoupleId = user?.inviteCode && partner?.inviteCode
    ? makeCoupleId(user.inviteCode, partner.inviteCode)
    : null;

  // Play Together's silent background stats (Games Played, Favorite Game,
  // etc.) — solo players still get a coupleId (their own code), same
  // fallback GameSessionContext uses when starting a session.
  const playStatsCoupleId = user?.inviteCode ? (myCoupleId ?? user.inviteCode) : null;
  const { stats: playStats } = usePlayTogetherStats(playStatsCoupleId);
  const favoriteGame = useFavoriteGame(playStats.perGameCounts);

  const ensurePhotoPermission = async (kind: "camera" | "library"): Promise<boolean> => {
    const { status } = kind === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status === "granted") return true;
    Alert.alert(
      "Permission Needed",
      kind === "camera"
        ? "Camera access is required to take a photo."
        : "Photo library access is required to choose a photo.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings() },
      ],
    );
    return false;
  };

  const handlePickedPhoto = async (rawUri: string) => {
    if (!user?.inviteCode) return;
    setUploadingPhoto(true);
    try {
      const resized = await ImageManipulator.manipulateAsync(
        rawUri, [{ resize: { width: 600, height: 600 } }],
        { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG },
      );
      const url = await uploadProfilePhotoToStorage(user.inviteCode, myCoupleId, resized.uri);
      await updateUserPhotoUrl(user.inviteCode, url);
      if (myCoupleId) {
        await writePartnerRecord(myCoupleId, user.inviteCode, user.name ?? "You", url);
      } else {
        // Solo (unpaired): no partners listener exists yet to sync this back,
        // so update local state directly with a cache-busting query param.
        updateUser({ profilePicture: `${url}&v=${Date.now()}` });
      }
      photoFade.setValue(0);
      Animated.timing(photoFade, { toValue: 1, duration: 280, useNativeDriver: true }).start();
    } catch {
      Alert.alert("Upload Failed", "Something went wrong uploading your photo. Please try again.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const pickCameraPhoto = async () => {
    if (!(await ensurePhotoPermission("camera"))) return;
    const r = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (!r.canceled) await handlePickedPhoto(r.assets[0].uri);
  };

  const pickLibraryPhoto = async () => {
    if (!(await ensurePhotoPermission("library"))) return;
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images" as any, allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (!r.canceled) await handlePickedPhoto(r.assets[0].uri);
  };

  const removeOwnPhoto = () => {
    Alert.alert("Remove Photo?", "This will remove your profile photo.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove", style: "destructive",
        onPress: async () => {
          updateUser({ profilePicture: undefined });
          if (user?.inviteCode) {
            await updateUserPhotoUrl(user.inviteCode, "").catch(() => {});
            if (myCoupleId) await writePartnerRecord(myCoupleId, user.inviteCode, user.name ?? "You", null).catch(() => {});
          }
        },
      },
    ]);
  };

  const openOwnPhotoSheet = () => {
    const hasPhoto = !!user?.profilePicture;
    Alert.alert(
      "Profile Photo", undefined,
      [
        { text: "📷 Take Photo", onPress: pickCameraPhoto },
        { text: "🖼️ Choose From Library", onPress: pickLibraryPhoto },
        ...(hasPhoto ? [{ text: "👁️ View Photo", onPress: () => setViewerPhoto({ uri: user?.profilePicture, name: user?.name ?? "You" }) }] : []),
        ...(hasPhoto ? [{ text: "🗑️ Remove Photo", onPress: removeOwnPhoto, style: "destructive" as const }] : []),
        { text: "Cancel", style: "cancel" as const },
      ],
    );
  };

  const goalsCompleted      = goals.filter(g => g.progress >= 100).length;
  const activeGoalsCount    = goals.filter(g => g.progress < 100).length;
  const challengesCompleted = completedChallenges.length;
  // Actual wins — distinct from challengesCompleted, which counts every
  // completed challenge regardless of outcome (a prior mislabeling: "Wins"
  // and "Win %" below were computed from completion count, not real wins).
  const challengesWonCount  = completedChallenges.filter(c => c.winnerId === user?.inviteCode).length;
  const verseDuelsCompleted = completedChallenges.filter(c => c.gameType === "verse").length;
  const triviaCompleted     = completedChallenges.filter(c => c.gameType === "trivia").length;
  const choreRacesWon       = completedChallenges.filter(c => c.gameType === "chore" && c.winnerId === user?.inviteCode).length;
  const datesCompletedCount = completedDates.length;
  const tier                = getTier(score);

  const relDuration = user?.relationshipStartDate
    ? getRelDuration(user.relationshipStartDate)
    : null;

  const daysTogether: number | null = useMemo(() => {
    if (!user?.relationshipStartDate) return null;
    const d = parseRelDate(user.relationshipStartDate);
    if (!d) return null;
    return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));
  }, [user?.relationshipStartDate]);

  const dynamicStatus = useMemo(() => getDynamicStatus({
    activeChallenges: activeChallenges.length,
    completedChallenges,
    activeGoals: activeGoalsCount,
    streak: streak.personal,
  }), [activeChallenges.length, completedChallenges, activeGoalsCount, streak.personal]);

  // Achievements badge data — computed from the centralized definitions in
  // constants/achievements.ts so every screen (and the new-badge toast below)
  // shares one source of truth for what's earned.
  const achievementStats: AchievementStats = useMemo(() => ({
    streakPersonal:      streak.personal,
    goalsCompleted,
    challengesWonCount,
    datesCompletedCount,
    verseDuelsCompleted,
    triviaCompleted,
    choreRacesWon,
  }), [streak.personal, goalsCompleted, challengesWonCount, datesCompletedCount, verseDuelsCompleted, triviaCompleted, choreRacesWon]);

  const badges = useMemo(() => ACHIEVEMENTS.map(b => ({ ...b, earned: isEarned(b.id, achievementStats) })), [achievementStats]);
  const earnedBadgeIds = useMemo(() => computeEarnedBadgeIds(achievementStats), [achievementStats]);
  const earnedCount = badges.filter(b => b.earned).length;

  const totalChallenges = challengesCompleted + activeChallenges.length;
  const winPct = totalChallenges > 0 ? Math.round((challengesWonCount / totalChallenges) * 100) : null;

  // ── New badge unlocked toast ──────────────────────────────────────────────
  // Every stat this depends on (streak, goals, challenges, dates) loads from
  // Firestore independently and asynchronously, so earnedBadgeIds can jump
  // from empty to its real value more than once right after mount. Detecting
  // "new" badges before things settle would wrongly toast for badges the
  // user already had. A short settle window avoids that false-positive.
  const [newBadgeToast, setNewBadgeToast] = useState<Badge | null>(null);
  const badgeToastAnim = useRef(new Animated.Value(0)).current;
  const [badgeCheckReady, setBadgeCheckReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setBadgeCheckReady(true), 2500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!badgeCheckReady) return;
    (async () => {
      const raw = await AsyncStorage.getItem(SEEN_BADGES_KEY);
      const seen: string[] = raw ? JSON.parse(raw) : [];
      const seenSet = new Set(seen);
      const newlyEarned = earnedBadgeIds.filter(id => !seenSet.has(id));
      if (newlyEarned.length > 0) {
        const badge = ACHIEVEMENTS.find(b => b.id === newlyEarned[0]);
        if (badge) {
          setNewBadgeToast(badge);
          badgeToastAnim.setValue(0);
          Animated.sequence([
            Animated.spring(badgeToastAnim, { toValue: 1, useNativeDriver: true, damping: 14, stiffness: 180 }),
            Animated.delay(2600),
            Animated.timing(badgeToastAnim, { toValue: 0, duration: 320, useNativeDriver: true }),
          ]).start(() => setNewBadgeToast(null));
        }
        await AsyncStorage.setItem(SEEN_BADGES_KEY, JSON.stringify([...seenSet, ...earnedBadgeIds])).catch(() => {});
      }
    })();
  }, [badgeCheckReady, earnedBadgeIds]);

  // ── Settings rows ─────────────────────────────────────────────────────────

  // Sign-out ends the Firebase session and returns this device to the Welcome
  // screen. Nothing is deleted on the server (the account and all data remain) —
  // but this device is signed out and its local session is cleared, so the app
  // reopens on Welcome. See UserContext.signOutOfAccount.
  const handleSignOut = () => {
    Alert.alert(
      "Sign Out",
      "You'll be signed out on this device and returned to the start. Your account and data aren't deleted — you can sign back in anytime.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out", style: "destructive",
          onPress: async () => {
            const result = await signOutOfAccount();
            if (!result.ok) Alert.alert("Couldn't Sign Out", result.error ?? "Please try again.");
          },
        },
      ],
    );
  };

  // Account creation/sign-in is entirely optional — the app never requires
  // either to reach Home. These just open the real Firebase email/password
  // screens (app/create-account.tsx, app/sign-in.tsx) so progress can
  // optionally be backed by a real account later. Once signed in, this
  // section swaps to a single Sign Out row instead.
  // Delete Account is available regardless of whether a real account exists —
  // anonymous/test sessions can be deleted too. Pushes to the dedicated screen.
  const deleteAccountRow: SettingsRow = {
    icon: "trash-outline", color: "#EF4444",
    label: "Delete Account",
    sub: "Permanently delete your account and data",
    onPress: () => (router as any).push("/delete-account"),
  };

  const accountSettingsRows: SettingsRow[] = hasRealAccount ? [
    {
      icon: "log-out-outline", color: "#EF4444",
      label: "Sign Out",
      sub: "End your signed-in session",
      onPress: handleSignOut,
    },
    deleteAccountRow,
  ] : [
    {
      icon: "person-circle-outline", color: "#6366F1",
      label: "Create an account",
      sub: "Save your progress with an email and password",
      onPress: () => (router as any).push("/create-account"),
    },
    {
      icon: "log-in-outline", color: "#6366F1",
      label: "Sign in",
      sub: "Already have an account?",
      onPress: () => (router as any).push("/sign-in"),
    },
    deleteAccountRow,
  ];

  const coupleSettingsRows: SettingsRow[] = [
    {
      icon: "person-outline", color: colors.primary,
      label: "Partner Profile",
      sub: partner?.name ?? undefined,
      onPress: () => (router as any).push("/partner"),
    },
    {
      icon: "link-outline", color: "#06B6D4",
      label: mode === "paired" ? "Manage Pairing" : "Connect with your partner",
      sub: mode === "paired" ? "View or change your partner connection" : "Generate a code or enter your partner's",
      onPress: () => (router as any).push("/pairing-screen"),
    },
    {
      icon: "heart-circle-outline", color: colors.primary,
      label: "Relationship Since",
      sub: daysTogether !== null ? `${daysTogether.toLocaleString()} days together` : undefined,
      onPress: () => (router as any).push("/partner"),
    },
    {
      icon: "person-add-outline", color: "#22C55E",
      label: "View pairing code",
      sub: user?.inviteCode ?? undefined,
      onPress: shareInviteCode,
    },
    ...(mode === "paired" ? [{
      icon: "log-out-outline" as const, color: "#EF4444",
      label: "Unpair",
      sub: "Remove your current partner connection",
      onPress: () => setShowUnpairConfirm(true),
    }] : []),
  ];

  const appSettingsRows: SettingsRow[] = [
    {
      icon: "notifications-outline", color: "#F59E0B",
      label: "Notifications",
      sub: "Reminders, alerts & daily prompts",
      onPress: () => (router as any).push("/notifications"),
    },
    {
      icon: "color-palette-outline", color: colors.purple,
      label: "Appearance",
      sub: "Theme, dark mode & colors",
      onPress: () => (router as any).push("/appearance"),
    },
    {
      icon: "lock-closed-outline", color: colors.mutedForeground,
      label: "Privacy & Security",
      onPress: () => Linking.openURL(LEGAL_URLS.privacy).catch(() => {}),
    },
    {
      icon: "help-circle-outline", color: "#3B82F6",
      label: "Help & Support",
      sub: "FAQ, contact & how-to guides",
      onPress: () => (router as any).push("/support"),
    },
    {
      icon: "chatbubble-outline", color: colors.accent,
      label: "Beta Feedback",
      sub: "Report bugs or share suggestions",
      onPress: () => (router as any).push("/request-feature"),
    },
  ];

  return (
    <>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <View style={[S.header, { paddingTop: insets.top + 16 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Text style={S.title}>Us</Text>
        </View>
      </View>

      <View style={S.content}>

        {/* ── ❤️ Hero Couple Card ───────────────────────────────────────────── */}
        {mode === "paired" && partner ? (
          <LinearGradient
            colors={[colors.primary, colors.purple]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={S.coupleCard}
          >
            <View style={S.overlapRow}>
              <Pressable
                onPress={openOwnPhotoSheet}
                onLongPress={openOwnPhotoSheet}
                style={[S.avatarOverlap, S.avatarMine]}
              >
                <Animated.View style={{ width: "100%", height: "100%", opacity: photoFade }}>
                  <Avatar uri={user?.profilePicture} name={user?.name ?? "You"} textSize={22} />
                </Animated.View>
                {uploadingPhoto && (
                  <View style={S.avatarUploadOverlay}>
                    <ActivityIndicator color="#fff" size="small" />
                  </View>
                )}
                <View style={S.editBadge}>
                  <Ionicons name="camera" size={11} color="#fff" />
                </View>
              </Pressable>

              {/* Decorative only — never a button. Just marks the overlap as "us". */}
              <View style={S.heartOverlapBadge} pointerEvents="none">
                <Ionicons name="heart" size={13} color={colors.primary} />
              </View>

              <Pressable
                onPress={() => setViewerPhoto({ uri: partner.profilePicture, name: partner.name })}
                style={[S.avatarOverlap, S.avatarPartner]}
              >
                <Avatar uri={partner.profilePicture} name={partner.name} textSize={22} />
              </Pressable>
            </View>
            <Text style={S.coupleName}>{user?.name ?? "You"} & {partner.name}</Text>
            {relDuration && (
              <Text style={S.coupleTagline}>{relDuration} together</Text>
            )}
            <View style={S.streakBadge}>
              <Ionicons name="flame" size={14} color={colors.gold} />
              <Text style={S.streakText}>
                {streak.personal} Day{streak.personal !== 1 ? "s" : ""} Streak
              </Text>
            </View>
            {/* Dynamic relationship status — one at a time, rotated by priority */}
            <View style={S.dynamicStatusPill}>
              <Text style={S.dynamicStatusText}>
                {dynamicStatus.emoji}{"  "}{dynamicStatus.text}
              </Text>
            </View>
          </LinearGradient>
        ) : (
          <LinearGradient
            colors={[colors.secondary, colors.primary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={S.coupleCard}
          >
            <Pressable
              onPress={openOwnPhotoSheet}
              onLongPress={openOwnPhotoSheet}
              style={[S.avatarOverlap, { width: 72, height: 72, borderRadius: 36 }]}
            >
              <Animated.View style={{ width: "100%", height: "100%", opacity: photoFade }}>
                <Avatar uri={user?.profilePicture} name={user?.name ?? "You"} textSize={28} />
              </Animated.View>
              {uploadingPhoto && (
                <View style={S.avatarUploadOverlay}>
                  <ActivityIndicator color="#fff" size="small" />
                </View>
              )}
              <View style={S.editBadge}>
                <Ionicons name="camera" size={11} color="#fff" />
              </View>
            </Pressable>
            <Text style={S.coupleName}>{user?.name ?? "You"}</Text>
            <Text style={S.coupleTagline}>Solo Mode — invite a partner to unlock Us+</Text>
            <View style={S.streakBadge}>
              <Ionicons name="star" size={14} color={colors.gold} />
              <Text style={S.streakText}>{streak.personal} Day Streak</Text>
            </View>
          </LinearGradient>
        )}

        {/* ── 📊 Relationship Stats — Us+ Score & Achievements only ────────── */}
        <View style={S.statsCard}>
          <View style={S.statsGrid}>
            <Pressable style={S.stat} onPress={() => (router as any).push("/usplus-score")}>
              <Text style={{ fontSize: 22 }}>{tier.emoji}</Text>
              <Text style={[S.statValue, { color: tier.color }]}>{score}</Text>
              <Text style={S.statLabel}>Us+ Score</Text>
            </Pressable>

            <View style={S.statDivider} />

            <Pressable style={S.stat} onPress={() => setShowAchievementsModal(true)}>
              <Ionicons name="trophy" size={22} color={colors.accent} />
              <Text style={S.statValue}>{earnedCount}</Text>
              <Text style={S.statLabel}>Achievements</Text>
            </Pressable>
          </View>
        </View>

        {/* ── 🎮 Play Together — silent background stats, never shown mid-game ── */}
        {playStats.gamesPlayed > 0 && (
          <View style={S.statsCard}>
            <Text style={S.playStatsTitle}>Play Together</Text>
            <View style={S.playStatsGrid}>
              <View style={S.playStat}>
                <Text style={S.statValue}>{playStats.gamesPlayed}</Text>
                <Text style={S.statLabel}>Games Played</Text>
              </View>
              <View style={S.playStat}>
                <Text style={S.statValue}>{playStats.questionsAnsweredTogether}</Text>
                <Text style={S.statLabel}>Questions Answered</Text>
              </View>
              {favoriteGame && (
                <View style={S.playStat}>
                  <Text style={{ fontSize: 20 }}>{PLAY_GAME_META[favoriteGame].emoji}</Text>
                  <Text style={S.statLabel}>Favorite Game</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* ── ❤️ Our Journey ────────────────────────────────────────────────── */}
        <Text style={S.groupLabel}>❤️  Our Journey</Text>

        <Pressable style={S.linkCard} onPress={() => router.push("/memories")}>
          <View style={[S.linkIcon, { backgroundColor: colors.purpleTint }]}>
            <Ionicons name="images-outline" size={20} color={colors.purple} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.linkTitle}>Memories</Text>
            <Text style={S.linkSub}>Photos, milestones & relationship history</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
        </Pressable>

        <Pressable style={S.linkCard} onPress={() => router.push("/calendar")}>
          <View style={[S.linkIcon, { backgroundColor: "#06B6D418" }]}>
            <Ionicons name="calendar-outline" size={20} color="#06B6D4" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.linkTitle}>Shared Calendar</Text>
            <Text style={S.linkSub}>Anniversaries, events & important dates</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
        </Pressable>

        <Pressable style={S.linkCard} onPress={() => router.push("/date-preferences")}>
          <View style={[S.linkIcon, { backgroundColor: colors.primary + "18" }]}>
            <Ionicons name="heart-circle-outline" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.linkTitle}>Date Preferences</Text>
            <Text style={S.linkSub}>Favorites, budget & mood we tailor date ideas to</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
        </Pressable>

        <Pressable style={S.linkCard} onPress={() => router.push("/weekly-connection-settings")}>
          <View style={[S.linkIcon, { backgroundColor: "#FF6B5B18" }]}>
            <Ionicons name="calendar-outline" size={20} color="#FF6B5B" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.linkTitle}>Weekly Connection</Text>
            <Text style={S.linkSub}>The day & time for your weekly ritual together</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
        </Pressable>

        <Pressable style={S.linkCard} onPress={() => setShowAchievementsModal(true)}>
          <View style={[S.linkIcon, { backgroundColor: "#F59E0B18" }]}>
            <Ionicons name="trophy-outline" size={20} color="#F59E0B" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.linkTitle}>Achievements</Text>
            <Text style={[S.linkSub, earnedCount > 0 ? { color: "#F59E0B" } : {}]}>
              {earnedCount > 0
                ? `${earnedCount} badge${earnedCount !== 1 ? "s" : ""} earned · ${badges.length - earnedCount} to unlock`
                : "Milestones, badges & relationship history"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
        </Pressable>

        {/* ── 👤 Account ───────────────────────────────────────────────────── */}
        <Text style={[S.groupLabel, { marginTop: 4 }]}>👤  Account</Text>

        <View style={S.settingsCard}>
          {accountSettingsRows.map((row, i) => (
            <React.Fragment key={row.label}>
              <Pressable style={S.settingsRow} onPress={row.onPress}>
                <View style={[S.settingsIcon, { backgroundColor: row.color + "18" }]}>
                  <Ionicons name={row.icon} size={17} color={row.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.settingsLabel}>{row.label}</Text>
                  {row.sub && <Text style={S.settingsSub}>{row.sub}</Text>}
                </View>
                <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground + "80"} />
              </Pressable>
              {i < accountSettingsRows.length - 1 && (
                <View style={[S.settingsDivider, { backgroundColor: colors.border + "40" }]} />
              )}
            </React.Fragment>
          ))}
        </View>

        {/* ── ⚙️ Couple Settings ────────────────────────────────────────────── */}
        <Text style={[S.groupLabel, { marginTop: 4 }]}>⚙️  Couple Settings</Text>

        <View style={S.settingsCard}>
          {coupleSettingsRows.map((row, i) => (
            <React.Fragment key={row.label}>
              <Pressable style={S.settingsRow} onPress={row.onPress}>
                <View style={[S.settingsIcon, { backgroundColor: row.color + "18" }]}>
                  <Ionicons name={row.icon} size={17} color={row.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.settingsLabel}>{row.label}</Text>
                  {row.sub && <Text style={S.settingsSub}>{row.sub}</Text>}
                </View>
                <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground + "80"} />
              </Pressable>
              {i < coupleSettingsRows.length - 1 && (
                <View style={[S.settingsDivider, { backgroundColor: colors.border + "40" }]} />
              )}
            </React.Fragment>
          ))}
        </View>

        {/* ── 📱 App ───────────────────────────────────────────────────────── */}
        <Text style={[S.groupLabel, { marginTop: 4 }]}>📱  App</Text>

        <View style={S.settingsCard}>
          {appSettingsRows.map((row, i) => (
            <React.Fragment key={row.label}>
              <Pressable style={S.settingsRow} onPress={row.onPress}>
                <View style={[S.settingsIcon, { backgroundColor: row.color + "18" }]}>
                  <Ionicons name={row.icon} size={17} color={row.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.settingsLabel}>{row.label}</Text>
                  {row.sub && <Text style={S.settingsSub}>{row.sub}</Text>}
                </View>
                <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground + "80"} />
              </Pressable>
              {i < appSettingsRows.length - 1 && (
                <View style={[S.settingsDivider, { backgroundColor: colors.border + "40" }]} />
              )}
            </React.Fragment>
          ))}
        </View>

        {/* Brand tagline */}
        <Text style={S.tagline}>Not Me. Not You. Us.</Text>
        <Text style={[S.tagline, { fontSize: 11, marginTop: 4, color: colors.mutedForeground + "AA" }]}>
          Us+ Beta  ·  Version 0.9
        </Text>
      </View>

      {/* ── Achievements Modal ─────────────────────────────────────────────── */}
      <Modal visible={showAchievementsModal} animationType="slide" transparent onRequestClose={() => setShowAchievementsModal(false)}>
        <Pressable style={S.modalOverlay} onPress={() => setShowAchievementsModal(false)}>
          <Pressable style={[S.modalSheet, { maxHeight: "88%" }]} onPress={e => e.stopPropagation()}>
            <View style={S.modalHandle} />
            <Text style={[S.modalTitle, { marginBottom: 20 }]}>Achievements</Text>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32, gap: 20 }}>

              {/* Stats row */}
              <View style={{ flexDirection: "row", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: colors.border + "50" }}>
                {[
                  { label: "Wins",       value: String(challengesWonCount),                               color: colors.accent },
                  { label: "Win %",      value: winPct !== null ? `${winPct}%` : "—",                    color: colors.primary },
                  { label: "Best Streak",value: `${streak.personalBest}d`,                               color: colors.gold ?? "#F59E0B" },
                  { label: "Goals Done", value: String(goalsCompleted),                                   color: "#22C55E" },
                ].map((stat, i, arr) => (
                  <React.Fragment key={stat.label}>
                    <View style={{ flex: 1, alignItems: "center", paddingVertical: 14, backgroundColor: colors.card }}>
                      <Text style={{ fontSize: 20, fontWeight: "900", color: stat.color, letterSpacing: -0.5 }}>{stat.value}</Text>
                      <Text style={{ fontSize: 9, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 2 }}>{stat.label}</Text>
                    </View>
                    {i < arr.length - 1 && <View style={{ width: 1, backgroundColor: colors.border + "50" }} />}
                  </React.Fragment>
                ))}
              </View>

              {/* Milestones */}
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: "800", color: colors.mutedForeground, letterSpacing: 1, textTransform: "uppercase" }}>Milestones</Text>
                {[
                  { label: "Completed Challenges", value: `${challengesCompleted}`,                              icon: "trophy-outline" as const,  color: colors.accent },
                  { label: "Dates Completed",       value: `${datesCompletedCount}`,                             icon: "heart-outline" as const,   color: colors.primary },
                  { label: "Goals Completed",       value: `${goalsCompleted}`,                                  icon: "flag-outline" as const,    color: "#22C55E" },
                  { label: "Current Streak",        value: `${streak.personal} day${streak.personal !== 1 ? "s" : ""}`, icon: "flame" as const, color: colors.gold ?? "#F59E0B" },
                  { label: "Personal Best Streak",  value: `${streak.personalBest} day${streak.personalBest !== 1 ? "s" : ""}`, icon: "star-outline" as const, color: colors.accent },
                ].map((row, i, arr) => (
                  <View key={row.label} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, borderBottomWidth: i < arr.length - 1 ? 1 : 0, borderBottomColor: colors.border + "40" }}>
                    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: row.color + "18", alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name={row.icon} size={16} color={row.color} />
                    </View>
                    <Text style={{ flex: 1, fontSize: 14, color: colors.mutedForeground }}>{row.label}</Text>
                    <Text style={{ fontSize: 14, fontWeight: "700", color: colors.foreground }}>{row.value}</Text>
                  </View>
                ))}
              </View>

              {/* Badges */}
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={{ fontSize: 11, fontWeight: "800", color: colors.mutedForeground, letterSpacing: 1, textTransform: "uppercase" }}>Badges</Text>
                  <View style={{ backgroundColor: colors.primary + "18", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: "800", color: colors.primary }}>{earnedCount}/{badges.length}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {badges.map(b => (
                    <View key={b.label} style={{ width: "22%", alignItems: "center", gap: 6, opacity: b.earned ? 1 : 0.35 }}>
                      <View style={[
                        { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
                        b.earned
                          ? { backgroundColor: colors.primary + "18", borderColor: colors.primary + "30" }
                          : { backgroundColor: colors.card, borderColor: colors.border + "60" },
                      ]}>
                        <Text style={{ fontSize: 22 }}>{b.emoji}</Text>
                      </View>
                      <Text style={{ fontSize: 10, fontWeight: "700", color: b.earned ? colors.foreground : colors.mutedForeground, textAlign: "center", lineHeight: 13 }}>{b.label}</Text>
                      <Text style={{ fontSize: 9, color: colors.mutedForeground, textAlign: "center", lineHeight: 12 }}>{b.desc}</Text>
                    </View>
                  ))}
                </View>
              </View>

            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

    </ScrollView>

    {/* ── Fullscreen Photo Viewer (own or partner's photo) ─────────────────── */}
    <FullscreenPhotoViewer
      visible={!!viewerPhoto}
      uri={viewerPhoto?.uri}
      name={viewerPhoto?.name ?? "?"}
      onClose={() => setViewerPhoto(null)}
    />

    {/* ── Unpair confirmation — moved in from the removed side drawer ─────── */}
    <Modal visible={showUnpairConfirm} animationType="fade" transparent onRequestClose={() => setShowUnpairConfirm(false)}>
      <Pressable style={S.modalOverlay} onPress={() => setShowUnpairConfirm(false)}>
        <Pressable style={[S.modalSheet, { paddingBottom: insets.bottom + 24 }]} onPress={e => e.stopPropagation()}>
          <View style={S.modalHandle} />
          <Text style={[S.modalTitle, { color: colors.foreground }]}>
            Disconnect from {partner?.name ?? "your partner"}?
          </Text>
          <View style={{ gap: 8, marginTop: 4, marginBottom: 22 }}>
            {[
              "You'll both lose access to shared goals, challenges, and calendar events",
              "Your individual progress and account stay intact",
              "You can pair again anytime with a new invite code",
            ].map(line => (
              <View key={line} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
                <Text style={{ color: colors.mutedForeground, fontSize: 13, lineHeight: 19 }}>•</Text>
                <Text style={{ flex: 1, color: colors.mutedForeground, fontSize: 13, lineHeight: 19 }}>{line}</Text>
              </View>
            ))}
          </View>
          <Pressable
            style={{ backgroundColor: "#EF4444", borderRadius: 14, paddingVertical: 15, alignItems: "center" }}
            onPress={handleConfirmUnpair}
            disabled={isUnpairing}
          >
            {isUnpairing
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={{ color: "#fff", fontSize: 15, fontWeight: "800" }}>Disconnect</Text>}
          </Pressable>
          <Pressable style={{ alignItems: "center", paddingVertical: 14 }} onPress={() => setShowUnpairConfirm(false)}>
            <Text style={{ color: colors.mutedForeground, fontSize: 14, fontWeight: "600" }}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>

    {/* ── Unpair success ────────────────────────────────────────────────── */}
    <Modal visible={showUnpairSuccess} animationType="fade" transparent onRequestClose={() => setShowUnpairSuccess(false)}>
      <View style={[S.modalOverlay, { justifyContent: "center" }]}>
        <View style={[S.modalSheet, { borderRadius: 24, paddingBottom: insets.bottom + 24 }]}>
          <View style={{ alignItems: "center", gap: 10, marginBottom: 24 }}>
            <Ionicons name="checkmark-circle" size={40} color="#22C55E" />
            <Text style={[S.modalTitle, { color: colors.foreground, textAlign: "center" }]}>You're now disconnected</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 13, textAlign: "center", lineHeight: 19 }}>
              You can invite a new partner or continue using Us+ solo.
            </Text>
          </View>
          <Pressable
            style={{ backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 15, alignItems: "center", marginBottom: 10 }}
            onPress={() => { setShowUnpairSuccess(false); (router as any).push("/pairing-screen"); }}
          >
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "800" }}>Enter New Partner Code</Text>
          </Pressable>
          <Pressable style={{ alignItems: "center", paddingVertical: 14 }} onPress={() => setShowUnpairSuccess(false)}>
            <Text style={{ color: colors.mutedForeground, fontSize: 14, fontWeight: "600" }}>Continue Solo</Text>
          </Pressable>
        </View>
      </View>
    </Modal>

    {/* ── New Achievement Toast ──────────────────────────────────────────── */}
    {newBadgeToast && (
      <Animated.View
        pointerEvents="none"
        style={[
          S.badgeToast,
          {
            top: insets.top + 12,
            backgroundColor: colors.card,
            borderColor: colors.primary + "40",
            opacity: badgeToastAnim,
            transform: [
              { translateY: badgeToastAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) },
              { scale: badgeToastAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
            ],
          },
        ]}
      >
        <Text style={{ fontSize: 24 }}>{newBadgeToast.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[S.badgeToastTitle, { color: colors.foreground }]}>Achievement Unlocked!</Text>
          <Text style={[S.badgeToastLabel, { color: colors.primary }]}>{newBadgeToast.label}</Text>
        </View>
      </Animated.View>
    )}
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: 24,
      paddingBottom: 20,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: { fontSize: 24, fontWeight: "800", color: c.foreground },
    content: { paddingHorizontal: 24, gap: 12 },

    // ── Couple Banner
    coupleCard: {
      borderRadius: 24, padding: 28,
      alignItems: "center", gap: 12,
      shadowColor: c.primary, shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.25, shadowRadius: 20, elevation: 8,
    },
    // ── Overlapping avatars ("Us", not "Me + You") ──────────────────────────
    overlapRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 76 },
    avatarOverlap: {
      width: 64, height: 64, borderRadius: 32,
      borderWidth: 3, borderColor: "rgba(255,255,255,0.55)",
      overflow: "visible", backgroundColor: "rgba(255,255,255,0.15)",
    },
    avatarMine:    { zIndex: 2 },
    avatarPartner: { zIndex: 1, marginLeft: -22 },
    // Decorative only — sits at the seam where the two avatars overlap. Never a button.
    heartOverlapBadge: {
      position: "absolute", left: "50%", marginLeft: -13, top: (76 - 26) / 2,
      width: 26, height: 26, borderRadius: 13,
      backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
      zIndex: 3,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15, shadowRadius: 4, elevation: 4,
    },
    // Subtle edit affordance — bottom-right of the CURRENT USER's avatar only.
    editBadge: {
      position: "absolute", right: -2, bottom: -2,
      width: 22, height: 22, borderRadius: 11,
      backgroundColor: "rgba(20,20,26,0.82)",
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, borderColor: "#fff",
      zIndex: 5,
    },
    avatarUploadOverlay: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 32,
      backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", zIndex: 4,
    },
    coupleName: { fontSize: 20, fontWeight: "800", color: "#fff", textAlign: "center" },
    coupleTagline: { fontSize: 13, color: "rgba(255,255,255,0.8)", textAlign: "center" },
    streakBadge: {
      flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: "rgba(255,255,255,0.2)",
      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99,
    },
    streakText: { fontSize: 13, fontWeight: "700", color: "#fff" },
    dynamicStatusPill: {
      backgroundColor: "rgba(0,0,0,0.2)",
      paddingHorizontal: 14, paddingVertical: 7,
      borderRadius: 99,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.15)",
    },
    dynamicStatusText: {
      fontSize: 12, fontWeight: "700", color: "rgba(255,255,255,0.95)",
      textAlign: "center",
    },

    // ── Stats card (2-stat layout: Us+ Score | Achievements)
    statsCard: {
      backgroundColor: c.card, borderRadius: 20, padding: 22,
      shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.04, shadowRadius: 14, elevation: 2,
      borderWidth: 1, borderColor: c.border + "50",
    },
    statsGrid: { flexDirection: "row", alignItems: "center" },
    stat: { flex: 1, alignItems: "center", gap: 6 },
    statValue: { fontSize: 22, fontWeight: "900", color: c.foreground, textAlign: "center", letterSpacing: -0.5 },
    statLabel: {
      fontSize: 10, fontWeight: "700", color: c.mutedForeground,
      textAlign: "center", textTransform: "uppercase", letterSpacing: 0.5,
    },
    statDivider: { width: 1, height: 44, backgroundColor: c.border + "70" },

    // ── Play Together stats card (Games Played / Questions Answered / Favorite Game)
    playStatsTitle: {
      fontSize: 11, fontWeight: "800", color: c.mutedForeground,
      textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 14, textAlign: "center",
    },
    playStatsGrid: { flexDirection: "row", alignItems: "center" },
    playStat: { flex: 1, alignItems: "center", gap: 6 },

    // ── Group label
    groupLabel: {
      fontSize: 11, fontWeight: "700", color: c.mutedForeground,
      letterSpacing: 1.2, textTransform: "uppercase",
      marginTop: 4, marginBottom: 0,
    },

    // ── Journey link cards
    linkCard: {
      flexDirection: "row", alignItems: "center", gap: 14,
      backgroundColor: c.card, borderRadius: 16, padding: 16,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
    },
    linkIcon: {
      width: 44, height: 44, borderRadius: 12,
      alignItems: "center", justifyContent: "center",
    },
    linkTitle: { fontSize: 15, fontWeight: "700", color: c.foreground },
    linkSub: { fontSize: 12, color: c.mutedForeground, marginTop: 2, lineHeight: 17 },

    // ── Couple Settings card
    settingsCard: {
      backgroundColor: c.card, borderRadius: 16,
      borderWidth: 1, borderColor: c.border + "50",
      overflow: "hidden",
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.03, shadowRadius: 8, elevation: 1,
    },
    settingsRow: {
      flexDirection: "row", alignItems: "center",
      gap: 14, paddingVertical: 13, paddingHorizontal: 16,
    },
    settingsIcon: {
      width: 34, height: 34, borderRadius: 9,
      alignItems: "center", justifyContent: "center",
    },
    settingsLabel: { fontSize: 14, fontWeight: "600", color: c.foreground },
    settingsSub:   { fontSize: 11, color: c.mutedForeground, marginTop: 1 },
    settingsDivider: { height: 1, marginLeft: 64 },

    // ── Achievements Modal
    modalOverlay: {
      flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)",
    },
    modalSheet: {
      backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28,
      padding: 24, paddingBottom: 32, gap: 16,
    },
    modalHandle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: c.border + "80", alignSelf: "center", marginBottom: 8,
    },
    modalTitle: {
      fontSize: 20, fontWeight: "800", color: c.foreground, textAlign: "center",
    },

    // ── Brand tagline
    tagline: {
      textAlign: "center",
      fontSize: 12, fontWeight: "700",
      color: c.mutedForeground,
      letterSpacing: 0.5,
      paddingVertical: 8,
    },

    // ── New Achievement toast
    badgeToast: {
      position: "absolute", left: 20, right: 20,
      flexDirection: "row", alignItems: "center", gap: 12,
      borderRadius: 18, borderWidth: 1.5, padding: 16,
      shadowColor: "#000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.15, shadowRadius: 16, elevation: 8,
    },
    badgeToastTitle: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
    badgeToastLabel: { fontSize: 16, fontWeight: "800", marginTop: 2 },
  });

import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Alert, Animated, ActivityIndicator, Linking } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { collection, query, where, onSnapshot } from "../../lib/trackedListeners";
import { db } from "../../lib/firebase";
import { NAV_CLEARANCE } from "../../constants/navigation";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useUser } from "../../context/UserContext";
import { useTheme } from "../../context/ThemeContext";
import { useStreak } from "../../context/StreakContext";
import { useGoals } from "../../context/GoalsContext";
import { useChallenges } from "../../context/ChallengesContext";
import { usePlannedDates } from "../../context/PlannedDatesContext";
import { useCheatSheet } from "../../context/CheatSheetContext";
import Avatar from "../../components/Avatar";
import { FullscreenPhotoViewer } from "../../components/FullscreenPhotoViewer";
import { ThemeColors } from "../../constants/Themes";
import { makeCoupleId, uploadProfilePhotoToStorage, writePartnerRecord, updateUserPhotoUrl } from "../../lib/pairingService";
import { daysUntil } from "../../lib/cheatDateReminders";
import { FadeIn } from "../../components/FadeIn";

// "Know Your Person" preview shows the partner's actual saved FAVORITE VALUES,
// ordered by everyday usefulness. Favorites whose label isn't listed sort last.
const FAVORITE_PRIORITY = [
  "Coffee Order", "Favorite Restaurant", "Favorite Food", "Favorite Drink",
  "Favorite Candy", "Favorite Snack", "Favorite Flower", "Favorite Color",
  "Favorite Store", "Favorite Fast Food", "Favorite Dessert", "Favorite Hobby",
  "Favorite Movie", "Favorite TV Show",
];
const CHEAT_PREVIEW_MAX = 6;

// Milestones — meaningful relationship moments (not gaming badges). Each `done`
// predicate reads only accurately-sourced, already-loaded stats. Time-based ones
// come from days-together; the rest from real all-time counts (dates/goals/streak/
// challenges). Activity "firsts" (check-in, prayer, devotional, mission) are omitted
// until the app tracks their all-time completion — see Relationship Snapshot note.
type MilestoneStat = { days: number | null; dates: number; goals: number; streak: number; challenges: number };
const MILESTONES: { icon: string; title: string; hint: string; done: (s: MilestoneStat) => boolean }[] = [
  { icon: "restaurant-outline",  title: "First Date Night",         hint: "Complete a planned date", done: s => s.dates >= 1 },
  { icon: "flag-outline",        title: "First Goal Reached",       hint: "Reach a shared goal",     done: s => s.goals >= 1 },
  { icon: "trophy-outline",      title: "First Challenge Together", hint: "Finish a challenge",      done: s => s.challenges >= 1 },
  { icon: "leaf-outline",        title: "One Month Together",       hint: "30 days together",        done: s => (s.days ?? 0) >= 30 },
  { icon: "flame-outline",       title: "Seven-Day Streak",         hint: "Stay connected 7 days",   done: s => s.streak >= 7 },
  { icon: "ribbon-outline",      title: "Six Months Together",      hint: "182 days together",       done: s => (s.days ?? 0) >= 182 },
  { icon: "heart-outline",       title: "Ten Date Nights",          hint: "Complete 10 dates",       done: s => s.dates >= 10 },
  { icon: "sparkles-outline",    title: "One Year Together",        hint: "365 days together",       done: s => (s.days ?? 0) >= 365 },
  { icon: "star-outline",        title: "Two Years Together",       hint: "730 days together",       done: s => (s.days ?? 0) >= 730 },
];

// Navigation cards grouped into meaningful sections. `tintKey` reads a theme color;
// `tint` is a fixed hex. Only cards with a real `route` are listed (no dead links).
type NavCard = {
  icon: string; title: string; desc: string;
  tintKey?: "purple" | "primary" | "accent"; tint?: string; route?: string; soon?: boolean;
};
const NAV_SECTIONS: { title: string; cards: NavCard[] }[] = [
  {
    title: "Our Journey",
    cards: [
      { icon: "images-outline",     title: "Memories",        desc: "Photos, milestones & special moments", tintKey: "purple",  route: "/memories" },
      { icon: "book-outline",       title: "Timeline",        desc: "Your relationship story",               tintKey: "primary", route: "/timeline" },
      { icon: "calendar-outline",   title: "Shared Calendar", desc: "Events & important dates",              tint: "#06B6D4",    route: "/calendar" },
    ],
  },
  {
    title: "Our Life",
    cards: [
      { icon: "calendar-number-outline", title: "Important Dates", desc: "Birthdays, anniversaries & reminders", tint: "#F59E0B",   route: "/cheat-sheet-dates" },
      { icon: "heart-circle-outline",    title: "Anniversary",     desc: "Countdown to your next celebration",   tintKey: "accent", route: "/anniversary" },
    ],
  },
];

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

// ── Smooth card press — springs to 0.97 on press-in, back on release ───────────
function CardPressable({
  onPress, style, children, accessibilityLabel,
}: {
  onPress?: () => void;
  style: any;
  children: React.ReactNode;
  accessibilityLabel?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 50, bounciness: 4 }).start();
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => spring(0.97)}
      onPressOut={() => spring(1)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

// ── Daily insight helpers ──────────────────────────────────────────────────────
export type Insight = { id: string; icon: string; title: string; body: string };

// Favorites framed as a gift/surprise idea ("They love X") vs. a fun-fact ("Their
// favorite X is Y"). Anything not here uses the "Did You Know?" framing.
const INSIGHT_GIFTABLE = new Set([
  "Coffee Order", "Favorite Food", "Favorite Drink", "Favorite Candy",
  "Favorite Snack", "Favorite Dessert", "Favorite Flower", "Favorite Restaurant",
  "Favorite Fast Food",
]);

// Days until the next annual occurrence of the relationship start date.
function anniversaryDaysFromStart(start: Date, now: Date = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let occ = new Date(today.getFullYear(), start.getMonth(), start.getDate());
  if (occ < today) occ = new Date(today.getFullYear() + 1, start.getMonth(), start.getDate());
  return Math.round((occ.getTime() - today.getTime()) / 86_400_000);
}

// "On this day" — a memory created on today's month/day in a prior year.
function onThisDayMemory(memories: { createdAt: string; title?: string }[], now: Date = new Date()): string | null {
  for (const m of memories) {
    const d = new Date(m.createdAt);
    if (isNaN(d.getTime())) continue;
    if (d.getMonth() === now.getMonth() && d.getDate() === now.getDate() && d.getFullYear() < now.getFullYear()) {
      const years = now.getFullYear() - d.getFullYear();
      const when = years === 1 ? "One year ago today" : `${years} years ago today`;
      return m.title ? `${when}: ${m.title}` : `${when}, you shared a memory together.`;
    }
  }
  return null;
}

// "Together since July 2023" — falls back to the raw stored string if unparseable.
function formatTogetherSince(raw?: string): string | null {
  if (!raw) return null;
  const d = parseRelDate(raw);
  if (d) return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  return raw;
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function UsScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { user, partner, mode, updateUser } = useUser();
  const { streak } = useStreak();
  const { goals }  = useGoals();
  const { completedChallenges } = useChallenges();
  const { completedDates } = usePlannedDates();
  // The "Know Your Person" card + daily insights are ABOUT the partner, so they
  // read the PARTNER's self-provided cheat-sheet items — never the current user's.
  const { partnerItems: cheatItems } = useCheatSheet();

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [viewerPhoto, setViewerPhoto] = useState<{ uri: string | null | undefined; name: string } | null>(null);
  const photoFade = useRef(new Animated.Value(1)).current;

  const S = useMemo(() => makeStyles(colors), [colors]);

  // ── Own profile photo: pick / upload / remove ──────────────────────────────
  // Storage + Firestore write pattern matches lib/pairingService.ts exactly —
  // writePartnerRecord is the single source of truth the realtime listener in
  // UserContext already watches, so once paired this local write updates both devices.
  const myCoupleId = user?.inviteCode && partner?.inviteCode
    ? makeCoupleId(user.inviteCode, partner.inviteCode)
    : null;

  // Live memories (same coupleMemories query the Memories screen uses) — powers both
  // the Snapshot count and the "on this day" daily insight.
  const [memories, setMemories] = useState<{ createdAt: string; title?: string }[] | null>(null);
  useEffect(() => {
    const coupleId = myCoupleId ?? user?.inviteCode ?? null;
    if (!coupleId) { setMemories(null); return; }
    const q = query(collection(db, "coupleMemories"), where("coupleId", "==", coupleId));
    const unsub = onSnapshot(
      q,
      snap => setMemories(snap.docs.map(d => ({ createdAt: (d.data() as any).createdAt ?? "", title: (d.data() as any).title }))),
      () => setMemories(null),
    );
    return () => unsub();
  }, [myCoupleId, user?.inviteCode]);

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
        { text: "Take Photo", onPress: pickCameraPhoto },
        { text: "Choose From Library", onPress: pickLibraryPhoto },
        ...(hasPhoto ? [{ text: "View Photo", onPress: () => setViewerPhoto({ uri: user?.profilePicture, name: user?.name ?? "You" }) }] : []),
        ...(hasPhoto ? [{ text: "Remove Photo", onPress: removeOwnPhoto, style: "destructive" as const }] : []),
        { text: "Cancel", style: "cancel" as const },
      ],
    );
  };

  // ── Relationship header data ───────────────────────────────────────────────
  const togetherSince = formatTogetherSince(user?.relationshipStartDate);
  const daysTogether: number | null = useMemo(() => {
    if (!user?.relationshipStartDate) return null;
    const d = parseRelDate(user.relationshipStartDate);
    if (!d) return null;
    return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));
  }, [user?.relationshipStartDate]);

  // Subtle secondary status line under the couple names. Adapts to relationshipType.
  // (No wedding-date field exists yet, so "Engaged" can't show a wedding countdown —
  // it falls back to the together-since line.)
  const statusLine: string | null = useMemo(() => {
    const years = daysTogether != null ? Math.floor(daysTogether / 365.25) : null;
    const yearsPhrase = years && years >= 1 ? `${years} Year${years > 1 ? "s" : ""} Together` : null;
    switch (user?.relationshipType) {
      case "married":
        return yearsPhrase ? `Married • ${yearsPhrase}` : togetherSince ? `Married • Together since ${togetherSince}` : "Married";
      case "engaged":
        return togetherSince ? `Engaged • Together since ${togetherSince}` : "Engaged";
      default:
        return togetherSince ? `Together since ${togetherSince}` : null;
    }
  }, [user?.relationshipType, daysTogether, togetherSince]);

  // ── Know Your Person — preview the partner's actual saved favorite VALUES ───
  const favorites = useMemo(
    () => cheatItems.filter(it => it.category === "favorites" && (it.value ?? "").trim().length > 0),
    [cheatItems]
  );
  const previewFavorites = useMemo(() => {
    const pri = (label?: string) => {
      const i = FAVORITE_PRIORITY.findIndex(l => l.toLowerCase() === (label ?? "").trim().toLowerCase());
      return i === -1 ? 999 : i;
    };
    return favorites.slice().sort((a, b) => pri(a.label) - pri(b.label)).slice(0, CHEAT_PREVIEW_MAX);
  }, [favorites]);
  const remainingFavorites = favorites.length - previewFavorites.length;

  // ── One rotating daily insight ──────────────────────────────────────────────
  // Build the pool of insights that are actually relevant given current data, then
  // pick one deterministically by day so it changes daily and cycles the whole pool
  // before repeating (no frequent repeats), with no persistence needed.
  const insights = useMemo<Insight[]>(() => {
    const list: Insight[] = [];

    for (const f of favorites) {
      const label = (f.label ?? "").trim();
      const value = (f.value ?? "").trim();
      if (!value) continue;
      if (INSIGHT_GIFTABLE.has(label)) list.push({ id: `fav_${f.id}`, icon: "sparkles-outline", title: "Reminder", body: `They love ${value}.` });
      else list.push({ id: `fav_${f.id}`, icon: "bulb-outline", title: "Did You Know?", body: `Their ${label.toLowerCase()} is ${value}.` });
    }

    if (user?.relationshipStartDate) {
      const start = parseRelDate(user.relationshipStartDate);
      if (start) {
        const d = anniversaryDaysFromStart(start);
        if (d <= 45) list.push({ id: "anniversary", icon: "calendar-outline", title: "Coming Up", body: d === 0 ? "Your anniversary is today!" : `Anniversary in ${d} day${d === 1 ? "" : "s"}.` });
      }
    }

    for (const it of cheatItems) {
      if (it.category !== "dates" || !it.date) continue;
      const d = daysUntil(it.date);
      if (d < 0 || d > 30) continue;
      const name = it.title?.trim() || it.label || "A special date";
      list.push({ id: `date_${it.id}`, icon: "calendar-outline", title: "Coming Up", body: d === 0 ? `${name} is today!` : `${name} in ${d} day${d === 1 ? "" : "s"}.` });
    }

    const mem = memories ? onThisDayMemory(memories) : null;
    if (mem) list.push({ id: "memory", icon: "image-outline", title: "Memory", body: mem });

    return list;
  }, [favorites, cheatItems, user?.relationshipStartDate, memories]);

  const insightOfDay = useMemo<Insight | null>(() => {
    if (insights.length === 0) return null;
    const dayNumber = Math.floor(Date.now() / 86_400_000);
    const sorted = [...insights].sort((a, b) => a.id.localeCompare(b.id)); // stable order for a deterministic rotation
    return sorted[dayNumber % sorted.length];
  }, [insights]);

  // ── Snapshot + Milestone stats (only accurately-sourced, already-loaded data) ─
  const goalsCompleted      = goals.filter(g => g.progress >= 100).length;
  const datesCompletedCount = completedDates.length;

  const milestones = useMemo(() => {
    const s: MilestoneStat = {
      days: daysTogether, dates: datesCompletedCount, goals: goalsCompleted,
      streak: streak.personalBest, challenges: completedChallenges.length,
    };
    return MILESTONES.map(m => ({ icon: m.icon, title: m.title, hint: m.hint, done: m.done(s) }));
  }, [daysTogether, datesCompletedCount, goalsCompleted, streak.personalBest, completedChallenges.length]);

  const achievedMilestones = milestones.filter(m => m.done);
  // Achieved first, then a few just ahead — a quiet "look how far you've come" list.
  const shownMilestones = [...achievedMilestones, ...milestones.filter(m => !m.done).slice(0, 3)];

  const isPaired = mode === "paired" && !!partner;

  return (
    <>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
      showsVerticalScrollIndicator={false}
    >
      <FadeIn>
      {/* ── Header + profile, over a soft brand gradient ───────────────────── */}
      <View style={S.profileWrap}>
      <LinearGradient
        colors={[colors.primary + "16", colors.accent + "08", colors.primary + "00"]}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={[S.header, { paddingTop: insets.top + 16 }]}>
        <Text style={S.title}>Us<Text style={{ color: colors.accent }}>+</Text></Text>
        <Pressable
          onPress={() => router.push("/us-settings" as any)}
          hitSlop={10}
          style={S.gearBtn}
          accessibilityRole="button"
          accessibilityLabel="Settings"
        >
          <Ionicons name="settings-outline" size={20} color={colors.foreground} />
        </Pressable>
      </View>

      {/* ── Relationship Header ────────────────────────────────────────────── */}
      <View style={S.relHeader}>
        {isPaired ? (
          <>
            <View style={S.overlapRow}>
              <Pressable onPress={openOwnPhotoSheet} onLongPress={openOwnPhotoSheet} style={[S.avatarOverlap, S.avatarMine]}>
                <Animated.View style={{ width: "100%", height: "100%", opacity: photoFade }}>
                  <Avatar uri={user?.profilePicture} name={user?.name ?? "You"} textSize={28} />
                </Animated.View>
                {uploadingPhoto && (
                  <View style={S.avatarUploadOverlay}><ActivityIndicator color="#fff" size="small" /></View>
                )}
                <View style={S.editBadge}><Ionicons name="camera" size={11} color="#fff" /></View>
              </Pressable>

              {/* Decorative only — marks the overlap as "us". Never a button. */}
              <View style={S.heartSeam} pointerEvents="none">
                <Ionicons name="heart" size={13} color={colors.primary} />
              </View>

              <Pressable onPress={() => setViewerPhoto({ uri: partner!.profilePicture, name: partner!.name })} style={[S.avatarOverlap, S.avatarPartner]}>
                <Avatar uri={partner!.profilePicture} name={partner!.name} textSize={28} />
              </Pressable>
            </View>

            <Text style={S.names}>{user?.name ?? "You"} & {partner!.name}</Text>
            {statusLine && <Text style={S.statusLine}>{statusLine}</Text>}
          </>
        ) : (
          <>
            <Pressable onPress={openOwnPhotoSheet} onLongPress={openOwnPhotoSheet} style={[S.avatarOverlap, S.avatarSolo]}>
              <Animated.View style={{ width: "100%", height: "100%", opacity: photoFade }}>
                <Avatar uri={user?.profilePicture} name={user?.name ?? "You"} textSize={32} />
              </Animated.View>
              {uploadingPhoto && (
                <View style={S.avatarUploadOverlay}><ActivityIndicator color="#fff" size="small" /></View>
              )}
              <View style={S.editBadge}><Ionicons name="camera" size={11} color="#fff" /></View>
            </Pressable>
            <Text style={S.names}>{user?.name ?? "You"}</Text>
            <Text style={S.sinceText}>Invite a partner to begin your story</Text>
          </>
        )}
      </View>
      </View>

      <View style={S.divider} />

      <View style={S.content}>
        {/* ── Dynamic daily insight (warm, personal — not a dashboard) ──────── */}
        {isPaired && insightOfDay && (
          <View style={S.insightCard}>
            <View style={S.insightIcon}><Ionicons name={insightOfDay.icon as any} size={20} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={S.insightTitle}>{insightOfDay.title}</Text>
              <Text style={S.insightBody}>{insightOfDay.body}</Text>
            </View>
          </View>
        )}

        {/* ── Know Your Person ──────────────────────────────────────────────── */}
        {isPaired && (
          <>
            <Text style={S.sectionHeading}>Know Your Person</Text>
            <CardPressable
              style={S.cheatCard}
              onPress={() => router.push("/cheat-sheet" as any)}
              accessibilityLabel={`${partner!.name}'s Cheat Sheet`}
            >
              <View style={S.cheatHeader}>
                <View style={S.cheatIcon}>
                  <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.cheatTitle}>{partner!.name}'s Cheat Sheet</Text>
                  <Text style={S.cheatSubtitle}>Remember the little things.</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              </View>

              {favorites.length > 0 ? (
                <View style={S.cheatChipRow}>
                  {previewFavorites.map(fav => (
                    <View key={fav.id} style={S.cheatChip}>
                      <Text style={S.cheatChipText} numberOfLines={1}>{fav.value}</Text>
                    </View>
                  ))}
                  {remainingFavorites > 0 && (
                    <View style={[S.cheatChip, S.cheatMoreChip]}>
                      <Text style={S.cheatMoreText}>+{remainingFavorites} more →</Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={S.cheatEmpty}>
                  <Text style={S.cheatEmptyText}>{partner!.name} hasn't added favorites yet.</Text>
                  <View style={S.cheatEmptyBtn}>
                    <Text style={S.cheatEmptyBtnText}>Tap to view their cheat sheet →</Text>
                  </View>
                </View>
              )}
            </CardPressable>

            <CardPressable
              style={S.journeyCard}
              onPress={() => router.push("/love-languages" as any)}
              accessibilityLabel="Love Languages"
            >
              <View style={[S.journeyIcon, { backgroundColor: "#EC489918" }]}>
                <Ionicons name="heart-outline" size={24} color="#EC4899" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.journeyTitle}>Love Languages</Text>
                <Text style={S.journeyDesc}>Discover how you each feel loved</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </CardPressable>
          </>
        )}

        {/* ── Our Journey · Our Life — grouped navigation ───────────────────── */}
        {NAV_SECTIONS.map(section => (
          <React.Fragment key={section.title}>
            <Text style={[S.sectionHeading, { marginTop: 28 }]}>{section.title}</Text>
            {section.cards.map(card => (
              <CardPressable
                key={card.title}
                onPress={card.route ? () => router.push(card.route as any) : undefined}
                style={S.journeyCard}
                accessibilityLabel={card.title}
              >
                <View style={[S.journeyIcon, { backgroundColor: (card.tintKey ? (colors as any)[card.tintKey] : card.tint) + "18" }]}>
                  <Ionicons name={card.icon as any} size={24} color={card.tintKey ? (colors as any)[card.tintKey] : card.tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.journeyTitle}>{card.title}</Text>
                  <Text style={S.journeyDesc}>{card.desc}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              </CardPressable>
            ))}
          </React.Fragment>
        ))}

        {/* ── Milestones ────────────────────────────────────────────────────── */}
        {isPaired && (
          <>
            <Text style={[S.sectionHeading, { marginTop: 28 }]}>Milestones</Text>
            {achievedMilestones.length === 0 && (
              <Text style={S.milestoneEmpty}>Your first milestones are just ahead.</Text>
            )}
            <View style={{ gap: 10 }}>
              {shownMilestones.map(m => (
                <View key={m.title} style={[S.milestoneCard, !m.done && { opacity: 0.5 }]}>
                  <View style={S.milestoneIcon}><Ionicons name={m.icon as any} size={20} color={colors.mutedForeground} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={S.milestoneTitle}>{m.title}</Text>
                    <Text style={[S.milestoneSub, m.done && { color: colors.primary }]}>{m.done ? "Achieved" : m.hint}</Text>
                  </View>
                  {m.done && <Ionicons name="heart" size={18} color={colors.primary} />}
                </View>
              ))}
            </View>
          </>
        )}

        {/* Brand tagline */}
        <Text style={[S.tagline, { marginTop: 28 }]}>Not Me. Not You. Us.</Text>
      </View>
      </FadeIn>

    </ScrollView>

    {/* ── Fullscreen Photo Viewer (own or partner's photo) ─────────────────── */}
    <FullscreenPhotoViewer
      visible={!!viewerPhoto}
      uri={viewerPhoto?.uri}
      name={viewerPhoto?.name ?? "?"}
      onClose={() => setViewerPhoto(null)}
    />
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: 24,
      paddingBottom: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: { fontSize: 24, fontWeight: "800", color: c.foreground },
    gearBtn: {
      width: 40, height: 40, borderRadius: 20,
      alignItems: "center", justifyContent: "center",
    },

    // ── Header + profile share a soft brand gradient behind them ─────────────
    profileWrap: { position: "relative", overflow: "hidden" },
    // ── Relationship header — premium, minimal, over the gradient ────────────
    relHeader: {
      alignItems: "center",
      paddingHorizontal: 24,
      paddingTop: 14,
      paddingBottom: 24,
      gap: 6,
    },
    overlapRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 86, marginBottom: 2 },
    avatarOverlap: {
      width: 78, height: 78, borderRadius: 39,
      borderWidth: 3, borderColor: c.background,
      overflow: "visible", backgroundColor: c.card,
    },
    avatarMine:    { zIndex: 2 },
    avatarPartner: { zIndex: 1, marginLeft: -22 },
    avatarSolo:    { width: 88, height: 88, borderRadius: 44 },
    // Decorative heart at the seam where the two avatars overlap.
    heartSeam: {
      position: "absolute", left: "50%", marginLeft: -13, top: (86 - 26) / 2,
      width: 26, height: 26, borderRadius: 13,
      backgroundColor: c.card, alignItems: "center", justifyContent: "center",
      zIndex: 3,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12, shadowRadius: 4, elevation: 4,
    },
    editBadge: {
      position: "absolute", right: -2, bottom: -2,
      width: 22, height: 22, borderRadius: 11,
      backgroundColor: "rgba(20,20,26,0.82)",
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, borderColor: c.background,
      zIndex: 5,
    },
    avatarUploadOverlay: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 39,
      backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", zIndex: 4,
    },
    names: {
      fontSize: 26, fontWeight: "700", color: c.foreground,
      textAlign: "center", letterSpacing: -0.5, marginTop: 0,
    },
    statusLine: {
      fontSize: 13.5, color: c.mutedForeground, fontWeight: "500",
      textAlign: "center", letterSpacing: 0.2, marginTop: 1,
    },
    sinceText: { fontSize: 15, color: c.mutedForeground, textAlign: "center" },

    divider: { height: 1, backgroundColor: c.border + "60", marginHorizontal: 24 },

    // ── Content
    content: { paddingHorizontal: 24, paddingTop: 24, gap: 12 },

    // ── Group label
    groupLabel: {
      fontSize: 11, fontWeight: "700", color: c.mutedForeground,
      letterSpacing: 1.2, textTransform: "uppercase",
      marginTop: 4, marginBottom: 0,
    },

    // ── Section heading (premium, story-style)
    sectionHeading: {
      fontSize: 20, fontWeight: "800", color: c.foreground,
      letterSpacing: -0.4, marginBottom: 12,
    },

    // ── Daily rotating insight card
    insightCard: {
      flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16,
      backgroundColor: c.card, borderRadius: 20, padding: 16,
      borderWidth: 1, borderColor: c.primary + "26",
      shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.05, shadowRadius: 12, elevation: 2,
    },
    insightIcon: {
      width: 44, height: 44, borderRadius: 14,
      backgroundColor: c.primary + "14", alignItems: "center", justifyContent: "center",
    },
    insightTitle: { fontSize: 12, fontWeight: "800", color: c.primary, letterSpacing: 0.3 },
    insightBody: { fontSize: 15, fontWeight: "600", color: c.foreground, marginTop: 2 },

    // ── Know Your Person — Cheat Sheet card (Apple Journal feel)
    cheatCard: {
      backgroundColor: c.card, borderRadius: 24, padding: 20,
      borderWidth: 1, borderColor: c.border + "50", gap: 16,
      marginBottom: 8,
      shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05, shadowRadius: 14, elevation: 2,
    },
    cheatHeader: { flexDirection: "row", alignItems: "center", gap: 14 },
    cheatIcon: {
      width: 44, height: 44, borderRadius: 14,
      backgroundColor: c.primary + "14", alignItems: "center", justifyContent: "center",
    },
    cheatTitle: { fontSize: 18, fontWeight: "800", color: c.foreground, letterSpacing: -0.3 },
    cheatSubtitle: { fontSize: 13, color: c.mutedForeground, marginTop: 2 },
    cheatChipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    cheatChip: {
      paddingVertical: 7, paddingHorizontal: 12, borderRadius: 11,
      backgroundColor: c.background, borderWidth: 1, borderColor: c.border + "60",
      maxWidth: "100%",
    },
    cheatChipText: { fontSize: 13, fontWeight: "600", color: c.foreground },
    cheatMoreChip: { backgroundColor: c.primary + "12", borderColor: c.primary + "33" },
    cheatMoreText: { fontSize: 13, fontWeight: "700", color: c.primary },
    cheatEmpty: { gap: 12, alignItems: "flex-start" },
    cheatEmptyText: { fontSize: 14, color: c.mutedForeground, fontWeight: "500" },
    cheatEmptyBtn: {
      backgroundColor: c.primary + "14", borderRadius: 12,
      paddingVertical: 10, paddingHorizontal: 14, alignSelf: "flex-start",
    },
    cheatEmptyBtnText: { fontSize: 13.5, fontWeight: "700", color: c.primary },

    // ── Our Journey — large premium navigation cards
    journeyCard: {
      flexDirection: "row", alignItems: "center", gap: 16,
      backgroundColor: c.card, borderRadius: 20, padding: 18,
      borderWidth: 1, borderColor: c.border + "50",
      shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.05, shadowRadius: 12, elevation: 2,
    },
    journeyIcon: {
      width: 52, height: 52, borderRadius: 16,
      alignItems: "center", justifyContent: "center",
    },
    journeyTitle: { fontSize: 17, fontWeight: "700", color: c.foreground, letterSpacing: -0.2 },
    journeyDesc: { fontSize: 13, color: c.mutedForeground, marginTop: 2, lineHeight: 18 },

    // ── Relationship Snapshot — elegant stat cards (large number, small label)

    // ── Milestones — elegant relationship-moment cards (not trophies)
    milestoneEmpty: { fontSize: 13, color: c.mutedForeground, marginBottom: 4, marginTop: -4 },
    milestoneCard: {
      flexDirection: "row", alignItems: "center", gap: 14,
      backgroundColor: c.card, borderRadius: 18, padding: 14,
      borderWidth: 1, borderColor: c.border + "50",
    },
    milestoneIcon: {
      width: 44, height: 44, borderRadius: 14,
      backgroundColor: c.background, alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: c.border + "50",
    },
    milestoneTitle: { fontSize: 15, fontWeight: "700", color: c.foreground },
    milestoneSub: { fontSize: 12.5, color: c.mutedForeground, marginTop: 2, fontWeight: "600" },

    // ── Brand tagline
    tagline: {
      textAlign: "center",
      fontSize: 12, fontWeight: "700",
      color: c.mutedForeground,
      letterSpacing: 0.5,
      paddingVertical: 8,
      marginTop: 12,
    },
  });

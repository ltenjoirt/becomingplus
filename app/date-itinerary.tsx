import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Share, Linking,
  Platform, Alert, ActivityIndicator, Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useCalendar } from "../context/CalendarContext";
import { useSavedDates } from "../context/SavedDatesContext";
import { ThemeColors } from "../constants/Themes";
import {
  DateItinerary, ItineraryStop, SuggestedVenue,
  loadCurrentItinerary, replaceStop, awaitBackgroundItinerary, retryLastGeneration,
  clearPendingAnchor, PENDING_ANCHOR_KEY,
} from "../lib/dateItineraryService";

// ── Helpers ────────────────────────────────────────────────────────────────────

function openNav(lat?: number, lon?: number, address?: string, venue?: string) {
  const query = lat != null && lon != null
    ? (Platform.OS === "ios"
        ? `maps://0,0?daddr=${lat},${lon}`
        : `https://maps.google.com/?daddr=${lat},${lon}&travelmode=driving`)
    : `https://maps.google.com/?q=${encodeURIComponent(address ?? venue ?? "")}`;
  Linking.openURL(query).catch(() => {});
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

function budgetTotal(breakdown: { label: string; cost: number }[]) {
  return breakdown.reduce((s, b) => s + b.cost, 0);
}

function isNightIn(it: DateItinerary) { return it.dateType === "night-in"; }

function firstSentence(text: string | undefined): string {
  if (!text) return "";
  const m = text.trim().match(/^[^.!?\n]+[.!?]?/);
  return (m ? m[0] : text.split(" ").slice(0, 14).join(" ")).trim();
}

function isCinemaStop(stop: ItineraryStop): boolean {
  const text = `${stop.title} ${stop.venue ?? ""}`.toLowerCase();
  return /cinema|movie|theater|theatre|amc|regal|cinemark|imax/.test(text);
}

// ── Skeleton ───────────────────────────────────────────────────────────────────

function SkeletonPulse({ height, width, borderRadius = 10, style }: {
  height: number; width?: number | string; borderRadius?: number; style?: object;
}) {
  const anim = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(anim, { toValue: 0.85, duration: 750, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0.35, duration: 750, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View style={[{
      height, width: width ?? "100%", borderRadius,
      backgroundColor: "rgba(255,255,255,0.12)", opacity: anim,
    }, style]} />
  );
}

// ── Simplified stop card ───────────────────────────────────────────────────────

function StopCard({
  stop, isLast, replacing, gradient, onReplace, colors,
}: {
  stop:      ItineraryStop;
  isLast:    boolean;
  replacing: boolean;
  gradient:  [string, string];
  onReplace: (id: string) => void;
  colors:    ThemeColors;
}) {
  const isDeparture = stop.type === "departure";
  const isHome      = ["cook", "home-activity"].includes(stop.type);
  const isEnding    = stop.type === "ending" || stop.type === "scenic";
  const hasVenue    = !isHome && !isDeparture && !!stop.venue;
  const showNav     = !isHome && !isDeparture && !isEnding && (stop.lat != null || stop.address);
  const shortDesc   = firstSentence(stop.description);

  return (
    <View style={SC.wrap}>
      {/* Rail */}
      <View style={SC.rail}>
        <LinearGradient colors={gradient} style={SC.dot} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
        {!isLast && <View style={[SC.line, { backgroundColor: colors.border + "50" }]} />}
      </View>

      {/* Card */}
      <View style={[SC.card, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>

        {/* Time + emoji + title */}
        <View style={SC.header}>
          <Text style={[SC.time, { color: colors.primary }]}>{stop.time}</Text>
          <Text style={SC.emoji}>{stop.emoji}</Text>
          <Text style={[SC.title, { color: colors.foreground }]} numberOfLines={1}>{stop.title}</Text>
        </View>

        {/* Departure: drive time only */}
        {isDeparture && stop.driveMinutes != null && (
          <View style={[SC.driveChip, { backgroundColor: colors.primary + "12" }]}>
            <Ionicons name="car-outline" size={13} color={colors.primary} />
            <Text style={[SC.driveText, { color: colors.primary }]}>~{stop.driveMinutes} min drive</Text>
          </View>
        )}

        {/* Venue fact row */}
        {hasVenue && (
          <View style={[SC.venueBox, { backgroundColor: colors.background, borderColor: colors.border + "50" }]}>
            <View style={SC.venueLine}>
              <Ionicons name="location" size={12} color={colors.primary} />
              <Text style={[SC.venueName, { color: colors.foreground }]}>{stop.venue}</Text>
            </View>
            {stop.address ? (
              <Text style={[SC.venueAddr, { color: colors.mutedForeground }]} numberOfLines={1}>{stop.address}</Text>
            ) : null}
            <View style={SC.chips}>
              {stop.rating != null && (
                <View style={SC.chip}>
                  <Ionicons name="star" size={10} color="#F59E0B" />
                  <Text style={[SC.chipTxt, { color: colors.foreground }]}>{stop.rating.toFixed(1)}</Text>
                </View>
              )}
              {stop.driveMinutes != null && (
                <View style={SC.chip}>
                  <Ionicons name="car-outline" size={10} color={colors.mutedForeground} />
                  <Text style={[SC.chipTxt, { color: colors.mutedForeground }]}>{stop.driveMinutes} min</Text>
                </View>
              )}
              {stop.openingHoursText ? (
                <View style={SC.chip}>
                  <Ionicons name="time-outline" size={10} color="#22C55E" />
                  <Text style={[SC.chipTxt, { color: "#22C55E" }]}>{stop.openingHoursText}</Text>
                </View>
              ) : null}
              {stop.priceEstimate != null && (
                <View style={SC.chip}>
                  <Text style={[SC.chipTxt, { color: colors.mutedForeground }]}>~${stop.priceEstimate}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Non-venue (home/ending) duration + price chips */}
        {(isHome || isEnding || isDeparture) && (stop.duration || stop.priceEstimate != null) && !stop.driveMinutes && (
          <View style={SC.chips}>
            {stop.duration && (
              <View style={SC.chip}>
                <Ionicons name="time-outline" size={10} color={colors.mutedForeground} />
                <Text style={[SC.chipTxt, { color: colors.mutedForeground }]}>{stop.duration}</Text>
              </View>
            )}
          </View>
        )}

        {/* One sentence */}
        {shortDesc !== "" && (
          <Text style={[SC.desc, { color: colors.mutedForeground }]} numberOfLines={2}>
            {shortDesc}
          </Text>
        )}

        {/* Actions */}
        {(showNav || !isEnding) && (
          <View style={SC.actions}>
            {showNav && (
              <Pressable
                style={SC.navBtn}
                onPress={() => openNav(stop.lat, stop.lon, stop.address, stop.venue)}
              >
                <LinearGradient colors={gradient} style={SC.navGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Ionicons name="navigate" size={13} color="#fff" />
                  <Text style={SC.navTxt}>Navigate</Text>
                </LinearGradient>
              </Pressable>
            )}
            {!isEnding && (
              <Pressable
                style={[SC.replBtn, { borderColor: colors.border + "60", backgroundColor: colors.background }]}
                onPress={() => onReplace(stop.id)}
                disabled={replacing}
              >
                {replacing
                  ? <ActivityIndicator size="small" color={colors.mutedForeground} />
                  : <Ionicons name="refresh-outline" size={13} color={colors.mutedForeground} />}
                <Text style={[SC.replTxt, { color: colors.mutedForeground }]}>
                  {replacing ? "Replacing…" : "Replace Stop"}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Call / Menu / Tickets — only for real venues with the relevant data */}
        {hasVenue && (stop.phone || stop.website) && (
          <View style={[SC.actions, { marginTop: 8 }]}>
            {stop.phone && (
              <Pressable
                style={[SC.iconBtn, { borderColor: colors.border + "60", backgroundColor: colors.background }]}
                onPress={() => Linking.openURL(`tel:${stop.phone}`).catch(() => {})}
              >
                <Ionicons name="call-outline" size={13} color={colors.mutedForeground} />
                <Text style={[SC.replTxt, { color: colors.mutedForeground }]}>Call</Text>
              </Pressable>
            )}
            {stop.website && (
              <Pressable
                style={[SC.iconBtn, { borderColor: colors.border + "60", backgroundColor: colors.background }]}
                onPress={() => Linking.openURL(stop.website!).catch(() => {})}
              >
                <Ionicons
                  name={isCinemaStop(stop) ? "ticket-outline" : (stop.type === "dinner" || stop.type === "dessert") ? "restaurant-outline" : "globe-outline"}
                  size={13} color={colors.mutedForeground}
                />
                <Text style={[SC.replTxt, { color: colors.mutedForeground }]}>
                  {isCinemaStop(stop) ? "Buy Tickets" : (stop.type === "dinner" || stop.type === "dessert") ? "View Menu" : "Website"}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

// ── Collapsible section accordion ─────────────────────────────────────────────

function CollapsibleSection({
  icon, title, subtitle, accent = "#6C63FF", defaultOpen = false, children, colors,
}: {
  icon:        keyof typeof Ionicons.glyphMap;
  title:       string;
  subtitle?:   string;
  accent?:     string;
  defaultOpen?: boolean;
  children:    React.ReactNode;
  colors:      ThemeColors;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={[CS.card, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
      <Pressable style={CS.header} onPress={() => setOpen(o => !o)} android_ripple={{ color: "#ffffff08" }}>
        <View style={[CS.iconBox, { backgroundColor: accent + "18" }]}>
          <Ionicons name={icon} size={15} color={accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[CS.title, { color: colors.foreground }]}>{title}</Text>
          {!open && subtitle ? (
            <Text style={[CS.subtitle, { color: colors.mutedForeground }]} numberOfLines={1}>{subtitle}</Text>
          ) : null}
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={15} color={colors.mutedForeground} />
      </Pressable>
      {open && <View style={CS.body}>{children}</View>}
    </View>
  );
}

// ── Info tile (hero) ───────────────────────────────────────────────────────────

function InfoTile({ emoji, label, value }: { emoji: string; label: string; value: string }) {
  return (
    <View style={[HH.tile, { backgroundColor: "rgba(255,255,255,0.1)" }]}>
      <Text style={HH.tileEmoji}>{emoji}</Text>
      <Text style={HH.tileLabel}>{label}</Text>
      <Text style={HH.tileValue}>{value}</Text>
    </View>
  );
}

// ── Loading concierge steps ────────────────────────────────────────────────────

const CONCIERGE_STEPS = [
  { icon: "location-outline"         as const, label: "Checking your location…"             },
  { icon: "search-outline"           as const, label: "Finding the best nearby places…"     },
  { icon: "checkmark-circle-outline" as const, label: "Making sure everything is open…"     },
  { icon: "map-outline"              as const, label: "Optimizing your route…"               },
  { icon: "heart-outline"            as const, label: "Building a personalized experience…"  },
];
const STEP_DELAYS = [2200, 4800, 7400, 10200];

// ── Main screen ────────────────────────────────────────────────────────────────

export default function DateItineraryScreen() {
  const insets       = useSafeAreaInsets();
  const router       = useRouter();
  const { colors }   = useTheme();
  const { user }     = useUser();
  const { addEvent } = useCalendar();
  const { addSavedDate, savedDates, loading: savedDatesLoading } = useSavedDates();
  const S = useMemo(() => makeStyles(colors), [colors]);

  // When navigating from a saved card, savedId is the firestoreId
  const params  = useLocalSearchParams<{ savedId?: string }>();
  const savedId = typeof params.savedId === "string" ? params.savedId : undefined;

  const [itinerary,     setItinerary]     = useState<DateItinerary | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [loadError,     setLoadError]     = useState(false);
  const [replacingId,   setReplacingId]   = useState<string | null>(null);
  const [savedOk,     setSavedOk]     = useState(!!savedId); // already saved when coming from saved card
  const [activeStep,  setActiveStep]  = useState(0);
  const [showFallbackNote, setShowFallbackNote] = useState(true); // dismissible "backup itinerary" note

  const fadeIn = useRef(new Animated.Value(0)).current;

  // Load itinerary from a saved date card
  useEffect(() => {
    if (!savedId) return;
    if (savedDatesLoading) return;
    const found = savedDates.find(s => s.firestoreId === savedId);
    if (found?.itinerary) {
      setItinerary(found.itinerary as DateItinerary);
      setSavedOk(true);
      setLoading(false);
    } else {
      setLoadError(true);
      setLoading(false);
    }
  }, [savedId, savedDates, savedDatesLoading]);

  // Load itinerary from background generation (skipped when viewing a saved date).
  // generateDateItinerary now retries internally and always resolves (falling
  // back to a guaranteed-safe itinerary rather than rejecting), so this is
  // mostly just waiting for it — the retryLastGeneration/error branches below
  // are defense-in-depth for the rare case the background promise itself got
  // orphaned (e.g. a dev Fast Refresh mid-flight), not a normal failure path.
  useEffect(() => {
    if (savedId) return;
    let alive = true;
    async function load() {
      try {
        const bg = await Promise.race<DateItinerary | null>([
          awaitBackgroundItinerary(),
          new Promise<null>(res => setTimeout(() => res(null), 60_000)),
        ]);
        if (!alive) return;
        if (bg) {
          await clearPendingAnchor();
          setItinerary(bg);
          setLoading(false);
          return;
        }

        // Didn't resolve in time — silently retry with the same inputs
        // before ever treating this as a failure.
        const pendingAnchor = await AsyncStorage.getItem(PENDING_ANCHOR_KEY).catch(() => null);
        if (pendingAnchor) {
          const retried = await retryLastGeneration();
          if (!alive) return;
          await clearPendingAnchor();
          if (retried) { setItinerary(retried); setLoading(false); return; }
        }

        const stored = await loadCurrentItinerary();
        if (!alive) return;
        if (stored) setItinerary(stored);
        else setLoadError(true);
      } catch {
        await clearPendingAnchor();
        if (!alive) return;
        const stored = await loadCurrentItinerary().catch(() => null);
        if (stored) setItinerary(stored);
        else setLoadError(true);
      }
      setLoading(false);
    }
    load();
    return () => { alive = false; };
  }, [savedId]);

  // Step indicator progress while loading
  useEffect(() => {
    if (!loading) return;
    const timers = STEP_DELAYS.map((ms, i) => setTimeout(() => setActiveStep(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [loading]);

  // Fade in once itinerary arrives
  useEffect(() => {
    if (!itinerary) return;
    Animated.timing(fadeIn, { toValue: 1, duration: 420, useNativeDriver: true }).start();
  }, [itinerary]);

  const gradient: [string, string] = itinerary?.gradientColors ?? ["#F0427A", "#8B5CF6"];

  const handleReplaceStop = useCallback(async (stopId: string) => {
    if (!itinerary || replacingId) return;
    setReplacingId(stopId);
    try {
      const updated = await replaceStop(itinerary, stopId);
      setItinerary(updated);
    } catch {
      Alert.alert("Couldn't replace stop", "Check your connection and try again.");
    } finally {
      setReplacingId(null);
    }
  }, [itinerary, replacingId]);

  const handleSave = useCallback(async () => {
    if (!itinerary || savedOk) return;
    await addSavedDate({
      id: itinerary.id, title: itinerary.dateTitle,
      description: `${itinerary.timeline.length}-stop date in ${itinerary.city} · ${itinerary.totalTime}`,
      category: itinerary.dateType as any,
      estimatedCost: itinerary.estimatedBudget, estimatedTime: itinerary.totalTime, emoji: "🎡",
      itinerary,
    }).catch(() => {});
    setSavedOk(true);
    setTimeout(() => setSavedOk(false), 3000);
  }, [itinerary, savedOk, addSavedDate]);

  const handleAddToCalendar = useCallback(async () => {
    if (!itinerary) return;
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
    try {
      await Promise.all(
        itinerary.timeline
          .filter(s => s.type !== "departure")
          .map(s => addEvent(dateStr, {
            title: `${s.emoji} ${s.title}${s.venue ? ` — ${s.venue}` : ""}`,
            time: s.time, color: gradient[0], emoji: s.emoji, type: "date",
          })),
      );
      Alert.alert("Added to shared calendar ❤️", `${itinerary.timeline.length - 1} stops saved.`);
    } catch {
      Alert.alert("Error", "Couldn't add to calendar. Try again.");
    }
  }, [itinerary, addEvent, gradient]);

  const handleNavigate = useCallback(() => {
    if (!itinerary) return;
    const first = itinerary.timeline.find(s => s.type !== "departure" && (s.lat != null || s.address));
    if (!first) { Alert.alert("No navigation info", "This date doesn't have an address."); return; }
    openNav(first.lat, first.lon, first.address, first.venue);
  }, [itinerary]);

  const handleShare = useCallback(() => {
    if (!itinerary) return;
    const stops = itinerary.timeline
      .map(s => `${s.time} ${s.emoji} ${s.title}${s.venue ? ` — ${s.venue}` : ""}`)
      .join("\n");
    Share.share({
      message: `🎡 ${itinerary.dateTitle}\n\n${stops}\n\nBudget: ${itinerary.estimatedBudget}\n\nPlanned with Us+ 💕`,
    }).catch(() => {});
  }, [itinerary]);

  // ── Loading screen ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.header, { paddingTop: insets.top + 12, borderBottomColor: colors.border + "40" }]}>
          <Pressable style={S.headerBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color={colors.foreground} />
          </Pressable>
          <Text style={[S.headerTitle, { color: colors.foreground }]}>Your Date</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 36 }}>
          <LinearGradient
            colors={["#F0427A", "#8B5CF6"]}
            style={{ width: 80, height: 80, borderRadius: 24, alignItems: "center", justifyContent: "center", marginBottom: 28 }}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          >
            <Ionicons name="sparkles" size={36} color="#fff" />
          </LinearGradient>
          <Text style={{ fontSize: 22, fontWeight: "900", color: colors.foreground, textAlign: "center", marginBottom: 6 }}>
            Planning your perfect date...
          </Text>
          <Text style={{ fontSize: 14, color: colors.mutedForeground, textAlign: "center", marginBottom: 40, lineHeight: 20 }}>
            Your personal concierge is on it
          </Text>
          <View style={{ alignSelf: "stretch", gap: 18 }}>
            {CONCIERGE_STEPS.map((step, i) => {
              const isDone   = i < activeStep;
              const isActive = i === activeStep;
              return (
                <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <View style={{
                    width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center",
                    backgroundColor: isDone ? "#22C55E18" : isActive ? colors.primary + "18" : colors.card,
                    borderWidth: 1.5,
                    borderColor: isDone ? "#22C55E50" : isActive ? colors.primary + "60" : colors.border + "40",
                  }}>
                    {isDone   ? <Ionicons name="checkmark" size={18} color="#22C55E" />
                     : isActive ? <ActivityIndicator size="small" color={colors.primary} />
                     : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border + "80" }} />}
                  </View>
                  <Text style={{
                    fontSize: 15, flex: 1,
                    fontWeight: isDone || isActive ? "700" : "400",
                    color: isDone ? "#22C55E" : isActive ? colors.foreground : colors.mutedForeground,
                  }}>
                    {step.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    );
  }

  // ── Nothing to show ─────────────────────────────────────────────────────────
  // Reached only when no itinerary was ever requested from this device (e.g.
  // a direct deep link) — real generation failures no longer land here since
  // generateDateItinerary always resolves with at least a fallback plan.
  if (loadError || !itinerary) {
    const title    = "No itinerary yet";
    const subtitle = 'Spin the Date Wheel and tap "Create Our Itinerary" to get started.';
    const icon: any = "calendar-outline";
    return (
      <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 16, padding: 32 }]}>
        <Ionicons name={icon} size={56} color={colors.mutedForeground} />
        <Text style={{ fontSize: 18, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>
          {title}
        </Text>
        <Text style={{ color: colors.mutedForeground, textAlign: "center", lineHeight: 20 }}>
          {subtitle}
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border }}
        >
          <Ionicons name="arrow-back" size={16} color={colors.foreground} />
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }}>Back to Wheel</Text>
        </Pressable>
      </View>
    );
  }

  // ── Derived state ────────────────────────────────────────────────────────────
  const nightIn    = isNightIn(itinerary);
  const total      = budgetTotal(itinerary.budgetBreakdown);
  const isFaith    = ["christian", "catholic", "lds", "jewish", "muslim"].includes(user?.faithPreference ?? "");
  const modeLabel  = itinerary.dateType === "night-out" ? "Night Out"
    : itinerary.dateType === "night-in" ? "Night In" : "Surprise Date";

  // ── Collapsible section content helpers ─────────────────────────────────────
  const smartExtrasSubtitle = itinerary.whatToWear
    ? firstSentence(itinerary.whatToWear)
    : "What to wear & bring";

  const budgetSubtitle = `$${total} estimated total`;

  const backupSubtitle = itinerary.backupPlan
    ? firstSentence(itinerary.backupPlan)
    : "Contingency plans";

  const memorySubtitle = firstSentence(itinerary.memoryMoment);
  const convoSubtitle  = `"${firstSentence(itinerary.endOfNight?.conversationQuestion)}"`;

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 12, borderBottomColor: colors.border + "40" }]}>
        <Pressable style={S.headerBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Your Date</Text>
        <Pressable style={S.headerBtn} onPress={handleShare}>
          <Ionicons name="share-outline" size={22} color={colors.foreground} />
        </Pressable>
      </View>

      {/* Non-blocking backup-itinerary note — no mention of errors/Firebase/timeouts. */}
      {itinerary.usedFallback && showFallbackNote && (
        <View style={[S.fallbackNote, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "2E" }]}>
          <Ionicons name="sparkles-outline" size={16} color={colors.primary} />
          <Text style={[S.fallbackNoteTxt, { color: colors.foreground }]}>We created a backup itinerary so you can keep planning your date.</Text>
          <Pressable onPress={() => setShowFallbackNote(false)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Dismiss">
            <Ionicons name="close" size={16} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}

      <Animated.ScrollView
        style={{ opacity: fadeIn }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 160 }}
      >
        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <LinearGradient
          colors={[gradient[0], gradient[1], "#0a0614"]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.hero}
        >
          <View style={[S.modeBadge, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
            <Text style={S.modeBadgeText}>{modeLabel}</Text>
          </View>
          <Text style={S.heroTitle}>{itinerary.dateTitle}</Text>
          <View style={S.infoGrid}>
            <InfoTile emoji="💰" label="Budget"   value={itinerary.estimatedBudget} />
            <InfoTile emoji="🕒" label="Duration" value={itinerary.totalTime} />
            {!nightIn && itinerary.drivingTime && (
              <InfoTile emoji="🚗" label="Driving" value={itinerary.drivingTime} />
            )}
            <InfoTile emoji="❤️" label="Romance"  value={`${itinerary.romanticScore}/10`} />
          </View>
        </LinearGradient>

        {/* ── Timeline ─────────────────────────────────────────────────────── */}
        <View style={S.timelineSection}>
          <Text style={[S.sectionLabel, { color: colors.foreground }]}>Your Evening</Text>
          {itinerary.timeline.map((stop, i) => (
            <StopCard
              key={stop.id}
              stop={stop}
              isLast={i === itinerary.timeline.length - 1}
              replacing={replacingId === stop.id}
              gradient={gradient}
              onReplace={handleReplaceStop}
              colors={colors}
            />
          ))}
        </View>

        {/* ── Collapsible details ───────────────────────────────────────────── */}
        <View style={S.accordionSection}>
          <Text style={[S.accordionLabel, { color: colors.mutedForeground }]}>More Details</Text>

          {/* Smart Extras */}
          <CollapsibleSection
            icon="shirt-outline"
            title="Smart Extras"
            subtitle={smartExtrasSubtitle}
            accent="#F59E0B"
            colors={colors}
          >
            <View style={{ gap: 12 }}>
              <View>
                <Text style={[CS.detailLabel, { color: colors.mutedForeground }]}>WHAT TO WEAR</Text>
                <Text style={[CS.detailText, { color: colors.foreground }]}>{itinerary.whatToWear}</Text>
              </View>
              {itinerary.whatToBring?.length > 0 && (
                <View>
                  <Text style={[CS.detailLabel, { color: colors.mutedForeground }]}>BRING</Text>
                  <View style={CS.chipRow}>
                    {itinerary.whatToBring.map(item => (
                      <View key={item} style={[CS.bringChip, { backgroundColor: colors.background, borderColor: colors.border + "60" }]}>
                        <Text style={[CS.bringChipTxt, { color: colors.foreground }]}>{item}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </CollapsibleSection>

          {/* Budget */}
          <CollapsibleSection
            icon="wallet-outline"
            title="Budget Breakdown"
            subtitle={budgetSubtitle}
            accent="#22C55E"
            colors={colors}
          >
            <View style={{ gap: 0 }}>
              {itinerary.budgetBreakdown.map((row, i) => (
                <View
                  key={row.label}
                  style={[CS.budgetRow, {
                    borderBottomColor: colors.border + "30",
                    borderBottomWidth: i < itinerary.budgetBreakdown.length - 1 ? 1 : 0,
                  }]}
                >
                  <Text style={[CS.budgetLabel, { color: colors.foreground }]}>{row.label}</Text>
                  <Text style={[CS.budgetCost, { color: colors.foreground }]}>${row.cost}</Text>
                </View>
              ))}
              <View style={[CS.budgetTotal, { borderTopColor: colors.border + "60" }]}>
                <Text style={[CS.budgetTotalLabel, { color: "#22C55E" }]}>Estimated Total</Text>
                <Text style={[CS.budgetTotalCost, { color: "#22C55E" }]}>${total}</Text>
              </View>
            </View>
          </CollapsibleSection>

          {/* Backup Plan */}
          {(itinerary.rainPlan || itinerary.backupPlan) && (
            <CollapsibleSection
              icon="umbrella-outline"
              title="Backup Plan"
              subtitle={backupSubtitle}
              accent="#06B6D4"
              colors={colors}
            >
              <View style={{ gap: 10 }}>
                {!nightIn && itinerary.rainPlan && (
                  <View>
                    <Text style={[CS.detailLabel, { color: "#06B6D4" }]}>IF WEATHER CHANGES</Text>
                    <Text style={[CS.detailText, { color: colors.foreground }]}>{itinerary.rainPlan}</Text>
                  </View>
                )}
                {itinerary.backupPlan && (
                  <View>
                    <Text style={[CS.detailLabel, { color: "#F59E0B" }]}>IF A SPOT IS CLOSED</Text>
                    <Text style={[CS.detailText, { color: colors.foreground }]}>{itinerary.backupPlan}</Text>
                  </View>
                )}
              </View>
            </CollapsibleSection>
          )}

          {/* Memory Moment */}
          {itinerary.memoryMoment && (
            <CollapsibleSection
              icon="camera-outline"
              title="Memory Moment"
              subtitle={memorySubtitle}
              accent={gradient[0]}
              colors={colors}
            >
              <Text style={[CS.detailText, { color: colors.foreground }]}>{itinerary.memoryMoment}</Text>
            </CollapsibleSection>
          )}

          {/* Conversation */}
          {itinerary.endOfNight?.conversationQuestion && (
            <CollapsibleSection
              icon="chatbubble-outline"
              title="Conversation Starter"
              subtitle={convoSubtitle}
              accent="#8B5CF6"
              colors={colors}
            >
              <Text style={[CS.quoteText, { color: colors.foreground, borderColor: "#8B5CF640" }]}>
                "{itinerary.endOfNight.conversationQuestion}"
              </Text>
            </CollapsibleSection>
          )}

          {/* End of Night */}
          {itinerary.endOfNight && (
            <CollapsibleSection
              icon="moon-outline"
              title="End of Night"
              subtitle="How to close the night"
              accent="#EC4899"
              colors={colors}
            >
              <View style={{ gap: 10 }}>
                {isFaith && itinerary.endOfNight.prayer && (
                  <View>
                    <Text style={[CS.detailLabel, { color: "#10B981" }]}>PRAYER TOGETHER</Text>
                    <Text style={[CS.detailText, { color: colors.foreground }]}>{itinerary.endOfNight.prayer}</Text>
                  </View>
                )}
                {itinerary.endOfNight.challenge && (
                  <View>
                    <Text style={[CS.detailLabel, { color: "#F0427A" }]}>SMALL CHALLENGE</Text>
                    <Text style={[CS.detailText, { color: colors.foreground }]}>{itinerary.endOfNight.challenge}</Text>
                  </View>
                )}
                {itinerary.endOfNight.photoReminder && (
                  <View>
                    <Text style={[CS.detailLabel, { color: "#EC4899" }]}>PHOTO REMINDER</Text>
                    <Text style={[CS.detailText, { color: colors.foreground }]}>{itinerary.endOfNight.photoReminder}</Text>
                  </View>
                )}
              </View>
            </CollapsibleSection>
          )}
        </View>
      </Animated.ScrollView>

      {/* ── Bottom bar ───────────────────────────────────────────────────────── */}
      <View style={[S.bottomBar, {
        paddingBottom: insets.bottom + 10,
        backgroundColor: colors.background,
        borderTopColor: colors.border + "40",
      }]}>
        <View style={S.iconRow}>
          <Pressable style={[S.iconBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={handleSave}>
            <Ionicons name={savedOk ? "bookmark" : "bookmark-outline"} size={18} color={savedOk ? colors.primary : colors.foreground} />
            <Text style={[S.iconLabel, { color: savedOk ? colors.primary : colors.mutedForeground }]}>
              {savedOk ? "Saved!" : "Save"}
            </Text>
          </Pressable>
          <Pressable style={[S.iconBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={handleAddToCalendar}>
            <Ionicons name="calendar-outline" size={18} color={colors.foreground} />
            <Text style={[S.iconLabel, { color: colors.mutedForeground }]}>Calendar</Text>
          </Pressable>
          {!nightIn && (
            <Pressable style={[S.iconBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={handleNavigate}>
              <Ionicons name="navigate-outline" size={18} color={colors.foreground} />
              <Text style={[S.iconLabel, { color: colors.mutedForeground }]}>Navigate</Text>
            </Pressable>
          )}
          <Pressable style={[S.iconBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={handleShare}>
            <Ionicons name="share-outline" size={18} color={colors.foreground} />
            <Text style={[S.iconLabel, { color: colors.mutedForeground }]}>Share</Text>
          </Pressable>
        </View>

        <Pressable style={S.spinBtn} onPress={() => router.back()}>
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.spinGrad}>
            <Text style={{ fontSize: 18 }}>🎡</Text>
            <Text style={S.spinTxt}>Spin Again</Text>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

// ── Stop card styles (SC) ──────────────────────────────────────────────────────
const SC = StyleSheet.create({
  wrap:      { flexDirection: "row", gap: 10, marginBottom: 0 },
  rail:      { width: 18, alignItems: "center", paddingTop: 14 },
  dot:       { width: 12, height: 12, borderRadius: 6, flexShrink: 0 },
  line:      { flex: 1, width: 2, marginTop: 5, marginBottom: -10 },
  card:      { flex: 1, borderRadius: 18, borderWidth: 1, padding: 14, gap: 8, marginBottom: 14 },

  header:    { flexDirection: "row", alignItems: "center", gap: 8 },
  time:      { fontSize: 10, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.6, minWidth: 50 },
  emoji:     { fontSize: 18 },
  title:     { flex: 1, fontSize: 14, fontWeight: "800" },

  driveChip: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  driveText: { fontSize: 12, fontWeight: "700" },

  venueBox:  { borderRadius: 11, borderWidth: 1, padding: 10, gap: 4 },
  venueLine: { flexDirection: "row", alignItems: "center", gap: 5 },
  venueName: { flex: 1, fontSize: 13, fontWeight: "800" },
  venueAddr: { fontSize: 11, lineHeight: 14, marginLeft: 17 },
  chips:     { flexDirection: "row", flexWrap: "wrap", gap: 8, marginLeft: 17, marginTop: 2 },
  chip:      { flexDirection: "row", alignItems: "center", gap: 3 },
  chipTxt:   { fontSize: 11, fontWeight: "600" },

  desc:      { fontSize: 12, lineHeight: 17, fontStyle: "italic" },

  actions:   { flexDirection: "row", gap: 8, marginTop: 2 },
  navBtn:    { flex: 1, borderRadius: 10, overflow: "hidden" },
  navGrad:   { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 9 },
  navTxt:    { fontSize: 12, fontWeight: "800", color: "#fff" },
  replBtn:   { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 10, borderWidth: 1, paddingVertical: 9 },
  replTxt:   { fontSize: 12, fontWeight: "600" },
  iconBtn:   { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 10, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 12 },
});

// ── Collapsible section styles (CS) ───────────────────────────────────────────
const CS = StyleSheet.create({
  card:           { borderRadius: 16, borderWidth: 1, overflow: "hidden", marginBottom: 8 },
  header:         { flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  iconBox:        { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  title:          { fontSize: 14, fontWeight: "800" },
  subtitle:       { fontSize: 11, marginTop: 1 },
  body:           { paddingHorizontal: 14, paddingBottom: 14, gap: 0 },

  detailLabel:    { fontSize: 9, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 4 },
  detailText:     { fontSize: 13, lineHeight: 19 },
  quoteText:      { fontSize: 14, lineHeight: 21, fontStyle: "italic", borderLeftWidth: 3, paddingLeft: 12 },

  chipRow:        { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  bringChip:      { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  bringChipTxt:   { fontSize: 12, fontWeight: "600" },

  budgetRow:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 9 },
  budgetLabel:    { fontSize: 13, fontWeight: "500" },
  budgetCost:     { fontSize: 13, fontWeight: "700" },
  budgetTotal:    { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 10, marginTop: 2, borderTopWidth: 1.5 },
  budgetTotalLabel:{ fontSize: 13, fontWeight: "800" },
  budgetTotalCost: { fontSize: 17, fontWeight: "900" },
});

// ── Hero tile styles (HH) ──────────────────────────────────────────────────────
const HH = StyleSheet.create({
  tile:       { borderRadius: 12, padding: 10, gap: 3, alignItems: "center", flex: 1, minWidth: 72 },
  tileEmoji:  { fontSize: 16 },
  tileLabel:  { fontSize: 9, fontWeight: "700", color: "rgba(255,255,255,0.5)", textTransform: "uppercase", letterSpacing: 0.4 },
  tileValue:  { fontSize: 12, fontWeight: "800", color: "#fff", textAlign: "center" },
});

// ── Screen styles (makeStyles) ─────────────────────────────────────────────────
const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root:            { flex: 1 },
  header:          { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitle:     { flex: 1, fontSize: 18, fontWeight: "800", textAlign: "center" },
  headerBtn:       { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  fallbackNote:    { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, marginTop: 10, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11 },
  fallbackNoteTxt: { flex: 1, fontSize: 13, fontWeight: "600", lineHeight: 18 },
  hero:            { padding: 22, paddingTop: 26, gap: 12 },
  modeBadge:       { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  modeBadgeText:   { fontSize: 10, fontWeight: "800", color: "#fff", textTransform: "uppercase", letterSpacing: 0.7 },
  heroTitle:       { fontSize: 24, fontWeight: "900", color: "#fff", lineHeight: 30 },
  infoGrid:        { flexDirection: "row", gap: 6 },
  timelineSection: { paddingHorizontal: 14, paddingTop: 20, gap: 0 },
  sectionLabel:    { fontSize: 17, fontWeight: "900", marginBottom: 10, letterSpacing: -0.3 },
  accordionSection:{ paddingHorizontal: 14, paddingTop: 8 },
  accordionLabel:  { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 10, marginLeft: 2 },
  bottomBar:       { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 14, paddingTop: 12, borderTopWidth: 1, gap: 8 },
  iconRow:         { flexDirection: "row", gap: 8 },
  iconBtn:         { flex: 1, alignItems: "center", gap: 3, paddingVertical: 9, borderRadius: 13, borderWidth: 1 },
  iconLabel:       { fontSize: 10, fontWeight: "700" },
  spinBtn:         { borderRadius: 16, overflow: "hidden" },
  spinGrad:        { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 14 },
  spinTxt:         { fontSize: 16, fontWeight: "900", color: "#fff" },
});

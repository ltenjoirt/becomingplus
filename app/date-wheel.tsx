import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Share, Linking,
  Animated, Easing, Alert, ActivityIndicator, Platform, Modal, TextInput,
  useWindowDimensions, Vibration,
} from "react-native";
import Svg, { Circle, Path, Defs, RadialGradient, Stop, Line } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useDatePreferences } from "../context/DatePreferencesContext";
import { useCalendar } from "../context/CalendarContext";
import { useSavedDates, type SavedDate } from "../context/SavedDatesContext";
import { usePlannedDates, type PlannedDate } from "../context/PlannedDatesContext";
import { ThemeColors } from "../constants/Themes";
import {
  Coords, PlaceResult, PlaceCategory, EventResult, CATEGORY_META,
  requestLocationPermission, getCurrentCoords, reverseGeocodeCity,
  fetchNearbyPlaces, fetchNearbyEvents, fetchTargetedVenues, budgetTagsToMaxPriceLevel,
} from "../lib/locationService";
import {
  WheelCategory, FilterTag, DateIdeaTemplate, DateMode,
  MoodOption, MOOD_OPTIONS, calculateMatchScore,
  DATE_IDEAS_DB, getModeCategories,
  getIdeasForCategory, getIdeasForMode, getIdeasForModes, getStrictMatchingIdeas, weightedPick,
  VIBE_FILTER_TAGS, BUDGET_TAGS,
} from "../lib/dateIdeasDb";
import {
  LANDABLE_CATEGORIES, LANDING_COLLAPSE,
  combineInterestCategories, poolCategoriesFor,
} from "../lib/dateCategoryPrefs";
import { ONBOARDING_ACTIVITY_IDS, ACTIVITY_BY_ID, labelForActivity } from "../constants/dateActivities";
import {
  fireItineraryInBackground,
  cancelBackgroundItinerary,
  setPendingAnchor,
} from "../lib/dateItineraryService";

const TAB_BAR_HEIGHT = 80;

// ── Exported types ─────────────────────────────────────────────────────────────

export type DateCategory =
  | "night-in" | "night-out" | "budget" | "faith"
  | "adventure" | "food" | "fitness" | "creative" | "location"
  | "romantic" | "home" | "outdoors" | "fun" | "entertainment";

export type DateIdea = {
  id:            string;
  title:         string;
  description:   string;
  category:      DateCategory;
  estimatedCost: string;
  estimatedTime: string;
  emoji:         string;
  wheelCategory?: WheelCategory;
  foodIdea?:          string;
  activity?:          string;
  conversationPrompt?: string;
  locationName?: string;
  distance?:     string;
  address?:      string;
  phone?:        string;
  lat?:          number;
  lon?:          number;
  openNow?:      boolean;
  whyItFits?:    string;
  cuisine?:      string;
  comboEmoji?:        string;
  comboTitle?:        string;
  comboLocationName?: string;
  comboDistance?:     string;
  comboLat?:          number;
  comboLon?:          number;
  comboCost?:         string;
};

type LocationStatus = "idle" | "requesting" | "granted" | "denied";
type WheelMode = "night-out" | "night-in" | "surprise";

// ── Visual wheel segments (7 categories) ──────────────────────────────────────

type VisualSegment = {
  label:    string;
  category: WheelCategory;
  color:    string;
  icon:     keyof typeof Ionicons.glyphMap;
};

const VISUAL_SEGMENTS: VisualSegment[] = [
  { label: "Dinner",         category: "food",          color: "#F0427A", icon: "restaurant-outline" },
  { label: "Adventure",      category: "adventure",     color: "#22C55E", icon: "compass-outline"    },
  { label: "Stay In",        category: "home",          color: "#06B6D4", icon: "home-outline"       },
  { label: "Creative",       category: "creative",      color: "#F59E0B", icon: "brush-outline"      },
  { label: "Entertainment",  category: "entertainment", color: "#8B5CF6", icon: "film-outline"       },
  { label: "Coffee",         category: "food",          color: "#FF6B35", icon: "cafe-outline"       },
  { label: "Surprise",       category: "fun",           color: "#EC4899", icon: "shuffle-outline"    },
];

const SEGMENT_GRADIENT: Record<string, [string, string]> = {
  "Dinner":        ["#F0427A", "#FF6B35"],
  "Adventure":     ["#22C55E", "#10B981"],
  "Stay In":       ["#06B6D4", "#3B82F6"],
  "Creative":      ["#F59E0B", "#FF6B35"],
  "Entertainment": ["#8B5CF6", "#6366F1"],
  "Coffee":        ["#FF6B35", "#F59E0B"],
  "Surprise":      ["#EC4899", "#8B5CF6"],
};

const MODE_OPTIONS: { mode: WheelMode; label: string; icon: keyof typeof Ionicons.glyphMap; desc: string }[] = [
  { mode: "night-out", label: "Night Out",   icon: "moon-outline",    desc: "Real spots nearby"  },
  { mode: "night-in",  label: "Night In",    icon: "home-outline",    desc: "Stay home"          },
  { mode: "surprise",  label: "Anything",    icon: "shuffle-outline", desc: "Surprise us"        },
];

const CATEGORY_TO_PLACES: Partial<Record<WheelCategory, PlaceCategory[]>> = {
  food:          ["restaurant", "cafe", "dessert", "bar"],
  fun:           ["bowling", "arcade", "mini_golf", "go_kart", "escape_room", "axe_throwing", "trampoline", "skating", "karaoke"],
  entertainment: ["cinema", "museum", "theatre", "art_gallery", "music_venue"],
  outdoors:      ["park"],
  adventure:     ["climbing", "dance", "skating"],
};

const HISTORY_KEY          = "usplus_date_history_v1";
const PREFS_STORAGE_KEY    = "usplus_date_prefs_v2";
const CACHE_TTL            = 20 * 60 * 1000;

// ── Helpers ────────────────────────────────────────────────────────────────────

function openDirections(lat: number, lon: number, name: string) {
  const url = Platform.OS === "ios"
    ? `maps://0,0?daddr=${lat},${lon}`
    : `https://maps.google.com/?daddr=${lat},${lon}&travelmode=driving`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://maps.google.com/?daddr=${lat},${lon}`));
}

function formatDisplayDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      weekday: "long", month: "long", day: "numeric", year: "numeric",
    });
  } catch { return dateStr; }
}

function defaultDateStr(): string {
  const t = new Date(); t.setDate(t.getDate() + 1);
  return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`;
}

function fmtDist(mi: number): string {
  if (mi < 0.1) return "< 0.1 mi";
  if (mi < 10)  return `${mi.toFixed(1)} mi`;
  return `${Math.round(mi)} mi`;
}

// ── Geometry ───────────────────────────────────────────────────────────────────

function polarToXY(cx: number, cy: number, angleDeg: number, r: number) {
  const rad = (angleDeg - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function pieSegmentPath(cx: number, cy: number, R: number, i: number, N: number): string {
  const deg   = 360 / N;
  const start = polarToXY(cx, cy, i * deg, R);
  const end   = polarToXY(cx, cy, (i + 1) * deg, R);
  const large = deg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors, darkMode: boolean) => StyleSheet.create({
  container:     { flex: 1, backgroundColor: c.background },

  // Header
  header:        {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 20,
    paddingBottom: 8, borderBottomWidth: 0,
  },
  headerTitle:   { fontSize: 20, fontWeight: "800", color: c.foreground, flex: 1, textAlign: "center" },
  headerBtn:     { width: 40, height: 40, alignItems: "center", justifyContent: "center" },

  // Second row: current location + Filters
  locRow:        { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 10, gap: 10 },
  cityPill:      { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "60" },
  cityPillText:  { fontSize: 13, fontWeight: "700", color: c.foreground },
  prefsPill:     { marginLeft: "auto" as any, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.border + "60" },
  prefsPillText: { fontSize: 12, fontWeight: "700", color: c.mutedForeground },

  // Wheel area
  wheelWrap:     { alignItems: "center" },
  pointerWrap:   { width: "100%", alignItems: "center", marginBottom: 2 },
  wheelCanvas:   { alignItems: "center", justifyContent: "center" },
  wheelShadow:   { shadowColor: "#F0427A", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.18, shadowRadius: 28, elevation: 16 },
  wheelCenter:   { position: "absolute", alignItems: "center", justifyContent: "center", shadowColor: "#06B6D4", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.7, shadowRadius: 14, elevation: 10 },

  // Spin button
  spinWrap:      { paddingHorizontal: 20, paddingBottom: 8 },
  spinBtn:       { borderRadius: 22, overflow: "hidden" },
  spinBtnGrad:   { paddingVertical: 18, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10 },
  spinBtnText:   { fontSize: 17, fontWeight: "800", color: "#fff", letterSpacing: 0.2 },

  // Result bottom sheet
  resultSheet:   {
    position: "absolute", left: 0, right: 0, bottom: 0,
    backgroundColor: c.background,
    borderTopLeftRadius: 32, borderTopRightRadius: 32,
    shadowColor: "#000", shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.12, shadowRadius: 24, elevation: 24,
    borderTopWidth: 1, borderColor: c.border + "30",
  },
  sheetHandle:   { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: "center", marginTop: 12, marginBottom: 4 },
  sheetScroll:   { maxHeight: "70%" as any },
  sheetContent:  { paddingHorizontal: 20, gap: 16 },

  // Result card header
  resultHero:    { borderRadius: 24, overflow: "hidden", marginTop: 8 },
  resultHeroGrad:{ padding: 22, gap: 8 },
  resultHeroTop: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  resultIconBox: { width: 56, height: 56, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  resultTitleCol:{ flex: 1, gap: 4 },
  resultLabel:   { fontSize: 10, fontWeight: "700", color: "rgba(255,255,255,0.65)", textTransform: "uppercase", letterSpacing: 1 },
  resultTitle:   { fontSize: 20, fontWeight: "800", color: "#fff", lineHeight: 25 },
  resultCatPill: { alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  resultCatText: { fontSize: 12, fontWeight: "700", color: "#fff" },

  // Info grid
  infoGrid:      { flexDirection: "row", backgroundColor: c.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: c.border + "40" },
  infoCell:      { flex: 1, alignItems: "center", gap: 4 },
  infoDivider:   { width: 1, height: 36, backgroundColor: c.border + "80" },
  infoLabel:     { fontSize: 9, fontWeight: "700", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 },
  infoValue:     { fontSize: 13, fontWeight: "800", color: c.foreground, textAlign: "center" },

  // Address / open row
  addrRow:       { flexDirection: "row", alignItems: "center", gap: 6 },
  addrText:      { fontSize: 12, color: c.mutedForeground, flex: 1, lineHeight: 17 },
  openBadge:     { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: "#22C55E18", borderWidth: 1, borderColor: "#22C55E40" },
  closedBadge:   { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: "#EF444418", borderWidth: 1, borderColor: "#EF444440" },
  badgeText:     { fontSize: 11, fontWeight: "700", color: c.foreground },

  // Description / why box
  descText:      { fontSize: 14, color: c.mutedForeground, lineHeight: 21 },
  whyBox:        { backgroundColor: c.primary + "0D", borderRadius: 14, padding: 14, gap: 4, borderWidth: 1, borderColor: c.primary + "20" },
  whyLabel:      { fontSize: 10, fontWeight: "800", color: c.primary, textTransform: "uppercase", letterSpacing: 0.5 },
  whyText:       { fontSize: 13, color: c.foreground, lineHeight: 19 },

  // Night-in extras
  nightInBox:    { backgroundColor: c.card, borderRadius: 14, padding: 14, gap: 10, borderWidth: 1, borderColor: c.border + "50" },
  nightInLabel:  { fontSize: 10, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 },
  nightInText:   { fontSize: 13, color: c.foreground, lineHeight: 18 },

  // Combo
  comboBox:      { backgroundColor: c.card, borderRadius: 14, padding: 14, gap: 8, borderWidth: 1, borderColor: c.border + "50" },
  comboLabel:    { fontSize: 10, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 },

  // Secondary action toolbar — lightweight, icon-first, no filled
  // backgrounds, evenly spaced beneath the primary CTA (never competes with it).
  secondaryToolbar: { flexDirection: "row", justifyContent: "space-around", marginTop: 14 },
  secondaryBtn:     { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 10 },
  secondaryBtnText: { fontSize: 12.5, fontWeight: "600", color: c.mutedForeground },

  // Plan / Spin Again buttons
  planBtn:       { borderRadius: 18, overflow: "hidden" },
  planBtnGrad:   { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  planBtnText:   { fontSize: 16, fontWeight: "800", color: "#fff" },
  spinAgainBtn:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 18, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.border + "60" },
  spinAgainText: { fontSize: 15, fontWeight: "700", color: c.foreground },

  // Fetching overlay
  fetchRow:      { flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center", paddingVertical: 6 },
  fetchText:     { fontSize: 13, color: c.mutedForeground },

  // Preferences sheet — maxHeight is set against the Modal's full-screen flex:1
  // overlay (a definite-size ancestor), so the 90% cap and the ScrollView's
  // flex:1 below both resolve correctly and the sheet never clips content.
  prefsSheet:    { backgroundColor: c.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 0, maxHeight: "90%" },
  prefsGroup:    { gap: 12 },
  prefsLabel:    { fontSize: 12, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.6 },
  prefsChipRow:  { flexDirection: "row", flexWrap: "wrap", rowGap: 10, columnGap: 10, alignItems: "flex-start" },
  prefsChip:     { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 22, borderWidth: 1.5, borderColor: c.border + "50", backgroundColor: c.card, alignSelf: "flex-start" },
  prefsChipText: { fontSize: 13.5, fontWeight: "600", color: c.mutedForeground },

  // Plan sheet
  planSheet:     { backgroundColor: c.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 44, gap: 14 },
  sheetTitle:    { fontSize: 20, fontWeight: "800", color: c.foreground },
  fieldLabel:    { fontSize: 11, fontWeight: "700", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  textInput:     { backgroundColor: c.card, borderRadius: 14, padding: 14, fontSize: 15, color: c.foreground, borderWidth: 1, borderColor: c.border + "60" },
  timePill:      { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: c.card, borderWidth: 1 },

  // Match score
  matchRow:      { flexDirection: "row", alignItems: "flex-start", backgroundColor: c.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: c.border + "40", gap: 12 },
  matchStarRow:  { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 7 },
  matchPct:      { fontSize: 16, fontWeight: "900", color: c.foreground, marginLeft: 6 },
  matchReasons:  { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  matchPill:     { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4 },
  matchPillText: { fontSize: 11, fontWeight: "600" },

  // Backdrop
  backdrop:      { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.35)" },
});

// ── Ported from date-history.tsx: Upcoming/Saved/Completed/Favorites tabs ──────
// Kept as local copies (not imports) — date-history.tsx stays untouched and
// still serves GrowTogetherDashboard's "View History" links for Date Night Quest.

type HubTab = "upcoming" | "saved" | "completed" | "favorites";

function hubCountdownLabel(dateStr: string, time: string): string {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    const lower = time.toLowerCase();
    const isPM  = lower.includes("pm");
    const clean = lower.replace(/[apm\s]/g, "");
    let hour    = Number(clean.split(":")[0]);
    if (isPM && hour !== 12) hour += 12;
    if (!isPM && hour === 12) hour = 0;
    const target = new Date(y, m - 1, d, hour, 0, 0);
    const ms     = target.getTime() - Date.now();
    if (ms <= 0) return "Today!";
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today!";
    if (days === 1) return "Tomorrow";
    return `${days} days away`;
  } catch {
    return "";
  }
}

function hubStarEmoji(n: number): string {
  return Array.from({ length: 5 }, (_, i) => i < n ? "⭐" : "☆").join("");
}

function HubReviewModal({
  date, visible, onClose, onSubmit,
}: {
  date: PlannedDate | null;
  visible: boolean;
  onClose: () => void;
  onSubmit: (rating: number, memory: string) => void;
}) {
  const { colors } = useTheme();
  const [rating, setRating] = useState(0);
  const [memory, setMemory] = useState("");

  if (!date) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{
          padding: 20, paddingTop: 28, flexDirection: "row", alignItems: "center",
          borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.card,
        }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.foreground }}>How was your date?</Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: 2 }}>{date.locationName ?? date.title}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} style={{ padding: 8 }}>
            <Text style={{ fontSize: 18, color: colors.mutedForeground }}>✕</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 24, gap: 24 }} showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: "center", paddingVertical: 8 }}>
            <Text style={{ fontSize: 52 }}>{date.emoji}</Text>
          </View>

          <View style={{ alignItems: "center", gap: 12 }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 1 }}>
              Rate Your Date
            </Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <Pressable key={n} onPress={() => setRating(n)}>
                  <Text style={{ fontSize: 36, opacity: n <= rating ? 1 : 0.3 }}>⭐</Text>
                </Pressable>
              ))}
            </View>
            {rating > 0 && (
              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>
                {["", "Could be better", "It was alright", "Pretty good!", "Really great!", "Best date ever! 🎉"][rating]}
              </Text>
            )}
          </View>

          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 1 }}>
              Write a Memory Together
            </Text>
            <TextInput
              style={{
                backgroundColor: colors.card,
                borderRadius: 16, padding: 16,
                fontSize: 15, color: colors.foreground,
                borderWidth: 1, borderColor: colors.border + "60",
                minHeight: 120, textAlignVertical: "top",
              }}
              value={memory}
              onChangeText={setMemory}
              multiline
              placeholder="What made this date special? A funny moment, something you learned, a feeling you want to remember…"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>
        </ScrollView>

        <View style={{ padding: 20, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border }}>
          <Pressable
            onPress={() => { if (rating > 0) onSubmit(rating, memory); }}
            style={[{ borderRadius: 16, overflow: "hidden" }, rating === 0 && { opacity: 0.4 }]}
            disabled={rating === 0}
          >
            <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingVertical: 16, alignItems: "center" }}>
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>Save Memory ❤️</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function HubUpcomingCard({ date, onCancel }: { date: PlannedDate; onCancel: () => void }) {
  const { colors } = useTheme();
  const countdown  = hubCountdownLabel(date.dateStr, date.time);
  const isToday    = countdown === "Today!";

  return (
    <View style={{
      backgroundColor: colors.card, borderRadius: 20, overflow: "hidden",
      marginBottom: 14,
      shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3,
    }}>
      {isToday && (
        <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingHorizontal: 16, paddingVertical: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: "800", color: "#fff", textAlign: "center", letterSpacing: 0.5 }}>🎉 DATE NIGHT IS TODAY!</Text>
        </LinearGradient>
      )}
      <View style={{ padding: 18, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: "#F0427A15", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 28 }}>{date.emoji}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 16, fontWeight: "800", color: colors.foreground, lineHeight: 22 }}>{date.title}</Text>
            {date.locationName && date.locationName !== date.title && (
              <Text style={{ fontSize: 13, color: colors.mutedForeground }}>{date.locationName}</Text>
            )}
          </View>
          <View style={{ backgroundColor: isToday ? "#F0427A18" : colors.background, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: isToday ? "#F0427A40" : colors.border }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: isToday ? "#F0427A" : colors.mutedForeground }}>{countdown}</Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.background, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
            <Ionicons name="calendar-outline" size={12} color={colors.mutedForeground} />
            <Text style={{ fontSize: 12, color: colors.mutedForeground, fontWeight: "600" }}>{date.dateDisplay}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.background, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
            <Ionicons name="time-outline" size={12} color={colors.mutedForeground} />
            <Text style={{ fontSize: 12, color: colors.mutedForeground, fontWeight: "600" }}>{date.time}</Text>
          </View>
          {date.estimatedCost && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.background, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
              <Text style={{ fontSize: 12 }}>💵</Text>
              <Text style={{ fontSize: 12, color: colors.mutedForeground, fontWeight: "600" }}>{date.estimatedCost}</Text>
            </View>
          )}
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          {date.lat != null && date.lon != null && (
            <Pressable
              style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 14, backgroundColor: colors.primary + "14", borderWidth: 1, borderColor: colors.primary + "40" }}
              onPress={() => openDirections(date.lat!, date.lon!, date.locationName ?? date.title)}
            >
              <Ionicons name="navigate-outline" size={14} color={colors.primary} />
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary }}>Navigate</Text>
            </Pressable>
          )}
          <Pressable
            style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 14, backgroundColor: "#EF444415", borderWidth: 1, borderColor: "#EF444430" }}
            onPress={onCancel}
          >
            <Ionicons name="close-circle-outline" size={14} color="#EF4444" />
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#EF4444" }}>Cancel Date</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function HubCompletedCard({ date, onReview, onRepeat, onToggleFav }: {
  date: PlannedDate;
  onReview: () => void;
  onRepeat: () => void;
  onToggleFav: () => void;
}) {
  const { colors } = useTheme();

  return (
    <View style={{
      backgroundColor: colors.card, borderRadius: 20, padding: 18, marginBottom: 14, gap: 12,
      shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2,
    }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: "#22C55E15", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 26 }}>{date.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }}>{date.title}</Text>
          <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>{date.dateDisplay} · {date.time}</Text>
          {date.rating != null && (
            <Text style={{ fontSize: 14, marginTop: 4 }}>{hubStarEmoji(date.rating)}</Text>
          )}
        </View>
        <Pressable onPress={onToggleFav} hitSlop={10}>
          <Ionicons name={date.isFavorite ? "heart" : "heart-outline"} size={22} color={date.isFavorite ? "#F0427A" : colors.mutedForeground} />
        </Pressable>
      </View>

      {date.memory && (
        <View style={{ backgroundColor: colors.background, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ fontSize: 11, fontWeight: "700", color: colors.mutedForeground, letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 6 }}>Memory</Text>
          <Text style={{ fontSize: 14, color: colors.foreground, lineHeight: 20 }}>{date.memory}</Text>
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 10 }}>
        {date.rating == null && (
          <Pressable
            style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 14, backgroundColor: "#F0427A15", borderWidth: 1, borderColor: "#F0427A30" }}
            onPress={onReview}
          >
            <Text style={{ fontSize: 14 }}>⭐</Text>
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#F0427A" }}>Rate It</Text>
          </Pressable>
        )}
        <Pressable
          style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 14, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border + "60" }}
          onPress={onRepeat}
        >
          <Ionicons name="repeat-outline" size={14} color={colors.mutedForeground} />
          <Text style={{ fontSize: 13, fontWeight: "700", color: colors.foreground }}>Repeat</Text>
        </Pressable>
      </View>
    </View>
  );
}

function HubSavedCard({ saved, onRemove }: { saved: SavedDate; onRemove: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 10, gap: 10, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#F0427A15", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 22 }}>{saved.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }}>{saved.locationName ?? saved.title}</Text>
          {saved.address && <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>{saved.address}</Text>}
          <View style={{ flexDirection: "row", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
            {saved.estimatedCost && <Text style={{ fontSize: 11, color: colors.mutedForeground }}>💵 {saved.estimatedCost}</Text>}
            {saved.estimatedTime && <Text style={{ fontSize: 11, color: colors.mutedForeground }}>⏱ {saved.estimatedTime}</Text>}
            {saved.distance      && <Text style={{ fontSize: 11, color: colors.mutedForeground }}>📍 {saved.distance}</Text>}
          </View>
        </View>
        <Pressable hitSlop={10} onPress={onRemove}>
          <Ionicons name="bookmark" size={20} color="#F0427A" />
        </Pressable>
      </View>
      {saved.whyItFits && (
        <View style={{ backgroundColor: colors.background, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ fontSize: 12, color: colors.mutedForeground, lineHeight: 17 }}>{saved.whyItFits}</Text>
        </View>
      )}
      {saved.itinerary && (
        <Pressable
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 13, backgroundColor: "#6C63FF14", borderWidth: 1.5, borderColor: "#6C63FF50" }}
          onPress={() => (router as any).push(`/date-itinerary?savedId=${saved.firestoreId}`)}
        >
          <Ionicons name="map-outline" size={14} color="#6C63FF" />
          <Text style={{ fontSize: 13, fontWeight: "800", color: "#6C63FF" }}>View Full Plan</Text>
          <Ionicons name="chevron-forward" size={14} color="#6C63FF" />
        </Pressable>
      )}
    </View>
  );
}

type ComingSoonHubItem = { label: string; icon: keyof typeof Ionicons.glyphMap };
const COMING_SOON_HUB_ITEMS: ComingSoonHubItem[] = [
  { label: "Bucket List",      icon: "list-outline"      },
  { label: "Movie Night",      icon: "film-outline"      },
  { label: "Restaurant Picker",icon: "restaurant-outline"},
  { label: "Surprise Date",    icon: "gift-outline"      },
];

// ── Component ──────────────────────────────────────────────────────────────────

export default function DateWheelScreen() {
  const insets          = useSafeAreaInsets();
  const router          = useRouter();
  const { colors, darkMode } = useTheme();
  const { user }        = useUser();
  const {
    datePreferences, loading: prefsLoading, setMyInterests,
    myInterests, sharedInterests, partnerOnlyInterests,
  } = useDatePreferences();
  const S = useMemo(() => makeStyles(colors, darkMode), [colors, darkMode]);

  const myCode = user?.inviteCode ?? "";

  // ── Couple interest profile → weighted wheel categories ─────────────────────
  // Shared interests (both partners) weight 2; partner-only weight 1. Falls back
  // to my own interests before the couple profile has synced, so a just-onboarded
  // user never hits the "no prefs" gate.
  const preferredWeighted = useMemo(() => {
    if (sharedInterests.length > 0 || partnerOnlyInterests.length > 0) {
      return combineInterestCategories(sharedInterests, partnerOnlyInterests);
    }
    const mine = myInterests.length ? myInterests : (user?.interests ?? user?.favoriteActivities ?? []);
    return combineInterestCategories([], mine);
  }, [sharedInterests, partnerOnlyInterests, myInterests, user?.interests, user?.favoriteActivities]);
  const preferredCats = useMemo(() => preferredWeighted.map(w => w.category), [preferredWeighted]);
  const hasPrefs      = preferredCats.length > 0;
  // My own interests for pre-filling the editor (never the partner's).
  const myPicks = useMemo(
    () => (myInterests.length ? myInterests : (user?.interests ?? user?.favoriteActivities ?? [])),
    [myInterests, user?.interests, user?.favoriteActivities],
  );
  // Remember the last landed category so we don't land there twice in a row.
  const lastLandedCatRef = useRef<WheelCategory | null>(null);

  // Interest picker (shared by the one-time gate and the "edit" flow).
  const [catPickerMode, setCatPickerMode] = useState<null | "gate" | "edit">(null);
  const [catPickerSel,  setCatPickerSel]  = useState<string[]>([]);
  const [savingCats,    setSavingCats]    = useState(false);
  const openCatPicker = useCallback((mode: "gate" | "edit") => {
    setCatPickerSel(mode === "edit" ? [...myPicks] : []);
    setCatPickerMode(mode);
  }, [myPicks]);
  const toggleCatPick = (id: string) =>
    setCatPickerSel(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  // Persist MY interests only (never the partner's slot). After the one-time gate
  // we simply close — the live couple profile flips `hasPrefs`, so the next Spin
  // runs personalized.
  const onSaveCats = useCallback(async () => {
    if (savingCats || catPickerSel.length === 0) return;
    setSavingCats(true);
    try {
      await setMyInterests(catPickerSel);
      setCatPickerMode(null);
    } catch {
      Alert.alert("Couldn't save", "Please check your connection and try again.");
    } finally {
      setSavingCats(false);
    }
  }, [savingCats, catPickerSel, setMyInterests]);

  const { width: screenWidth } = useWindowDimensions();

  // Wheel geometry — fills the available width with side padding
  const WHEEL_SIZE = Math.round(Math.min(screenWidth - 32, 400));
  const WCX        = WHEEL_SIZE / 2;
  const WCY        = WHEEL_SIZE / 2;
  const WHEEL_R    = WHEEL_SIZE / 2 - 8;
  const HUB_R      = Math.round(WHEEL_R * 0.2);
  const N_SEGS     = VISUAL_SEGMENTS.length;

  const isFaith = ["christian", "catholic", "lds", "jewish", "muslim"].includes(user?.faithPreference ?? "");
  const { addSavedDate, isDateSaved, savedDates, removeSavedDate } = useSavedDates();
  const { addEvent } = useCalendar();
  const {
    upcomingDates, completedDates, favoriteDates,
    cancelDate, completeDate, toggleFavorite,
  } = usePlannedDates();

  // ── Hub tabs (Upcoming / Saved / Completed / Favorites) ──────────────────────
  const [hubTab,      setHubTab]      = useState<HubTab>("upcoming");
  const [reviewDate,  setReviewDate]  = useState<PlannedDate | null>(null);
  const [showReview,  setShowReview]  = useState(false);

  const HUB_TABS: { key: HubTab; label: string; emoji: string; count: number }[] = [
    { key: "upcoming",  label: "Upcoming",  emoji: "📅", count: upcomingDates.length  },
    { key: "saved",     label: "Saved",     emoji: "🔖", count: savedDates.length     },
    { key: "completed", label: "Completed", emoji: "✅", count: completedDates.length },
    { key: "favorites", label: "Favorites", emoji: "❤️", count: favoriteDates.length  },
  ];

  const hubDisplayList: PlannedDate[] =
    hubTab === "upcoming"  ? upcomingDates  :
    hubTab === "completed" ? completedDates :
    hubTab === "saved"     ? [] :
    favoriteDates;

  const openReview = (date: PlannedDate) => { setReviewDate(date); setShowReview(true); };
  const handleReviewSubmit = async (rating: number, memory: string) => {
    if (!reviewDate) return;
    await completeDate(reviewDate.id, { rating, memory });
    setShowReview(false);
    setReviewDate(null);
  };

  // ── Core state ────────────────────────────────────────────────────────────────
  const [locationStatus,      setLocationStatus]      = useState<LocationStatus>("idle");
  const [coords,               setCoords]               = useState<Coords | null>(null);
  const [city,                 setCity]                 = useState<string>("your area");
  const [distanceMi,           setDistanceMi]           = useState<number>(10);
  const [activeTags,           setActiveTags]           = useState<FilterTag[]>([]);
  // Date Type / Mood are multi-select — an empty activeModes array (or one
  // containing "surprise") means "no restriction", same as picking Anything.
  const [activeModes,          setActiveModes]          = useState<WheelMode[]>(["surprise"]);
  const [isSpinning,           setIsSpinning]           = useState(false);
  const [isFetching,           setIsFetching]           = useState(false);
  const [isCreatingItinerary,  setIsCreatingItinerary]  = useState(false);
  const [result,         setResult]         = useState<DateIdea | null>(null);
  const [landedSegment,  setLandedSegment]  = useState<VisualSegment | null>(null);
  const [history,        setHistory]        = useState<Record<string, number>>({});
  const [showResultSheet, setShowResultSheet] = useState(false);
  const [showPrefs,      setShowPrefs]      = useState(false);
  const [selectedDateResult, setSelectedDateResult] = useState<DateIdea | null>(null);
  const [showCalModal,   setShowCalModal]   = useState(false);
  const [calDateStr,     setCalDateStr]     = useState("");
  const [calTime,        setCalTime]        = useState("7:00 PM");
  const [activeMoods,    setActiveMoods]    = useState<string[]>([]);
  const [matchScore,     setMatchScore]     = useState<{ pct: number; stars: number; reasons: string[] } | null>(null);
  const [noMatches,      setNoMatches]      = useState(false);

  // ── Caches ────────────────────────────────────────────────────────────────────
  const placesCache      = useRef<PlaceResult[]>([]);
  const eventsCache      = useRef<EventResult[]>([]);
  const prefetchDone     = useRef(false);
  const cacheTimestamp   = useRef(0);
  const prefetchVersion  = useRef(0);
  const mountedRef       = useRef(true);

  // ── Animations ────────────────────────────────────────────────────────────────
  const totalDeg   = useRef(0);
  const spinValue  = useRef(new Animated.Value(0)).current;
  const pulseAnim  = useRef(new Animated.Value(1)).current;
  const hubRotate  = useRef(new Animated.Value(0)).current;
  const sheetY     = useRef(new Animated.Value(700)).current;
  const backdropO  = useRef(new Animated.Value(0)).current;

  // Confetti
  const CONFETTI_COLORS = ["#F0427A", "#8B5CF6", "#06B6D4", "#F59E0B", "#22C55E", "#FF6B35", "#EC4899"];
  const confetti = useRef(
    Array.from({ length: 16 }, (_, i) => ({
      x: new Animated.Value(0), y: new Animated.Value(0),
      opacity: new Animated.Value(0), scale: new Animated.Value(0),
      rotate: new Animated.Value(0),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      size: 6 + (i % 4) * 3,
    }))
  ).current;

  useEffect(() => { return () => { mountedRef.current = false; }; }, []);

  // ── Open result sheet when result arrives ────────────────────────────────────
  useEffect(() => {
    if (!result) return;

    // Haptic: short double buzz
    Vibration.vibrate(Platform.OS === "ios" ? [0, 40, 60, 40] : [0, 40, 60, 40]);

    // Hub bounce
    Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.22, duration: 120, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0.88, duration: 90,  useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1.12, duration: 90,  useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1,    duration: 140, useNativeDriver: true }),
    ]).start();

    // Confetti burst
    const step = (2 * Math.PI) / confetti.length;
    confetti.forEach((p, i) => {
      const angle = i * step + (Math.random() - 0.5) * 0.4;
      const dist  = 80 + Math.random() * 110;
      p.x.setValue(0); p.y.setValue(0); p.opacity.setValue(0); p.scale.setValue(0); p.rotate.setValue(0);
      Animated.parallel([
        Animated.sequence([
          Animated.timing(p.opacity, { toValue: 1,   duration: 60,  useNativeDriver: true }),
          Animated.timing(p.opacity, { toValue: 0,   duration: 480, delay: 200, useNativeDriver: true }),
        ]),
        Animated.timing(p.x,       { toValue: Math.cos(angle) * dist, duration: 780, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(p.y,       { toValue: Math.sin(angle) * dist, duration: 780, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(p.scale, { toValue: 1,   duration: 160, useNativeDriver: true }),
          Animated.timing(p.scale, { toValue: 0.3, duration: 620, useNativeDriver: true }),
        ]),
        Animated.timing(p.rotate,  { toValue: Math.random() > 0.5 ? 3 : -3, duration: 780, useNativeDriver: true }),
      ]).start();
    });

    // Sheet slides up after a short delay (while confetti bursts)
    setTimeout(() => {
      console.log("-------------------------");
      console.log("[STEP 3] Opening bottom sheet...");
      console.log(`  selectedDateIdea: "${result?.title ?? "(null)"}"`);
      console.log("-------------------------");
      setShowResultSheet(true);
      Animated.parallel([
        Animated.spring(sheetY,   { toValue: 0,   friction: 8, tension: 80, useNativeDriver: true }),
        Animated.timing(backdropO, { toValue: 1, duration: 250, useNativeDriver: true }),
      ]).start();
    }, 320);
  }, [result]);

  // ── Boot: load history, saved prefs, and location ────────────────────────────
  useEffect(() => {
    AsyncStorage.getItem(HISTORY_KEY).then(raw => {
      if (raw) { try { setHistory(JSON.parse(raw)); } catch {} }
    });
    AsyncStorage.getItem(PREFS_STORAGE_KEY).then(data => {
      if (data) { try { setActiveTags(JSON.parse(data)); } catch {} }
    });
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status === "granted") {
        setLocationStatus("granted");
        const c = await getCurrentCoords();
        if (c) { setCoords(c); reverseGeocodeCity(c).then(setCity); }
      }
    })();
  }, []);

  // ── Auto-save filters so they're remembered next time the wheel is opened ────
  useEffect(() => {
    AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(activeTags)).catch(() => {});
  }, [activeTags]);

  // ── Clear cache on distance change ───────────────────────────────────────────
  useEffect(() => {
    placesCache.current   = [];
    eventsCache.current   = [];
    prefetchDone.current  = false;
    cacheTimestamp.current = 0;
    prefetchVersion.current++;
  }, [distanceMi]);

  // ── Prefetch places when coords available ────────────────────────────────────
  useEffect(() => {
    if (!coords) return;
    const cacheAge = Date.now() - cacheTimestamp.current;
    if (prefetchDone.current && cacheAge < CACHE_TTL) return;
    prefetchDone.current = true;
    const myVersion = ++prefetchVersion.current;
    const radiusM   = Math.round(distanceMi * 1609);
    setIsFetching(true);
    Promise.all([
      fetchNearbyPlaces(coords, radiusM).catch(() => [] as PlaceResult[]),
      fetchNearbyEvents(coords, distanceMi).catch(() => [] as EventResult[]),
    ]).then(([places, events]) => {
      if (!mountedRef.current || prefetchVersion.current !== myVersion) return;
      placesCache.current    = places;
      eventsCache.current    = events;
      cacheTimestamp.current = Date.now();
      setIsFetching(false);
    });
  }, [coords, distanceMi]);

  // ── Request location ─────────────────────────────────────────────────────────
  const handleRequestLocation = async () => {
    setLocationStatus("requesting");
    const status = await requestLocationPermission();
    setLocationStatus(status);
    if (status === "granted") {
      const c = await getCurrentCoords();
      if (c) {
        prefetchDone.current = false;
        placesCache.current  = [];
        eventsCache.current  = [];
        setCoords(c);
        reverseGeocodeCity(c).then(setCity);
      }
    }
  };

  // ── Close result sheet ───────────────────────────────────────────────────────
  const closeSheet = useCallback(() => {
    Animated.parallel([
      Animated.timing(sheetY,    { toValue: 700, duration: 300, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdropO, { toValue: 0,   duration: 250, useNativeDriver: true }),
    ]).start(() => {
      setShowResultSheet(false);
      setResult(null);
      setLandedSegment(null);
      setMatchScore(null);
      // selectedDateResult is intentionally preserved until Spin Again or exit
    });
  }, []);

  // ── Save date idea ───────────────────────────────────────────────────────────
  const saveDateIdea = async (idea: DateIdea) => {
    if (isDateSaved(idea.id)) {
      Alert.alert("Already Saved", "This date idea is already in your saved list.");
      return;
    }
    await addSavedDate(idea);
    Alert.alert("Saved!", `"${idea.locationName ?? idea.title}" added to Saved Dates.`);
  };

  // ── Add to calendar ───────────────────────────────────────────────────────────
  const openCalModal = () => {
    const today = new Date();
    setCalDateStr(`${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`);
    setCalTime("7:00 PM");
    setShowCalModal(true);
  };

  const handleAddToCalendar = async () => {
    if (!selectedDateResult || !calDateStr.trim()) return;
    await addEvent(calDateStr.trim(), {
      title: `${selectedDateResult.locationName ?? selectedDateResult.title}`,
      time:  calTime.trim() || "All Day",
      color: "#F0427A",
      emoji: selectedDateResult.emoji,
      type:  "date",
    });
    setShowCalModal(false);
    Alert.alert("Added!", "This date idea has been added to your shared calendar.");
  };

  // ── Record shown in history ───────────────────────────────────────────────────
  const recordShown = useCallback((id: string) => {
    setHistory(prev => {
      const next = { ...prev, [id]: Date.now() };
      AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  // ── Template → DateIdea ───────────────────────────────────────────────────────
  const templateToIdea = (t: DateIdeaTemplate): DateIdea => ({
    id: t.id, title: t.title, description: t.description,
    emoji: t.emoji, category: t.category as DateCategory,
    wheelCategory: t.category, estimatedCost: t.estimatedCost,
    estimatedTime: t.estimatedTime, foodIdea: t.foodIdea,
    activity: t.activity, conversationPrompt: t.conversationPrompt,
  });

  // ── Location-based idea from cache ────────────────────────────────────────────
  // Callers only invoke this when Night Out is one of the active date types,
  // so no mode check is needed here — just whether we have any cached places.
  const buildLocationIdea = useCallback((category: WheelCategory): DateIdea | null => {
    if (placesCache.current.length === 0) return null;
    const placeCategories = CATEGORY_TO_PLACES[category];
    if (!placeCategories) return null;
    const nearby = placesCache.current.filter(p => placeCategories.includes(p.category));
    if (nearby.length === 0) return null;
    const place = nearby[Math.floor(Math.random() * nearby.length)];
    const meta  = CATEGORY_META[place.category];
    const primary: DateIdea = {
      id: place.id,
      title: `${meta.label} Date`,
      description: meta.dateDesc,
      category: "location",
      wheelCategory: category,
      estimatedCost: place.priceLevel != null ? "$".repeat(place.priceLevel) : meta.costRange,
      estimatedTime: meta.timeRange,
      emoji: meta.emoji,
      locationName: place.name,
      distance: fmtDist(place.distanceMi),
      address: place.address,
      phone: place.phone,
      lat: place.lat, lon: place.lon,
      openNow: place.openNow,
      cuisine: place.cuisine,
      whyItFits: `${fmtDist(place.distanceMi)} away${place.rating != null ? ` · ${place.rating.toFixed(1)} stars` : ""} — ${meta.dateDesc}`,
    };
    // Combo: activity + dining
    const ACTIVITY_CATS = ["bowling","mini_golf","arcade","cinema","escape_room","theatre","museum","art_gallery","skating","trampoline","climbing","karaoke","park","axe_throwing"] as PlaceCategory[];
    const DINING_CATS   = ["restaurant","cafe","dessert","bar"] as PlaceCategory[];
    if (ACTIVITY_CATS.includes(place.category)) {
      const diners = placesCache.current.filter(p => DINING_CATS.includes(p.category) && p.id !== place.id);
      if (diners.length > 0) {
        const combo = diners[Math.floor(Math.random() * diners.length)];
        const cm    = CATEGORY_META[combo.category];
        return { ...primary, title: `${place.name} + Dinner`, estimatedTime: "3–5 hrs", comboEmoji: cm.emoji, comboTitle: combo.name, comboLocationName: combo.name, comboDistance: fmtDist(combo.distanceMi), comboLat: combo.lat, comboLon: combo.lon, comboCost: cm.costRange };
      }
    }
    return primary;
  }, []);

  // ── Main spin ─────────────────────────────────────────────────────────────────
  const spin = useCallback(() => {
    if (isSpinning) return;

    // One-time gate: an older account with no saved date preferences must pick
    // at least one category before the wheel can spin. (Skipped while the couple
    // doc is still loading so we never gate a user who actually has prefs.)
    if (!hasPrefs && !prefsLoading) { openCatPicker("gate"); return; }

    // Close sheet if open
    if (showResultSheet) {
      setShowResultSheet(false);
      setResult(null);
      setLandedSegment(null);
      sheetY.setValue(700);
      backdropO.setValue(0);
    }

    // Haptic: buzz on start
    Vibration.vibrate(30);

    setIsSpinning(true);
    setResult(null);
    setLandedSegment(null);
    cancelBackgroundItinerary();

    // ── Bias where the wheel lands toward the couple's preferred categories ──
    // The wheel prominently shows the segment it lands on, so we bias the LANDING
    // (not just the idea) — keeping the visual honest while honoring preferences.
    const landMoodTags: FilterTag[] = Array.from(new Set(
      MOOD_OPTIONS.filter(m => activeMoods.includes(m.id)).flatMap(m => m.tags),
    ));
    const landBudgetTags = activeTags.filter(t => (BUDGET_TAGS as readonly string[]).includes(t));
    const landConcreteModes = activeModes.filter(m => m !== "surprise") as DateMode[];
    const landWantsAnything = activeModes.length === 0 || activeModes.includes("surprise");

    // Does a landable category still have an idea that matches the ACTIVE filters?
    // Active filters narrow the couple's preferences — never the other way around.
    const catMatchesFilters = (cat: WheelCategory): boolean => {
      if (cat === "faith" && !isFaith) return false;
      let pool = DATE_IDEAS_DB.filter(i => i.category === cat);
      if (!landWantsAnything) pool = pool.filter(i => getModeCategories(i).some(m => landConcreteModes.includes(m)));
      if (landBudgetTags.length) pool = pool.filter(i => landBudgetTags.some(b => i.tags.includes(b)));
      if (landMoodTags.length)   pool = pool.filter(i => landMoodTags.some(v => i.tags.includes(v)));
      return pool.length > 0;
    };

    // Collapse the couple's preferred categories onto the 6 landable wheel
    // segments, summing weights (a category BOTH partners picked lands more often).
    const landWeight = new Map<WheelCategory, number>();
    for (const { category, weight } of preferredWeighted) {
      const seg = LANDING_COLLAPSE[category];
      landWeight.set(seg, (landWeight.get(seg) ?? 0) + weight);
    }
    let eligible = [...landWeight.keys()].filter(catMatchesFilters);
    // Filters emptied every preferred category → the user has narrowed past their
    // prefs, so fall back to any landable category the filters still allow.
    if (eligible.length === 0) eligible = LANDABLE_CATEGORIES.filter(catMatchesFilters);
    if (eligible.length === 0) eligible = [...LANDABLE_CATEGORIES];
    // Avoid repeating the same category twice in a row when there's a choice.
    if (eligible.length > 1 && lastLandedCatRef.current && eligible.includes(lastLandedCatRef.current)) {
      eligible = eligible.filter(c => c !== lastLandedCatRef.current);
    }

    // Weighted random pick among eligible categories (weight 1 for fallbacks).
    const totalW = eligible.reduce((s, c) => s + (landWeight.get(c) ?? 1), 0);
    let pickR = Math.random() * totalW;
    let targetCat: WheelCategory = eligible[eligible.length - 1];
    for (const c of eligible) { pickR -= (landWeight.get(c) ?? 1); if (pickR <= 0) { targetCat = c; break; } }

    // Turn the chosen category into a real landing angle (a category can own more
    // than one visual segment, e.g. Dinner + Coffee → food).
    const segIdxs = VISUAL_SEGMENTS.map((s, i) => (s.category === targetCat ? i : -1)).filter(i => i >= 0);
    const targetSegIdx = segIdxs.length ? segIdxs[Math.floor(Math.random() * segIdxs.length)] : Math.floor(Math.random() * N_SEGS);
    const segAngle = 360 / N_SEGS;
    const desiredDeg = targetSegIdx * segAngle + segAngle * (0.15 + Math.random() * 0.7);
    const baseDeg    = ((totalDeg.current % 360) + 360) % 360;
    const deltaDeg   = ((desiredDeg - baseDeg) % 360 + 360) % 360;
    const extraDeg   = 7 * 360 + deltaDeg;
    const newTotal   = totalDeg.current + extraDeg;

    // Smooth multi-phase spin: fast → slow → gentle settle
    Animated.sequence([
      Animated.timing(spinValue, {
        toValue:  newTotal - 20,
        duration: 2600,
        easing:   Easing.bezier(0.17, 0.89, 0.41, 1),
        useNativeDriver: true,
      }),
      Animated.spring(spinValue, {
        toValue:  newTotal,
        friction: 6,
        tension:  100,
        useNativeDriver: true,
      }),
    ]).start(() => {
      totalDeg.current = newTotal;

      const degFromTop = newTotal % 360;
      const segIdx     = Math.floor(degFromTop / (360 / N_SEGS)) % N_SEGS;
      const seg        = VISUAL_SEGMENTS[segIdx];
      setLandedSegment(seg);
      lastLandedCatRef.current = seg.category;

      let idea: DateIdea;

      const moodObjs  = MOOD_OPTIONS.filter(m => activeMoods.includes(m.id));
      const moodTags: FilterTag[] = Array.from(new Set(moodObjs.flatMap(m => m.tags)));
      const effectiveTags = [...activeTags, ...moodTags];
      const vibeTags      = effectiveTags.filter(t => (VIBE_FILTER_TAGS as readonly string[]).includes(t));

      // "Anything" absorbs every other date-type selection — if it's picked
      // (or nothing is picked), there's no mode restriction at all.
      const concreteModes = activeModes.filter(m => m !== "surprise") as DateMode[];
      const wantsAnything  = activeModes.length === 0 || activeModes.includes("surprise");

      if (wantsAnything) {
        // Anything / Surprise — draw from the landed segment's category PLUS any
        // preferred categories that collapse into it (so a couple's Outdoors /
        // Faith / Romantic picks surface under their nearest landable segment).
        const poolCats = poolCategoriesFor(seg.category, preferredCats);
        const seen = new Set<string>();
        let pool = poolCats.flatMap(c => getIdeasForCategory(c, effectiveTags, isFaith))
          .filter(i => (seen.has(i.id) ? false : (seen.add(i.id), true)));
        if (pool.length === 0) pool = getIdeasForCategory(seg.category, effectiveTags, isFaith);
        idea = templateToIdea(weightedPick(pool, history, vibeTags, seg.category));

      } else {
        // One or more specific date types selected (no Anything) — try a real
        // nearby venue first if Night Out is among them, otherwise draw from
        // the union of every selected type's strict pool.
        const locationResult = concreteModes.includes("night-out") ? buildLocationIdea(seg.category) : null;
        if (locationResult) {
          idea = locationResult;
        } else {
          let pool = getIdeasForModes(concreteModes, effectiveTags, isFaith, {
            nightOutWithLocation: coords != null,
          });
          // Honor the couple's category preferences within the chosen mode — but
          // only when doing so still leaves something to suggest.
          if (preferredCats.length > 0) {
            const narrowed = pool.filter(i => preferredCats.includes(i.category));
            if (narrowed.length > 0) pool = narrowed;
          }
          idea = templateToIdea(weightedPick(pool, history, vibeTags, seg.category));
          if (concreteModes.includes("night-out")) {
            idea = { ...idea, whyItFits: coords != null ? "Spots still loading — here's a curated idea." : "Enable location to see real nearby spots." };
          }
        }
      }

      recordShown(idea.id);
      console.log("-------------------------");
      console.log("[STEP 1] Wheel generated:");
      console.log(`  "${idea.title}"${idea.locationName ? ` (at ${idea.locationName})` : ""}`);
      console.log(`  id: ${idea.id} | category: ${idea.category}`);
      console.log("-------------------------");
      console.log("[STEP 2] Saved selectedDateIdea:");
      console.log(`  { title: "${idea.title}", id: "${idea.id}", category: "${idea.category}" }`);
      console.log("-------------------------");
      setSelectedDateResult(idea);
      setResult(idea);

      // Calculate match score for result sheet
      const template = DATE_IDEAS_DB.find(t => t.id === idea.id);
      if (template) {
        setMatchScore(calculateMatchScore(template, activeMoods, effectiveTags, history));
      } else {
        // Real nearby location — always high quality
        const locReasons = ["Real spot near you"];
        if (moodObjs.length > 0) locReasons.push(`Matches your ${moodObjs.map(m => m.label.toLowerCase()).join(" + ")} mood`);
        setMatchScore({ pct: 95, stars: 5, reasons: locReasons });
      }

      setIsSpinning(false);
    });
  }, [isSpinning, showResultSheet, activeTags, activeMoods, isFaith, history, activeModes, coords, distanceMi, buildLocationIdea, recordShown, N_SEGS, hasPrefs, prefsLoading, openCatPicker, preferredWeighted, preferredCats]);

  // ── Repeat a completed/favorite date — re-spin right here on the hub ────────
  const handleRepeat = useCallback(() => { spin(); }, [spin]);

  // ── Create Our Itinerary ─────────────────────────────────────────────��───────
  // Runs a fresh budget-filtered venue search at tap time so Claude receives
  // only real, price-appropriate, local businesses — never invents replacements.
  const handleCreateItinerary = useCallback(async () => {
    if (!selectedDateResult || isCreatingItinerary) return; // dedupe repeated taps

    setIsCreatingItinerary(true);
    try {
    const budgetTags = activeTags.filter(t => (BUDGET_TAGS as readonly string[]).includes(t));
    const maxPrice   = budgetTagsToMaxPriceLevel(budgetTags);
    const radiusM   = Math.round(distanceMi * 1609);
    const gradient: [string, string] = landedSegment
      ? SEGMENT_GRADIENT[landedSegment.label] ?? ["#F0427A","#8B5CF6"]
      : ["#F0427A","#8B5CF6"];

    let venues = placesCache.current;
    let events = eventsCache.current;

    // Fresh budget-filtered search so only appropriate venues reach Claude.
    // If the initial radius comes back thin (or empty), automatically widen
    // the search — first to nearby suburbs, then far enough to effectively
    // reach neighboring towns/cities — so a quiet area still gets a real
    // itinerary instead of an "enable location / expand radius" dead end.
    if (coords) {
      const RADIUS_ESCALATION = [1, 2, 4, 10]; // multiples of the user's chosen radius
      for (const multiplier of RADIUS_ESCALATION) {
        try {
          const searchRadiusM = Math.min(Math.round(radiusM * multiplier), 160_934); // cap ~100 mi
          const [foundVenues, foundEvents] = await Promise.all([
            fetchTargetedVenues(coords, searchRadiusM, maxPrice),
            fetchNearbyEvents(coords, distanceMi * multiplier),
          ]);
          if (foundVenues.length > 0) {
            venues = foundVenues;
            events = foundEvents;
          }
          if (foundVenues.length >= 3 || multiplier === RADIUS_ESCALATION[RADIUS_ESCALATION.length - 1]) break;
          console.log(`[Itinerary] Only ${foundVenues.length} venues at ${multiplier}x radius — widening search…`);
        } catch {
          // Keep whatever we already have and try the next radius
        }
      }
      placesCache.current    = venues;
      eventsCache.current    = events;
      cacheTimestamp.current = Date.now();
    }

    await setPendingAnchor(selectedDateResult.title);

    const ideaTemplate  = DATE_IDEAS_DB.find(t => t.id === selectedDateResult.id);
    const ideaModes     = ideaTemplate ? getModeCategories(ideaTemplate) : ["night-out"];
    const isHybridIdea  = ideaModes.includes("night-out") && ideaModes.includes("night-in");
    // Derived from the idea actually picked, not the raw filter selection —
    // more accurate now that Date Type supports multiple simultaneous picks.
    const derivedDateType: "night-out" | "night-in" | "surprise" =
      ideaModes.includes("night-in") && !ideaModes.includes("night-out") ? "night-in"
      : ideaModes.includes("night-out") && !ideaModes.includes("night-in") ? "night-out"
      : "surprise";

    fireItineraryInBackground({
      dateType:         derivedDateType,
      city,
      category:         landedSegment?.category ?? "food",
      tags:             activeTags,
      faithPreference:  user?.faithPreference,
      budgetPreferences: budgetTags.length > 0 ? budgetTags : undefined,
      nearbyPlaces:     venues,
      nearbyEvents:     events,
      selectedIdea: {
        title:              selectedDateResult.title,
        category:           selectedDateResult.category,
        description:        selectedDateResult.description,
        locationName:       selectedDateResult.locationName,
        address:            selectedDateResult.address,
        phone:              selectedDateResult.phone,
        estimatedCost:      selectedDateResult.estimatedCost,
        estimatedTime:      selectedDateResult.estimatedTime,
        foodIdea:           selectedDateResult.foodIdea,
        activity:           selectedDateResult.activity,
        conversationPrompt: selectedDateResult.conversationPrompt,
        comboLocationName:  selectedDateResult.comboLocationName,
        comboDistance:      selectedDateResult.comboDistance,
        comboCost:          selectedDateResult.comboCost,
        isHybrid:           isHybridIdea || undefined,
      },
    }, gradient);

    closeSheet();
    (router as any).push("/date-itinerary");
    } finally {
      // Loading ALWAYS stops, even if venue prefetch/anchor persistence throws —
      // never leave the button stuck disabled. Skip the state write if we left.
      if (mountedRef.current) setIsCreatingItinerary(false);
    }
  }, [selectedDateResult, isCreatingItinerary, city, landedSegment, activeTags, coords, distanceMi, user, closeSheet]);

  // ── Toggle tag / date type / mood ─────────────────────────────────────────────
  const toggleTag = (tag: FilterTag) => {
    setActiveTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  // Budget is single-select — picking a new tier replaces any other budget
  // tag instead of stacking (activeTags also carries non-budget tags, which
  // this leaves untouched).
  const toggleBudgetTag = (tag: FilterTag) => {
    setActiveTags(prev => {
      const withoutBudget = prev.filter(t => !(BUDGET_TAGS as readonly string[]).includes(t));
      return prev.includes(tag) ? withoutBudget : [...withoutBudget, tag];
    });
  };

  const toggleMode = (mode: WheelMode) => {
    setActiveModes(prev => prev.includes(mode) ? prev.filter(m => m !== mode) : [...prev, mode]);
  };

  const toggleMood = (moodId: string) => {
    setActiveMoods(prev => prev.includes(moodId) ? prev.filter(m => m !== moodId) : [...prev, moodId]);
  };

  // Total number of active filters — drives the "Filters (N)" pill label.
  const activeFilterCount =
    activeTags.length +
    activeMoods.length +
    activeModes.filter(m => m !== "surprise").length;

  // ── Apply filters — recompute whether anything in the curated DB matches
  // the combined selection, so the wheel screen can show a friendly empty
  // state instead of silently spinning into an unrelated result. ──────────────
  const applyFilters = () => {
    const concreteModes = activeModes.filter(m => m !== "surprise") as DateMode[];
    const wantsAnything  = activeModes.length === 0 || activeModes.includes("surprise");
    const moodTags: FilterTag[] = Array.from(
      new Set(MOOD_OPTIONS.filter(m => activeMoods.includes(m.id)).flatMap(m => m.tags)),
    );
    const budgetTags = activeTags.filter(t => (BUDGET_TAGS as readonly string[]).includes(t));
    const matches = getStrictMatchingIdeas(wantsAnything ? [] : concreteModes, moodTags, budgetTags, isFaith);
    setNoMatches(matches.length === 0);
    setShowPrefs(false);
  };

  const spinInterpolation = spinValue.interpolate({
    inputRange: [0, 360], outputRange: ["0deg", "360deg"], extrapolate: "extend",
  });

  const resultGradient: [string, string] = landedSegment
    ? SEGMENT_GRADIENT[landedSegment.label] ?? ["#F0427A", "#8B5CF6"]
    : ["#F0427A", "#8B5CF6"];

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <View style={[S.container, { backgroundColor: colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >

      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 10 }]}>
        <Pressable style={S.headerBtn} onPress={() => { setSelectedDateResult(null); router.back(); }}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={S.headerTitle}>Date Wheel</Text>
        <Pressable style={S.headerBtn} onPress={() => (router as any).push("/saved-dates")}>
          <Ionicons name="bookmark-outline" size={22} color={colors.foreground} />
        </Pressable>
      </View>

      {/* ── Second row: current location + Filters ──────────────────────────────── */}
      <View style={S.locRow}>
        <Pressable
          style={S.cityPill}
          onPress={() => { if (locationStatus !== "granted") handleRequestLocation(); }}
        >
          <Ionicons name="location" size={13} color={colors.primary} />
          <Text style={S.cityPillText}>
            {locationStatus === "granted" ? `${city} · ${distanceMi} mi` : "Enable location"}
          </Text>
          {isFetching && <ActivityIndicator size="small" color={colors.primary} />}
        </Pressable>
        <Pressable
          style={[S.prefsPill, activeFilterCount > 0 && { borderColor: colors.primary }]}
          onPress={() => setShowPrefs(true)}
        >
          <Ionicons name="options-outline" size={14} color={activeFilterCount > 0 ? colors.primary : colors.mutedForeground} />
          <Text style={[S.prefsPillText, activeFilterCount > 0 && { color: colors.primary }]}>
            {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : "Filters"}
          </Text>
        </Pressable>
      </View>

      {/* ── Wheel (hero) ────────────────────────────────────────────────────────── */}
      <View style={[S.wheelWrap, { paddingVertical: 32 }]}>
      {noMatches ? (
        /* ── Friendly empty state — current filter combo matches nothing ── */
        <View style={{ alignItems: "center", paddingHorizontal: 32, gap: 14 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primary + "14", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="sad-outline" size={32} color={colors.primary} />
          </View>
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>
            No date ideas match these filters.
          </Text>
          <Text style={{ fontSize: 14, color: colors.mutedForeground, textAlign: "center", lineHeight: 20 }}>
            Try removing one.
          </Text>
          <Pressable style={{ borderRadius: 14, overflow: "hidden", marginTop: 6 }} onPress={() => setShowPrefs(true)}>
            <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingVertical: 12, paddingHorizontal: 24 }}>
              <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>Edit Filters</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : (
      <>
        {/* Pointer */}
        <View style={S.pointerWrap}>
          <Ionicons name="caret-down" size={24} color={colors.primary} />
        </View>

        {/* Confetti origin (positioned at wheel center) */}
        <View style={{ position: "absolute", left: "50%", top: "50%", zIndex: 50 }} pointerEvents="none">
          {confetti.map((p, i) => {
            const rotateInterp = p.rotate.interpolate({ inputRange: [-3, 3], outputRange: ["-180deg", "180deg"] });
            return (
              <Animated.View key={i} style={{
                position: "absolute", width: p.size, height: p.size,
                borderRadius: i % 2 === 0 ? p.size / 2 : 2,
                backgroundColor: p.color,
                transform: [{ translateX: p.x }, { translateY: p.y }, { scale: p.scale }, { rotate: rotateInterp }],
                opacity: p.opacity,
              }} />
            );
          })}
        </View>

        <View style={[S.wheelCanvas, { width: WHEEL_SIZE, height: WHEEL_SIZE }, S.wheelShadow]}>
          <Animated.View style={{ transform: [{ rotate: spinInterpolation }] }}>
            <Svg width={WHEEL_SIZE} height={WHEEL_SIZE}>
              <Defs>
                <RadialGradient id="gloss" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%"   stopColor="#ffffff" stopOpacity={0.22} />
                  <Stop offset="60%"  stopColor="#ffffff" stopOpacity={0.04} />
                  <Stop offset="100%" stopColor="#000000" stopOpacity={0.12} />
                </RadialGradient>
              </Defs>

              {/* Outer ring */}
              <Circle cx={WCX} cy={WCY} r={WHEEL_R + 10} fill={darkMode ? "#121316" : "#F0F0F5"} />
              <Circle cx={WCX} cy={WCY} r={WHEEL_R + 4}  fill={darkMode ? "#1B1D22" : "#E8E8F0"} />

              {/* Pie segments */}
              {VISUAL_SEGMENTS.map((seg, i) => (
                <Path key={i} d={pieSegmentPath(WCX, WCY, WHEEL_R, i, N_SEGS)} fill={seg.color} />
              ))}

              {/* Divider lines */}
              {VISUAL_SEGMENTS.map((_, i) => {
                const pt = polarToXY(WCX, WCY, i * (360 / N_SEGS), WHEEL_R);
                return <Line key={i} x1={WCX} y1={WCY} x2={pt.x.toFixed(2)} y2={pt.y.toFixed(2)} stroke={darkMode ? "#121316" : "#F8F8FC"} strokeWidth={2.5} />;
              })}

              {/* Gloss overlay */}
              <Circle cx={WCX} cy={WCY} r={WHEEL_R} fill="url(#gloss)" />

              {/* Outer border */}
              <Circle cx={WCX} cy={WCY} r={WHEEL_R + 4} fill="none" stroke={darkMode ? "#121316" : "#F0F0F5"} strokeWidth={8} />

              {/* Hub glow rings */}
              <Circle cx={WCX} cy={WCY} r={HUB_R + 12} fill={colors.primary + "22"} />
              <Circle cx={WCX} cy={WCY} r={HUB_R + 6}  fill={colors.primary + "14"} />
            </Svg>
          </Animated.View>

          {/* Non-rotating hub */}
          <Animated.View style={[S.wheelCenter, {
            width: HUB_R * 2, height: HUB_R * 2, borderRadius: HUB_R,
            backgroundColor: colors.primary,
            transform: [{ scale: pulseAnim }],
          }]}>
            <Ionicons name={isSpinning ? "sync-outline" : "heart"} size={Math.round(HUB_R * 0.75)} color="#fff" />
          </Animated.View>
        </View>

        {/* Landed segment label */}
        {landedSegment && !isSpinning && !showResultSheet && (
          <View style={{ marginTop: 10, alignItems: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: landedSegment.color + "18", borderWidth: 1, borderColor: landedSegment.color + "40" }}>
              <Ionicons name={landedSegment.icon} size={16} color={landedSegment.color} />
              <Text style={{ fontSize: 14, fontWeight: "700", color: landedSegment.color }}>{landedSegment.label}</Text>
            </View>
          </View>
        )}
      </>
      )}
      </View>

      {/* ── Spin button ────────────────────────────────────────────────────────── */}
      <View style={[S.spinWrap, { paddingBottom: 20 }]}>
        <Pressable
          style={[S.spinBtn, { opacity: isSpinning ? 0.75 : 1 }]}
          onPress={() => (noMatches ? setShowPrefs(true) : spin())}
          disabled={isSpinning}
        >
          <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.spinBtnGrad}>
            <Ionicons name={isSpinning ? "sync-outline" : "refresh-outline"} size={22} color="#fff" />
            <Text style={S.spinBtnText}>{isSpinning ? "Spinning…" : noMatches ? "Adjust Filters" : "Spin the Wheel"}</Text>
          </LinearGradient>
        </Pressable>
      </View>

      {/* ── Supporting features hub: Upcoming / Saved / Completed / Favorites ──── */}
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ flexDirection: "row", backgroundColor: colors.card, borderRadius: 16, padding: 4, borderWidth: 1, borderColor: colors.border + "50" }}>
          {HUB_TABS.map(t => {
            const active = hubTab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setHubTab(t.key)}
                style={{
                  flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 12, gap: 2,
                  backgroundColor: active ? "#F0427A18" : "transparent",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Text style={{ fontSize: 13 }}>{t.emoji}</Text>
                  {t.count > 0 && (
                    <View style={{ minWidth: 15, height: 15, borderRadius: 8, paddingHorizontal: 3, backgroundColor: "#F0427A", alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontSize: 9, fontWeight: "900", color: "#fff" }}>{t.count}</Text>
                    </View>
                  )}
                </View>
                <Text style={{ fontSize: 11, fontWeight: "700", color: active ? "#F0427A" : colors.mutedForeground }}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
        {hubTab === "upcoming" && (
          upcomingDates.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
              <Text style={{ fontSize: 36 }}>📅</Text>
              <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>No upcoming dates</Text>
              <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 19 }}>Spin the wheel above to plan your next adventure together.</Text>
            </View>
          ) : upcomingDates.map(date => (
            <HubUpcomingCard key={date.id} date={date} onCancel={() => cancelDate(date.id)} />
          ))
        )}

        {hubTab === "saved" && (
          savedDates.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
              <Text style={{ fontSize: 36 }}>🔖</Text>
              <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>No saved ideas yet</Text>
              <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 19 }}>Spin the wheel and save ideas you love.</Text>
            </View>
          ) : savedDates.map((s: SavedDate) => (
            <HubSavedCard
              key={s.firestoreId}
              saved={s}
              onRemove={() => Alert.alert("Remove saved date?", `Remove "${s.locationName ?? s.title}" from saved?`, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => removeSavedDate(s.firestoreId) }])}
            />
          ))
        )}

        {(hubTab === "completed" || hubTab === "favorites") && (
          hubDisplayList.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
              <Text style={{ fontSize: 36 }}>{hubTab === "completed" ? "✅" : "❤️"}</Text>
              <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>
                {hubTab === "completed" ? "No completed dates yet" : "No favorites yet"}
              </Text>
              <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 19 }}>
                {hubTab === "completed" ? "After your date, mark it complete and leave a memory." : "Heart any completed date to save it as a favorite."}
              </Text>
            </View>
          ) : hubDisplayList.map(date => (
            <HubCompletedCard
              key={date.id}
              date={date}
              onReview={() => openReview(date)}
              onRepeat={handleRepeat}
              onToggleFav={() => toggleFavorite(date.id)}
            />
          ))
        )}
      </View>

      {/* ── Coming Soon ──────────────────────────────────────────────────────────── */}
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <Text style={{ fontSize: 11, fontWeight: "800", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 10 }}>
          Coming Soon
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {COMING_SOON_HUB_ITEMS.map(item => (
            <View
              key={item.label}
              style={{
                width: "47%", flexDirection: "row", alignItems: "center", gap: 8,
                backgroundColor: colors.card, borderRadius: 14, padding: 12,
                borderWidth: 1, borderColor: colors.border + "50", opacity: 0.55,
              }}
            >
              <Ionicons name={item.icon} size={16} color={colors.mutedForeground} />
              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.mutedForeground, flex: 1 }} numberOfLines={1}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>

      </ScrollView>

      {/* ── Result bottom sheet ──────────────────────────────────────────────── */}
      {showResultSheet && (
        <>
          {/* Dimmed backdrop */}
          <Animated.View style={[S.backdrop, { opacity: backdropO }]} />
          <Pressable style={StyleSheet.absoluteFillObject} onPress={closeSheet} />

          <Animated.View style={[S.resultSheet, { transform: [{ translateY: sheetY }] }]}>
            <View style={S.sheetHandle} />

            {result && (
              <>
                <ScrollView
                  style={S.sheetScroll}
                  contentContainerStyle={[S.sheetContent, { paddingBottom: 8 }]}
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                >

                    {/* Hero gradient card */}
                    <View style={S.resultHero}>
                      <LinearGradient colors={resultGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.resultHeroGrad}>
                        <View style={S.resultHeroTop}>
                          <View style={S.resultIconBox}>
                            <Ionicons name={landedSegment?.icon ?? "heart-outline"} size={28} color="#fff" />
                          </View>
                          <View style={S.resultTitleCol}>
                            <Text style={S.resultLabel}>Your Date Idea</Text>
                            <Text style={S.resultTitle} numberOfLines={2}>{result.locationName ?? result.title}</Text>
                          </View>
                        </View>
                        {landedSegment && (
                          <View style={S.resultCatPill}>
                            <Text style={S.resultCatText}>{landedSegment.label}</Text>
                          </View>
                        )}
                      </LinearGradient>
                    </View>

                    {/* Match score */}
                    {matchScore && (
                      <View style={S.matchRow}>
                        <View style={{ flex: 1 }}>
                          <View style={S.matchStarRow}>
                            {[1, 2, 3, 4, 5].map(i => (
                              <Ionicons
                                key={i}
                                name={i <= matchScore.stars ? "star" : "star-outline"}
                                size={16}
                                color={i <= matchScore.stars ? "#F59E0B" : colors.border + "80"}
                              />
                            ))}
                            <Text style={S.matchPct}>{matchScore.pct}% Match</Text>
                          </View>
                          <View style={S.matchReasons}>
                            {matchScore.reasons.map((r, i) => (
                              <View key={i} style={[S.matchPill, { backgroundColor: colors.primary + "12" }]}>
                                <Ionicons name="checkmark-circle" size={11} color={colors.primary} />
                                <Text style={[S.matchPillText, { color: colors.primary }]}>{r}</Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      </View>
                    )}

                    {/* Info grid */}
                    <View style={S.infoGrid}>
                      <View style={S.infoCell}>
                        <Ionicons name="cash-outline" size={18} color={colors.primary} />
                        <Text style={S.infoLabel}>Cost</Text>
                        <Text style={S.infoValue}>{result.estimatedCost}</Text>
                      </View>
                      <View style={S.infoDivider} />
                      <View style={S.infoCell}>
                        <Ionicons name="time-outline" size={18} color={colors.primary} />
                        <Text style={S.infoLabel}>Duration</Text>
                        <Text style={S.infoValue}>{result.estimatedTime}</Text>
                      </View>
                      {result.distance && (
                        <>
                          <View style={S.infoDivider} />
                          <View style={S.infoCell}>
                            <Ionicons name="location-outline" size={18} color={colors.primary} />
                            <Text style={S.infoLabel}>Distance</Text>
                            <Text style={S.infoValue}>{result.distance}</Text>
                          </View>
                        </>
                      )}
                    </View>

                    {/* Address / open status */}
                    {(result.openNow !== undefined || result.address) && (
                      <View style={{ gap: 6 }}>
                        {result.openNow !== undefined && (
                          <View style={result.openNow ? S.openBadge : S.closedBadge}>
                            <Ionicons name={result.openNow ? "checkmark-circle-outline" : "alert-circle-outline"} size={14} color={result.openNow ? "#22C55E" : "#EF4444"} />
                            <Text style={[S.badgeText, { color: result.openNow ? "#22C55E" : "#EF4444" }]}>
                              {result.openNow ? "Open Now" : "May Be Closed"}
                            </Text>
                          </View>
                        )}
                        {result.address && (
                          <View style={S.addrRow}>
                            <Ionicons name="pin-outline" size={13} color={colors.mutedForeground} />
                            <Text style={S.addrText}>{result.address}</Text>
                            {result.lat != null && result.lon != null && (
                              <Pressable onPress={() => openDirections(result.lat!, result.lon!, result.locationName ?? "")}>
                                <Ionicons name="navigate-outline" size={18} color={colors.primary} />
                              </Pressable>
                            )}
                          </View>
                        )}
                      </View>
                    )}

                    {/* Description */}
                    <Text style={S.descText}>{result.description}</Text>

                    {/* Night-in extras */}
                    {(result.foodIdea || result.activity || result.conversationPrompt) && (
                      <View style={S.nightInBox}>
                        {result.foodIdea && (
                          <View>
                            <Text style={S.nightInLabel}>Food Idea</Text>
                            <Text style={S.nightInText}>{result.foodIdea}</Text>
                          </View>
                        )}
                        {result.activity && (
                          <View>
                            <Text style={S.nightInLabel}>Activity</Text>
                            <Text style={S.nightInText}>{result.activity}</Text>
                          </View>
                        )}
                        {result.conversationPrompt && (
                          <View>
                            <Text style={S.nightInLabel}>Conversation Starter</Text>
                            <Text style={S.nightInText}>"{result.conversationPrompt}"</Text>
                          </View>
                        )}
                      </View>
                    )}

                    {/* Why it was chosen */}
                    {result.whyItFits && (
                      <View style={S.whyBox}>
                        <Text style={S.whyLabel}>Why This Works</Text>
                        <Text style={S.whyText}>{result.whyItFits}</Text>
                      </View>
                    )}

                    {/* Combo venue */}
                    {result.comboLocationName && (
                      <View style={S.comboBox}>
                        <Text style={S.comboLabel}>Then head to</Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary + "15", alignItems: "center", justifyContent: "center" }}>
                            <Ionicons name="restaurant-outline" size={18} color={colors.primary} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.foreground }}>{result.comboLocationName}</Text>
                            <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
                              {result.comboDistance}{result.comboCost ? ` · ${result.comboCost}` : ""}
                            </Text>
                          </View>
                          {result.comboLat != null && result.comboLon != null && (
                            <Pressable onPress={() => openDirections(result.comboLat!, result.comboLon!, result.comboLocationName ?? "")}>
                              <Ionicons name="navigate-outline" size={18} color={colors.primary} />
                            </Pressable>
                          )}
                        </View>
                      </View>
                    )}

                </ScrollView>

                {/* Primary CTA — pinned below scroll, always fully visible */}
                <View style={{
                  paddingHorizontal: 20,
                  paddingTop: 12,
                  paddingBottom: Math.max(insets.bottom, 12) + TAB_BAR_HEIGHT - 20,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: colors.border + "40",
                }}>
                  <Pressable
                    style={[S.planBtn, isCreatingItinerary && { opacity: 0.75 }]}
                    onPress={handleCreateItinerary}
                    disabled={isCreatingItinerary}
                  >
                    <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.planBtnGrad}>
                      {isCreatingItinerary
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <Ionicons name="sparkles" size={18} color="#fff" />}
                      <Text style={S.planBtnText}>
                        {isCreatingItinerary ? "Finding spots near you…" : "Create Our Itinerary"}
                      </Text>
                    </LinearGradient>
                  </Pressable>

                  {/* Secondary actions — lightweight toolbar, never competes with the CTA above */}
                  <View style={S.secondaryToolbar}>
                    <Pressable style={S.secondaryBtn} onPress={() => saveDateIdea(result)}>
                      <Ionicons name={isDateSaved(result.id) ? "bookmark" : "bookmark-outline"} size={18} color={isDateSaved(result.id) ? colors.primary : colors.mutedForeground} />
                      <Text style={[S.secondaryBtnText, isDateSaved(result.id) && { color: colors.primary, fontWeight: "700" }]}>{isDateSaved(result.id) ? "Saved" : "Save"}</Text>
                    </Pressable>
                    <Pressable style={S.secondaryBtn} onPress={() => { setSelectedDateResult(null); setMatchScore(null); closeSheet(); setTimeout(spin, 350); }}>
                      <Ionicons name="refresh-outline" size={18} color={colors.mutedForeground} />
                      <Text style={S.secondaryBtnText}>Spin Again</Text>
                    </Pressable>
                    <Pressable style={S.secondaryBtn} onPress={openCalModal}>
                      <Ionicons name="calendar-outline" size={18} color={colors.mutedForeground} />
                      <Text style={S.secondaryBtnText}>Schedule</Text>
                    </Pressable>
                  </View>
                </View>
              </>
            )}
          </Animated.View>
        </>
      )}

      {/* ── Filters bottom sheet ──────────────────────────────────────────────── */}
      <Modal visible={showPrefs} animationType="slide" transparent>
        <Pressable style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" }} onPress={() => setShowPrefs(false)}>
          <Pressable
            style={S.prefsSheet}
            onPress={e => e.stopPropagation()}
          >
            {/* Drag handle — fixed at the top, never scrolls */}
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 16 }} />

            {/* Header — fixed at the top, never scrolls */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
              <Text style={{ fontSize: 20, fontWeight: "900", color: colors.foreground }}>Filters</Text>
              <Pressable onPress={() => { setActiveTags([]); setActiveMoods([]); setActiveModes(["surprise"]); }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary }}>Clear All</Text>
              </Pressable>
            </View>

            {/* Only this content scrolls — handle, header, and Apply below all stay fixed */}
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 26, paddingBottom: 8 }}>

              {/* YOUR DATE PREFERENCES — the couple's saved categories that bias
                  which segments the wheel can land on. Editable right here. */}
              <View style={S.prefsGroup}>
                <Text style={[S.prefsLabel, { marginBottom: 10 }]}>Your Date Preferences</Text>
                <Pressable
                  style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border + "50", paddingHorizontal: 14, paddingVertical: 12 }}
                  onPress={() => { setShowPrefs(false); openCatPicker("edit"); }}
                >
                  <Ionicons name="sparkles-outline" size={16} color={colors.primary} />
                  <Text style={{ flex: 1, fontSize: 13, color: myPicks.length ? colors.foreground : colors.mutedForeground, lineHeight: 18 }} numberOfLines={2}>
                    {myPicks.length ? myPicks.map(labelForActivity).join(" · ") : "Pick a few activities you enjoy"}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>Edit</Text>
                </Pressable>
              </View>

              {/* LOCATION */}
              <View style={S.prefsGroup}>
                <Text style={[S.prefsLabel, { marginBottom: 10 }]}>Location</Text>
                {locationStatus === "granted" ? (
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border + "50", paddingHorizontal: 14, paddingVertical: 12 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Ionicons name="location" size={16} color={colors.primary} />
                      <Text style={{ fontSize: 14, fontWeight: "700", color: colors.foreground }}>{city}</Text>
                    </View>
                    <Pressable onPress={handleRequestLocation} hitSlop={8}>
                      <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>Update</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border + "50", paddingHorizontal: 14, paddingVertical: 12 }}
                    onPress={handleRequestLocation}
                  >
                    <Ionicons name="location-outline" size={16} color={colors.mutedForeground} />
                    <Text style={{ flex: 1, fontSize: 13, color: colors.mutedForeground, lineHeight: 18 }}>
                      {locationStatus === "denied" ? "Location denied — tap to try again" : "Enable location for real nearby spots"}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
                  </Pressable>
                )}
              </View>

              {/* DISTANCE — single-select */}
              <View style={S.prefsGroup}>
                <Text style={[S.prefsLabel, { marginBottom: 10 }]}>Distance</Text>
                {locationStatus === "granted" ? (
                  <View style={S.prefsChipRow}>
                    {([5, 10, 25, 50] as const).map(mi => {
                      const on = distanceMi === mi;
                      return (
                        <Pressable key={mi} style={[S.prefsChip, on && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]} onPress={() => setDistanceMi(mi)}>
                          <Ionicons name="location-outline" size={14} color={on ? colors.primary : colors.mutedForeground} />
                          <Text style={[S.prefsChipText, on && { color: colors.primary, fontWeight: "700" }]}>{mi} mi</Text>
                          {on && <Ionicons name="checkmark-circle" size={14} color={colors.primary} />}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={{ fontSize: 12, color: colors.mutedForeground }}>Enable location above to set a search radius.</Text>
                )}
              </View>

              {/* DATE TYPE — multi-select */}
              <View style={S.prefsGroup}>
                <Text style={[S.prefsLabel, { marginBottom: 10 }]}>Date Type</Text>
                <View style={S.prefsChipRow}>
                  {MODE_OPTIONS.map(opt => {
                    const on = activeModes.includes(opt.mode);
                    return (
                      <Pressable key={opt.mode} style={[S.prefsChip, on && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]} onPress={() => toggleMode(opt.mode)}>
                        <Ionicons name={opt.icon} size={14} color={on ? colors.primary : colors.mutedForeground} />
                        <Text style={[S.prefsChipText, on && { color: colors.primary, fontWeight: "700" }]}>{opt.label}</Text>
                        {on && <Ionicons name="checkmark-circle" size={14} color={colors.primary} />}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* MOOD — multi-select. "faith" is derived automatically from
                  the user's profile elsewhere, not a manual chip here. */}
              <View style={S.prefsGroup}>
                <Text style={[S.prefsLabel, { marginBottom: 10 }]}>Mood</Text>
                <View style={S.prefsChipRow}>
                  {MOOD_OPTIONS.filter(m => m.id !== "faith").map(mood => {
                    const on = activeMoods.includes(mood.id);
                    return (
                      <Pressable key={mood.id} style={[S.prefsChip, on && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]} onPress={() => toggleMood(mood.id)}>
                        <Text style={{ fontSize: 14 }}>{mood.emoji}</Text>
                        <Text style={[S.prefsChipText, on && { color: colors.primary, fontWeight: "700" }]}>{mood.label}</Text>
                        {on && <Ionicons name="checkmark-circle" size={14} color={colors.primary} />}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* BUDGET — single-select */}
              <View style={S.prefsGroup}>
                <Text style={[S.prefsLabel, { marginBottom: 10 }]}>Budget</Text>
                <View style={S.prefsChipRow}>
                  {([
                    { tag: "free"     as FilterTag, label: "Free",  icon: "gift-outline"    as const },
                    { tag: "budget"   as FilterTag, label: "$",     icon: "cash-outline"    as const },
                    { tag: "moderate" as FilterTag, label: "$$",    icon: "card-outline"    as const },
                    { tag: "luxury"   as FilterTag, label: "$$$",   icon: "diamond-outline" as const },
                  ]).map(opt => {
                    const on = activeTags.includes(opt.tag);
                    return (
                      <Pressable key={opt.tag} style={[S.prefsChip, on && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]} onPress={() => toggleBudgetTag(opt.tag)}>
                        <Ionicons name={opt.icon} size={14} color={on ? colors.primary : colors.mutedForeground} />
                        <Text style={[S.prefsChipText, on && { color: colors.primary, fontWeight: "700" }]}>{opt.label}</Text>
                        {on && <Ionicons name="checkmark-circle" size={14} color={colors.primary} />}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

            </ScrollView>

            {/* Apply — pinned to the bottom, always visible */}
            <Pressable style={{ borderRadius: 16, overflow: "hidden", marginTop: 18, marginBottom: insets.bottom + 18 }} onPress={applyFilters}>
              <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingVertical: 16, alignItems: "center" }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>Apply</Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Date-preferences category picker (one-time gate + edit) ────────────── */}
      <Modal visible={catPickerMode !== null} animationType="slide" transparent>
        <Pressable
          style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" }}
          onPress={() => { if (catPickerMode === "edit") setCatPickerMode(null); }}
        >
          <Pressable style={S.prefsSheet} onPress={e => e.stopPropagation()}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 16 }} />

            <Text style={{ fontSize: 22, fontWeight: "900", color: colors.foreground }}>
              {catPickerMode === "gate" ? "What do you enjoy?" : "Your Interests"}
            </Text>
            <Text style={{ fontSize: 14, color: colors.mutedForeground, marginTop: 6, lineHeight: 20 }}>
              {catPickerMode === "gate"
                ? "Pick a few activities you enjoy. We'll combine your choices with your partner's to personalize your date ideas."
                : "Your picks are combined with your partner's to personalize date ideas. Pick at least one."}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 18 }} contentContainerStyle={{ paddingBottom: 4 }}>
              <View style={S.prefsChipRow}>
                {ONBOARDING_ACTIVITY_IDS.map(id => {
                  const a = ACTIVITY_BY_ID[id];
                  if (!a) return null;
                  const on = catPickerSel.includes(id);
                  return (
                    <Pressable
                      key={id}
                      style={[S.prefsChip, on && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
                      onPress={() => toggleCatPick(id)}
                    >
                      <Text style={[S.prefsChipText, on && { color: colors.primary, fontWeight: "700" }]}>{a.label}</Text>
                      {on && <Ionicons name="checkmark-circle" size={14} color={colors.primary} />}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            {catPickerSel.length === 0 && (
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.mutedForeground, marginTop: 14 }}>
                Select at least one date preference to continue.
              </Text>
            )}

            <Pressable
              style={{ borderRadius: 16, overflow: "hidden", marginTop: 16, marginBottom: insets.bottom + 18, opacity: catPickerSel.length === 0 || savingCats ? 0.5 : 1 }}
              onPress={onSaveCats}
              disabled={catPickerSel.length === 0 || savingCats}
            >
              <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingVertical: 16, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}>
                {savingCats && <ActivityIndicator size="small" color="#fff" />}
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>
                  {catPickerMode === "gate" ? "Save & Continue" : "Save"}
                </Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Calendar modal ────────────────────────────────────────────────────── */}
      <Modal visible={showCalModal} animationType="slide" transparent>
        <Pressable style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" }} onPress={() => setShowCalModal(false)}>
          <Pressable style={[S.planSheet, { paddingBottom: insets.bottom + 24 }]} onPress={e => e.stopPropagation()}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 4 }} />
            <Text style={S.sheetTitle}>Add to Calendar</Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: -8 }}>{selectedDateResult?.locationName ?? selectedDateResult?.title}</Text>
            <View>
              <Text style={S.fieldLabel}>Date (YYYY-M-D)</Text>
              <TextInput style={S.textInput} value={calDateStr} onChangeText={setCalDateStr} placeholder="e.g. 2026-7-20" placeholderTextColor={colors.mutedForeground} keyboardType="numbers-and-punctuation" />
            </View>
            <View>
              <Text style={S.fieldLabel}>Time</Text>
              <TextInput style={S.textInput} value={calTime} onChangeText={setCalTime} placeholder="7:00 PM" placeholderTextColor={colors.mutedForeground} />
            </View>
            <Pressable style={{ borderRadius: 14, overflow: "hidden" }} onPress={handleAddToCalendar}>
              <LinearGradient colors={[colors.primary, colors.accent ?? colors.primary]} style={{ padding: 16, alignItems: "center" }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>Add to Calendar</Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Review modal (Completed tab "Rate It") ────────────────────────────── */}
      <HubReviewModal
        date={reviewDate}
        visible={showReview}
        onClose={() => { setShowReview(false); setReviewDate(null); }}
        onSubmit={handleReviewSubmit}
      />

    </View>
  );
}

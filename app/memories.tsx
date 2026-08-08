import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  View, Text, ScrollView, Pressable, Modal, TextInput, ActivityIndicator,
  KeyboardAvoidingView, Platform, Alert, Image, Dimensions, StatusBar, StyleSheet, FlatList,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import {
  collection, query, where, onSnapshot, doc, setDoc, deleteDoc, updateDoc,
} from "../lib/trackedListeners";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../lib/firebase";
import { useUser } from "../context/UserContext";
import { usePlannedDates } from "../context/PlannedDatesContext";
import { removeWorkoutProofFromMemory } from "../lib/workoutProof";
import { useDrawTogetherGallery } from "../lib/drawTogether/service";
import { useSketchGallery, type SGStroke } from "../lib/sketchGuess";
import { SketchCanvas } from "../components/sketch/SketchCanvas";
import { CalendarPickerModal, type CalPickerResult, fmtDateFull, todayIso } from "../components/CalendarPickerModal";

const { width: SW } = Dimensions.get("window");

// ── Types ─────────────────────────────────────────────────────────────────────

type MemoryCategory =
  | "date" | "milestone" | "vacation" | "challenge" | "goal"
  | "anniversary" | "memory" | "reflection" | "family" | "living_faith" | "weekly_connection";

// Segmented grid filter (presentation buckets over the existing categories).
type MemFilter = "all" | "workout" | "game" | "photo";
const MEM_FILTERS: { key: MemFilter; label: string }[] = [
  { key: "all", label: "All" }, { key: "workout", label: "Workouts" },
  { key: "game", label: "Games" }, { key: "photo", label: "Photos" },
];

type Memory = {
  id:          string;
  title:       string;
  emoji:       string;
  category:    MemoryCategory;
  note?:       string;
  body?:       string;    // legacy
  photoUrls?:  string[];
  isFavorite?: boolean;
  rating?:     number;
  date?:       string;    // YYYY-MM-DD
  dateLabel:   string;
  createdAt:   string;
  coupleId:    string;
  createdBy:   string;
  // ── Combined workout proof memory (source === "workout_proof") — one workout =
  //    one memory: selfie MAIN + surroundings INSET, self-contained for the card +
  //    combined detail. Absent on older workout memories (fall back to photoUrls). ──
  proofId?:        string;
  challengeId?:    string;
  selfieUrl?:      string;
  surroundingsUrl?: string;
  submittedBy?:    string;
  submittedByName?: string;
  workoutNumber?:  number;
  workoutTarget?:  number;
  challengeTitle?: string;
  // ── Saved game/art memory (source "draw_together" | "sketch_guess") — vector
  //    strokes rendered read-only via SketchCanvas (no photo URL). Normalized
  //    client-side from the game galleries; not stored in coupleMemories. ──
  strokes?:   SGStroke[];
  gameKind?:  "draw" | "sketch";
  sourceId?:  string;   // originating session/match id
  // ── Living Your Faith Monthly Mission memories (optional; present when source === "living_faith") ──
  source?:        string;
  reflection?:    string | null;
  location?:      string | null;
  lesson?:        string | null;
  prayer?:        string | null;
  scriptureRef?:  string;
  scriptureText?: string;
  badgeName?:     string | null;
  partnerNames?:  string[];
  monthLabel?:    string;
  year?:          number;
};

// ── Constants ─────────────────────────────────────────────────────────────────

// `icon` (Ionicons) is used instead of `emoji` when present — Living Your Faith is
// icon-based (no emojis). Rendered via <CatGlyph/>.
// Every category carries an Ionicon now (no emojis in the grid/viewer — see
// CatGlyph). `emoji` is retained only because AddMemoryModal still persists it on
// the Firestore doc for backward compatibility with existing records.
const CAT: Record<MemoryCategory, { label: string; emoji: string; color: string; icon: string }> = {
  date:         { label: "Date Night",   emoji: "❤️",  color: "#F0427A", icon: "heart-outline" },
  milestone:    { label: "Milestone",    emoji: "🏆",  color: "#F59E0B", icon: "trophy-outline" },
  vacation:     { label: "Vacation",     emoji: "✈️",  color: "#06B6D4", icon: "airplane-outline" },
  challenge:    { label: "Challenge",    emoji: "💪",  color: "#8B5CF6", icon: "barbell-outline" },
  goal:         { label: "Goal",         emoji: "🎯",  color: "#22C55E", icon: "flag-outline" },
  anniversary:  { label: "Anniversary",  emoji: "💍",  color: "#EC4899", icon: "diamond-outline" },
  memory:       { label: "Memory",       emoji: "📸",  color: "#F97316", icon: "camera-outline" },
  reflection:   { label: "Reflection",   emoji: "✨",  color: "#60A5FA", icon: "sparkles-outline" },
  family:       { label: "Family Night", emoji: "👨‍👩‍👧‍👦", color: "#14B8A6", icon: "people-outline" },
  living_faith: { label: "Live Your Faith", emoji: "", color: "#6366F1", icon: "compass-outline" },
  weekly_connection: { label: "Weekly Connection", emoji: "", color: "#FF6B5B", icon: "heart-circle-outline" },
};

// Renders a category's icon (Living Your Faith) or its emoji (everything else).
function CatGlyph({ cat, size }: { cat: { emoji: string; color: string; icon?: string }; size: number }) {
  if (cat.icon) return <Ionicons name={cat.icon as any} size={size} color={cat.color} />;
  return <Text style={{ fontSize: size }}>{cat.emoji}</Text>;
}

// A labelled detail line inside the Memory viewer (Living Your Faith fields).
function LyfDetail({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={{ fontSize: 10.5, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase", color: "rgba(255,255,255,0.45)" }}>{label}</Text>
      <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.8)", lineHeight: 21, marginTop: 2 }}>{value}</Text>
    </View>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCoupleId(a: string, b: string) { return [a, b].sort().join("_"); }

function getDisplayDate(mem: Memory): string {
  if (mem.dateLabel) return mem.dateLabel;
  if (mem.date) return fmtDateFull(mem.date);
  try {
    return new Date(mem.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  } catch { return ""; }
}

// Compact date for the grid cards, e.g. "Aug 7".
function getShortDate(mem: Memory): string {
  const d = new Date(mem.date ? mem.date + "T00:00:00" : mem.createdAt);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// Title + subtitle for a grid card. Combined workout memories read "Workout X of Y"
// / "{Person}" — from the stored fields when present, else parsed from the legacy
// "{Person}'s Workout N" title. Never alters the stored record.
function cardLines(mem: Memory): { title: string; subtitle: string } {
  if (mem.gameKind) {
    return { title: mem.title || (mem.gameKind === "draw" ? "Draw Together" : "Sketch & Guess"), subtitle: mem.gameKind === "draw" ? "Draw Together" : "Sketch & Guess" };
  }
  if (mem.category === "challenge") {
    if (mem.workoutNumber != null) {
      const of  = mem.workoutTarget ? ` of ${mem.workoutTarget}` : "";
      const who = mem.submittedByName ?? (mem.title.match(/^(.+?)'s\s+/)?.[1] ?? "");
      return { title: `Workout ${mem.workoutNumber}${of}`, subtitle: who };
    }
    const m = mem.title.match(/^(.+?)'s\s+(.+)$/);
    if (m) return { title: m[2], subtitle: m[1] };
  }
  return { title: mem.title, subtitle: (mem.note ?? mem.body ?? "").trim() };
}

// Resolve a workout memory's MAIN (selfie) + INSET (surroundings) — prefer the
// explicit stored fields; fall back to the filename-based photoUrls resolver.
function workoutMemImages(mem: Memory): { selfie?: string; surroundings?: string } {
  if (mem.selfieUrl || mem.surroundingsUrl) return { selfie: mem.selfieUrl, surroundings: mem.surroundingsUrl };
  return workoutImages(mem.photoUrls ?? []);
}

// Resolve a workout proof's two photos to MAIN (selfie) + INSET (surroundings)
// EXPLICITLY, from the stable Storage filename — lib/workoutProof.ts uploads them
// as "…_selfie.jpg" and "…_env.jpg", and those names survive in the tokenized
// download URL. This is order-independent, so it's consistent for both partners
// AND for records saved before the photoUrls array order was standardized.
// Fallbacks only apply to unexpected data (real workout proofs always match).
function workoutImages(photoUrls: string[]): { selfie?: string; surroundings?: string } {
  const selfie       = photoUrls.find(u => /selfie/i.test(u)) ?? photoUrls[0];
  const surroundings = photoUrls.find(u => /(_env|env\.jpg)/i.test(u))
    ?? photoUrls.find(u => u !== selfie)
    ?? photoUrls[1];
  return { selfie, surroundings };
}

// Which segmented filter a memory belongs to. A WORKOUT memory is a saved workout
// PROOF (combined selfie+surroundings). New proofs carry the source marker / mem_wp_
// id, but LEGACY proofs saved before those markers existed only have category
// "challenge" + a workoutNumber field or a "{Person}'s Workout N" title — which is
// exactly the shape cardLines() already renders as a workout. We match that same
// shape here so anything shown as a workout under "All" also appears under
// "Workouts" (still excludes manually-created Challenge memories like "Mom's Birthday").
function isWorkoutMem(m: Memory): boolean {
  return (
    m.source === "workout_proof" ||
    m.id.startsWith("mem_wp_") ||
    m.workoutNumber != null ||
    (m.category === "challenge" && /\bworkout\b/i.test(m.title ?? ""))
  );
}
function isGameMem(m: Memory): boolean {
  return m.category === ("game" as MemoryCategory)
    || m.source === "game" || m.source === "draw_together" || m.source === "sketch_guess";
}
function isPhotoMem(m: Memory): boolean {
  return !isWorkoutMem(m) && !isGameMem(m) && (m.photoUrls?.length ?? 0) > 0;
}

// The two-step "remove from Our Memories" flow shared by the workout + game
// viewers: the ••• menu, then a destructive confirmation. Removing a curated
// memory NEVER deletes the source activity (proof / drawing / game result) — the
// caller's onConfirm only unlinks the Memories entry.
function confirmRemoveFromMemories(onConfirm: () => void) {
  Alert.alert(
    "Remove from Our Memories?",
    "This will remove this item from your shared Memories. The original activity will not be deleted.",
    [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: onConfirm },
    ],
  );
}
function openMemoryMenu(onRemove: () => void) {
  Alert.alert("", "", [
    { text: "Remove from Our Memories", style: "destructive", onPress: () => confirmRemoveFromMemories(onRemove) },
    { text: "Cancel", style: "cancel" },
  ]);
}

function getMonthKey(mem: Memory): string {
  const d = new Date(mem.date ? mem.date + "T00:00:00" : mem.createdAt);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthKeyToLabel(key: string): string {
  return new Date(key + "-01T00:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function groupByMonth(mems: Memory[]): { key: string; label: string; items: Memory[] }[] {
  const map = new Map<string, Memory[]>();
  const order: string[] = [];
  for (const m of mems) {
    const k = getMonthKey(m);
    if (!map.has(k)) { map.set(k, []); order.push(k); }
    map.get(k)!.push(m);
  }
  return order.map(k => ({ key: k, label: monthKeyToLabel(k), items: map.get(k)! }));
}

// ── Polaroid Illustration ─────────────────────────────────────────────────────

function PolaroidStack() {
  const frames = [
    { rotate: -14, tx: -38, ty: 8,   zIndex: 1, bg: "#FEF3C7", emoji: "✈️" },
    { rotate: 11,  tx: 35,  ty: -5,  zIndex: 2, bg: "#FCE7F3", emoji: "💍" },
    { rotate: -2,  tx: 0,   ty: -18, zIndex: 3, bg: "#EDE9FE", emoji: "❤️" },
  ];
  return (
    <View style={{ width: 230, height: 210, alignItems: "center", justifyContent: "center", alignSelf: "center" }}>
      {frames.map(({ rotate, tx, ty, zIndex, bg, emoji }, i) => (
        <View key={i} style={{
          position: "absolute",
          width: 132, height: 160,
          backgroundColor: "#fff",
          borderRadius: 3,
          shadowColor: "#000", shadowOpacity: 0.14, shadowRadius: 10, shadowOffset: { width: 0, height: 5 },
          elevation: zIndex,
          transform: [{ rotate: `${rotate}deg` }, { translateX: tx }, { translateY: ty }],
        }}>
          <View style={{ margin: 9, marginBottom: 0, height: 108, backgroundColor: bg, borderRadius: 2, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 38 }}>{emoji}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

// ── Empty State ───────────────────────────────────────────────────────────────

function EmptyState({ onAdd, colors }: { onAdd: () => void; colors: ThemeColors }) {
  const BENEFITS = [
    { emoji: "📅", text: `Receive "On This Day" reminders` },
    { emoji: "❤️", text: "Save photos, notes, and milestones together" },
    { emoji: "✨", text: "Build a timeline of your relationship" },
  ];
  return (
    <View style={{ flex: 1, paddingHorizontal: 28, paddingTop: 48, paddingBottom: 40 }}>
      <PolaroidStack />

      <View style={{ marginTop: 32, gap: 14 }}>
        <Text style={{ fontSize: 24, fontWeight: "900", color: colors.foreground, textAlign: "center", lineHeight: 30, letterSpacing: -0.5 }}>
          {"Every great relationship is built on moments worth remembering."}
        </Text>
        <Text style={{ fontSize: 15, color: colors.mutedForeground, textAlign: "center", lineHeight: 23, fontStyle: "italic" }}>
          {"The first photo you add today could become one of your favorite memories years from now."}
        </Text>
      </View>

      <View style={{ marginTop: 28, gap: 12 }}>
        {BENEFITS.map(({ emoji, text }) => (
          <View key={text} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={{ fontSize: 18, width: 28, textAlign: "center" }}>{emoji}</Text>
            <Text style={{ fontSize: 14, color: colors.mutedForeground, flex: 1, lineHeight: 20 }}>{text}</Text>
          </View>
        ))}
      </View>

      <Pressable onPress={onAdd} style={{ marginTop: 36, borderRadius: 20, overflow: "hidden" }}>
        <LinearGradient
          colors={["#F0427A", "#8B5CF6"]}
          style={{ paddingVertical: 18, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        >
          <Text style={{ fontSize: 17, fontWeight: "900", color: "#fff", letterSpacing: -0.3 }}>{"❤️  Capture a Moment"}</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

// ── Memory Card ───────────────────────────────────────────────────────────────

// ── Compact grid card ── portrait, image-forward. Workout proofs show the selfie
// as the main image with a small surroundings inset (ONE memory, no count badge).
// Memories without a photo become a tasteful icon card. No emojis, no inline
// actions (everything here is already saved).
function MemoryCard({ mem, width, onPress, colors }: { mem: Memory; width: number; onPress: () => void; colors: ThemeColors }) {
  const cat = CAT[mem.category] ?? CAT.memory;
  const photos = mem.photoUrls ?? [];
  // Workout proofs: MAIN = selfie, INSET = surroundings — resolved explicitly from
  // the Storage filename (see workoutImages), never from array order.
  const wi = isWorkoutMem(mem) ? workoutMemImages(mem) : null;
  const mainUri  = wi ? (wi.selfie ?? photos[0]) : photos[0];
  const insetUri = wi && wi.surroundings && wi.surroundings !== mainUri ? wi.surroundings : undefined;
  const shortDate = getShortDate(mem);
  const { title, subtitle } = cardLines(mem);

  // Game/art memory → render the saved vector drawing (read-only) as the image.
  if (mem.gameKind) {
    return (
      <Pressable onPress={onPress} style={[MC.card, { width, backgroundColor: "#FFFFFF" }]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <SketchCanvas strokes={mem.strokes ?? []} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
        </View>
        <View style={MC.topRow}>
          <View style={MC.pillDark}><Text style={MC.pillTxtLight}>{shortDate}</Text></View>
          <View style={MC.badgeDark}><Ionicons name={mem.gameKind === "sketch" ? "brush-outline" : "color-palette-outline"} size={13} color="#fff" /></View>
        </View>
        <LinearGradient colors={["transparent", "rgba(0,0,0,0.15)", "rgba(0,0,0,0.82)"]} style={MC.overlay}>
          <Text style={MC.titleLight} numberOfLines={2}>{title}</Text>
          {subtitle ? <Text style={MC.subLight} numberOfLines={1}>{subtitle}</Text> : null}
        </LinearGradient>
      </Pressable>
    );
  }

  // No-image memory → tasteful themed icon card (typography/padding matched to
  // photo cards; description capped at 2 lines so it never feels cramped).
  if (!mainUri) {
    return (
      <Pressable onPress={onPress} style={[MC.card, { width, backgroundColor: cat.color + "14" }]}>
        <View style={MC.topRow}>
          <View style={[MC.pillTint, { backgroundColor: cat.color + "22" }]}><Text style={[MC.pillTxt, { color: cat.color }]}>{shortDate}</Text></View>
          <View style={[MC.badgeTint, { backgroundColor: cat.color + "22" }]}><Ionicons name={cat.icon as any} size={13} color={cat.color} /></View>
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={cat.icon as any} size={28} color={cat.color} />
        </View>
        <View style={{ paddingHorizontal: 11, paddingBottom: 11 }}>
          <Text style={[MC.titleDark, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
          <Text style={[MC.subDark, { color: colors.mutedForeground }]} numberOfLines={2}>{subtitle || cat.label}</Text>
        </View>
      </Pressable>
    );
  }

  // Photo memory → image fills the card. Neutral surface behind it so nothing
  // shows a black rectangle while the image loads.
  return (
    <Pressable onPress={onPress} style={[MC.card, { width, backgroundColor: colors.border + "40" }]}>
      <Image source={{ uri: mainUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      {insetUri ? (
        <View style={[MC.inset, { backgroundColor: colors.border + "55" }]}>
          <Image source={{ uri: insetUri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
        </View>
      ) : null}
      <View style={MC.topRow}>
        <View style={MC.pillDark}><Text style={MC.pillTxtLight}>{shortDate}</Text></View>
        <View style={MC.badgeDark}><Ionicons name={cat.icon as any} size={13} color="#fff" /></View>
      </View>
      <LinearGradient colors={["transparent", "rgba(0,0,0,0.15)", "rgba(0,0,0,0.82)"]} style={MC.overlay}>
        <Text style={MC.titleLight} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={MC.subLight} numberOfLines={1}>{subtitle}</Text> : null}
      </LinearGradient>
      {mem.isFavorite ? <Ionicons name="heart" size={13} color="#F43F5E" style={{ position: "absolute", bottom: 9, right: 9 }} /> : null}
    </Pressable>
  );
}

const MC = StyleSheet.create({
  card:      { aspectRatio: 4 / 5, borderRadius: 16, overflow: "hidden", position: "relative" },
  topRow:    { position: "absolute", top: 8, left: 8, right: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 2 },
  pillDark:  { backgroundColor: "rgba(0,0,0,0.5)", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  pillTint:  { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  pillTxt:   { fontSize: 9.5, fontWeight: "800", letterSpacing: 0.2 },
  pillTxtLight: { color: "#fff", fontSize: 9.5, fontWeight: "800", letterSpacing: 0.2 },
  badgeDark: { width: 21, height: 21, borderRadius: 10.5, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  badgeTint: { width: 21, height: 21, borderRadius: 10.5, alignItems: "center", justifyContent: "center" },
  inset:     { position: "absolute", right: 8, bottom: 8, width: 38, height: 30, borderRadius: 7, overflow: "hidden", borderWidth: 1.5, borderColor: "#fff", zIndex: 2 },
  overlay:   { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 9, paddingTop: 18, paddingBottom: 9 },
  titleLight:{ color: "#fff", fontSize: 12, fontWeight: "800", letterSpacing: -0.2, lineHeight: 14.5 },
  subLight:  { color: "rgba(255,255,255,0.85)", fontSize: 10, fontWeight: "600", marginTop: 1 },
  titleDark: { fontSize: 12, fontWeight: "800", letterSpacing: -0.2, lineHeight: 14.5 },
  subDark:   { fontSize: 10, fontWeight: "600", marginTop: 1, lineHeight: 13.5 },
});

// ── Memory Viewer ─────────────────────────────────────────────────────────────

function MemoryViewer({ memory, visible, onClose, onFavorite, onDelete, canDelete }: {
  memory: Memory | null;
  visible: boolean;
  onClose: () => void;
  onFavorite: (id: string, current: boolean) => void;
  onDelete: (id: string) => void;
  canDelete: boolean;
}) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const [photoIdx, setPhotoIdx] = useState(0);

  useEffect(() => {
    if (visible) setPhotoIdx(0);
  }, [visible, memory?.id]);

  if (!memory) return null;

  const photos = memory.photoUrls ?? [];
  const cat = CAT[memory.category] ?? CAT.memory;
  const note = memory.note ?? memory.body;
  const displayDate = getDisplayDate(memory);

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <StatusBar hidden />

        {/* Top bar */}
        <View style={{ position: "absolute", top: insets.top + 14, left: 0, right: 0, zIndex: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16 }}>
          <Pressable onPress={onClose} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }} hitSlop={10}>
            <Ionicons name="close" size={20} color="#fff" />
          </Pressable>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {canDelete && (
              <Pressable
                onPress={() => Alert.alert("Delete Memory", "This cannot be undone.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Delete", style: "destructive", onPress: () => { onDelete(memory.id); onClose(); } },
                ])}
                style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }}
                hitSlop={10}
              >
                <Ionicons name="trash-outline" size={18} color="#fff" />
              </Pressable>
            )}
            <Pressable
              onPress={() => onFavorite(memory.id, !!memory.isFavorite)}
              style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }}
              hitSlop={10}
            >
              <Ionicons name={memory.isFavorite ? "heart" : "heart-outline"} size={18} color={memory.isFavorite ? "#F43F5E" : "#fff"} />
            </Pressable>
          </View>
        </View>

        {/* Photo area */}
        {photos.length > 0 ? (
          <View style={{ flex: 1 }}>
            <ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={e => setPhotoIdx(Math.round(e.nativeEvent.contentOffset.x / SW))}
              style={{ flex: 1 }}
            >
              {photos.map((uri, i) => (
                <View key={i} style={{ width: SW, flex: 1, alignItems: "center", justifyContent: "center" }}>
                  <Image source={{ uri }} style={{ width: SW, flex: 1 }} resizeMode="contain" />
                </View>
              ))}
            </ScrollView>
            {photos.length > 1 && (
              <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, paddingBottom: 10 }}>
                {photos.map((_, i) => (
                  <View key={i} style={{ width: i === photoIdx ? 20 : 6, height: 6, borderRadius: 3, backgroundColor: i === photoIdx ? "#fff" : "rgba(255,255,255,0.3)" }} />
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 130, height: 130, borderRadius: 32, backgroundColor: cat.color + "25", alignItems: "center", justifyContent: "center" }}>
              <CatGlyph cat={cat} size={64} />
            </View>
          </View>
        )}

        {/* Info panel */}
        <View style={{ backgroundColor: "rgba(14,14,14,0.97)", paddingHorizontal: 22, paddingTop: 20, paddingBottom: Math.max(insets.bottom + 20, 36), gap: 6 }}>
          <View style={{ backgroundColor: cat.color + "28", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 2 }}>
            {cat.icon ? <Ionicons name={cat.icon as any} size={12} color={cat.color} /> : <Text style={{ fontSize: 12 }}>{cat.emoji}</Text>}
            <Text style={{ fontSize: 11, fontWeight: "700", color: cat.color }}>{memory.source === "living_faith" ? "Live Your Faith · Monthly Mission" : cat.label}</Text>
          </View>
          <Text style={{ fontSize: 22, fontWeight: "900", color: "#fff", letterSpacing: -0.5, lineHeight: 28 }}>{memory.title}</Text>
          <Text style={{ fontSize: 13, color: "rgba(255,255,255,0.45)" }}>{displayDate}</Text>
          {note ? (
            <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.75)", lineHeight: 22, marginTop: 6 }}>{note}</Text>
          ) : null}

          {/* Living Your Faith specifics */}
          {memory.source === "living_faith" && (
            <View style={{ marginTop: 10, gap: 10 }}>
              {memory.location ? <LyfDetail label="Where you served" value={memory.location} /> : null}
              {memory.lesson ? <LyfDetail label="What you learned" value={memory.lesson} /> : null}
              {memory.prayer ? <LyfDetail label="Prayer or takeaway" value={memory.prayer} /> : null}
              {memory.badgeName ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 }}>
                  <Ionicons name="ribbon-outline" size={16} color={cat.color} />
                  <Text style={{ fontSize: 13, fontWeight: "800", color: "rgba(255,255,255,0.9)" }}>Badge earned: {memory.badgeName}</Text>
                </View>
              ) : null}
              {memory.scriptureText ? (
                <View style={{ marginTop: 4 }}>
                  <Text style={{ fontSize: 14, fontStyle: "italic", color: "rgba(255,255,255,0.85)", lineHeight: 21 }}>&ldquo;{memory.scriptureText}&rdquo;</Text>
                  <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginTop: 3 }}>{memory.scriptureRef}</Text>
                </View>
              ) : null}
              {memory.partnerNames && memory.partnerNames.length === 2 ? (
                <Text style={{ fontSize: 12.5, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>{memory.partnerNames[0]} & {memory.partnerNames[1]}</Text>
              ) : null}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

// ── Filter Sheet ──────────────────────────────────────────────────────────────

function FilterSheet({ visible, current, onSelect, onClose, colors }: {
  visible: boolean;
  current: MemoryCategory | "all" | "favorites";
  onSelect: (c: MemoryCategory | "all" | "favorites") => void;
  onClose: () => void;
  colors: ThemeColors;
}) {
  const insets = useSafeAreaInsets();
  const OPTS: { key: MemoryCategory | "all" | "favorites"; label: string; emoji: string; color: string; icon?: string }[] = [
    { key: "all",       label: "All Memories", emoji: "🗂️",  color: "#6B7280" },
    { key: "favorites", label: "Favorites",    emoji: "❤️",  color: "#F43F5E" },
    ...Object.entries(CAT).map(([k, v]) => ({ key: k as MemoryCategory, ...v })),
  ];
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }} onPress={onClose}>
        <Pressable onPress={e => e.stopPropagation()} style={{ backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: insets.bottom + 24 }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginTop: 12, marginBottom: 20 }} />
          <Text style={{ fontSize: 18, fontWeight: "800", color: colors.foreground, paddingHorizontal: 22, marginBottom: 16 }}>Filter Memories</Text>
          <View style={{ paddingHorizontal: 16, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {OPTS.map(opt => {
              const active = current === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => { onSelect(opt.key); onClose(); }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, backgroundColor: active ? opt.color + "18" : colors.card, borderWidth: 1.5, borderColor: active ? opt.color : colors.border + "50" }}
                >
                  {opt.icon ? <Ionicons name={opt.icon as any} size={14} color={opt.color} /> : <Text style={{ fontSize: 14 }}>{opt.emoji}</Text>}
                  <Text style={{ fontSize: 12, fontWeight: "700", color: active ? opt.color : colors.mutedForeground }}>{opt.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Add Memory Modal ──────────────────────────────────────────────────────────

function AddMemoryModal({ visible, onClose, coupleId, userId }: {
  visible: boolean;
  onClose: () => void;
  coupleId: string;
  userId: string;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  // Living Your Faith memories are created automatically on mission completion —
  // never hand-picked here.
  const CATS = (Object.entries(CAT) as [MemoryCategory, typeof CAT[MemoryCategory]][]).filter(([k]) => k !== "living_faith" && k !== "weekly_connection");

  const [newTitle,     setNewTitle]     = useState("");
  const [newNote,      setNewNote]      = useState("");
  const [newCat,       setNewCat]       = useState<MemoryCategory>("memory");
  const [newDate,      setNewDate]      = useState(todayIso());
  const [localPhotos,  setLocalPhotos]  = useState<string[]>([]);
  const [previewIdx,   setPreviewIdx]   = useState(0);
  const [saving,       setSaving]       = useState(false);
  const [showCal,      setShowCal]      = useState(false);

  const reset = () => {
    setNewTitle(""); setNewNote(""); setNewCat("memory");
    setNewDate(todayIso()); setLocalPhotos([]); setPreviewIdx(0);
  };
  const close = () => { reset(); onClose(); };

  const pickLibrary = useCallback(async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow photo library access to add photos."); return; }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, allowsMultipleSelection: true, quality: 0.75 });
    if (!r.canceled) setLocalPhotos(prev => [...prev, ...r.assets.map(a => a.uri)].slice(0, 8));
  }, []);

  const pickCamera = useCallback(async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow camera access to take a photo."); return; }
    const r = await ImagePicker.launchCameraAsync({ quality: 0.75 });
    if (!r.canceled) setLocalPhotos(prev => [...prev, r.assets[0].uri].slice(0, 8));
  }, []);

  const showPicker = () => Alert.alert("Add Photo", "", [
    { text: "Camera Roll", onPress: pickLibrary },
    { text: "Take Photo",  onPress: pickCamera },
    { text: "Cancel", style: "cancel" },
  ]);

  const removePhoto = (uri: string) => setLocalPhotos(prev => {
    const next = prev.filter(u => u !== uri);
    if (previewIdx >= next.length) setPreviewIdx(Math.max(0, next.length - 1));
    return next;
  });

  const uploadPhoto = async (uri: string, memId: string, i: number): Promise<string | null> => {
    try {
      const blob = await (await fetch(uri)).blob();
      const storageRef = ref(storage, `memories/${coupleId}/${memId}/photo_${i}.jpg`);
      await uploadBytes(storageRef, blob);
      return await getDownloadURL(storageRef);
    } catch { return null; }
  };

  const save = async () => {
    if (!newTitle.trim() || !coupleId) return;
    setSaving(true);
    const id = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const meta = CAT[newCat];
    const dateObj = new Date(newDate + "T00:00:00");
    const photoUrls = localPhotos.length > 0
      ? (await Promise.all(localPhotos.map((u, i) => uploadPhoto(u, id, i)))).filter((u): u is string => u !== null)
      : [];

    await setDoc(doc(db, "coupleMemories", id), {
      id, title: newTitle.trim(), emoji: meta.emoji, category: newCat,
      note:      newNote.trim() || null,
      photoUrls: photoUrls.length > 0 ? photoUrls : null,
      date:      newDate,
      dateLabel: dateObj.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
      createdAt: new Date().toISOString(), coupleId, createdBy: userId,
    }).catch(() => {});

    setSaving(false);
    close();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        {/* Header */}
        <View style={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 14, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border + "30" }}>
          <Pressable onPress={close} hitSlop={12} style={{ marginRight: 14 }}>
            <Ionicons name="close" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={{ flex: 1, fontSize: 17, fontWeight: "800", color: colors.foreground, letterSpacing: -0.3 }}>{"Capture a Moment"}</Text>
          <Pressable onPress={save} disabled={!newTitle.trim() || saving} style={{ opacity: !newTitle.trim() || saving ? 0.38 : 1 }}>
            {saving
              ? <ActivityIndicator size="small" color="#8B5CF6" />
              : <Text style={{ fontSize: 16, fontWeight: "800", color: "#8B5CF6" }}>{"Save"}</Text>
            }
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Photo area */}
          {localPhotos.length === 0 ? (
            <Pressable onPress={showPicker} style={{ margin: 16, borderRadius: 20, overflow: "hidden", borderWidth: 1.5, borderColor: "#8B5CF628", borderStyle: "dashed" }}>
              <LinearGradient
                colors={["#8B5CF60D", "#F0427A07"]}
                style={{ aspectRatio: 4 / 3, alignItems: "center", justifyContent: "center", gap: 10 }}
              >
                <View style={{ width: 66, height: 66, borderRadius: 22, backgroundColor: "#8B5CF618", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="camera-outline" size={30} color="#8B5CF6" />
                </View>
                <Text style={{ fontSize: 15, fontWeight: "700", color: "#8B5CF6" }}>{"Add Photos"}</Text>
                <Text style={{ fontSize: 13, color: colors.mutedForeground }}>{"Camera roll or take a new photo"}</Text>
              </LinearGradient>
            </Pressable>
          ) : (
            <View>
              <View style={{ position: "relative" }}>
                <Image source={{ uri: localPhotos[previewIdx] }} style={{ width: SW, aspectRatio: 4 / 3 }} resizeMode="cover" />
                <Pressable onPress={() => removePhoto(localPhotos[previewIdx])} style={{ position: "absolute", top: 14, right: 14, width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" }} hitSlop={8}>
                  <Ionicons name="close" size={17} color="#fff" />
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12 }}>
                {localPhotos.map((uri, i) => (
                  <Pressable key={i} onPress={() => setPreviewIdx(i)}>
                    <Image source={{ uri }} style={{ width: 60, height: 60, borderRadius: 10, borderWidth: 2.5, borderColor: i === previewIdx ? "#8B5CF6" : "transparent" }} resizeMode="cover" />
                  </Pressable>
                ))}
                <Pressable onPress={showPicker} style={{ width: 60, height: 60, borderRadius: 10, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border + "50", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="add" size={22} color={colors.mutedForeground} />
                </Pressable>
              </ScrollView>
            </View>
          )}

          <View style={{ paddingHorizontal: 16, gap: 22, paddingBottom: 40 }}>
            {/* Category */}
            <View>
              <Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, color: colors.mutedForeground, marginBottom: 10 }}>{"Category"}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {CATS.map(([cat, m]) => (
                  <Pressable key={cat} onPress={() => setNewCat(cat)} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, backgroundColor: newCat === cat ? m.color + "18" : colors.card, borderWidth: 1.5, borderColor: newCat === cat ? m.color : colors.border + "50" }}>
                    <Text style={{ fontSize: 14 }}>{m.emoji}</Text>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: newCat === cat ? m.color : colors.mutedForeground }}>{m.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Title */}
            <View>
              <Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, color: colors.mutedForeground, marginBottom: 10 }}>{"What happened?"}</Text>
              <TextInput
                style={{ backgroundColor: colors.card, borderRadius: 14, padding: 16, fontSize: 16, color: colors.foreground, borderWidth: 1.5, borderColor: colors.border + "50" }}
                value={newTitle} onChangeText={setNewTitle}
                placeholder="Give this moment a name…"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>

            {/* Note */}
            <View>
              <Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, color: colors.mutedForeground, marginBottom: 10 }}>{"Tell the story"}</Text>
              <TextInput
                style={{ backgroundColor: colors.card, borderRadius: 14, padding: 16, fontSize: 15, color: colors.foreground, borderWidth: 1.5, borderColor: colors.border + "50", minHeight: 100, textAlignVertical: "top" }}
                value={newNote} onChangeText={setNewNote}
                placeholder="What made this moment special? How did you feel?"
                placeholderTextColor={colors.mutedForeground}
                multiline
              />
            </View>

            {/* Date */}
            <View>
              <Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, color: colors.mutedForeground, marginBottom: 10 }}>{"When"}</Text>
              <Pressable onPress={() => setShowCal(true)} style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 16, borderWidth: 1.5, borderColor: colors.border + "50" }}>
                <Ionicons name="calendar-outline" size={18} color={colors.mutedForeground} />
                <Text style={{ flex: 1, fontSize: 15, color: colors.foreground, fontWeight: "600" }}>{newDate ? fmtDateFull(newDate) : "Choose a date"}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <CalendarPickerModal
        visible={showCal}
        colors={colors}
        onClose={() => setShowCal(false)}
        onSave={(r: CalPickerResult) => { if (r.dates[0]) setNewDate(r.dates[0]); setShowCal(false); }}
        initialDates={newDate ? [newDate] : []}
        defaultMode="single"
        title="When did this happen?"
      />
    </Modal>
  );
}

// ── Workout Memory Viewer ───────────────────────────────────────────────────────
// Combined detail for a saved workout proof: ONE card = selfie MAIN + surroundings
// INSET + counter, then the workout details (Fitness Challenge · Workout X of Y ·
// challenge title · Completed by · date/time) + prev/heart/next. Arrows/swipe
// navigate between OTHER workout MEMORIES — never between the two proof photos.
// Rendered entirely from the memory docs (self-contained; works for either partner).
function WorkoutMemoryViewer({ memories, startId, visible, onClose, onUnheart, colors }: {
  memories: Memory[];
  startId: string | null;
  visible: boolean;
  onClose: () => void;
  onUnheart: (m: Memory) => void;
  colors: ThemeColors;
}) {
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<Memory>>(null);
  const startIndex = Math.max(0, memories.findIndex(m => m.id === startId));
  const [idx, setIdx] = useState(startIndex);

  useEffect(() => { if (visible) setIdx(startIndex); }, [visible, startId]);

  if (!visible || memories.length === 0) return null;

  const goTo = (i: number) => {
    if (i < 0 || i >= memories.length) return;
    listRef.current?.scrollToIndex({ index: i, animated: true });
  };
  // Remove the currently-visible workout memory (via ••• menu → confirmation).
  const removeCurrent = () => {
    const mem = memories[Math.min(idx, memories.length - 1)];
    if (mem) { onUnheart(mem); onClose(); }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {/* Top bar */}
        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12, paddingBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable onPress={onClose} hitSlop={16} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Pressable onPress={() => openMemoryMenu(removeCurrent)} hitSlop={16} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
            accessibilityRole="button" accessibilityLabel="Memory options">
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <FlatList
          ref={listRef}
          data={memories}
          keyExtractor={m => m.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(startIndex, memories.length - 1)}
          getItemLayout={(_, i) => ({ length: SW, offset: SW * i, index: i })}
          onMomentumScrollEnd={e => setIdx(Math.round(e.nativeEvent.contentOffset.x / SW))}
          onScrollToIndexFailed={info => setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, animated: false }), 60)}
          renderItem={({ item: mem, index: i }) => {
            const imgs = workoutMemImages(mem);
            const d = new Date(mem.createdAt);
            const dateStr = isNaN(d.getTime()) ? getDisplayDate(mem) : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
            const timeStr = isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
            const of  = mem.workoutTarget ? ` of ${mem.workoutTarget}` : "";
            const workoutLabel = mem.workoutNumber != null ? `Workout ${mem.workoutNumber}${of}` : cardLines(mem).title;
            const who = mem.submittedByName ?? (mem.title.match(/^(.+?)'s\s+/)?.[1] ?? "");
            return (
              <ScrollView style={{ width: SW }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
                {/* Photo: selfie MAIN + surroundings INSET + counter */}
                <View style={[WV.photoCard, { backgroundColor: colors.border + "22", borderColor: colors.border + "40" }]}>
                  {imgs.selfie ? <Image source={{ uri: imgs.selfie }} style={WV.photoMain} resizeMode="cover" /> : null}
                  <View style={WV.counterPill}><Text style={WV.counterTxt}>{`${i + 1} / ${memories.length}`}</Text></View>
                  {imgs.surroundings ? (
                    <View style={WV.envInset}><Image source={{ uri: imgs.surroundings }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /></View>
                  ) : null}
                </View>

                {/* Details */}
                <View style={[WV.infoCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                  <View style={[WV.kicker, { backgroundColor: colors.primary + "16" }]}>
                    <Ionicons name="barbell-outline" size={13} color={colors.primary} />
                    <Text style={[WV.kickerTxt, { color: colors.primary }]}>Fitness Challenge</Text>
                  </View>
                  <Text style={[WV.workout, { color: colors.foreground }]}>{workoutLabel}</Text>
                  <Text style={[WV.chTitle, { color: colors.mutedForeground }]} numberOfLines={1}>{mem.challengeTitle ?? "Fitness Challenge"}</Text>

                  <View style={[WV.divider, { backgroundColor: colors.border + "40" }]} />

                  <View style={WV.metaRow}>
                    <View style={[WV.iconTile, { backgroundColor: colors.primary + "16" }]}>
                      <Ionicons name="person-outline" size={18} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[WV.metaLabel, { color: colors.mutedForeground }]}>Completed by</Text>
                      <Text style={[WV.metaValue, { color: colors.foreground }]} numberOfLines={1}>{who || "—"}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={[WV.metaValueSm, { color: colors.foreground }]}>{dateStr}</Text>
                      <Text style={[WV.metaLabel, { color: colors.mutedForeground }]}>{timeStr}</Text>
                    </View>
                  </View>

                  <View style={[WV.divider, { backgroundColor: colors.border + "40" }]} />

                  {/* prev · heart (remove from Memories) · next */}
                  <View style={WV.controls}>
                    <Pressable onPress={() => goTo(i - 1)} disabled={i === 0}
                      style={[WV.circle, { borderColor: colors.border + "70", opacity: i === 0 ? 0.35 : 1 }]}
                      accessibilityRole="button" accessibilityLabel="Previous workout">
                      <Ionicons name="chevron-back" size={20} color={colors.foreground} />
                    </Pressable>
                    <Pressable onPress={() => confirmRemoveFromMemories(() => { onUnheart(mem); onClose(); })}
                      style={[WV.heart, { borderColor: colors.primary, backgroundColor: colors.primary + "14" }]}
                      accessibilityRole="button" accessibilityLabel="Remove from Our Memories">
                      <Ionicons name="heart" size={22} color={colors.primary} />
                    </Pressable>
                    <Pressable onPress={() => goTo(i + 1)} disabled={i === memories.length - 1}
                      style={[WV.circle, { borderColor: colors.border + "70", opacity: i === memories.length - 1 ? 0.35 : 1 }]}
                      accessibilityRole="button" accessibilityLabel="Next workout">
                      <Ionicons name="chevron-forward" size={20} color={colors.foreground} />
                    </Pressable>
                  </View>
                </View>
              </ScrollView>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const WV = StyleSheet.create({
  photoCard:   { width: "100%", aspectRatio: 4 / 5, borderRadius: 24, overflow: "hidden", position: "relative", borderWidth: 1, marginTop: 6 },
  photoMain:   { width: "100%", height: "100%" },
  counterPill: { position: "absolute", top: 14, left: 14, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 5 },
  counterTxt:  { color: "#fff", fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
  envInset:    { position: "absolute", right: 14, bottom: 14, width: 116, height: 88, borderRadius: 12, overflow: "hidden", borderWidth: 2, borderColor: "#fff", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 6 },
  infoCard:    { width: "100%", borderRadius: 20, borderWidth: 1, padding: 16, marginTop: 13 },
  kicker:      { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 11, paddingVertical: 6, borderRadius: 11 },
  kickerTxt:   { fontSize: 12.5, fontWeight: "800" },
  workout:     { fontSize: 21, fontWeight: "900", letterSpacing: -0.4, marginTop: 10 },
  chTitle:     { fontSize: 13, fontWeight: "600", marginTop: 3 },
  divider:     { height: 1, marginVertical: 11 },
  metaRow:     { flexDirection: "row", alignItems: "center", gap: 12 },
  iconTile:    { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  metaLabel:   { fontSize: 12, fontWeight: "600" },
  metaValue:   { fontSize: 15.5, fontWeight: "800", letterSpacing: -0.2, marginTop: 1 },
  metaValueSm: { fontSize: 13.5, fontWeight: "800", letterSpacing: -0.2 },
  controls:    { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  circle:      { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  heart:       { width: 54, height: 54, borderRadius: 27, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});

// ── Game / Art Memory Viewer ─────────────────────────────────────────────────
// Shows ONE saved drawing (Draw Together / Sketch & Guess) rendered from its
// vector strokes (read-only), with the prompt + game + date. No photo pager.
function GameMemoryViewer({ memory, visible, onClose, onRemove, colors }: {
  memory: Memory | null;
  visible: boolean;
  onClose: () => void;
  onRemove: (m: Memory) => void;
  colors: ThemeColors;
}) {
  const insets = useSafeAreaInsets();
  if (!visible || !memory) return null;
  const d = new Date(memory.createdAt);
  const dateStr = isNaN(d.getTime()) ? getDisplayDate(memory) : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const gameName = memory.gameKind === "draw" ? "Draw Together" : "Sketch & Guess";
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12, paddingBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable onPress={onClose} hitSlop={16} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Pressable onPress={() => openMemoryMenu(() => { onRemove(memory); onClose(); })} hitSlop={16} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
            accessibilityRole="button" accessibilityLabel="Memory options">
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
          <View style={{ width: "100%", aspectRatio: 1, borderRadius: 22, overflow: "hidden", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: colors.border + "40" }}>
            <SketchCanvas strokes={memory.strokes ?? []} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
          </View>
          <View style={{ marginTop: 18 }}>
            <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary + "16", borderRadius: 11, paddingHorizontal: 11, paddingVertical: 6 }}>
              <Ionicons name={memory.gameKind === "sketch" ? "brush-outline" : "color-palette-outline"} size={13} color={colors.primary} />
              <Text style={{ fontSize: 12.5, fontWeight: "800", color: colors.primary }}>{gameName}</Text>
            </View>
            <Text style={{ fontSize: 22, fontWeight: "900", letterSpacing: -0.4, color: colors.foreground, marginTop: 12 }}>{memory.title}</Text>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.mutedForeground, marginTop: 4 }}>{dateStr}</Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function MemoriesScreen() {
  const router      = useRouter();
  const insets      = useSafeAreaInsets();
  const { colors }  = useTheme();
  const { user, partner } = useUser();
  const { completedDates } = usePlannedDates();

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const coupleId  = userId ? (partnerId ? makeCoupleId(userId, partnerId) : userId) : null;

  const [memories,    setMemories]    = useState<Memory[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [showAdd,     setShowAdd]     = useState(false);
  const [filter,      setFilter]      = useState<MemFilter>("all");
  const [viewMemory,  setViewMemory]  = useState<Memory | null>(null);
  const [viewWorkout, setViewWorkout] = useState<Memory | null>(null);   // combined workout memory detail
  const [viewGame,    setViewGame]    = useState<Memory | null>(null);    // saved game/art detail

  // Saved game/art galleries (already couple-scoped + real-time) — merged in below.
  const { entries: drawEntries }   = useDrawTogetherGallery(coupleId);
  const { entries: sketchEntries } = useSketchGallery(coupleId);

  useEffect(() => {
    if (!coupleId) { setLoading(false); return; }
    const q = query(collection(db, "coupleMemories"), where("coupleId", "==", coupleId));
    const unsub = onSnapshot(q, snap => {
      setMemories(
        snap.docs
          .map(d => ({ id: d.id, ...d.data() } as Memory))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [coupleId]);

  const dateMemories: Memory[] = useMemo(() => completedDates.map(d => ({
    id:        d.id,
    title:     d.title,
    emoji:     d.emoji,
    category:  "date" as MemoryCategory,
    note:      d.memory,
    rating:    d.rating,
    dateLabel: d.dateDisplay,
    createdAt: d.plannedAt,
    coupleId:  d.coupleId ?? "",
    createdBy: d.plannedBy ?? "",
  })), [completedDates]);

  // Normalize saved game/art gallery entries → Memory items (type "game"). Vector
  // strokes render via SketchCanvas; ids are prefixed so they never collide with
  // coupleMemories docs (also the dedup guarantee — one saved drawing = one item).
  const gameMemories: Memory[] = useMemo(() => {
    const draws: Memory[] = drawEntries.map(e => ({
      id: `dt_${e.id}`, title: e.prompt || "Draw Together", emoji: "", category: "memory" as MemoryCategory,
      source: "draw_together", gameKind: "draw", strokes: e.strokes ?? [], sourceId: e.sessionId,
      createdBy: e.createdBy ?? "", createdAt: e.completedAt ?? e.savedAt ?? e.createdAt ?? "",
      dateLabel: "", coupleId: e.coupleId ?? coupleId ?? "",
    }));
    const sketches: Memory[] = sketchEntries.map(e => ({
      id: `sg_${e.id}`, title: e.prompt || "Sketch & Guess", emoji: "", category: "memory" as MemoryCategory,
      source: "sketch_guess", gameKind: "sketch", strokes: e.strokes ?? [], sourceId: e.matchId,
      createdBy: "", createdAt: e.createdAt ?? "",
      dateLabel: "", coupleId: coupleId ?? "",
    }));
    return [...draws, ...sketches];
  }, [drawEntries, sketchEntries, coupleId]);

  const allMemories = useMemo(() =>
    [...memories, ...dateMemories, ...gameMemories].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")),
    [memories, dateMemories, gameMemories]
  );

  const filtered = useMemo(() => {
    switch (filter) {
      case "workout": return allMemories.filter(isWorkoutMem);
      case "game":    return allMemories.filter(isGameMem);
      case "photo":   return allMemories.filter(isPhotoMem);
      default:        return allMemories;
    }
  }, [allMemories, filter]);

  // TEMP DEV-only visibility into which sources are (or aren't) connecting.
  useEffect(() => {
    if (!__DEV__) return;
    const workout = allMemories.filter(isWorkoutMem).length;
    const game    = allMemories.filter(isGameMem).length;
    const photo   = allMemories.filter(isPhotoMem).length;
    const generic = allMemories.length - workout - game - photo;
    console.log("[OurMemories] generic:", generic, "workout:", workout, "game:", game, "photo:", photo,
      "| total:", allMemories.length, "| filter:", filter,
      "| rendered:", filtered.map(m => `${m.id}:${isWorkoutMem(m) ? "workout" : isGameMem(m) ? "game" : isPhotoMem(m) ? "photo" : "other"}`));
  }, [allMemories, filtered, filter]);

  // All workout memories (one per workout proof) — the list the combined detail
  // arrows navigate between (NOT the two photos within a single proof).
  const workoutMemories = useMemo(() => allMemories.filter(isWorkoutMem), [allMemories]);

  const isDateMem = useCallback((id: string) => dateMemories.some(d => d.id === id), [dateMemories]);

  // Un-heart a combined workout memory: remove the Memory reference (delete the
  // coupleMemories doc + clear the proof's memoryId). Never deletes the proof/photos.
  const unheartWorkout = async (mem: Memory) => {
    setMemories(prev => prev.filter(m => m.id !== mem.id));   // optimistic
    await removeWorkoutProofFromMemory({ id: mem.proofId ?? "", challengeId: mem.challengeId, memoryId: mem.id });
  };

  const toggleFavorite = async (id: string, current: boolean) => {
    setMemories(prev => prev.map(m => m.id === id ? { ...m, isFavorite: !current } : m));
    if (viewMemory?.id === id) setViewMemory(prev => prev ? { ...prev, isFavorite: !current } : prev);
    await updateDoc(doc(db, "coupleMemories", id), { isFavorite: !current }).catch(() => {});
  };

  const deleteMemory = async (id: string) => {
    setMemories(prev => prev.filter(m => m.id !== id));
    await deleteDoc(doc(db, "coupleMemories", id)).catch(() => {});
  };

  // Remove a saved game/art memory from Our Memories: delete ONLY its gallery
  // entry (couples/{coupleId}/{drawTogetherGallery|sketchGallery}/{id}). The
  // gallery doc id is the memory id minus its dt_/sg_ prefix. The original game
  // session / match / history is separate and left untouched. Both partners
  // update live via the gallery onSnapshot hooks.
  const removeGameMemory = async (mem: Memory) => {
    if (!coupleId) return;
    const rawId = mem.id.replace(/^(dt_|sg_)/, "");
    const gallery = mem.source === "draw_together" ? "drawTogetherGallery" : "sketchGallery";
    await deleteDoc(doc(db, "couples", coupleId, gallery, rawId)).catch(() => {});
  };

  // Clean 2-column photo-album grid: 16px outer padding, 14px gap between cards.
  const GRID_PAD = 16, GRID_GAP = 14, COLS = 2;
  const cardW = Math.floor((SW - GRID_PAD * 2 - GRID_GAP * (COLS - 1)) / COLS);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header — back + "+" (Capture a Moment). Settings/tab bar unchanged. */}
      <View style={{ paddingTop: insets.top + 8, paddingBottom: 4, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", backgroundColor: colors.background }}>
        <Pressable onPress={() => router.back()} style={{ padding: 8, marginLeft: -8 }} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => setShowAdd(true)}
          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary + "1A", alignItems: "center", justifyContent: "center" }}
          hitSlop={8}
          accessibilityRole="button" accessibilityLabel="Capture a Moment"
        >
          <Ionicons name="add" size={22} color={colors.primary} />
        </Pressable>
      </View>

      {/* Content */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.mutedForeground} />
        </View>
      ) : allMemories.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <EmptyState onAdd={() => setShowAdd(true)} colors={colors} />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} showsVerticalScrollIndicator={false}>
          {/* Title */}
          <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 4 }}>
            <Text style={{ fontSize: 30, fontWeight: "800", color: colors.foreground, letterSpacing: -0.6 }}>Our Memories</Text>
            <Text style={{ fontSize: 15, color: colors.mutedForeground, marginTop: 6 }}>The things you've done together.</Text>
          </View>

          {/* Segmented filter */}
          <View style={{ flexDirection: "row", marginHorizontal: 16, marginTop: 12, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border + "40", padding: 4 }}>
            {MEM_FILTERS.map(f => {
              const active = filter === f.key;
              return (
                <Pressable key={f.key} onPress={() => setFilter(f.key)} style={{ flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: "center", backgroundColor: active ? colors.primary : "transparent" }} accessibilityRole="button" accessibilityLabel={f.label}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: active ? "#fff" : colors.mutedForeground }}>{f.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* 2-column memory grid */}
          {filtered.length === 0 ? (
            <Text style={{ textAlign: "center", color: colors.mutedForeground, fontSize: 14, fontWeight: "600", paddingTop: 48 }}>Nothing here yet.</Text>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: GRID_PAD, gap: GRID_GAP, marginTop: 16 }}>
              {filtered.map(mem => (
                <MemoryCard key={mem.id} mem={mem} width={cardW} colors={colors} onPress={() => (isGameMem(mem) ? setViewGame(mem) : isWorkoutMem(mem) ? setViewWorkout(mem) : setViewMemory(mem))} />
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* Modals */}
      <MemoryViewer
        memory={viewMemory}
        visible={viewMemory !== null}
        onClose={() => setViewMemory(null)}
        onFavorite={toggleFavorite}
        onDelete={deleteMemory}
        canDelete={viewMemory !== null && !isDateMem(viewMemory.id)}
      />
      <WorkoutMemoryViewer
        memories={workoutMemories}
        startId={viewWorkout?.id ?? null}
        visible={viewWorkout !== null}
        onClose={() => setViewWorkout(null)}
        onUnheart={unheartWorkout}
        colors={colors}
      />
      <GameMemoryViewer
        memory={viewGame}
        visible={viewGame !== null}
        onClose={() => setViewGame(null)}
        onRemove={removeGameMemory}
        colors={colors}
      />
      {coupleId && (
        <AddMemoryModal
          visible={showAdd}
          onClose={() => setShowAdd(false)}
          coupleId={coupleId}
          userId={userId}
        />
      )}
    </View>
  );
}

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  View, Text, ScrollView, Pressable, Modal, TextInput, ActivityIndicator,
  KeyboardAvoidingView, Platform, Alert, Image, Dimensions, StatusBar,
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
import { CalendarPickerModal, type CalPickerResult, fmtDateFull, todayIso } from "../components/CalendarPickerModal";

const { width: SW } = Dimensions.get("window");

// ── Types ─────────────────────────────────────────────────────────────────────

type MemoryCategory =
  | "date" | "milestone" | "vacation" | "challenge" | "goal"
  | "anniversary" | "memory" | "reflection" | "family" | "living_faith" | "weekly_connection";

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
const CAT: Record<MemoryCategory, { label: string; emoji: string; color: string; icon?: string }> = {
  date:         { label: "Date Night",   emoji: "❤️",  color: "#F0427A" },
  milestone:    { label: "Milestone",    emoji: "🏆",  color: "#F59E0B" },
  vacation:     { label: "Vacation",     emoji: "✈️",  color: "#06B6D4" },
  challenge:    { label: "Challenge",    emoji: "💪",  color: "#8B5CF6" },
  goal:         { label: "Goal",         emoji: "🎯",  color: "#22C55E" },
  anniversary:  { label: "Anniversary",  emoji: "💍",  color: "#EC4899" },
  memory:       { label: "Memory",       emoji: "📸",  color: "#F97316" },
  reflection:   { label: "Reflection",   emoji: "✨",  color: "#60A5FA" },
  family:       { label: "Family Night", emoji: "👨‍👩‍👧‍👦", color: "#14B8A6" },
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

function MemoryCard({ mem, onPress }: { mem: Memory; onPress: () => void }) {
  const { colors } = useTheme();
  const cat = CAT[mem.category] ?? CAT.memory;
  const firstPhoto = mem.photoUrls?.[0];
  const photoCount = mem.photoUrls?.length ?? 0;
  const displayDate = getDisplayDate(mem);
  const note = mem.note ?? mem.body;

  if (!firstPhoto) {
    return (
      <Pressable onPress={onPress} style={{
        marginHorizontal: 16, marginBottom: 10, borderRadius: 18,
        backgroundColor: colors.card, overflow: "hidden",
        borderWidth: 1, borderColor: colors.border + "40",
      }}>
        <View style={{ backgroundColor: cat.color + "0D", paddingHorizontal: 18, paddingVertical: 20, flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View style={{ width: 54, height: 54, borderRadius: 16, backgroundColor: cat.color + "1E", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <CatGlyph cat={cat} size={26} />
          </View>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground, lineHeight: 20 }} numberOfLines={2}>{mem.title}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <View style={{ backgroundColor: cat.color + "1A", borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2 }}>
                <Text style={{ fontSize: 10, fontWeight: "700", color: cat.color }}>{cat.label}</Text>
              </View>
              <Text style={{ fontSize: 11, color: colors.mutedForeground }}>{displayDate}</Text>
            </View>
            {note
              ? <Text style={{ fontSize: 12, color: colors.mutedForeground, lineHeight: 18 }} numberOfLines={1}>{note}</Text>
              : null}
          </View>
          {mem.isFavorite ? <Ionicons name="heart" size={16} color="#F43F5E" style={{ flexShrink: 0 }} /> : null}
        </View>
      </Pressable>
    );
  }

  // Photo card — edge-to-edge
  return (
    <Pressable onPress={onPress} style={{ marginBottom: 10, overflow: "hidden" }}>
      <View style={{ position: "relative" }}>
        <Image source={{ uri: firstPhoto }} style={{ width: SW, aspectRatio: 4 / 3 }} resizeMode="cover" />
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.7)"]}
          style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 130, justifyContent: "flex-end", paddingHorizontal: 16, paddingBottom: 14 }}
        >
          <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontSize: 18, fontWeight: "900", color: "#fff", lineHeight: 24, letterSpacing: -0.4 }} numberOfLines={2}>{mem.title}</Text>
              <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.65)" }}>{displayDate}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginLeft: 10, flexShrink: 0 }}>
              {mem.isFavorite ? <Ionicons name="heart" size={16} color="#F43F5E" /> : null}
              {photoCount > 1 ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(0,0,0,0.45)", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 }}>
                  <Ionicons name="images-outline" size={12} color="rgba(255,255,255,0.9)" />
                  <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.9)", fontWeight: "700" }}>{photoCount}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </LinearGradient>
        {/* Category badge */}
        <View style={{ position: "absolute", top: 12, right: 12, backgroundColor: "rgba(0,0,0,0.42)", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 4 }}>
          {cat.icon ? <Ionicons name={cat.icon as any} size={11} color="#fff" /> : <Text style={{ fontSize: 11 }}>{cat.emoji}</Text>}
          <Text style={{ fontSize: 10, color: "#fff", fontWeight: "700" }}>{cat.label}</Text>
        </View>
      </View>
    </Pressable>
  );
}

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
  const [filterCat,   setFilterCat]   = useState<MemoryCategory | "all" | "favorites">("all");
  const [showFilter,  setShowFilter]  = useState(false);
  const [viewMemory,  setViewMemory]  = useState<Memory | null>(null);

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

  const allMemories = useMemo(() =>
    [...memories, ...dateMemories].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [memories, dateMemories]
  );

  const filtered = useMemo(() => {
    if (filterCat === "all")       return allMemories;
    if (filterCat === "favorites") return allMemories.filter(m => m.isFavorite);
    return allMemories.filter(m => m.category === filterCat);
  }, [allMemories, filterCat]);

  const groups = useMemo(() => groupByMonth(filtered), [filtered]);

  const isDateMem = useCallback((id: string) => dateMemories.some(d => d.id === id), [dateMemories]);

  const toggleFavorite = async (id: string, current: boolean) => {
    setMemories(prev => prev.map(m => m.id === id ? { ...m, isFavorite: !current } : m));
    if (viewMemory?.id === id) setViewMemory(prev => prev ? { ...prev, isFavorite: !current } : prev);
    await updateDoc(doc(db, "coupleMemories", id), { isFavorite: !current }).catch(() => {});
  };

  const deleteMemory = async (id: string) => {
    setMemories(prev => prev.filter(m => m.id !== id));
    await deleteDoc(doc(db, "coupleMemories", id)).catch(() => {});
  };

  const filterActive = filterCat !== "all";
  const filterLabel = filterCat === "favorites" ? "❤️ Favorites" : filterCat !== "all" ? `${CAT[filterCat as MemoryCategory].emoji} ${CAT[filterCat as MemoryCategory].label}` : "";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{ paddingTop: insets.top + 8, paddingBottom: 14, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: filterActive || allMemories.length > 0 ? colors.border + "30" : "transparent" }}>
        <Pressable onPress={() => router.back()} style={{ padding: 8, marginLeft: -8, marginRight: 8 }} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={{ flex: 1, fontSize: 20, fontWeight: "900", color: colors.foreground, letterSpacing: -0.5 }}>{"Memories"}</Text>
        {allMemories.length > 0 && (
          <Pressable onPress={() => setShowFilter(true)} style={{ padding: 8, marginRight: 4 }} hitSlop={8}>
            <Ionicons name={filterActive ? "funnel" : "funnel-outline"} size={20} color={filterActive ? colors.primary : colors.mutedForeground} />
          </Pressable>
        )}
        <Pressable
          onPress={() => setShowAdd(true)}
          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary + "1A", alignItems: "center", justifyContent: "center" }}
          hitSlop={8}
        >
          <Ionicons name="add" size={22} color={colors.primary} />
        </Pressable>
      </View>

      {/* Active filter chip */}
      {filterActive && (
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.background }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary + "14", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>{filterLabel}</Text>
            <Pressable onPress={() => setFilterCat("all")} hitSlop={8}>
              <Ionicons name="close-circle" size={15} color={colors.primary} />
            </Pressable>
          </View>
        </View>
      )}

      {/* Content */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.mutedForeground} />
        </View>
      ) : allMemories.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          <EmptyState onAdd={() => setShowAdd(true)} colors={colors} />
        </ScrollView>
      ) : filtered.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 }}>
          <Text style={{ fontSize: 40 }}>🔍</Text>
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>{"No memories here yet"}</Text>
          <Pressable onPress={() => setFilterCat("all")} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.card }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.mutedForeground }}>{"Clear filter"}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} showsVerticalScrollIndicator={false}>
          {groups.map(group => (
            <View key={group.key}>
              {/* Month header */}
              <View style={{ paddingHorizontal: 16, paddingTop: 22, paddingBottom: 10 }}>
                <Text style={{ fontSize: 13, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>
                  {group.label}
                </Text>
              </View>
              {group.items.map(mem => (
                <MemoryCard key={mem.id} mem={mem} onPress={() => setViewMemory(mem)} />
              ))}
            </View>
          ))}
        </ScrollView>
      )}

      {/* FAB — always visible when memories exist */}
      {allMemories.length > 0 && (
        <Pressable
          onPress={() => setShowAdd(true)}
          style={{ position: "absolute", bottom: insets.bottom + 24, right: 22, borderRadius: 28, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}
        >
          <LinearGradient colors={["#F0427A", "#8B5CF6"]} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 14 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Ionicons name="camera-outline" size={18} color="#fff" />
            <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>{"Capture a Moment"}</Text>
          </LinearGradient>
        </Pressable>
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
      <FilterSheet
        visible={showFilter}
        current={filterCat}
        onSelect={setFilterCat}
        onClose={() => setShowFilter(false)}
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

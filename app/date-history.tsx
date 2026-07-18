import React, { useState } from "react";
import {
  View, Text, ScrollView, Pressable, Modal, TextInput,
  ActivityIndicator, Platform, Linking, Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { usePlannedDates, type PlannedDate } from "../context/PlannedDatesContext";
import { useSavedDates, type SavedDate } from "../context/SavedDatesContext";

// ── Helpers ───────────────────────────────────────────────────────────────────

function countdownLabel(dateStr: string, time: string): string {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    const hour = parseTimeHour(time);
    const target = new Date(y, m - 1, d, hour, 0, 0);
    const now    = new Date();
    const ms     = target.getTime() - now.getTime();
    if (ms <= 0) return "Today!";
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today!";
    if (days === 1) return "Tomorrow";
    return `${days} days away`;
  } catch {
    return "";
  }
}

function parseTimeHour(time: string): number {
  try {
    const lower = time.toLowerCase();
    const isPM  = lower.includes("pm");
    const clean = lower.replace(/[apm\s]/g, "");
    const parts = clean.split(":").map(Number);
    let h = parts[0];
    if (isPM && h !== 12) h += 12;
    if (!isPM && h === 12) h = 0;
    return h;
  } catch {
    return 19;
  }
}

function starEmoji(n: number): string {
  return Array.from({ length: 5 }, (_, i) => i < n ? "⭐" : "☆").join("");
}

function openMaps(lat: number, lon: number, name: string) {
  const url = Platform.OS === "ios"
    ? `maps://0,0?daddr=${lat},${lon}`
    : `https://maps.google.com/?daddr=${lat},${lon}`;
  Linking.openURL(url).catch(() => {});
}

// ── Review Modal ──────────────────────────────────────────────────────────────

function ReviewModal({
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
          {/* Emoji icon */}
          <View style={{ alignItems: "center", paddingVertical: 8 }}>
            <Text style={{ fontSize: 52 }}>{date.emoji}</Text>
          </View>

          {/* Star rating */}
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

          {/* Memory note */}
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

        {/* Submit */}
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

// ── Date Card ─────────────────────────────────────────────────────────────────

function UpcomingCard({ date, onCancel, onHistory }: {
  date: PlannedDate;
  onCancel: () => void;
  onHistory: () => void;
}) {
  const { colors } = useTheme();
  const countdown  = countdownLabel(date.dateStr, date.time);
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
        {/* Header row */}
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

        {/* Info pills */}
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

        {/* Actions */}
        <View style={{ flexDirection: "row", gap: 10 }}>
          {date.lat != null && date.lon != null && (
            <Pressable
              style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 14, backgroundColor: colors.primary + "14", borderWidth: 1, borderColor: colors.primary + "40" }}
              onPress={() => openMaps(date.lat!, date.lon!, date.locationName ?? date.title)}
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

function CompletedCard({ date, onReview, onRepeat, onToggleFav }: {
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
            <Text style={{ fontSize: 14, marginTop: 4 }}>{starEmoji(date.rating)}</Text>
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

// ── Main Screen ───────────────────────────────────────────────────────────────

type Tab = "upcoming" | "saved" | "completed" | "favorites";

export default function DateHistoryScreen() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const {
    upcomingDates, completedDates, favoriteDates,
    loading, cancelDate, completeDate, toggleFavorite,
  } = usePlannedDates();
  const { savedDates, removeSavedDate } = useSavedDates();

  const [tab,           setTab]           = useState<Tab>("upcoming");
  const [reviewDate,    setReviewDate]    = useState<PlannedDate | null>(null);
  const [showReview,    setShowReview]    = useState(false);

  const handleReviewSubmit = async (rating: number, memory: string) => {
    if (!reviewDate) return;
    await completeDate(reviewDate.id, { rating, memory });
    setShowReview(false);
    setReviewDate(null);
  };

  const openReview = (date: PlannedDate) => {
    setReviewDate(date);
    setShowReview(true);
  };

  const handleRepeat = (date: PlannedDate) => {
    // Navigate back to date wheel to re-spin/plan
    router.back();
  };

  const TABS: { key: Tab; label: string; emoji: string; count: number }[] = [
    { key: "upcoming",  label: "Upcoming",  emoji: "📅", count: upcomingDates.length  },
    { key: "saved",     label: "Saved",     emoji: "🔖", count: savedDates.length     },
    { key: "completed", label: "Completed", emoji: "✅", count: completedDates.length },
    { key: "favorites", label: "Favorites", emoji: "❤️", count: favoriteDates.length  },
  ];

  const displayList: PlannedDate[] =
    tab === "upcoming"  ? upcomingDates  :
    tab === "completed" ? completedDates :
    tab === "saved"     ? []             : // handled separately
    favoriteDates;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{
        paddingTop: insets.top + 8, paddingBottom: 14, paddingHorizontal: 20,
        flexDirection: "row", alignItems: "center",
        backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border,
      }}>
        <Pressable onPress={() => router.back()} style={{ padding: 8, marginLeft: -8, marginRight: 8 }} hitSlop={8}>
          <Text style={{ fontSize: 22, color: colors.foreground }}>←</Text>
        </Pressable>
        <Text style={{ flex: 1, fontSize: 18, fontWeight: "700", color: colors.foreground }}>Date History</Text>
        <Pressable
          style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: "#F0427A18", borderWidth: 1, borderColor: "#F0427A30" }}
          onPress={() => (router as any).push("/date-wheel")}
        >
          <Text style={{ fontSize: 12 }}>🎡</Text>
          <Text style={{ fontSize: 12, fontWeight: "700", color: "#F0427A" }}>Spin</Text>
        </Pressable>
      </View>

      {/* Tab bar */}
      <View style={{
        flexDirection: "row", backgroundColor: colors.card,
        borderBottomWidth: 1, borderBottomColor: colors.border,
        paddingHorizontal: 16, paddingTop: 8,
      }}>
        {TABS.map(t => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={{
                flex: 1, alignItems: "center", paddingBottom: 10, gap: 4,
                borderBottomWidth: 2,
                borderBottomColor: active ? "#F0427A" : "transparent",
              }}
            >
              <Text style={{ fontSize: 16 }}>{t.emoji}</Text>
              <Text style={{ fontSize: 12, fontWeight: "700", color: active ? "#F0427A" : colors.mutedForeground }}>{t.label}</Text>
              {t.count > 0 && (
                <View style={{ position: "absolute", top: 0, right: 8, width: 16, height: 16, borderRadius: 8, backgroundColor: "#F0427A", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 9, fontWeight: "900", color: "#fff" }}>{t.count}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Content */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={colors.mutedForeground} />
        </View>
      ) : (tab !== "saved" && displayList.length === 0) ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 }}>
          <Text style={{ fontSize: 48 }}>
            {tab === "upcoming" ? "📅" : tab === "completed" ? "✅" : "❤️"}
          </Text>
          <Text style={{ fontSize: 18, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>
            {tab === "upcoming"  ? "No upcoming dates" :
             tab === "completed" ? "No completed dates yet" :
             "No favorites yet"}
          </Text>
          <Text style={{ fontSize: 14, color: colors.mutedForeground, textAlign: "center", lineHeight: 22 }}>
            {tab === "upcoming"
              ? "Spin the Date Wheel to plan your next adventure together."
              : tab === "completed"
              ? "After your date, mark it complete and leave a memory."
              : "Heart any completed date to save it as a favorite."}
          </Text>
          {tab === "upcoming" && (
            <Pressable
              style={{ borderRadius: 16, overflow: "hidden", marginTop: 8 }}
              onPress={() => (router as any).push("/date-wheel")}
            >
              <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingHorizontal: 28, paddingVertical: 14, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ fontSize: 18 }}>🎡</Text>
                <Text style={{ fontSize: 15, fontWeight: "800", color: "#fff" }}>Spin the Wheel</Text>
              </LinearGradient>
            </Pressable>
          )}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}
          showsVerticalScrollIndicator={false}
        >
          {tab === "upcoming" && upcomingDates.map(date => (
            <UpcomingCard
              key={date.id}
              date={date}
              onCancel={() => cancelDate(date.id)}
              onHistory={() => {}}
            />
          ))}

          {tab === "saved" && (
            savedDates.length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 40, gap: 14 }}>
                <Text style={{ fontSize: 36 }}>🔖</Text>
                <Text style={{ fontSize: 16, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>No saved ideas yet</Text>
                <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 20 }}>
                  Spin the Date Wheel and save ideas you love.
                </Text>
              </View>
            ) : savedDates.map((s: SavedDate) => (
              <View key={s.firestoreId} style={{ backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 10, gap: 10, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#F0427A15", alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 22 }}>{s.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }}>{s.locationName ?? s.title}</Text>
                    {s.address && <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>{s.address}</Text>}
                    <View style={{ flexDirection: "row", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                      {s.estimatedCost && <Text style={{ fontSize: 11, color: colors.mutedForeground }}>💵 {s.estimatedCost}</Text>}
                      {s.estimatedTime && <Text style={{ fontSize: 11, color: colors.mutedForeground }}>⏱ {s.estimatedTime}</Text>}
                      {s.distance      && <Text style={{ fontSize: 11, color: colors.mutedForeground }}>📍 {s.distance}</Text>}
                    </View>
                  </View>
                  <Pressable hitSlop={10} onPress={() => Alert.alert("Remove saved date?", `Remove "${s.locationName ?? s.title}" from saved?`, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => removeSavedDate(s.firestoreId) }])}>
                    <Ionicons name="bookmark" size={20} color="#F0427A" />
                  </Pressable>
                </View>
                {s.whyItFits && (
                  <View style={{ backgroundColor: colors.background, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: colors.border }}>
                    <Text style={{ fontSize: 12, color: colors.mutedForeground, lineHeight: 17 }}>{s.whyItFits}</Text>
                  </View>
                )}
                {s.itinerary && (
                  <Pressable
                    style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 13, backgroundColor: "#6C63FF14", borderWidth: 1.5, borderColor: "#6C63FF50" }}
                    onPress={() => (router as any).push(`/date-itinerary?savedId=${s.firestoreId}`)}
                  >
                    <Ionicons name="map-outline" size={14} color="#6C63FF" />
                    <Text style={{ fontSize: 13, fontWeight: "800", color: "#6C63FF" }}>View Full Plan</Text>
                    <Ionicons name="chevron-forward" size={14} color="#6C63FF" />
                  </Pressable>
                )}
              </View>
            ))
          )}

          {(tab === "completed" || tab === "favorites") && displayList.map(date => (
            <CompletedCard
              key={date.id}
              date={date}
              onReview={() => openReview(date)}
              onRepeat={() => handleRepeat(date)}
              onToggleFav={() => toggleFavorite(date.id)}
            />
          ))}
        </ScrollView>
      )}

      {/* Review modal */}
      <ReviewModal
        date={reviewDate}
        visible={showReview}
        onClose={() => { setShowReview(false); setReviewDate(null); }}
        onSubmit={handleReviewSubmit}
      />
    </View>
  );
}

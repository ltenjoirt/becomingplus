import React, { useState, useCallback, useMemo } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Alert, Share,
  Linking, Platform, Modal, TextInput, RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useSavedDates, SavedDate } from "../context/SavedDatesContext";
import { useCalendar } from "../context/CalendarContext";
import { ThemeColors } from "../constants/Themes";

const CATEGORY_LABELS: Record<string, string> = {
  "night-in":  "Night In",
  "night-out": "Night Out",
  "budget":    "Budget Friendly",
  "faith":     "Faith",
  "adventure": "Adventure",
  "food":      "Food",
  "fitness":   "Fitness",
  "creative":  "Creative",
  "location":  "Local Spot",
};

const CATEGORY_COLORS: Record<string, string> = {
  "night-in":  "#6366F1",
  "night-out": "#F0427A",
  "budget":    "#22C55E",
  "faith":     "#8B5CF6",
  "adventure": "#F97316",
  "food":      "#F59E0B",
  "fitness":   "#06B6D4",
  "creative":  "#EC4899",
  "location":  "#F0427A",
};

function openDirections(lat: number, lon: number) {
  const url = Platform.OS === "ios"
    ? `maps://0,0?daddr=${lat},${lon}`
    : `https://maps.google.com/?daddr=${lat},${lon}&travelmode=driving`;
  Linking.openURL(url).catch(() =>
    Linking.openURL(`https://maps.google.com/?daddr=${lat},${lon}`)
  );
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function fmtDate(iso: string) {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export default function SavedDatesScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { savedDates, loading, removeSavedDate } = useSavedDates();
  const { addEvent } = useCalendar();

  const [refreshing,     setRefreshing]     = useState(false);
  const [calModalIdea,   setCalModalIdea]   = useState<SavedDate | null>(null);
  const [calDateStr,     setCalDateStr]     = useState("");
  const [calTime,        setCalTime]        = useState("7:00 PM");

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  }, []);

  const remove = useCallback((idea: SavedDate) => {
    Alert.alert("Remove Date Idea?", "This will remove it from your saved list.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removeSavedDate(idea.firestoreId) },
    ]);
  }, [removeSavedDate]);

  const share = useCallback((idea: SavedDate) => {
    const loc  = idea.locationName ? `\n📍 ${idea.locationName}` : "";
    const dist = idea.distance ? ` · ${idea.distance}` : "";
    Share.share({
      message: `${idea.emoji} ${idea.title}${loc}${dist}\n\n${idea.description}\n\nEstimated cost: ${idea.estimatedCost} · Time: ${idea.estimatedTime}\n\nSaved with Us+`,
    });
  }, []);

  const openCalModal = (idea: SavedDate) => {
    const today = new Date();
    setCalDateStr(`${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`);
    setCalTime("7:00 PM");
    setCalModalIdea(idea);
  };

  const handleAddToCalendar = async () => {
    if (!calModalIdea || !calDateStr.trim()) return;
    await addEvent(calDateStr.trim(), {
      title: `${calModalIdea.emoji} ${calModalIdea.locationName ?? calModalIdea.title}`,
      time:  calTime.trim() || "All Day",
      color: CATEGORY_COLORS[calModalIdea.category] ?? "#F0427A",
      emoji: calModalIdea.emoji,
      type:  "date",
    });
    setCalModalIdea(null);
    Alert.alert("Added to Calendar! 📅", "This date idea has been added to your shared calendar.");
  };

  return (
    <View style={[S.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 12 }]}>
        <Pressable style={S.headerBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Saved Dates 📌</Text>
        {savedDates.length > 0 ? (
          <Pressable
            style={S.headerBtn}
            onPress={() => Alert.alert("Clear All Saved Dates?", "This cannot be undone.", [
              { text: "Cancel", style: "cancel" },
              { text: "Clear All", style: "destructive", onPress: () =>
                savedDates.forEach(d => removeSavedDate(d.firestoreId)) },
            ])}
          >
            <Ionicons name="trash-outline" size={20} color="#EF4444" />
          </Pressable>
        ) : (
          <View style={S.headerBtn} />
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={S.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {!loading && savedDates.length === 0 && (
          <View style={S.empty}>
            <Text style={{ fontSize: 56 }}>📌</Text>
            <Text style={[S.emptyTitle, { color: colors.foreground }]}>No Saved Dates Yet</Text>
            <Text style={[S.emptySub, { color: colors.mutedForeground }]}>
              Spin the Date Wheel and save ideas{"\n"}you want to try together.
            </Text>
            <Pressable style={S.goBtn} onPress={() => (router as any).push("/date-wheel")}>
              <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.goBtnGrad}>
                <Text style={S.goBtnText}>Spin the Date Wheel 🎡</Text>
              </LinearGradient>
            </Pressable>
          </View>
        )}

        {savedDates.length > 0 && (
          <Text style={[S.count, { color: colors.mutedForeground }]}>
            {savedDates.length} saved date idea{savedDates.length !== 1 ? "s" : ""}
          </Text>
        )}

        {savedDates.map(idea => {
          const catColor = CATEGORY_COLORS[idea.category] ?? "#6366F1";
          return (
            <Pressable
              key={idea.firestoreId}
              style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
              onPress={() => idea.itinerary && router.push(`/date-itinerary?savedId=${idea.firestoreId}` as any)}
            >
              <View style={S.cardInner}>
                {/* Top row */}
                <View style={S.cardTop}>
                  <View style={[S.emojiBox, { backgroundColor: catColor + "18" }]}>
                    <Text style={{ fontSize: 26 }}>{idea.emoji}</Text>
                  </View>
                  <View style={S.cardTitles}>
                    <Text style={[S.cardTitle, { color: colors.foreground }]}>{idea.title}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <View style={[S.catPill, { backgroundColor: catColor + "18" }]}>
                        <Text style={[S.catPillText, { color: catColor }]}>
                          {CATEGORY_LABELS[idea.category] ?? idea.category}
                        </Text>
                      </View>
                      <Text style={[S.catPillText, { color: colors.mutedForeground }]}>
                        Saved {fmtDate(idea.savedAt)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Primary venue location */}
                {idea.locationName && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <Ionicons name="location-outline" size={13} color={catColor} />
                    <Text style={[S.metaText, { color: catColor }]} numberOfLines={1}>{idea.locationName}</Text>
                    {idea.distance && (
                      <Text style={[S.metaText, { color: colors.mutedForeground }]}>· {idea.distance}</Text>
                    )}
                  </View>
                )}

                {/* Combo second venue */}
                {idea.comboLocationName && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <Text style={{ fontSize: 13 }}>{idea.comboEmoji ?? "🍽️"}</Text>
                    <Ionicons name="location-outline" size={13} color={colors.mutedForeground} />
                    <Text style={[S.metaText, { color: colors.mutedForeground }]} numberOfLines={1}>
                      Then: {idea.comboLocationName}
                    </Text>
                    {idea.comboDistance && (
                      <Text style={[S.metaText, { color: colors.mutedForeground }]}>· {idea.comboDistance}</Text>
                    )}
                  </View>
                )}

                <Text style={[S.cardDesc, { color: colors.mutedForeground }]}>{idea.description}</Text>

                <View style={S.cardMeta}>
                  <View style={S.metaItem}>
                    <Ionicons name="cash-outline" size={13} color={colors.mutedForeground} />
                    <Text style={[S.metaText, { color: colors.mutedForeground }]}>{idea.estimatedCost}</Text>
                  </View>
                  <View style={S.metaItem}>
                    <Ionicons name="time-outline" size={13} color={colors.mutedForeground} />
                    <Text style={[S.metaText, { color: colors.mutedForeground }]}>{idea.estimatedTime}</Text>
                  </View>
                </View>

                {/* View Itinerary — only when a full itinerary was saved */}
                {idea.itinerary && (
                  <Pressable
                    style={[S.viewPlanBtn, { borderColor: catColor + "60", backgroundColor: catColor + "14" }]}
                    onPress={e => { e.stopPropagation(); router.push(`/date-itinerary?savedId=${idea.firestoreId}` as any); }}
                  >
                    <Ionicons name="map-outline" size={15} color={catColor} />
                    <Text style={[S.viewPlanText, { color: catColor }]}>View Itinerary</Text>
                    <Ionicons name="chevron-forward" size={15} color={catColor} />
                  </Pressable>
                )}

                {/* Actions */}
                <View style={[S.cardActions, { borderTopColor: colors.border + "50" }]}>
                  {idea.lat != null && idea.lon != null && (
                    <Pressable
                      style={[S.actionBtn, { borderColor: "#6366F140", backgroundColor: "#6366F10C" }]}
                      onPress={e => { e.stopPropagation(); openDirections(idea.lat!, idea.lon!); }}
                    >
                      <Ionicons name="navigate-outline" size={14} color="#6366F1" />
                      <Text style={[S.actionText, { color: "#6366F1" }]}>Directions</Text>
                    </Pressable>
                  )}
                  <Pressable
                    style={[S.actionBtn, { borderColor: "#22C55E40", backgroundColor: "#22C55E0C" }]}
                    onPress={e => { e.stopPropagation(); openCalModal(idea); }}
                  >
                    <Ionicons name="calendar-outline" size={14} color="#22C55E" />
                    <Text style={[S.actionText, { color: "#22C55E" }]}>Calendar</Text>
                  </Pressable>
                  <Pressable
                    style={[S.actionBtn, { borderColor: catColor + "40", backgroundColor: catColor + "0C" }]}
                    onPress={e => { e.stopPropagation(); share(idea); }}
                  >
                    <Ionicons name="share-outline" size={14} color={catColor} />
                    <Text style={[S.actionText, { color: catColor }]}>Share</Text>
                  </Pressable>
                  <Pressable
                    style={[S.deleteBtn, { borderColor: colors.border + "50", backgroundColor: colors.background }]}
                    onPress={e => { e.stopPropagation(); remove(idea); }}
                  >
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  </Pressable>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Add to Calendar modal */}
      <Modal visible={calModalIdea !== null} animationType="slide" transparent>
        <Pressable style={S.overlay} onPress={() => setCalModalIdea(null)}>
          <Pressable style={[S.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[S.sheetHandle, { backgroundColor: colors.border }]} />
            <Text style={[S.sheetTitle, { color: colors.foreground }]}>
              {calModalIdea?.emoji} Add to Calendar
            </Text>
            <Text style={{ fontSize: 14, color: colors.mutedForeground, marginTop: -6, marginBottom: 8 }}>
              {calModalIdea?.locationName ?? calModalIdea?.title}
            </Text>

            <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Date (YYYY-M-D)</Text>
            <TextInput
              style={[S.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "60" }]}
              value={calDateStr}
              onChangeText={setCalDateStr}
              placeholder="e.g. 2025-7-20"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="numbers-and-punctuation"
            />
            <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Time</Text>
            <TextInput
              style={[S.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "60" }]}
              value={calTime}
              onChangeText={setCalTime}
              placeholder="7:00 PM"
              placeholderTextColor={colors.mutedForeground}
            />

            <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
              <Pressable
                style={[S.cancelBtnInline, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
                onPress={() => setCalModalIdea(null)}
              >
                <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[S.addBtnInline, !calDateStr.trim() && { opacity: 0.4 }]}
                disabled={!calDateStr.trim()}
                onPress={handleAddToCalendar}
              >
                <LinearGradient colors={["#22C55E", "#06B6D4"]} style={S.addBtnGrad}>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: "#fff" }}>Add to Calendar</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  container:    { flex: 1 },
  header:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "40" },
  headerTitle:  { fontSize: 20, fontWeight: "800", flex: 1, textAlign: "center" },
  headerBtn:    { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  content:      { padding: 20, gap: 14, paddingBottom: 60 },
  empty:        { alignItems: "center", paddingTop: 80, gap: 16 },
  emptyTitle:   { fontSize: 20, fontWeight: "800" },
  emptySub:     { fontSize: 14, textAlign: "center", lineHeight: 22 },
  goBtn:        { marginTop: 8, borderRadius: 16, overflow: "hidden" },
  goBtnGrad:    { paddingVertical: 14, paddingHorizontal: 28, alignItems: "center" },
  goBtnText:    { fontSize: 15, fontWeight: "700", color: "#fff" },
  card:         { borderRadius: 20, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3, borderWidth: 1 },
  cardInner:    { padding: 18, gap: 10 },
  cardTop:      { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  emojiBox:     { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  cardTitles:   { flex: 1, gap: 4 },
  cardTitle:    { fontSize: 16, fontWeight: "800" },
  catPill:      { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  catPillText:  { fontSize: 11, fontWeight: "700" },
  cardDesc:     { fontSize: 13, lineHeight: 19 },
  cardMeta:     { flexDirection: "row", gap: 16 },
  metaItem:     { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText:     { fontSize: 12, fontWeight: "600" },
  cardActions:  { flexDirection: "row", gap: 8, paddingTop: 10, borderTopWidth: 1, flexWrap: "wrap" },
  actionBtn:    { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  actionText:   { fontSize: 12, fontWeight: "700" },
  deleteBtn:    { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  viewPlanBtn:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5 },
  viewPlanText: { fontSize: 13, fontWeight: "800", flex: 1, textAlign: "center" },
  count:        { fontSize: 13, textAlign: "center", paddingBottom: 4 },
  overlay:      { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  sheet:        { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 44, gap: 12 },
  sheetHandle:  { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 4 },
  sheetTitle:   { fontSize: 20, fontWeight: "800" },
  fieldLabel:   { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  input:        { borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1 },
  cancelBtnInline: { flex: 1, padding: 16, borderRadius: 14, alignItems: "center", borderWidth: 1 },
  addBtnInline: { flex: 1.5, borderRadius: 14, overflow: "hidden" },
  addBtnGrad:   { padding: 16, alignItems: "center" },
});

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useFamilyNight } from "../context/FamilyNightContext";
import {
  FAMILY_ACTIVITIES, FamilyActivity, FamilyNightFilters, EMPTY_FAMILY_NIGHT_FILTERS,
  filterActivities, activeFilterCount, buildAiSuggestions,
} from "../lib/familyNightActivities";
import { FamilyNightSwipeDeck, FamilyNightCard, FamilyNightSwipeDeckHandle } from "../components/FamilyNightSwipeDeck";
import { FamilyNightFilterSheet } from "../components/FamilyNightFilterSheet";
import { FamilyNightScheduleSheet, ScheduleResult } from "../components/FamilyNightScheduleSheet";
import { FamilyNightCompletionModal } from "../components/FamilyNightCompletionModal";
import { FamilyActivityDetailSheet } from "../components/FamilyActivityDetailSheet";
import { saveFamilyNightMemory } from "../lib/familyNightMemoryService";

// Family Night's Tinder-style discovery screen — replaces the old "choose a
// goal (4/8/12 nights)" setup entirely. See context/FamilyNightContext.tsx
// for the swipe/match/schedule data model.

export default function FamilyNightScreen() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useUser();
  const {
    coupleId, myCode, likes, mySeen, newMatchIds, events, pastUnmemorialized,
    swipe, ackMatch, scheduleEvent, completeEvent,
  } = useFamilyNight();
  const S = makeStyles(colors);

  const [filters, setFilters]   = useState<FamilyNightFilters>(EMPTY_FAMILY_NIGHT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [scheduleActivity, setScheduleActivity] = useState<FamilyActivity | null>(null);
  const [detailActivity, setDetailActivity]     = useState<FamilyActivity | null>(null);
  const deckRef = useRef<FamilyNightSwipeDeckHandle>(null);

  // Snapshot the "not yet seen" deck once per filter change — not reactively
  // against mySeen (which updates on every swipe), so the deck doesn't shrink
  // out from under a card mid fly-off animation.
  const mySeenRef = useRef(mySeen);
  useEffect(() => { mySeenRef.current = mySeen; }, [mySeen]);

  const filteredActivities = useMemo(() => filterActivities(FAMILY_ACTIVITIES, filters), [filters]);
  const deckActivities = useMemo(
    () => filteredActivities.filter(a => !mySeenRef.current.includes(a.id)),
    [filteredActivities],
  );

  const cards: FamilyNightCard[] = useMemo(() => {
    const suggestions = buildAiSuggestions(events.map(e => ({ activityId: e.activityId, status: e.status, dateStr: e.dateStr })));
    const out: FamilyNightCard[] = [];
    let sIdx = 0;
    deckActivities.forEach((a, i) => {
      out.push({ kind: "activity", activity: a });
      if (suggestions.length > 0 && (i + 1) % 6 === 0) {
        out.push({ kind: "ai_suggestion", text: suggestions[sIdx % suggestions.length].text, icon: suggestions[sIdx % suggestions.length].icon });
        sIdx++;
      }
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckActivities]);

  const handleSwipe = (card: FamilyNightCard, direction: "left" | "right") => {
    if (card.kind !== "activity") return;
    swipe(card.activity.id, card.activity.title, direction);
  };

  const activeMatchId = newMatchIds[0];
  const activeMatchActivity = activeMatchId ? FAMILY_ACTIVITIES.find(a => a.id === activeMatchId) ?? null : null;

  const activeCompletion = pastUnmemorialized[0] ?? null;

  const handleScheduleConfirm = async (result: ScheduleResult) => {
    if (!scheduleActivity) return;
    await scheduleEvent({
      activityId: scheduleActivity.id, title: scheduleActivity.title, icon: scheduleActivity.icon,
      description: scheduleActivity.description,
      dateStr: result.dateStr, dateDisplay: result.dateDisplay, time: result.time,
      notes: result.notes || undefined, reminderEnabled: result.reminderEnabled,
    });
    if (activeMatchId === scheduleActivity.id) ackMatch(scheduleActivity.id);
    setScheduleActivity(null);
  };

  const handleCompletionSave = async (photoUri: string | undefined, favoritePart: string) => {
    if (!activeCompletion) return;
    await saveFamilyNightMemory({
      coupleId, createdBy: user?.inviteCode ?? "", title: activeCompletion.title,
      dateStr: activeCompletion.dateStr, favoritePart, photoUri,
    });
    await completeEvent(activeCompletion.id, true);
  };

  const filterCount = activeFilterCount(filters);

  return (
    <View style={[S.screen, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.navBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Family Night</Text>
        <Pressable onPress={() => setShowFilters(true)} hitSlop={12} style={S.navBtn}>
          <Ionicons name="options-outline" size={22} color={colors.foreground} />
          {filterCount > 0 && (
            <View style={[S.filterBadge, { backgroundColor: colors.primary }]}>
              <Text style={S.filterBadgeText}>{filterCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <Pressable onPress={() => router.push("/family-night-saved" as any)} style={S.savedLink}>
        <Ionicons name="heart" size={14} color={colors.primary} />
        <Text style={[S.savedLinkText, { color: colors.primary }]}>Saved Family Nights</Text>
        <Ionicons name="chevron-forward" size={14} color={colors.primary} />
      </Pressable>

      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <FamilyNightSwipeDeck
          ref={deckRef}
          cards={cards} colors={colors} likedIds={[]}
          onSwipe={handleSwipe}
          onOpenDetail={setDetailActivity}
        />
      </View>

      <FamilyNightFilterSheet
        visible={showFilters} colors={colors} filters={filters}
        onClose={() => setShowFilters(false)} onApply={setFilters}
      />

      <FamilyActivityDetailSheet
        visible={!!detailActivity}
        activity={detailActivity}
        colors={colors}
        liked={detailActivity ? (likes[detailActivity.id]?.by ?? []).includes(myCode) : false}
        onClose={() => setDetailActivity(null)}
        onSave={() => { deckRef.current?.likeTop(); setDetailActivity(null); }}
        onAnotherIdea={() => { deckRef.current?.skipTop(); setDetailActivity(null); }}
        onSchedule={() => {
          deckRef.current?.likeTop();
          if (detailActivity) setScheduleActivity(detailActivity);
          setDetailActivity(null);
        }}
      />

      <FamilyNightScheduleSheet
        visible={!!scheduleActivity} colors={colors} activity={scheduleActivity}
        onClose={() => setScheduleActivity(null)} onConfirm={handleScheduleConfirm}
      />

      <FamilyNightCompletionModal
        visible={!!activeCompletion} colors={colors} event={activeCompletion}
        onSkip={() => activeCompletion && completeEvent(activeCompletion.id, true)}
        onSave={handleCompletionSave}
      />

      {/* ── Match banner ── */}
      <Modal visible={!!activeMatchActivity} transparent animationType="fade" onRequestClose={() => activeMatchId && ackMatch(activeMatchId)}>
        <View style={S.matchOverlay}>
          <View style={[S.matchCard, { backgroundColor: colors.background }]}>
            <Text style={{ fontSize: 40 }}>🎉</Text>
            {activeMatchActivity && (
              <>
                <Text style={[S.matchTitle, { color: colors.foreground }]}>You both picked{"\n"}{activeMatchActivity.title}!</Text>
                <Text style={[S.matchSub, { color: colors.mutedForeground }]}>Ready to schedule Family Night?</Text>
              </>
            )}
            <Pressable
              onPress={() => { if (activeMatchActivity) setScheduleActivity(activeMatchActivity); }}
              style={{ width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 6 }}
            >
              <LinearGradient colors={[colors.primary, colors.purple]} style={S.matchBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={S.matchBtnText}>Schedule Now</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => activeMatchId && ackMatch(activeMatchId)} style={{ marginTop: 10 }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Later</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingBottom: 6 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800" },
  filterBadge: { position: "absolute", top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  filterBadgeText: { fontSize: 10, fontWeight: "800", color: "#fff" },

  savedLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 6 },
  savedLinkText: { fontSize: 13, fontWeight: "700" },

  matchOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: 32 },
  matchCard: { width: "100%", borderRadius: 24, padding: 26, alignItems: "center", gap: 6 },
  matchTitle: { fontSize: 20, fontWeight: "800", textAlign: "center", lineHeight: 26, marginTop: 4 },
  matchSub: { fontSize: 13.5, fontWeight: "500", marginBottom: 6 },
  matchBtn: { paddingVertical: 15, alignItems: "center" },
  matchBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

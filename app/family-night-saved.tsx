import React, { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useFamilyNight } from "../context/FamilyNightContext";
import { FAMILY_ACTIVITIES, FamilyActivity } from "../lib/familyNightActivities";
import { FamilyNightScheduleSheet, ScheduleResult } from "../components/FamilyNightScheduleSheet";
import { FamilyActivityDetailSheet } from "../components/FamilyActivityDetailSheet";

// "Saved Family Nights" — everything the couple has matched on (both liked),
// plus one-sided likes waiting on the partner, and any already-scheduled
// upcoming events.

export default function FamilyNightSavedScreen() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { hasPartner, myCode, likes, matchedIds, upcomingEvents, scheduleEvent, cancelEvent } = useFamilyNight();
  const S = makeStyles(colors);

  const [scheduleActivity, setScheduleActivity] = useState<FamilyActivity | null>(null);
  const [detailActivity, setDetailActivity]     = useState<FamilyActivity | null>(null);

  const matched = useMemo(
    () => matchedIds.map(id => FAMILY_ACTIVITIES.find(a => a.id === id)).filter((a): a is FamilyActivity => !!a),
    [matchedIds],
  );

  const waitingOnPartner = useMemo(() => {
    if (!hasPartner) return [];
    return Object.entries(likes)
      .filter(([id, l]) => l.by.includes(myCode) && !matchedIds.includes(id))
      .map(([id]) => FAMILY_ACTIVITIES.find(a => a.id === id))
      .filter((a): a is FamilyActivity => !!a);
  }, [likes, myCode, hasPartner, matchedIds]);

  const scheduledActivityIds = new Set(upcomingEvents.map(e => e.activityId));

  const handleScheduleConfirm = async (result: ScheduleResult) => {
    if (!scheduleActivity) return;
    await scheduleEvent({
      activityId: scheduleActivity.id, title: scheduleActivity.title, icon: scheduleActivity.icon,
      description: scheduleActivity.description,
      dateStr: result.dateStr, dateDisplay: result.dateDisplay, time: result.time,
      notes: result.notes || undefined, reminderEnabled: result.reminderEnabled,
    });
    setScheduleActivity(null);
  };

  return (
    <View style={[S.screen, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.navBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Saved Family Nights</Text>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 22 }} showsVerticalScrollIndicator={false}>
        {upcomingEvents.length > 0 && (
          <View style={{ gap: 10 }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>UPCOMING</Text>
            {upcomingEvents.map(e => (
              <View key={e.id} style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                <View style={[S.iconTile, { backgroundColor: colors.primary + "16" }]}>
                  <Ionicons name={e.icon as any} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.cardTitle, { color: colors.foreground }]}>{e.title}</Text>
                  <Text style={[S.cardSub, { color: colors.mutedForeground }]}>{e.dateDisplay} · {e.time}</Text>
                </View>
                <Pressable
                  onPress={() => Alert.alert("Cancel Family Night?", `Remove "${e.title}" from ${e.dateDisplay}?`, [
                    { text: "Keep It", style: "cancel" },
                    { text: "Cancel Event", style: "destructive", onPress: () => cancelEvent(e) },
                  ])}
                  hitSlop={8}
                >
                  <Ionicons name="close-circle-outline" size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        <View style={{ gap: 10 }}>
          <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>MATCHED — READY TO SCHEDULE</Text>
          {matched.length === 0 ? (
            <EmptyState colors={colors} icon="heart-outline" text="Swipe right on the same activity to match — matches show up here." />
          ) : matched.map(a => (
            <Pressable key={a.id} onPress={() => setDetailActivity(a)} style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <View style={[S.iconTile, { backgroundColor: colors.primary + "16" }]}>
                <Ionicons name={a.icon as any} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[S.cardTitle, { color: colors.foreground }]}>{a.title}</Text>
                <Text style={[S.cardSub, { color: colors.mutedForeground }]} numberOfLines={1}>{a.description}</Text>
              </View>
              {scheduledActivityIds.has(a.id) ? (
                <View style={[S.scheduledPill, { backgroundColor: "#22C55E18" }]}>
                  <Text style={{ fontSize: 11, fontWeight: "800", color: "#22C55E" }}>Scheduled</Text>
                </View>
              ) : (
                <Pressable onPress={() => setScheduleActivity(a)} style={[S.scheduleBtn, { backgroundColor: colors.primary }]}>
                  <Text style={S.scheduleBtnText}>Schedule</Text>
                </Pressable>
              )}
            </Pressable>
          ))}
        </View>

        {hasPartner && (
          <View style={{ gap: 10 }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>WAITING ON YOUR PARTNER</Text>
            {waitingOnPartner.length === 0 ? (
              <EmptyState colors={colors} icon="time-outline" text="Activities you've liked but your partner hasn't yet will show up here." />
            ) : waitingOnPartner.map(a => (
              <Pressable key={a.id} onPress={() => setDetailActivity(a)} style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "40", opacity: 0.75 }]}>
                <View style={[S.iconTile, { backgroundColor: colors.mutedForeground + "16" }]}>
                  <Ionicons name={a.icon as any} size={20} color={colors.mutedForeground} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.cardTitle, { color: colors.foreground }]}>{a.title}</Text>
                  <Text style={[S.cardSub, { color: colors.mutedForeground }]}>Waiting for your partner to like it too</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <FamilyNightScheduleSheet
        visible={!!scheduleActivity} colors={colors} activity={scheduleActivity}
        onClose={() => setScheduleActivity(null)} onConfirm={handleScheduleConfirm}
      />

      <FamilyActivityDetailSheet
        visible={!!detailActivity}
        activity={detailActivity}
        colors={colors}
        liked
        onClose={() => setDetailActivity(null)}
        onSave={() => setDetailActivity(null)}
        onAnotherIdea={() => setDetailActivity(null)}
        onSchedule={() => {
          if (detailActivity) setScheduleActivity(detailActivity);
          setDetailActivity(null);
        }}
      />
    </View>
  );
}

function EmptyState({ colors, icon, text }: { colors: ReturnType<typeof useTheme>["colors"]; icon: string; text: string }) {
  return (
    <View style={{ alignItems: "center", gap: 8, paddingVertical: 20 }}>
      <Ionicons name={icon as any} size={26} color={colors.mutedForeground} />
      <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 18, paddingHorizontal: 20 }}>{text}</Text>
    </View>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingBottom: 12 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "800" },

  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 16, padding: 14 },
  iconTile: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 14.5, fontWeight: "800" },
  cardSub: { fontSize: 12, fontWeight: "500", marginTop: 1 },

  scheduleBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  scheduleBtnText: { fontSize: 12.5, fontWeight: "800", color: "#fff" },
  scheduledPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
});

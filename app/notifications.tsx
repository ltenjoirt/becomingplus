import React, { useMemo } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useNotifications, AppNotification } from "../context/NotificationsContext";
import { ThemeColors } from "../constants/Themes";

const TYPE_META: Record<string, { icon: string; color: string }> = {
  streak_reminder:   { icon: "flame",              color: "#F97316" },
  daily_motivation:  { icon: "sunny",              color: "#F59E0B" },
  goal_reminder:     { icon: "flag",               color: "#22C55E" },
  coach_checkin:     { icon: "sparkles",           color: "#8B5CF6" },
  couple_streak:     { icon: "heart",              color: "#F0427A" },
  couple_streak_update: { icon: "heart",           color: "#F0427A" },
  partner_activity:  { icon: "person",             color: "#3B82F6" },
  challenge_deadline:{ icon: "trophy",             color: "#F4724A" },
  anniversary:       { icon: "heart-circle",       color: "#EC4899" },
  goal_specific_reminder: { icon: "notifications",  color: "#22C55E" },
  goal_accountability:    { icon: "alert-circle",   color: "#F97316" },
  gratitude:         { icon: "sunny",              color: "#14B8A6" },
  general:           { icon: "notifications",      color: "#6366F1" },
};

function getMeta(type: string) {
  return TYPE_META[type] ?? TYPE_META.general;
}

function groupByDate(notifications: AppNotification[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today.getTime() - 86_400_000);

  const groups: { label: string; items: AppNotification[] }[] = [
    { label: "Today",     items: [] },
    { label: "Yesterday", items: [] },
    { label: "Earlier",   items: [] },
  ];

  for (const n of notifications) {
    const d = new Date(n.timestamp);
    d.setHours(0, 0, 0, 0);
    if (d.getTime() === today.getTime())     groups[0].items.push(n);
    else if (d.getTime() === yesterday.getTime()) groups[1].items.push(n);
    else                                     groups[2].items.push(n);
  }

  return groups.filter(g => g.items.length > 0);
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, "0");
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${m} ${ampm}`;
}

function formatRelative(iso: string): string {
  const now = Date.now();
  const diff = now - new Date(iso).getTime();
  if (diff < 60_000)    return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000)return `${Math.floor(diff / 3_600_000)}h ago`;
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { notifications, unreadCount, markRead, markAllRead, clearAll } = useNotifications();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const uniqueNotifications = useMemo(() => {
    const seen = new Set<string>();
    return notifications.filter(n => {
      if (seen.has(n.id)) return false;
      seen.add(n.id);
      return true;
    });
  }, [notifications]);

  const groups = useMemo(() => groupByDate(uniqueNotifications), [uniqueNotifications]);

  const handleClearAll = () => {
    if (notifications.length === 0) return;
    Alert.alert("Clear All Notifications?", "This will delete all notification history.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear All", style: "destructive", onPress: clearAll },
    ]);
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} style={S.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={S.title}>Notifications</Text>
          {unreadCount > 0 && (
            <Text style={[S.subtitle, { color: colors.primary }]}>{unreadCount} unread</Text>
          )}
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {unreadCount > 0 && (
            <Pressable onPress={markAllRead} style={S.actionBtn}>
              <Ionicons name="checkmark-done-outline" size={18} color={colors.primary} />
            </Pressable>
          )}
          {notifications.length > 0 && (
            <Pressable onPress={handleClearAll} style={S.actionBtn}>
              <Ionicons name="trash-outline" size={18} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40, paddingTop: 8 }}
        showsVerticalScrollIndicator={false}
      >
        {uniqueNotifications.length === 0 ? (
          <View style={S.emptyState}>
            <View style={[S.emptyIcon, { backgroundColor: colors.card }]}>
              <Ionicons name="notifications-off-outline" size={36} color={colors.mutedForeground} />
            </View>
            <Text style={[S.emptyTitle, { color: colors.foreground }]}>No notifications yet</Text>
            <Text style={[S.emptyBody, { color: colors.mutedForeground }]}>
              When you get streak reminders, goal check-ins, and partner updates, they'll appear here.
            </Text>
          </View>
        ) : (
          groups.map(group => (
            <View key={group.label} style={{ marginBottom: 24 }}>
              <Text style={[S.groupLabel, { color: colors.mutedForeground }]}>{group.label}</Text>
              <View style={[S.groupCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                {group.items.map((n, i) => {
                  const meta = getMeta(n.type);
                  return (
                    <Pressable
                      key={n.id}
                      style={[
                        S.item,
                        i < group.items.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border + "40" },
                        !n.read && { backgroundColor: colors.primary + "06" },
                      ]}
                      onPress={() => {
                        markRead(n.id);
                        // Deep-link: gratitude notifications open today's Gratitude Journey.
                        if (n.type === "gratitude" && n.data?.challengeId) {
                          router.push({ pathname: "/gratitude-journey", params: { challengeId: String(n.data.challengeId) } } as any);
                        }
                      }}
                    >
                      <View style={[S.iconCircle, { backgroundColor: meta.color + "18" }]}>
                        <Ionicons name={meta.icon as any} size={20} color={meta.color} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[S.itemTitle, { color: colors.foreground, fontWeight: n.read ? "500" : "700" }]}>
                          {n.title}
                        </Text>
                        <Text style={[S.itemBody, { color: colors.mutedForeground }]} numberOfLines={2}>
                          {n.body}
                        </Text>
                        <Text style={[S.itemTime, { color: colors.mutedForeground + "90" }]}>
                          {formatRelative(n.timestamp)}
                        </Text>
                      </View>
                      {!n.read && (
                        <View style={[S.unreadDot, { backgroundColor: colors.primary }]} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root:       { flex: 1 },
  header:     { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 16 },
  backBtn:    { width: 40, height: 40, borderRadius: 20, backgroundColor: c.card, alignItems: "center", justifyContent: "center" },
  actionBtn:  { width: 40, height: 40, borderRadius: 20, backgroundColor: c.card, alignItems: "center", justifyContent: "center" },
  title:      { fontSize: 22, fontWeight: "800", color: c.foreground },
  subtitle:   { fontSize: 12, fontWeight: "600", marginTop: 2 },
  groupLabel: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 },
  groupCard:  { borderRadius: 18, overflow: "hidden", borderWidth: 1 },
  item:       { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 },
  iconCircle: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  itemTitle:  { fontSize: 14, lineHeight: 19 },
  itemBody:   { fontSize: 13, lineHeight: 18 },
  itemTime:   { fontSize: 11, fontWeight: "500", marginTop: 2 },
  unreadDot:  { width: 8, height: 8, borderRadius: 4, marginTop: 4, flexShrink: 0 },
  emptyState: { alignItems: "center", paddingTop: 80, gap: 14, paddingHorizontal: 24 },
  emptyIcon:  { width: 80, height: 80, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 18, fontWeight: "700", textAlign: "center" },
  emptyBody:  { fontSize: 14, textAlign: "center", lineHeight: 21 },
});

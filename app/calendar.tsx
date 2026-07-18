import React, { useState, useMemo, useCallback } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal,
  TextInput, KeyboardAvoidingView, Platform, RefreshControl, Alert, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ThemeColors } from "../constants/Themes";
import { useTheme } from "../context/ThemeContext";
import { useCalendar } from "../context/CalendarContext";
import { useRouter } from "expo-router";

const DAYS_OF_WEEK = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const FIXED_EVENT_COLORS = ["#F0427A", "#1B2352", "#8B5CF6", "#F4724A", "#22C55E", "#F59E0B"];

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { events, loading, addEvent, removeEvent } = useCalendar();
  const router = useRouter();

  const now = new Date();
  const [year,        setYear]        = useState(now.getFullYear());
  const [month,       setMonth]       = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState(now.getDate());

  const [showModal,      setShowModal]      = useState(false);
  const [eventTitle,     setEventTitle]     = useState("");
  const [eventTime,      setEventTime]      = useState("");
  const [selectedColor,  setSelectedColor]  = useState(colors.primary);
  const [refreshing,     setRefreshing]     = useState(false);
  const [successMsg,     setSuccessMsg]     = useState<string | null>(null);

  const daysInMonth     = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const isCurrentMonth  = month === now.getMonth() && year === now.getFullYear();

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  const dateKey       = `${year}-${month + 1}-${selectedDay}`;
  const selectedEvents = events[dateKey] ?? [];

  const openModal = () => { setEventTitle(""); setEventTime(""); setSelectedColor(colors.primary); setShowModal(true); };

  const handleAdd = async () => {
    if (!eventTitle.trim()) return;
    await addEvent(dateKey, {
      title: eventTitle.trim(),
      time:  eventTime.trim() || "All Day",
      color: selectedColor,
      type:  "manual",
    });
    setShowModal(false);
    setSuccessMsg("Date added to your shared calendar ❤️");
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleRemove = (eventId: string, title: string) => {
    Alert.alert("Remove Event?", `Remove "${title}" from the calendar?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removeEvent(eventId) },
    ]);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // CalendarContext uses real-time onSnapshot — just wait a tick
    setTimeout(() => setRefreshing(false), 600);
  }, []);

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 104 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        <View style={[S.header, { paddingTop: insets.top + 16 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={{ marginRight: 14 }}>
            <Ionicons name="arrow-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={S.title}>Shared Calendar</Text>
          <Pressable style={S.addBtn} onPress={openModal}>
            <Ionicons name="add" size={22} color={colors.foreground} />
          </Pressable>
        </View>

        {!!successMsg && (
          <View style={S.successBanner}>
            <Text style={S.successBannerText}>{successMsg}</Text>
          </View>
        )}

        <View style={S.content}>
          {/* Month navigator */}
          <View style={S.monthNav}>
            <Pressable onPress={prevMonth} style={S.navBtn}>
              <Ionicons name="chevron-back" size={20} color={colors.foreground} />
            </Pressable>
            <Text style={S.monthLabel}>{MONTHS[month]} {year}</Text>
            <Pressable onPress={nextMonth} style={S.navBtn}>
              <Ionicons name="chevron-forward" size={20} color={colors.foreground} />
            </Pressable>
          </View>

          {/* Day labels */}
          <View style={S.weekRow}>
            {DAYS_OF_WEEK.map((d, i) => <Text key={i} style={S.dayLabel}>{d}</Text>)}
          </View>

          {/* Grid */}
          <View style={S.grid}>
            {Array.from({ length: firstDayOfMonth }).map((_, i) => <View key={`e${i}`} style={S.dayCell} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day       = i + 1;
              const isToday   = isCurrentMonth && day === now.getDate();
              const isSelected = day === selectedDay;
              const hasEvents  = !!events[`${year}-${month + 1}-${day}`];
              return (
                <Pressable key={day} style={S.dayCell} onPress={() => setSelectedDay(day)}>
                  <View style={[
                    S.dayInner,
                    isSelected && { backgroundColor: colors.primary },
                    isToday && !isSelected && { backgroundColor: colors.surface },
                  ]}>
                    <Text style={[
                      S.dayNum,
                      isSelected && { color: "#fff", fontWeight: "700" },
                      isToday && !isSelected && { color: colors.primary, fontWeight: "700" },
                    ]}>
                      {day}
                    </Text>
                  </View>
                  {hasEvents && <View style={[S.dot, isSelected && { backgroundColor: "#fff" }]} />}
                </Pressable>
              );
            })}
          </View>

          {/* Events card */}
          <View style={S.eventsCard}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <Text style={S.eventsTitle}>{MONTHS[month]} {selectedDay}</Text>
              {selectedEvents.length > 0 && (
                <Pressable onPress={openModal}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>+ Add</Text>
                </Pressable>
              )}
            </View>

            {selectedEvents.length === 0 ? (
              <View style={S.emptyState}>
                {loading ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <Ionicons name="calendar-outline" size={32} color={colors.border} />
                    <Text style={S.emptyText}>No events this day</Text>
                    <Pressable onPress={openModal}>
                      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primary, marginTop: 4 }}>+ Add Event</Text>
                    </Pressable>
                  </>
                )}
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {selectedEvents.map(ev => (
                  <View key={ev.id} style={S.eventItem}>
                    <View style={[S.eventBar, { backgroundColor: ev.color }]} />
                    <View style={{ flex: 1 }}>
                      {ev.emoji ? (
                        <Text style={S.eventTitle}>{ev.emoji} {ev.title}</Text>
                      ) : (
                        <Text style={S.eventTitle}>{ev.title}</Text>
                      )}
                      <Text style={S.eventTime}>{ev.time}</Text>
                    </View>
                    <Pressable
                      hitSlop={10}
                      onPress={() => handleRemove(ev.id, ev.title)}
                      style={{ padding: 4 }}
                    >
                      <Ionicons name="close-circle-outline" size={18} color={colors.mutedForeground} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Add Event Modal */}
      <Modal visible={showModal} animationType="slide" transparent>
        <KeyboardAvoidingView style={S.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={[S.modalSheet, { backgroundColor: colors.background }]}>
            <View style={S.modalHandle} />
            <Text style={[S.modalTitle, { color: colors.foreground }]}>Add Event</Text>
            <Text style={[S.modalSub, { color: colors.mutedForeground }]}>{MONTHS[month]} {selectedDay}, {year}</Text>
            <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Event Title</Text>
            <TextInput
              style={[S.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "60" }]}
              placeholder="e.g. Date Night"
              placeholderTextColor={colors.mutedForeground}
              value={eventTitle}
              onChangeText={setEventTitle}
              autoFocus
            />
            <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Time</Text>
            <TextInput
              style={[S.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "60" }]}
              placeholder="e.g. 7:00 PM"
              placeholderTextColor={colors.mutedForeground}
              value={eventTime}
              onChangeText={setEventTime}
            />
            <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Color</Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              {FIXED_EVENT_COLORS.map(c => (
                <Pressable
                  key={c}
                  style={[S.colorDot, { backgroundColor: c }, selectedColor === c && { borderWidth: 3, borderColor: colors.foreground }]}
                  onPress={() => setSelectedColor(c)}
                />
              ))}
            </View>
            <View style={S.modalBtns}>
              <Pressable style={[S.cancelBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => setShowModal(false)}>
                <Text style={[S.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable style={[S.confirmBtn, !eventTitle.trim() && { opacity: 0.4 }]} disabled={!eventTitle.trim()} onPress={handleAdd}>
                <LinearGradient colors={[colors.primary, colors.accent]} style={S.confirmGrad}>
                  <Text style={S.confirmBtnText}>Add Event</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  successBanner:     { marginHorizontal: 24, marginTop: 8, backgroundColor: "#22C55E18", borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16, borderWidth: 1, borderColor: "#22C55E40" },
  successBannerText: { fontSize: 14, fontWeight: "700", color: "#22C55E", textAlign: "center" },
  header:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 24, paddingBottom: 20 },
  title:        { fontSize: 24, fontWeight: "800", color: c.foreground, flex: 1 },
  addBtn:       { width: 40, height: 40, borderRadius: 20, backgroundColor: c.card, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  content:      { paddingHorizontal: 24, gap: 20 },
  monthNav:     { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  navBtn:       { width: 36, height: 36, borderRadius: 18, backgroundColor: c.card, alignItems: "center", justifyContent: "center" },
  monthLabel:   { fontSize: 17, fontWeight: "700", color: c.foreground },
  weekRow:      { flexDirection: "row", justifyContent: "space-around" },
  dayLabel:     { width: "14.28%", textAlign: "center", fontSize: 12, fontWeight: "600", color: c.mutedForeground },
  grid:         { flexDirection: "row", flexWrap: "wrap" },
  dayCell:      { width: "14.28%", alignItems: "center", marginBottom: 4, gap: 2 },
  dayInner:     { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  dayNum:       { fontSize: 14, fontWeight: "500", color: c.foreground },
  dot:          { width: 4, height: 4, borderRadius: 2, backgroundColor: c.primary },
  eventsCard:   { backgroundColor: c.card, borderRadius: 20, padding: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 16, elevation: 3 },
  eventsTitle:  { fontSize: 16, fontWeight: "700", color: c.foreground },
  emptyState:   { alignItems: "center", paddingVertical: 20, gap: 8 },
  emptyText:    { fontSize: 14, color: c.mutedForeground, fontWeight: "500" },
  eventItem:    { flexDirection: "row", alignItems: "center", backgroundColor: c.background, borderRadius: 12, padding: 12, gap: 12, borderWidth: 1, borderColor: c.border + "60" },
  eventBar:     { width: 4, height: 36, borderRadius: 2, flexShrink: 0 },
  eventTitle:   { fontSize: 14, fontWeight: "700", color: c.foreground, marginBottom: 2 },
  eventTime:    { fontSize: 12, color: c.mutedForeground, fontWeight: "500" },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  modalSheet:   { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, gap: 12 },
  modalHandle:  { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: "center", marginBottom: 8 },
  modalTitle:   { fontSize: 20, fontWeight: "800" },
  modalSub:     { fontSize: 13, fontWeight: "500", marginTop: -4 },
  fieldLabel:   { fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  input:        { borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1 },
  colorDot:     { width: 32, height: 32, borderRadius: 16 },
  modalBtns:    { flexDirection: "row", gap: 12, marginTop: 8 },
  cancelBtn:    { flex: 1, padding: 16, borderRadius: 14, alignItems: "center", borderWidth: 1 },
  cancelBtnText:{ fontSize: 15, fontWeight: "700" },
  confirmBtn:   { flex: 1, borderRadius: 14, overflow: "hidden" },
  confirmGrad:  { padding: 16, alignItems: "center" },
  confirmBtnText:{ fontSize: 15, fontWeight: "700", color: "#fff" },
});

import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { CalendarPickerModal, fmtDateFull, todayIso } from "./CalendarPickerModal";
import { FamilyActivity } from "../lib/familyNightActivities";

const TIME_PRESETS = [
  { label: "Morning",   time: "9:00 AM" },
  { label: "Afternoon", time: "2:00 PM" },
  { label: "Evening",   time: "6:00 PM" },
];

export type ScheduleResult = {
  dateStr: string; dateDisplay: string; time: string; notes: string; reminderEnabled: boolean;
};

interface Props {
  visible:  boolean;
  colors:   FullThemeColors;
  activity: FamilyActivity | null;
  onClose:  () => void;
  onConfirm: (result: ScheduleResult) => Promise<void> | void;
}

export function FamilyNightScheduleSheet({ visible, colors, activity, onClose, onConfirm }: Props) {
  const [dateStr,  setDateStr]  = useState(todayIso());
  const [time,     setTime]     = useState("6:00 PM");
  const [notes,    setNotes]    = useState("");
  const [reminder, setReminder] = useState(true);
  const [showCal,  setShowCal]  = useState(false);
  const [saving,   setSaving]   = useState(false);
  const S = makeStyles(colors);

  useEffect(() => {
    if (visible) { setDateStr(todayIso()); setTime("6:00 PM"); setNotes(""); setReminder(true); setSaving(false); }
  }, [visible]);

  if (!activity) return null;

  const confirm = async () => {
    if (saving) return;
    setSaving(true);
    await onConfirm({ dateStr, dateDisplay: fmtDateFull(dateStr), time, notes: notes.trim(), reminderEnabled: reminder });
    setSaving(false);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={S.overlay} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ width: "100%" }}>
          <Pressable style={[S.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[S.handle, { backgroundColor: colors.border + "80" }]} />
            <View style={S.headerRow}>
              <View style={[S.iconTile, { backgroundColor: colors.primary + "16" }]}>
                <Ionicons name={activity.icon as any} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[S.title, { color: colors.foreground }]}>{activity.title}</Text>
                <Text style={{ fontSize: 12.5, color: colors.mutedForeground }}>Schedule Family Night</Text>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
              <View style={{ gap: 8 }}>
                <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>DATE</Text>
                <Pressable onPress={() => setShowCal(true)} style={[S.dateRow, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                  <Ionicons name="calendar-outline" size={18} color={colors.primary} />
                  <Text style={[S.dateRowText, { color: colors.foreground }]}>{fmtDateFull(dateStr)}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>TIME</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {TIME_PRESETS.map(p => (
                    <Pressable
                      key={p.label}
                      onPress={() => setTime(p.time)}
                      style={[S.timeChip, { backgroundColor: time === p.time ? colors.primary : colors.card, borderColor: time === p.time ? colors.primary : colors.border + "40" }]}
                    >
                      <Text style={[S.timeChipText, { color: time === p.time ? "#fff" : colors.foreground }]}>{p.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  style={[S.timeInput, { backgroundColor: colors.card, borderColor: colors.border + "40", color: colors.foreground }]}
                  value={time}
                  onChangeText={setTime}
                  placeholder="e.g. 7:00 PM"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>

              <View style={[S.reminderRow, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                <Ionicons name="notifications-outline" size={18} color={colors.primary} />
                <Text style={[S.reminderText, { color: colors.foreground, flex: 1 }]}>Remind us that morning</Text>
                <Switch value={reminder} onValueChange={setReminder} trackColor={{ true: colors.primary }} />
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>NOTES (OPTIONAL)</Text>
                <TextInput
                  style={[S.notesInput, { backgroundColor: colors.card, borderColor: colors.border + "40", color: colors.foreground }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Anything to remember or bring…"
                  placeholderTextColor={colors.mutedForeground}
                  multiline
                />
              </View>
            </ScrollView>

            <Pressable disabled={saving} onPress={confirm} style={{ borderRadius: 18, overflow: "hidden", marginTop: 14 }}>
              <LinearGradient colors={[colors.primary, colors.purple]} style={S.confirmBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="checkmark-circle" size={19} color="#fff" />
                <Text style={S.confirmBtnText}>{saving ? "Scheduling…" : "Confirm Family Night"}</Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>

      <CalendarPickerModal
        visible={showCal}
        onClose={() => setShowCal(false)}
        onSave={r => { if (r.startDate) setDateStr(r.startDate); }}
        initialDates={[dateStr]}
        title="When's Family Night?"
        defaultMode="single"
        accentColor={colors.primary}
        colors={colors}
      />
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, maxHeight: "90%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  iconTile: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 17, fontWeight: "800" },

  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13 },
  dateRowText: { flex: 1, fontSize: 14.5, fontWeight: "700" },

  timeChip: { flex: 1, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, alignItems: "center" },
  timeChipText: { fontSize: 13, fontWeight: "700" },
  timeInput: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, fontWeight: "600" },

  reminderRow: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1.5, borderRadius: 14, padding: 14 },
  reminderText: { fontSize: 14, fontWeight: "700" },

  notesInput: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, fontWeight: "500", minHeight: 70, textAlignVertical: "top" },

  confirmBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  confirmBtnText: { fontSize: 15.5, fontWeight: "800", color: "#fff" },
});

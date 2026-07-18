import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import {
  FamilyNightFilters, FamilyNightAge, FamilyNightDuration, FamilyNightSeason, FamilyNightCost,
  EMPTY_FAMILY_NIGHT_FILTERS,
} from "../lib/familyNightActivities";

interface Props {
  visible: boolean;
  colors:  FullThemeColors;
  filters: FamilyNightFilters;
  onClose: () => void;
  onApply: (filters: FamilyNightFilters) => void;
}

const AGE_OPTIONS: { value: FamilyNightAge; label: string }[] = [
  { value: "toddlers",   label: "Toddlers" },
  { value: "young_kids", label: "Young Kids" },
  { value: "teens",      label: "Teens" },
  { value: "all_ages",   label: "All Ages" },
];
const DURATION_OPTIONS: { value: FamilyNightDuration; label: string }[] = [
  { value: "30min",   label: "30 Minutes" },
  { value: "1hr",     label: "1 Hour" },
  { value: "half_day", label: "Half Day" },
];
const SEASON_OPTIONS: { value: FamilyNightSeason; label: string }[] = [
  { value: "spring", label: "Spring" },
  { value: "summer", label: "Summer" },
  { value: "fall",   label: "Fall" },
  { value: "winter", label: "Winter" },
];
const BUDGET_OPTIONS: { value: FamilyNightCost; label: string }[] = [
  { value: "free",    label: "Free" },
  { value: "under25", label: "Under $25" },
  { value: "under50", label: "Under $50" },
];

export function FamilyNightFilterSheet({ visible, colors, filters, onClose, onApply }: Props) {
  const [draft, setDraft] = React.useState<FamilyNightFilters>(filters);
  const S = makeStyles(colors);

  React.useEffect(() => { if (visible) setDraft(filters); }, [visible, filters]);

  const toggleAge = (v: FamilyNightAge) =>
    setDraft(d => ({ ...d, ages: d.ages.includes(v) ? d.ages.filter(x => x !== v) : [...d.ages, v] }));
  const toggleDuration = (v: FamilyNightDuration) =>
    setDraft(d => ({ ...d, durations: d.durations.includes(v) ? d.durations.filter(x => x !== v) : [...d.durations, v] }));
  const toggleSeason = (v: FamilyNightSeason) =>
    setDraft(d => ({ ...d, seasons: d.seasons.includes(v) ? d.seasons.filter(x => x !== v) : [...d.seasons, v] }));

  const Chip = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={[S.chip, { backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.border + "40" }]}
    >
      <Text style={[S.chipText, { color: active ? "#fff" : colors.foreground }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={S.overlay} onPress={onClose}>
        <Pressable style={[S.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
          <View style={[S.handle, { backgroundColor: colors.border + "80" }]} />
          <View style={S.headerRow}>
            <Text style={[S.title, { color: colors.foreground }]}>Filter Activities</Text>
            <Pressable onPress={() => setDraft(EMPTY_FAMILY_NIGHT_FILTERS)}>
              <Text style={[S.clearText, { color: colors.primary }]}>Clear</Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 18, paddingBottom: 10 }}>
            <View style={{ gap: 8 }}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>SETTING</Text>
              <View style={S.chipRow}>
                <Chip label="Indoor"  active={draft.setting === "indoor"}  onPress={() => setDraft(d => ({ ...d, setting: d.setting === "indoor" ? undefined : "indoor" }))} />
                <Chip label="Outdoor" active={draft.setting === "outdoor"} onPress={() => setDraft(d => ({ ...d, setting: d.setting === "outdoor" ? undefined : "outdoor" }))} />
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>BUDGET</Text>
              <View style={S.chipRow}>
                {BUDGET_OPTIONS.map(o => (
                  <Chip key={o.value} label={o.label} active={draft.budget === o.value}
                    onPress={() => setDraft(d => ({ ...d, budget: d.budget === o.value ? undefined : o.value }))} />
                ))}
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>AGE</Text>
              <View style={S.chipRow}>
                {AGE_OPTIONS.map(o => (
                  <Chip key={o.value} label={o.label} active={draft.ages.includes(o.value)} onPress={() => toggleAge(o.value)} />
                ))}
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>TIMING</Text>
              <View style={S.chipRow}>
                <Chip label="Weekend" active={!!draft.weekend} onPress={() => setDraft(d => ({ ...d, weekend: !d.weekend }))} />
                {DURATION_OPTIONS.map(o => (
                  <Chip key={o.value} label={o.label} active={draft.durations.includes(o.value)} onPress={() => toggleDuration(o.value)} />
                ))}
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>SEASON</Text>
              <View style={S.chipRow}>
                {SEASON_OPTIONS.map(o => (
                  <Chip key={o.value} label={o.label} active={draft.seasons.includes(o.value)} onPress={() => toggleSeason(o.value)} />
                ))}
              </View>
            </View>
          </ScrollView>

          <Pressable onPress={() => { onApply(draft); onClose(); }} style={{ borderRadius: 18, overflow: "hidden", marginTop: 14 }}>
            <LinearGradient colors={[colors.primary, colors.purple]} style={S.applyBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.applyBtnText}>Show Results</Text>
            </LinearGradient>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, maxHeight: "84%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  title: { fontSize: 19, fontWeight: "800" },
  clearText: { fontSize: 13.5, fontWeight: "700" },

  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5 },
  chipText: { fontSize: 13, fontWeight: "700" },

  applyBtn: { paddingVertical: 16, alignItems: "center" },
  applyBtnText: { fontSize: 15.5, fontWeight: "800", color: "#fff" },
});

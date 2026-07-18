import React, { useEffect, useMemo, useState } from "react";
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useWorkload } from "../context/WorkloadContext";
import { SUGGESTED_CHORES } from "../lib/choreLibrary";

// Chore Challenge setup — now backed by the shared Household Chore Library
// (context/WorkloadContext.tsx). Chores picked or added here are the SAME
// reusable chores Shared Workload manages: anything added persists to the
// library immediately and shows up in both places. The couple picks which
// library chores to include, then Start splits/assigns them between partners
// and creates the active tasks (see WorkloadContext.startChoreChallenge).

interface Props {
  visible:    boolean;
  colors:     FullThemeColors;
  onClose:    () => void;
  onComplete: (templateIds: string[]) => Promise<void> | void;
}

export function ChoreRelaySetup({ visible, colors, onClose, onComplete }: Props) {
  const S = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { partner } = useUser();
  const { choreTemplates, addChoreTemplate } = useWorkload();

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [customLabel, setCustomLabel] = useState("");
  const [starting, setStarting] = useState(false);

  // A paired challenge needs at least 2 chores so both partners get something;
  // solo can run with 1.
  const minRequired = partner ? 2 : 1;

  useEffect(() => {
    if (!visible) return;
    setCustomLabel("");
    setStarting(false);
    // Pre-select every enabled chore already in the library — the common case
    // is "use the chores we already keep." Users can deselect any.
    setSelected(new Set(choreTemplates.filter(t => t.enabled).map(t => t.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const enabledTemplates = useMemo(
    () => choreTemplates.filter(t => t.enabled),
    [choreTemplates],
  );

  // Suggestions the couple hasn't added yet (case-insensitive).
  const remainingSuggestions = useMemo(() => {
    const have = new Set(choreTemplates.map(t => t.name.trim().toLowerCase()));
    return SUGGESTED_CHORES.filter(s => !have.has(s.name.toLowerCase()));
  }, [choreTemplates]);

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const addSuggestion = async (name: string, estimatedMinutes: number, category: string) => {
    const id = await addChoreTemplate({ name, estimatedMinutes, category });
    if (id) setSelected(prev => new Set(prev).add(id));
  };

  const addCustom = async () => {
    const label = customLabel.trim();
    if (!label) return;
    const id = await addChoreTemplate({ name: label });
    setCustomLabel("");
    if (id) setSelected(prev => new Set(prev).add(id));
  };

  const handleStart = async () => {
    if (selected.size < minRequired || starting) return;
    setStarting(true);
    await onComplete([...selected]);
  };

  const isEmpty = enabledTemplates.length === 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={S.nav}>
          <View />
          <Pressable onPress={onClose} hitSlop={14} style={S.navBtn}>
            <Ionicons name="close" size={22} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={S.header}>
          <Text style={{ fontSize: 44 }}>🧹</Text>
          <Text style={[S.title, { color: colors.foreground }]}>Chore Challenge</Text>
          <Text style={[S.subCopy, { color: colors.mutedForeground }]}>
            {isEmpty
              ? "Add the chores that regularly happen in your home."
              : "Pick the chores for this round. We'll split them fairly between you both."}
          </Text>
        </View>

        <ScrollView contentContainerStyle={S.scroll} keyboardShouldPersistTaps="handled">
          {/* Existing library chores */}
          {enabledTemplates.map(t => {
            const isSel = selected.has(t.id);
            return (
              <Pressable
                key={t.id}
                onPress={() => toggle(t.id)}
                style={[
                  S.choreRow,
                  { backgroundColor: isSel ? colors.primary + "14" : colors.card, borderColor: isSel ? colors.primary : colors.border + "40" },
                ]}
              >
                <Ionicons name={isSel ? "checkmark-circle" : "ellipse-outline"} size={22} color={isSel ? colors.primary : colors.mutedForeground} />
                <Text style={[S.choreLabel, { color: isSel ? colors.primary : colors.foreground }]}>{t.name}</Text>
                {t.estimatedMinutes ? (
                  <Text style={[S.choreTime, { color: colors.mutedForeground }]}>{t.estimatedMinutes} min</Text>
                ) : null}
              </Pressable>
            );
          })}

          {/* Quick-add suggestions */}
          {remainingSuggestions.length > 0 && (
            <>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>
                {isEmpty ? "COMMON CHORES" : "ADD MORE"}
              </Text>
              <View style={S.chipWrap}>
                {remainingSuggestions.map(s => (
                  <Pressable
                    key={s.name}
                    onPress={() => addSuggestion(s.name, s.estimatedMinutes, s.category)}
                    style={[S.chip, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
                  >
                    <Ionicons name="add" size={15} color={colors.primary} />
                    <Text style={[S.chipTxt, { color: colors.foreground }]}>{s.name}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          {/* Custom add */}
          <View style={[S.customAddRow, { borderColor: colors.border + "40" }]}>
            <TextInput
              value={customLabel}
              onChangeText={setCustomLabel}
              placeholder="Add a custom chore..."
              placeholderTextColor={colors.mutedForeground}
              style={[S.customInput, { color: colors.foreground }]}
              onSubmitEditing={addCustom}
              returnKeyType="done"
            />
            <Pressable onPress={addCustom} hitSlop={10} disabled={!customLabel.trim()}>
              <Ionicons name="add-circle" size={26} color={!customLabel.trim() ? colors.mutedForeground : colors.primary} />
            </Pressable>
          </View>
        </ScrollView>

        <View style={[S.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={[S.footerHint, { color: colors.mutedForeground }]}>
            {selected.size} selected{selected.size < minRequired ? `  ·  pick at least ${minRequired}` : ""}
          </Text>
          <Pressable
            style={[S.startBtn, { backgroundColor: selected.size >= minRequired ? colors.primary : colors.border }]}
            onPress={handleStart}
            disabled={selected.size < minRequired || starting}
          >
            <Text style={S.startBtnTxt}>{starting ? "Starting..." : "Start Challenge"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 4 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },

  header: { paddingHorizontal: 24, paddingTop: 4, alignItems: "flex-start" },
  title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4, marginTop: 8 },
  subCopy: { fontSize: 13.5, fontWeight: "500", marginTop: 6, lineHeight: 19 },

  scroll: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 8 },
  choreRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13,
  },
  choreLabel: { fontSize: 14.5, fontWeight: "700", flex: 1 },
  choreTime: { fontSize: 12, fontWeight: "700" },

  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, marginTop: 14, marginBottom: 2 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8,
  },
  chipTxt: { fontSize: 13, fontWeight: "700" },

  customAddRow: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderWidth: 1.5, borderStyle: "dashed", borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 8, marginTop: 12,
  },
  customInput: { flex: 1, fontSize: 14.5, fontWeight: "600", paddingVertical: 8 },

  footer: { paddingHorizontal: 24, paddingTop: 10, gap: 8 },
  footerHint: { fontSize: 12, fontWeight: "700", textAlign: "center" },
  startBtn: { borderRadius: 16, paddingVertical: 17, alignItems: "center" },
  startBtnTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
});

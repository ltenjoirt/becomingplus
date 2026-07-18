import React, { useEffect, useMemo, useState } from "react";
import {
  Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { useWorkload, ChoreTemplate } from "../context/WorkloadContext";
import { SUGGESTED_CHORES } from "../lib/choreLibrary";

// Household Chore Library manager — lives inside Shared Workload. This is the
// couple's single source of truth for reusable chores. Chores added here also
// appear in Chore Challenge setup, and vice-versa; nothing is duplicated.

interface Props {
  visible: boolean;
  colors:  FullThemeColors;
  onClose: () => void;
}

export function ChoreLibrarySheet({ visible, colors, onClose }: Props) {
  const S = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const {
    choreTemplates, addChoreTemplate, updateChoreTemplate, deleteChoreTemplate,
    activeChallengeTaskCount,
  } = useWorkload();

  const [newName, setNewName] = useState("");
  const [newMinutes, setNewMinutes] = useState("");
  const [editing, setEditing] = useState<ChoreTemplate | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ChoreTemplate | null>(null);

  useEffect(() => {
    if (!visible) { setNewName(""); setNewMinutes(""); setEditing(null); setConfirmDelete(null); }
  }, [visible]);

  const remainingSuggestions = useMemo(() => {
    const have = new Set(choreTemplates.map(t => t.name.trim().toLowerCase()));
    return SUGGESTED_CHORES.filter(s => !have.has(s.name.toLowerCase()));
  }, [choreTemplates]);

  const handleAdd = async () => {
    const name = newName.trim();
    if (!name) return;
    const mins = parseInt(newMinutes, 10);
    await addChoreTemplate({ name, estimatedMinutes: Number.isFinite(mins) && mins > 0 ? mins : null });
    setNewName("");
    setNewMinutes("");
  };

  const askDelete = (t: ChoreTemplate) => setConfirmDelete(t);
  const doDelete = async () => {
    if (!confirmDelete) return;
    await deleteChoreTemplate(confirmDelete.id);
    setConfirmDelete(null);
  };

  const deleteInUseCount = confirmDelete ? activeChallengeTaskCount(confirmDelete.id) : 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={S.nav}>
          <Text style={[S.navTitle, { color: colors.foreground }]}>Household Chore Library</Text>
          <Pressable onPress={onClose} hitSlop={14} style={S.navBtn}>
            <Ionicons name="close" size={22} color={colors.foreground} />
          </Pressable>
        </View>

        <Text style={[S.subCopy, { color: colors.mutedForeground }]}>
          Reusable chores you both share. These power Chore Challenge too.
        </Text>

        <ScrollView contentContainerStyle={S.scroll} keyboardShouldPersistTaps="handled">
          {/* Add new */}
          <View style={[S.addCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Add a chore..."
              placeholderTextColor={colors.mutedForeground}
              style={[S.addInput, { color: colors.foreground }]}
              returnKeyType="done"
              onSubmitEditing={handleAdd}
            />
            <TextInput
              value={newMinutes}
              onChangeText={setNewMinutes}
              placeholder="min"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              style={[S.minInput, { color: colors.foreground, borderColor: colors.border + "50" }]}
            />
            <Pressable onPress={handleAdd} hitSlop={8} disabled={!newName.trim()}>
              <Ionicons name="add-circle" size={30} color={!newName.trim() ? colors.mutedForeground : colors.primary} />
            </Pressable>
          </View>

          {remainingSuggestions.length > 0 && (
            <View style={S.chipWrap}>
              {remainingSuggestions.map(s => (
                <Pressable
                  key={s.name}
                  onPress={() => addChoreTemplate({ name: s.name, estimatedMinutes: s.estimatedMinutes, category: s.category })}
                  style={[S.chip, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
                >
                  <Ionicons name="add" size={14} color={colors.primary} />
                  <Text style={[S.chipTxt, { color: colors.foreground }]}>{s.name}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* Library list */}
          {choreTemplates.length === 0 ? (
            <Text style={[S.emptyTxt, { color: colors.mutedForeground }]}>
              No chores yet. Add the chores that regularly happen in your home.
            </Text>
          ) : (
            <View style={{ gap: 8, marginTop: 6 }}>
              {choreTemplates.map(t => (
                <View key={t.id} style={[S.row, { backgroundColor: colors.card, borderColor: colors.border + "40", opacity: t.enabled ? 1 : 0.55 }]}>
                  <Pressable style={{ flex: 1 }} onPress={() => setEditing(t)}>
                    <Text style={[S.rowName, { color: colors.foreground }]}>{t.name}</Text>
                    <Text style={[S.rowMeta, { color: colors.mutedForeground }]}>
                      {t.estimatedMinutes ? `${t.estimatedMinutes} min` : "No time set"}
                      {t.assignmentCount ? `  ·  used ${t.assignmentCount}×` : ""}
                    </Text>
                  </Pressable>
                  <Switch
                    value={t.enabled}
                    onValueChange={v => updateChoreTemplate(t.id, { enabled: v })}
                    trackColor={{ true: colors.primary, false: colors.border }}
                  />
                  <Pressable onPress={() => askDelete(t)} hitSlop={8} style={S.delBtn}>
                    <Ionicons name="trash-outline" size={18} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>

      {/* Edit name / time */}
      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        {editing && (
          <EditForm
            template={editing}
            colors={colors}
            S={S}
            onCancel={() => setEditing(null)}
            onSave={async (name, minutes) => {
              await updateChoreTemplate(editing.id, {
                name,
                estimatedMinutes: minutes,
              });
              setEditing(null);
            }}
          />
        )}
      </Modal>

      {/* Delete confirm — extra warning when the chore is in an active challenge */}
      <Modal visible={!!confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(null)}>
        <View style={S.overlay}>
          <View style={[S.alertCard, { backgroundColor: colors.background }]}>
            <Text style={[S.alertTitle, { color: colors.foreground }]}>Delete "{confirmDelete?.name}"?</Text>
            <Text style={[S.alertBody, { color: colors.mutedForeground }]}>
              {deleteInUseCount > 0
                ? `This chore is in an active challenge. Deleting it from the library won't remove the current assignment — ${deleteInUseCount} active task${deleteInUseCount === 1 ? "" : "s"} and all completed history stay intact.`
                : "This removes the reusable chore from your library. Existing tasks and completed history are kept."}
            </Text>
            <View style={S.alertBtns}>
              <Pressable style={[S.alertCancel, { borderColor: colors.border + "60" }]} onPress={() => setConfirmDelete(null)}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Cancel</Text>
              </Pressable>
              <Pressable style={S.alertDelete} onPress={doDelete}>
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>Delete</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

function EditForm({
  template, colors, S, onCancel, onSave,
}: {
  template: ChoreTemplate;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
  onCancel: () => void;
  onSave: (name: string, minutes: number | null) => void;
}) {
  const [name, setName] = useState(template.name);
  const [minutes, setMinutes] = useState(template.estimatedMinutes ? String(template.estimatedMinutes) : "");
  return (
    <View style={S.overlay}>
      <View style={[S.alertCard, { backgroundColor: colors.background }]}>
        <Text style={[S.alertTitle, { color: colors.foreground }]}>Edit chore</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Chore name"
          placeholderTextColor={colors.mutedForeground}
          style={[S.editInput, { color: colors.foreground, borderColor: colors.border + "50" }]}
        />
        <TextInput
          value={minutes}
          onChangeText={setMinutes}
          placeholder="Estimated minutes (optional)"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="number-pad"
          style={[S.editInput, { color: colors.foreground, borderColor: colors.border + "50" }]}
        />
        <Text style={[S.editHint, { color: colors.mutedForeground }]}>
          Renaming updates future tasks only — completed history keeps its original name.
        </Text>
        <View style={S.alertBtns}>
          <Pressable style={[S.alertCancel, { borderColor: colors.border + "60" }]} onPress={onCancel}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Cancel</Text>
          </Pressable>
          <Pressable
            style={[S.alertSave, { backgroundColor: colors.primary }]}
            onPress={() => {
              const n = name.trim();
              if (!n) return;
              const m = parseInt(minutes, 10);
              onSave(n, Number.isFinite(m) && m > 0 ? m : null);
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>Save</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 4 },
  navTitle: { fontSize: 17, fontWeight: "800" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  subCopy: { fontSize: 13, fontWeight: "500", paddingHorizontal: 20, paddingBottom: 6 },

  scroll: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 32 },

  addCard: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8,
  },
  addInput: { flex: 1, fontSize: 15, fontWeight: "600", paddingVertical: 8 },
  minInput: { width: 52, fontSize: 14, fontWeight: "700", textAlign: "center", borderWidth: 1, borderRadius: 10, paddingVertical: 6 },

  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7,
  },
  chipTxt: { fontSize: 13, fontWeight: "700" },

  emptyTxt: { fontSize: 14, fontWeight: "600", textAlign: "center", paddingVertical: 32, lineHeight: 20 },

  row: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
  },
  rowName: { fontSize: 15, fontWeight: "700" },
  rowMeta: { fontSize: 12, fontWeight: "600", marginTop: 2 },
  delBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },

  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  alertCard: { width: "100%", borderRadius: 22, padding: 22, gap: 10 },
  alertTitle: { fontSize: 17, fontWeight: "800" },
  alertBody: { fontSize: 13, lineHeight: 19 },
  alertBtns: { flexDirection: "row", gap: 10, marginTop: 6 },
  alertCancel: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderRadius: 14, paddingVertical: 12 },
  alertDelete: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 14, paddingVertical: 12, backgroundColor: "#EF4444" },
  alertSave: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 14, paddingVertical: 12 },

  editInput: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, fontWeight: "600" },
  editHint: { fontSize: 11.5, lineHeight: 16 },
});

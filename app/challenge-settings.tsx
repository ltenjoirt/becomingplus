import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, Pressable, ScrollView, StyleSheet, Switch,
  Modal, TextInput, KeyboardAvoidingView, Platform, Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { NAV_CLEARANCE } from "../constants/navigation";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import {
  ChallengeSettingItem, WheelKind, loadItems, saveItems, customIconFor,
  subscribeChallengeSettings, saveChallengeItemsRemote,
  loadRemovedIds, saveRemovedIds, saveRemovedDefaultIdsRemote,
  mergeWithDefaults, removedDefaultItems,
} from "../lib/challengeSettings";

// ─────────────────────────────────────────────────────────────────────────────
// Challenge Settings — the couple's control panel for the reward/consequence
// wheels. Opened from the gear button in the Challenges header.
//
// Phase 3: the Rewards tab is live — a saved list of rewards, each with an
// on/off toggle that controls whether it's eligible for the reward wheel.
// Toggling saves automatically and survives app restarts.
//   • The edit icon and "Add Your Own" flow open their modal in Phase 5.
//   • Wheel wiring + couple-wide Firestore sync land in Phase 6.
// The Consequences tab is built in Phase 4.
// ─────────────────────────────────────────────────────────────────────────────

type SettingsTab = "rewards" | "consequences";

export default function ChallengeSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, accountId } = useUser();
  // Shared couple key (falls back to the user's own code when solo).
  const coupleKey = accountId ?? user?.accountId ?? null;
  const S = makeStyles(colors);

  const [tab, setTab] = useState<SettingsTab>("rewards");
  const [rewards, setRewards] = useState<ChallengeSettingItem[]>([]);
  const [consequences, setConsequences] = useState<ChallengeSettingItem[]>([]);
  // Ids of DEFAULT options this couple has deleted (drives "Restore Removed
  // Defaults"). Defaults are never destroyed globally — just filtered here.
  const [removedRewardIds, setRemovedRewardIds] = useState<string[]>([]);
  const [removedConsequenceIds, setRemovedConsequenceIds] = useState<string[]>([]);

  // Seed instantly from the local cache, then subscribe to the shared couple
  // pools so either partner's edits stream in live and stay in sync.
  useEffect(() => {
    let alive = true;
    loadItems("reward").then(items => { if (alive) setRewards(prev => prev.length ? prev : items); });
    loadItems("consequence").then(items => { if (alive) setConsequences(prev => prev.length ? prev : items); });
    loadRemovedIds("reward").then(ids => { if (alive) setRemovedRewardIds(prev => prev.length ? prev : ids); });
    loadRemovedIds("consequence").then(ids => { if (alive) setRemovedConsequenceIds(prev => prev.length ? prev : ids); });
    if (!coupleKey) return () => { alive = false; };
    const unsub = subscribeChallengeSettings(coupleKey, data => {
      if (!alive) return;
      setRewards(data.rewards);
      setConsequences(data.consequences);
      setRemovedRewardIds(data.removedRewardIds);
      setRemovedConsequenceIds(data.removedConsequenceIds);
      // Keep the local cache warm for offline / next cold start.
      saveItems("reward", data.rewards);
      saveItems("consequence", data.consequences);
      saveRemovedIds("reward", data.removedRewardIds);
      saveRemovedIds("consequence", data.removedConsequenceIds);
    });
    return () => { alive = false; unsub(); };
  }, [coupleKey]);

  // Persist a pool everywhere: shared couple doc (source of truth) + local cache.
  const persist = useCallback((kind: WheelKind, items: ChallengeSettingItem[]) => {
    saveItems(kind, items);
    if (coupleKey) saveChallengeItemsRemote(coupleKey, kind, items);
  }, [coupleKey]);

  // Persist the couple's removed-default ids (shared + cache).
  const persistRemoved = useCallback((kind: WheelKind, ids: string[]) => {
    saveRemovedIds(kind, ids);
    if (coupleKey) saveRemovedDefaultIdsRemote(coupleKey, kind, ids);
  }, [coupleKey]);

  // Toggle eligibility. Persists immediately ("changes save automatically").
  const toggleReward = useCallback((id: string) => {
    setRewards(prev => {
      const next = prev.map(it => it.id === id ? { ...it, enabled: !it.enabled } : it);
      persist("reward", next);
      return next;
    });
  }, [persist]);

  const toggleConsequence = useCallback((id: string) => {
    setConsequences(prev => {
      const next = prev.map(it => it.id === id ? { ...it, enabled: !it.enabled } : it);
      persist("consequence", next);
      return next;
    });
  }, [persist]);

  // ── Edit / Add modal ─────────────────────────────────────────────────────────
  const [editorVisible, setEditorVisible] = useState(false);
  const [editorKind,    setEditorKind]    = useState<WheelKind>("reward");
  // null → adding a new custom item; otherwise editing this existing item.
  const [editorItem,    setEditorItem]    = useState<ChallengeSettingItem | null>(null);

  const openEditor = useCallback((kind: WheelKind, item: ChallengeSettingItem | null) => {
    setEditorKind(kind);
    setEditorItem(item);
    setEditorVisible(true);
  }, []);
  const closeEditor = useCallback(() => setEditorVisible(false), []);

  // Update the correct pool's state and persist (shared + cache) in one step.
  const applyItems = useCallback((kind: WheelKind, updater: (prev: ChallengeSettingItem[]) => ChallengeSettingItem[]) => {
    const setter = kind === "reward" ? setRewards : setConsequences;
    setter(prev => {
      const next = updater(prev);
      persist(kind, next);
      return next;
    });
  }, [persist]);

  const handleEditorSave = useCallback((name: string, description: string) => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const desc = description.trim() || undefined;
    if (editorItem) {
      // Edit in place (works for default and custom items).
      applyItems(editorKind, prev => prev.map(it =>
        it.id === editorItem.id ? { ...it, name: trimmedName, description: desc } : it,
      ));
    } else {
      // Add a new custom item, enabled by default.
      const newItem: ChallengeSettingItem = {
        id:          `custom-${editorKind}-${Date.now()}`,
        name:        trimmedName,
        description: desc,
        icon:        customIconFor(editorKind),
        enabled:     true,
        isCustom:    true,
      };
      applyItems(editorKind, prev => [...prev, newItem]);
    }
    closeEditor();
  }, [editorItem, editorKind, applyItems, closeEditor]);

  // Delete works for BOTH custom and default items:
  //   • custom  → removed from the couple's list entirely.
  //   • default → its id is added to the couple's removed-defaults list (the
  //     global default record is untouched, so it can be restored later).
  const handleEditorDelete = useCallback(() => {
    if (!editorItem) return;
    const kind = editorKind;
    if (editorItem.isCustom) {
      applyItems(kind, prev => prev.filter(it => it.id !== editorItem.id));
    } else {
      const current = kind === "reward" ? removedRewardIds : removedConsequenceIds;
      const next = current.includes(editorItem.id) ? current : [...current, editorItem.id];
      (kind === "reward" ? setRemovedRewardIds : setRemovedConsequenceIds)(next);
      persistRemoved(kind, next);
      applyItems(kind, prev => prev.filter(it => it.id !== editorItem.id));
    }
    closeEditor();
  }, [editorItem, editorKind, applyItems, closeEditor, persistRemoved, removedRewardIds, removedConsequenceIds]);

  // ── Restore removed defaults ──────────────────────────────────────────────────
  const [restoreVisible, setRestoreVisible] = useState(false);
  const [restoreKind,    setRestoreKind]    = useState<WheelKind>("reward");
  const openRestore  = useCallback((kind: WheelKind) => { setRestoreKind(kind); setRestoreVisible(true); }, []);
  const closeRestore = useCallback(() => setRestoreVisible(false), []);

  const restoreDefault = useCallback((kind: WheelKind, id: string) => {
    const current = kind === "reward" ? removedRewardIds : removedConsequenceIds;
    const next = current.filter(x => x !== id);
    (kind === "reward" ? setRemovedRewardIds : setRemovedConsequenceIds)(next);
    persistRemoved(kind, next);
    // Re-merge so the restored default reappears (enabled) in the list, in
    // canonical order, without disturbing the couple's other choices.
    applyItems(kind, prev => mergeWithDefaults(prev, kind, next));
  }, [removedRewardIds, removedConsequenceIds, persistRemoved, applyItems]);

  const removedRewardItems      = removedDefaultItems("reward", removedRewardIds);
  const removedConsequenceItems = removedDefaultItems("consequence", removedConsequenceIds);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Back */}
      <View style={[S.navRow, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={S.navBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={26} color={colors.foreground} />
        </Pressable>
      </View>

      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12 }}>
        <Text style={[S.title, { color: colors.foreground }]}>Challenge Settings</Text>
        <Text style={[S.subtitle, { color: colors.mutedForeground }]}>
          Customize rewards &amp; consequences
        </Text>
      </View>

      {/* Tabs */}
      <View style={[S.tabRow, { borderBottomColor: colors.border + "50" }]}>
        {([
          { key: "rewards",      label: "REWARDS",      icon: "gift-outline" },
          { key: "consequences", label: "CONSEQUENCES", icon: "flame-outline" },
        ] as { key: SettingsTab; label: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[]).map(t => {
          const activeTab = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={S.tabBtn}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab }}
              accessibilityLabel={t.label}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name={t.icon} size={15} color={activeTab ? colors.primary : colors.mutedForeground} />
                <Text style={[S.tabBtnText, { color: activeTab ? colors.primary : colors.mutedForeground }]}>
                  {t.label}
                </Text>
              </View>
              {activeTab && <View style={[S.tabIndicator, { backgroundColor: colors.primary }]} />}
            </Pressable>
          );
        })}
      </View>

      {/* Content — extra top padding so the section caption clears the tab
          divider, and generous bottom padding so the last row and the "Add Your
          Own" button clear the floating dev button + home indicator. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 24, paddingBottom: insets.bottom + NAV_CLEARANCE + 56 }}
        showsVerticalScrollIndicator={false}
      >
        {tab === "rewards" && (
          <SettingsTabContent
            kind="reward"
            heading="Active Rewards"
            caption="Choose what can appear on the reward wheel."
            addLabel="Add Your Own Reward"
            items={rewards}
            onToggle={toggleReward}
            onEdit={(item) => openEditor("reward", item)}
            onAdd={() => openEditor("reward", null)}
            removedCount={removedRewardItems.length}
            onRestorePress={() => openRestore("reward")}
            colors={colors}
            S={S}
          />
        )}
        {tab === "consequences" && (
          <SettingsTabContent
            kind="consequence"
            heading="Active Consequences"
            caption="Choose what can appear on the consequence wheel."
            addLabel="Add Your Own Consequence"
            items={consequences}
            onToggle={toggleConsequence}
            onEdit={(item) => openEditor("consequence", item)}
            onAdd={() => openEditor("consequence", null)}
            removedCount={removedConsequenceItems.length}
            onRestorePress={() => openRestore("consequence")}
            colors={colors}
            S={S}
          />
        )}
      </ScrollView>

      <EditorModal
        visible={editorVisible}
        kind={editorKind}
        item={editorItem}
        onCancel={closeEditor}
        onSave={handleEditorSave}
        onDelete={handleEditorDelete}
        colors={colors}
        S={S}
      />

      <RestoreDefaultsModal
        visible={restoreVisible}
        kind={restoreKind}
        items={restoreKind === "reward" ? removedRewardItems : removedConsequenceItems}
        onRestore={(id) => restoreDefault(restoreKind, id)}
        onClose={closeRestore}
        colors={colors}
        S={S}
      />
    </View>
  );
}

// ── Edit / Add modal ─────────────────────────────────────────────────────────
// One clean sheet for both adding a custom item and editing an existing one.
// Delete shows for any existing item (default or custom) and confirms first.
function EditorModal({
  visible, kind, item, onCancel, onSave, onDelete, colors, S,
}: {
  visible: boolean;
  kind: WheelKind;
  item: ChallengeSettingItem | null;
  onCancel: () => void;
  onSave: (name: string, description: string) => void;
  onDelete: () => void;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  // Reset the fields each time the sheet opens for a different item.
  useEffect(() => {
    if (visible) {
      setName(item?.name ?? "");
      setDescription(item?.description ?? "");
    }
  }, [visible, item]);

  const label     = kind === "reward" ? "Reward" : "Consequence";
  const isEditing = !!item;
  const canDelete = !!item; // both default and custom options can be removed
  const canSave   = name.trim().length > 0;

  const confirmDelete = () => {
    Alert.alert(
      `Remove this ${label.toLowerCase()}?`,
      "This will remove it from your Challenge Settings. It will not affect completed or existing challenges.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: onDelete },
      ],
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={S.modalOverlay}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Close" />
        <View style={[S.modalCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          <Text style={[S.modalTitle, { color: colors.foreground }]}>
            {isEditing ? `Edit ${label}` : `Add ${label}`}
          </Text>

          <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>{label} Name</Text>
          <TextInput
            style={[S.fieldInput, { backgroundColor: colors.background, borderColor: colors.border + "60", color: colors.foreground }]}
            value={name}
            onChangeText={setName}
            placeholder={`Enter a ${label.toLowerCase()}`}
            placeholderTextColor={colors.mutedForeground}
            autoFocus
            returnKeyType="done"
            accessibilityLabel={`${label} name`}
          />

          <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Description (optional)</Text>
          <TextInput
            style={[S.fieldInput, S.fieldInputMultiline, { backgroundColor: colors.background, borderColor: colors.border + "60", color: colors.foreground }]}
            value={description}
            onChangeText={setDescription}
            placeholder="Add a short description"
            placeholderTextColor={colors.mutedForeground}
            multiline
            textAlignVertical="top"
            accessibilityLabel="Description"
          />

          <View style={S.modalActions}>
            <Pressable
              onPress={onCancel}
              style={[S.modalBtn, { borderWidth: 1, borderColor: colors.border + "70", backgroundColor: colors.background }]}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
            >
              <Text style={[S.modalBtnText, { color: colors.mutedForeground }]}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => onSave(name, description)}
              disabled={!canSave}
              style={[S.modalBtn, { backgroundColor: colors.primary, opacity: canSave ? 1 : 0.4 }]}
              accessibilityRole="button"
              accessibilityLabel={isEditing ? "Save changes" : "Save"}
            >
              <Text style={[S.modalBtnText, { color: "#fff" }]}>{isEditing ? "Save Changes" : "Save"}</Text>
            </Pressable>
          </View>

          {canDelete && (
            <Pressable
              onPress={confirmDelete}
              style={S.deleteBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${label.toLowerCase()}`}
            >
              <Ionicons name="trash-outline" size={16} color="#EF4444" />
              <Text style={S.deleteBtnText}>Delete {label}</Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Reusable tab body (list + add button) — shared by Rewards & Consequences ──
function SettingsTabContent({
  kind, heading, caption, addLabel, items, onToggle, onEdit, onAdd,
  removedCount, onRestorePress, colors, S,
}: {
  kind: WheelKind;
  heading: string;
  caption: string;
  addLabel: string;
  items: ChallengeSettingItem[];
  onToggle: (id: string) => void;
  onEdit: (item: ChallengeSettingItem) => void;
  onAdd: () => void;
  removedCount: number;
  onRestorePress: () => void;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text style={[S.sectionHeading, { color: colors.foreground }]}>{heading}</Text>
        <Text style={[S.sectionCaption, { color: colors.mutedForeground }]}>{caption}</Text>
      </View>

      <View style={{ gap: 10 }}>
        {items.map(item => (
          <ItemRow key={item.id} item={item} onToggle={onToggle} onEdit={onEdit} colors={colors} S={S} />
        ))}
      </View>

      <Pressable
        onPress={onAdd}
        style={[S.addRow, { borderColor: colors.primary + "50", backgroundColor: colors.primary + "10" }]}
        accessibilityRole="button"
        accessibilityLabel={addLabel}
      >
        <Ionicons name="add" size={18} color={colors.primary} />
        <Text style={[S.addRowText, { color: colors.primary }]}>{addLabel}</Text>
      </Pressable>

      {/* Only shown once the couple has deleted at least one built-in option. */}
      {removedCount > 0 && (
        <Pressable
          onPress={onRestorePress}
          style={S.restoreLink}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Restore removed defaults"
        >
          <Text style={[S.restoreLinkText, { color: colors.mutedForeground }]}>
            Restore Removed Defaults ({removedCount})
          </Text>
        </Pressable>
      )}
    </View>
  );
}

// ── Restore removed defaults modal ────────────────────────────────────────────
// Lists the built-in options the couple deleted, each with its own Restore
// button — never restores everything at once.
function RestoreDefaultsModal({
  visible, kind, items, onRestore, onClose, colors, S,
}: {
  visible: boolean;
  kind: WheelKind;
  items: ChallengeSettingItem[];
  onRestore: (id: string) => void;
  onClose: () => void;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
}) {
  const label = kind === "reward" ? "Rewards" : "Consequences";
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={S.modalOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[S.modalCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          <Text style={[S.modalTitle, { color: colors.foreground }]}>Restore Removed {label}</Text>
          <Text style={[S.sectionCaption, { color: colors.mutedForeground, marginBottom: 4 }]}>
            Tap Restore to bring a removed default back to your list.
          </Text>

          {items.length === 0 ? (
            <Text style={[S.sectionCaption, { color: colors.mutedForeground, paddingVertical: 8 }]}>
              Nothing to restore.
            </Text>
          ) : (
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              <View style={{ gap: 10 }}>
                {items.map(item => (
                  <View key={item.id} style={[S.itemRow, { backgroundColor: colors.background, borderColor: colors.border + "45" }]}>
                    <View style={[S.itemIconTile, { backgroundColor: colors.primary + "14" }]}>
                      <Ionicons name={item.icon} size={18} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[S.itemName, { color: colors.foreground }]} numberOfLines={1}>{item.name}</Text>
                      {item.description ? (
                        <Text style={[S.itemDesc, { color: colors.mutedForeground }]} numberOfLines={1}>{item.description}</Text>
                      ) : null}
                    </View>
                    <Pressable
                      onPress={() => onRestore(item.id)}
                      style={[S.restoreBtn, { borderColor: colors.primary + "50", backgroundColor: colors.primary + "10" }]}
                      accessibilityRole="button"
                      accessibilityLabel={`Restore ${item.name}`}
                    >
                      <Text style={[S.restoreBtnText, { color: colors.primary }]}>Restore</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}

          <Pressable
            onPress={onClose}
            style={[S.modalBtn, { marginTop: 14, borderWidth: 1, borderColor: colors.border + "70", backgroundColor: colors.background }]}
            accessibilityRole="button"
            accessibilityLabel="Done"
          >
            <Text style={[S.modalBtnText, { color: colors.foreground }]}>Done</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function ItemRow({
  item, onToggle, onEdit, colors, S,
}: {
  item: ChallengeSettingItem;
  onToggle: (id: string) => void;
  onEdit: (item: ChallengeSettingItem) => void;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={[S.itemRow, { backgroundColor: colors.card, borderColor: colors.border + "45" }]}>
      <View style={[S.itemIconTile, { backgroundColor: colors.primary + "14" }]}>
        <Ionicons name={item.icon} size={18} color={colors.primary} />
      </View>

      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[S.itemName, { color: colors.foreground }]} numberOfLines={1}>{item.name}</Text>
        {item.description ? (
          <Text style={[S.itemDesc, { color: colors.mutedForeground }]} numberOfLines={1}>{item.description}</Text>
        ) : null}
      </View>

      <Pressable
        onPress={() => onEdit(item)}
        hitSlop={10}
        style={S.editBtn}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${item.name}`}
      >
        <Ionicons name="create-outline" size={19} color={colors.mutedForeground} />
      </Pressable>

      <Switch
        value={item.enabled}
        onValueChange={() => onToggle(item.id)}
        trackColor={{ false: colors.border + "80", true: colors.primary }}
        thumbColor="#fff"
        ios_backgroundColor={colors.border + "80"}
        accessibilityLabel={`${item.name} ${item.enabled ? "on" : "off"}`}
      />
    </View>
  );
}

function makeStyles(colors: FullThemeColors) {
  return StyleSheet.create({
    navRow: {
      paddingHorizontal: 12,
      paddingBottom: 4,
      flexDirection: "row",
      alignItems: "center",
    },
    navBtn: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      fontSize: 28,
      fontWeight: "900",
      letterSpacing: -0.6,
    },
    subtitle: {
      fontSize: 15,
      fontWeight: "500",
      marginTop: 4,
    },
    // Mirrors the Challenges screen tab system for a consistent look.
    tabRow: {
      flexDirection: "row",
      paddingHorizontal: 24,
      borderBottomWidth: 1,
      marginBottom: 8,
    },
    tabBtn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 12,
      position: "relative",
    },
    tabBtnText: {
      fontSize: 13,
      fontWeight: "800",
      letterSpacing: 0.5,
    },
    tabIndicator: {
      position: "absolute",
      bottom: 0,
      left: "15%",
      right: "15%",
      height: 2.5,
      borderRadius: 2,
    },
    placeholder: {
      fontSize: 14,
      fontWeight: "500",
    },
    sectionHeading: {
      fontSize: 20,
      fontWeight: "800",
      letterSpacing: -0.3,
    },
    sectionCaption: {
      fontSize: 13,
      fontWeight: "500",
      lineHeight: 18,
    },
    itemRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 16,
      borderWidth: 1,
    },
    itemIconTile: {
      width: 38,
      height: 38,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
    },
    itemName: {
      fontSize: 15,
      fontWeight: "700",
    },
    itemDesc: {
      fontSize: 12,
      fontWeight: "500",
    },
    editBtn: {
      width: 34,
      height: 34,
      alignItems: "center",
      justifyContent: "center",
    },
    addRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 14,
      borderRadius: 16,
      borderWidth: 1,
      marginTop: 4,
    },
    addRowText: {
      fontSize: 15,
      fontWeight: "700",
    },
    restoreLink: {
      alignSelf: "center",
      paddingVertical: 10,
      marginTop: 2,
    },
    restoreLinkText: {
      fontSize: 14,
      fontWeight: "600",
      textDecorationLine: "underline",
    },
    restoreBtn: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
      borderWidth: 1,
    },
    restoreBtnText: {
      fontSize: 13,
      fontWeight: "700",
    },
    // ── Edit / Add modal ──
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      paddingHorizontal: 24,
    },
    modalCard: {
      borderRadius: 22,
      borderWidth: 1,
      padding: 20,
      gap: 10,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: "800",
      letterSpacing: -0.3,
      marginBottom: 4,
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginTop: 4,
    },
    fieldInput: {
      borderRadius: 14,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      fontWeight: "600",
    },
    fieldInputMultiline: {
      minHeight: 72,
      paddingTop: 12,
    },
    modalActions: {
      flexDirection: "row",
      gap: 10,
      marginTop: 14,
    },
    modalBtn: {
      flex: 1,
      height: 50,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    modalBtnText: {
      fontSize: 16,
      fontWeight: "800",
    },
    deleteBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      alignSelf: "center",
      paddingVertical: 10,
      marginTop: 4,
    },
    deleteBtnText: {
      fontSize: 14,
      fontWeight: "700",
      color: "#EF4444",
    },
  });
}

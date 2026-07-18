import React, { useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  Modal, KeyboardAvoidingView, Platform, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useWeeklyRules, WeeklyRule } from "../context/WeeklyRulesContext";

const RULE_EMOJIS = ["📵", "🙏", "💰", "🍽️", "🎮", "🏃", "🧹", "❤️", "📖", "🌙", "🤝", "🎯"];

const STARTER_RULES = [
  { emoji: "📵", text: "No phones at dinner" },
  { emoji: "🎮", text: "Family game night Friday" },
  { emoji: "🙏", text: "Pray before bed together" },
  { emoji: "💰", text: "Budget review every Sunday" },
  { emoji: "🏃", text: "Walk together 3x a week" },
  { emoji: "🍽️", text: "Cook dinner together twice a week" },
];

function RuleCard({ rule, onEdit, onDelete, colors }: {
  rule:     WeeklyRule;
  onEdit:   () => void;
  onDelete: () => void;
  colors:   any;
}) {
  return (
    <View style={[styles.ruleCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
      <Text style={{ fontSize: 28 }}>{rule.emoji}</Text>
      <Text style={[styles.ruleText, { color: colors.foreground }]} numberOfLines={2}>{rule.text}</Text>
      <View style={styles.ruleActions}>
        <Pressable onPress={onEdit} hitSlop={10}>
          <Ionicons name="pencil-outline" size={18} color={colors.mutedForeground} />
        </Pressable>
        <Pressable onPress={onDelete} hitSlop={10}>
          <Ionicons name="trash-outline" size={18} color="#EF4444" />
        </Pressable>
      </View>
    </View>
  );
}

export default function WeeklyRulesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { rules, addRule, updateRule, deleteRule } = useWeeklyRules();

  const [showModal,  setShowModal]  = useState(false);
  const [editRule,   setEditRule]   = useState<WeeklyRule | null>(null);
  const [ruleText,   setRuleText]   = useState("");
  const [ruleEmoji,  setRuleEmoji]  = useState(RULE_EMOJIS[0]);

  const openAdd = () => {
    setEditRule(null);
    setRuleText("");
    setRuleEmoji(RULE_EMOJIS[0]);
    setShowModal(true);
  };

  const openEdit = (rule: WeeklyRule) => {
    setEditRule(rule);
    setRuleText(rule.text);
    setRuleEmoji(rule.emoji);
    setShowModal(true);
  };

  const handleSave = () => {
    if (!ruleText.trim()) return;
    if (editRule) {
      updateRule(editRule.id, ruleText, ruleEmoji);
    } else {
      addRule(ruleText, ruleEmoji);
    }
    setShowModal(false);
  };

  const handleDelete = (rule: WeeklyRule) => {
    Alert.alert("Delete Rule", `Remove "${rule.text}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteRule(rule.id) },
    ]);
  };

  const addStarter = (s: { emoji: string; text: string }) => {
    addRule(s.text, s.emoji);
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <LinearGradient colors={["#0a100a", "#0d0d0d"]} style={[styles.hero, { paddingTop: insets.top + 16 }]}>
          <View style={styles.heroTopRow}>
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <Ionicons name="chevron-back" size={24} color="rgba(255,255,255,0.8)" />
            </Pressable>
            <Text style={styles.heroTitle}>Weekly Rules</Text>
            <Pressable onPress={openAdd} hitSlop={12}>
              <Ionicons name="add-circle" size={28} color={colors.primary} />
            </Pressable>
          </View>
          <Text style={styles.heroSub}>
            Shared household rules you both agree to follow. Keep your home running smoothly. 🏠
          </Text>
        </LinearGradient>

        {/* Rules list */}
        <View style={styles.section}>
          {rules.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <Text style={{ fontSize: 40 }}>📜</Text>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No rules yet</Text>
              <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>
                Create shared household rules you both agree to follow.
              </Text>
              <Pressable style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={openAdd}>
                <Ionicons name="add" size={18} color="#fff" />
                <Text style={styles.addBtnText}>Add First Rule</Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {rules.map(rule => (
                <RuleCard
                  key={rule.id}
                  rule={rule}
                  onEdit={() => openEdit(rule)}
                  onDelete={() => handleDelete(rule)}
                  colors={colors}
                />
              ))}
              <Pressable
                style={[styles.addMoreBtn, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
                onPress={openAdd}
              >
                <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
                <Text style={[styles.addMoreText, { color: colors.primary }]}>Add Another Rule</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Starter suggestions */}
        {rules.length < 3 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>STARTER IDEAS</Text>
            <View style={{ gap: 8 }}>
              {STARTER_RULES.filter(s => !rules.find(r => r.text === s.text)).map(s => (
                <Pressable
                  key={s.text}
                  style={[styles.starterCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}
                  onPress={() => addStarter(s)}
                >
                  <Text style={{ fontSize: 22 }}>{s.emoji}</Text>
                  <Text style={[styles.starterText, { color: colors.foreground }]}>{s.text}</Text>
                  <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Modal */}
      <Modal visible={showModal} animationType="slide" transparent onRequestClose={() => setShowModal(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card }]}>
            <View style={styles.modalHandle} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {editRule ? "Edit Rule" : "New Rule"}
            </Text>

            {/* Emoji picker */}
            <View style={{ gap: 8 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>EMOJI</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
                {RULE_EMOJIS.map(e => (
                  <Pressable
                    key={e}
                    onPress={() => setRuleEmoji(e)}
                    style={[styles.emojiBtn, {
                      backgroundColor: ruleEmoji === e ? colors.primary + "20" : colors.background,
                      borderColor: ruleEmoji === e ? colors.primary : colors.border + "40",
                    }]}
                  >
                    <Text style={{ fontSize: 22 }}>{e}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Rule text */}
            <View style={{ gap: 8 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>RULE</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border + "50" }]}
                value={ruleText}
                onChangeText={setRuleText}
                placeholder="e.g. No phones at dinner"
                placeholderTextColor={colors.mutedForeground}
                autoFocus
                multiline
                maxLength={120}
              />
            </View>

            <View style={styles.modalBtns}>
              <Pressable style={[styles.cancelBtn, { borderColor: colors.border + "60" }]} onPress={() => setShowModal(false)}>
                <Text style={[styles.cancelBtnText, { color: colors.mutedForeground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, !ruleText.trim() && { opacity: 0.4 }]}
                onPress={handleSave}
                disabled={!ruleText.trim()}
              >
                <LinearGradient colors={[colors.primary, colors.accent]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Text style={styles.saveBtnText}>{editRule ? "Save" : "Add Rule"}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  hero:         { paddingBottom: 24, paddingHorizontal: 20, gap: 12 },
  heroTopRow:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroTitle:    { fontSize: 20, fontWeight: "800", color: "#fff" },
  heroSub:      { fontSize: 13, color: "rgba(255,255,255,0.5)", lineHeight: 20 },
  section:      { padding: 20, gap: 12 },
  sectionTitle: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  emptyState:   { borderRadius: 20, padding: 32, alignItems: "center", gap: 10, borderWidth: 1 },
  emptyTitle:   { fontSize: 20, fontWeight: "800" },
  emptySub:     { fontSize: 13, textAlign: "center", lineHeight: 20 },
  addBtn:       { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 14, marginTop: 6 },
  addBtnText:   { fontSize: 14, fontWeight: "700", color: "#fff" },
  ruleCard:     { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  ruleText:     { flex: 1, fontSize: 15, fontWeight: "600", lineHeight: 22 },
  ruleActions:  { flexDirection: "row", gap: 14 },
  addMoreBtn:   { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 14, borderRadius: 14, borderWidth: 1, borderStyle: "dashed" },
  addMoreText:  { fontSize: 14, fontWeight: "700" },
  starterCard:  { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  starterText:  { flex: 1, fontSize: 14, fontWeight: "600" },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  modalSheet:   { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 18 },
  modalHandle:  { width: 40, height: 4, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 2, alignSelf: "center", marginBottom: 4 },
  modalTitle:   { fontSize: 20, fontWeight: "800" },
  fieldLabel:   { fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6 },
  emojiBtn:     { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  input:        { borderRadius: 14, borderWidth: 1.5, padding: 14, fontSize: 15, minHeight: 56, lineHeight: 22 },
  modalBtns:    { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn:    { flex: 1, borderRadius: 14, borderWidth: 1, paddingVertical: 14, alignItems: "center" },
  cancelBtnText:{ fontSize: 15, fontWeight: "700" },
  saveBtn:      { flex: 1.5, borderRadius: 14, overflow: "hidden" },
  saveBtnGrad:  { paddingVertical: 14, alignItems: "center" },
  saveBtnText:  { fontSize: 15, fontWeight: "800", color: "#fff" },
});

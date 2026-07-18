import React, { useEffect, useState } from "react";
import {
  Keyboard, Modal, Pressable, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";

// One-time baseline capture that powers Gym Gauntlet's adaptive ability
// balancing — a quick, honest self-report ("how many can you comfortably do
// in one set?") instead of a fixed number both partners are forced to race
// to regardless of fitness level. Asked once per exercise, then remembered.

interface Props {
  visible:    boolean;
  colors:     FullThemeColors;
  exerciseName: string;
  unit:       string;   // "push-ups", "squats", "seconds", etc.
  onClose:    () => void;
  onSubmit:   (value: number) => void;
}

export function FitnessBaselineModal({ visible, colors, exerciseName, unit, onClose, onSubmit }: Props) {
  const [value, setValue] = useState("");
  const insets = useSafeAreaInsets();
  const S = makeStyles(colors);

  useEffect(() => { if (visible) setValue(""); }, [visible]);

  const isSeconds = unit === "seconds";
  const parsed = parseInt(value, 10);
  const canSubmit = !isNaN(parsed) && parsed > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    Keyboard.dismiss();
    onSubmit(parsed);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={S.overlay} onPress={onClose}>
        <Pressable style={[S.sheet, { paddingBottom: insets.bottom + 24 }]} onPress={e => e.stopPropagation()}>
          <View style={S.handle} />
          <Ionicons name="barbell-outline" size={30} color={colors.primary} style={{ alignSelf: "center" }} />
          <Text style={[S.title, { color: colors.foreground }]}>Quick question before you duel</Text>
          <Text style={[S.subCopy, { color: colors.mutedForeground }]}>
            {isSeconds
              ? `How many seconds can you comfortably hold a ${exerciseName.toLowerCase()}?`
              : `How many ${exerciseName.toLowerCase()} can you comfortably do in one set?`}
          </Text>
          <Text style={[S.hint, { color: colors.mutedForeground }]}>
            Be honest — this makes the duel fair for both of you, not identical
          </Text>

          <View style={[S.inputRow, { backgroundColor: colors.card, borderColor: colors.primary + "60" }]}>
            <TextInput
              style={[S.input, { color: colors.foreground }]}
              value={value}
              onChangeText={setValue}
              placeholder={isSeconds ? "30" : "10"}
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
            />
            <Text style={[S.unitText, { color: colors.mutedForeground }]}>{unit}</Text>
          </View>

          <Pressable
            disabled={!canSubmit}
            onPress={handleSubmit}
            style={{ borderRadius: 14, overflow: "hidden", opacity: canSubmit ? 1 : 0.5, marginTop: 4 }}
          >
            <LinearGradient colors={[colors.primary, colors.purple]} style={S.submitBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Ionicons name="checkmark" size={17} color="#fff" />
              <Text style={S.submitBtnText}>Save & Continue</Text>
            </LinearGradient>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { backgroundColor: c.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 10 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border + "80", alignSelf: "center", marginBottom: 4 },
  title: { fontSize: 17, fontWeight: "800", textAlign: "center" },
  subCopy: { fontSize: 14, fontWeight: "600", textAlign: "center", lineHeight: 20 },
  hint: { fontSize: 11.5, fontWeight: "500", textAlign: "center", fontStyle: "italic", marginBottom: 6 },
  inputRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    borderWidth: 1.5, borderRadius: 14, paddingVertical: 6,
  },
  input: { fontSize: 22, fontWeight: "900", textAlign: "center", minWidth: 60, paddingVertical: 8 },
  unitText: { fontSize: 14, fontWeight: "700" },
  submitBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  submitBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

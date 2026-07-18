import React, { useEffect, useState } from "react";
import {
  Keyboard, Modal, Pressable, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";

// Save Together's bespoke setup flow — no generic "What's the goal?" preset
// picker (Save $100 / $500 / $1,000). Real target amounts vary too widely for
// presets, so this asks for the actual number instead — still fast, still no
// separate "goal" page bolted in front of it.

export type SaveCategory = "vacation" | "emergency" | "home" | "wedding" | "custom";

const CATEGORIES: { value: SaveCategory; label: string; emoji: string }[] = [
  { value: "vacation",  label: "Vacation",       emoji: "✈️" },
  { value: "emergency", label: "Emergency Fund",  emoji: "🛟" },
  { value: "home",      label: "Home",            emoji: "🏠" },
  { value: "wedding",   label: "Wedding",         emoji: "💍" },
  { value: "custom",    label: "Something Else",  emoji: "⭐" },
];

const TIMELINES: { label: string; months: number | null }[] = [
  { label: "3 Months",    months: 3 },
  { label: "6 Months",    months: 6 },
  { label: "1 Year",      months: 12 },
  { label: "No Deadline", months: null },
];

type Step = 1 | 2 | 3;

interface Props {
  visible: boolean;
  colors:  FullThemeColors;
  onClose: () => void;
  onComplete: (
    category: SaveCategory, customName: string, targetAmount: number,
    currentAmount: number, dueDate: string | null,
  ) => Promise<void> | void;
}

export function SaveTogetherSetup({ visible, colors, onClose, onComplete }: Props) {
  const [step, setStep]           = useState<Step>(1);
  const [category, setCategory]   = useState<SaveCategory | null>(null);
  const [customName, setCustomName] = useState("");
  const [targetText, setTargetText] = useState("");
  const [currentText, setCurrentText] = useState("");
  const [months, setMonths]       = useState<number | null | undefined>(undefined);
  const [starting, setStarting]   = useState(false);

  const S = makeStyles(colors);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) {
      setStep(1); setCategory(null); setCustomName("");
      setTargetText(""); setCurrentText(""); setMonths(undefined); setStarting(false);
    }
  }, [visible]);

  const targetAmount = parseFloat(targetText) || 0;
  const canContinueStep2 = targetAmount > 0;

  const handleStart = async () => {
    if (!category || !canContinueStep2 || months === undefined || starting) return;
    Keyboard.dismiss();
    setStarting(true);
    const current = Math.max(0, parseFloat(currentText) || 0);
    const dueDate = months
      ? new Date(Date.now() + months * 30 * 86_400_000).toISOString().split("T")[0]
      : null;
    await onComplete(category, customName.trim(), targetAmount, current, dueDate);
    onClose();
  };

  const stepIndex = step - 1;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={S.nav}>
          <Pressable
            onPress={() => (step === 1 ? onClose() : setStep((step - 1) as Step))}
            hitSlop={16}
            style={S.navBtn}
          >
            <Ionicons name={step === 1 ? "close" : "chevron-back"} size={22} color={colors.foreground} />
          </Pressable>
          <View style={S.dotsRow}>
            {[0, 1, 2].map(i => (
              <View
                key={i}
                style={[
                  S.dot,
                  {
                    backgroundColor: i <= stepIndex ? colors.primary : colors.border + "50",
                    width: i === stepIndex ? 20 : 7,
                  },
                ]}
              />
            ))}
          </View>
          <View style={S.navBtn} />
        </View>

        {step === 1 && (
          <View style={S.body}>
            <Text style={[S.title, { color: colors.foreground }]}>What are you{"\n"}saving for?</Text>
            <View style={{ gap: 10, marginTop: 22 }}>
              {CATEGORIES.map(c => (
                <Pressable
                  key={c.value}
                  onPress={() => {
                    setCategory(c.value);
                    if (c.value !== "custom") setTimeout(() => setStep(2), 150);
                  }}
                  style={[
                    S.optionRow,
                    { backgroundColor: category === c.value ? colors.primary + "14" : colors.card, borderColor: category === c.value ? colors.primary : colors.border + "40" },
                  ]}
                >
                  <Text style={{ fontSize: 20 }}>{c.emoji}</Text>
                  <Text style={[S.optionLabel, { flex: 1, color: category === c.value ? colors.primary : colors.foreground }]}>{c.label}</Text>
                  <Ionicons name={category === c.value ? "checkmark-circle" : "chevron-forward"} size={20} color={category === c.value ? colors.primary : colors.mutedForeground} />
                </Pressable>
              ))}
            </View>

            {category === "custom" && (
              <View style={{ marginTop: 14 }}>
                <TextInput
                  style={[S.textInput, { backgroundColor: colors.card, borderColor: colors.primary + "60", color: colors.foreground }]}
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder="Name your savings goal…"
                  placeholderTextColor={colors.mutedForeground}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={() => customName.trim() && setStep(2)}
                />
                <Pressable
                  disabled={!customName.trim()}
                  onPress={() => setStep(2)}
                  style={[S.continueBtn, { backgroundColor: colors.primary, opacity: customName.trim() ? 1 : 0.5 }]}
                >
                  <Text style={S.continueBtnText}>Continue</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {step === 2 && (
          <View style={S.body}>
            <Text style={[S.title, { color: colors.foreground }]}>What's your{"\n"}target amount?</Text>
            <View style={[S.amountRow, { backgroundColor: colors.card, borderColor: colors.primary + "60" }]}>
              <Text style={[S.amountPrefix, { color: colors.primary }]}>$</Text>
              <TextInput
                style={[S.amountInput, { color: colors.foreground }]}
                value={targetText}
                onChangeText={setTargetText}
                placeholder="1,000"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="number-pad"
                autoFocus
                returnKeyType="done"
              />
            </View>
            <Pressable
              disabled={!canContinueStep2}
              onPress={() => { Keyboard.dismiss(); setStep(3); }}
              style={[S.continueBtn, { backgroundColor: colors.primary, opacity: canContinueStep2 ? 1 : 0.5, marginTop: 18 }]}
            >
              <Text style={S.continueBtnText}>Continue</Text>
            </Pressable>
          </View>
        )}

        {step === 3 && (
          <View style={S.body}>
            <Text style={[S.title, { color: colors.foreground }]}>Already started saving?{"\n"}When's your deadline?</Text>

            <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Already saved (optional)</Text>
            <View style={[S.amountRow, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <Text style={[S.amountPrefix, { color: colors.mutedForeground }]}>$</Text>
              <TextInput
                style={[S.amountInput, { color: colors.foreground }]}
                value={currentText}
                onChangeText={setCurrentText}
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="number-pad"
                returnKeyType="done"
              />
            </View>

            <Text style={[S.fieldLabel, { color: colors.mutedForeground, marginTop: 18 }]}>Target date</Text>
            <View style={{ gap: 10, marginTop: 8 }}>
              {TIMELINES.map(t => (
                <Pressable
                  key={t.label}
                  onPress={() => setMonths(t.months)}
                  style={[
                    S.optionRow,
                    { paddingVertical: 13, backgroundColor: months === t.months ? colors.primary + "14" : colors.card, borderColor: months === t.months ? colors.primary : colors.border + "40" },
                  ]}
                >
                  <Text style={[S.optionLabel, { flex: 1, color: months === t.months ? colors.primary : colors.foreground }]}>{t.label}</Text>
                  <Ionicons name={months === t.months ? "checkmark-circle" : "chevron-forward"} size={18} color={months === t.months ? colors.primary : colors.mutedForeground} />
                </Pressable>
              ))}
            </View>

            <Pressable
              disabled={months === undefined || starting}
              onPress={handleStart}
              style={{ marginTop: 20, borderRadius: 18, overflow: "hidden", opacity: months !== undefined ? 1 : 0.5 }}
            >
              <LinearGradient colors={[colors.primary, colors.purple]} style={S.startBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="wallet" size={18} color="#fff" />
                <Text style={S.startBtnText}>{starting ? "Starting…" : "Start Saving Together"}</Text>
              </LinearGradient>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  dotsRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  dot: { height: 7, borderRadius: 4 },

  body: { paddingHorizontal: 24, paddingTop: 12 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, lineHeight: 29 },
  fieldLabel: { fontSize: 12.5, fontWeight: "700", marginTop: 4 },

  optionRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1.5, borderRadius: 16, padding: 16,
  },
  optionLabel: { fontSize: 15, fontWeight: "800" },

  textInput: {
    borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, fontWeight: "600",
  },
  continueBtn: { marginTop: 12, borderRadius: 14, paddingVertical: 15, alignItems: "center" },
  continueBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },

  amountRow: {
    flexDirection: "row", alignItems: "center", gap: 6,
    borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 4, marginTop: 18,
  },
  amountPrefix: { fontSize: 26, fontWeight: "900" },
  amountInput:  { flex: 1, fontSize: 26, fontWeight: "900", paddingVertical: 12 },

  startBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 18 },
  startBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },
});

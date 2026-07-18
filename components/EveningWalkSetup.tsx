import React, { useEffect, useState } from "react";
import {
  Modal, Pressable, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";

// Evening Walk's bespoke setup flow — no generic "What's the goal?" walk-count
// picker (10/20/30 walks). Walking together is a rhythm, not a countdown, so
// this asks how often + how long + whether to surprise them with a
// conversation starter each walk instead.

export type WalkFrequency = "daily" | "few_times" | "weekends";
export type WalkLength = 15 | 30 | 45;

const FREQUENCIES: { value: WalkFrequency; label: string; sub: string; recommended?: boolean }[] = [
  { value: "few_times", label: "A Few Times a Week", sub: "A realistic, steady rhythm", recommended: true },
  { value: "daily",     label: "Every Evening",       sub: "Make it a daily ritual" },
  { value: "weekends",  label: "Weekends Only",       sub: "Slower-paced, no pressure" },
];

const LENGTHS: { value: WalkLength; label: string; sub: string }[] = [
  { value: 15, label: "15 min", sub: "A quick loop around the block" },
  { value: 30, label: "30 min", sub: "A proper stretch of the legs" },
  { value: 45, label: "45+ min", sub: "A long, unhurried walk" },
];

type Step = 1 | 2 | 3;

interface Props {
  visible: boolean;
  colors:  FullThemeColors;
  onClose: () => void;
  onComplete: (frequency: WalkFrequency, length: WalkLength, conversationPrompts: boolean) => Promise<void> | void;
}

export function EveningWalkSetup({ visible, colors, onClose, onComplete }: Props) {
  const [step, setStep]           = useState<Step>(1);
  const [frequency, setFrequency] = useState<WalkFrequency | null>(null);
  const [length, setLength]       = useState<WalkLength | null>(null);
  const [starting, setStarting]   = useState(false);

  const S = makeStyles(colors);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) { setStep(1); setFrequency(null); setLength(null); setStarting(false); }
  }, [visible]);

  const handleStart = async (withPrompts: boolean) => {
    if (!frequency || !length || starting) return;
    setStarting(true);
    await onComplete(frequency, length, withPrompts);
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
            <Text style={[S.title, { color: colors.foreground }]}>How often would{"\n"}you like to walk together?</Text>
            <View style={{ gap: 10, marginTop: 22 }}>
              {FREQUENCIES.map(f => (
                <OptionRow
                  key={f.value}
                  colors={colors}
                  label={f.label}
                  sub={f.sub}
                  badge={f.recommended ? "⭐ Recommended" : undefined}
                  selected={frequency === f.value}
                  onPress={() => { setFrequency(f.value); setTimeout(() => setStep(2), 150); }}
                />
              ))}
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={S.body}>
            <Text style={[S.title, { color: colors.foreground }]}>How long should{"\n"}your walks be?</Text>
            <View style={{ gap: 10, marginTop: 22 }}>
              {LENGTHS.map(l => (
                <OptionRow
                  key={l.value}
                  colors={colors}
                  label={l.label}
                  sub={l.sub}
                  selected={length === l.value}
                  onPress={() => { setLength(l.value); setTimeout(() => setStep(3), 150); }}
                />
              ))}
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={S.body}>
            <Text style={[S.title, { color: colors.foreground }]}>Want a conversation{"\n"}starter each walk?</Text>
            <Text style={[S.subCopy, { color: colors.mutedForeground }]}>A new question to talk through together, every time</Text>

            <Pressable
              disabled={starting}
              onPress={() => handleStart(true)}
              style={{ marginTop: 22, borderRadius: 18, overflow: "hidden" }}
            >
              <LinearGradient colors={[colors.primary, colors.purple]} style={S.startBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="chatbubble-ellipses" size={18} color="#fff" />
                <Text style={S.startBtnText}>{starting ? "Starting…" : "Yes, surprise us"}</Text>
              </LinearGradient>
            </Pressable>

            <Pressable
              disabled={starting}
              onPress={() => handleStart(false)}
              style={[S.skipBtn, { borderColor: colors.border + "50" }]}
            >
              <Text style={[S.skipBtnText, { color: colors.mutedForeground }]}>No thanks, just the walk</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}

function OptionRow({ colors, label, sub, badge, selected, onPress }: {
  colors: FullThemeColors; label: string; sub: string; badge?: string; selected: boolean; onPress: () => void;
}) {
  const S = makeStyles(colors);
  return (
    <Pressable
      onPress={onPress}
      style={[
        S.optionRow,
        { backgroundColor: selected ? colors.primary + "14" : colors.card, borderColor: selected ? colors.primary : colors.border + "40" },
      ]}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={[S.optionLabel, { color: selected ? colors.primary : colors.foreground }]}>{label}</Text>
          {badge && (
            <View style={[S.badge, { backgroundColor: colors.primary + "18" }]}>
              <Text style={[S.badgeText, { color: colors.primary }]}>{badge}</Text>
            </View>
          )}
        </View>
        <Text style={[S.optionSub, { color: colors.mutedForeground }]}>{sub}</Text>
      </View>
      <Ionicons name={selected ? "checkmark-circle" : "chevron-forward"} size={20} color={selected ? colors.primary : colors.mutedForeground} />
    </Pressable>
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
  subCopy: { fontSize: 13.5, fontWeight: "500", marginTop: 6 },

  optionRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1.5, borderRadius: 16, padding: 16,
  },
  optionLabel: { fontSize: 15, fontWeight: "800" },
  optionSub:   { fontSize: 12.5, fontWeight: "500", marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 10.5, fontWeight: "800" },

  startBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 18 },
  startBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },

  skipBtn: { marginTop: 12, borderWidth: 1.5, borderRadius: 18, paddingVertical: 16, alignItems: "center" },
  skipBtnText: { fontSize: 14, fontWeight: "700" },
});

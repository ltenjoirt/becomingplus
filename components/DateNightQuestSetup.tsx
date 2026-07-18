import React, { useEffect, useState } from "react";
import {
  Modal, Pressable, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";

// Date Night Quest's bespoke setup flow — no generic "What's the goal?" page.
// Three quick taps (frequency → budget → style) instead of a quantity picker,
// per the Grow Together redesign: intentional date nights, not an arbitrary
// counter to grind toward.

export type DateNightFrequency = "weekly" | "biweekly" | "monthly" | "custom";
export type DateNightBudget    = "$" | "$$" | "$$$" | "$$$$";
export type DateNightStyle     = "indoor" | "outdoor" | "surprise" | "mix";

const FREQUENCIES: { value: DateNightFrequency; label: string; sub: string; recommended?: boolean }[] = [
  { value: "weekly",   label: "Every Week",       sub: "A standing date, every single week",  recommended: true },
  { value: "biweekly", label: "Every Other Week", sub: "A relaxed, twice-a-month rhythm" },
  { value: "monthly",  label: "Monthly",          sub: "One intentional date a month" },
  { value: "custom",   label: "Custom Schedule",  sub: "You'll plan them as it fits" },
];

const BUDGETS: { value: DateNightBudget; label: string; sub: string }[] = [
  { value: "$",    label: "$",    sub: "Free & low-cost" },
  { value: "$$",   label: "$$",   sub: "Casual spending" },
  { value: "$$$",  label: "$$$",  sub: "A nicer night out" },
  { value: "$$$$", label: "$$$$", sub: "Go all out" },
];

const STYLES: { value: DateNightStyle; label: string; sub: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: "indoor",  label: "Indoor",      sub: "Cozy nights in",         icon: "home-outline" },
  { value: "outdoor",  label: "Outdoor",    sub: "Fresh air & adventure",  icon: "leaf-outline" },
  { value: "surprise", label: "Surprise Us", sub: "Let the app decide",    icon: "shuffle-outline" },
  { value: "mix",      label: "Mix Both",   sub: "Whatever fits the week", icon: "shapes-outline" },
];

type Step = 1 | 2 | 3;

interface Props {
  visible:  boolean;
  colors:   FullThemeColors;
  onClose:  () => void;
  onComplete: (frequency: DateNightFrequency, budget: DateNightBudget, style: DateNightStyle) => Promise<void> | void;
}

export function DateNightQuestSetup({ visible, colors, onClose, onComplete }: Props) {
  const [step, setStep]           = useState<Step>(1);
  const [frequency, setFrequency] = useState<DateNightFrequency | null>(null);
  const [budget, setBudget]       = useState<DateNightBudget | null>(null);
  const [style, setStyle]         = useState<DateNightStyle | null>(null);
  const [starting, setStarting]   = useState(false);

  const S = makeStyles(colors);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) { setStep(1); setFrequency(null); setBudget(null); setStyle(null); setStarting(false); }
  }, [visible]);

  const handleStart = async () => {
    if (!frequency || !budget || !style || starting) return;
    setStarting(true);
    await onComplete(frequency, budget, style);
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
            <Text style={[S.title, { color: colors.foreground }]}>How often would you like{"\n"}intentional date nights?</Text>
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
            <Text style={[S.title, { color: colors.foreground }]}>What's a comfortable{"\n"}budget per date?</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 22 }}>
              {BUDGETS.map(b => (
                <Pressable
                  key={b.value}
                  onPress={() => { setBudget(b.value); setTimeout(() => setStep(3), 150); }}
                  style={[
                    S.budgetTile,
                    {
                      backgroundColor: budget === b.value ? colors.primary + "18" : colors.card,
                      borderColor: budget === b.value ? colors.primary : colors.border + "40",
                    },
                  ]}
                >
                  <Text style={[S.budgetLabel, { color: budget === b.value ? colors.primary : colors.foreground }]}>{b.label}</Text>
                  <Text style={[S.budgetSub, { color: colors.mutedForeground }]}>{b.sub}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={S.body}>
            <Text style={[S.title, { color: colors.foreground }]}>What style of date{"\n"}do you both prefer?</Text>
            <View style={{ gap: 10, marginTop: 22 }}>
              {STYLES.map(s => (
                <OptionRow
                  key={s.value}
                  colors={colors}
                  icon={s.icon}
                  label={s.label}
                  sub={s.sub}
                  selected={style === s.value}
                  onPress={() => setStyle(s.value)}
                />
              ))}
            </View>

            <Pressable
              disabled={!style || starting}
              onPress={handleStart}
              style={{ marginTop: 28, borderRadius: 18, overflow: "hidden", opacity: style ? 1 : 0.5 }}
            >
              <LinearGradient colors={[colors.primary, colors.purple]} style={S.startBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="heart" size={18} color="#fff" />
                <Text style={S.startBtnText}>{starting ? "Starting…" : "Start Our Date Night Quest"}</Text>
              </LinearGradient>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}

function OptionRow({ colors, label, sub, badge, icon, selected, onPress }: {
  colors: FullThemeColors; label: string; sub: string; badge?: string;
  icon?: keyof typeof Ionicons.glyphMap; selected: boolean; onPress: () => void;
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
      {icon && (
        <View style={[S.optionIconTile, { backgroundColor: colors.primary + "18" }]}>
          <Ionicons name={icon} size={18} color={colors.primary} />
        </View>
      )}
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

  optionRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1.5, borderRadius: 16, padding: 16,
  },
  optionIconTile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  optionLabel: { fontSize: 15, fontWeight: "800" },
  optionSub:   { fontSize: 12.5, fontWeight: "500", marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 10.5, fontWeight: "800" },

  budgetTile: { flex: 1, borderWidth: 1.5, borderRadius: 16, paddingVertical: 18, alignItems: "center", gap: 4 },
  budgetLabel: { fontSize: 20, fontWeight: "900" },
  budgetSub:   { fontSize: 11, fontWeight: "600", textAlign: "center" },

  startBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 18 },
  startBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },
});

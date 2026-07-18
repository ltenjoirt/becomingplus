import React, { useEffect, useState } from "react";
import {
  Modal, Pressable, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { useDevotional, BibleTranslation } from "../context/DevotionalContext";

// Daily Devotional's bespoke setup flow — a single question (translation),
// asked only the first time ever (it's a persisted per-device preference,
// not tied to any one journey). Picking it immediately creates the journey
// and the caller navigates straight into today's reading — no success/
// welcome screen and no artificial delay between "start" and "Day 1."

const TRANSLATIONS: { value: BibleTranslation; label: string; sub: string }[] = [
  { value: "NIV", label: "NIV",  sub: "New International Version — clear & modern" },
  { value: "ESV", label: "ESV",  sub: "English Standard Version — precise & literary" },
  { value: "KJV", label: "KJV",  sub: "King James Version — timeless & traditional" },
  { value: "NLT", label: "NLT",  sub: "New Living Translation — easy & conversational" },
];

interface Props {
  visible:    boolean;
  colors:     FullThemeColors;
  onClose:    () => void;
  onComplete: (translation: BibleTranslation) => Promise<void> | void;
  onFinished: () => void;
}

export function DailyDevotionalSetup({ visible, colors, onClose, onComplete, onFinished }: Props) {
  const { translation: savedTranslation, translationChosen } = useDevotional();
  const [translation, setTranslation] = useState<BibleTranslation | null>(null);
  const [starting, setStarting] = useState(false);

  const S = makeStyles(colors);
  const insets = useSafeAreaInsets();

  const handleStart = async (t: BibleTranslation) => {
    if (starting) return;
    setStarting(true);
    setTranslation(t);
    await onComplete(t);
    onFinished();
  };

  useEffect(() => {
    if (!visible) return;
    setStarting(false);
    if (translationChosen) {
      // Already chosen before — skip the picker entirely, this journey just
      // starts immediately using the saved preference.
      handleStart(savedTranslation);
    } else {
      setTranslation(null);
    }
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={S.nav}>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
            <Ionicons name="close" size={22} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={S.body}>
          <Text style={[S.title, { color: colors.foreground }]}>Which Bible translation{"\n"}do you prefer?</Text>
          <View style={{ gap: 10, marginTop: 22 }}>
            {TRANSLATIONS.map(t => (
              <OptionRow
                key={t.value}
                colors={colors}
                label={t.label}
                sub={t.sub}
                selected={translation === t.value}
                onPress={() => handleStart(t.value)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function OptionRow({ colors, label, sub, icon, selected, onPress }: {
  colors: FullThemeColors; label: string; sub: string;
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
        <Text style={[S.optionLabel, { color: selected ? colors.primary : colors.foreground }]}>{label}</Text>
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

  body: { paddingHorizontal: 24, paddingTop: 12 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, lineHeight: 29 },

  optionRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1.5, borderRadius: 16, padding: 16,
  },
  optionIconTile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  optionLabel: { fontSize: 15, fontWeight: "800" },
  optionSub:   { fontSize: 12.5, fontWeight: "500", marginTop: 2 },
});

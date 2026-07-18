import React, { useEffect, useState } from "react";
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { MARRIAGE_TOPICS, MarriageTopic } from "../lib/marriageJourneyService";

// Marriage Journey's setup flow — a single question (which topic?). Picking
// one immediately creates the journey and the caller navigates straight into
// Day 1 — no success/welcome screen and no artificial delay between "start"
// and "Day 1," same pattern as DailyDevotionalSetup.

interface Props {
  visible:    boolean;
  colors:     FullThemeColors;
  onClose:    () => void;
  onComplete: (topic: MarriageTopic) => Promise<void> | void;
  onFinished: () => void;
}

export function MarriageJourneySetup({ visible, colors, onClose, onComplete, onFinished }: Props) {
  const [topic, setTopic]   = useState<MarriageTopic | null>(null);
  const [starting, setStarting] = useState(false);

  const S = makeStyles(colors);
  const insets = useSafeAreaInsets();

  const handleStart = async (t: MarriageTopic) => {
    if (starting) return;
    setStarting(true);
    setTopic(t);
    await onComplete(t);
    onFinished();
  };

  useEffect(() => {
    if (!visible) return;
    setStarting(false);
    setTopic(null);
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={S.nav}>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
            <Ionicons name="close" size={22} color={colors.foreground} />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.body}>
          <Text style={[S.title, { color: colors.foreground }]}>Which relationship topic{"\n"}do you want to grow in?</Text>
          <View style={{ gap: 10, marginTop: 22 }}>
            {MARRIAGE_TOPICS.map(t => (
              <OptionRow
                key={t.id}
                colors={colors}
                icon={t.icon as any}
                label={t.label}
                sub={t.description}
                selected={topic === t.id}
                onPress={() => handleStart(t.id)}
              />
            ))}
          </View>
        </ScrollView>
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

  body: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, lineHeight: 29 },

  optionRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1.5, borderRadius: 16, padding: 16,
  },
  optionIconTile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  optionLabel: { fontSize: 15, fontWeight: "800" },
  optionSub:   { fontSize: 12.5, fontWeight: "500", marginTop: 2 },
});

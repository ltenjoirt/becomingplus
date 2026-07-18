import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { generateHomeProjectPlan, HomeProjectPlan } from "../lib/claudeService";

// Home Project's guided AI planning flow — replaces the old manual-checklist
// setup. Step 1: pick a suggested project or type a custom one. Step 2: AI
// builds the full phased roadmap automatically (see lib/claudeService).

const SUGGESTED_PROJECTS = [
  { label: "Build a garden",          icon: "leaf-outline" },
  { label: "Paint the bedroom",       icon: "color-palette-outline" },
  { label: "Organize the garage",     icon: "file-tray-stacked-outline" },
  { label: "Remodel the bathroom",    icon: "water-outline" },
  { label: "Install shelves",         icon: "albums-outline" },
  { label: "Deep clean the house",    icon: "sparkles-outline" },
  { label: "Build a patio",           icon: "sunny-outline" },
  { label: "Set up the nursery",      icon: "happy-outline" },
  { label: "Decorate the living room", icon: "home-outline" },
  { label: "Create a home office",    icon: "laptop-outline" },
];

type Step = "pick" | "generating" | "error";

interface Props {
  visible: boolean;
  colors:  FullThemeColors;
  onClose: () => void;
  onComplete: (projectName: string, plan: HomeProjectPlan) => Promise<void> | void;
}

export function HomeProjectPlanner({ visible, colors, onClose, onComplete }: Props) {
  const [step, setStep]           = useState<Step>("pick");
  const [customText, setCustomText] = useState("");
  const [projectName, setProjectName] = useState("");
  const S = makeStyles(colors);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) { setStep("pick"); setCustomText(""); setProjectName(""); }
  }, [visible]);

  const spinValue = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (step === "generating") {
      spinValue.setValue(0);
      Animated.loop(Animated.timing(spinValue, { toValue: 1, duration: 1400, useNativeDriver: true })).start();
    }
  }, [step]);
  const spin = spinValue.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  const startPlanning = async (name: string) => {
    setProjectName(name);
    setStep("generating");
    try {
      const plan = await generateHomeProjectPlan(name);
      if (plan.phases.length === 0) throw new Error("empty plan");
      await onComplete(name, plan);
    } catch {
      setStep("error");
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        {step === "pick" && (
          <>
            <View style={S.nav}>
              <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
                <Ionicons name="close" size={22} color={colors.foreground} />
              </Pressable>
              <View style={S.navBtn} />
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={S.body} keyboardShouldPersistTaps="handled">
                <Text style={[S.title, { color: colors.foreground }]}>What do you want to{"\n"}work on together?</Text>
                <Text style={[S.subCopy, { color: colors.mutedForeground }]}>
                  Pick a project or type your own — AI will build the full plan
                </Text>

                <View style={{ gap: 10, marginTop: 20 }}>
                  {SUGGESTED_PROJECTS.map(p => (
                    <Pressable
                      key={p.label}
                      onPress={() => startPlanning(p.label)}
                      style={[S.optionRow, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}
                    >
                      <View style={[S.iconTile, { backgroundColor: colors.primary + "16" }]}>
                        <Ionicons name={p.icon as any} size={19} color={colors.primary} />
                      </View>
                      <Text style={[S.optionLabel, { flex: 1, color: colors.foreground }]}>{p.label}</Text>
                      <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
                    </Pressable>
                  ))}
                </View>

                <Text style={[S.orLabel, { color: colors.mutedForeground }]}>OR</Text>

                <View style={[S.customRow, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                  <TextInput
                    style={[S.customInput, { color: colors.foreground }]}
                    placeholder="Type your own project…"
                    placeholderTextColor={colors.mutedForeground}
                    value={customText}
                    onChangeText={setCustomText}
                    returnKeyType="done"
                    onSubmitEditing={() => customText.trim() && startPlanning(customText.trim())}
                  />
                  <Pressable
                    disabled={!customText.trim()}
                    onPress={() => startPlanning(customText.trim())}
                    style={[S.customGo, { opacity: customText.trim() ? 1 : 0.35 }]}
                  >
                    <LinearGradient colors={[colors.primary, colors.purple]} style={S.customGoGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                      <Ionicons name="arrow-forward" size={18} color="#fff" />
                    </LinearGradient>
                  </Pressable>
                </View>
              </ScrollView>
            </KeyboardAvoidingView>
          </>
        )}

        {step === "generating" && (
          <View style={[S.body, { flex: 1, alignItems: "center", justifyContent: "center", gap: 18 }]}>
            <Animated.View style={{ transform: [{ rotate: spin }] }}>
              <Ionicons name="construct" size={44} color={colors.primary} />
            </Animated.View>
            <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Building your{"\n"}project roadmap</Text>
            <Text style={[S.subCopy, { color: colors.mutedForeground, textAlign: "center" }]}>
              Personalizing steps, budget, and a shopping list for "{projectName}"
            </Text>
            <ActivityIndicator color={colors.primary} style={{ marginTop: 4 }} />
          </View>
        )}

        {step === "error" && (
          <View style={[S.body, { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }]}>
            <Ionicons name="alert-circle-outline" size={44} color={colors.mutedForeground} />
            <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Couldn't build{"\n"}the roadmap</Text>
            <Text style={[S.subCopy, { color: colors.mutedForeground, textAlign: "center" }]}>Let's give it another try</Text>
            <Pressable onPress={() => startPlanning(projectName)} style={{ marginTop: 10, borderRadius: 18, overflow: "hidden" }}>
              <LinearGradient colors={[colors.primary, colors.purple]} style={S.retryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="refresh" size={18} color="#fff" />
                <Text style={S.retryBtnText}>Try Again</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => setStep("pick")} style={{ marginTop: 4 }}>
              <Text style={{ fontSize: 13.5, fontWeight: "700", color: colors.mutedForeground }}>Choose a different project</Text>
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

  body: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, lineHeight: 29 },
  subCopy: { fontSize: 13.5, fontWeight: "500", marginTop: 6, lineHeight: 19 },

  optionRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1.5, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 14,
  },
  iconTile: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  optionLabel: { fontSize: 15, fontWeight: "700" },

  orLabel: { textAlign: "center", fontSize: 11.5, fontWeight: "800", letterSpacing: 1, marginTop: 18, marginBottom: 12 },

  customRow: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderWidth: 1.5, borderRadius: 16, paddingLeft: 16, paddingRight: 6, paddingVertical: 6,
  },
  customInput: { flex: 1, fontSize: 15, fontWeight: "600", paddingVertical: 8 },
  customGo: { borderRadius: 12, overflow: "hidden" },
  customGoGrad: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },

  retryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 16, paddingHorizontal: 28 },
  retryBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

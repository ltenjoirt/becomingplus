import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";

// ── Photo Prompt — capture placeholder (Phase 4A) ─────────────────────────────
// The Take Photo / Choose From Library buttons on the Photo Prompt entry screen
// navigate here for now. The camera and gallery picker are built in Phase 4B;
// this screen only confirms the routing works and carries the active session id
// + chosen mode forward, without capturing, uploading, or submitting anything.
// ──────────────────────────────────────────────────────────────────────────────

export default function PhotoPromptCaptureScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { mode } = useLocalSearchParams<{ mode?: string; sessionId?: string }>();
  const isCamera = mode === "camera";

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]}>{isCamera ? "Take Photo" : "Choose From Library"}</Text>
        <View style={{ width: 40 }} />
      </View>
      <View style={S.center}>
        <Ionicons name={isCamera ? "camera-outline" : "images-outline"} size={48} color={colors.mutedForeground} />
        <Text style={[S.title, { color: colors.foreground }]}>{isCamera ? "Camera" : "Photo library"} coming soon</Text>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>
          Capturing and submitting your photo is added in Phase 4B — nothing was taken or sent.
        </Text>
        <Pressable style={S.back} onPress={() => router.back()}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: "#EC4899" }}>Back to Photo Prompt</Text>
        </Pressable>
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#88888840" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, paddingHorizontal: 32 },
  title: { fontSize: 19, fontWeight: "800", textAlign: "center" },
  sub: { fontSize: 14, fontWeight: "500", lineHeight: 21, textAlign: "center" },
  back: { marginTop: 8, paddingVertical: 12, paddingHorizontal: 20 },
});

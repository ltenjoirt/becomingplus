import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { DevScreenPicker } from "./DevScreenPicker";
import { DevTestingSection } from "./DevTestingSection";

// ─────────────────────────────────────────────────────────────────────────────
// Development Menu — Phase 2.
//
// A themed bottom sheet: title, "Development Only" badge, close button, and the
// "Go To Screen" picker. Rendered only by the __DEV__-gated DevToolsProvider.
// ─────────────────────────────────────────────────────────────────────────────

export function DevMenuSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"screens" | "testing">("screens");

  // Belt-and-suspenders (the provider is already __DEV__-gated); after hooks so
  // hook order stays unconditional.
  if (!__DEV__) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: colors.background, borderColor: colors.border, paddingBottom: insets.bottom + 12 },
          ]}
          onPress={() => {}}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <View style={styles.headerRow}>
            <View style={styles.titleWrap}>
              <Text style={[styles.title, { color: colors.foreground }]}>Development Menu</Text>
              <View style={[styles.badge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>Development Only</Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close development menu"
              style={[styles.closeBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Ionicons name="close" size={20} color={colors.foreground} />
            </Pressable>
          </View>

          {/* Screens ↔ Testing toggle */}
          <View style={[styles.tabs, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {(["screens", "testing"] as const).map(t => (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                accessibilityRole="button"
                accessibilityState={{ selected: tab === t }}
                style={[styles.tab, tab === t && { backgroundColor: colors.foreground }]}
              >
                <Text style={[styles.tabText, { color: tab === t ? colors.background : colors.mutedForeground }]}>
                  {t === "screens" ? "Go To Screen" : "Testing"}
                </Text>
              </Pressable>
            ))}
          </View>

          {tab === "screens"
            ? <DevScreenPicker onClose={onClose} />
            : <DevTestingSection onClose={onClose} />}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    height: "88%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 10, opacity: 0.6 },
  tabs: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, marginTop: 14, marginBottom: 6 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 9 },
  tabText: { fontSize: 13.5, fontWeight: "800" },
  headerRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  titleWrap: { flex: 1, gap: 8 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  badge: { alignSelf: "flex-start", borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6 },
  closeBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth },
});

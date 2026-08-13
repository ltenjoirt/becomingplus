import React from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useTheme } from "../../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// Development data viewer.
//
// Inspecting state used to mean an Alert containing a stringified object, which
// is unreadable past about four fields and cannot be scrolled or copied. This
// shows the same data as labelled rows: a value per line, missing values called
// out as missing rather than rendered as "undefined".
//
// Read-only by construction — it receives already-built rows and has no way to
// write anything back.
// ─────────────────────────────────────────────────────────────────────────────

export type DevDataRow = {
  label: string;
  /** `null` renders as a muted "not set", which is itself useful information. */
  value: string | null;
};

export type DevDataView = {
  title: string;
  rows: DevDataRow[];
  /** Optional free text under the rows, e.g. a caveat about where data lives. */
  footnote?: string;
};

export function DevDataModal({ view, onClose }: { view: DevDataView | null; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = React.useState(false);

  if (!__DEV__) return null;

  const copy = async () => {
    if (!view) return;
    const text = [
      view.title, "",
      ...view.rows.map(r => `${r.label}: ${r.value ?? "(not set)"}`),
    ].join("\n");
    await Clipboard.setStringAsync(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <Modal visible={!!view} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, {
            backgroundColor: colors.background, borderColor: colors.border,
            paddingBottom: insets.bottom + 12,
          }]}
          onPress={() => {}}
        >
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
              {view?.title ?? ""}
            </Text>
            <Pressable onPress={copy} hitSlop={10} accessibilityRole="button"
              accessibilityLabel="Copy to clipboard"
              style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons name={copied ? "checkmark" : "copy-outline"} size={16} color={colors.foreground} />
            </Pressable>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button"
              accessibilityLabel="Close"
              style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons name="close" size={18} color={colors.foreground} />
            </Pressable>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {(view?.rows ?? []).map((r, i) => (
              <View
                key={`${r.label}-${i}`}
                style={[styles.row, { borderColor: colors.border }]}
              >
                <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>{r.label}</Text>
                <Text
                  style={[
                    styles.rowValue,
                    { color: r.value == null ? colors.mutedForeground : colors.foreground },
                    r.value == null && styles.notSet,
                  ]}
                  selectable
                >
                  {r.value ?? "not set"}
                </Text>
              </View>
            ))}
            {!!view?.footnote && (
              <Text style={[styles.footnote, { color: colors.mutedForeground }]}>{view.footnote}</Text>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: {
    maxHeight: "82%", borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18, paddingTop: 16,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  title: { flex: 1, fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  iconBtn: {
    width: 34, height: 34, borderRadius: 12,
    alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth,
  },

  list: { flexGrow: 0 },
  row: { paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLabel: { fontSize: 10.5, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8 },
  rowValue: { fontSize: 14.5, lineHeight: 21, fontWeight: "500", marginTop: 4 },
  notSet: { fontStyle: "italic" },

  footnote: { fontSize: 12, lineHeight: 18, marginTop: 16, marginBottom: 8 },
});

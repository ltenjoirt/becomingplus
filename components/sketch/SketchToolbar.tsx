import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import type { SketchTool } from "./SketchCanvas";

// ── SketchToolbar — Artist drawing tools (Phase 4) ────────────────────────────
// Pen · Eraser · Undo · Clear · brush-size selector · small color palette.
// Freehand only — no text, shapes, stickers, or image upload.
// ──────────────────────────────────────────────────────────────────────────────

export const SKETCH_COLORS = ["#1E1E1E", "#EF4444", "#F59E0B", "#22C55E", "#3B82F6", "#8B5CF6"];
export const SKETCH_SIZES = [4, 10, 20];

export function SketchToolbar({
  color, setColor, size, setSize, tool, setTool, onUndo, onClear, canUndo, accent,
}: {
  color: string; setColor: (c: string) => void;
  size: number; setSize: (s: number) => void;
  tool: SketchTool; setTool: (t: SketchTool) => void;
  onUndo: () => void; onClear: () => void; canUndo: boolean; accent: string;
}) {
  const { colors } = useTheme();

  return (
    <View style={[S.wrap, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
      {/* Colors */}
      <View style={S.rowScroll}>
        {SKETCH_COLORS.map(c => {
          const on = tool === "pen" && color === c;
          return (
            <Pressable key={c} onPress={() => { setColor(c); setTool("pen"); }} accessibilityRole="button" accessibilityLabel={`Color ${c}`}
              style={[S.swatch, { backgroundColor: c, borderColor: on ? colors.foreground : "transparent", transform: [{ scale: on ? 1.15 : 1 }] }]} />
          );
        })}
      </View>

      <View style={[S.divider, { backgroundColor: colors.border + "50" }]} />

      {/* Size + tools */}
      <View style={S.toolsRow}>
        {SKETCH_SIZES.map(s => {
          const on = size === s;
          return (
            <Pressable key={s} onPress={() => setSize(s)} accessibilityRole="button" accessibilityLabel={`Brush size ${s}`}
              style={[S.sizeBtn, { backgroundColor: on ? accent + "1A" : "transparent", borderColor: on ? accent : colors.border + "60" }]}>
              <View style={{ width: s + 4, height: s + 4, borderRadius: (s + 4) / 2, backgroundColor: colors.foreground }} />
            </Pressable>
          );
        })}
        <View style={{ flex: 1 }} />
        <ToolBtn icon={tool === "eraser" ? "brush" : "backspace-outline"} active={tool === "eraser"} accent={accent} colors={colors}
          label={tool === "eraser" ? "Pen" : "Eraser"} onPress={() => setTool(tool === "eraser" ? "pen" : "eraser")} />
        <ToolBtn icon="arrow-undo-outline" disabled={!canUndo} accent={accent} colors={colors} label="Undo" onPress={onUndo} />
        <ToolBtn icon="trash-outline" accent={accent} colors={colors} label="Clear" danger onPress={onClear} />
      </View>
    </View>
  );
}

function ToolBtn({ icon, onPress, active, disabled, danger, accent, colors, label }: {
  icon: keyof typeof Ionicons.glyphMap; onPress: () => void; active?: boolean; disabled?: boolean; danger?: boolean; accent: string; colors: any; label: string;
}) {
  const tint = danger ? "#E1607E" : active ? accent : colors.foreground;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      style={[S.toolBtn, { backgroundColor: active ? accent + "1A" : colors.background, borderColor: active ? accent : colors.border + "60", opacity: disabled ? 0.4 : 1 }]}>
      <Ionicons name={icon} size={19} color={tint} />
    </Pressable>
  );
}

const S = StyleSheet.create({
  wrap: { borderRadius: 18, borderWidth: 1, padding: 12, gap: 10 },
  rowScroll: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 2.5 },
  divider: { height: StyleSheet.hairlineWidth },
  toolsRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sizeBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  toolBtn: { width: 42, height: 42, borderRadius: 13, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});

export default SketchToolbar;

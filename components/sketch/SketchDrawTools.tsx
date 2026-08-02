import React, { useRef, useState } from "react";
import { ActivityIndicator, LayoutAnimation, PanResponder, Platform, Pressable, StyleSheet, Text, UIManager, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import type { SketchTool } from "./SketchCanvas";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ── SketchDrawTools — the artist's bottom drawing toolbar (premium redesign) ───
// Inspired by a clean iOS drawing UI, adapted to Us+: a rounded themed card with
// undo · redo · eraser · brush, a Done Drawing button, a continuous brush-size
// slider, and a color row (pinned favorites + a full rainbow spectrum). All
// CHROME (surfaces, borders, text, icons, active states) comes from theme tokens;
// the only literal colors are the drawing PALETTE itself (swatches + spectrum),
// which is content the artist paints with, not UI theming.
// ──────────────────────────────────────────────────────────────────────────────

export const SKETCH_MIN_SIZE = 3;
export const SKETCH_MAX_SIZE = 42;

// Pinned favorite colors — a balanced starter palette (drawing content).
export const SKETCH_FAVORITES = ["#1E1E1E", "#FFFFFF", "#EF4444", "#F59E0B", "#22C55E", "#3B82F6", "#8B5CF6", "#EC4899"];

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

// A minimal, dependency-free horizontal slider (PanResponder). `t` is 0..1.
function Track({ t, onSeek, children, height = 40 }: { t: number; onSeek: (t: number) => void; children: React.ReactNode; height?: number }) {
  const wRef = useRef(0);
  const seek = (x: number) => { const w = wRef.current; if (w > 0) onSeek(Math.max(0, Math.min(1, x / w))); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: e => seek(e.nativeEvent.locationX),
    onPanResponderMove: e => seek(e.nativeEvent.locationX),
  })).current;
  return (
    <View style={{ height, justifyContent: "center" }} onLayout={e => { wRef.current = e.nativeEvent.layout.width; }} {...pan.panHandlers}>
      {children}
    </View>
  );
}

export function SketchDrawTools({
  color, setColor, size, setSize, tool, setTool,
  onUndo, onRedo, canUndo, canRedo, onDone, doneLabel = "Done Drawing", doneLoading, disabled,
  allowEraser = true,
}: {
  color: string; setColor: (c: string) => void;
  size: number; setSize: (s: number) => void;
  tool: SketchTool; setTool: (t: SketchTool) => void;
  onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean;
  onDone: () => void; doneLabel?: string; doneLoading?: boolean; disabled?: boolean;
  allowEraser?: boolean;
}) {
  const { colors } = useTheme();
  const accent = colors.primary;
  const [hue, setHue] = useState(280); // spectrum position; drives custom colors
  const [expanded, setExpanded] = useState(false); // contextual size + color controls

  const sizeT = (size - SKETCH_MIN_SIZE) / (SKETCH_MAX_SIZE - SKETCH_MIN_SIZE);
  const dim = disabled ? 0.4 : 1;
  const dotSize = Math.max(10, Math.min(26, size + 6));

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.create(180, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
    setExpanded(e => !e);
    setTool("pen");
  };

  return (
    <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "60", opacity: dim }]} pointerEvents={disabled ? "none" : "auto"}>
      {/* Minimal floating row — undo · redo · eraser · color/brush dot · Done */}
      <View style={S.row}>
        <IconBtn icon="arrow-undo" label="Undo" onPress={onUndo} disabled={!canUndo} colors={colors} accent={accent} />
        <IconBtn icon="arrow-redo" label="Redo" onPress={onRedo} disabled={!canRedo} colors={colors} accent={accent} />
        {allowEraser && (
          <IconBtn icon="backspace-outline" label="Eraser" onPress={() => setTool(tool === "eraser" ? "pen" : "eraser")} active={tool === "eraser"} colors={colors} accent={accent} />
        )}
        {/* The color/brush dot: shows the current color, opens the contextual controls. */}
        <Pressable onPress={toggle} hitSlop={8} accessibilityRole="button" accessibilityLabel="Brush and color"
          accessibilityState={{ expanded, selected: tool === "pen" }}
          style={[S.dotBtn, { borderColor: expanded ? accent : colors.border + "80" }]}>
          <View style={{ width: dotSize, height: dotSize, borderRadius: dotSize / 2, backgroundColor: tool === "eraser" ? colors.surface : color, borderWidth: tool === "eraser" ? 1 : 0, borderColor: colors.border }} />
        </Pressable>

        <View style={{ flex: 1 }} />

        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={doneLabel} style={S.doneWrap}>
          <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.done}>
            {doneLoading ? <ActivityIndicator color={colors.onBrand} /> : <Text style={[S.doneTxt, { color: colors.onBrand }]}>{doneLabel}</Text>}
          </LinearGradient>
        </Pressable>
      </View>

      {/* Contextual controls — revealed only when the dot is tapped. */}
      {expanded && (
        <View style={S.panel}>
          {/* Brush size slider */}
          <View style={S.sliderRow}>
            <Ionicons name="remove" size={18} color={colors.mutedForeground} />
            <View style={{ flex: 1 }}>
              <Track t={sizeT} onSeek={t => setSize(Math.round(SKETCH_MIN_SIZE + t * (SKETCH_MAX_SIZE - SKETCH_MIN_SIZE)))}>
                <View style={[S.sliderTrack, { backgroundColor: colors.border + "80" }]} />
                <View style={[S.sliderFill, { width: `${sizeT * 100}%`, backgroundColor: accent }]} />
                <View style={[S.knob, { left: `${sizeT * 100}%`, backgroundColor: colors.card, borderColor: accent }]}>
                  <View style={{ width: Math.max(4, Math.min(16, size)), height: Math.max(4, Math.min(16, size)), borderRadius: 8, backgroundColor: accent }} />
                </View>
              </Track>
            </View>
            <Ionicons name="add" size={18} color={colors.mutedForeground} />
          </View>

          {/* Pinned favorites — fast selection */}
          <View style={S.favRow}>
            {SKETCH_FAVORITES.map(c => {
              const on = tool === "pen" && color.toLowerCase() === c.toLowerCase();
              return (
                <Pressable key={c} onPress={() => { setColor(c); setTool("pen"); }} accessibilityRole="button" accessibilityLabel={`Color ${c}`}
                  style={[S.swatch, { backgroundColor: c, borderColor: on ? colors.foreground : colors.border + "80", transform: [{ scale: on ? 1.18 : 1 }] }]} />
              );
            })}
          </View>

          {/* Full color spectrum */}
          <View style={S.sliderRow}>
            <Ionicons name="color-palette-outline" size={18} color={colors.mutedForeground} />
            <View style={{ flex: 1 }}>
              <Track t={hue / 360} height={32} onSeek={t => { const h = t * 360; setHue(h); setColor(hslToHex(h, 0.9, 0.55)); setTool("pen"); }}>
                <LinearGradient
                  colors={["#FF0000", "#FFFF00", "#00FF00", "#00FFFF", "#0000FF", "#FF00FF", "#FF0000"]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={S.spectrum}
                />
                <View style={[S.spectrumKnob, { left: `${(hue / 360) * 100}%`, backgroundColor: hslToHex(hue, 0.9, 0.55), borderColor: colors.card }]} />
              </Track>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

function IconBtn({ icon, label, onPress, disabled, active, colors, accent }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; disabled?: boolean; active?: boolean; colors: FullThemeColors; accent: string;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected: active }}
      style={[S.iconBtn, { backgroundColor: active ? accent + "1A" : "transparent", borderColor: active ? accent : "transparent" }]}>
      <Ionicons name={icon} size={22} color={disabled ? colors.mutedForeground + "70" : active ? accent : colors.foreground} />
    </Pressable>
  );
}

const S = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  dotBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginLeft: 2 },
  panel: { gap: 12, paddingTop: 2 },
  doneWrap: { borderRadius: 14, overflow: "hidden" },
  done: { paddingHorizontal: 18, paddingVertical: 11, alignItems: "center", justifyContent: "center" },
  doneTxt: { fontSize: 14.5, fontWeight: "800" },

  sliderRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  sliderTrack: { height: 6, borderRadius: 3, width: "100%" },
  sliderFill: { position: "absolute", left: 0, height: 6, borderRadius: 3 },
  knob: { position: "absolute", marginLeft: -13, width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: "center", justifyContent: "center" },

  favRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 2 },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 2 },

  spectrum: { height: 14, borderRadius: 7, width: "100%" },
  spectrumKnob: { position: "absolute", marginLeft: -12, width: 24, height: 24, borderRadius: 12, borderWidth: 3 },
});

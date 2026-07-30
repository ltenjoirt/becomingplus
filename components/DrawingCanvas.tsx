import React, { useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, PanResponder, Pressable, StyleSheet, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { DrawingBoard, PALETTE, SIZES, CANVAS_BG, BoardPoint } from "./useDrawingBoard";

// ── DrawingCanvas ─────────────────────────────────────────────────────────────
// A simple, playful finger-drawing canvas. It renders/edits the strokes owned by
// a DrawingBoard (so undo/redo/erase history lives above it and survives leaving
// and returning to the canvas). Strokes render with react-native-svg on a fixed
// light "paper"; committed strokes are one memoized layer and the in-progress
// stroke is separate, so a touch-move re-renders only the live path (no
// whole-screen re-render, no storage writes). Coordinates are normalized 0..1 so
// strokes stay positioned across iPhone sizes. Pen draws; the eraser removes
// whole strokes its path crosses. Nothing here submits, uploads, or persists.
// ──────────────────────────────────────────────────────────────────────────────

const ERASE_RADIUS = 22; // px — sensible touch radius; won't hit distant strokes

function toPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y} L ${pts[0].x + 0.1} ${pts[0].y}`;
  return "M " + pts.map(p => `${p.x} ${p.y}`).join(" L ");
}

interface Props {
  board:  DrawingBoard;
  colors: FullThemeColors;
  onSize?: (w: number, h: number) => void; // reports canvas dimensions (Phase 3C draft metadata)
}

export function DrawingCanvas({ board, colors, onSize }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [currentPx, setCurrentPx] = useState<{ x: number; y: number }[]>([]);
  const [erasePreview, setErasePreview] = useState<Set<string>>(new Set());

  // PanResponder is created once; read live board/size through refs so it never
  // closes over stale tool/color/size or an old canvas size.
  const boardRef = useRef(board); boardRef.current = board;
  const sizeRef  = useRef(size);  sizeRef.current  = size;
  const erasedRef = useRef<Set<string>>(new Set());

  const hitStrokesAt = (ex: number, ey: number): string[] => {
    const { w, h } = sizeRef.current;
    if (w === 0) return [];
    const hits: string[] = [];
    for (const s of boardRef.current.strokes) {
      if (erasedRef.current.has(s.id)) continue;
      for (const p of s.points) {
        const dx = p.x * w - ex, dy = p.y * h - ey;
        if (dx * dx + dy * dy <= ERASE_RADIUS * ERASE_RADIUS) { hits.push(s.id); break; }
      }
    }
    return hits;
  };

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false, // never yield mid-stroke → no parent scroll
    onPanResponderGrant: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent;
      if (boardRef.current.tool === "eraser") {
        erasedRef.current = new Set(hitStrokesAt(x, y));
        setErasePreview(new Set(erasedRef.current));
      } else {
        setCurrentPx([{ x, y }]);
      }
    },
    onPanResponderMove: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent;
      if (boardRef.current.tool === "eraser") {
        const hits = hitStrokesAt(x, y);
        if (hits.length) { hits.forEach(id => erasedRef.current.add(id)); setErasePreview(new Set(erasedRef.current)); }
      } else {
        setCurrentPx(prev => [...prev, { x, y }]);
      }
    },
    onPanResponderRelease: () => {
      const b = boardRef.current; const { w, h } = sizeRef.current;
      if (b.tool === "eraser") {
        const ids = [...erasedRef.current]; erasedRef.current = new Set(); setErasePreview(new Set());
        b.eraseStrokes(ids);
      } else {
        setCurrentPx(px => {
          if (px.length && w > 0) {
            const pts: BoardPoint[] = px.map((p, i) => ({ x: p.x / w, y: p.y / h, seq: i, t: Date.now() }));
            b.commitStroke(pts);
          }
          return [];
        });
      }
    },
    onPanResponderTerminate: () => { setCurrentPx([]); erasedRef.current = new Set(); setErasePreview(new Set()); },
  }), []);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width), h = Math.round(e.nativeEvent.layout.height);
    setSize({ w, h });
    onSize?.(w, h);
  };

  const committed = useMemo(() => {
    const { w, h } = size;
    if (w === 0) return null;
    return board.strokes.filter(s => !erasePreview.has(s.id)).map(s => (
      <Path key={s.id} d={toPath(s.points.map(p => ({ x: p.x * w, y: p.y * h })))}
        stroke={s.color} strokeWidth={s.size} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    ));
  }, [board.strokes, erasePreview, size]);

  const tint = colors.primary;

  return (
    <View style={S.wrap}>
      <View style={[S.paper, { borderColor: colors.border + "60" }]} onLayout={onLayout} {...pan.panHandlers}>
        {size.w > 0 && (
          <Svg width={size.w} height={size.h}>
            <Rect x={0} y={0} width={size.w} height={size.h} fill={CANVAS_BG} />
            {committed}
            {currentPx.length > 0 && (
              <Path d={toPath(currentPx)} stroke={board.color} strokeWidth={board.size} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </Svg>
        )}
      </View>

      {/* Tools */}
      <View style={S.tools}>
        <View style={S.swatchRow}>
          {PALETTE.map(c => {
            const on = board.tool === "pen" && board.color === c;
            return (
              <Pressable key={c} onPress={() => board.setColor(c)} accessibilityRole="button" accessibilityLabel={`Color ${c}`} accessibilityState={{ selected: on }}
                style={[S.swatch, { backgroundColor: c, borderColor: on ? colors.foreground : "transparent" }, on && S.swatchOn]}>
                {on && <Ionicons name="checkmark" size={14} color="#fff" />}
              </Pressable>
            );
          })}
        </View>
        <View style={S.controlRow}>
          <View style={S.group}>
            {SIZES.map((sz, i) => (
              <Pressable key={sz} onPress={() => board.setSize(sz)} accessibilityRole="button" accessibilityLabel={`Brush size ${["small", "medium", "large"][i]}`} accessibilityState={{ selected: board.size === sz }}
                style={[S.iconBtn, { borderColor: board.size === sz ? tint : colors.border + "60", backgroundColor: board.size === sz ? tint + "18" : "transparent" }]}>
                <View style={{ width: sz + 3, height: sz + 3, borderRadius: (sz + 3) / 2, backgroundColor: colors.foreground }} />
              </Pressable>
            ))}
          </View>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => board.setTool("pen")} accessibilityRole="button" accessibilityLabel="Pen" accessibilityState={{ selected: board.tool === "pen" }}
            style={[S.iconBtn, { borderColor: board.tool === "pen" ? tint : colors.border + "60", backgroundColor: board.tool === "pen" ? tint + "18" : "transparent" }]}>
            <Ionicons name="brush-outline" size={19} color={board.tool === "pen" ? tint : colors.foreground} />
          </Pressable>
          <Pressable onPress={() => board.setTool("eraser")} accessibilityRole="button" accessibilityLabel="Eraser" accessibilityState={{ selected: board.tool === "eraser" }}
            style={[S.iconBtn, { borderColor: board.tool === "eraser" ? tint : colors.border + "60", backgroundColor: board.tool === "eraser" ? tint + "18" : "transparent" }]}>
            <Ionicons name="backspace-outline" size={19} color={board.tool === "eraser" ? tint : colors.foreground} />
          </Pressable>
          <Pressable onPress={board.undo} disabled={!board.canUndo} accessibilityRole="button" accessibilityLabel="Undo" style={S.iconBtn}>
            <Ionicons name="arrow-undo-outline" size={19} color={board.canUndo ? colors.foreground : colors.border} />
          </Pressable>
          <Pressable onPress={board.redo} disabled={!board.canRedo} accessibilityRole="button" accessibilityLabel="Redo" style={S.iconBtn}>
            <Ionicons name="arrow-redo-outline" size={19} color={board.canRedo ? colors.foreground : colors.border} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  wrap: { flex: 1, gap: 12 },
  paper: { flex: 1, borderRadius: 18, overflow: "hidden", borderWidth: 1, backgroundColor: CANVAS_BG },
  tools: { gap: 12 },
  swatchRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "center" },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  swatchOn: { transform: [{ scale: 1.1 }] },
  controlRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  group: { flexDirection: "row", gap: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 11, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});

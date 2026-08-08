import React, { useRef, useState } from "react";
import { PanResponder, StyleSheet, View, LayoutChangeEvent, GestureResponderEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import type { SGStroke, SGPoint } from "../../lib/sketchGuess";

// ── SketchCanvas — Sketch & Guess drawing surface (Phase 4) ───────────────────
// A brand-new freehand canvas built for Sketch & Guess (Draw Together's canvas
// is NOT reused or modified). Strokes are stored with NORMALIZED 0..1 points so
// they render identically on any screen size (essential for streaming to the
// Guesser in Phase 5). Pen adds a stroke; the eraser removes whole strokes it
// passes over. No text / shapes / images — freehand only.
// ──────────────────────────────────────────────────────────────────────────────

export type SketchTool = "pen" | "eraser";
const ERASE_RADIUS = 0.035;   // normalized hit radius for the stroke eraser

// Smooth the polyline into quadratic curves through the midpoints of each
// segment — turns the raw touch samples into fluid, natural-looking strokes.
function toPath(points: SGPoint[], w: number, h: number): string {
  if (!points.length) return "";
  const p = points.map(pt => ({ x: pt.x * w, y: pt.y * h }));
  if (p.length === 1) return `M ${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)} l 0.1 0`; // dot
  let d = `M ${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = ((p[i].x + p[i + 1].x) / 2).toFixed(1);
    const my = ((p[i].y + p[i + 1].y) / 2).toFixed(1);
    d += ` Q ${p[i].x.toFixed(1)} ${p[i].y.toFixed(1)} ${mx} ${my}`;
  }
  const last = p[p.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function near(stroke: SGStroke, x: number, y: number): boolean {
  return stroke.points.some(p => Math.hypot(p.x - x, p.y - y) < ERASE_RADIUS);
}

export function SketchCanvas({
  strokes, onChange, color, size, tool, disabled, background = "#FFFFFF", onLiveStroke, remoteLive,
}: {
  strokes: SGStroke[];
  onChange: (strokes: SGStroke[]) => void;   // committed change (add / erase)
  color: string;
  size: number;
  tool: SketchTool;
  disabled?: boolean;
  background?: string;
  onLiveStroke?: (stroke: SGStroke | null) => void; // mid-stroke streaming (Artist)
  remoteLive?: SGStroke | null;                       // the Artist's live stroke, streamed (Guesser)
}) {
  const [dims, setDims] = useState({ w: 1, h: 1 });
  const [live, setLive] = useState<SGStroke | null>(null);
  // Mirror of `live` so the gesture handlers can read/compute the current
  // in-progress stroke synchronously. This lets us call setLive + the parent
  // callbacks (onLiveStroke/onChange) directly from the event handler — NOT
  // from inside a setLive(prev => …) updater, which React runs during render
  // and which would fire a parent setState mid-render.
  const liveRef = useRef<SGStroke | null>(null);

  // Latest values for the PanResponder closures (created once).
  const ctx = useRef({ strokes, color, size, tool, dims, disabled });
  ctx.current = { strokes, color, size, tool, dims, disabled };

  const norm = (e: GestureResponderEvent): SGPoint => {
    const { w, h } = ctx.current.dims;
    const x = Math.min(1, Math.max(0, e.nativeEvent.locationX / w));
    const y = Math.min(1, Math.max(0, e.nativeEvent.locationY / h));
    return { x, y };
  };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !ctx.current.disabled,
      onMoveShouldSetPanResponder: () => !ctx.current.disabled,
      onPanResponderGrant: (e) => {
        if (ctx.current.disabled) return;
        Haptics.selectionAsync().catch(() => {}); // subtle tactile "pencil down"
        const pt = norm(e);
        if (ctx.current.tool === "eraser") { eraseAt(pt); return; }
        const stroke: SGStroke = { id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, color: ctx.current.color, size: ctx.current.size, points: [pt] };
        liveRef.current = stroke;
        setLive(stroke); onLiveStroke?.(stroke);
      },
      onPanResponderMove: (e) => {
        if (ctx.current.disabled) return;
        const pt = norm(e);
        if (ctx.current.tool === "eraser") { eraseAt(pt); return; }
        const prev = liveRef.current;
        if (!prev) return;
        const next = { ...prev, points: [...prev.points, pt] };
        liveRef.current = next;
        setLive(next); onLiveStroke?.(next);
      },
      onPanResponderRelease: () => commit(),
      onPanResponderTerminate: () => commit(),
    }),
  ).current;

  const commit = () => {
    const prev = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (prev && prev.points.length) onChange([...ctx.current.strokes, prev]);
    onLiveStroke?.(null);
  };

  const eraseAt = (pt: SGPoint) => {
    const kept = ctx.current.strokes.filter(s => !near(s, pt.x, pt.y));
    if (kept.length !== ctx.current.strokes.length) onChange(kept);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) setDims({ w: width, h: height });
  };

  // Local in-progress stroke (Artist) OR the streamed remote one (Guesser).
  const inProgress = live ?? remoteLive ?? null;
  const rendered = inProgress ? [...strokes, inProgress] : strokes;

  return (
    <View style={[S.canvas, { backgroundColor: background }]} onLayout={onLayout} {...responder.panHandlers}>
      <Svg width="100%" height="100%">
        {rendered.map(s => (
          <Path key={s.id} d={toPath(s.points, dims.w, dims.h)} stroke={s.color} strokeWidth={s.size} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Svg>
    </View>
  );
}

const S = StyleSheet.create({
  canvas: { flex: 1, borderRadius: 20, overflow: "hidden" },
});

export default SketchCanvas;

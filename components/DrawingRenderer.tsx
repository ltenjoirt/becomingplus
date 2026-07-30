import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { BoardStroke } from "./useDrawingBoard";

// ── DrawingRenderer ───────────────────────────────────────────────────────────
// Renders the editable stroke model into a single high-resolution PNG for
// submission (Phase 3D). Because strokes are stored NORMALIZED (0..1), we can
// re-render them at any target size independent of the on-screen canvas — here a
// fixed 1080px width at the canvas's aspect ratio, so the artwork is crisp for
// future zooming. Colors and (scaled) brush widths are preserved. Mounted
// off-screen; the parent calls capture() to get the base64 PNG via
// react-native-svg's toDataURL. Nothing here uploads or touches state.
// ──────────────────────────────────────────────────────────────────────────────

const TARGET_W = 1080;

export type DrawingRendererHandle = { capture: () => Promise<{ base64: string; w: number; h: number } | null> };

function toPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y} L ${pts[0].x + 0.1} ${pts[0].y}`;
  return "M " + pts.map(p => `${p.x} ${p.y}`).join(" L ");
}

interface Props {
  strokes: BoardStroke[];
  canvasW: number;   // on-screen canvas size (for aspect ratio + brush scaling)
  canvasH: number;
  bg:      string;   // paper background
}

export const DrawingRenderer = forwardRef<DrawingRendererHandle, Props>(({ strokes, canvasW, canvasH, bg }, ref) => {
  const svgRef = useRef<any>(null);
  const ready = canvasW > 0 && canvasH > 0;
  const renderW = TARGET_W;
  const renderH = ready ? Math.max(1, Math.round(TARGET_W * (canvasH / canvasW))) : TARGET_W;
  const scale = ready ? TARGET_W / canvasW : 1;

  useImperativeHandle(ref, () => ({
    capture: () => new Promise(resolve => {
      const svg = svgRef.current;
      if (!svg?.toDataURL || !ready) { resolve(null); return; }
      try { svg.toDataURL((base64: string) => resolve(base64 ? { base64, w: renderW, h: renderH } : null)); }
      catch { resolve(null); }
    }),
  }), [ready, renderW, renderH]);

  return (
    <View style={{ position: "absolute", left: -100000, top: 0, width: renderW, height: renderH }} pointerEvents="none">
      <Svg ref={svgRef} width={renderW} height={renderH}>
        <Rect x={0} y={0} width={renderW} height={renderH} fill={bg} />
        {strokes.map(s => (
          <Path key={s.id} d={toPath(s.points.map(p => ({ x: p.x * renderW, y: p.y * renderH })))}
            stroke={s.color} strokeWidth={Math.max(1, s.size * scale)} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
});

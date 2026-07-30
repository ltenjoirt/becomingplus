import { useMemo, useState } from "react";

// ── useDrawingBoard ───────────────────────────────────────────────────────────
// The editable drawing model + action-history for Draw Together's canvas. Kept
// as a hook OWNED BY THE SCREEN so the in-memory drawing survives navigating
// Back to the prompt and returning to the canvas within the same app session.
//
// Drawings are editable vector strokes (never a flattened bitmap), so undo /
// redo / stroke-erase all work. Point coordinates are NORMALIZED to 0..1 of the
// canvas, so a stroke stays correctly positioned if the canvas is laid out at a
// different size. History is a proper action stack — add / erase / clear are
// each one undoable action.
//
// Phase 3C additions (local draft persistence — see lib/drawTogetherDraft.ts):
//   • `revision` — a counter bumped on every state-changing action (and tool /
//     color / size change), so autosave can cheaply detect real changes and
//     skip duplicate writes without diffing the stroke array.
//   • `hydrate(data)` — restore strokes + settings (+ history when present) from
//     a saved draft. Does NOT bump `revision`, so restoring never re-triggers a
//     save of the just-loaded data.
//   • `toDraft()` — the serializable board state to persist.
// ──────────────────────────────────────────────────────────────────────────────

export const PALETTE = ["#1E1E1E", "#EF4444", "#FF7A45", "#F5B942", "#22C55E", "#3B82F6", "#8B5CF6", "#FF4FA3"];
export const SIZES = [4, 9, 18]; // small / medium / large — medium default
export const CANVAS_BG = "#F6F6F7"; // fixed light "paper" — consistent in light & dark

export type ToolType = "pen" | "eraser";
export type BoardPoint  = { x: number; y: number; seq: number; t: number }; // x,y normalized 0..1
export type BoardStroke = { id: string; tool: ToolType; color: string; size: number; points: BoardPoint[]; createdAt: number };

export type BoardAction =
  | { kind: "add";   stroke: BoardStroke }
  | { kind: "erase"; strokes: BoardStroke[] }
  | { kind: "clear"; strokes: BoardStroke[] };

export type BoardSnapshot = {
  strokes: BoardStroke[];
  undo:    BoardAction[];
  redo:    BoardAction[];
  color:   string;
  size:    number;
  tool:    ToolType;
};

export type DrawingBoard = {
  strokes:  BoardStroke[];
  color:    string;
  size:     number;
  tool:     ToolType;
  revision: number;
  setColor: (c: string) => void;   // picking a color returns to the pen
  setSize:  (n: number) => void;
  setTool:  (t: ToolType) => void;
  commitStroke: (points: BoardPoint[]) => void;
  eraseStrokes: (ids: string[]) => void;
  undo:     () => void;
  redo:     () => void;
  clear:    () => void;
  canUndo:  boolean;
  canRedo:  boolean;
  isEmpty:  boolean;
  hydrate:  (data: Partial<BoardSnapshot>) => void;
  toDraft:  () => BoardSnapshot;
};

let strokeSeq = 0;

export function useDrawingBoard(): DrawingBoard {
  const [strokes, setStrokes]     = useState<BoardStroke[]>([]);
  const [undoStack, setUndoStack] = useState<BoardAction[]>([]);
  const [redoStack, setRedoStack] = useState<BoardAction[]>([]);
  const [color, setColorRaw] = useState(PALETTE[0]);
  const [size, setSizeRaw]   = useState(SIZES[1]);
  const [tool, setToolRaw]   = useState<ToolType>("pen");
  const [rev, setRev]        = useState(0);

  return useMemo<DrawingBoard>(() => {
    const bump = () => setRev(r => r + 1);

    const setColor = (c: string) => { setColorRaw(c); setToolRaw("pen"); bump(); };
    const setSize  = (n: number) => { setSizeRaw(n); bump(); };
    const setTool  = (t: ToolType) => { setToolRaw(t); bump(); };

    const commitStroke = (points: BoardPoint[]) => {
      if (points.length === 0) return;
      const stroke: BoardStroke = {
        id: `s_${Date.now().toString(36)}_${strokeSeq++}`,
        tool: "pen", color, size, points, createdAt: Date.now(),
      };
      setStrokes(s => [...s, stroke]);
      setUndoStack(u => [...u, { kind: "add", stroke }]);
      setRedoStack([]); bump();
    };

    const eraseStrokes = (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const removed = strokes.filter(x => idSet.has(x.id));
      if (removed.length === 0) return;
      setStrokes(strokes.filter(x => !idSet.has(x.id)));
      setUndoStack(u => [...u, { kind: "erase", strokes: removed }]);
      setRedoStack([]); bump();
    };

    const clear = () => {
      if (strokes.length === 0) return;
      setUndoStack(u => [...u, { kind: "clear", strokes: [...strokes] }]);
      setRedoStack([]); setStrokes([]); bump();
    };

    const undo = () => {
      if (undoStack.length === 0) return;
      const action = undoStack[undoStack.length - 1];
      setUndoStack(u => u.slice(0, -1));
      setRedoStack(r => [...r, action]);
      if (action.kind === "add")        setStrokes(s => s.filter(x => x.id !== action.stroke.id));
      else if (action.kind === "erase") setStrokes(s => [...s, ...action.strokes]);
      else                              setStrokes(action.strokes);
      bump();
    };

    const redo = () => {
      if (redoStack.length === 0) return;
      const action = redoStack[redoStack.length - 1];
      setRedoStack(r => r.slice(0, -1));
      setUndoStack(u => [...u, action]);
      if (action.kind === "add")        setStrokes(s => [...s, action.stroke]);
      else if (action.kind === "erase") { const idSet = new Set(action.strokes.map(x => x.id)); setStrokes(s => s.filter(x => !idSet.has(x.id))); }
      else                              setStrokes([]);
      bump();
    };

    const hydrate = (data: Partial<BoardSnapshot>) => {
      if (data.strokes) setStrokes(data.strokes);
      setUndoStack(data.undo ?? []);
      setRedoStack(data.redo ?? []);
      if (data.color) setColorRaw(data.color);
      if (data.size)  setSizeRaw(data.size);
      if (data.tool)  setToolRaw(data.tool);
      // Intentionally no bump() — restoring must not re-trigger an autosave.
    };

    const toDraft = (): BoardSnapshot => ({ strokes, undo: undoStack, redo: redoStack, color, size, tool });

    return {
      strokes, color, size, tool, revision: rev,
      setColor, setSize, setTool, commitStroke, eraseStrokes, undo, redo, clear,
      canUndo: undoStack.length > 0, canRedo: redoStack.length > 0, isEmpty: strokes.length === 0,
      hydrate, toDraft,
    };
  }, [strokes, undoStack, redoStack, color, size, tool, rev]);
}

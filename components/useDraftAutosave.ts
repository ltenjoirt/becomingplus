import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { DrawingBoard } from "./useDrawingBoard";
import { DrawDraft, DRAFT_SCHEMA_VERSION, saveDraft } from "../lib/drawTogetherDraft";

// ── useDraftAutosave ──────────────────────────────────────────────────────────
// Debounced local autosave for the drawing board. Watches board.revision (bumped
// on real canvas actions — never per touch-move), debounces, and writes a single
// atomic draft. Flushes immediately when the app backgrounds and exposes flush()
// for navigation-away. Tracks the last-saved revision so it never writes a
// duplicate unchanged draft. Purely local — no Firestore, no upload.
// ──────────────────────────────────────────────────────────────────────────────

export type SaveStatus = "idle" | "saving" | "saved" | "error";

const DEFAULT_DEBOUNCE = 500; // ms — configurable via opts.debounceMs (300–750 range)

export function useDraftAutosave(opts: {
  board:     DrawingBoard;
  userId:    string;
  sessionId: string;
  coupleId:  string;
  promptId:  string;
  dims:      { w: number; h: number };
  enabled:   boolean;             // false until restore completes
  debounceMs?: number;
}): { status: SaveStatus; flush: () => Promise<void> } {
  const { board, userId, sessionId, coupleId, promptId, dims, enabled, debounceMs = DEFAULT_DEBOUNCE } = opts;
  const [status, setStatus] = useState<SaveStatus>("idle");

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedRev = useRef(0);      // last revision we've persisted
  const inFlight = useRef(false);
  const savedFade = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Latest values for the debounce/flush closures (avoid stale board/dims).
  const ctx = useRef({ board, dims });
  ctx.current = { board, dims };

  const doSave = useCallback(async () => {
    if (inFlight.current) return;
    const { board: b, dims: d } = ctx.current;
    const rev = b.revision;
    if (rev === savedRev.current) return; // nothing changed
    inFlight.current = true;
    setStatus("saving");
    const snap = b.toDraft();
    const now = Date.now();
    const draft: DrawDraft = {
      v: DRAFT_SCHEMA_VERSION, sessionId, userId, coupleId, promptId,
      strokes: snap.strokes, undo: snap.undo, redo: snap.redo,
      color: snap.color, size: snap.size, tool: snap.tool,
      w: d.w, h: d.h, lastModifiedAt: now, lastSavedAt: now,
    };
    const ok = await saveDraft(draft);
    inFlight.current = false;
    if (ok) {
      savedRev.current = rev;
      setStatus("saved");
      if (savedFade.current) clearTimeout(savedFade.current);
      savedFade.current = setTimeout(() => setStatus("idle"), 1500);
    } else {
      setStatus("error"); // keep drawing in memory; a later change (or flush) retries
    }
  }, [sessionId, userId, coupleId, promptId]);

  // Debounce on real changes.
  useEffect(() => {
    if (!enabled) return;
    if (board.revision === savedRev.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void doSave(); }, debounceMs);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [board.revision, enabled, debounceMs, doSave]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    if (!enabled) return;
    await doSave();
  }, [enabled, doSave]);

  // Flush the moment the app leaves the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener("change", s => {
      if (s === "background" || s === "inactive") void flush();
    });
    return () => sub.remove();
  }, [flush]);

  // Best-effort flush on unmount.
  useEffect(() => () => { void flush(); }, [flush]);

  return { status, flush };
}

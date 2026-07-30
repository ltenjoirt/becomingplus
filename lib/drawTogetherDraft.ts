import AsyncStorage from "@react-native-async-storage/async-storage";
import type { BoardStroke, BoardAction, ToolType } from "../components/useDrawingBoard";

// ── Draw Together — local draft persistence (Phase 3C) ────────────────────────
// A small, reusable draft store on AsyncStorage (the project's existing
// structured-state persistence — no new dependency, and drafts hold no
// sensitive data). ONE key per (user, session, schema version), replaced
// atomically, so a session's drawing can never overwrite another session's and
// a user's drawing can never overwrite their partner's. Nothing here touches
// Firestore or Storage — this is purely local recovery. Phase 3D will layer
// cloud submission on top using the same board snapshot.
//
// Reusable operations: hasDraft · loadDraft · saveDraft · deleteDraft ·
// validateDraft (flushing is the autosave hook's job — see useDraftAutosave).
// ──────────────────────────────────────────────────────────────────────────────

export const DRAFT_SCHEMA_VERSION = 1;
const MAX_STROKES = 4000;
const MAX_BYTES   = 2_000_000; // ~2MB cap for the whole draft JSON

export type DrawDraft = {
  v:              number;   // schema version
  sessionId:      string;
  userId:         string;
  coupleId:       string;
  promptId:       string;
  strokes:        BoardStroke[];
  undo:           BoardAction[];
  redo:           BoardAction[];
  color:          string;
  size:           number;
  tool:           ToolType;
  w:              number;    // reference canvas dims (informational — coords are normalized)
  h:              number;
  lastModifiedAt: number;
  lastSavedAt:    number;
};

export function draftKey(userId: string, sessionId: string): string {
  return `drawTogetherDraft:${userId}:${sessionId}:v${DRAFT_SCHEMA_VERSION}`;
}
const corruptKey = (userId: string, sessionId: string) => `${draftKey(userId, sessionId)}:corrupt`;

export type LoadResult =
  | { status: "ok"; draft: DrawDraft }
  | { status: "empty" }
  | { status: "corrupt"; reason: string; recoverableStrokes: number };

// Validate structure, schema version, and ownership (user/session/couple). Sane
// strokes are kept; a bad tool value falls back to pen; invalid undo/redo is
// dropped (drawing still restores). Returns a sanitized draft or a reason.
export function validateDraft(
  parsed: any, expected: { userId: string; sessionId: string; coupleId: string },
): { ok: true; draft: DrawDraft } | { ok: false; reason: string; recoverableStrokes: number } {
  const recoverable = Array.isArray(parsed?.strokes)
    ? parsed.strokes.filter((s: any) => s && typeof s.id === "string" && Array.isArray(s.points)).length : 0;
  if (!parsed || typeof parsed !== "object") return { ok: false, reason: "not-an-object", recoverableStrokes: 0 };
  if (parsed.v !== DRAFT_SCHEMA_VERSION)      return { ok: false, reason: "version", recoverableStrokes: recoverable };
  if (parsed.userId !== expected.userId || parsed.sessionId !== expected.sessionId || parsed.coupleId !== expected.coupleId)
    return { ok: false, reason: "owner-mismatch", recoverableStrokes: recoverable };
  if (!Array.isArray(parsed.strokes))         return { ok: false, reason: "strokes-shape", recoverableStrokes: 0 };
  if (parsed.strokes.length > MAX_STROKES)    return { ok: false, reason: "too-large", recoverableStrokes: recoverable };

  const strokes: BoardStroke[] = [];
  for (const s of parsed.strokes) {
    if (!s || typeof s.id !== "string" || typeof s.color !== "string" || typeof s.size !== "number" || !Array.isArray(s.points))
      return { ok: false, reason: "stroke-shape", recoverableStrokes: recoverable };
    const points = s.points.filter((p: any) => p && typeof p.x === "number" && typeof p.y === "number");
    strokes.push({ id: s.id, tool: s.tool === "eraser" ? "eraser" : "pen", color: s.color, size: s.size, points, createdAt: typeof s.createdAt === "number" ? s.createdAt : 0 });
  }
  const undo = Array.isArray(parsed.undo) ? parsed.undo : [];
  const redo = Array.isArray(parsed.redo) ? parsed.redo : [];
  const draft: DrawDraft = {
    v: DRAFT_SCHEMA_VERSION, sessionId: parsed.sessionId, userId: parsed.userId, coupleId: parsed.coupleId,
    promptId: typeof parsed.promptId === "string" ? parsed.promptId : "",
    strokes, undo, redo,
    color: typeof parsed.color === "string" ? parsed.color : "#1E1E1E",
    size: typeof parsed.size === "number" ? parsed.size : 9,
    tool: parsed.tool === "eraser" ? "eraser" : "pen",
    w: typeof parsed.w === "number" ? parsed.w : 0,
    h: typeof parsed.h === "number" ? parsed.h : 0,
    lastModifiedAt: typeof parsed.lastModifiedAt === "number" ? parsed.lastModifiedAt : 0,
    lastSavedAt: typeof parsed.lastSavedAt === "number" ? parsed.lastSavedAt : 0,
  };
  return { ok: true, draft };
}

export async function hasDraft(userId: string, sessionId: string): Promise<boolean> {
  try { return (await AsyncStorage.getItem(draftKey(userId, sessionId))) !== null; } catch { return false; }
}

export async function loadDraft(
  userId: string, sessionId: string, coupleId: string,
): Promise<LoadResult> {
  let raw: string | null = null;
  try { raw = await AsyncStorage.getItem(draftKey(userId, sessionId)); } catch { return { status: "empty" }; }
  if (!raw) return { status: "empty" };
  let parsed: any;
  try { parsed = JSON.parse(raw); }
  catch { await AsyncStorage.setItem(corruptKey(userId, sessionId), raw).catch(() => {}); return { status: "corrupt", reason: "invalid-json", recoverableStrokes: 0 }; }
  const v = validateDraft(parsed, { userId, sessionId, coupleId });
  if (!v.ok) { await AsyncStorage.setItem(corruptKey(userId, sessionId), raw).catch(() => {}); return { status: "corrupt", reason: v.reason, recoverableStrokes: v.recoverableStrokes }; }
  return { status: "ok", draft: v.draft };
}

// Atomic single-key write. If the draft (with history) is too large, it drops
// undo/redo history and saves the visible drawing rather than losing it. Returns
// false only if even the history-free drawing can't be serialized/stored.
export async function saveDraft(draft: DrawDraft): Promise<boolean> {
  try {
    let json = JSON.stringify(draft);
    if (json.length > MAX_BYTES) json = JSON.stringify({ ...draft, undo: [], redo: [] });
    if (json.length > MAX_BYTES) return false; // drawing alone is too big
    await AsyncStorage.setItem(draftKey(draft.userId, draft.sessionId), json);
    return true;
  } catch {
    return false;
  }
}

export async function deleteDraft(userId: string, sessionId: string): Promise<void> {
  try { await AsyncStorage.multiRemove([draftKey(userId, sessionId), corruptKey(userId, sessionId)]); } catch {}
}

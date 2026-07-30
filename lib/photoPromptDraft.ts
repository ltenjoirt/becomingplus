import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { SelectedPhoto, PhotoSource } from "./photoSelection";

// ── Photo Prompt — durable local draft persistence (Phase 4C) ─────────────────
// Extends the Draw Together draft convention (one key per user+session+schema,
// coupleId/owner validated in the body, atomic replace) for a MEDIA draft: the
// small structured metadata lives on AsyncStorage exactly like DrawDraft, but
// the image itself is copied into the app's durable document directory rather
// than trusted to the OS-owned camera/picker cache URI (which can be purged).
// The durable copied file is the authoritative local image; the picker URI is
// kept only as optional provenance. Nothing here uploads, submits, reveals, or
// exposes the local file to the partner — Phase 4D layers cloud submission on
// top using getDraftFileUri()/validateDraftFile() over the very same file.
//
// Reusable ops: hasPhotoDraft · getPhotoPromptDraft · getDraftFileUri ·
// validateDraftFile · persistSelectedPhoto · savePhotoDraftMeta (flush) ·
// deletePhotoDraft · markDraftPendingUpload · preserveDraftAfterFailedUpload.
// ──────────────────────────────────────────────────────────────────────────────

export const PHOTO_DRAFT_SCHEMA_VERSION = 1;
const MAX_FILE_BYTES = 25 * 1024 * 1024;           // 25 MB — same ceiling as selection
const ROOT = "creative-game-drafts/photo-prompt";  // under FileSystem.documentDirectory
const EXT_ALLOW = ["jpg", "jpeg", "png", "heic", "heif", "webp", "gif"];

export type PhotoPromptDraft = {
  draftType:        "photoPrompt";
  schemaVersion:    number;
  sessionId:        string;
  coupleId:         string;
  userId:           string;
  promptId:         string;
  localFileUri:     string;   // durable, app-controlled copy — the authoritative image
  originalSourceUri?: string; // the transient picker/camera URI (provenance only)
  sourceType:       PhotoSource;
  fileName?:        string;
  mimeType?:        string;
  width?:           number;
  height?:          number;
  fileSize?:        number;
  orientation?:     number;
  selectedAt:       string;
  copiedAt:         string;
  lastModifiedAt:   number;
  lastSavedAt:      number;
  selectionVersion: number;
  pendingUpload?:   boolean;  // set by Phase 4D while an upload is in flight
};

// ── Keys & paths ──────────────────────────────────────────────────────────────
export function photoDraftKey(userId: string, sessionId: string): string {
  return `creativeGameDraft:photoPrompt:${userId}:${sessionId}:v${PHOTO_DRAFT_SCHEMA_VERSION}`;
}
const corruptKey = (userId: string, sessionId: string) => `${photoDraftKey(userId, sessionId)}:corrupt`;

function draftRoot(): string | null {
  const base = FileSystem.documentDirectory;   // e.g. file:///.../Documents/
  return base ? `${base}${ROOT}/` : null;
}
function sessionDirUri(userId: string, sessionId: string): string | null {
  const root = draftRoot();
  if (!root) return null;
  return `${root}${encodeURIComponent(userId)}/${encodeURIComponent(sessionId)}/`;
}

function safeExt(photo: { fileName?: string; mimeType?: string; localUri: string }): string {
  const fromName = photo.fileName?.split(".").pop()?.toLowerCase();
  const fromMime = photo.mimeType?.split("/").pop()?.toLowerCase();
  const fromUri  = photo.localUri.split("?")[0].split(".").pop()?.toLowerCase();
  const cand = [fromName, fromMime, fromUri].find(e => e && EXT_ALLOW.includes(e));
  return cand ?? "jpg";
}

// A localFileUri is only trusted if it lives inside our own draft root — this is
// the guard against metadata that points at an arbitrary device file.
function isInsideDraftRoot(uri: string): boolean {
  const root = draftRoot();
  return !!root && typeof uri === "string" && uri.startsWith(root);
}

async function ensureSessionDir(userId: string, sessionId: string): Promise<string> {
  const dir = sessionDirUri(userId, sessionId);
  if (!dir) throw new Error("no-document-directory");
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  return dir;
}

// Delete any file in the session directory other than the one we want to keep —
// removes the previous version and any abandoned partial copy, guaranteeing at
// most one media file per (user, session) draft.
async function pruneSessionDir(userId: string, sessionId: string, keepUri: string): Promise<void> {
  const dir = sessionDirUri(userId, sessionId);
  if (!dir) return;
  try {
    const names = await FileSystem.readDirectoryAsync(dir);
    await Promise.all(names.map(async name => {
      const uri = `${dir}${name}`;
      if (uri !== keepUri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    }));
  } catch { /* directory missing → nothing to prune */ }
}

// ── File validation ───────────────────────────────────────────────────────────
export async function validateDraftFile(
  uri: string,
): Promise<{ ok: true; size?: number } | { ok: false; reason: string }> {
  if (!uri || !isInsideDraftRoot(uri)) return { ok: false, reason: "path" };
  let info: any;
  try { info = await FileSystem.getInfoAsync(uri); }   // legacy getInfoAsync returns size when the file exists
  catch { return { ok: false, reason: "stat-failed" }; }
  if (!info?.exists) return { ok: false, reason: "missing" };
  const size = typeof info.size === "number" ? info.size : undefined;
  if (size === 0) return { ok: false, reason: "empty" };
  if (size != null && size > MAX_FILE_BYTES) return { ok: false, reason: "too-large" };
  return { ok: true, size };
}

export function getDraftFileUri(draft: PhotoPromptDraft): string {
  return draft.localFileUri;
}

// ── Metadata validation (ownership / schema / path) ───────────────────────────
export function validatePhotoDraftMeta(
  parsed: any,
  expected: { userId: string; sessionId: string; coupleId: string },
): { ok: true; draft: PhotoPromptDraft } | { ok: false; reason: string } {
  if (!parsed || typeof parsed !== "object")        return { ok: false, reason: "not-an-object" };
  if (parsed.draftType !== "photoPrompt")           return { ok: false, reason: "wrong-type" };
  if (parsed.schemaVersion !== PHOTO_DRAFT_SCHEMA_VERSION) return { ok: false, reason: "version" };
  if (parsed.userId !== expected.userId || parsed.sessionId !== expected.sessionId || parsed.coupleId !== expected.coupleId)
    return { ok: false, reason: "owner-mismatch" };
  if (typeof parsed.localFileUri !== "string" || !isInsideDraftRoot(parsed.localFileUri))
    return { ok: false, reason: "path" };
  if (parsed.sourceType !== "camera" && parsed.sourceType !== "library")
    return { ok: false, reason: "source" };
  const num = (v: any) => (typeof v === "number" && isFinite(v) ? v : undefined);
  const str = (v: any) => (typeof v === "string" ? v : undefined);
  const draft: PhotoPromptDraft = {
    draftType: "photoPrompt", schemaVersion: PHOTO_DRAFT_SCHEMA_VERSION,
    sessionId: parsed.sessionId, coupleId: parsed.coupleId, userId: parsed.userId,
    promptId: str(parsed.promptId) ?? "",
    localFileUri: parsed.localFileUri,
    originalSourceUri: str(parsed.originalSourceUri),
    sourceType: parsed.sourceType,
    fileName: str(parsed.fileName), mimeType: str(parsed.mimeType),
    width: num(parsed.width), height: num(parsed.height), fileSize: num(parsed.fileSize),
    orientation: num(parsed.orientation),
    selectedAt: str(parsed.selectedAt) ?? "", copiedAt: str(parsed.copiedAt) ?? "",
    lastModifiedAt: num(parsed.lastModifiedAt) ?? 0, lastSavedAt: num(parsed.lastSavedAt) ?? 0,
    selectionVersion: num(parsed.selectionVersion) ?? 1,
    pendingUpload: parsed.pendingUpload === true ? true : undefined,
  };
  return { ok: true, draft };
}

// ── Load / restore ────────────────────────────────────────────────────────────
export type PhotoDraftLoad =
  | { status: "empty" }
  | { status: "ok"; draft: PhotoPromptDraft }
  | { status: "file-missing"; draft: PhotoPromptDraft }   // metadata valid, image gone
  | { status: "corrupt"; reason: string };

export async function hasPhotoDraft(userId: string, sessionId: string): Promise<boolean> {
  try { return (await AsyncStorage.getItem(photoDraftKey(userId, sessionId))) !== null; } catch { return false; }
}

export async function getPhotoPromptDraft(
  userId: string, sessionId: string, coupleId: string,
): Promise<PhotoDraftLoad> {
  let raw: string | null = null;
  try { raw = await AsyncStorage.getItem(photoDraftKey(userId, sessionId)); } catch { return { status: "empty" }; }
  if (!raw) return { status: "empty" };
  let parsed: any;
  try { parsed = JSON.parse(raw); }
  catch { await AsyncStorage.setItem(corruptKey(userId, sessionId), raw).catch(() => {}); return { status: "corrupt", reason: "invalid-json" }; }
  const v = validatePhotoDraftMeta(parsed, { userId, sessionId, coupleId });
  if (!v.ok) { await AsyncStorage.setItem(corruptKey(userId, sessionId), raw).catch(() => {}); return { status: "corrupt", reason: v.reason }; }
  const file = await validateDraftFile(v.draft.localFileUri);
  if (!file.ok) return { status: "file-missing", draft: v.draft };  // keep meta; user chooses recovery
  return { status: "ok", draft: v.draft };
}

// ── Save metadata (flush) ─────────────────────────────────────────────────────
export async function savePhotoDraftMeta(draft: PhotoPromptDraft): Promise<boolean> {
  try {
    const now = Date.now();
    const withStamp: PhotoPromptDraft = { ...draft, lastSavedAt: now };
    await AsyncStorage.setItem(photoDraftKey(draft.userId, draft.sessionId), JSON.stringify(withStamp));
    return true;
  } catch { return false; }
}
// Flush the current in-memory draft to storage (autosave-on-background / nav-away).
export const flushPhotoDraft = savePhotoDraftMeta;

// ── Persist a freshly selected photo (copy → verify → save → prune old) ───────
// Keeps the previous draft entirely intact unless the whole sequence succeeds,
// so a failed replacement never leaves the user with no image.
export async function persistSelectedPhoto(
  photo: SelectedPhoto,
  coupleId: string,
  prev: PhotoPromptDraft | null,
): Promise<{ ok: true; draft: PhotoPromptDraft } | { ok: false; error: string }> {
  if (photo.fileSize != null && photo.fileSize > MAX_FILE_BYTES)
    return { ok: false, error: "That photo is too large to save. Please choose a smaller one." };

  let destUri: string | null = null;
  try {
    const dir = await ensureSessionDir(photo.userId, photo.sessionId);
    const stamp = Date.now();
    destUri = `${dir}selected-image-${stamp}.${safeExt(photo)}`;
    await FileSystem.copyAsync({ from: photo.localUri, to: destUri });

    const file = await validateDraftFile(destUri);
    if (!file.ok) {
      await FileSystem.deleteAsync(destUri, { idempotent: true }).catch(() => {});
      return { ok: false, error: file.reason === "too-large"
        ? "That photo is too large to save. Please choose a smaller one."
        : "That photo couldn't be saved. Please try another." };
    }

    const nowIso = new Date().toISOString();
    const nowMs = stamp;
    const draft: PhotoPromptDraft = {
      draftType: "photoPrompt", schemaVersion: PHOTO_DRAFT_SCHEMA_VERSION,
      sessionId: photo.sessionId, coupleId, userId: photo.userId, promptId: photo.promptId,
      localFileUri: destUri, originalSourceUri: photo.localUri, sourceType: photo.sourceType,
      fileName: photo.fileName, mimeType: photo.mimeType,
      width: photo.width, height: photo.height,
      fileSize: file.size ?? photo.fileSize, orientation: photo.orientation,
      selectedAt: photo.selectedAt, copiedAt: nowIso,
      lastModifiedAt: nowMs, lastSavedAt: nowMs,
      selectionVersion: photo.selectionVersion,
    };
    const saved = await savePhotoDraftMeta(draft);
    if (!saved) {
      await FileSystem.deleteAsync(destUri, { idempotent: true }).catch(() => {});
      return { ok: false, error: "Couldn't save your photo. Please try again." };
    }

    // New draft is safe & recorded — now retire the previous file and any stray.
    await pruneSessionDir(photo.userId, photo.sessionId, destUri);
    return { ok: true, draft };
  } catch {
    if (destUri) await FileSystem.deleteAsync(destUri, { idempotent: true }).catch(() => {}); // don't touch old
    return { ok: false, error: "Couldn't save your photo. Please try again." };
  }
}

// ── Delete (Remove Photo / Start Over) ────────────────────────────────────────
export async function deletePhotoDraft(userId: string, sessionId: string): Promise<void> {
  try { await AsyncStorage.multiRemove([photoDraftKey(userId, sessionId), corruptKey(userId, sessionId)]); } catch {}
  const dir = sessionDirUri(userId, sessionId);
  if (dir) await FileSystem.deleteAsync(dir, { idempotent: true }).catch(() => {}); // best-effort media cleanup
}

// ── Phase 4D preparation helpers (no upload here) ─────────────────────────────
export async function markDraftPendingUpload(
  userId: string, sessionId: string, coupleId: string, pending: boolean,
): Promise<void> {
  const res = await getPhotoPromptDraft(userId, sessionId, coupleId);
  if (res.status !== "ok") return;
  await savePhotoDraftMeta({ ...res.draft, pendingUpload: pending || undefined });
}
// After a failed upload attempt, guarantee the local draft is retained & usable.
export async function preserveDraftAfterFailedUpload(
  userId: string, sessionId: string, coupleId: string,
): Promise<void> {
  await markDraftPendingUpload(userId, sessionId, coupleId, false);
}

// ── Restore helper ────────────────────────────────────────────────────────────
export function draftToSelectedPhoto(draft: PhotoPromptDraft): SelectedPhoto {
  return {
    localUri: draft.localFileUri, sourceType: draft.sourceType,
    fileName: draft.fileName, mimeType: draft.mimeType,
    width: draft.width, height: draft.height, fileSize: draft.fileSize,
    orientation: draft.orientation, selectedAt: draft.selectedAt,
    sessionId: draft.sessionId, userId: draft.userId, promptId: draft.promptId,
    selectionVersion: draft.selectionVersion,
  };
}

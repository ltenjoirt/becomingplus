import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "./firebase";

// ── Creative Game Engine — media submission model + storage ───────────────────
// The reusable data + storage layer for creative-submission games (Draw
// Together now; Photo Prompt later). A submission's rendered image lives in
// Firebase Storage under a stable, couple-scoped path; only the tokenized
// download URL + small metadata are stored in Firestore (via the existing
// answers subcollection), never the raw image bytes. Uses the app's established
// fetch→blob→uploadBytes→getDownloadURL pattern (Hermes has no uploadString).
// ─────────────────────────────────────────────────────────────────────────────

export const RENDER_VERSION = 1;

export type CreativeSubmission = {
  downloadURL:  string;   // tokenized Firebase Storage download URL
  storagePath:  string;   // the object path (stable)
  imageWidth:   number;   // rendered image dimensions
  imageHeight:  number;
  renderVersion: number;  // bump if the render format changes
  submittedAt:  string;
  status:       "submitted";
};

// Stable, couple-scoped path:
//   creative-games/couples/{coupleId}/draw-together/{sessionId}/{userId}.png
// One object per (session, user) so a retried submit overwrites cleanly rather
// than duplicating uploads, and completed sessions' drawings are never deleted.
export function drawingStoragePath(coupleId: string, sessionId: string, userId: string): string {
  return `creative-games/couples/${coupleId}/draw-together/${sessionId}/${userId}.png`;
}

// Shared uploader for every creative game (Draw Together PNG, Photo Prompt JPEG).
// One object per (session, user), so a retried submit OVERWRITES cleanly rather
// than duplicating uploads. `source` is any fetch-able URI: a data: URI (drawing)
// or a file:// URI (an optimized photo). Throws on failure so the caller keeps
// the local copy + retries.
async function uploadImageToStorage(
  storagePath: string, source: string, contentType: string,
): Promise<{ storagePath: string; downloadURL: string }> {
  const blob = await (await fetch(source)).blob();
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, blob, { contentType });
  const downloadURL = await getDownloadURL(storageRef);
  return { storagePath, downloadURL };
}

// Render a base64 PNG (from the SVG renderer's toDataURL) to Storage.
export async function uploadDrawing(
  coupleId: string, sessionId: string, userId: string, base64Png: string,
): Promise<{ storagePath: string; downloadURL: string }> {
  return uploadImageToStorage(drawingStoragePath(coupleId, sessionId, userId), `data:image/png;base64,${base64Png}`, "image/png");
}

export function parseSubmission(v: string | undefined): CreativeSubmission | null {
  if (!v) return null;
  try {
    const p = JSON.parse(v);
    return typeof p?.downloadURL === "string" ? (p as CreativeSubmission) : null;
  } catch {
    return null;
  }
}

// ── Photo Prompt submission (Phase 4D) ────────────────────────────────────────
// The same couple-scoped storage + answers-doc architecture as Draw Together,
// specialized for a single uploaded photo. The optimized JPEG lives in Storage;
// only the URL + metadata go in Firestore (never image bytes).
export const SUBMISSION_VERSION = 1;

export type PhotoSubmission = {
  userId:            string;
  storagePath:       string;
  downloadURL:       string;
  mimeType:          string;
  width:             number;
  height:            number;
  submittedAt:       string;
  status:            "submitted";
  submissionVersion: number;
};

// creative-games/couples/{coupleId}/photo-prompt/{sessionId}/{userId}.jpg
// (parallel to drawingStoragePath; covered by the same {gameType} storage rule).
export function photoStoragePath(coupleId: string, sessionId: string, userId: string): string {
  return `creative-games/couples/${coupleId}/photo-prompt/${sessionId}/${userId}.jpg`;
}

// Upload an already-optimized local JPEG file (file:// URI) to the couple path.
export async function uploadPhoto(
  coupleId: string, sessionId: string, userId: string, fileUri: string,
): Promise<{ storagePath: string; downloadURL: string }> {
  return uploadImageToStorage(photoStoragePath(coupleId, sessionId, userId), fileUri, "image/jpeg");
}

export function parsePhotoSubmission(v: string | undefined): PhotoSubmission | null {
  if (!v) return null;
  try {
    const p = JSON.parse(v);
    return typeof p?.downloadURL === "string" && typeof p?.storagePath === "string" ? (p as PhotoSubmission) : null;
  } catch {
    return null;
  }
}

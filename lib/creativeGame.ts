import { ref, uploadString, getDownloadURL } from "firebase/storage";
import * as FileSystem from "expo-file-system/legacy";
import { storage } from "./firebase";

// ── Creative Game Engine — media submission model + storage ───────────────────
// The reusable data + storage layer for creative-submission games (Draw
// Together now; Photo Prompt later). A submission's rendered image lives in
// Firebase Storage under a stable, couple-scoped path; only the tokenized
// download URL + small metadata are stored in Firestore (via the existing
// answers subcollection), never the raw image bytes.
//
// Upload path: read the image as base64 and use uploadString(…, "base64"). We do
// NOT use fetch(uri).blob() → uploadBytes: under Hermes that pattern hangs
// indefinitely on file:// URIs (it happens to work for in-memory data: URIs,
// which is why drawings uploaded but photos got stuck on "Submitting…"). Reading
// base64 + uploadString works reliably for BOTH a file:// photo and a data: URI.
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
  // Get the raw bytes as base64. A data: URI already carries them (after the
  // comma); a file:// URI is read off disk. Neither uses fetch()/Blob.
  const base64 = source.startsWith("data:")
    ? source.slice(source.indexOf(",") + 1)
    : await FileSystem.readAsStringAsync(source, { encoding: FileSystem.EncodingType.Base64 });
  if (!base64) throw new Error("empty-image");
  const storageRef = ref(storage, storagePath);
  await uploadString(storageRef, base64, "base64", { contentType });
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

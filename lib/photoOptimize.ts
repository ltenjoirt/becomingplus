import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";

// ── Photo Prompt — upload-copy optimizer (Phase 4D) ───────────────────────────
// Produces a SEPARATE optimized JPEG for upload and NEVER touches the durable
// local draft. Re-encoding through expo-image-manipulator inherently:
//   • bakes in the correct orientation (output is upright, Orientation = 1),
//   • drops all EXIF — including GPS/location — since none is copied forward,
//   • preserves aspect ratio (resize constrains one edge; the other scales),
//   • compresses to keep reveal quality high while landing under the couple
//     Storage rule's 5 MB image ceiling.
// The caller deletes the returned temp file after upload succeeds or fails.
// ──────────────────────────────────────────────────────────────────────────────

const FIRST_MAX_DIM  = 2048;   // high-quality reveal size
const FIRST_COMPRESS = 0.8;
const SECOND_MAX_DIM  = 1600;  // fallback if the first pass is still too big
const SECOND_COMPRESS = 0.6;
const TARGET_MAX_BYTES = 4.5 * 1024 * 1024; // safely under the 5 MB Storage rule

export type OptimizedPhoto = { uri: string; width: number; height: number; size?: number };

async function pass(
  fileUri: string, w: number | undefined, h: number | undefined, maxDim: number, compress: number,
): Promise<OptimizedPhoto> {
  const actions: ImageManipulator.Action[] = [];
  const longest = Math.max(w ?? 0, h ?? 0);
  if (longest > maxDim) {
    // Constrain only the longer edge → aspect ratio preserved, never upscaled.
    actions.push((w ?? 0) >= (h ?? 0) ? { resize: { width: maxDim } } : { resize: { height: maxDim } });
  }
  const res = await ImageManipulator.manipulateAsync(fileUri, actions, {
    compress, format: ImageManipulator.SaveFormat.JPEG,
  });
  let size: number | undefined;
  try { const info: any = await FileSystem.getInfoAsync(res.uri); if (typeof info?.size === "number") size = info.size; } catch {}
  return { uri: res.uri, width: res.width, height: res.height, size };
}

// Optimize `fileUri` (the durable draft image) into a new temp JPEG for upload.
// `srcWidth`/`srcHeight` are used only to avoid upscaling; both may be undefined.
export async function optimizeForUpload(
  fileUri: string, srcWidth?: number, srcHeight?: number,
): Promise<OptimizedPhoto> {
  let out = await pass(fileUri, srcWidth, srcHeight, FIRST_MAX_DIM, FIRST_COMPRESS);
  if (out.size != null && out.size > TARGET_MAX_BYTES) {
    const prev = out;
    // Re-derive from the original (not the first pass) using the known dims to
    // avoid compounding JPEG artifacts; then drop the oversized first pass.
    out = await pass(fileUri, srcWidth ?? prev.width, srcHeight ?? prev.height, SECOND_MAX_DIM, SECOND_COMPRESS);
    await deleteOptimized(prev.uri);
  }
  return out;
}

export async function deleteOptimized(uri: string): Promise<void> {
  try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch {}
}

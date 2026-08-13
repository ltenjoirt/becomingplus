import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { storage } from "./firebase";
import { optimizeForUpload, deleteOptimized } from "./photoOptimize";
import { memoryPhotoPath } from "./singleSeason";

// ─────────────────────────────────────────────────────────────────────────────
// My Single Season — memory photo storage.
//
//   singleSeasonMemories/{accountId}/{memoryId}.jpg
//
// Account-scoped, one object per memory. There is no couple path, no shared
// album, and no second account that could ever be granted read access — the
// Storage rule is a single ownsAccount() check.
//
// Every upload goes through lib/photoOptimize first, which re-encodes to JPEG
// and therefore strips ALL EXIF — including GPS coordinates. A memory photo
// should not silently carry the user's location into the bucket.
//
// The returned `path` is stored on the memory document so the object can be
// deleted exactly, without needing list permission on the bucket.
// ─────────────────────────────────────────────────────────────────────────────

export type UploadedPhoto = { url: string; path: string; aspect?: number };

/**
 * Optimize and upload. Returns null on any failure so the caller can offer a
 * clean retry — a failed photo must never block saving the memory itself.
 */
export async function uploadMemoryPhoto(
  accountId: string,
  memoryId: string,
  localUri: string,
  srcWidth?: number,
  srcHeight?: number,
): Promise<UploadedPhoto | null> {
  let optimizedUri: string | null = null;
  try {
    const optimized = await optimizeForUpload(localUri, srcWidth, srcHeight);
    optimizedUri = optimized.uri;

    const blob = await (await fetch(optimized.uri)).blob();
    const path = memoryPhotoPath(accountId, memoryId);
    const objectRef = ref(storage, path);
    await uploadBytes(objectRef, blob, { contentType: "image/jpeg" });
    const url = await getDownloadURL(objectRef);

    const aspect = optimized.width && optimized.height
      ? optimized.width / optimized.height
      : undefined;
    return { url, path, aspect };
  } catch {
    return null;
  } finally {
    if (optimizedUri) await deleteOptimized(optimizedUri);
  }
}

/** Silent on "already gone" — deleting a memory must not fail on a stale path. */
export async function deleteMemoryPhoto(path: string): Promise<void> {
  try {
    await deleteObject(ref(storage, path));
  } catch (e: any) {
    if (e?.code !== "storage/object-not-found" && __DEV__) {
      console.warn("[SingleSeason] photo delete failed:", e?.code ?? e);
    }
  }
}

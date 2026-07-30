// ── Photo Prompt — selected-photo model + validation + in-memory store ────────
// Phase 4B: the user picks ONE local photo (camera or library) for the active
// Photo Prompt session. The selection stays purely local and editable — no
// upload, no submission, no metadata leaves the device. The in-memory store
// keeps it across normal navigation within the current app session; Phase 4C
// swaps this for durable local persistence across app restart. Nothing here
// stores an image binary in Firestore or exposes the local URI to the partner.
// ──────────────────────────────────────────────────────────────────────────────

export type PhotoSource = "camera" | "library";

export type SelectedPhoto = {
  localUri:         string;      // on-device file URI (never sent to the partner)
  sourceType:       PhotoSource;
  fileName?:        string;
  mimeType?:        string;
  width?:           number;
  height?:          number;
  fileSize?:        number;
  orientation?:     number;
  selectedAt:       string;
  sessionId:        string;
  userId:           string;
  promptId:         string;
  selectionVersion: number;
};

export const PHOTO_SELECTION_VERSION = 1;
const MAX_BYTES = 25 * 1024 * 1024; // 25 MB — reasonable pre-compression ceiling

// A minimal shape of an expo-image-picker asset (only the fields we read).
type PickedAsset = {
  uri?: string; type?: string | null; fileName?: string | null; mimeType?: string | null;
  width?: number; height?: number; fileSize?: number | null; exif?: any;
};

// Validate a picked asset without failing on missing optional metadata (HEIC /
// PNG / JPEG / no extension all pass as long as it's a displayable image).
export function validatePicked(
  asset: PickedAsset | undefined,
  ctx: { source: PhotoSource; sessionId: string; userId: string; promptId: string },
): { ok: true; photo: SelectedPhoto } | { ok: false; error: string } {
  if (!asset?.uri) return { ok: false, error: "That image couldn't be read. Please choose another." };
  if (asset.type && asset.type !== "image") return { ok: false, error: "Please choose a photo, not a video." };
  if (asset.fileSize != null && asset.fileSize > MAX_BYTES) return { ok: false, error: "That photo is too large. Please choose a smaller one." };
  if ((asset.width != null && asset.width <= 0) || (asset.height != null && asset.height <= 0)) return { ok: false, error: "That image looks invalid. Please try another." };
  return {
    ok: true,
    photo: {
      localUri: asset.uri,
      sourceType: ctx.source,
      fileName: asset.fileName ?? undefined,
      mimeType: asset.mimeType ?? undefined,
      width: asset.width,
      height: asset.height,
      fileSize: asset.fileSize ?? undefined,
      orientation: typeof asset.exif?.Orientation === "number" ? asset.exif.Orientation : undefined,
      selectedAt: new Date().toISOString(),
      sessionId: ctx.sessionId, userId: ctx.userId, promptId: ctx.promptId,
      selectionVersion: PHOTO_SELECTION_VERSION,
    },
  };
}

// ── In-memory selection store (Phase 4B) ──────────────────────────────────────
// Keyed per (user, session) so a user's selection never crosses to their
// partner or another session. Survives navigating away and back within the app
// session; cleared on app kill (durable persistence is Phase 4C).
const store = new Map<string, SelectedPhoto>();
const keyOf = (userId: string, sessionId: string) => `${userId}::${sessionId}`;

export function getSelection(userId: string, sessionId: string): SelectedPhoto | null {
  return store.get(keyOf(userId, sessionId)) ?? null;
}
export function setSelection(photo: SelectedPhoto): void {
  store.set(keyOf(photo.userId, photo.sessionId), photo);
}
export function clearSelection(userId: string, sessionId: string): void {
  store.delete(keyOf(userId, sessionId));
}

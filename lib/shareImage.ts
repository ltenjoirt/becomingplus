import { Share, Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import type { ShareCardSpec } from "./shareCard";

// ─────────────────────────────────────────────────────────────────────────────
// Sharing a Becoming+ card as a picture.
//
// One path for every shareable surface — affirmation, verse, finished day —
// because the alternative is each screen writing its own Share.share and them
// drifting apart. A screen supplies the card and the words to fall back on;
// everything below is the same for all of them.
//
// The image is the point. Sharing the words as text produces a grey Messages
// bubble reading "I am becoming more present… Becoming+" — accurate, and
// nothing anyone would want to send. So the PNG is written to a real file and
// handed to the share sheet as an attachment, which is what makes the compose
// window show the square graphic rather than a line of text.
//
// ── Why a file, and not base64 or a URL ─────────────────────────────────────
//
// iOS attaches what a `url` points at. A data: URI is not a file, and a remote
// URL would send a link — both arrive as something other than an image. Writing
// to the cache directory and passing that path is the only form that becomes an
// actual attachment.
//
// ── The text fallback still exists, and is genuinely last ───────────────────
//
// If the export or the write fails, sending the words is better than sending
// nothing. It is a fallback, never the first attempt, and the result says which
// happened so a caller (and a test) can tell them apart.
// ─────────────────────────────────────────────────────────────────────────────

export type ShareOutcome =
  /** The PNG was attached. */
  | { ok: true; mode: "image"; uri: string }
  /** Image sharing failed; the words went instead. */
  | { ok: true; mode: "text" }
  /** The user dismissed the sheet, or it could not be opened. */
  | { ok: false; mode: "image" | "text" };

export type ShareDeps = {
  /** Renders the card and returns base64 PNG, or null on failure. */
  toPng: () => Promise<string | null>;
  /** Names the file and supplies the caption sent beside the image. */
  spec: Pick<ShareCardSpec, "filename" | "caption">;
  /** The words, used ONLY if the image cannot be produced. */
  fallbackText: string;
};

/** Where the temporary PNG lives. Cache, so the OS may reclaim it regardless. */
function cardUri(filename: string): string | null {
  const dir = FileSystem.cacheDirectory;
  return dir ? `${dir}${filename}` : null;
}

/**
 * Share the affirmation as an image, falling back to text.
 *
 * The temporary file is removed after the sheet closes — not before, because
 * the share sheet reads it asynchronously and deleting early produces an empty
 * attachment. Deletion failing is ignored: a stale file in the cache directory
 * is harmless and will be overwritten by the next share.
 */
export async function shareCardImage(deps: ShareDeps): Promise<ShareOutcome> {
  const uri = cardUri(deps.spec.filename);
  let wrote: string | null = null;

  if (uri) {
    try {
      const base64 = await deps.toPng();
      if (base64) {
        // toDataURL may hand back a full data: URI or the payload alone.
        const payload = base64.includes(",") ? base64.slice(base64.indexOf(",") + 1) : base64;
        await FileSystem.writeAsStringAsync(uri, payload, { encoding: "base64" });
        wrote = uri;
      }
    } catch {
      wrote = null;
    }
  }

  if (wrote) {
    try {
      // `url` is the attachment. The caption rides alongside it on platforms
      // that support both, and is deliberately NOT the content — the words are
      // in the picture, and repeating them as text is what this replaced.
      const res = await Share.share(
        Platform.OS === "ios"
          ? { url: wrote, message: deps.spec.caption }
          : { url: wrote, message: deps.spec.caption, title: deps.spec.caption },
      );
      const dismissed = (res as { action?: string }).action === Share.dismissedAction;
      return dismissed ? { ok: false, mode: "image" } : { ok: true, mode: "image", uri: wrote };
    } catch {
      // Fall through to text rather than leaving the user with nothing.
    } finally {
      cleanUp(wrote);
    }
  }

  try {
    const res = await Share.share({ message: deps.fallbackText });
    const dismissed = (res as { action?: string }).action === Share.dismissedAction;
    return dismissed ? { ok: false, mode: "text" } : { ok: true, mode: "text" };
  } catch {
    return { ok: false, mode: "text" };
  }
}

/** Remove the temporary PNG. Best effort — a leftover cache file is harmless. */
export function cleanUp(uri: string | null): void {
  if (!uri) return;
  FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

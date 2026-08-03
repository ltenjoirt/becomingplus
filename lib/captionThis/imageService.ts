import { useEffect, useRef, useState } from "react";
import { ImageSourcePropType } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection } from "../trackedListeners";
import { getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { BUNDLED_IMAGE_DATA } from "../../assets/captionThis/bundledImageData";
import { CaptionImage, fallbackBundledFor } from "./images";

// ── Caption This — remote image pack loader + on-device cache ──────────────────
// Firestore collection `captionThisImages` holds the metadata for remotely-hosted
// image packs (Firebase Storage URLs) so packs can be added/activated WITHOUT an
// app build. Reads are time-boxed and failure-safe: any error/offline/timeout
// returns [] and the game silently uses the bundled pack. Downloaded images are
// cached to disk and reused across sessions. Nothing here ever blocks the game or
// surfaces a technical error.
// ──────────────────────────────────────────────────────────────────────────────

const log = (...a: any[]) => { if (__DEV__) console.log("[CaptionImages]", ...a); };
const RECENT_KEY = "usplus_captionthis_recent";
const RECENT_MAX = 24;
const CACHE_PREFIX = (FileSystem.cacheDirectory ?? "") + "captionthis_";

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

// Stable, filesystem-safe cache path for a remote URL.
function cachePathFor(url: string): string {
  let h = 0; for (let i = 0; i < url.length; i++) h = (Math.imul(31, h) + url.charCodeAt(i)) | 0;
  return `${CACHE_PREFIX}${(h >>> 0).toString(36)}.img`;
}

function isValidRemote(im: any): im is CaptionImage {
  return im && typeof im.id === "string" && typeof im.category === "string" && typeof im.storageUrl === "string" && !!im.storageUrl && im.active !== false;
}

// Remote pack metadata (active only). Time-boxed; never throws — [] on any issue,
// so the caller falls straight back to the bundled pack.
export async function fetchRemoteCaptionImages(timeoutMs = 4000): Promise<CaptionImage[]> {
  try {
    const snap = await withTimeout(getDocs(query(collection(db, "captionThisImages"), where("active", "==", true))), timeoutMs);
    const list = snap.docs.map((d: any) => ({ ...(d.data() as CaptionImage), id: (d.data() as any).id ?? d.id })).filter(isValidRemote);
    log(`fetched ${list.length} remote images`);
    return list;
  } catch (e) { log("remote fetch failed → bundled only", e instanceof Error ? e.message : e); return []; }
}

// The full pool for a game: bundled (always) + any remote packs we could load.
export async function loadCaptionImagePool(bundled: CaptionImage[], timeoutMs = 4000): Promise<CaptionImage[]> {
  const remote = await fetchRemoteCaptionImages(timeoutMs);
  return [...bundled, ...remote];
}

// Download+cache a remote image, returning a local uri (or null on failure).
// Idempotent: a previously-cached file is reused across sessions.
export async function cacheRemoteImage(url: string, timeoutMs = 8000): Promise<string | null> {
  if (!url) return null;
  const path = cachePathFor(url);
  try {
    const info = await FileSystem.getInfoAsync(path);
    if (info.exists && (info.size ?? 1) > 0) return path;                 // already cached
    const res = await withTimeout(FileSystem.downloadAsync(url, path), timeoutMs);
    return res.status === 200 ? path : null;
  } catch (e) { log("download failed", e instanceof Error ? e.message : e); return null; }
}

// Prefetch (download+cache) an image ahead of time — call for the NEXT round so it
// is ready before the current one ends. Bundled images need nothing.
export async function prefetchCaptionImage(img: { storageUrl?: string | null }): Promise<void> {
  if (img?.storageUrl) await cacheRemoteImage(img.storageUrl).catch(() => {});
}

const bundledSource = (key?: string | null): ImageSourcePropType | null =>
  key && BUNDLED_IMAGE_DATA[key] ? { uri: BUNDLED_IMAGE_DATA[key] } : null;

// ── Recently-shown tracking (avoid repeats across games) ──────────────────────
export async function loadRecentImageKeys(): Promise<string[]> {
  try { const raw = await AsyncStorage.getItem(RECENT_KEY); const a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a : []; }
  catch { return []; }
}
export async function rememberImageKeys(keys: string[]): Promise<void> {
  try {
    const prev = await loadRecentImageKeys();
    const next = [...keys, ...prev].filter((k, i, arr) => arr.indexOf(k) === i).slice(0, RECENT_MAX);
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
}

// ── Resolver hook — turns a round's image into a ready-to-render source ────────
// Bundled → instant (offline data URI). Remote → cached/downloaded (time-boxed);
// on ANY failure it falls back to a bundled image for the category. Never returns
// an empty source. `ready` gates the round so it starts only once an image is set.
export type RoundImageRef = { id: string; category: string; description: string; bundledKey?: string | null; storageUrl?: string | null };

export function useResolvedCaptionImage(image: RoundImageRef | null): { source: ImageSourcePropType | null; description: string; ready: boolean } {
  const [source, setSource] = useState<ImageSourcePropType | null>(() => image?.bundledKey ? bundledSource(image.bundledKey) : null);
  const [ready, setReady] = useState<boolean>(() => !!image?.bundledKey && !image?.storageUrl);
  const reqRef = useRef(0);

  useEffect(() => {
    const req = ++reqRef.current;
    if (!image) { setSource(null); setReady(false); return; }
    // Bundled → instant.
    if (image.bundledKey && !image.storageUrl) { setSource(bundledSource(image.bundledKey)); setReady(true); return; }
    // Remote → show nothing (skeleton) until cached/loaded; fall back on failure.
    setReady(false);
    const fallback = () => bundledSource(image.bundledKey) ?? bundledSource(fallbackBundledFor(image.category).bundledKey);
    if (image.storageUrl) {
      cacheRemoteImage(image.storageUrl).then(local => {
        if (reqRef.current !== req) return;                                // a newer image superseded this
        setSource(local ? { uri: local } : fallback());
        setReady(true);
      });
    } else {
      setSource(fallback()); setReady(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image?.id, image?.storageUrl, image?.bundledKey]);

  return { source, description: image?.description ?? "", ready };
}

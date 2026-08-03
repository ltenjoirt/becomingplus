import { BUNDLED_IMAGE_DATA } from "../../assets/captionThis/bundledImageData";
import { CAPTION_CATEGORIES, CAPTION_RANDOM_ID } from "../playTogetherContent/captionThis";

// ── Caption This — hybrid image model + bundled starter pack (pure) ────────────
// Every round shows a REAL image (never a text description or empty box). Images
// come from two sources merged into one pool:
//   • BUNDLED — shipped in the app, offline-forever, the guaranteed fallback.
//   • REMOTE  — Firebase Storage URLs described by Firestore metadata, added
//               without an app build (see lib/captionThis/imageService.ts).
// This file owns the data shape, the bundled pack, and the pure selection rules
// (active-only, by category, avoid recent / back-to-back repeats). No Firebase.
// ──────────────────────────────────────────────────────────────────────────────

export type CaptionContentRating = "everyone" | "couples";

export type CaptionImage = {
  id:            string;
  category:      string;               // a real category id (never "random")
  description:   string;               // accessibility ONLY — never shown in place of the image
  active:        boolean;              // deactivated images are never chosen (admin toggle)
  dateAdded:     string;
  contentRating: CaptionContentRating;
  tags?:         string[];             // optional caption-deck tags
  bundledKey?:   string;               // key into BUNDLED_IMAGE_DATA (offline data URI)
  storageUrl?:   string;               // Firebase Storage download URL (remote)
};

// The stable visual identity of an image — used for de-duping / no-repeat.
export function imageKey(img: { bundledKey?: string | null; storageUrl?: string | null; id: string }): string {
  return img.bundledKey ?? img.storageUrl ?? img.id;
}

// ── Bundled starter pack ──────────────────────────────────────────────────────
// Original, license-free gradient tiles (no text, no marks) so the game works the
// instant the app is installed, fully offline. Curated funny photos are delivered
// through the remote pack; these are the permanent safety net.
const TILE_KEYS = Object.keys(BUNDLED_IMAGE_DATA); // tile1..tileN

const REAL_CATEGORIES = CAPTION_CATEGORIES.filter(c => c.id !== CAPTION_RANDOM_ID);
const PER_CATEGORY = 4;

export const CAPTION_BUNDLED_IMAGES: CaptionImage[] = REAL_CATEGORIES.flatMap((cat, ci) =>
  Array.from({ length: PER_CATEGORY }, (_, i) => ({
    id:            `bundled_${cat.id}_${i + 1}`,
    category:      cat.id,
    description:   `A lighthearted ${cat.name.toLowerCase()} scene to caption together.`,
    active:        true,
    dateAdded:     "2026-08-01T00:00:00.000Z",
    contentRating: "everyone" as const,
    tags:          [cat.id, "bundled"],
    // Spread tiles so each category has PER_CATEGORY visually-distinct images.
    bundledKey:    TILE_KEYS[(ci * PER_CATEGORY + i) % TILE_KEYS.length],
  })),
);

// A guaranteed bundled fallback for a category (or any bundled image otherwise).
export function fallbackBundledFor(categoryId: string): CaptionImage {
  return CAPTION_BUNDLED_IMAGES.find(im => im.category === categoryId) ?? CAPTION_BUNDLED_IMAGES[0];
}

// ── Pure selection ────────────────────────────────────────────────────────────
function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Active images for a category (Random / unknown → across all categories).
export function activeImages(pool: CaptionImage[], categoryId: string): CaptionImage[] {
  return (pool ?? []).filter(im =>
    im.active && (!categoryId || categoryId === CAPTION_RANDOM_ID || im.category === categoryId),
  );
}

// Pick `count` images for a round set: prefer ones not shown recently, and never
// the same image back-to-back. Reuses images (no crash) when the pool is small,
// but keeps consecutive rounds visually different. Always non-empty as long as
// the pool has ≥1 active image (bundled guarantees that).
export function pickCaptionImages(
  pool: CaptionImage[], categoryId: string, count: number, recentKeys: string[] = [], rand: () => number = Math.random,
): CaptionImage[] {
  const cands = activeImages(pool, categoryId);
  if (cands.length === 0) return [];
  const recent = new Set(recentKeys);
  // Not-recently-shown first, otherwise shuffled.
  const ordered = shuffle(cands, rand).sort((a, b) => (recent.has(imageKey(a)) ? 1 : 0) - (recent.has(imageKey(b)) ? 1 : 0));
  const out: CaptionImage[] = [];
  let i = 0, prev: string | null = null, guard = 0;
  while (out.length < count && guard < count * 20 + 20) {
    guard++;
    const cand = ordered[i % ordered.length]; i++;
    if (ordered.length > 1 && imageKey(cand) === prev) continue; // no immediate repeat
    out.push(cand); prev = imageKey(cand);
  }
  return out;
}

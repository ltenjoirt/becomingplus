/**
 * Caption This — hybrid image model: bundled starter pack + the pure selection
 * rules (active-only, by-category, avoid recent / back-to-back repeats). No
 * Firebase here — this is the offline-safe core that guarantees every round has a
 * real image.
 */
import {
  CAPTION_BUNDLED_IMAGES, activeImages, pickCaptionImages, fallbackBundledFor,
  imageKey, CaptionImage,
} from "../lib/captionThis/images";
import { CAPTION_CATEGORIES, CAPTION_RANDOM_ID } from "../lib/playTogetherContent/captionThis";

const seq = (n: number) => { let i = 0; return () => (i++ % n) / n; }; // deterministic rand

describe("bundled starter pack", () => {
  it("ships a real (offline) image for every non-random category", () => {
    const realCats = CAPTION_CATEGORIES.filter(c => c.id !== CAPTION_RANDOM_ID);
    for (const c of realCats) {
      const imgs = activeImages(CAPTION_BUNDLED_IMAGES, c.id);
      expect(imgs.length).toBeGreaterThan(0);
      for (const im of imgs) {
        expect(im.bundledKey).toBeTruthy();          // resolvable to a real offline image
        expect(im.active).toBe(true);
      }
    }
  });

  it("fallbackBundledFor always returns a bundled image for the category", () => {
    const fb = fallbackBundledFor("pets");
    expect(fb.category).toBe("pets");
    expect(fb.bundledKey).toBeTruthy();
    // unknown category still yields *some* bundled image (never undefined)
    expect(fallbackBundledFor("does_not_exist").bundledKey).toBeTruthy();
  });
});

describe("activeImages filtering", () => {
  const pool: CaptionImage[] = [
    { id: "a", category: "pets", description: "", active: true, dateAdded: "", contentRating: "everyone", bundledKey: "tile1" },
    { id: "b", category: "pets", description: "", active: false, dateAdded: "", contentRating: "everyone", bundledKey: "tile2" },
    { id: "c", category: "food", description: "", active: true, dateAdded: "", contentRating: "everyone", bundledKey: "tile3" },
  ];

  it("excludes deactivated images", () => {
    expect(activeImages(pool, "pets").map(i => i.id)).toEqual(["a"]);
  });

  it("filters by category, but Random spans all categories", () => {
    expect(activeImages(pool, "food").map(i => i.id)).toEqual(["c"]);
    expect(activeImages(pool, CAPTION_RANDOM_ID).map(i => i.id).sort()).toEqual(["a", "c"]);
  });
});

describe("pickCaptionImages", () => {
  it("returns the requested count, all real images, never empty", () => {
    const picks = pickCaptionImages(CAPTION_BUNDLED_IMAGES, "pets", 8, [], seq(7));
    expect(picks).toHaveLength(8);
    for (const p of picks) expect(p.bundledKey ?? p.storageUrl).toBeTruthy();
  });

  it("never repeats the same image back-to-back when >1 candidate exists", () => {
    const picks = pickCaptionImages(CAPTION_BUNDLED_IMAGES, "pets", 8, [], seq(5));
    for (let i = 1; i < picks.length; i++) {
      expect(imageKey(picks[i])).not.toBe(imageKey(picks[i - 1]));
    }
  });

  it("prefers images not shown recently", () => {
    const cands = activeImages(CAPTION_BUNDLED_IMAGES, "pets");
    const recent = [imageKey(cands[0])];
    // With plenty of non-recent options, the first pick should avoid the recent one.
    const picks = pickCaptionImages(CAPTION_BUNDLED_IMAGES, "pets", 3, recent, () => 0);
    expect(imageKey(picks[0])).not.toBe(recent[0]);
  });

  it("only ever picks active images from the chosen category", () => {
    const picks = pickCaptionImages(CAPTION_BUNDLED_IMAGES, "food", 6, [], seq(4));
    for (const p of picks) { expect(p.active).toBe(true); expect(p.category).toBe("food"); }
  });

  it("returns [] for an empty pool (caller falls back to bundled)", () => {
    expect(pickCaptionImages([], "pets", 8, [], () => 0)).toEqual([]);
  });
});

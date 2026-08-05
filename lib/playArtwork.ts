import { Asset } from "expo-asset";
import { useEffect, useState } from "react";

import { GAME_HERO_IMAGES } from "../components/play/GameArtwork";

// ─────────────────────────────────────────────────────────────────────────────
// playArtwork — preloads every Play Together hero illustration BEFORE the screen
// shows its cards, so artwork never pops in a beat after the card renders.
//
// The sources are the module-level `require()`d PNGs (stable references — never
// recreated). `Asset.loadAsync` caches them to disk once; combined with
// expo-image's memory+disk cache, the images then paint instantly on first
// render and stay cached, so returning to Play Together is immediate and nothing
// is ever re-downloaded unless the bundled asset itself changes.
//
// The preload runs exactly once per app session (module-level promise), so the
// second visit is already "ready" with no wait.
// ─────────────────────────────────────────────────────────────────────────────

const HERO_SOURCES = Object.values(GAME_HERO_IMAGES).filter(
  (s): s is number => typeof s === "number",
);

let readyPromise: Promise<void> | null = null;
let cachedReady = false;

/** Preload all hero artwork once. Never rejects — a preload failure must not
 *  block the UI (the cards still render; expo-image handles the miss). */
export function preloadPlayArtwork(): Promise<void> {
  if (!readyPromise) {
    readyPromise = Asset.loadAsync(HERO_SOURCES)
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
        cachedReady = true;
      });
  }
  return readyPromise;
}

/** True once every hero illustration has been cached. Ready is sticky across the
 *  session, so re-opening the screen returns `true` immediately. */
export function usePlayArtworkReady(): boolean {
  const [ready, setReady] = useState(cachedReady);

  useEffect(() => {
    if (cachedReady) {
      if (!ready) setReady(true);
      return;
    }
    let active = true;
    preloadPlayArtwork().then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  return ready;
}

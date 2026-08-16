import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { CarryCard } from "./carryFeed";

// ─────────────────────────────────────────────────────────────────────────────
// Saved Carry prompts.
//
// The heart on /carry. A prompt lands on the right day for someone and they
// want to keep it — that is the whole feature, and it is deliberately the
// smallest thing that can be true.
//
// ── What is stored ───────────────────────────────────────────────────────────
//
// The words, their kind, the identity it was carried for, and when. The identity is kept because a saved prompt without it
// is a fortune cookie: the point of the collection is "these are the things
// that helped when I was trying to be patient".
//
// ── Local, for now ───────────────────────────────────────────────────────────
//
// AsyncStorage only. Every other Becoming+ store is local-first with a
// Firestore mirror, and this will want the same when saved prompts get a screen
// to live on — that means a subcollection, security rules, and a sweep on
// account deletion, none of which should be invented before the interaction is
// proven. The key IS registered in `becomingLocalKeys`, so a reset already
// clears it and nothing is orphaned on the device in the meantime.
//
// ── Keyed by the words ───────────────────────────────────────────────────────
//
// `CarryCard.id` is content-addressed (see lib/carryFeed), so saving is stable
// across days, identities and library reorders. Saving the same thought twice
// is the same entry, which is what a heart on a piece of writing should mean.
// ─────────────────────────────────────────────────────────────────────────────

export const CARRY_SAVED_KEY = "becomingplus_carry_saved_v1";

export type SavedCarry = {
  id: string;
  kind: CarryCard["kind"];
  label: string;
  text: string;
  /**
   * Kept on the type for entries saved before Carry dropped its Scripture
   * cards. Nothing writes it now; a stored one still reads back.
   */
  reference?: string;
  /** The word it was carried for the day it was saved. */
  identity: string;
  /** ISO timestamp. */
  savedAt: string;
};

export type SavedCarryMap = Record<string, SavedCarry>;

/**
 * PRACTICE became TIP, and the id carries the kind.
 *
 * `carryPieceId` is content-addressed as `carry_<kind>_<hash of the words>`, so
 * renaming the kind renames every id built from it — and a heart is stored
 * under that id. Without this, every saved practice card would quietly stop
 * matching the card it came from: still on disk, no longer filled in.
 *
 * The words are unchanged, so the hash is unchanged: this is a prefix swap, and
 * the entry it produces is the one the new id would have produced anyway. Runs
 * on read, writes nothing extra, and is a no-op once there is nothing left to
 * rename.
 */
export function migrateSavedCarry(saved: SavedCarryMap): SavedCarryMap {
  const out: SavedCarryMap = {};
  for (const [id, entry] of Object.entries(saved)) {
    const renamed = id.startsWith("carry_practice_")
      ? `carry_tip_${id.slice("carry_practice_".length)}`
      : id;
    out[renamed] = {
      ...entry,
      id:    renamed,
      kind:  (entry.kind as string) === "practice" ? "tip" : entry.kind,
      label: entry.label === "PRACTICE" ? "TIP" : entry.label,
    };
  }
  return out;
}

/** What goes into the store for a card. Pure, so the shape can be tested. */
export function savedCarryFor(
  card: CarryCard,
  identity: string | null | undefined,
  at: Date,
): SavedCarry {
  return {
    id:        card.id,
    kind:      card.kind,
    label:     card.label,
    text:      card.text,
    identity:  (identity ?? "").trim(),
    savedAt:   at.toISOString(),
  };
}

/** Save if unsaved, remove if saved. Pure — the caller persists the result. */
export function toggleSavedCarry(
  saved: SavedCarryMap,
  card: CarryCard,
  identity: string | null | undefined,
  at: Date,
): SavedCarryMap {
  if (saved[card.id]) {
    const { [card.id]: _removed, ...rest } = saved;
    return rest;
  }
  return { ...saved, [card.id]: savedCarryFor(card, identity, at) };
}

/** Newest first. The order a collection of saved things is read in. */
export function savedCarryList(saved: SavedCarryMap): SavedCarry[] {
  return Object.values(saved).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/**
 * The store, as a hook.
 *
 * Optimistic: the heart fills on tap and the write follows. A failed write
 * leaves the app's state ahead of the disk until the next launch, which is the
 * right trade for a bookmark — blocking the UI on AsyncStorage to be certain a
 * heart is durable would be the wrong kind of careful.
 */
export function useSavedCarry() {
  const [saved, setSaved] = useState<SavedCarryMap>({});
  const [loading, setLoading] = useState(true);
  // The hydration guard: an early toggle must not be overwritten by the load
  // that was already in flight when it happened.
  const touched = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(CARRY_SAVED_KEY)
      .then(raw => {
        if (raw && !touched.current) {
          try { setSaved(migrateSavedCarry(JSON.parse(raw))); } catch {}
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggle = useCallback((card: CarryCard, identity: string | null | undefined) => {
    touched.current = true;
    setSaved(prev => {
      const next = toggleSavedCarry(prev, card, identity, new Date());
      AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  return { saved, loading, toggle };
}

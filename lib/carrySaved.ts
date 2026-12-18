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

/**
 * What can be saved.
 *
 * Two things now: a SPEAK LIFE affirmation from the Foundation, and a WORDS TO
 * CARRY quote from the main screen. The older kinds — THOUGHT and TIP — are
 * still in the union because they are still on people's devices; nothing writes
 * them any more.
 */
export type SavedKind = CarryCard["kind"] | "quote";

/**
 * The shape anything saveable has to present.
 *
 * A structural type rather than a union of concrete cards, so the Foundation's
 * affirmation and a quote can both be saved without this module importing
 * either of their content libraries.
 */
export type SaveableCard = {
  id: string;
  kind: SavedKind;
  /** The heading the card showed — SPEAK LIFE, WORDS TO CARRY. */
  label: string;
  text: string;
  /** A quote's speaker. Absent for everything else. */
  attribution?: string | null;
};

export type SavedCarry = {
  id: string;
  kind: SavedKind;
  label: string;
  text: string;
  /**
   * Who said it — quotes only.
   *
   * Stored with the words rather than looked up on read: the Saved page must be
   * able to render an entry truthfully even if that quote is one day removed
   * from the library.
   */
  attribution?: string;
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
  card: SaveableCard,
  identity: string | null | undefined,
  at: Date,
): SavedCarry {
  const entry: SavedCarry = {
    id:        card.id,
    kind:      card.kind,
    label:     card.label,
    text:      card.text,
    identity:  (identity ?? "").trim(),
    savedAt:   at.toISOString(),
  };
  // Only when there is one: an undefined field would be written to Firestore
  // as a null by some paths and read back as a visible empty attribution.
  if (card.attribution?.trim()) entry.attribution = card.attribution.trim();
  return entry;
}

/** Save if unsaved, remove if saved. Pure — the caller persists the result. */
export function toggleSavedCarry(
  saved: SavedCarryMap,
  card: SaveableCard,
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

/** Remove one entry by id. Pure — the caller persists the result. */
export function removeSavedCarry(saved: SavedCarryMap, id: string): SavedCarryMap {
  if (!saved[id]) return saved;
  const { [id]: _gone, ...rest } = saved;
  return rest;
}

/** The saved entries of one kind, newest first. `null` means every kind. */
export function savedCarryOfKind(
  saved: SavedCarryMap,
  kind: SavedKind | null,
): SavedCarry[] {
  const all = savedCarryList(saved);
  return kind ? all.filter(e => e.kind === kind) : all;
}

// ─────────────────────────────────────────────────────────────────────────────
// One store, shared by every screen that reads it.
//
// Carry has the bookmark and Saved has the list, and the two are different
// screens. With per-component state they would each hold their own copy: remove
// something on Saved, go back, and Carry would still show it as saved until the
// app relaunched.
//
// So the map lives in the module and components subscribe to it. Small enough
// not to need a context provider, and it keeps `useSavedCarry`'s shape — a
// caller cannot tell the difference except that the answer is now always
// current.
// ─────────────────────────────────────────────────────────────────────────────

let store: SavedCarryMap = {};
let hydrated = false;
let hydrating: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: SavedCarryMap) {
  store = next;
  for (const l of listeners) l();
}

/** Load once per launch, migrating whatever is already on the device. */
function hydrate(): Promise<void> {
  if (hydrated) return Promise.resolve();
  if (hydrating) return hydrating;
  hydrating = AsyncStorage.getItem(CARRY_SAVED_KEY)
    .then(raw => {
      if (raw) {
        // migrateSavedCarry runs on read: entries written before PRACTICE
        // became TIP still match the cards they came from.
        try { publish(migrateSavedCarry(JSON.parse(raw))); } catch {}
      }
    })
    .catch(() => {})
    .finally(() => { hydrated = true; hydrating = null; });
  return hydrating;
}

function persist(next: SavedCarryMap) {
  publish(next);
  AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(next)).catch(() => {});
}

/** Reset the module store. Tests only — a launch starts empty anyway. */
export function __resetSavedCarry() {
  store = {}; hydrated = false; hydrating = null; listeners.clear();
}

/**
 * The store, as a hook.
 *
 * Optimistic: the bookmark fills on tap and the write follows. A failed write
 * leaves the app's state ahead of the disk until the next launch, which is the
 * right trade for a bookmark — blocking the UI on AsyncStorage to be certain a
 * bookmark is durable would be the wrong kind of careful.
 */
export function useSavedCarry() {
  const [saved, setSaved] = useState<SavedCarryMap>(store);
  const [loading, setLoading] = useState(!hydrated);

  useEffect(() => {
    const sync = () => setSaved(store);
    listeners.add(sync);
    hydrate().then(() => { sync(); setLoading(false); });
    return () => { listeners.delete(sync); };
  }, []);

  const toggle = useCallback((card: SaveableCard, identity: string | null | undefined) => {
    persist(toggleSavedCarry(store, card, identity, new Date()));
  }, []);

  const remove = useCallback((id: string) => {
    persist(removeSavedCarry(store, id));
  }, []);

  return { saved, loading, toggle, remove };
}

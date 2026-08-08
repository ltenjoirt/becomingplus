import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Ionicons } from "@expo/vector-icons";
import { db } from "./firebase";
import { doc, onSnapshot, setDoc, getDoc } from "firebase/firestore";
import { REWARD_POOL, CONSEQUENCE_POOL, OutcomePoolItem } from "../constants/outcomePool";

// ─────────────────────────────────────────────────────────────────────────────
// Challenge Settings data layer — the couple's personalized pool of rewards and
// consequences that feed the post-challenge wheels.
//
// The DEFAULTS are the app's REAL, existing options — sourced verbatim from
// constants/outcomePool.ts (the same curated bank the shuffle-bag randomizer
// already draws from), NOT a hand-written list. Stable ids come straight from
// that pool (r-*/c-*), so every canonical option — including Passenger
// Princess/King — is present with its real icon and wording.
//
// Each item is saved (name, description, on/off, custom-or-default). The wheel
// draws only from ENABLED items. The couple can toggle, edit, add, or delete
// freely; on load we MERGE the couple's saved pool with the defaults so newly
// introduced official options appear without ever discarding the couple's
// enable/disable choices or their custom entries.
//
// Persisted on the shared couple document in Firestore so both partners see and
// edit the same pool (AsyncStorage is a local cache / offline + solo fallback).
// ─────────────────────────────────────────────────────────────────────────────

type IconName = React.ComponentProps<typeof Ionicons>["name"];

export type WheelKind = "reward" | "consequence";

export type ChallengeSettingItem = {
  id:           string;
  name:         string;
  description?: string;
  icon:         IconName;
  enabled:      boolean;
  isCustom:     boolean;
};

// A few default options get friendlier Challenge-Settings wording than their raw
// pool label (the pool itself is left untouched — GoalWizard still uses it).
const DEFAULT_OVERRIDES: Record<string, { name?: string; description?: string }> = {
  "r-passenger": {
    name:        "Passenger Princess / King",
    description: "Winner gets driven around while the loser handles the ride.",
  },
};

// Map the canonical outcome-pool bank → Challenge Settings items (enabled by
// default, non-custom). Keeps the pool's stable id, icon, and description.
function fromPool(item: OutcomePoolItem): ChallengeSettingItem {
  const override = DEFAULT_OVERRIDES[item.id];
  return {
    id:          item.id,
    name:        override?.name ?? item.label,
    description: override?.description ?? item.description,
    icon:        item.icon as IconName,
    enabled:     true,
    isCustom:    false,
  };
}

// DEFAULT_REWARDS = the full reward bank.
export const DEFAULT_REWARDS: ChallengeSettingItem[] = REWARD_POOL.map(fromPool);

// DEFAULT_CONSEQUENCES is a small, high-quality curated subset. Two whole
// categories are deliberately kept OUT of default consequences:
//   • Household chores — Chore Blitz owns those; a chore on the consequence
//     wheel (maybe already done) is nonsensical.
//   • Faith activities — practicing faith must NEVER be framed as a punishment
//     for losing. Prayer/Scripture/devotionals belong to Grow / Live Your Faith,
//     never here.
// Consequences are fun, playful, lighthearted stakes — "I lost, so now I do
// something fun for you." Couples can still add anything (a chore, a prayer,
// whatever they want) via "+ Add Your Own Consequence"; we simply don't ship
// chores or faith as default consequences. Removed items still exist in the
// underlying pool for GoalWizard.
const CONSEQUENCE_DEFAULT_IDS = [
  "c-winnerchoose", // Winner Chooses the Consequence
  "c-compliments",  // Compliment the Winner 10 Times
  "c-breakfast",    // Serve Breakfast in Bed Tomorrow
  "c-massage",      // Give a 5-Minute Massage
  "c-coffee",       // Buy Your Partner Coffee
  "c-dessert",      // Buy Dessert
  "c-lunch",        // Buy Lunch
  "c-drink",        // Buy Their Favorite Drink
  "c-datenight",    // Pay for Date Night
  "c-gift",         // Surprise Gift (Under $25)
  "c-hat",          // Wear the Goofy Hat at Dinner
] as const;

export const DEFAULT_CONSEQUENCES: ChallengeSettingItem[] = CONSEQUENCE_DEFAULT_IDS
  .map(id => CONSEQUENCE_POOL.find(c => c.id === id))
  .filter((c): c is OutcomePoolItem => !!c)
  .map(fromPool);

export function defaultsFor(kind: WheelKind): ChallengeSettingItem[] {
  return kind === "reward" ? DEFAULT_REWARDS : DEFAULT_CONSEQUENCES;
}

// Merge the couple's saved pool with the official defaults:
//   • Official defaults appear (in canonical order), so a couple missing any
//     real option — e.g. after the earlier incomplete list — gets it restored.
//   • For a default the couple already saved, THEIR version wins (preserves
//     their enable/disable + any edits).
//   • Custom entries (isCustom) are always kept.
//   • De-duplicated by id — the same option never appears twice.
// A saved NON-custom item that is not an official default (e.g. a stale seed
// from a previous version) is dropped, since it's not real app data and cannot
// be deleted from the UI; genuine custom entries are never touched.
export function mergeWithDefaults(
  saved: ChallengeSettingItem[], kind: WheelKind, removedIds: readonly string[] = [],
): ChallengeSettingItem[] {
  const removed   = new Set(removedIds);
  const defaults  = defaultsFor(kind);
  const savedById = new Map(saved.map(it => [it.id, it]));
  const out: ChallengeSettingItem[] = [];
  const seen = new Set<string>();

  for (const def of defaults) {
    // Default the couple has explicitly deleted — kept out of their list, but
    // the global default record is untouched (it's only in removedIds), so it
    // can be restored later.
    if (removed.has(def.id)) { seen.add(def.id); continue; }
    const mine = savedById.get(def.id);
    out.push(mine ? { ...def, ...mine, isCustom: false } : def);
    seen.add(def.id);
  }
  for (const it of saved) {
    if (seen.has(it.id) || !it.isCustom) continue;
    out.push(it);
    seen.add(it.id);
  }
  return out;
}

// The couple's deleted defaults, resolved back to their full items (name/icon)
// for the "Restore Removed Defaults" list. Ignores ids that aren't real
// defaults (e.g. a since-renamed id).
export function removedDefaultItems(kind: WheelKind, removedIds: readonly string[]): ChallengeSettingItem[] {
  const byId = new Map(defaultsFor(kind).map(d => [d.id, d]));
  return removedIds.map(id => byId.get(id)).filter((d): d is ChallengeSettingItem => !!d);
}

// Generic icon assigned to brand-new custom items.
export function customIconFor(kind: WheelKind): IconName {
  return kind === "reward" ? "gift-outline" : "flame-outline";
}

const STORAGE_KEYS: Record<WheelKind, string> = {
  reward:      "usplus_challenge_rewards_v1",
  consequence: "usplus_challenge_consequences_v1",
};

// Ids of DEFAULT options this couple has deleted (kept separate so defaults are
// never physically destroyed — just filtered out until restored).
const REMOVED_STORAGE_KEYS: Record<WheelKind, string> = {
  reward:      "usplus_challenge_removed_reward_ids_v1",
  consequence: "usplus_challenge_removed_consequence_ids_v1",
};

export async function loadRemovedIds(kind: WheelKind): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(REMOVED_STORAGE_KEYS[kind]);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export async function saveRemovedIds(kind: WheelKind, ids: readonly string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(REMOVED_STORAGE_KEYS[kind], JSON.stringify(ids));
  } catch {
    // Best-effort.
  }
}

export async function loadItems(kind: WheelKind): Promise<ChallengeSettingItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS[kind]);
    const removedIds = await loadRemovedIds(kind);
    const parsed = raw ? JSON.parse(raw) : [];
    const savedArr = Array.isArray(parsed) ? (parsed as ChallengeSettingItem[]) : [];
    return mergeWithDefaults(savedArr, kind, removedIds);
  } catch {
    return defaultsFor(kind);
  }
}

export async function saveItems(kind: WheelKind, items: ChallengeSettingItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS[kind], JSON.stringify(items));
  } catch {
    // Best-effort; a failed write just means this change isn't persisted yet.
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Couple-shared persistence (Firestore).
//
// The pool belongs to the COUPLE, not one device: it lives on the shared couple
// document so both partners see and edit the same rewards/consequences, and any
// change one partner makes streams to the other in real time via onSnapshot.
//
// `coupleKey` is the couple id when paired (falls back to the user's own invite
// code when solo — that solo doc simply isn't shared with anyone). The couples
// wildcard security rule already grants members read/write here, so no rules
// change is needed. AsyncStorage (above) stays as a local cache/offline
// fallback and for solo users whose couple document doesn't exist server-side.
// ─────────────────────────────────────────────────────────────────────────────

export type ChallengeSettingsData = {
  rewards:               ChallengeSettingItem[];
  consequences:          ChallengeSettingItem[];
  removedRewardIds:      string[];
  removedConsequenceIds: string[];
};

function poolsRef(coupleKey: string) {
  return doc(db, "couples", coupleKey, "challengeSettings", "wheels");
}

const FIELD: Record<WheelKind, "rewards" | "consequences"> = {
  reward:      "rewards",
  consequence: "consequences",
};

const REMOVED_FIELD: Record<WheelKind, "removedRewardIds" | "removedConsequenceIds"> = {
  reward:      "removedRewardIds",
  consequence: "removedConsequenceIds",
};

function readRemoved(data: Record<string, unknown> | undefined, kind: WheelKind): string[] {
  const arr = data?.[REMOVED_FIELD[kind]];
  return Array.isArray(arr) ? (arr as string[]) : [];
}

// Firestore rejects `undefined` field values, so drop empty descriptions.
function sanitize(items: ChallengeSettingItem[]): Record<string, unknown>[] {
  return items.map(i => {
    const o: Record<string, unknown> = {
      id: i.id, name: i.name, icon: i.icon, enabled: !!i.enabled, isCustom: !!i.isCustom,
    };
    if (i.description) o.description = i.description;
    return o;
  });
}

function readPool(data: Record<string, unknown> | undefined, kind: WheelKind): ChallengeSettingItem[] {
  const arr = data?.[FIELD[kind]];
  const savedArr = Array.isArray(arr) ? (arr as ChallengeSettingItem[]) : [];
  // Always merge (even with no saved items) so the couple's removed defaults are
  // filtered out consistently.
  return mergeWithDefaults(savedArr, kind, readRemoved(data, kind));
}

// Live subscription to the couple's pools. Fires immediately with the current
// value (or defaults when the doc/field is missing) and again on every change
// from either partner. Errors (offline / permissions) are swallowed so the
// caller keeps whatever it already had.
export function subscribeChallengeSettings(
  coupleKey: string,
  cb: (data: ChallengeSettingsData) => void,
): () => void {
  return onSnapshot(
    poolsRef(coupleKey),
    snap => {
      const data = snap.exists() ? (snap.data() as Record<string, unknown>) : undefined;
      cb({
        rewards:               readPool(data, "reward"),
        consequences:          readPool(data, "consequence"),
        removedRewardIds:      readRemoved(data, "reward"),
        removedConsequenceIds: readRemoved(data, "consequence"),
      });
    },
    () => { /* offline / permission error — keep current state */ },
  );
}

// Persist one pool to the shared couple doc (merge, so the other pool is
// untouched). Best-effort: a solo user without a server-side couple doc simply
// keeps the local AsyncStorage copy.
export async function saveChallengeItemsRemote(
  coupleKey: string, kind: WheelKind, items: ChallengeSettingItem[],
): Promise<void> {
  try {
    await setDoc(poolsRef(coupleKey), { [FIELD[kind]]: sanitize(items) }, { merge: true });
  } catch {
    // Ignored — AsyncStorage still holds the change.
  }
}

// Persist the couple's list of deleted-default ids to the shared couple doc.
export async function saveRemovedDefaultIdsRemote(
  coupleKey: string, kind: WheelKind, ids: readonly string[],
): Promise<void> {
  try {
    await setDoc(poolsRef(coupleKey), { [REMOVED_FIELD[kind]]: [...ids] }, { merge: true });
  } catch {
    // Ignored — AsyncStorage still holds the change.
  }
}

// Enabled option names for a wheel draw, de-duplicated (no option appears twice
// on the wheel). Reads the shared couple doc first, falls back to the local
// cache, then to the seeded defaults — so a draw is never left with an empty
// pool.
export async function getEnabledPool(coupleKey: string | null, kind: WheelKind): Promise<string[]> {
  let list: ChallengeSettingItem[] | null = null;
  if (coupleKey) {
    try {
      const snap = await getDoc(poolsRef(coupleKey));
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        const arr  = data[FIELD[kind]];
        const savedArr = Array.isArray(arr) ? (arr as ChallengeSettingItem[]) : [];
        // Merge with the couple's removed-default ids so deleted defaults never
        // reach the wheel.
        list = mergeWithDefaults(savedArr, kind, readRemoved(data, kind));
      }
    } catch { /* fall through to local cache */ }
  }
  if (!list) {
    try { list = await loadItems(kind); } catch { /* fall through to defaults */ }
  }
  if (!list || list.length === 0) list = defaultsFor(kind);
  return enabledNames(list);
}

// Enabled names, trimmed and de-duplicated. Shared by the draw pool and the
// visible wheel slices so they always agree.
export function enabledNames(items: ChallengeSettingItem[]): string[] {
  const names = items.filter(i => i.enabled).map(i => (i.name ?? "").trim()).filter(Boolean);
  return Array.from(new Set(names));
}

import AsyncStorage from "@react-native-async-storage/async-storage";

// ── Play History local prefs (Phase 7A) ───────────────────────────────────────
// Favorited history entries and the last-selected filter, stored locally on
// AsyncStorage (no schema change, no history-doc writes, nothing to migrate).
// Favorites are a set of history entry ids per couple. Phase 7B may promote
// these to shared/pinned; for now they're a lightweight local star.
// ──────────────────────────────────────────────────────────────────────────────

const favKey = (coupleId: string) => `playHistoryFavorites:${coupleId}`;
const FILTER_KEY = "playHistoryFilter:v1";

export async function loadFavorites(coupleId: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(favKey(coupleId));
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch { return new Set(); }
}

export async function saveFavorites(coupleId: string, favorites: Set<string>): Promise<void> {
  try { await AsyncStorage.setItem(favKey(coupleId), JSON.stringify([...favorites])); } catch {}
}

export async function loadHistoryFilter(): Promise<string | null> {
  try { return await AsyncStorage.getItem(FILTER_KEY); } catch { return null; }
}

export async function saveHistoryFilter(filter: string): Promise<void> {
  try { await AsyncStorage.setItem(FILTER_KEY, filter); } catch {}
}

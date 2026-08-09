import AsyncStorage from "@react-native-async-storage/async-storage";

// ── Play History local prefs (Phase 7A) ───────────────────────────────────────
// Favorited history entries and the last-selected filter, stored locally on
// AsyncStorage (no schema change, no history-doc writes, nothing to migrate).
// Favorites are a set of history entry ids per couple. Phase 7B may promote
// these to shared/pinned; for now they're a lightweight local star.
// ──────────────────────────────────────────────────────────────────────────────

const favKey = (accountId: string) => `playHistoryFavorites:${accountId}`;
const FILTER_KEY = "playHistoryFilter:v1";

export async function loadFavorites(accountId: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(favKey(accountId));
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch { return new Set(); }
}

export async function saveFavorites(accountId: string, favorites: Set<string>): Promise<void> {
  try { await AsyncStorage.setItem(favKey(accountId), JSON.stringify([...favorites])); } catch {}
}

export async function loadHistoryFilter(): Promise<string | null> {
  try { return await AsyncStorage.getItem(FILTER_KEY); } catch { return null; }
}

export async function saveHistoryFilter(filter: string): Promise<void> {
  try { await AsyncStorage.setItem(FILTER_KEY, filter); } catch {}
}

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { doc, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import {
  DatePreferences, FavoriteRestaurant, PriceLevel,
  MAX_RESTAURANTS, MAX_ACTIVITIES, makeId,
} from "../constants/dateActivities";
import { computeCoupleInterests } from "../lib/dateCategoryPrefs";

// ── Date Preferences — shared couple profile ─────────────────────────────────
// Stores the couple's Date Night personalization (favorite restaurants +
// activities + budget/time/energy/style/kids) on the SHARED couple document at
// couples/{coupleId}.datePreferences, so both partners always see — and edit —
// the same preferences across devices. Mirrors the RelationshipSnapshotContext
// shared-field pattern exactly (onSnapshot subscribe, setDoc merge write, couple
// id derived from the two invite codes with a solo fallback pre-pairing).
// ─────────────────────────────────────────────────────────────────────────────

type DatePreferencesContextType = {
  datePreferences: DatePreferences;
  loading:         boolean;
  updateDatePreferences: (patch: Partial<DatePreferences>) => Promise<void>;
  // Restaurants
  addRestaurant:    (r: { name: string; cuisine?: string; meal?: string; price?: PriceLevel }) => Promise<void>;
  updateRestaurant: (id: string, patch: Partial<Omit<FavoriteRestaurant, "id">>) => Promise<void>;
  removeRestaurant: (id: string) => Promise<void>;
  moveRestaurant:   (id: string, dir: -1 | 1) => Promise<void>;
  // Activities
  toggleActivity:    (id: string) => Promise<void>;
  addCustomActivity: (label: string) => Promise<void>;
  removeActivity:    (id: string) => Promise<void>;
  moveActivity:      (id: string, dir: -1 | 1) => Promise<void>;
  // Record that the couple did a recommended date idea today.
  markRecommendationDone: (id: string) => Promise<void>;
  // ── Interests (drive Date Night recommendations) ────────────────────────────
  // THIS user's own interest picks (activity ids). Save only touches this user's
  // slot in interestsByUser — never the partner's — and also mirrors to the
  // user's own profile. The combined couple profile below refreshes automatically.
  myInterests: string[];
  setMyInterests: (interests: string[]) => Promise<void>;
  // The auto-refreshed couple interest profile (derived from both partners).
  combinedInterests:    string[];
  sharedInterests:      string[];   // picked by BOTH — highest recommendation weight
  partnerOnlyInterests: string[];   // picked by only one — lower but meaningful
};

const EMPTY: DatePreferences = {};

const Ctx = createContext<DatePreferencesContextType>({
  datePreferences: EMPTY,
  loading: false,
  updateDatePreferences: async () => {},
  addRestaurant: async () => {},
  updateRestaurant: async () => {},
  removeRestaurant: async () => {},
  moveRestaurant: async () => {},
  toggleActivity: async () => {},
  addCustomActivity: async () => {},
  removeActivity: async () => {},
  moveActivity: async () => {},
  markRecommendationDone: async () => {},
  myInterests: [],
  setMyInterests: async () => {},
  combinedInterests: [],
  sharedInterests: [],
  partnerOnlyInterests: [],
});

// Local YYYY-MM-DD (matches the app's day-boundary conventions).
function localDateStr(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function move<T>(arr: T[], from: number, to: number): T[] {
  if (from < 0 || from >= arr.length || to < 0 || to >= arr.length) return arr;
  const next = arr.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function DatePreferencesProvider({ children }: { children: React.ReactNode }) {
  const { user, partner, updateUser } = useUser();
  const [prefs, setPrefs]     = useState<DatePreferences>(EMPTY);
  const [loading, setLoading] = useState(false);

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const coupleId  = userId
    ? partnerId ? [userId, partnerId].sort().join("_") : userId
    : null;

  // Latest prefs in a ref so the array helpers never operate on a stale copy.
  const prefsRef = useRef<DatePreferences>(EMPTY);
  prefsRef.current = prefs;

  useEffect(() => {
    if (!coupleId) { setPrefs(EMPTY); return; }
    setLoading(true);
    const unsub = onSnapshot(doc(db, "couples", coupleId), snap => {
      const data = snap.data();
      setPrefs((data?.datePreferences as DatePreferences) ?? EMPTY);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [coupleId]);

  const updateDatePreferences = useCallback(async (patch: Partial<DatePreferences>) => {
    if (!coupleId) return;
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) clean[k] = v;
    await setDoc(
      doc(db, "couples", coupleId),
      { datePreferences: { ...prefsRef.current, ...clean, lastUpdatedBy: userId, lastActivityAt: new Date().toISOString() } },
      { merge: true },
    );
  }, [coupleId, userId]);

  // ── Initialization from onboarding: seed the shared activities ONCE from this
  // partner's onboarding picks (UserProfile.favoriteActivities) if the couple
  // has never set activities. This is what lets recommendations work the moment
  // onboarding finishes — and it never overwrites a real (defined) selection.
  const seededRef = useRef(false);
  useEffect(() => {
    if (!coupleId || loading || seededRef.current) return;
    const mine = user?.interests ?? user?.favoriteActivities ?? [];
    if (prefsRef.current.activities === undefined && mine.length > 0) {
      seededRef.current = true;
      void updateDatePreferences({ activities: mine.slice(0, MAX_ACTIVITIES) });
    }
  }, [coupleId, loading, user?.interests, user?.favoriteActivities, prefs, updateDatePreferences]);

  // ── Seed THIS partner's interests ONCE from their onboarding picks, so the
  // couple profile + Date Night Wheel personalize the moment onboarding ends —
  // without ever overwriting a selection they later made (only seeds when this
  // user's own slot is still empty).
  const interestSeededRef = useRef(false);
  useEffect(() => {
    if (!coupleId || !userId || loading || interestSeededRef.current) return;
    const mine = user?.interests ?? user?.favoriteActivities ?? [];
    const existing = prefsRef.current.interestsByUser?.[userId];
    if ((existing === undefined || existing.length === 0) && mine.length > 0) {
      interestSeededRef.current = true;
      void updateDatePreferences({
        interestsByUser: { ...(prefsRef.current.interestsByUser ?? {}), [userId]: mine.slice(0, MAX_ACTIVITIES) },
      });
    }
  }, [coupleId, userId, loading, user?.interests, user?.favoriteActivities, prefs, updateDatePreferences]);

  // ── Auto-refresh the combined couple interest profile whenever EITHER partner's
  // interests change. Computed deterministically from interestsByUser and written
  // back only when it actually differs, so it converges (no write loop) and both
  // devices land on the identical profile.
  const arrEq = (a?: string[], b?: string[]) => (a ?? []).join("") === (b ?? []).join("");
  useEffect(() => {
    if (!coupleId || loading) return;
    const byUser = prefsRef.current.interestsByUser;
    if (!byUser || Object.keys(byUser).length === 0) return;
    const { combined, shared, partnerOnly } = computeCoupleInterests(byUser);
    if (
      arrEq(combined, prefsRef.current.combinedInterests) &&
      arrEq(shared, prefsRef.current.sharedInterests) &&
      arrEq(partnerOnly, prefsRef.current.partnerOnlyInterests)
    ) return;
    void updateDatePreferences({
      combinedInterests: combined, sharedInterests: shared, partnerOnlyInterests: partnerOnly,
    });
  }, [coupleId, loading, prefs, updateDatePreferences]);

  // Save THIS user's own interests: their couple slot (for the combine) + their
  // own profile (source of truth). Never touches the partner's slot.
  const setMyInterests: DatePreferencesContextType["setMyInterests"] = useCallback(async (interests) => {
    if (!userId) return;
    const capped = interests.slice(0, MAX_ACTIVITIES);
    updateUser({ interests: capped });
    const map = { ...(prefsRef.current.interestsByUser ?? {}), [userId]: capped };
    await updateDatePreferences({ interestsByUser: map });
  }, [userId, updateDatePreferences, updateUser]);

  // ── Restaurant helpers ─────────────────────────────────────────────────────
  const addRestaurant: DatePreferencesContextType["addRestaurant"] = useCallback(async (r) => {
    const list = prefsRef.current.restaurants ?? [];
    if (list.length >= MAX_RESTAURANTS) return;
    const name = r.name.trim();
    if (!name) return;
    const entry: FavoriteRestaurant = {
      id: makeId("rest"),
      name,
      cuisine: r.cuisine?.trim() || undefined,
      meal:    r.meal?.trim() || undefined,
      price:   r.price,
    };
    await updateDatePreferences({ restaurants: [...list, entry] });
  }, [updateDatePreferences]);

  const updateRestaurant: DatePreferencesContextType["updateRestaurant"] = useCallback(async (id, patch) => {
    const list = prefsRef.current.restaurants ?? [];
    await updateDatePreferences({
      restaurants: list.map(x => x.id === id
        ? {
            ...x,
            ...("name"    in patch ? { name: (patch.name ?? x.name).trim() || x.name } : {}),
            ...("cuisine" in patch ? { cuisine: patch.cuisine?.trim() || undefined } : {}),
            ...("meal"    in patch ? { meal: patch.meal?.trim() || undefined } : {}),
            ...("price"   in patch ? { price: patch.price } : {}),
          }
        : x),
    });
  }, [updateDatePreferences]);

  const removeRestaurant: DatePreferencesContextType["removeRestaurant"] = useCallback(async (id) => {
    const list = prefsRef.current.restaurants ?? [];
    await updateDatePreferences({ restaurants: list.filter(x => x.id !== id) });
  }, [updateDatePreferences]);

  const moveRestaurant: DatePreferencesContextType["moveRestaurant"] = useCallback(async (id, dir) => {
    const list = prefsRef.current.restaurants ?? [];
    const i = list.findIndex(x => x.id === id);
    if (i < 0) return;
    await updateDatePreferences({ restaurants: move(list, i, i + dir) });
  }, [updateDatePreferences]);

  // ── Activity helpers ───────────────────────────────────────────────────────
  const toggleActivity: DatePreferencesContextType["toggleActivity"] = useCallback(async (id) => {
    const list = prefsRef.current.activities ?? [];
    if (list.includes(id)) {
      await updateDatePreferences({ activities: list.filter(x => x !== id) });
    } else {
      if (list.length >= MAX_ACTIVITIES) return;
      await updateDatePreferences({ activities: [...list, id] });
    }
  }, [updateDatePreferences]);

  const addCustomActivity: DatePreferencesContextType["addCustomActivity"] = useCallback(async (label) => {
    const clean = label.trim();
    if (!clean) return;
    const value = `custom:${clean}`;
    const list = prefsRef.current.activities ?? [];
    if (list.length >= MAX_ACTIVITIES || list.includes(value)) return;
    await updateDatePreferences({ activities: [...list, value] });
  }, [updateDatePreferences]);

  const removeActivity: DatePreferencesContextType["removeActivity"] = useCallback(async (id) => {
    const list = prefsRef.current.activities ?? [];
    await updateDatePreferences({ activities: list.filter(x => x !== id) });
  }, [updateDatePreferences]);

  const moveActivity: DatePreferencesContextType["moveActivity"] = useCallback(async (id, dir) => {
    const list = prefsRef.current.activities ?? [];
    const i = list.findIndex(x => x === id);
    if (i < 0) return;
    await updateDatePreferences({ activities: move(list, i, i + dir) });
  }, [updateDatePreferences]);

  const markRecommendationDone: DatePreferencesContextType["markRecommendationDone"] = useCallback(async (id) => {
    const today = localDateStr();
    const log = prefsRef.current.completedRecs ?? [];
    if (log.some(r => r.id === id && r.date === today)) return;
    // Keep the most recent 40 — enough history for the engine's repeat-avoidance.
    await updateDatePreferences({ completedRecs: [...log, { id, date: today }].slice(-40) });
  }, [updateDatePreferences]);

  // Derived couple interest profile (always current, no Firestore round-trip).
  const coupleInterests = computeCoupleInterests(prefs.interestsByUser ?? {});
  const myInterests = prefs.interestsByUser?.[userId] ?? user?.interests ?? user?.favoriteActivities ?? [];

  return (
    <Ctx.Provider value={{
      datePreferences: prefs, loading, updateDatePreferences,
      addRestaurant, updateRestaurant, removeRestaurant, moveRestaurant,
      toggleActivity, addCustomActivity, removeActivity, moveActivity,
      markRecommendationDone,
      myInterests, setMyInterests,
      combinedInterests:    coupleInterests.combined,
      sharedInterests:      coupleInterests.shared,
      partnerOnlyInterests: coupleInterests.partnerOnly,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useDatePreferences() {
  return useContext(Ctx);
}

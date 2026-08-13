import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, updateDoc, onSnapshot, type Unsubscribe } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";

const STORAGE_KEY = "usplus_streak_v1";
const MAX_FREEZES = 2;
const HISTORY_CAP = 400; // ~13 months — comfortably covers "this month" + year-in-review use cases

// ── Types ─────────────────────────────────────────────────────────────────────

export interface StreakData {
  personal: number;
  personalBest: number;
  lastActiveDate: string | null;    // "YYYY-MM-DD"
  freezeCount: number;
  lastFreezeGranted: string | null; // "YYYY-MM-DD"
  couple: number;
  coupleBest: number;
  lastBothActiveDate: string | null;
  partnerLastActiveDate: string | null;
  // Every "YYYY-MM-DD" date activity was recorded on, most recent last —
  // capped (see HISTORY_CAP) so the app doesn't accumulate an unbounded
  // array over years of use. This is the source of truth for any UI that
  // needs to know which specific past days were active (the Home screen's
  // weekly streak card, the monthly calendar in the streak detail sheet),
  // as opposed to `personal`/`lastActiveDate` which only describe the
  // current run.
  history: string[];
}

export interface StreakContextType {
  streak: StreakData;
  recordActivity: () => Promise<{ streakChanged: boolean; freezeJustUsed: boolean }>;
  freezeJustUsedToday: boolean;
  clearFreezeNotice: () => void;
  /**
   * DEV ONLY — mark past dates as active so seeded history shows on the calendar.
   *
   * It lives here, rather than in the Dev Menu writing to the user document
   * directly, because a second write path would be clobbered by this context's
   * next persist. A no-op in production, and it only ever ADDS days: the streak
   * counters are untouched, so it cannot manufacture a streak.
   */
  devMarkActive: (dates: string[]) => void;
}

const INITIAL: StreakData = {
  personal: 0, personalBest: 0, lastActiveDate: null,
  freezeCount: 0, lastFreezeGranted: null,
  couple: 0, coupleBest: 0, lastBothActiveDate: null,
  partnerLastActiveDate: null,
  history: [],
};

// ── Date helpers ──────────────────────────────────────────────────────────────

export function todayStr(): string {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

function daysBetween(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);
}

export function formatActivityDate(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const [yr, mo, dy] = dateStr.split("-");
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${months[parseInt(mo, 10) - 1]} ${parseInt(dy, 10)}, ${yr}`;
}

// ── Core streak logic ─────────────────────────────────────────────────────────

/**
 * Run on every app open. Checks if streak broke while the app was closed.
 * If exactly 1 day was missed and a freeze is available, consumes it automatically.
 */
function checkBreakOnOpen(data: StreakData): { data: StreakData; froze: boolean } {
  const t = todayStr();
  const y = yesterdayStr();

  if (!data.lastActiveDate || data.lastActiveDate === t || data.lastActiveDate === y) {
    return { data, froze: false };
  }

  const diff = daysBetween(data.lastActiveDate, t);

  if (diff === 2 && data.freezeCount > 0) {
    // Exactly 1 day was missed — freeze auto-protects.
    // Fill lastActiveDate = yesterday so the next recordActivity() increments correctly.
    return {
      data: { ...data, freezeCount: data.freezeCount - 1, lastActiveDate: y },
      froze: true,
    };
  }

  // Missed 2+ days, or 1 missed day with no freeze available
  return { data: { ...data, personal: 0, couple: 0 }, froze: false };
}

function grantFreezeIfDue(data: StreakData, t: string): StreakData {
  if (data.freezeCount >= MAX_FREEZES) return data;
  if (!data.lastFreezeGranted) {
    // First ever grant
    return { ...data, freezeCount: data.freezeCount + 1, lastFreezeGranted: t };
  }
  if (daysBetween(data.lastFreezeGranted, t) >= 30) {
    return { ...data, freezeCount: Math.min(data.freezeCount + 1, MAX_FREEZES), lastFreezeGranted: t };
  }
  return data;
}

// ── Context ───────────────────────────────────────────────────────────────────

const Ctx = createContext<StreakContextType>({
  streak: INITIAL,
  recordActivity: async () => ({ streakChanged: false, freezeJustUsed: false }),
  devMarkActive: () => {},
  freezeJustUsedToday: false,
  clearFreezeNotice: () => {},
});

export function StreakProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [streak, _setStreak] = useState<StreakData>(INITIAL);
  const [freezeJustUsedToday, setFreezeJustUsedToday] = useState(false);

  // Refs for synchronous access inside async callbacks (avoid stale closures)
  const ref        = useRef<StreakData>(INITIAL);
  const codeRef    = useRef<string | null>(null);
  const partnerRef = useRef(partner);
  const unsubRef   = useRef<Unsubscribe | null>(null);

  // Keep refs in sync
  useEffect(() => { codeRef.current    = user?.accountId ?? null; }, [user?.accountId]);
  useEffect(() => { partnerRef.current = partner; },                 [partner]);

  // Commit a new state to both ref and React state
  const commit = (next: StreakData) => { ref.current = next; _setStreak(next); };

  // Write to AsyncStorage + Firestore (fire-and-forget)
  const persist = (data: StreakData) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
    const code = codeRef.current;
    if (!code) return;
    updateDoc(doc(db, "users", code), {
      "streakData.personal":         data.personal,
      "streakData.personalBest":     data.personalBest,
      "streakData.lastActiveDate":   data.lastActiveDate,
      "streakData.freezeCount":      data.freezeCount,
      "streakData.lastFreezeGranted": data.lastFreezeGranted,
      "streakData.couple":           data.couple,
      "streakData.coupleBest":       data.coupleBest,
      "streakData.lastBothActiveDate": data.lastBothActiveDate,
      "streakData.history":          data.history,
    }).catch(() => {});
  };

  // DEV ONLY — see the type. Adds dates to `history` through the same
  // commit/persist pair every other change uses.
  const devMarkActive = (dates: string[]) => {
    if (!__DEV__ || dates.length === 0) return;
    const merged = Array.from(new Set([...(ref.current.history ?? []), ...dates])).sort();
    const next = { ...ref.current, history: merged };
    commit(next);
    persist(next);
  };

  // ── Boot: load from AsyncStorage (fast), then validate against Firestore ──
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (!raw) return;
      try {
        // Spread over INITIAL so data saved before a field (e.g. `history`)
        // existed still loads with a safe default instead of `undefined`.
        const saved: StreakData = { ...INITIAL, ...(JSON.parse(raw) as Partial<StreakData>) };
        const { data: checked, froze } = checkBreakOnOpen(saved);
        commit(checked);
        if (froze) { setFreezeJustUsedToday(true); persist(checked); }
      } catch {}
    });
  }, []);

  useEffect(() => {
    if (!user?.accountId) return;
    getDoc(doc(db, "users", user.accountId)).then(snap => {
      if (!snap.exists()) return;
      const fs = snap.data().streakData as Partial<StreakData> | undefined;
      if (!fs?.lastActiveDate) return;
      const current = ref.current;
      // Accept Firestore data only if it is more recent than what we have locally
      if (!current.lastActiveDate || fs.lastActiveDate > current.lastActiveDate) {
        const merged: StreakData = {
          ...INITIAL, ...fs,
          partnerLastActiveDate: current.partnerLastActiveDate,
        };
        const { data: checked, froze } = checkBreakOnOpen(merged);
        commit(checked);
        if (froze) { setFreezeJustUsedToday(true); persist(checked); }
      }
    }).catch(() => {});
  }, [user?.accountId]);

  // ── Real-time partner listener — drives couple streak ────────────────────
  useEffect(() => {
    unsubRef.current?.();
    if (!partner?.accountId) return;
    try {
      unsubRef.current = onSnapshot(doc(db, "users", partner.accountId), snap => {
        if (!snap.exists()) return;
        const partnerDate = (snap.data().streakData?.lastActiveDate as string | undefined) ?? null;
        const current = ref.current;
        if (current.partnerLastActiveDate === partnerDate) return;

        const t = todayStr();
        const y = yesterdayStr();
        let next: StreakData = { ...current, partnerLastActiveDate: partnerDate };

        // If partner just became active today and I'm already active today → couple streak
        if (partnerDate === t && next.lastActiveDate === t && next.lastBothActiveDate !== t) {
          if (next.lastBothActiveDate === y) {
            const c = next.couple + 1;
            next = { ...next, couple: c, coupleBest: Math.max(next.coupleBest, c), lastBothActiveDate: t };
          } else {
            next = { ...next, couple: 1, coupleBest: Math.max(next.coupleBest, 1), lastBothActiveDate: t };
          }
          persist(next);
        }
        commit(next);
      });
    } catch {}
    return () => { unsubRef.current?.(); };
  }, [partner?.accountId]);

  // ── recordActivity — call this on any streak-eligible user action ─────────
  const recordActivity = useCallback(async (): Promise<{ streakChanged: boolean; freezeJustUsed: boolean }> => {
    const t = todayStr();
    const y = yesterdayStr();
    const current = ref.current;
    const p = partnerRef.current;

    // Already counted today — return early (no double-counting)
    if (current.lastActiveDate === t) {
      return { streakChanged: false, freezeJustUsed: false };
    }

    let next = { ...current };
    let streakChanged = false;
    let usedFreeze = false;

    const diff = next.lastActiveDate ? daysBetween(next.lastActiveDate, t) : null;

    if (diff === 1) {
      // Consecutive day
      next.personal += 1;
      next.personalBest = Math.max(next.personalBest, next.personal);
      streakChanged = true;
    } else if (diff === 2 && next.freezeCount > 0) {
      // checkBreakOnOpen should have caught this already, but handle here for safety
      next.freezeCount -= 1;
      next.personal += 1;
      next.personalBest = Math.max(next.personalBest, next.personal);
      usedFreeze = true;
      streakChanged = true;
    } else {
      // Starting fresh or restarting after a break
      next.personal = 1;
      next.personalBest = Math.max(next.personalBest, 1);
      streakChanged = true;
    }

    next.lastActiveDate = t;
    // Append today to history (capped) — the per-day source of truth for the
    // weekly streak card and the monthly calendar in the streak detail sheet.
    next.history = [...(next.history ?? []), t].slice(-HISTORY_CAP);

    // Couple streak: both must be active on the same calendar day
    if (p && next.partnerLastActiveDate === t) {
      if (next.lastBothActiveDate === y) {
        const c = next.couple + 1;
        next.couple = c;
        next.coupleBest = Math.max(next.coupleBest, c);
      } else if (next.lastBothActiveDate !== t) {
        next.couple = 1;
        next.coupleBest = Math.max(next.coupleBest, 1);
      }
      next.lastBothActiveDate = t;
    }

    // Grant a new freeze every 30 days
    next = grantFreezeIfDue(next, t);

    commit(next);
    persist(next);

    return { streakChanged, freezeJustUsed: usedFreeze };
  }, []); // All state accessed via refs — no stale closure risk

  const clearFreezeNotice = useCallback(() => setFreezeJustUsedToday(false), []);

  return (
    <Ctx.Provider value={{ streak, recordActivity, freezeJustUsedToday, clearFreezeNotice, devMarkActive }}>
      {children}
    </Ctx.Provider>
  );
}

export function useStreak() {
  return useContext(Ctx);
}

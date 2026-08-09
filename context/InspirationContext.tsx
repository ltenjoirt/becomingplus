import React, {
  createContext, useContext, useEffect, useRef, useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Share } from "react-native";
import { faithEnabled as faithContentEnabled } from "../constants/onboardingContent";
import { useUser }          from "./UserContext";
import { useNotifications } from "./NotificationsContext";
import { InspirationItem, stripInspirationEmoji }  from "../constants/InspirationContent";
import {
  InspirationRecord, InspirationReaction,
  ensureTodayInspiration, listenToTodayInspiration,
  markRead, saveReaction, saveInspiration, markShared, getSoloInspiration,
  refreshTodayInspiration, refreshSoloInspiration,
} from "../lib/inspirationService";
import { useLocalDateKey, localDateKey } from "../lib/dailyCycle";

export type { InspirationReaction };

// Cache keys are PER-DAY: the app date is appended so a simulated (or real) new
// day never reuses the previous day's cached prompt, and moving back to an
// earlier day restores that day's entry. e.g. usplus_inspiration_cache_v1_2026-07-30
const CACHE_PREFIX = "usplus_inspiration_cache_v1";
const SOLO_REFRESH_PREFIX = "usplus_inspiration_solo_refresh_v1";
const cacheKeyFor = (dateKey: string) => `${CACHE_PREFIX}_${dateKey}`;
const soloKeyFor  = (dateKey: string) => `${SOLO_REFRESH_PREFIX}_${dateKey}`;

// Dev-only trace of the daily-key/prompt-source flow. Never logs user content.
function dlog(msg: string, extra?: Record<string, unknown>) {
  if (!__DEV__) return;
  // Real device date vs. the app (possibly time-travelled) date, plus context.
  const realKey = localDateKey(new Date());
  console.log(`[Inspiration] ${msg}`, JSON.stringify({ realDate: realKey, ...extra }));
}

type Ctx = {
  item:            InspirationItem | null;
  record:          InspirationRecord | null;
  loading:         boolean;
  bothReflected:   boolean;
  myRead:          boolean;
  partnerRead:     boolean;
  myReaction:      InspirationReaction | null;
  isSaved:         boolean;
  react:           (r: InspirationReaction) => Promise<void>;
  save:            () => Promise<void>;
  shareWithPartner: () => Promise<void>;
  markAsRead:      () => Promise<void>;
  canManualRefresh: boolean;
  manualRefresh:    () => Promise<boolean>;
};

const defaultCtx: Ctx = {
  item: null, record: null, loading: true,
  bothReflected: false, myRead: false, partnerRead: false, myReaction: null, isSaved: false,
  react: async () => {}, save: async () => {}, shareWithPartner: async () => {},
  markAsRead: async () => {},
  canManualRefresh: false, manualRefresh: async () => false,
};

const InspirationCtx = createContext<Ctx>(defaultCtx);
export const useInspiration = () => useContext(InspirationCtx);

export function InspirationProvider({ children }: { children: React.ReactNode }) {
  const { user, partner, accountId, mode } = useUser();
  const { addNotification }               = useNotifications();

  const faithCouple = faithContentEnabled(user?.faithPreference);

  const [item,    setItem]    = useState<InspirationItem | null>(null);
  const [record,  setRecord]  = useState<InspirationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const unsubRef              = useRef<(() => void) | null>(null);
  const readMarked            = useRef(false);
  // Live APP-date key — flips at local midnight AND immediately when dev
  // time-travel changes the simulated day (useLocalDateKey subscribes to the
  // Dev Clock), re-running both effects below to pull in that day's content.
  const dateKey = useLocalDateKey();
  const prevKeyRef = useRef<string | null>(null);

  // Trace every day-key transition (dev only) so a simulated day change is
  // visible: previous key → new key, with the real device date for contrast.
  useEffect(() => {
    dlog("dayKey changed", { previousKey: prevKeyRef.current, newKey: dateKey, mode });
    prevKeyRef.current = dateKey;
  }, [dateKey, mode]);

  // ── Paired mode: Firestore-backed shared document ──────────────────────────
  useEffect(() => {
    if (mode !== "paired" || !accountId) return;
    readMarked.current = false;
    setLoading(true);

    let cancelled = false;
    (async () => {
      // Try local cache while network request is in-flight. The cache key
      // includes dateKey, so a different (simulated) day can never hit the
      // previous day's entry.
      try {
        const raw = await AsyncStorage.getItem(cacheKeyFor(dateKey));
        if (raw) {
          const cached = JSON.parse(raw) as { date: string; record: InspirationRecord };
          if (cached.date === dateKey) {
            setItem({
              type:        cached.record.type,
              content:     stripInspirationEmoji(cached.record.content),
              reference:   stripInspirationEmoji(cached.record.reference),
              fullPassage: cached.record.fullPassage != null ? stripInspirationEmoji(cached.record.fullPassage) : undefined,
              question:    stripInspirationEmoji(cached.record.question),
            });
            setRecord(cached.record);
            setLoading(false);
            dlog("paired: painted from CACHE", { appDate: dateKey, source: "cache" });
          }
        }
      } catch {}

      // Ensure document exists (first caller writes, second merges). This
      // card must never silently disappear — if the write fails for any
      // reason, fall back to a local (unwritten) item immediately rather
      // than leaving `loading` stuck true forever waiting for a document
      // that will never arrive.
      try {
        await ensureTodayInspiration(accountId, faithCouple, user?.priorities ?? []);
      } catch (err) {
        console.warn("[Inspiration] ensureTodayInspiration failed, showing local fallback:", err);
        setItem(getSoloInspiration(faithCouple, user?.priorities ?? []));
        setLoading(false);
        dlog("paired: LOCAL fallback (ensure failed)", { appDate: dateKey, source: "local" });
      }

      // Real-time listener (keyed to the app-date doc via the service layer).
      // Guarded by `cancelled`: a dep change/unmount during the await above must
      // not attach a listener that outlives the (already-run) cleanup or setState
      // after unmount.
      if (cancelled) return;
      const unsub = listenToTodayInspiration(accountId, rec => {
        if (!rec) return; // keep whatever fallback/cache is already showing
        setRecord(rec);
        setItem({
          type:        rec.type,
          content:     rec.content,
          reference:   rec.reference,
          fullPassage: rec.fullPassage ?? undefined,
          question:    rec.question,
        });
        setLoading(false);
        dlog("paired: loaded from FIRESTORE", { appDate: dateKey, source: "firestore" });
        // Persist to this day's local cache entry.
        AsyncStorage.setItem(cacheKeyFor(dateKey), JSON.stringify({ date: dateKey, record: rec })).catch(() => {});
      });
      if (cancelled) { unsub(); return; }  // torn down during attach → close immediately
      unsubRef.current = unsub;
    })();

    return () => { cancelled = true; unsubRef.current?.(); };
  }, [accountId, mode, faithCouple, dateKey]);

  // ── Solo mode: deterministic local selection, unless today's manual
  // refresh override is cached (no Firestore doc to track it in solo mode) ──
  const [soloRefreshUsed, setSoloRefreshUsed] = useState(false);
  useEffect(() => {
    if (mode === "paired") return;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(soloKeyFor(dateKey));
        if (raw) {
          const cached = JSON.parse(raw) as { date: string; used: boolean; item?: InspirationItem };
          if (cached.date === dateKey && cached.used && cached.item) {
            setItem({
              ...cached.item,
              content:   stripInspirationEmoji(cached.item.content),
              reference: stripInspirationEmoji(cached.item.reference),
              question:  stripInspirationEmoji(cached.item.question),
              fullPassage: cached.item.fullPassage != null ? stripInspirationEmoji(cached.item.fullPassage) : cached.item.fullPassage,
            });
            setSoloRefreshUsed(true);
            setLoading(false);
            dlog("solo: restored manual-refresh from CACHE", { appDate: dateKey, source: "cache" });
            return;
          }
        }
      } catch {}
      setSoloRefreshUsed(false);
      // Deterministic per-day selection (localDayIndex is app-date based), so
      // the same simulated day always yields the same prompt — no re-roll on
      // re-render (requirement: stable per day unless manually refreshed).
      setItem(getSoloInspiration(faithCouple, user?.priorities ?? []));
      setLoading(false);
      dlog("solo: generated deterministically (LOCAL)", { appDate: dateKey, source: "local" });
    })();
  }, [mode, faithCouple, dateKey]);

  const userId    = user?.accountId ?? null;
  const partnerId = partner?.accountId ?? null;

  const myRead      = !!userId && !!record?.readBy?.includes(userId);
  const partnerRead = !!partnerId && !!record?.readBy?.includes(partnerId);
  const bothReflected = myRead && partnerRead;

  const myReaction  = (userId && record?.reactions?.[userId]) || null;
  const isSaved     = !!userId && !!record?.savedBy?.includes(userId);

  const markAsRead = async () => {
    if (!userId || !accountId || readMarked.current) return;
    readMarked.current = true;
    await markRead(accountId, userId);
  };

  const react = async (r: InspirationReaction) => {
    if (!userId || !accountId) return;
    await saveReaction(accountId, userId, r);
  };

  const save = async () => {
    if (!userId || !accountId) return;
    await saveInspiration(accountId, userId);
  };

  const shareWithPartner = async () => {
    if (!userId || !accountId || !record) return;

    await markShared(accountId, userId);

    // In-app notification for the partner
    const partnerName = partner?.name ?? "your partner";
    addNotification({
      type:  "inspiration_share",
      title: "❤️ Today's Inspiration",
      body:  `${user?.name ?? "Your partner"} shared today's inspiration with you.`,
      data:  {},
    } as any);

    // Also surface the native share sheet
    await Share.share({
      message: `❤️ Today's Inspiration from Us+\n\n"${record.content}"\n${record.reference}\n\n💬 Discussion: ${record.question}`,
    }).catch(() => {});
  };

  // One manual re-roll allowed per day — automatic 24h rotation always still
  // happens regardless (that's just tomorrow's deterministic item on the
  // next dateKey change); this only gates the user-triggered refresh button.
  const canManualRefresh = mode === "paired" ? !record?.manualRefreshUsed : !soloRefreshUsed;

  const manualRefresh = async (): Promise<boolean> => {
    if (!item) return false;

    if (mode === "paired") {
      if (!accountId) return false;
      return refreshTodayInspiration(accountId, faithCouple, user?.priorities ?? [], item.type);
    }

    if (soloRefreshUsed) return false;
    const next = refreshSoloInspiration(faithCouple, user?.priorities ?? [], item.type);
    setItem(next);
    setSoloRefreshUsed(true);
    AsyncStorage.setItem(soloKeyFor(dateKey), JSON.stringify({ date: dateKey, used: true, item: next })).catch(() => {});
    return true;
  };

  return (
    <InspirationCtx.Provider value={{
      item, record, loading,
      bothReflected, myRead, partnerRead, myReaction, isSaved,
      react, save, shareWithPartner, markAsRead,
      canManualRefresh, manualRefresh,
    }}>
      {children}
    </InspirationCtx.Provider>
  );
}

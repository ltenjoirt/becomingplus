import React, {
  createContext, useContext, useEffect, useRef, useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Share } from "react-native";
import { useUser }          from "./UserContext";
import { useNotifications } from "./NotificationsContext";
import { InspirationItem }  from "../constants/InspirationContent";
import {
  InspirationRecord, InspirationReaction,
  ensureTodayInspiration, listenToTodayInspiration,
  markRead, saveReaction, saveInspiration, markShared, getSoloInspiration,
  refreshTodayInspiration, refreshSoloInspiration,
} from "../lib/inspirationService";
import { useLocalDateKey } from "../lib/dailyCycle";

export type { InspirationReaction };

const CACHE_KEY = "usplus_inspiration_cache_v1";
const SOLO_REFRESH_KEY = "usplus_inspiration_solo_refresh_v1";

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
  const { user, partner, coupleId, mode } = useUser();
  const { addNotification }               = useNotifications();

  const faithCouple =
    user?.faithPreference === "christian" ||
    user?.faithPreference === "catholic"  ||
    user?.faithPreference === "lds";

  const [item,    setItem]    = useState<InspirationItem | null>(null);
  const [record,  setRecord]  = useState<InspirationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const unsubRef              = useRef<(() => void) | null>(null);
  const readMarked            = useRef(false);
  // Live local-date key — flips exactly at local midnight even if the app
  // has been open since yesterday, which re-runs both effects below and
  // pulls in tomorrow's content without needing a force-quit.
  const dateKey = useLocalDateKey();

  // ── Paired mode: Firestore-backed shared document ──────────────────────────
  useEffect(() => {
    if (mode !== "paired" || !coupleId) return;
    readMarked.current = false;
    setLoading(true);

    (async () => {
      // Try local cache while network request is in-flight
      try {
        const raw = await AsyncStorage.getItem(CACHE_KEY);
        if (raw) {
          const cached = JSON.parse(raw) as { date: string; record: InspirationRecord };
          if (cached.date === dateKey) {
            setItem({
              type:        cached.record.type,
              content:     cached.record.content,
              reference:   cached.record.reference,
              fullPassage: cached.record.fullPassage ?? undefined,
              question:    cached.record.question,
            });
            setRecord(cached.record);
            setLoading(false);
          }
        }
      } catch {}

      // Ensure document exists (first caller writes, second merges). This
      // card must never silently disappear — if the write fails for any
      // reason, fall back to a local (unwritten) item immediately rather
      // than leaving `loading` stuck true forever waiting for a document
      // that will never arrive.
      try {
        await ensureTodayInspiration(coupleId, faithCouple, user?.priorities ?? []);
      } catch (err) {
        console.warn("[Inspiration] ensureTodayInspiration failed, showing local fallback:", err);
        setItem(getSoloInspiration(faithCouple, user?.priorities ?? []));
        setLoading(false);
      }

      // Real-time listener
      unsubRef.current = listenToTodayInspiration(coupleId, rec => {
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
        // Persist to local cache
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ date: dateKey, record: rec })).catch(() => {});
      });
    })();

    return () => { unsubRef.current?.(); };
  }, [coupleId, mode, faithCouple, dateKey]);

  // ── Solo mode: deterministic local selection, unless today's manual
  // refresh override is cached (no Firestore doc to track it in solo mode) ──
  const [soloRefreshUsed, setSoloRefreshUsed] = useState(false);
  useEffect(() => {
    if (mode === "paired") return;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SOLO_REFRESH_KEY);
        if (raw) {
          const cached = JSON.parse(raw) as { date: string; used: boolean; item?: InspirationItem };
          if (cached.date === dateKey && cached.used && cached.item) {
            setItem(cached.item);
            setSoloRefreshUsed(true);
            setLoading(false);
            return;
          }
        }
      } catch {}
      setSoloRefreshUsed(false);
      setItem(getSoloInspiration(faithCouple, user?.priorities ?? []));
      setLoading(false);
    })();
  }, [mode, faithCouple, dateKey]);

  const userId    = user?.inviteCode ?? null;
  const partnerId = partner?.inviteCode ?? null;

  const myRead      = !!userId && !!record?.readBy?.includes(userId);
  const partnerRead = !!partnerId && !!record?.readBy?.includes(partnerId);
  const bothReflected = myRead && partnerRead;

  const myReaction  = (userId && record?.reactions?.[userId]) || null;
  const isSaved     = !!userId && !!record?.savedBy?.includes(userId);

  const markAsRead = async () => {
    if (!userId || !coupleId || readMarked.current) return;
    readMarked.current = true;
    await markRead(coupleId, userId);
  };

  const react = async (r: InspirationReaction) => {
    if (!userId || !coupleId) return;
    await saveReaction(coupleId, userId, r);
  };

  const save = async () => {
    if (!userId || !coupleId) return;
    await saveInspiration(coupleId, userId);
  };

  const shareWithPartner = async () => {
    if (!userId || !coupleId || !record) return;

    await markShared(coupleId, userId);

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
      if (!coupleId) return false;
      return refreshTodayInspiration(coupleId, faithCouple, user?.priorities ?? [], item.type);
    }

    if (soloRefreshUsed) return false;
    const next = refreshSoloInspiration(faithCouple, user?.priorities ?? [], item.type);
    setItem(next);
    setSoloRefreshUsed(true);
    AsyncStorage.setItem(SOLO_REFRESH_KEY, JSON.stringify({ date: dateKey, used: true, item: next })).catch(() => {});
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

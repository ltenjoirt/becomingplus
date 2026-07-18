import React, { createContext, useContext, useState, useEffect, useRef } from "react";

// crypto.randomUUID() is not available in React Native / Hermes.
// This produces a collision-resistant ID without any extra dependencies.
function generateId(): string {
  const ts  = Date.now().toString(36);
  const rnd = Math.random().toString(36).substring(2, 10);
  return `${ts}-${rnd}`;
}
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Notifications,
  scheduleStreakReminder, scheduleDailyMotivation, scheduleGoalReminder,
  scheduleCoupleStreak, scheduleCoachCheckin, cancelAllReminders,
} from "../lib/notificationService";

export type AppNotification = {
  id:        string;
  type:      string;
  title:     string;
  body:      string;
  timestamp: string; // ISO
  read:      boolean;
  data?:     Record<string, any>;
};

export type NotificationPreferences = {
  enabled:              boolean;
  streakReminders:      boolean;
  dailyMotivation:      boolean;
  goalReminders:        boolean;
  coachCheckin:         boolean;
  challengeAlerts:      boolean;
  partnerActivity:      boolean;
  coupleStreak:         boolean;
  anniversaryReminders: boolean;
  quietHoursEnabled:    boolean;
  quietHoursStart:      number; // 0-23
  quietHoursEnd:        number; // 0-23
  reminderHour:         number; // 0-23 (main streak/motivation reminder time)
};

const DEFAULT_PREFS: NotificationPreferences = {
  enabled:              true,
  streakReminders:      true,
  dailyMotivation:      true,
  goalReminders:        true,
  coachCheckin:         true,
  challengeAlerts:      true,
  partnerActivity:      true,
  coupleStreak:         true,
  anniversaryReminders: true,
  quietHoursEnabled:    false,
  quietHoursStart:      22,
  quietHoursEnd:        8,
  reminderHour:         20,
};

type CtxType = {
  notifications:     AppNotification[];
  preferences:       NotificationPreferences;
  unreadCount:       number;
  permissionGranted: boolean;
  addNotification:   (n: Pick<AppNotification, "type" | "title" | "body" | "data">) => void;
  markRead:          (id: string) => void;
  markAllRead:       () => void;
  clearAll:          () => void;
  updatePreferences: (patch: Partial<NotificationPreferences>, isSolo?: boolean) => Promise<void>;
  scheduleAll:       (isSolo: boolean) => Promise<void>;
};

const NOTIF_KEY = "usplus_notifications_v1";
const PREFS_KEY = "usplus_notif_prefs_v1";

const Ctx = createContext<CtxType>({
  notifications:     [],
  preferences:       DEFAULT_PREFS,
  unreadCount:       0,
  permissionGranted: false,
  addNotification:   () => {},
  markRead:          () => {},
  markAllRead:       () => {},
  clearAll:          () => {},
  updatePreferences: async () => {},
  scheduleAll:       async () => {},
});

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [preferences, setPreferences]     = useState<NotificationPreferences>(DEFAULT_PREFS);
  const [permissionGranted, setPermGranted] = useState(false);
  const listenerRef = useRef<any>(null);

  // ── Boot ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    // Load saved state
    Promise.all([
      AsyncStorage.getItem(NOTIF_KEY),
      AsyncStorage.getItem(PREFS_KEY),
    ]).then(([rawN, rawP]) => {
      if (rawN) try {
        const parsed: AppNotification[] = JSON.parse(rawN);
        // Dedup by id — old records used Date.now() which can collide
        const seen = new Set<string>();
        const unique = parsed.filter(n => {
          if (seen.has(n.id)) return false;
          seen.add(n.id);
          return true;
        });
        setNotifications(unique);
      } catch {}
      if (rawP) try { setPreferences({ ...DEFAULT_PREFS, ...JSON.parse(rawP) }); } catch {}
    });

    // Check permission status
    Notifications.getPermissionsAsync().then((result: any) => {
      setPermGranted(result.granted === true);
    }).catch(() => {});

    // Listen for foreground notifications → add to in-app history
    listenerRef.current = Notifications.addNotificationReceivedListener(notif => {
      const { title, body, data } = notif.request.content;
      if (!title) return;
      addNotification({
        type:  (data?.type as string) ?? "general",
        title: title as string,
        body:  (body as string) ?? "",
        data:  data as Record<string, any> | undefined,
      });
    });

    return () => {
      listenerRef.current?.remove?.();
    };
  }, []);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const saveNotifications = (list: AppNotification[]) => {
    AsyncStorage.setItem(NOTIF_KEY, JSON.stringify(list.slice(0, 100))).catch(() => {});
  };

  const addNotification = (n: Pick<AppNotification, "type" | "title" | "body" | "data">) => {
    const entry: AppNotification = {
      ...n,
      id:        generateId(),
      timestamp: new Date().toISOString(),
      read:      false,
    };
    setNotifications(prev => {
      const next = [entry, ...prev].slice(0, 100);
      saveNotifications(next);
      return next;
    });
  };

  const markRead = (id: string) => {
    setNotifications(prev => {
      const next = prev.map(n => n.id === id ? { ...n, read: true } : n);
      saveNotifications(next);
      return next;
    });
  };

  const markAllRead = () => {
    setNotifications(prev => {
      const next = prev.map(n => ({ ...n, read: true }));
      saveNotifications(next);
      return next;
    });
  };

  const clearAll = () => {
    setNotifications([]);
    AsyncStorage.removeItem(NOTIF_KEY).catch(() => {});
  };

  const updatePreferences = async (patch: Partial<NotificationPreferences>, isSolo = false) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {});
    await scheduleAll(isSolo, next);
  };

  const scheduleAll = async (isSolo: boolean, prefs = preferences) => {
    await cancelAllReminders();
    if (!prefs.enabled) return;

    const quiet = prefs.quietHoursEnabled
      ? { enabled: true, start: prefs.quietHoursStart, end: prefs.quietHoursEnd }
      : undefined;

    if (prefs.streakReminders) await scheduleStreakReminder(prefs.reminderHour, quiet).catch(() => {});
    if (prefs.dailyMotivation) await scheduleDailyMotivation(9, quiet).catch(() => {});
    if (prefs.goalReminders)   await scheduleGoalReminder(18, quiet).catch(() => {});
    if (prefs.coachCheckin)    await scheduleCoachCheckin(17, quiet).catch(() => {});
    if (!isSolo && prefs.coupleStreak) {
      await scheduleCoupleStreak(Math.max(prefs.reminderHour - 1, 0), quiet).catch(() => {});
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <Ctx.Provider value={{
      notifications, preferences, unreadCount, permissionGranted,
      addNotification, markRead, markAllRead, clearAll,
      updatePreferences,
      scheduleAll,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useNotifications() {
  return useContext(Ctx);
}

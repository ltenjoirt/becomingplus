import React, { createContext, useContext, useState, useEffect } from "react";
import {
  collection, onSnapshot,
  doc, setDoc, deleteDoc, updateDoc,
} from "../lib/trackedListeners";
import { db, auth } from "../lib/firebase";
import { useUser } from "./UserContext";
import { isExpectedTeardownError } from "../lib/deletionState";

export type CalEvent = {
  id:          string;
  title:       string;
  time:        string;
  color:       string;
  emoji?:      string;
  description?: string;
  startTime?:  string;
  endTime?:    string;
  type?:       "manual" | "date" | "goal" | "challenge" | "task" | "family";
  createdBy?:  string;
  createdAt?:  string;
  updatedAt?:  string;
};

export type EventsMap = Record<string, CalEvent[]>;

type CalendarContextType = {
  events:       EventsMap;
  loading:      boolean;
  coupleId:     string | null;
  addEvent:     (dateKey: string, event: Omit<CalEvent, "id">) => Promise<string>;
  removeEvent:  (eventId: string) => Promise<void>;
  updateEvent:  (eventId: string, dateKey: string, patch: Partial<Omit<CalEvent, "id">>) => Promise<void>;
};

const CalendarCtx = createContext<CalendarContextType>({
  events:      {},
  loading:     false,
  coupleId:    null,
  addEvent:    async () => "",
  removeEvent: async () => {},
  updateEvent: async () => {},
});

export function CalendarProvider({ children }: { children: React.ReactNode }) {
  const { user, partner, isDeletingAccount, authInitializing } = useUser();
  const [events,  setEvents]  = useState<EventsMap>({});
  const [loading, setLoading] = useState(true);

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";

  // For paired users: A_B style coupleId. For solo: own userId so calendar still works.
  const coupleId = userId
    ? partnerId
      ? [userId, partnerId].sort().join("_")
      : userId
    : null;

  // ── Real-time listener: couples/{coupleId}/calendarEvents ────────────────────
  // Gated by authReady (!authInitializing), a live session (auth.currentUser),
  // a coupleId, and !isDeletingAccount. When any of those fail, the listener is
  // intentionally NOT started (or is torn down) and calendar state is cleared —
  // an intentional deletion/reset is a silent teardown, not a console error.
  useEffect(() => {
    if (isDeletingAccount || authInitializing || !coupleId || !auth.currentUser) {
      setEvents({});
      setLoading(false);
      return;
    }
    setLoading(true);
    console.log(`[Calendar] Attaching listener → couples/${coupleId}/calendarEvents`);

    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        collection(db, "couples", coupleId, "calendarEvents"),
        snap => {
          const map: EventsMap = {};
          snap.docs.forEach(d => {
            const data = d.data() as { dateKey: string } & CalEvent;
            const key  = data.dateKey;
            if (!key) return;
            if (!map[key]) map[key] = [];
            map[key].push({
              id:          d.id,
              title:       data.title,
              time:        data.time,
              color:       data.color,
              emoji:       data.emoji,
              description: data.description,
              startTime:   data.startTime,
              endTime:     data.endTime,
              type:        data.type,
              createdBy:   data.createdBy,
              createdAt:   data.createdAt,
              updatedAt:   data.updatedAt,
            });
          });
          console.log(`[Calendar] Snapshot received: ${snap.docs.length} events across ${Object.keys(map).length} days`);
          setEvents(map);
          setLoading(false);
        },
        err => {
          // Swallow the expected permission-denied caused by deliberate account
          // deletion (auth removed under the listener); log only real errors.
          if (isExpectedTeardownError(err)) { setLoading(false); return; }
          console.error("[Calendar] Listener error:", err?.message);
          setLoading(false);
        },
      );
    } catch (err: any) {
      console.error("[Calendar] Failed to attach listener:", err?.message);
      setLoading(false);
    }
    return () => { unsub?.(); };
  }, [coupleId, isDeletingAccount, authInitializing]);

  // ── Add event ─────────────────────────────────────────────────────────────────
  const addEvent = async (dateKey: string, event: Omit<CalEvent, "id">): Promise<string> => {
    if (!coupleId) {
      console.warn("[Calendar] addEvent called with no coupleId");
      return "";
    }
    const id  = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();
    const payload: Record<string, unknown> = {
      ...event, id, dateKey, coupleId,
      createdAt: now,
      updatedAt: now,
      createdBy: userId,
    };
    // Remove undefined fields (Firestore rejects them)
    for (const key of Object.keys(payload)) {
      if (payload[key] === undefined) delete payload[key];
    }

    console.log(`[Calendar] addEvent → couples/${coupleId}/calendarEvents/${id} (${dateKey})`);
    await setDoc(doc(db, "couples", coupleId, "calendarEvents", id), payload);
    return id;
  };

  // ── Remove event ──────────────────────────────────────────────────────────────
  const removeEvent = async (eventId: string): Promise<void> => {
    if (!coupleId) return;
    await deleteDoc(doc(db, "couples", coupleId, "calendarEvents", eventId)).catch(err =>
      console.error("[Calendar] removeEvent error:", err?.message)
    );
  };

  // ── Update event ──────────────────────────────────────────────────────────────
  const updateEvent = async (
    eventId: string,
    dateKey: string,
    patch:   Partial<Omit<CalEvent, "id">>,
  ): Promise<void> => {
    if (!coupleId) return;
    const now = new Date().toISOString();
    const cleanPatch: Record<string, unknown> = { ...patch, updatedAt: now };
    for (const key of Object.keys(cleanPatch)) {
      if (cleanPatch[key] === undefined) delete cleanPatch[key];
    }
    try {
      await updateDoc(doc(db, "couples", coupleId, "calendarEvents", eventId), cleanPatch);
    } catch {
      // Doc might not exist in the new path if migrating; re-create it
      const existingEvent = Object.values(events).flat().find(e => e.id === eventId);
      if (existingEvent) {
        await setDoc(doc(db, "couples", coupleId, "calendarEvents", eventId), {
          ...existingEvent, ...cleanPatch, dateKey, coupleId, createdBy: userId,
        }, { merge: true }).catch(() => {});
      }
    }
  };

  return (
    <CalendarCtx.Provider value={{ events, loading, coupleId, addEvent, removeEvent, updateEvent }}>
      {children}
    </CalendarCtx.Provider>
  );
}

export function useCalendar() {
  return useContext(CalendarCtx);
}

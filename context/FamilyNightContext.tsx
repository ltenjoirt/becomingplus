import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import {
  collection, query, where, onSnapshot,
  doc, setDoc, updateDoc, deleteDoc, arrayUnion,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { useCalendar } from "./CalendarContext";
import { scheduleFamilyNightReminder, cancelFamilyNightReminder } from "../lib/notificationService";
import { sendConnectionPush } from "../lib/pairingService";

// Family Night's swipe-to-match data model — two Firestore shapes:
//
// 1. `familyNightBoards/{coupleId}` — one singleton doc holding every swipe
//    ever made, keyed by inviteCode (not p1/p2 — this isn't Challenge-backed,
//    so there's no createdBy to derive a stable p1/p2 split from). A "match"
//    is purely derived client-side: both partners' codes present in an
//    activity's `likes.by` array (or, solo, just your own code).
// 2. `familyNightEvents` — one doc per scheduled Family Night, mirroring
//    PlannedDatesContext's collection-per-instance pattern exactly.

export type FamilyNightLike = { by: string[]; at: Record<string, string> };

type BoardDoc = {
  likes?:      Record<string, FamilyNightLike>;
  seen?:       Record<string, string[]>;   // inviteCode -> activity ids swiped (like or skip)
  matchAcked?: Record<string, string[]>;   // activityId -> inviteCodes who dismissed the match banner
};

export type FamilyNightEvent = {
  id:               string;
  activityId:       string;
  title:            string;
  icon:             string;
  description:      string;
  dateStr:          string;      // "2026-7-20"
  dateDisplay:      string;      // "July 20, 2026"
  time:             string;      // "7:00 PM"
  notes?:           string;
  reminderEnabled:  boolean;
  status:           "upcoming" | "completed" | "canceled";
  coupleId:         string;
  scheduledBy:      string;
  scheduledAt:      string;
  calendarEventId?: string;
  memorialized?:    boolean;
};

type ScheduleInput = {
  activityId: string; title: string; icon: string; description: string;
  dateStr: string; dateDisplay: string; time: string;
  notes?: string; reminderEnabled: boolean;
};

type Ctx = {
  loading:            boolean;
  hasPartner:         boolean;
  coupleId:           string;
  myCode:             string;
  partnerCode:        string;
  likes:              Record<string, FamilyNightLike>;
  mySeen:             string[];
  matchedIds:         string[];   // activities both (or solo) partners have liked
  newMatchIds:        string[];   // matched, not yet acked by me — show the "you both picked" banner
  events:             FamilyNightEvent[];
  upcomingEvents:     FamilyNightEvent[];
  pastUnmemorialized: FamilyNightEvent[];
  swipe:              (activityId: string, title: string, direction: "left" | "right") => Promise<void>;
  ackMatch:           (activityId: string) => Promise<void>;
  scheduleEvent:      (input: ScheduleInput) => Promise<string>;
  cancelEvent:        (event: FamilyNightEvent) => Promise<void>;
  completeEvent:      (id: string, memorialized: boolean) => Promise<void>;
};

const FamilyNightCtx = createContext<Ctx>({
  loading: true, hasPartner: false, coupleId: "", myCode: "", partnerCode: "",
  likes: {}, mySeen: [], matchedIds: [], newMatchIds: [],
  events: [], upcomingEvents: [], pastUnmemorialized: [],
  swipe: async () => {}, ackMatch: async () => {},
  scheduleEvent: async () => "", cancelEvent: async () => {}, completeEvent: async () => {},
});

function parseTimeHour(time: string): number {
  try {
    const lower = time.toLowerCase();
    const isPM  = lower.includes("pm");
    const clean = lower.replace(/[apm\s]/g, "");
    let h = parseInt(clean.split(":")[0], 10);
    if (isPM && h !== 12) h += 12;
    if (!isPM && h === 12) h = 0;
    return h;
  } catch { return 18; }
}

function dateStrToDate(dateStr: string, time: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, parseTimeHour(time), 0, 0);
}

export function FamilyNightProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const { addEvent, removeEvent } = useCalendar();

  const myCode      = user?.inviteCode ?? "";
  const partnerCode = partner?.inviteCode ?? "";
  const hasPartner  = !!partnerCode;
  const coupleId    = myCode ? (partnerCode ? [myCode, partnerCode].sort().join("_") : myCode) : null;

  const [board,   setBoard]   = useState<BoardDoc>({});
  const [events,  setEvents]  = useState<FamilyNightEvent[]>([]);
  const [loadingBoard,  setLoadingBoard]  = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(true);

  useEffect(() => {
    if (!coupleId) { setBoard({}); setLoadingBoard(false); return; }
    setLoadingBoard(true);
    const unsub = onSnapshot(
      doc(db, "familyNightBoards", coupleId),
      snap => { setBoard((snap.data() as BoardDoc) ?? {}); setLoadingBoard(false); },
      () => setLoadingBoard(false),
    );
    return () => unsub();
  }, [coupleId]);

  useEffect(() => {
    if (!coupleId) { setEvents([]); setLoadingEvents(false); return; }
    setLoadingEvents(true);
    const q = query(collection(db, "familyNightEvents"), where("coupleId", "==", coupleId));
    const unsub = onSnapshot(
      q,
      snap => { setEvents(snap.docs.map(d => ({ id: d.id, ...d.data() } as FamilyNightEvent))); setLoadingEvents(false); },
      () => setLoadingEvents(false),
    );
    return () => unsub();
  }, [coupleId]);

  const likes  = board.likes ?? {};
  const mySeen = (board.seen ?? {})[myCode] ?? [];

  const matchedIds = useMemo(() => {
    return Object.keys(likes).filter(id => {
      const by = likes[id]?.by ?? [];
      return hasPartner ? (by.includes(myCode) && by.includes(partnerCode)) : by.includes(myCode);
    });
  }, [likes, hasPartner, myCode, partnerCode]);

  const newMatchIds = useMemo(() => {
    const acked = board.matchAcked ?? {};
    return matchedIds.filter(id => !(acked[id] ?? []).includes(myCode));
  }, [matchedIds, board.matchAcked, myCode]);

  const upcomingEvents = useMemo(
    () => events.filter(e => e.status === "upcoming" && dateStrToDate(e.dateStr, e.time) >= new Date())
      .sort((a, b) => dateStrToDate(a.dateStr, a.time).getTime() - dateStrToDate(b.dateStr, b.time).getTime()),
    [events],
  );

  const pastUnmemorialized = useMemo(
    () => events.filter(e => e.status === "upcoming" && !e.memorialized && dateStrToDate(e.dateStr, e.time) < new Date()),
    [events],
  );

  const swipe = useCallback(async (activityId: string, title: string, direction: "left" | "right") => {
    if (!coupleId || !myCode) return;
    const updates: Record<string, unknown> = { [`seen.${myCode}`]: arrayUnion(activityId) };
    let justMatched = false;
    if (direction === "right") {
      updates[`likes.${activityId}.by`] = arrayUnion(myCode);
      updates[`likes.${activityId}.at.${myCode}`] = new Date().toISOString();
      // Partner already liked this one before my swipe — this swipe is the
      // one that completes the match, so notify both instantly (push, in
      // case either app is backgrounded — the real-time reveal on-screen
      // happens for free via the onSnapshot listener above).
      justMatched = hasPartner && (likes[activityId]?.by ?? []).includes(partnerCode);
    }
    await setDoc(doc(db, "familyNightBoards", coupleId), updates, { merge: true }).catch(() => {});
    if (justMatched && partnerCode) {
      sendConnectionPush(partnerCode, "🎉 You both picked it!",
        `You both liked "${title}" — ready to schedule Family Night?`,
        { type: "family_night_match", activityId }).catch(() => {});
    }
  }, [coupleId, myCode, hasPartner, partnerCode, likes]);

  const ackMatch = useCallback(async (activityId: string) => {
    if (!coupleId || !myCode) return;
    await setDoc(doc(db, "familyNightBoards", coupleId), {
      [`matchAcked.${activityId}`]: arrayUnion(myCode),
    }, { merge: true }).catch(() => {});
  }, [coupleId, myCode]);

  const scheduleEvent = useCallback(async (input: ScheduleInput): Promise<string> => {
    if (!coupleId || !myCode) return "";
    const id = `fn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const calendarEventId = await addEvent(input.dateStr, {
      title: input.title, time: input.time, color: "#22C55E",
      description: input.notes, type: "family",
    }).catch(() => undefined);

    const record: FamilyNightEvent = {
      id, activityId: input.activityId, title: input.title, icon: input.icon, description: input.description,
      dateStr: input.dateStr, dateDisplay: input.dateDisplay, time: input.time,
      ...(input.notes ? { notes: input.notes } : {}),
      reminderEnabled: input.reminderEnabled,
      status: "upcoming", coupleId, scheduledBy: myCode, scheduledAt: new Date().toISOString(),
      ...(calendarEventId ? { calendarEventId } : {}),
    };
    await setDoc(doc(db, "familyNightEvents", id), record);

    if (input.reminderEnabled) {
      scheduleFamilyNightReminder(id, input.title, input.dateStr).catch(() => {});
    }
    return id;
  }, [coupleId, myCode, addEvent]);

  const cancelEvent = useCallback(async (event: FamilyNightEvent) => {
    await deleteDoc(doc(db, "familyNightEvents", event.id)).catch(() => {});
    if (event.calendarEventId) await removeEvent(event.calendarEventId).catch(() => {});
    await cancelFamilyNightReminder(event.id).catch(() => {});
  }, [removeEvent]);

  const completeEvent = useCallback(async (id: string, memorialized: boolean) => {
    await updateDoc(doc(db, "familyNightEvents", id), { status: "completed", memorialized }).catch(() => {});
  }, []);

  return (
    <FamilyNightCtx.Provider value={{
      loading: loadingBoard || loadingEvents, hasPartner, coupleId: coupleId ?? "", myCode, partnerCode,
      likes, mySeen, matchedIds, newMatchIds,
      events, upcomingEvents, pastUnmemorialized,
      swipe, ackMatch, scheduleEvent, cancelEvent, completeEvent,
    }}>
      {children}
    </FamilyNightCtx.Provider>
  );
}

export function useFamilyNight() {
  return useContext(FamilyNightCtx);
}

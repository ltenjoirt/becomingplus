import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import {
  collection, query, where, onSnapshot,
  doc, setDoc, updateDoc, deleteDoc,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { useCalendar } from "./CalendarContext";

// ── Types ─────────────────────────────────────────────────────────────────────

export type PlannedDate = {
  id:            string;
  // Embedded date idea data
  title:         string;
  emoji:         string;
  description:   string;
  category:      string;
  locationName?: string;
  address?:      string;
  lat?:          number;
  lon?:          number;
  estimatedCost: string;
  estimatedTime: string;
  // Planning preferences
  dateStr:       string;    // calendar key, e.g. "2026-7-20"
  dateDisplay:   string;    // human-readable, e.g. "July 20, 2026"
  time:          string;    // "7:00 PM"
  budget?:       string;    // "Free" | "$" | "$$" | "$$$"
  distanceMi?:   number;
  // Meta
  status:        "upcoming" | "completed" | "canceled";
  plannedAt:     string;    // ISO timestamp
  coupleId:      string;
  plannedBy:     string;    // userId
  // Post-date review
  rating?:       number;    // 1–5
  memory?:       string;
  isFavorite?:   boolean;
};

type PlanDateInput = {
  title:         string;
  emoji:         string;
  description:   string;
  category:      string;
  locationName?: string;
  address?:      string;
  lat?:          number;
  lon?:          number;
  estimatedCost: string;
  estimatedTime: string;
  dateStr:       string;
  dateDisplay:   string;
  time:          string;
  budget?:       string;
  distanceMi?:   number;
};

type ReviewInput = { rating?: number; memory?: string };

type Ctx = {
  upcomingDates:   PlannedDate[];
  completedDates:  PlannedDate[];
  favoriteDates:   PlannedDate[];
  nextDate:        PlannedDate | null;
  loading:         boolean;
  planDate:        (input: PlanDateInput) => Promise<string>;
  completeDate:    (id: string, review?: ReviewInput) => Promise<void>;
  cancelDate:      (id: string) => Promise<void>;
  toggleFavorite:  (id: string) => Promise<void>;
  updateReview:    (id: string, review: ReviewInput) => Promise<void>;
};

const PlannedDatesCtx = createContext<Ctx>({
  upcomingDates:  [],
  completedDates: [],
  favoriteDates:  [],
  nextDate:       null,
  loading:        true,
  planDate:        async () => "",
  completeDate:    async () => {},
  cancelDate:      async () => {},
  toggleFavorite:  async () => {},
  updateReview:    async () => {},
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCoupleId(a: string, b: string): string {
  return [a, b].sort().join("_");
}

// Convert "2026-7-20" to a Date for sorting
function dateStrToDate(dateStr: string, time: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const hour = parseTime(time);
  const dt = new Date(y, m - 1, d, hour, 0, 0);
  return dt;
}

function parseTime(time: string): number {
  try {
    const lower = time.toLowerCase();
    const isPM  = lower.includes("pm");
    const clean = lower.replace(/[apm\s]/g, "");
    const parts = clean.split(":").map(Number);
    let h = parts[0];
    if (isPM && h !== 12) h += 12;
    if (!isPM && h === 12) h = 0;
    return h;
  } catch {
    return 19; // fallback 7pm
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out = { ...obj };
  for (const k of Object.keys(out)) {
    if (out[k] === undefined) delete out[k];
  }
  return out;
}

// ── Provider ──────────────────────────────────────────────────────────────────

export function PlannedDatesProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const { addEvent }      = useCalendar();

  const [allDates, setAllDates] = useState<PlannedDate[]>([]);
  const [loading,  setLoading]  = useState(true);

  const userId   = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const coupleId  = userId
    ? partnerId ? makeCoupleId(userId, partnerId) : userId
    : null;

  useEffect(() => {
    if (!coupleId) { setAllDates([]); setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, "plannedDates"), where("coupleId", "==", coupleId));
    const unsub = onSnapshot(
      q,
      snap => {
        const list = snap.docs
          .map(d => ({ id: d.id, ...d.data() } as PlannedDate));
        setAllDates(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return () => unsub();
  }, [coupleId]);

  const now = new Date();

  const upcomingDates = useMemo(() =>
    allDates
      .filter(d => d.status === "upcoming")
      .sort((a, b) => dateStrToDate(a.dateStr, a.time).getTime() - dateStrToDate(b.dateStr, b.time).getTime()),
    [allDates],
  );

  const completedDates = useMemo(() =>
    allDates
      .filter(d => d.status === "completed")
      .sort((a, b) => b.plannedAt.localeCompare(a.plannedAt)),
    [allDates],
  );

  const favoriteDates = useMemo(() =>
    allDates
      .filter(d => !!d.isFavorite)
      .sort((a, b) => b.plannedAt.localeCompare(a.plannedAt)),
    [allDates],
  );

  const nextDate = useMemo(() => upcomingDates[0] ?? null, [upcomingDates]);

  const planDate = useCallback(async (input: PlanDateInput): Promise<string> => {
    if (!coupleId || !userId) return "";

    const id = `pd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record: PlannedDate = stripUndefined({
      ...input,
      id,
      status:    "upcoming",
      plannedAt: new Date().toISOString(),
      coupleId,
      plannedBy: userId,
    }) as PlannedDate;

    await setDoc(doc(db, "plannedDates", id), record);

    // Add to shared calendar
    await addEvent(input.dateStr, {
      title: `${input.emoji} ${input.locationName ?? input.title}`,
      time:  input.time,
      color: "#F0427A",
      emoji: input.emoji,
      type:  "date",
    }).catch(() => {});

    return id;
  }, [coupleId, userId, addEvent]);

  const completeDate = useCallback(async (id: string, review?: ReviewInput) => {
    const update: Partial<PlannedDate> & Record<string, unknown> = { status: "completed" };
    if (review?.rating   != null) update.rating  = review.rating;
    if (review?.memory)           update.memory  = review.memory;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await updateDoc(doc(db, "plannedDates", id), update as any).catch(() => {});
  }, []);

  const cancelDate = useCallback(async (id: string) => {
    await updateDoc(doc(db, "plannedDates", id), { status: "canceled" }).catch(() => {});
  }, []);

  const toggleFavorite = useCallback(async (id: string) => {
    const d = allDates.find(x => x.id === id);
    if (!d) return;
    await updateDoc(doc(db, "plannedDates", id), { isFavorite: !d.isFavorite }).catch(() => {});
  }, [allDates]);

  const updateReview = useCallback(async (id: string, review: ReviewInput) => {
    const update: Partial<PlannedDate> = {};
    if (review.rating  != null) update.rating  = review.rating;
    if (review.memory)          update.memory  = review.memory;
    if (!Object.keys(update).length) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await updateDoc(doc(db, "plannedDates", id), update as any).catch(() => {});
  }, []);

  return (
    <PlannedDatesCtx.Provider value={{
      upcomingDates, completedDates, favoriteDates, nextDate,
      loading, planDate, completeDate, cancelDate, toggleFavorite, updateReview,
    }}>
      {children}
    </PlannedDatesCtx.Provider>
  );
}

export function usePlannedDates() {
  return useContext(PlannedDatesCtx);
}

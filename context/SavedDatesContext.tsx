import React, { createContext, useContext, useState, useEffect } from "react";
import {
  collection, query, where, onSnapshot,
  doc, setDoc, deleteDoc,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import type { DateItinerary } from "../lib/dateItineraryService";

// Mirrors DateIdea from date-wheel.tsx — duplicated to avoid circular imports
export type SavedDate = {
  firestoreId:   string;
  savedAt:       string;
  savedBy:       string;
  savedByName:   string;
  coupleId:      string;
  // DateIdea fields
  id:            string;
  title:         string;
  description:   string;
  category:      string;
  estimatedCost: string;
  estimatedTime: string;
  emoji:         string;
  locationName?: string;
  distance?:     string;
  address?:      string;
  phone?:        string;
  lat?:          number;
  lon?:          number;
  openNow?:      boolean;
  whyItFits?:    string;
  cuisine?:      string;
  // combo date second venue
  comboEmoji?:        string;
  comboTitle?:        string;
  comboLocationName?: string;
  comboDistance?:     string;
  comboLat?:          number;
  comboLon?:          number;
  comboCost?:         string;
  // Full generated itinerary — present when saved from the Date Planner screen
  itinerary?:    DateItinerary;
};

type SavedDatesContextType = {
  savedDates:  SavedDate[];
  loading:     boolean;
  addSavedDate: (idea: Omit<SavedDate, "firestoreId" | "savedAt" | "savedBy" | "savedByName" | "coupleId">) => Promise<void>;
  removeSavedDate: (firestoreId: string) => Promise<void>;
  isDateSaved: (ideaId: string) => boolean;
};

const SavedDatesCtx = createContext<SavedDatesContextType>({
  savedDates: [],
  loading: false,
  addSavedDate: async () => {},
  removeSavedDate: async () => {},
  isDateSaved: () => false,
});

export function SavedDatesProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [savedDates, setSavedDates] = useState<SavedDate[]>([]);
  const [loading, setLoading] = useState(true);

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const coupleId  = userId
    ? partnerId
      ? [userId, partnerId].sort().join("_")
      : userId
    : null;

  useEffect(() => {
    if (!coupleId) { setSavedDates([]); setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, "savedDates"), where("coupleId", "==", coupleId));
    const unsub = onSnapshot(q, snap => {
      const list = snap.docs
        .map(d => ({ firestoreId: d.id, ...d.data() } as SavedDate))
        .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
      setSavedDates(list);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [coupleId]);

  const addSavedDate = async (
    idea: Omit<SavedDate, "firestoreId" | "savedAt" | "savedBy" | "savedByName" | "coupleId">,
  ) => {
    if (!coupleId || !userId) return;
    // Deduplicate by idea.id
    if (savedDates.some(s => s.id === idea.id)) return;
    const firestoreId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const payload: Record<string, unknown> = {
      ...idea,
      firestoreId,
      savedAt:     new Date().toISOString(),
      savedBy:     userId,
      savedByName: user?.name ?? "You",
      coupleId,
    };
    // Strip undefined values — Firestore rejects them
    for (const key of Object.keys(payload)) {
      if (payload[key] === undefined) delete payload[key];
    }
    await setDoc(doc(db, "savedDates", firestoreId), payload);
  };

  const removeSavedDate = async (firestoreId: string) => {
    await deleteDoc(doc(db, "savedDates", firestoreId)).catch(() => {});
  };

  const isDateSaved = (ideaId: string) => savedDates.some(s => s.id === ideaId);

  return (
    <SavedDatesCtx.Provider value={{ savedDates, loading, addSavedDate, removeSavedDate, isDateSaved }}>
      {children}
    </SavedDatesCtx.Provider>
  );
}

export function useSavedDates() {
  return useContext(SavedDatesCtx);
}

import React, { createContext, useContext, useState, useEffect } from "react";
import {
  collection, query, where, onSnapshot,
  doc, setDoc, deleteDoc,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";

export type MealCategory =
  | "breakfast" | "lunch" | "dinner" | "snack"
  | "high-protein" | "family" | "budget"
  | "20-min" | "date-night" | "healthy" | "comfort-food"
  | "mexican" | "chicken" | "seafood" | "beef" | "vegetarian";

export type SavedMeal = {
  id:           string;
  name:         string;
  description?: string;
  emoji?:       string;
  categories:   MealCategory[];
  protein?:     number;
  calories?:    number;
  prepTime?:    string;
  ingredients:  string[];
  instructions: string[];
  savedAt:      string;
  coupleId:     string;
  savedBy:      string;
};

type CtxType = {
  savedMeals: SavedMeal[];
  loading:    boolean;
  saveMeal:   (meal: Omit<SavedMeal, "id" | "savedAt" | "coupleId" | "savedBy">) => string;
  unsaveMeal: (id: string) => void;
};

const SavedMealsCtx = createContext<CtxType>({
  savedMeals: [],
  loading:    true,
  saveMeal:   () => "",
  unsaveMeal: () => {},
});

export function SavedMealsProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [loading,    setLoading]    = useState(true);

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const coupleId  = userId
    ? partnerId ? [userId, partnerId].sort().join("_") : userId
    : null;

  useEffect(() => {
    if (!coupleId) { setSavedMeals([]); setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, "savedMeals"), where("coupleId", "==", coupleId));
    const unsub = onSnapshot(
      q,
      snap => {
        setSavedMeals(
          snap.docs
            .map(d => ({ id: d.id, ...d.data() } as SavedMeal))
            .sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
        );
        setLoading(false);
      },
      () => setLoading(false),
    );
    return () => unsub();
  }, [coupleId]);

  const saveMeal = (meal: Omit<SavedMeal, "id" | "savedAt" | "coupleId" | "savedBy">): string => {
    if (!coupleId || !userId) return "";
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setDoc(doc(db, "savedMeals", id), {
      ...meal,
      id,
      savedAt:  new Date().toISOString(),
      coupleId,
      savedBy:  userId,
    }).catch(() => {});
    return id;
  };

  const unsaveMeal = (id: string) =>
    deleteDoc(doc(db, "savedMeals", id)).catch(() => {});

  return (
    <SavedMealsCtx.Provider value={{ savedMeals, loading, saveMeal, unsaveMeal }}>
      {children}
    </SavedMealsCtx.Provider>
  );
}

export function useSavedMeals() {
  return useContext(SavedMealsCtx);
}

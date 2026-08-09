import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { CheatCategory, CheatItem, CheatSuggestion, NewCheatSuggestion } from "../constants/cheatSheet";

// ── Cheat Sheet store ───────────────────────────────────────────────────────────
//
// Two-sided, couple-scoped, real-time. Each person fills out ONE cheat-sheet
// profile ABOUT THEMSELVES; their partner reads it. So this store exposes TWO
// datasets:
//
//   • myItems       — the info I provide about myself. EDITABLE (add/update/delete).
//                     This is what my partner sees.
//   • partnerItems  — the info my partner provided about themselves. READ-ONLY.
//                     This is what I view on the Cheat Sheet screen.
//
// A user never sees their OWN answers in the partner-facing view — the two
// datasets come from two different Firestore documents, keyed by invite code:
//
//     couples/{accountId}/cheatSheets/{userCode}   →  { userCode, items[], updatedAt }
//
// Both docs live under the couple, so the existing couples/{accountId}/{**}
// security rule (isCoupleMember) already scopes reads/writes to the two paired
// members and nobody else — no new rules are required. Real-time sync is via two
// onSnapshot listeners (my doc + partner's doc): when one person edits, the other
// receives it without restarting the app. Only ever writing my OWN doc means the
// whole-array write below is conflict-free.

const SUGG_PREFIX = "usplus_cheatsheet_suggestions_v1_";
const suggKey    = (code?: string | null) => `${SUGG_PREFIX}${code ?? "local"}`;

const cheatDocRef = (accountId: string, code: string) =>
  doc(db, "users", accountId, "cheatSheets", code);

function newId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

type CheatSheetContextType = {
  // ── MY cheat-sheet profile (what my partner sees) — EDITABLE ────────────────
  myItems: CheatItem[];
  loaded: boolean;
  itemsByCategory: (category: CheatCategory) => CheatItem[];
  countByCategory: (category: CheatCategory) => number;
  addItem: (data: Omit<CheatItem, "id" | "createdAt" | "updatedAt">) => Promise<CheatItem>;
  updateItem: (id: string, patch: Partial<Omit<CheatItem, "id" | "createdAt">>) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  // ── PARTNER's cheat-sheet profile (what I view) — READ-ONLY ─────────────────
  partnerItems: CheatItem[];
  partnerItemsByCategory: (category: CheatCategory) => CheatItem[];
  partnerCountByCategory: (category: CheatCategory) => number;
  // ── Smart Suggestions (Phase 8) — a future feature enqueues a proposal via
  //    suggest(); the UI surfaces it and accept() creates the item, dismiss() drops it.
  suggestions: CheatSuggestion[];
  suggest: (data: NewCheatSuggestion) => void;
  acceptSuggestion: (id: string) => Promise<void>;
  dismissSuggestion: (id: string) => void;
};

const Ctx = createContext<CheatSheetContextType>({
  myItems: [],
  loaded: false,
  itemsByCategory: () => [],
  countByCategory: () => 0,
  addItem: async () => ({ id: "", category: "notes", createdAt: "", updatedAt: "" }),
  updateItem: async () => {},
  deleteItem: async () => {},
  partnerItems: [],
  partnerItemsByCategory: () => [],
  partnerCountByCategory: () => 0,
  suggestions: [],
  suggest: () => {},
  acceptSuggestion: async () => {},
  dismissSuggestion: () => {},
});

export function CheatSheetProvider({ children }: { children: React.ReactNode }) {
  const { user, partner, accountId } = useUser();
  const myCode      = user?.accountId ?? null;
  const partnerCode = partner?.accountId ?? null;

  const [myItems,      setMyItems]      = useState<CheatItem[]>([]);
  const [partnerItems, setPartnerItems] = useState<CheatItem[]>([]);
  const [loaded,       setLoaded]       = useState(false);

  // Mirror of myItems so the add/update/delete writers compute the next array from
  // the latest value without threading it through every call site.
  const myItemsRef = useRef<CheatItem[]>([]);
  useEffect(() => { myItemsRef.current = myItems; }, [myItems]);

  // ── Real-time: listen to MY doc (editable) + PARTNER's doc (read-only) ───────
  useEffect(() => {
    setLoaded(false);
    setMyItems([]);
    setPartnerItems([]);
    myItemsRef.current = [];

    // In Us+ this required a couple to exist before anything could be edited.
    // Before+ roots the sheet at the user's own account, which always exists once
    // onboarded — so a solo user can read and write their own answers freely.
    if (!accountId || !myCode) { setLoaded(true); return; }

    const unsubs: Array<() => void> = [];
    let myDone = false;
    let partnerDone = !partnerCode;   // no partner code → treat as already settled
    const markLoaded = () => { if (myDone && partnerDone) setLoaded(true); };

    unsubs.push(onSnapshot(
      cheatDocRef(accountId, myCode),
      snap => {
        const items = snap.data()?.items;
        setMyItems(Array.isArray(items) ? items : []);
        myDone = true; markLoaded();
      },
      () => { myDone = true; markLoaded(); },
    ));

    if (partnerCode) {
      unsubs.push(onSnapshot(
        cheatDocRef(accountId, partnerCode),
        snap => {
          const items = snap.data()?.items;
          setPartnerItems(Array.isArray(items) ? items : []);
          partnerDone = true; markLoaded();
        },
        () => { partnerDone = true; markLoaded(); },
      ));
    }

    return () => unsubs.forEach(u => u());
  }, [accountId, myCode, partnerCode]);

  // Persist the next version of MY items — optimistic local update first (instant
  // UI), then the couple-scoped Firestore write; the snapshot listener echoes it
  // back to confirm and the partner's listener receives it in real time.
  const persistMine = async (next: CheatItem[]) => {
    setMyItems(next);
    myItemsRef.current = next;
    if (!accountId || !myCode) return;
    await setDoc(
      cheatDocRef(accountId, myCode),
      { userCode: myCode, items: next, updatedAt: serverTimestamp() },
      { merge: true },
    ).catch(() => {});
  };

  const addItem: CheatSheetContextType["addItem"] = async (data) => {
    const now = new Date().toISOString();
    const item: CheatItem = { ...data, id: newId(), createdAt: now, updatedAt: now };
    await persistMine([item, ...myItemsRef.current]);
    return item;
  };

  const updateItem: CheatSheetContextType["updateItem"] = async (id, patch) => {
    await persistMine(
      myItemsRef.current.map(it => it.id === id ? { ...it, ...patch, updatedAt: new Date().toISOString() } : it),
    );
  };

  const deleteItem: CheatSheetContextType["deleteItem"] = async (id) => {
    await persistMine(myItemsRef.current.filter(it => it.id !== id));
  };

  // ── Suggestions ──────────────────────────────────────────────────────────────
  // Kept local + private, keyed by the user's own code (nothing produces these
  // yet; when something does, accept() creates the item in MY profile above).
  const [suggestions, setSuggestions] = useState<CheatSuggestion[]>([]);
  const suggLoadedForCode = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    suggLoadedForCode.current = null;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(suggKey(myCode));
        const parsed: CheatSuggestion[] = raw ? JSON.parse(raw) : [];
        if (!cancelled) setSuggestions(Array.isArray(parsed) ? parsed : []);
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) suggLoadedForCode.current = myCode;
      }
    })();
    return () => { cancelled = true; };
  }, [myCode]);

  useEffect(() => {
    if (suggLoadedForCode.current !== myCode) return;
    AsyncStorage.setItem(suggKey(myCode), JSON.stringify(suggestions)).catch(() => {});
  }, [suggestions, myCode]);

  const suggest: CheatSheetContextType["suggest"] = (data) => {
    setSuggestions(prev => {
      if (prev.some(p => p.category === data.category && p.prompt === data.prompt)) return prev;
      return [{ ...data, id: newId(), createdAt: new Date().toISOString() }, ...prev];
    });
  };

  const acceptSuggestion: CheatSheetContextType["acceptSuggestion"] = async (id) => {
    const s = suggestions.find(x => x.id === id);
    if (!s) return;
    await addItem({ category: s.category, ...s.item });
    setSuggestions(prev => prev.filter(x => x.id !== id));
  };

  const dismissSuggestion: CheatSheetContextType["dismissSuggestion"] = (id) => {
    setSuggestions(prev => prev.filter(x => x.id !== id));
  };

  const value = useMemo<CheatSheetContextType>(() => ({
    myItems,
    loaded,
    itemsByCategory: (category) => myItems.filter(it => it.category === category),
    countByCategory: (category) => myItems.reduce((n, it) => n + (it.category === category ? 1 : 0), 0),
    addItem,
    updateItem,
    deleteItem,
    partnerItems,
    partnerItemsByCategory: (category) => partnerItems.filter(it => it.category === category),
    partnerCountByCategory: (category) => partnerItems.reduce((n, it) => n + (it.category === category ? 1 : 0), 0),
    suggestions,
    suggest,
    acceptSuggestion,
    dismissSuggestion,
  }), [myItems, partnerItems, loaded, suggestions]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCheatSheet() {
  return useContext(Ctx);
}

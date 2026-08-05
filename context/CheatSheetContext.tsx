import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useUser } from "./UserContext";
import { CheatCategory, CheatItem, CheatSuggestion, NewCheatSuggestion } from "../constants/cheatSheet";

// ── Partner Cheat Sheet store ──────────────────────────────────────────────────
//
// Private, per-account, local-first. Keyed by the user's invite code so switching
// accounts (or signing out) never leaks one person's private notes into another's.
// Local storage also guarantees the privacy the feature requires (gift ideas must
// never reach the partner). If cross-device sync is wanted later, it swaps in here
// behind the same API without touching any screen.

const KEY_PREFIX = "usplus_cheatsheet_v1_";
const SUGG_PREFIX = "usplus_cheatsheet_suggestions_v1_";
const storageKey = (code?: string | null) => `${KEY_PREFIX}${code ?? "local"}`;
const suggKey    = (code?: string | null) => `${SUGG_PREFIX}${code ?? "local"}`;

function newId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

type CheatSheetContextType = {
  items: CheatItem[];
  loaded: boolean;
  itemsByCategory: (category: CheatCategory) => CheatItem[];
  countByCategory: (category: CheatCategory) => number;
  addItem: (data: Omit<CheatItem, "id" | "createdAt" | "updatedAt">) => Promise<CheatItem>;
  updateItem: (id: string, patch: Partial<Omit<CheatItem, "id" | "createdAt">>) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  // ── Smart Suggestions (Phase 8) — a future feature enqueues a proposal via
  //    suggest(); the UI surfaces it and accept() creates the item, dismiss() drops it.
  suggestions: CheatSuggestion[];
  suggest: (data: NewCheatSuggestion) => void;
  acceptSuggestion: (id: string) => Promise<void>;
  dismissSuggestion: (id: string) => void;
};

const Ctx = createContext<CheatSheetContextType>({
  items: [],
  loaded: false,
  itemsByCategory: () => [],
  countByCategory: () => 0,
  addItem: async () => ({ id: "", category: "notes", createdAt: "", updatedAt: "" }),
  updateItem: async () => {},
  deleteItem: async () => {},
  suggestions: [],
  suggest: () => {},
  acceptSuggestion: async () => {},
  dismissSuggestion: () => {},
});

export function CheatSheetProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const code = user?.inviteCode ?? null;

  const [items, setItems] = useState<CheatItem[]>([]);
  const [suggestions, setSuggestions] = useState<CheatSuggestion[]>([]);
  const [loaded, setLoaded] = useState(false);
  // Guards the persist-on-change effect from writing the previous account's items
  // to the new account's key during the brief moment right after `code` changes.
  const loadedForCode = useRef<string | null>(null);

  // Load whenever the account changes.
  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    (async () => {
      try {
        const [rawItems, rawSugg] = await Promise.all([
          AsyncStorage.getItem(storageKey(code)),
          AsyncStorage.getItem(suggKey(code)),
        ]);
        const parsedItems: CheatItem[] = rawItems ? JSON.parse(rawItems) : [];
        const parsedSugg: CheatSuggestion[] = rawSugg ? JSON.parse(rawSugg) : [];
        if (!cancelled) {
          setItems(Array.isArray(parsedItems) ? parsedItems : []);
          setSuggestions(Array.isArray(parsedSugg) ? parsedSugg : []);
        }
      } catch {
        if (!cancelled) { setItems([]); setSuggestions([]); }
      } finally {
        if (!cancelled) {
          loadedForCode.current = code;
          setLoaded(true);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [code]);

  // Persist after any change — but only once the current account's data is loaded.
  useEffect(() => {
    if (!loaded || loadedForCode.current !== code) return;
    AsyncStorage.setItem(storageKey(code), JSON.stringify(items)).catch(() => {});
  }, [items, loaded, code]);

  useEffect(() => {
    if (!loaded || loadedForCode.current !== code) return;
    AsyncStorage.setItem(suggKey(code), JSON.stringify(suggestions)).catch(() => {});
  }, [suggestions, loaded, code]);

  const addItem: CheatSheetContextType["addItem"] = async (data) => {
    const now = new Date().toISOString();
    const item: CheatItem = { ...data, id: newId(), createdAt: now, updatedAt: now };
    setItems(prev => [item, ...prev]);
    return item;
  };

  const updateItem: CheatSheetContextType["updateItem"] = async (id, patch) => {
    setItems(prev => prev.map(it => it.id === id ? { ...it, ...patch, updatedAt: new Date().toISOString() } : it));
  };

  const deleteItem: CheatSheetContextType["deleteItem"] = async (id) => {
    setItems(prev => prev.filter(it => it.id !== id));
  };

  // ── Suggestions ─────────────────────────────────────────────────────────────
  const suggest: CheatSheetContextType["suggest"] = (data) => {
    setSuggestions(prev => {
      // Skip an identical proposal that's already pending.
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
    items,
    loaded,
    itemsByCategory: (category) => items.filter(it => it.category === category),
    countByCategory: (category) => items.reduce((n, it) => n + (it.category === category ? 1 : 0), 0),
    addItem,
    updateItem,
    deleteItem,
    suggestions,
    suggest,
    acceptSuggestion,
    dismissSuggestion,
  }), [items, loaded, suggestions]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCheatSheet() {
  return useContext(Ctx);
}

import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "usplus_weekly_rules_v1";

export type WeeklyRule = {
  id:        string;
  text:      string;
  createdAt: string;
  emoji:     string;
};

type Ctx = {
  rules:       WeeklyRule[];
  addRule:     (text: string, emoji: string) => void;
  updateRule:  (id: string, text: string, emoji: string) => void;
  deleteRule:  (id: string) => void;
};

const WeeklyRulesContext = createContext<Ctx>({
  rules: [], addRule: () => {}, updateRule: () => {}, deleteRule: () => {},
});

export function WeeklyRulesProvider({ children }: { children: React.ReactNode }) {
  const [rules, setRules] = useState<WeeklyRule[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      if (raw) {
        try { setRules(JSON.parse(raw)); } catch {}
      }
    });
  }, []);

  const persist = (next: WeeklyRule[]) => {
    setRules(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };

  const addRule = (text: string, emoji: string) => {
    const rule: WeeklyRule = {
      id:        Date.now().toString(),
      text:      text.trim(),
      emoji,
      createdAt: new Date().toISOString(),
    };
    persist([...rules, rule]);
  };

  const updateRule = (id: string, text: string, emoji: string) => {
    persist(rules.map(r => r.id === id ? { ...r, text: text.trim(), emoji } : r));
  };

  const deleteRule = (id: string) => {
    persist(rules.filter(r => r.id !== id));
  };

  return (
    <WeeklyRulesContext.Provider value={{ rules, addRule, updateRule, deleteRule }}>
      {children}
    </WeeklyRulesContext.Provider>
  );
}

export function useWeeklyRules() {
  return useContext(WeeklyRulesContext);
}

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useUser } from "./UserContext";
import { getAppNow, useDevClock } from "../lib/devClock";
import { localDateKey } from "../lib/dailyCycle";
import {
  WeeklyConnectionRecord, WeeklyConnectionStatus, WeeklyConnectionStep, WeeklyConnectionSettings, DEFAULT_SETTINGS,
  isConnectionDay, dayLabel, statusOf, statusLabel, stepOf, formatTime,
  conversationIndexOf, conversationAnswersOf, prayerRequestsOf, PrayerRequest,
  reflectionOf, ReflectionState,
} from "../lib/weeklyConnection/model";
import {
  DateIdea, dateIdeaById, deterministicIdeaId, shuffleIdeaId,
} from "../lib/weeklyConnection/dateIdeas";
import {
  ConversationQuestion, buildConversationQuestionIds, resolveQuestions,
} from "../lib/weeklyConnection/conversation";
import {
  listenToConnection, startConnection as startSvc, completeConnection as completeSvc,
  listenToSettings, saveSettings as saveSettingsSvc, setDateIdea as setDateIdeaSvc, advanceStep as advanceStepSvc,
  saveConversationAnswer as saveAnswerSvc, setConversationIndex as setIndexSvc,
  savePrayer as savePrayerSvc, skipPrayer as skipPrayerSvc,
  saveReflectionField as saveReflSvc, markReflectionDone as markReflDoneSvc, finishConnection as finishSvc,
} from "../lib/weeklyConnection/service";

// ── Weekly Connection — app-wide provider (ONE state system) ──────────────────
// Owns the single live listener on THIS week's shared record and exposes the
// derived view to the Home card and the Weekly Connection screen — one source of
// truth, no duplicate state/listeners/routes. The card is available only on the
// couple's chosen day (Phase 1: a fixed default; Phase 2 makes it a setting). The
// active week is keyed by that day's date so a new week starts a fresh ritual.
// ──────────────────────────────────────────────────────────────────────────────

type WeeklyConnectionValue = {
  available:    boolean;              // paired + coupleId + it's the connection day
  loading:      boolean;
  day:          number;               // 0–6
  dayLabel:     string;               // "Friday"
  timeLabel:    string;               // "6:00 PM"
  settings:     WeeklyConnectionSettings;
  settingsConfigured: boolean;        // has the couple explicitly chosen? (else defaults)
  weekKey:      string;               // "YYYY-MM-DD"
  record:       WeeklyConnectionRecord | null;
  status:       WeeklyConnectionStatus;
  statusLabel:  string;
  step:         WeeklyConnectionStep;
  dateIdea:     DateIdea;             // the current recommendation (resolved)
  myCode:       string | null;
  partnerCode:  string | null;
  // Guided conversation (Phase 4)
  conversationQuestions: ConversationQuestion[];
  conversationIndex:     number;
  conversationAnswers:   Record<string, Record<string, string>>;
  // Pray together (Phase 5)
  prayerRequests: PrayerRequest[];
  // Weekly reflection (Phase 6)
  reflection:   ReflectionState;
  coupleId:     string | null;
  startConnection:    () => Promise<boolean>;
  completeConnection: () => Promise<boolean>;
  updateSettings:     (patch: Partial<WeeklyConnectionSettings>) => Promise<boolean>;
  shuffleDate:        () => Promise<boolean>;
  confirmDate:        () => Promise<boolean>;
  goToStep:           (step: WeeklyConnectionStep) => Promise<boolean>;
  saveConversationAnswer: (questionId: string, text: string) => Promise<boolean>;
  setConversationIndex:   (index: number) => Promise<boolean>;
  savePrayer:             (texts: string[]) => Promise<boolean>;
  skipPrayer:             () => Promise<boolean>;
  saveConnectionRating:   (rating: number) => Promise<boolean>;
  saveFavorite:           (text: string) => Promise<boolean>;
  markReflectionDone:     () => Promise<boolean>;
  finishConnection:       () => Promise<boolean>;
};

const Ctx = createContext<WeeklyConnectionValue | null>(null);

export function WeeklyConnectionProvider({ children }: { children: React.ReactNode }) {
  const { coupleId, user, partner, mode } = useUser();
  useDevClock(); // re-derive the day/week when a dev time-travel shifts the clock

  // Couple-shared settings (day + time), synced to both partners. Defaults apply
  // until the couple explicitly saves.
  const [settings, setSettings] = useState<WeeklyConnectionSettings>(DEFAULT_SETTINGS);
  const [settingsConfigured, setSettingsConfigured] = useState(false);
  useEffect(() => {
    if (!coupleId) { setSettings(DEFAULT_SETTINGS); setSettingsConfigured(false); return; }
    const unsub = listenToSettings(coupleId, (s, configured) => {
      setSettings(s ?? DEFAULT_SETTINGS);
      setSettingsConfigured(configured);
    });
    return () => unsub();
  }, [coupleId]);

  const day = settings.day;
  const now = getAppNow();
  const isDay = isConnectionDay(now, day);
  const available = mode === "paired" && !!coupleId && isDay;
  const weekKey = localDateKey(now); // the connection-day occurrence (card only shows that day)

  const [record, setRecord] = useState<WeeklyConnectionRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!available || !coupleId) { setRecord(null); setLoading(false); return; }
    setLoading(true);
    const unsub = listenToConnection(coupleId, weekKey, r => { setRecord(r); setLoading(false); });
    return () => unsub();
  }, [available, coupleId, weekKey]);

  const status = statusOf(record);
  const step = stepOf(record);
  // The current recommendation: an explicit (shuffled/confirmed) idea if set,
  // otherwise the deterministic opening pick for this week (identical on both
  // devices, no write needed).
  const currentIdeaId = record?.dateIdeaId ?? deterministicIdeaId(weekKey);
  const dateIdea = dateIdeaById(currentIdeaId) ?? dateIdeaById(deterministicIdeaId(weekKey))!;

  const myCode = user?.inviteCode ?? null;
  const partnerCode = partner?.inviteCode ?? null;
  // Deterministic conversation set for the week — identical for both partners.
  const conversationQuestions = useMemo(() => resolveQuestions(buildConversationQuestionIds(weekKey)), [weekKey]);
  const conversationIndex = conversationIndexOf(record);
  const conversationAnswers = conversationAnswersOf(record);
  const prayerRequests = prayerRequestsOf(record);
  const reflection = reflectionOf(record);

  const value = useMemo<WeeklyConnectionValue>(() => {
    const by = user?.inviteCode ?? null;
    return {
      available, loading, day, dayLabel: dayLabel(day), timeLabel: formatTime(settings.hour, settings.minute),
      settings, settingsConfigured, weekKey,
      record, status, statusLabel: statusLabel(status), step, dateIdea,
      myCode, partnerCode, conversationQuestions, conversationIndex, conversationAnswers,
      prayerRequests, reflection, coupleId,
      startConnection: async () => {
        if (!coupleId) return false;
        return (await startSvc(coupleId, weekKey, day, by, getAppNow().toISOString())).ok;
      },
      completeConnection: async () => {
        if (!coupleId) return false;
        return (await completeSvc(coupleId, weekKey, day, by, getAppNow().toISOString())).ok;
      },
      updateSettings: async (patch) => {
        if (!coupleId) return false;
        return (await saveSettingsSvc(coupleId, { ...settings, ...patch }, by, getAppNow().toISOString())).ok;
      },
      shuffleDate: async () => {
        if (!coupleId) return false;
        return (await setDateIdeaSvc(coupleId, weekKey, shuffleIdeaId(currentIdeaId), by, getAppNow().toISOString())).ok;
      },
      confirmDate: async () => {
        if (!coupleId) return false;
        // Persist the chosen idea (shared) ONLY — navigation is local now, so we no
        // longer write the shared `step` (which used to move both partners' screens).
        // The caller advances its own screen to the conversation step.
        return (await setDateIdeaSvc(coupleId, weekKey, currentIdeaId, by, getAppNow().toISOString())).ok;
      },
      goToStep: async (s) => {
        if (!coupleId) return false;
        return (await advanceStepSvc(coupleId, weekKey, s, by, getAppNow().toISOString())).ok;
      },
      saveConversationAnswer: async (questionId, text) => {
        if (!coupleId || !by) return false;
        return (await saveAnswerSvc(coupleId, weekKey, questionId, by, text, by, getAppNow().toISOString())).ok;
      },
      setConversationIndex: async (index) => {
        if (!coupleId) return false;
        return (await setIndexSvc(coupleId, weekKey, index, by, getAppNow().toISOString())).ok;
      },
      savePrayer: async (texts) => {
        if (!coupleId) return false;
        const stamp = getAppNow().getTime();
        const requests: PrayerRequest[] = texts.map(t => t.trim()).filter(Boolean)
          .map((text, i) => ({ id: `${weekKey}_${by ?? "x"}_${stamp}_${i}`, text, by }));
        return (await savePrayerSvc(coupleId, weekKey, requests, by, getAppNow().toISOString())).ok;
      },
      skipPrayer: async () => {
        if (!coupleId) return false;
        return (await skipPrayerSvc(coupleId, weekKey, by, getAppNow().toISOString())).ok;
      },
      saveConnectionRating: async (rating) => {
        if (!coupleId || !by) return false;
        return (await saveReflSvc(coupleId, weekKey, by, { connection: rating }, by, getAppNow().toISOString())).ok;
      },
      saveFavorite: async (text) => {
        if (!coupleId || !by) return false;
        return (await saveReflSvc(coupleId, weekKey, by, { favorite: text.trim() }, by, getAppNow().toISOString())).ok;
      },
      markReflectionDone: async () => {
        if (!coupleId || !by) return false;
        return (await markReflDoneSvc(coupleId, weekKey, by, by, getAppNow().toISOString())).ok;
      },
      finishConnection: async () => {
        if (!coupleId) return false;
        const names = { p1Name: user?.name ?? "You", p2Name: partner?.name ?? "Your partner" };
        return (await finishSvc(coupleId, weekKey, dateIdea?.title ?? "", names, by, getAppNow().toISOString())).ok;
      },
    };
  }, [available, loading, day, settings, settingsConfigured, weekKey, record, status, step, currentIdeaId, dateIdea, myCode, partnerCode, conversationQuestions, conversationIndex, conversationAnswers, prayerRequests, reflection, coupleId, user?.inviteCode, user?.name, partner?.name]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWeeklyConnection(): WeeklyConnectionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWeeklyConnection must be used within WeeklyConnectionProvider");
  return v;
}

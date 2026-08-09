import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { faithEnabled as faithContentEnabled, faithProminent } from "../constants/onboardingContent";
import { useUser } from "./UserContext";
import { useNotifications } from "./NotificationsContext";
import { getAppNow, useDevClock } from "../lib/devClock";
import { missionReminder, daysInMonth } from "../lib/livingFaith/reminders";
import {
  LivingFaithRecord, MissionStatus, MissionDraft, monthKeyOf, parseMonthKey, monthLabelOf,
  statusOf, statusLabel, missionForMonthKey,
} from "../lib/livingFaith/model";
import { Mission } from "../lib/livingFaith/missions";
import {
  listenToMission, startMission as startMissionSvc,
  saveDraft as saveDraftSvc, completeMission as completeMissionSvc,
  updateCompletedDocumentation as updateDocSvc,
} from "../lib/livingFaith/service";

// ── Living Your Faith — app-wide provider (ONE state system) ──────────────────
// Owns the single live listener on the current month's shared couple record and
// exposes the derived view to both the Home carousel card and the Living Your
// Faith screen — so there is exactly one source of truth (no duplicate state /
// listeners / routes). The active month comes from the app clock (production-safe:
// dev time-travel only applies under __DEV__), and the mission for that month is
// deterministic, so both partners always resolve the identical mission + status.
// ──────────────────────────────────────────────────────────────────────────────

// Faith users only (matches the Daily Devotional card) — the missions are
// Scripture-based, so this is gated the same way.
// Faith content shows for "yes" and "sometimes" — see constants/onboardingContent.
const isFaithUser = faithContentEnabled;

type LivingFaithValue = {
  available:    boolean;               // paired + faith + accountId → the card shows
  loading:      boolean;
  monthKey:     string;                // "YYYY-MM"
  month:        number;                // 1–12
  year:         number;
  monthLabel:   string;                // "August"
  mission:      Mission;               // this month's mission (always defined)
  record:       LivingFaithRecord | null;
  status:       MissionStatus;
  statusLabel:  string;
  accountId:     string | null;
  startMission: () => Promise<boolean>;
  saveDraft:    (draft: MissionDraft) => Promise<boolean>;
  completeMission: (draft: MissionDraft) => Promise<{ ok: boolean; reason?: string }>;
  updateDocumentation: (draft: MissionDraft) => Promise<{ ok: boolean; reason?: string }>;
};

const Ctx = createContext<LivingFaithValue | null>(null);

export function LivingFaithProvider({ children }: { children: React.ReactNode }) {
  const { accountId, user, partner, mode } = useUser();
  const { addNotification, preferences } = useNotifications();
  useDevClock(); // re-derive the month key when a dev time-travel shifts the clock

  const faith = isFaithUser(user?.faithPreference);
  const available = mode === "paired" && faith && !!accountId;

  const monthKey = monthKeyOf(getAppNow());
  const { year, month } = parseMonthKey(monthKey);
  const mission = useMemo(() => missionForMonthKey(monthKey), [monthKey]);

  const [record, setRecord] = useState<LivingFaithRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!available || !accountId) { setRecord(null); setLoading(false); return; }
    setLoading(true);
    const unsub = listenToMission(accountId, monthKey, r => { setRecord(r); setLoading(false); });
    return () => unsub();
  }, [available, accountId, monthKey]);

  const status = statusOf(record);

  // Encouraging, non-guilt reminder in the in-app feed — at most once per window
  // (mid-month / end-of-month), guarded so it never over-notifies.
  useEffect(() => {
    if (!available || loading || !preferences.enabled) return;
    const now = getAppNow();
    const rem = missionReminder(status, now.getDate(), daysInMonth(now.getFullYear(), month), monthKey);
    if (!rem) return;
    let cancelled = false;
    (async () => {
      const flag = `usplus_lyf_reminder_${rem.key}`;
      try {
        if (await AsyncStorage.getItem(flag)) return;          // already nudged this window
        if (cancelled) return;
        addNotification({ type: "living_faith", title: rem.title, body: rem.body, data: { route: "/living-your-faith" } });
        await AsyncStorage.setItem(flag, "1");
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [available, loading, status, monthKey, month, preferences.enabled]);

  const value = useMemo<LivingFaithValue>(() => {
    const by = user?.accountId ?? null;
    const names = { p1Name: user?.name ?? "You", p2Name: partner?.name ?? "Your partner" };
    return {
      available, loading, monthKey, month, year, monthLabel: monthLabelOf(month),
      mission, record, status, statusLabel: statusLabel(status), accountId,
      startMission: async () => {
        if (!accountId) return false;
        const res = await startMissionSvc(accountId, monthKey, mission, by, getAppNow().toISOString());
        return res.ok;
      },
      saveDraft: async (draft) => {
        if (!accountId) return false;
        const res = await saveDraftSvc(accountId, monthKey, mission, draft, by, getAppNow().toISOString());
        return res.ok;
      },
      completeMission: async (draft) => {
        if (!accountId) return { ok: false, reason: "no_couple" };
        return completeMissionSvc(accountId, monthKey, mission, draft, names, by, getAppNow().toISOString());
      },
      updateDocumentation: async (draft) => {
        if (!accountId) return { ok: false, reason: "no_couple" };
        return updateDocSvc(accountId, monthKey, mission, draft, names, by, getAppNow().toISOString());
      },
    };
  }, [available, loading, monthKey, month, year, mission, record, status, accountId, user?.accountId, user?.name, partner?.name]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLivingFaith(): LivingFaithValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLivingFaith must be used within LivingFaithProvider");
  return v;
}

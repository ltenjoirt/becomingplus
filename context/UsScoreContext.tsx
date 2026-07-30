import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { doc, setDoc, getDoc, onSnapshot, type Unsubscribe } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";

// ── Event definitions ─────────────────────────────────────────────────────────

export const SCORE_EVENTS = {
  check_in:              { label: "Daily Check-In",              delta: 3,  oncePerDay: true  },
  pray_together:         { label: "Prayed Together",             delta: 4,  oncePerDay: true  },
  complete_challenge:    { label: "Completed a Challenge",        delta: 5,  oncePerDay: false },
  workout_together:      { label: "Worked Out Together",          delta: 4,  oncePerDay: true  },
  finish_goal:           { label: "Finished a Goal",             delta: 6,  oncePerDay: false },
  date_night:            { label: "Date Night",                  delta: 8,  oncePerDay: false },
  partner_note:          { label: "Sent Partner Note",           delta: 2,  oncePerDay: false },
  photo_verification:    { label: "Photo Verified",              delta: 2,  oncePerDay: false },
  partner_responds:      { label: "Partner Responded",           delta: 2,  oncePerDay: false },
  household_task:        { label: "Household Task Done",         delta: 2,  oncePerDay: false },
  devotional:            { label: "Read Devotional Together",    delta: 4,  oncePerDay: true  },
  miss_check_in:         { label: "Missed Check-In",             delta: -3, oncePerDay: true  },
  miss_goal:             { label: "Missed a Goal",               delta: -2, oncePerDay: false },
  challenge_expires:     { label: "Challenge Expired",           delta: -4, oncePerDay: false },
  no_shared_activity_3d: { label: "No Shared Activity (3 Days)", delta: -8, oncePerDay: true  },
  ignore_note:           { label: "Ignored Partner Note",        delta: -2, oncePerDay: false },
} as const;

// ── Score tiers ───────────────────────────────────────────────────────────────

export type ScoreTier = { min: number; max: number; emoji: string; label: string; color: string };

export const SCORE_TIERS: ScoreTier[] = [
  { min: 81, max: 100, emoji: "👑", label: "Relationship Goals",  color: "#F59E0B" },
  { min: 61, max: 80,  emoji: "✨", label: "Thriving Together",   color: "#22C55E" },
  { min: 41, max: 60,  emoji: "🤝", label: "Growing Stronger",   color: "#3B82F6" },
  { min: 21, max: 40,  emoji: "🌱", label: "Building Together",  color: "#8B5CF6" },
  { min: 0,  max: 20,  emoji: "❤️", label: "New Beginnings",     color: "#F0427A" },
];

export function getTier(score: number): ScoreTier {
  return SCORE_TIERS.find(t => score >= t.min && score <= t.max) ?? SCORE_TIERS[SCORE_TIERS.length - 1];
}

// ── Types ─────────────────────────────────────────────────────────────────────

export type ScoreEventType = keyof typeof SCORE_EVENTS;

export type ScoreEvent = {
  type: ScoreEventType;
  delta: number;
  label: string;
  ts: number;
};

type DayRecord = {
  score: number;
  baseScore: number;
  events: ScoreEvent[];
};

type CtxType = {
  score: number;
  todayDelta: number;
  todayEvents: ScoreEvent[];
  tier: ScoreTier;
  weeklyData: { date: string; score: number }[];
  addEvent: (type: ScoreEventType) => Promise<void>;
  loading: boolean;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function dateStr(daysAgo = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

const DEFAULT_SCORE = 50;

const DEFAULT_CTX: CtxType = {
  score: DEFAULT_SCORE,
  todayDelta: 0,
  todayEvents: [],
  tier: getTier(DEFAULT_SCORE),
  weeklyData: [],
  addEvent: async () => {},
  loading: false,
};

// ── Context ───────────────────────────────────────────────────────────────────

const Ctx = createContext<CtxType>(DEFAULT_CTX);

export function UsScoreProvider({ children }: { children: React.ReactNode }) {
  const { coupleId } = useUser();

  const [score,       setScore]       = useState(DEFAULT_SCORE);
  const [baseScore,   setBaseScore]   = useState(DEFAULT_SCORE);
  const [todayEvents, setTodayEvents] = useState<ScoreEvent[]>([]);
  const [weeklyData,  setWeeklyData]  = useState<{ date: string; score: number }[]>([]);
  const [loading,     setLoading]     = useState(false);

  const scoreRef      = useRef(DEFAULT_SCORE);
  const baseScoreRef  = useRef(DEFAULT_SCORE);
  const eventsRef     = useRef<ScoreEvent[]>([]);
  const unsubRef      = useRef<Unsubscribe | null>(null);
  const coupleIdRef   = useRef<string | null>(null);

  useEffect(() => { coupleIdRef.current = coupleId; }, [coupleId]);

  // ── Weekly history (last 7 days, loaded once) ─────────────────────────────
  useEffect(() => {
    if (!coupleId) return;

    const today = dateStr(0);
    const dates = Array.from({ length: 7 }, (_, i) => dateStr(i)).reverse();

    Promise.all(
      dates.map(d => getDoc(doc(db, "couples", coupleId, "usScore", d)))
    ).then(snaps => {
      const data = snaps.map((snap, i) => ({
        date: dates[i],
        score: snap.exists() ? (snap.data() as DayRecord).score : (dates[i] === today ? DEFAULT_SCORE : 0),
      }));
      setWeeklyData(data);
    }).catch(() => {});
  }, [coupleId]);

  // ── Today's live subscription ─────────────────────────────────────────────
  useEffect(() => {
    unsubRef.current?.();
    unsubRef.current = null;

    if (!coupleId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const today = dateStr(0);
    const todayRef = doc(db, "couples", coupleId, "usScore", today);

    unsubRef.current = onSnapshot(todayRef, async snap => {
      if (snap.exists()) {
        const data = snap.data() as DayRecord;
        scoreRef.current     = data.score;
        baseScoreRef.current = data.baseScore;
        eventsRef.current    = data.events ?? [];
        setScore(data.score);
        setBaseScore(data.baseScore);
        setTodayEvents(data.events ?? []);
      } else {
        // No doc yet for today — read yesterday's closing score as base
        const yesterday = dateStr(1);
        try {
          const ySnap = await getDoc(doc(db, "couples", coupleId, "usScore", yesterday));
          const base = ySnap.exists() ? (ySnap.data() as DayRecord).score : DEFAULT_SCORE;
          scoreRef.current     = base;
          baseScoreRef.current = base;
          eventsRef.current    = [];
          setScore(base);
          setBaseScore(base);
          setTodayEvents([]);
        } catch {
          scoreRef.current     = DEFAULT_SCORE;
          baseScoreRef.current = DEFAULT_SCORE;
          eventsRef.current    = [];
          setScore(DEFAULT_SCORE);
          setBaseScore(DEFAULT_SCORE);
          setTodayEvents([]);
        }
      }
      setLoading(false);
    }, () => { setLoading(false); });

    return () => { unsubRef.current?.(); };
  }, [coupleId]);

  // ── addEvent ──────────────────────────────────────────────────────────────
  const addEvent = async (type: ScoreEventType): Promise<void> => {
    const id = coupleIdRef.current;
    if (!id) return;

    const def = SCORE_EVENTS[type];

    // Guard oncePerDay
    if (def.oncePerDay) {
      const already = eventsRef.current.some(e => e.type === type);
      if (already) return;
    }

    const newEvent: ScoreEvent = {
      type,
      delta: def.delta,
      label: def.label,
      ts:    Date.now(),
    };

    const newScore = Math.max(0, Math.min(100, scoreRef.current + def.delta));
    const newEvents = [...eventsRef.current, newEvent];

    // Optimistic local update
    scoreRef.current  = newScore;
    eventsRef.current = newEvents;
    setScore(newScore);
    setTodayEvents(newEvents);

    // Update weekly data optimistically
    setWeeklyData(prev => {
      const today = dateStr(0);
      return prev.map(d => d.date === today ? { ...d, score: newScore } : d);
    });

    const today = dateStr(0);
    const record: DayRecord = {
      score:     newScore,
      baseScore: baseScoreRef.current,
      events:    newEvents,
    };

    await setDoc(doc(db, "couples", id, "usScore", today), record);
  };

  const todayDelta = score - baseScore;
  const tier = getTier(score);

  if (!coupleId) {
    return <Ctx.Provider value={DEFAULT_CTX}>{children}</Ctx.Provider>;
  }

  return (
    <Ctx.Provider value={{ score, todayDelta, todayEvents, tier, weeklyData, addEvent, loading }}>
      {children}
    </Ctx.Provider>
  );
}

export function useUsScore() {
  return useContext(Ctx);
}

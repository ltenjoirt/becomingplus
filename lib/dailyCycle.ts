import { useEffect, useState } from "react";
import { getAppNow, useDevClock } from "./devClock";

// Shared "what day is it, locally" primitives for every daily-rotating
// feature (Bible Verse, Daily Question, Reflection, Today's Inspiration, ...).
// Everything resets at LOCAL midnight — never UTC — so couples in the same
// timezone always stay in sync on which day's content they're looking at.
//
// The default "now" is the CENTRALIZED app clock (getAppNow), so every daily
// feature shifts together when dev time-travel is active. In production
// getAppNow() === new Date() (the Dev Clock offset is ignored in release
// builds), so these keys are byte-identical to real device time — routing
// through the helper does not change any production date key.

export function localDateKey(d: Date = getAppNow()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Stable integer that increments exactly once per local calendar day — use
// this instead of `Math.floor(Date.now() / 86_400_000)` (UTC epoch day) for
// any deterministic "pick today's item" selection, since the UTC version
// rolls over at a different clock time than every other daily feature.
export function localDayIndex(d: Date = getAppNow()): number {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);
}

export function msUntilNextMidnight(from: Date = getAppNow()): number {
  const next = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1, 0, 0, 0, 0);
  return next.getTime() - from.getTime();
}

// Live-updating local date key. Recomputed from the app clock every render, so
// it (a) flips at local midnight even if the app has been open since yesterday,
// and (b) IMMEDIATELY reflects a dev time-travel change (subscribing to
// useDevClock re-renders every consumer the moment the simulated day changes).
// Daily-content providers depend on this so they reload the correct day's
// content — real tomorrow OR a simulated day — without a force-quit or reload.
export function useLocalDateKey(): string {
  useDevClock();                    // re-render when the simulated clock shifts
  const key = localDateKey();       // fresh app-date key each render (deterministic within a day)
  const [, tick] = useState(0);
  useEffect(() => {
    // Wake at the next (app-clock) midnight to flip the key while open.
    const t = setTimeout(() => tick(n => n + 1), msUntilNextMidnight() + 500);
    return () => clearTimeout(t);
  }, [key]);
  return key;
}

// Cheap deterministic string hash — used to pick "today's" item for content
// that has no Firestore doc of its own (avoids a write-race between partners
// just to agree on which item to show; both sides compute the same index).
export function simpleHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

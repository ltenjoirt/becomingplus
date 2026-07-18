import { useEffect, useState } from "react";

// Shared "what day is it, locally" primitives for every daily-rotating
// feature (Bible Verse, Daily Question, Reflection, ...). Everything resets
// at LOCAL midnight — never UTC — so couples in the same timezone always
// stay in sync on which day's content they're looking at.

export function localDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Stable integer that increments exactly once per local calendar day — use
// this instead of `Math.floor(Date.now() / 86_400_000)` (UTC epoch day) for
// any deterministic "pick today's item" selection, since the UTC version
// rolls over at a different clock time than every other daily feature.
export function localDayIndex(d: Date = new Date()): number {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);
}

export function msUntilNextMidnight(from: Date = new Date()): number {
  const next = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1, 0, 0, 0, 0);
  return next.getTime() - from.getTime();
}

// Live-updating local date key — flips exactly at local midnight even if the
// app has been open since yesterday. Daily-content providers depend on this
// (instead of computing the date key once at mount) so they actually reload
// tomorrow's content without requiring the user to force-quit the app.
export function useLocalDateKey(): string {
  const [key, setKey] = useState(localDateKey());
  useEffect(() => {
    const t = setTimeout(() => setKey(localDateKey()), msUntilNextMidnight() + 500);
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

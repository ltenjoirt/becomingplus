// ─────────────────────────────────────────────────────────────────────────────
// Gratitude Journey — one canonical day key.
//
// The Gratitude Journey stores each day's entries under a YYYY-MM-DD key inside
// the shared `challenges/{id}.gratitudeEntries` map. This helper is the SINGLE
// source of that key, used by every side of the flow:
//   • the write  — context/ChallengesContext.submitGratitudeEntry
//   • the reads  — lib/activeJourneys (Home priority card) + app/gratitude-journey
//   • the nudge  — the partner in-app notification bridge in app/_layout
//
// It uses the LOCAL calendar date (not `toISOString`, which is UTC). Paired
// partners share a timezone, so both devices resolve the SAME key — a single
// gratitude day is never split across two date strings, and the day rolls over
// at the couple's own local midnight instead of at UTC midnight (which, for
// western timezones, would flip "today" in the middle of the evening). The
// YYYY-MM-DD format is unchanged, so historical entries stay readable.
// ─────────────────────────────────────────────────────────────────────────────
export function gratitudeDayKey(d: Date = new Date()): string {
  const y   = d.getFullYear();
  const m   = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

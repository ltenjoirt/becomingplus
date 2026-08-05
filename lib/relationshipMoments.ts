import { PlannedDate } from "../context/PlannedDatesContext";
import { Challenge } from "../context/ChallengesContext";

// ── Relationship Moments — the couple's living timeline (Phase 6) ──────────────
// A single aggregation point that DERIVES timeline moments from the timestamped
// activity data the app already has: completed date nights and completed
// challenges / grow-together activities (which cover devotionals, gratitude,
// prayer, walks, home projects, and the mini-games). The relationship start date
// anchors the bottom of the story.
//
// This is intentionally a pure derivation (no per-feature event log yet). Sources
// that only keep current-week/month state — Weekly Connection, Monthly Missions,
// daily Check-ins, Memories, Shared Tasks — aren't derivable here; wiring those in
// later (either new derivations or a `logMoment` event store) makes the feed fully
// comprehensive. Add a new source in ONE place: this function.

export type Moment = {
  id: string;
  date: Date;
  icon: string;   // Ionicons name (monochrome, tinted by the screen)
  title: string;
};

// "2026-7-20" → Date (local). Falls back to null on anything unparseable.
function parseDateStr(s?: string): Date | null {
  if (!s) return null;
  const parts = s.split("-").map(n => parseInt(n, 10));
  if (parts.length === 3 && parts.every(n => !isNaN(n))) return new Date(parts[0], parts[1] - 1, parts[2]);
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function challengeMoment(c: Challenge): { icon: string; title: string } {
  switch (c.growActivity) {
    case "gratitude": return { icon: "sparkles-outline", title: "Gratitude Journey" };
    case "devotional": return { icon: "book-outline",     title: "Completed a Devotional" };
    case "pray":      return { icon: "heart-outline",    title: "Prayed Together" };
    case "walk":      return { icon: "walk-outline",     title: "Went on a Walk" };
    case "home":      return { icon: "home-outline",     title: "Home Project Together" };
    case "save":      return { icon: "wallet-outline",   title: "Saved Together" };
    case "datenight": return { icon: "restaurant-outline", title: "Date Night" };
    default: break;
  }
  switch (c.gameType) {
    case "trivia": return { icon: "help-circle-outline",    title: "Played Trivia" };
    case "verse":  return { icon: "book-outline",           title: "Verse Duel" };
    case "chore":  return { icon: "checkmark-done-outline", title: "Chore Race" };
    default: return { icon: "trophy-outline", title: `Completed “${c.title}”` };
  }
}

export interface MomentSources {
  startDate?: Date | null;
  completedDates: PlannedDate[];
  completedChallenges: Challenge[];
}

export function deriveMoments({ startDate, completedDates, completedChallenges }: MomentSources): Moment[] {
  const out: Moment[] = [];

  for (const d of completedDates) {
    const date = parseDateStr(d.dateStr) ?? (d.plannedAt ? new Date(d.plannedAt) : null);
    if (!date) continue;
    out.push({
      id: `date_${d.id}`,
      date,
      icon: "restaurant-outline",
      title: d.locationName ? `Date at ${d.locationName}` : "Went on a Date",
    });
  }

  for (const c of completedChallenges) {
    if (!c.completedAt) continue;
    const date = new Date(c.completedAt);
    if (isNaN(date.getTime())) continue;
    const m = challengeMoment(c);
    out.push({ id: `ch_${c.id}`, date, icon: m.icon, title: m.title });
  }

  if (startDate && !isNaN(startDate.getTime())) {
    out.push({ id: "origin", date: startDate, icon: "heart-outline", title: "Your journey began" });
  }

  return out.sort((a, b) => b.date.getTime() - a.date.getTime());
}

// "July 31"
export function formatMomentDay(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric" });
}

// "July 2026" — full-timeline month group header.
export function formatMomentMonth(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

// Groups moments (already newest-first) into month buckets for the full timeline.
export function groupByMonth(moments: Moment[]): { key: string; label: string; items: Moment[] }[] {
  const groups: { key: string; label: string; items: Moment[] }[] = [];
  for (const m of moments) {
    const key = `${m.date.getFullYear()}-${m.date.getMonth()}`;
    let g = groups.find(x => x.key === key);
    if (!g) { g = { key, label: formatMomentMonth(m.date), items: [] }; groups.push(g); }
    g.items.push(m);
  }
  return groups;
}

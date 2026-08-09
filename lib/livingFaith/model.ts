import { Mission, MISSIONS, missionForMonth } from "./missions";
export const LIVING_FAITH_MEMORY_CATEGORY = "living_faith";

// ── Living Your Faith — pure model (no Firestore) ─────────────────────────────
// ONE shared record per couple + year + month (id = the month key "YYYY-MM"),
// so both partners always see the same mission, status, and (later) draft /
// completion / memory / badge. This file owns the record shape, the month-key
// math, and the pure status rules. All Firestore access lives in service.ts.
// ──────────────────────────────────────────────────────────────────────────────

export type MissionStatus = "not_started" | "in_progress" | "ready_to_complete" | "completed";

// The shared Firestore record. Phase 1 uses the identity + status + timestamps;
// the documentation / badge / memory fields are declared here now (so the shape
// is stable) and populated in later phases.
export type LivingFaithRecord = {
  missionId:     string;
  monthKey:      string;        // "YYYY-MM" — also the doc id
  month:         number;        // 1–12
  year:          number;
  status:        MissionStatus;
  startedAt:     string | null;
  completedAt:   string | null;
  lastUpdatedAt: string;
  updatedBy:     string | null; // accountId of the partner who last wrote
  // ── Phase 2+ (documentation) ──
  reflection?:   string | null;
  location?:     string | null;
  lesson?:       string | null;
  prayer?:       string | null;
  photoRefs?:    string[];
  completionDate?: string | null; // YYYY-MM-DD chosen by the couple
  draftUpdatedAt?: string | null;
  // ── Phase 3+ (memory) / Phase 4 (badge) ──
  memoryId?:     string | null;
  badgeId?:      string | null;
};

// ── Documentation draft (the form's editable fields) ──────────────────────────
export type MissionDraft = {
  reflection:     string;
  location:       string;
  lesson:         string;
  prayer:         string;
  photoRefs:      string[];
  completionDate: string;   // YYYY-MM-DD
};

export function emptyDraft(completionDate: string): MissionDraft {
  return { reflection: "", location: "", lesson: "", prayer: "", photoRefs: [], completionDate };
}

// Hydrate the form from an existing record (so both partners resume the SAME
// draft), falling back to a fresh draft dated `fallbackDate`.
export function draftFromRecord(record: LivingFaithRecord | null | undefined, fallbackDate: string): MissionDraft {
  return {
    reflection:     record?.reflection ?? "",
    location:       record?.location ?? "",
    lesson:         record?.lesson ?? "",
    prayer:         record?.prayer ?? "",
    photoRefs:      record?.photoRefs ?? [],
    completionDate: record?.completionDate ?? fallbackDate,
  };
}

// Any meaningful content entered? Drives whether a saved draft advances the card
// to "Ready to Complete".
export function hasDraftContent(d: MissionDraft): boolean {
  return !!(d.reflection.trim() || d.location.trim() || d.lesson.trim() || d.prayer.trim() || d.photoRefs.length);
}

// A saved draft with content is Ready to Complete; an empty save stays In Progress.
export function deriveDraftStatus(d: MissionDraft): MissionStatus {
  return hasDraftContent(d) ? "ready_to_complete" : "in_progress";
}

// Minimum required to complete: a reflection. (Photos and the other fields are
// encouraged but optional — never make documenting feel like a chore.)
export function hasRequiredForComplete(d: MissionDraft): boolean {
  return d.reflection.trim().length > 0;
}

function draftFields(d: MissionDraft) {
  return {
    reflection: d.reflection.trim() || null,
    location:   d.location.trim() || null,
    lesson:     d.lesson.trim() || null,
    prayer:     d.prayer.trim() || null,
    photoRefs:  d.photoRefs,
    completionDate: d.completionDate,
  };
}

// Firestore patch for Save Draft (never touches startedAt/completedAt).
export function draftPatch(d: MissionDraft, updatedBy: string | null, nowIso: string): Partial<LivingFaithRecord> {
  return {
    ...draftFields(d),
    status: deriveDraftStatus(d),
    draftUpdatedAt: nowIso,
    lastUpdatedAt: nowIso,
    updatedBy,
  };
}

// Firestore patch for Complete Mission.
export function completePatch(d: MissionDraft, badgeId: string, updatedBy: string | null, nowIso: string): Partial<LivingFaithRecord> {
  return {
    ...draftFields(d),
    status: "completed",
    completedAt: nowIso,
    completionDate: d.completionDate,
    badgeId,
    draftUpdatedAt: nowIso,
    lastUpdatedAt: nowIso,
    updatedBy,
  };
}

// ── Phase 3 — Memory integration ──────────────────────────────────────────────
// ONE shared Memory per completed mission. A deterministic id (couple + month)
// guarantees a duplicate completion / a second partner can never create a second
// Memory. The Memory lives in the existing `coupleMemories` collection so it
// shows in the one Memories scrapbook (no separate section), labelled Living Your
// Faith and carrying the full self-contained content (so a past month renders on
// its own without the mission record).
export function memoryIdFor(accountId: string, monthKey: string): string {
  return `lyf_${accountId}_${monthKey}`;
}

// "YYYY-MM-DD" → "August 10, 2026" (locale-independent, pure).
export function fmtCompletionLabel(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return dateStr;
  return `${monthLabelOf(parseInt(m[2], 10))} ${parseInt(m[3], 10)}, ${m[1]}`;
}

export type MemoryNames = { p1Name: string; p2Name: string };

// Build the coupleMemories doc for a completed mission. Self-contained: carries
// every field the Memories screen needs plus the Living Your Faith specifics.
export function buildMemoryDoc(
  accountId: string, monthKey: string, mission: Mission, d: MissionDraft, names: MemoryNames,
  createdBy: string | null, nowIso: string,
): Record<string, any> {
  const { year, month } = parseMonthKey(monthKey);
  return {
    id:        memoryIdFor(accountId, monthKey),
    accountId,
    source:    LIVING_FAITH_MEMORY_CATEGORY,
    category:  LIVING_FAITH_MEMORY_CATEGORY,
    emoji:     "",                              // LYF renders an icon, never an emoji
    title:     mission.title,
    note:      d.reflection.trim() || null,     // reflection is the card/preview note
    photoUrls: d.photoRefs.length ? d.photoRefs : null,
    date:      d.completionDate,
    dateLabel: fmtCompletionLabel(d.completionDate),
    // ── Living Your Faith specifics ──
    livingFaithMonthKey: monthKey,
    missionId:     mission.id,
    month, year, monthLabel: monthLabelOf(month),
    reflection:    d.reflection.trim() || null,
    location:      d.location.trim() || null,
    lesson:        d.lesson.trim() || null,
    prayer:        d.prayer.trim() || null,
    scriptureRef:  mission.scripture.reference,
    scriptureText: mission.scripture.text,
    badgeId:       mission.badgeId,
    badgeName:     mission.badgeName,
    partnerNames:  [names.p1Name, names.p2Name],
    createdAt:     nowIso,
    createdBy,
  };
}

// The subset of a Memory doc that an edit (reflection / photos) may change,
// preserving the original completion date + creation metadata.
export function memoryEditPatch(d: MissionDraft): Record<string, any> {
  return {
    note:      d.reflection.trim() || null,
    reflection: d.reflection.trim() || null,
    location:  d.location.trim() || null,
    lesson:    d.lesson.trim() || null,
    prayer:    d.prayer.trim() || null,
    photoUrls: d.photoRefs.length ? d.photoRefs : null,
  };
}

// ── Phase 4 — Badges (all DERIVED from completed mission records) ─────────────
// A badge is earned when its month's mission is completed in the given year, so
// the "collection" is a pure projection of the couple's completed records — no
// separate store, and a duplicate completion can never award a duplicate badge.

export function isCompleted(r: LivingFaithRecord | null | undefined): boolean {
  return r?.status === "completed";
}

// Completed records for a calendar year, keyed by month (1–12).
function completedByMonth(records: LivingFaithRecord[], year: number): Map<number, LivingFaithRecord> {
  const m = new Map<number, LivingFaithRecord>();
  for (const r of records) if (isCompleted(r) && r.year === year && !m.has(r.month)) m.set(r.month, r);
  return m;
}

export type BadgeSlot = {
  month:          number;
  monthLabel:     string;
  missionTitle:   string;
  badgeId:        string;
  badgeName:      string;
  icon:           string;
  earned:         boolean;
  completionDate: string | null;
};

export type BadgeCollection = {
  year:         number;
  slots:        BadgeSlot[];   // always 12, in month order
  earnedCount:  number;
  total:        number;        // 12
  yearlyEarned: boolean;       // all 12 → "Faith in Action"
};

// The full 12-badge collection for a year: earned slots carry the mission +
// completion date; locked slots carry only the month (callers hide future
// mission details for locked badges).
export function badgeCollectionForYear(records: LivingFaithRecord[], year: number): BadgeCollection {
  const done = completedByMonth(records, year);
  const slots: BadgeSlot[] = MISSIONS.map(mission => {
    const rec = done.get(mission.month);
    return {
      month: mission.month,
      monthLabel: monthLabelOf(mission.month),
      missionTitle: mission.title,
      badgeId: mission.badgeId,
      badgeName: mission.badgeName,
      icon: mission.icon,
      earned: !!rec,
      completionDate: rec?.completionDate ?? rec?.completedAt ?? null,
    };
  });
  const earnedCount = slots.filter(s => s.earned).length;
  return { year, slots, earnedCount, total: MISSIONS.length, yearlyEarned: earnedCount === MISSIONS.length };
}

// All calendar years that have at least one completed mission (newest first) —
// for a future year switcher; always includes `currentYear` so the screen always
// has something to show.
export function yearsWithBadges(records: LivingFaithRecord[], currentYear: number): number[] {
  const years = new Set<number>([currentYear]);
  for (const r of records) if (isCompleted(r)) years.add(r.year);
  return [...years].sort((a, b) => b - a);
}

// Month key from a Date: "YYYY-MM" (local, matching the app clock's calendar).
export function monthKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Parse a "YYYY-MM" key back into { year, month(1-12) }.
export function parseMonthKey(key: string): { year: number; month: number } {
  const [y, m] = key.split("-").map(n => parseInt(n, 10));
  return { year: y, month: m };
}

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export function monthLabelOf(month: number): string {
  return MONTH_NAMES[Math.min(Math.max(month, 1), 12) - 1];
}

// Status derived from the shared record. No record yet → Not Started.
export function statusOf(record: LivingFaithRecord | null | undefined): MissionStatus {
  return record?.status ?? "not_started";
}

export function statusLabel(status: MissionStatus): string {
  switch (status) {
    case "in_progress":       return "In Progress";
    case "ready_to_complete": return "Ready to Complete";
    case "completed":         return "Completed";
    default:                  return "Not Started";
  }
}

// The mission for a month key (deterministic — same on both devices).
export function missionForMonthKey(monthKey: string): Mission {
  return missionForMonth(parseMonthKey(monthKey).month);
}

// A fresh record for starting the current month's mission (In Progress).
export function newStartedRecord(monthKey: string, mission: Mission, nowIso: string, updatedBy: string | null): LivingFaithRecord {
  const { year, month } = parseMonthKey(monthKey);
  return {
    missionId: mission.id, monthKey, month, year,
    status: "in_progress",
    startedAt: nowIso, completedAt: null, lastUpdatedAt: nowIso, updatedBy,
  };
}

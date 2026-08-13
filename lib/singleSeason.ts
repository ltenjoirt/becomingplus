// ─────────────────────────────────────────────────────────────────────────────
// My Single Season — pure logic.
//
// The memory record, its validation, and the grouping that turns a flat list
// into a timeline. No React, no Firestore, no Storage, so all of it is directly
// testable.
//
// A memory belongs to exactly one person. There is no coupleId, no partnerUid,
// no shared album, no visibility field — because there is nothing to make it
// visible TO. Privacy is structural here, not a setting.
// ─────────────────────────────────────────────────────────────────────────────

import { localDateKey } from "./dailyCycle";
import {
  MEMORY_CATEGORY_BY_ID, WHEEL_TO_MEMORY_CATEGORY,
  TITLE_MAX, REFLECTION_MAX,
  type MemoryCategoryId, type MemoryCategory,
} from "../constants/singleSeasonContent";
import type { WheelEntry } from "./growthWheel";

export type { MemoryCategoryId, MemoryCategory };

/**
 * Where a memory came from. `goal` is reserved: the Goals system is not built
 * here, but a completed goal must be able to offer "Add to My Single Season"
 * later without a data migration.
 */
export type MemorySource = "manual" | "growthWheel" | "goal" | "other";

export type Memory = {
  id:          string;
  /** The owning account. Redundant with the document path, kept for exports. */
  userId:      string;
  title:       string;
  /** Local calendar date, YYYY-MM-DD. Defaults to today, always editable. */
  date:        string;
  category?:   MemoryCategoryId;
  reflection?: string;
  photoUrl?:   string;
  /**
   * Storage object path for `photoUrl`. Stored so the photo can be deleted
   * exactly, without needing list permission on the bucket.
   */
  photoPath?:  string;
  /** width / height of the stored photo — lets the timeline lay out before load. */
  photoAspect?: number;
  isMilestone: boolean;
  source:      MemorySource;
  /** e.g. the Growth Wheel entry id this came from. */
  sourceId?:   string;
  createdAt:   string;
  updatedAt:   string;
};

/** What the add/edit form holds before it becomes a Memory. */
export type MemoryDraft = {
  title:       string;
  date:        string;
  category?:   MemoryCategoryId;
  reflection?: string;
  photoUrl?:   string;
  photoPath?:  string;
  photoAspect?: number;
  isMilestone: boolean;
  source:      MemorySource;
  sourceId?:   string;
};

// ── Creating ─────────────────────────────────────────────────────────────────

/** Title is the only required field. Photo and reflection are always optional. */
export function canSaveMemory(draft: Pick<MemoryDraft, "title" | "date">): boolean {
  return draft.title.trim().length > 0 && isValidDateKey(draft.date);
}

export function isValidDateKey(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(y, m - 1, d);
  return parsed.getFullYear() === y && parsed.getMonth() === m - 1 && parsed.getDate() === d;
}

export function emptyDraft(now: Date = new Date()): MemoryDraft {
  return { title: "", date: localDateKey(now), isMilestone: false, source: "manual" };
}

function clean(draft: MemoryDraft) {
  const reflection = draft.reflection?.trim().slice(0, REFLECTION_MAX);
  return {
    title:      draft.title.trim().slice(0, TITLE_MAX),
    date:       draft.date,
    isMilestone: draft.isMilestone,
    source:     draft.source,
    ...(draft.category    ? { category:    draft.category }    : {}),
    ...(reflection        ? { reflection }                     : {}),
    ...(draft.photoUrl    ? { photoUrl:    draft.photoUrl }    : {}),
    ...(draft.photoPath   ? { photoPath:   draft.photoPath }   : {}),
    ...(draft.photoAspect ? { photoAspect: draft.photoAspect } : {}),
    ...(draft.sourceId    ? { sourceId:    draft.sourceId }    : {}),
  };
}

export function createMemory(
  draft: MemoryDraft,
  userId: string,
  id: string,
  now: Date = new Date(),
): Memory | null {
  if (!canSaveMemory(draft)) return null;
  const iso = now.toISOString();
  return { id, userId, ...clean(draft), createdAt: iso, updatedAt: iso };
}

export function withEdits(memory: Memory, draft: MemoryDraft, now: Date = new Date()): Memory {
  if (!canSaveMemory(draft)) return memory;
  const next: Memory = {
    ...memory,
    ...clean(draft),
    updatedAt: now.toISOString(),
  };
  // Clearing a field in the form must actually clear it, which spreading a
  // `clean()` that omits empty keys would not do on its own.
  if (!draft.category)   delete next.category;
  if (!draft.reflection?.trim()) delete next.reflection;
  if (!draft.photoUrl) { delete next.photoUrl; delete next.photoPath; delete next.photoAspect; }
  return next;
}

export function draftFrom(memory: Memory): MemoryDraft {
  return {
    title: memory.title, date: memory.date, category: memory.category,
    reflection: memory.reflection, photoUrl: memory.photoUrl,
    photoPath: memory.photoPath, photoAspect: memory.photoAspect,
    isMilestone: memory.isMilestone, source: memory.source, sourceId: memory.sourceId,
  };
}

export function withMilestone(memory: Memory, isMilestone: boolean, now: Date = new Date()): Memory {
  return { ...memory, isMilestone, updatedAt: now.toISOString() };
}

// ── From a completed Growth Wheel activity ───────────────────────────────────
// The wheel already knows the title, the date, and the category. The user is
// only ever asked for what the wheel can't know: a photo and a reflection, both
// optional.

export function draftFromWheelEntry(entry: WheelEntry): MemoryDraft {
  return {
    title:      entry.title,
    date:       (entry.completedAt ?? entry.savedAt).slice(0, 10),
    category:   WHEEL_TO_MEMORY_CATEGORY[entry.category],
    reflection: entry.reflection,
    isMilestone: false,
    source:     "growthWheel",
    sourceId:   entry.id,
  };
}

/** Has this Growth Wheel entry already been added? Prevents silent duplicates. */
export function memoryForSource(memories: Memory[], sourceId: string): Memory | null {
  return memories.find(m => m.sourceId === sourceId) ?? null;
}

// ── Photo path ───────────────────────────────────────────────────────────────
// Lives here rather than beside the upload code so it can be asserted in tests:
// anything importing firebase/storage can't be loaded by Jest.

/** singleSeasonMemories/{accountId}/{memoryId}.jpg — one account, one object. */
export function memoryPhotoPath(accountId: string, memoryId: string): string {
  return `singleSeasonMemories/${accountId}/${memoryId}.jpg`;
}

// ── Timeline ─────────────────────────────────────────────────────────────────

export function sortMemories(memories: Memory[]): Memory[] {
  return [...memories].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;   // newest day first
    return a.createdAt < b.createdAt ? 1 : -1;                // then newest entry
  });
}

export type TimelineSection = {
  /** "2026-08" — stable key for the month. */
  key:      string;
  year:     number;
  month:    number;   // 1-12
  label:    string;   // "August 2026"
  memories: Memory[];
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Groups into months, newest first, for a sectioned timeline. */
export function timelineSections(memories: Memory[]): TimelineSection[] {
  const byMonth = new Map<string, Memory[]>();
  for (const m of sortMemories(memories)) {
    const key = m.date.slice(0, 7);
    const list = byMonth.get(key);
    if (list) list.push(m);
    else byMonth.set(key, [m]);
  }
  return [...byMonth.entries()].map(([key, list]) => {
    const [y, mo] = key.split("-").map(Number);
    return { key, year: y, month: mo, label: `${MONTHS[mo - 1]} ${y}`, memories: list };
  });
}

/** "August 9, 2026" — for the detail screen and cards. */
export function formatMemoryDate(date: string): string {
  if (!isValidDateKey(date)) return date;
  const [y, m, d] = date.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function categoryOf(memory: Memory): MemoryCategory | null {
  return memory.category ? MEMORY_CATEGORY_BY_ID[memory.category] ?? null : null;
}

export function sourceLabel(memory: Memory): string | null {
  switch (memory.source) {
    case "growthWheel": return "From Growth Wheel";
    case "goal":        return "From a goal";
    default:            return null;   // manual memories don't announce themselves
  }
}

// ── Year in review — data only ───────────────────────────────────────────────
// The recap SCREEN is deliberately not built. This is the shape it will read,
// proven out now so the memory record doesn't need reshaping later.

export type YearStats = {
  year:        number;
  total:       number;
  milestones:  number;
  withPhotos:  number;
  byCategory:  Record<string, number>;
};

export function yearsWithMemories(memories: Memory[]): number[] {
  return [...new Set(memories.map(m => Number(m.date.slice(0, 4))))].sort((a, b) => b - a);
}

export function statsForYear(memories: Memory[], year: number): YearStats {
  const inYear = memories.filter(m => m.date.startsWith(String(year)));
  const byCategory: Record<string, number> = {};
  for (const m of inYear) {
    const key = m.category ?? "other";
    byCategory[key] = (byCategory[key] ?? 0) + 1;
  }
  return {
    year,
    total:      inYear.length,
    milestones: inYear.filter(m => m.isMilestone).length,
    withPhotos: inYear.filter(m => !!m.photoUrl).length,
    byCategory,
  };
}

/** Counts for the Me-tab entry point and the header. */
export function summaryLine(memories: Memory[]): string {
  if (memories.length === 0) return "Your life is happening now.";
  const milestones = memories.filter(m => m.isMilestone).length;
  const memText = `${memories.length} ${memories.length === 1 ? "memory" : "memories"}`;
  if (milestones === 0) return memText;
  return `${memText} · ${milestones} ${milestones === 1 ? "milestone" : "milestones"}`;
}

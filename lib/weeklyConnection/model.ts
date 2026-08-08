// ── Weekly Connection — pure model (no Firestore) ─────────────────────────────
// A guided weekly ritual for couples (Date → Conversation → Prayer → Reflection).
// ONE shared record per couple + week, so both partners progress together in real
// time. This file owns the record shape, the day/status helpers, and the
// selected-day gating. All Firestore access lives in service.ts.
//
// Phase 1 uses status not_started → in_progress → completed; later phases fill in
// the date idea, conversation answers, prayer, and reflection (fields declared
// here now so the shape stays stable).
// ──────────────────────────────────────────────────────────────────────────────

export type WeeklyConnectionStatus = "not_started" | "in_progress" | "completed";

// The guided ritual steps within an in-progress connection (built across phases).
export type WeeklyConnectionStep = "date" | "conversation" | "prayer" | "reflection" | "summary";

// JS getDay(): 0 = Sunday … 6 = Saturday.
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const DEFAULT_CONNECTION_DAY = 5; // Friday (configurable in Phase 2)

export function dayLabel(day: number): string {
  return DAY_NAMES[((day % 7) + 7) % 7];
}

// Day order for pickers (Monday-first, the common UI convention). Values are
// still JS getDay() numbers so they compare directly to Date.getDay().
export const DAY_PICKER_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

// ── Couple-shared settings (Phase 2) ──────────────────────────────────────────
export type WeeklyConnectionSettings = {
  day:    number;   // 0–6 (JS getDay)
  hour:   number;   // 0–23
  minute: number;   // 0–59
};

export const DEFAULT_SETTINGS: WeeklyConnectionSettings = { day: DEFAULT_CONNECTION_DAY, hour: 18, minute: 0 };

// Normalize an untrusted settings doc into a valid settings object.
export function normalizeSettings(raw: any): WeeklyConnectionSettings {
  const day = Number.isInteger(raw?.day) ? ((raw.day % 7) + 7) % 7 : DEFAULT_SETTINGS.day;
  const hour = Number.isInteger(raw?.hour) ? Math.min(23, Math.max(0, raw.hour)) : DEFAULT_SETTINGS.hour;
  const minute = Number.isInteger(raw?.minute) ? Math.min(59, Math.max(0, raw.minute)) : DEFAULT_SETTINGS.minute;
  return { day, hour, minute };
}

// "18","0" → "6:00 PM"
export function formatTime(hour: number, minute: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour < 12 ? "AM" : "PM";
  return `${h12}:${String(minute).padStart(2, "0")} ${ampm}`;
}

export type WeeklyConnectionRecord = {
  weekKey:       string;   // "YYYY-MM-DD" of this week's connection day — also the doc id
  day:           number;   // 0–6 the connection is scheduled for
  status:        WeeklyConnectionStatus;
  startedAt:     string | null;
  completedAt:   string | null;
  lastUpdatedAt: string;
  updatedBy:     string | null;
  step?:         WeeklyConnectionStep; // current ritual step while in_progress
  dateIdeaId?:   string | null;   // Phase 3
  conversation?: ConversationState; // Phase 4
  prayer?:       PrayerState;      // Phase 5
  reflection?:   ReflectionState;  // Phase 6
  memoryId?:     string | null;    // linked Memory (Phase 6)
};

// Phase 6 — weekly reflection. Both partners rate connection + optionally journal.
// `done` is the per-user "I finished the reflection" signal that drives the final
// "Continue Together" gate — navigation is otherwise local/independent per partner.
export type ReflectionState = {
  connection: Record<string, number>;  // inviteCode → 1–5
  favorite:   Record<string, string>;  // inviteCode → "favorite part" text
  done?:      Record<string, boolean>; // inviteCode → finished reflection (Continue Together gate)
};

export function reflectionOf(record: WeeklyConnectionRecord | null | undefined): ReflectionState {
  const r = record?.reflection;
  return { connection: r?.connection ?? {}, favorite: r?.favorite ?? {}, done: r?.done ?? {} };
}

// Phase 5 — pray together. Requests entered during the ritual (optional).
export type PrayerRequest = { id: string; text: string; by: string | null };
export type PrayerState = { requests: PrayerRequest[]; savedAt?: string };

export function prayerRequestsOf(record: WeeklyConnectionRecord | null | undefined): PrayerRequest[] {
  return record?.prayer?.requests ?? [];
}

// ── Memory (Phase 6) — one shared Memory per weekly connection ─────────────────
export const CONNECTION_MEMORY_CATEGORY = "weekly_connection";

export function connectionMemoryId(coupleId: string, weekKey: string): string {
  return `wc_${coupleId}_${weekKey}`;
}

// "YYYY-MM-DD" → "August 7, 2026"
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function fmtDateLabel(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return dateStr;
  return `${MONTHS[parseInt(m[2], 10) - 1]} ${parseInt(m[3], 10)}, ${m[1]}`;
}

export type ConnectionMemoryParams = {
  coupleId: string; weekKey: string; dateIdeaTitle: string;
  reflection: ReflectionState; names: { p1Name: string; p2Name: string };
  createdBy: string | null; nowIso: string;
};

// Build the coupleMemories doc for a completed weekly connection (self-contained
// so it renders on its own in the Memories scrapbook).
export function buildConnectionMemory(p: ConnectionMemoryParams): Record<string, any> {
  const favorites = Object.values(p.reflection.favorite).map(s => s.trim()).filter(Boolean);
  const note = favorites.length
    ? favorites.join("\n\n")
    : `We spent intentional time together${p.dateIdeaTitle ? ` — ${p.dateIdeaTitle}` : ""}.`;
  return {
    id:        connectionMemoryId(p.coupleId, p.weekKey),
    coupleId:  p.coupleId,
    source:    CONNECTION_MEMORY_CATEGORY,
    category:  CONNECTION_MEMORY_CATEGORY,
    emoji:     "",                      // icon-based, no emoji
    title:     "Weekly Connection",
    note,
    date:      p.weekKey,
    dateLabel: fmtDateLabel(p.weekKey),
    dateIdeaTitle: p.dateIdeaTitle || null,
    connectionRatings: p.reflection.connection,
    favorites: p.reflection.favorite,
    partnerNames: [p.names.p1Name, p.names.p2Name],
    createdAt: p.nowIso,
    createdBy: p.createdBy,
  };
}

// Phase 4 — guided conversation state. `answers[questionId][inviteCode] = text`.
export type ConversationState = {
  index:   number;
  answers: Record<string, Record<string, string>>;
};

export function conversationIndexOf(record: WeeklyConnectionRecord | null | undefined): number {
  return record?.conversation?.index ?? 0;
}

export function conversationAnswersOf(record: WeeklyConnectionRecord | null | undefined): Record<string, Record<string, string>> {
  return record?.conversation?.answers ?? {};
}

// Is `now` the couple's chosen connection day?
export function isConnectionDay(now: Date, day: number): boolean {
  return now.getDay() === day;
}

export function statusOf(record: WeeklyConnectionRecord | null | undefined): WeeklyConnectionStatus {
  return record?.status ?? "not_started";
}

// Current ritual step (defaults to the first step, "date", once in progress).
export function stepOf(record: WeeklyConnectionRecord | null | undefined): WeeklyConnectionStep {
  return record?.step ?? "date";
}

export function statusLabel(status: WeeklyConnectionStatus): string {
  switch (status) {
    case "in_progress": return "In Progress";
    case "completed":   return "Completed";
    default:            return "Not Started";
  }
}

export function newStartedRecord(weekKey: string, day: number, nowIso: string, updatedBy: string | null): WeeklyConnectionRecord {
  return {
    weekKey, day, status: "in_progress",
    startedAt: nowIso, completedAt: null, lastUpdatedAt: nowIso, updatedBy,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Journey progress.
//
// Pure and dependency-free. No React, no Firestore, no clock of its own.
//
// ── Progress describes engagement, never the person ──────────────────────────
//
// This file counts lessons completed, modules started, and areas explored. It
// does NOT produce a percentage of a person, a "Becoming Score", a level, or a
// rank, and there is deliberately no function here that could be used to build
// one. A test enumerates every export and fails on any such name.
//
// The distinction that matters: "3 lessons completed" is a fact about what
// someone did. "You are 43% complete as a person" is a claim about their worth,
// and Becoming+ does not make it.
//
// ── Revisiting never costs anything ──────────────────────────────────────────
//
// A completed lesson stays completed and stays reviewable. Re-opening it loads
// the answers already given; saving again updates them and preserves the
// ORIGINAL `completedAt`, so history is never rewritten by a second visit.
// ─────────────────────────────────────────────────────────────────────────────

import type { BecomingAreaId } from "../constants/becomingAreas";
import {
  JOURNEY_MODULES, modulesForArea, type Module, type Lesson,
} from "../constants/journeyContent";

/** One lesson's stored record. Keyed by lessonId in the store. */
export type LessonProgress = {
  areaId:   BecomingAreaId;
  moduleId: string;
  lessonId: string;
  completed: boolean;
  /** Set once, on first completion. A revisit never moves it. */
  completedAt?: string;
  /** Reflection answers, by prompt id. The user's own words, private. */
  reflectionResponses?: Record<string, string>;
  takeaway?: string;
  /** Whether the APPLY action was taken to My 3, and what was sent. */
  application?: string;
  updatedAt?: string;
};

export type JourneyProgress = Record<string, LessonProgress>;

/** The user's own statement. One per user, editable forever. */
export type BecomingStatement = {
  text: string;
  createdAt: string;
  updatedAt: string;
};

// ── Reading ──────────────────────────────────────────────────────────────────

export function lessonProgress(
  progress: JourneyProgress, lessonId: string,
): LessonProgress | null {
  return progress[lessonId] ?? null;
}

export function isLessonComplete(progress: JourneyProgress, lessonId: string): boolean {
  return progress[lessonId]?.completed === true;
}

/** Answers already given, so re-opening a lesson never starts blank. */
export function savedAnswers(
  progress: JourneyProgress, lessonId: string,
): Record<string, string> {
  return progress[lessonId]?.reflectionResponses ?? {};
}

export function savedTakeaway(progress: JourneyProgress, lessonId: string): string {
  return progress[lessonId]?.takeaway ?? "";
}

// ── Writing ──────────────────────────────────────────────────────────────────

/**
 * Record a lesson.
 *
 * Merges rather than replaces, so answering REFLECT and then TAKEAWAY in two
 * separate saves keeps both. `completedAt` is stamped once and never moved —
 * a revisit updates the answers, not the history.
 *
 * Empty answers are omitted rather than stored as "", so a cleared field is
 * genuinely cleared rather than becoming an empty record.
 */
export function withLessonSaved(
  progress: JourneyProgress,
  entry: {
    areaId: BecomingAreaId; moduleId: string; lessonId: string;
    completed?: boolean;
    reflectionResponses?: Record<string, string>;
    takeaway?: string;
    application?: string;
  },
  now: Date = new Date(),
): JourneyProgress {
  const prev = progress[entry.lessonId];
  const completed = entry.completed ?? prev?.completed ?? false;

  const responses = { ...(prev?.reflectionResponses ?? {}) };
  for (const [k, v] of Object.entries(entry.reflectionResponses ?? {})) {
    const t = v.trim();
    if (t) responses[k] = t; else delete responses[k];
  }

  const takeaway = (entry.takeaway ?? prev?.takeaway ?? "").trim();
  const application = (entry.application ?? prev?.application ?? "").trim();

  const next: LessonProgress = {
    areaId: entry.areaId,
    moduleId: entry.moduleId,
    lessonId: entry.lessonId,
    completed,
    updatedAt: now.toISOString(),
  };
  // Preserve the FIRST completion date across every later visit.
  const stamp = prev?.completedAt ?? (completed ? now.toISOString() : undefined);
  if (stamp) next.completedAt = stamp;
  if (Object.keys(responses).length) next.reflectionResponses = responses;
  if (takeaway)    next.takeaway = takeaway;
  if (application) next.application = application;

  return { ...progress, [entry.lessonId]: next };
}

// ── Counting — engagement only ───────────────────────────────────────────────

export type AreaEngagement = {
  areaId: BecomingAreaId;
  /** How many lessons this area actually has. 0 means no content yet. */
  totalLessons: number;
  lessonsCompleted: number;
  modulesStarted: number;
  /** True once anything at all has been done here. */
  started: boolean;
};

export function totalLessonsInArea(areaId: BecomingAreaId): number {
  return modulesForArea(areaId).reduce((n, m) => n + m.lessons.length, 0);
}

export function engagementForArea(
  progress: JourneyProgress, areaId: BecomingAreaId,
): AreaEngagement {
  const modules = modulesForArea(areaId);
  const ids = new Set(modules.flatMap(m => m.lessons.map(l => l.id)));
  const done = Object.values(progress).filter(p => p.completed && ids.has(p.lessonId));
  const touched = new Set(
    Object.values(progress).filter(p => ids.has(p.lessonId)).map(p => p.moduleId),
  );
  return {
    areaId,
    totalLessons: modules.reduce((n, m) => n + m.lessons.length, 0),
    lessonsCompleted: done.length,
    modulesStarted: touched.size,
    started: touched.size > 0,
  };
}

/** Whole-Journey engagement. Three counts. No ratio, no grade. */
export function journeyEngagement(progress: JourneyProgress) {
  const entries = Object.values(progress);
  return {
    lessonsCompleted: entries.filter(p => p.completed).length,
    modulesStarted:   new Set(entries.map(p => p.moduleId)).size,
    areasExplored:    new Set(entries.map(p => p.areaId)).size,
  };
}

/** The next lesson to offer in a module, or null when all are done. */
export function nextLesson(progress: JourneyProgress, mod: Module): Lesson | null {
  return mod.lessons.find(l => !isLessonComplete(progress, l.id)) ?? null;
}

export function isModuleComplete(progress: JourneyProgress, mod: Module): boolean {
  return mod.lessons.every(l => isLessonComplete(progress, l.id));
}

/** Modules the user has begun but not finished, newest first. */
export function inProgressModules(progress: JourneyProgress): Module[] {
  const touched = new Set(Object.values(progress).map(p => p.moduleId));
  return JOURNEY_MODULES.filter(m => touched.has(m.id) && !isModuleComplete(progress, m));
}

// ── The Becoming Statement ───────────────────────────────────────────────────

export function makeStatement(text: string, now: Date = new Date()): BecomingStatement | null {
  const t = text.trim();
  if (!t) return null;
  const iso = now.toISOString();
  return { text: t, createdAt: iso, updatedAt: iso };
}

/** Edit in place, preserving when it was first written. */
export function withStatementEdited(
  prev: BecomingStatement | null, text: string, now: Date = new Date(),
): BecomingStatement | null {
  const t = text.trim();
  if (!t) return prev;
  if (!prev) return makeStatement(t, now);
  return { ...prev, text: t, updatedAt: now.toISOString() };
}

/**
 * Split a statement into lines a user could send to Speak Life.
 *
 * Returns CANDIDATES only. Nothing is added to Speak Life by this function or
 * by any caller without an explicit tap — the user's affirmations are their own.
 */
export function speakLifeCandidates(statement: string): string[] {
  return statement
    .split(/[.;\n]|,\s*(?=and\b)/i)
    .map(s => s.trim().replace(/^and\s+/i, ""))
    .filter(s => s.length >= 8)
    .slice(0, 6);
}

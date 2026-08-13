// ─────────────────────────────────────────────────────────────────────────────
// Dating Toolkit — pure logic.
//
// Browsing, saving, standards, the Mirror Question, boundaries, the purity
// plan, after-date reflections, and the Before We Get Serious checklist. No
// React, no Firestore, so all of it is directly testable.
//
// Two things this module deliberately does NOT contain, and must never gain:
//
//   • Any score, percentage, rating, or ranking of another person.
//   • Any record of a person being dated — no profiles, no names required, no
//     dossier. Reflections record the USER's observations and decisions.
//
// Nothing here involves a second account. The person being dated needs no
// Before+ account, no invitation, and no pairing.
// ─────────────────────────────────────────────────────────────────────────────

import { localDateKey } from "./dailyCycle";
import {
  DATING_QUESTIONS, DATING_STAGES, QUESTION_TOPICS,
  type DatingQuestion, type DatingStage, type QuestionTopic,
} from "../constants/datingQuestions";
import {
  STANDARD_LEVELS, MIRROR_PROMPTS, MIRROR_FALLBACK, GROWTH_NUDGES,
  CHECKLIST_TOPICS, BOUNDARY_CATEGORIES,
  STANDARD_MAX, BOUNDARY_MAX, PURITY_FIELD_MAX, REFLECTION_MAX,
  type StandardLevel, type BoundaryCategoryId, type ChecklistTopicId,
} from "../constants/datingToolkitContent";

export type {
  DatingQuestion, DatingStage, QuestionTopic,
  StandardLevel, BoundaryCategoryId, ChecklistTopicId,
};

// ── Questions ────────────────────────────────────────────────────────────────

export function questionById(id: string): DatingQuestion | null {
  return DATING_QUESTIONS.find(q => q.id === id) ?? null;
}

export function questionsForStage(stage: DatingStage): DatingQuestion[] {
  return DATING_QUESTIONS.filter(q => q.stage === stage);
}

export function questionsForTopic(topic: QuestionTopic): DatingQuestion[] {
  return DATING_QUESTIONS.filter(q => q.topics.includes(topic));
}

/** Topics that actually have questions, with counts — drives the topic browser. */
export function topicsWithCounts(): { id: QuestionTopic; label: string; icon: string; count: number }[] {
  return QUESTION_TOPICS
    .map(t => ({ ...t, count: questionsForTopic(t.id).length }))
    .filter(t => t.count > 0);
}

export function stageCounts(): Record<DatingStage, number> {
  const out = {} as Record<DatingStage, number>;
  for (const s of DATING_STAGES) out[s.id] = questionsForStage(s.id).length;
  return out;
}

export function searchQuestions(term: string): DatingQuestion[] {
  const t = term.trim().toLowerCase();
  if (!t) return [];
  return DATING_QUESTIONS.filter(q =>
    q.question.toLowerCase().includes(t) ||
    q.whyThisMatters.toLowerCase().includes(t) ||
    q.topics.some(topic => topic.includes(t)));
}

/**
 * The stage a user is probably in, from their onboarding relationship stage.
 * A default landing point only — every stage stays browsable, because the user
 * knows where they are better than we do.
 */
export function suggestedStage(relationshipStage?: string | null): DatingStage {
  switch (relationshipStage) {
    case "dating":         return "intentional";
    case "serious":        return "before_serious";
    case "engaged":        return "considering_marriage";
    default:               return "getting_to_know";
  }
}

// ── Saved questions ──────────────────────────────────────────────────────────
// "Questions I Want to Ask" — an ordered private list of ids. Only ids are
// stored; the content is always resolved from the library, so improving a
// question's wording improves everyone's saved copy.

export function isQuestionSaved(savedIds: string[] | null | undefined, id: string): boolean {
  return (savedIds ?? []).includes(id);
}

export function withQuestionToggled(savedIds: string[] | null | undefined, id: string): string[] {
  const safe = savedIds ?? [];
  return safe.includes(id) ? safe.filter(s => s !== id) : [...safe, id];
}

export function savedQuestions(savedIds?: string[] | null): DatingQuestion[] {
  return (savedIds ?? []).map(questionById).filter((q): q is DatingQuestion => !!q);
}

// ── My Standards ─────────────────────────────────────────────────────────────

export type Standard = {
  id:        string;
  text:      string;
  level:     StandardLevel;
  /** The user's own answer to the Mirror Question, if they've written one. */
  mirrorNote?: string;
  createdAt: string;
};

export function canSaveStandard(text: string): boolean {
  return text.trim().length > 0;
}

export function createStandard(
  text: string, level: StandardLevel, id: string, now: Date = new Date(),
): Standard | null {
  if (!canSaveStandard(text)) return null;
  return { id, text: text.trim().slice(0, STANDARD_MAX), level, createdAt: now.toISOString() };
}

export function withStandardLevel(s: Standard, level: StandardLevel): Standard {
  return { ...s, level };
}

export function withMirrorNote(s: Standard, note: string): Standard {
  const clean = note.trim().slice(0, BOUNDARY_MAX);
  return clean ? { ...s, mirrorNote: clean } : (({ mirrorNote, ...rest }) => rest)(s);
}

/** Ordered most-committed first, so convictions and dealbreakers lead. */
const LEVEL_ORDER: StandardLevel[] = ["dealbreaker", "boundary", "conviction", "value", "preference"];

export function sortStandards(list?: Standard[] | null): Standard[] {
  return [...(list ?? [])].sort((a, b) => {
    const d = LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level);
    return d !== 0 ? d : (a.createdAt < b.createdAt ? -1 : 1);
  });
}

export function countByLevel(list?: Standard[] | null): Record<StandardLevel, number> {
  const out = {} as Record<StandardLevel, number>;
  for (const l of STANDARD_LEVELS) out[l.id] = 0;
  for (const s of list ?? []) out[s.level] = (out[s.level] ?? 0) + 1;
  return out;
}

/**
 * Should the "is every one of these really a dealbreaker?" note appear?
 * A gentle prompt, never a block — the user's standards are the user's.
 */
export const DEALBREAKER_CAUTION_AT = 4;

export function shouldCautionDealbreakers(list?: Standard[] | null): boolean {
  return countByLevel(list).dealbreaker >= DEALBREAKER_CAUTION_AT;
}

// ── The Mirror Question ──────────────────────────────────────────────────────
// Keyword lookup, not inference. When nothing matches it returns a plain
// generic prompt rather than guessing at meaning.

export function mirrorQuestionFor(standardText?: string | null): string {
  const t = (standardText ?? "").toLowerCase();
  for (const { match, prompt } of MIRROR_PROMPTS) {
    if (match.some(m => t.includes(m))) return prompt;
  }
  return MIRROR_FALLBACK;
}

/** Standards the user hasn't yet answered the mirror question for. */
export function standardsAwaitingMirror(list?: Standard[] | null): Standard[] {
  return sortStandards((list ?? []).filter(s => !s.mirrorNote));
}

/** §17 — turns attention back to the user, based on what they actually wrote. */
export function growthNudgesFor(list?: Standard[] | null): string[] {
  const text = (list ?? []).map(s => (s.text ?? "").toLowerCase()).join(" ");
  const out: string[] = [];
  for (const { match, nudge } of GROWTH_NUDGES) {
    if (match.some(m => text.includes(m))) out.push(nudge);
  }
  return out;
}

// ── Dating Boundaries ────────────────────────────────────────────────────────

export type DatingBoundary = {
  id:        string;
  category:  BoundaryCategoryId;
  /** What the boundary is. */
  boundary:  string;
  /** Why it matters to them. */
  why?:      string;
  /** The situation that would make it hard. */
  difficult?: string;
  /** What they'll do when that happens — the step that makes it hold. */
  plan?:     string;
  createdAt: string;
  updatedAt: string;
};

export function canSaveBoundary(boundary: string): boolean {
  return boundary.trim().length > 0;
}

const cap = (s: string | undefined, max: number) => {
  const c = s?.trim().slice(0, max);
  return c ? c : undefined;
};

export function createBoundary(
  fields: { category: BoundaryCategoryId; boundary: string; why?: string; difficult?: string; plan?: string },
  id: string, now: Date = new Date(),
): DatingBoundary | null {
  if (!canSaveBoundary(fields.boundary)) return null;
  const iso = now.toISOString();
  return {
    id, category: fields.category,
    boundary: fields.boundary.trim().slice(0, BOUNDARY_MAX),
    ...(cap(fields.why, BOUNDARY_MAX)       ? { why: cap(fields.why, BOUNDARY_MAX) }             : {}),
    ...(cap(fields.difficult, BOUNDARY_MAX) ? { difficult: cap(fields.difficult, BOUNDARY_MAX) } : {}),
    ...(cap(fields.plan, BOUNDARY_MAX)      ? { plan: cap(fields.plan, BOUNDARY_MAX) }           : {}),
    createdAt: iso, updatedAt: iso,
  };
}

/**
 * A boundary with no decided response is a wish. Surfaced in the UI as a quiet
 * prompt to finish it — never as an error.
 */
export function isBoundaryComplete(b: DatingBoundary): boolean {
  return !!b.why?.trim() && !!b.difficult?.trim() && !!b.plan?.trim();
}

export function boundariesByCategory(list?: DatingBoundary[] | null): { id: BoundaryCategoryId; items: DatingBoundary[] }[] {
  const safe = list ?? [];
  return BOUNDARY_CATEGORIES
    .map(c => ({ id: c.id, items: safe.filter(b => b.category === c.id) }))
    .filter(g => g.items.length > 0);
}

// ── Purity Plan ──────────────────────────────────────────────────────────────
// Six free-text fields, all optional, none of which asks about the past.

export type PurityPlan = {
  conviction?:  string;
  why?:         string;
  boundaries?:  string;
  avoid?:       string;
  communicate?: string;
  accountable?: string;
  updatedAt:    string;
};

export type PurityField = keyof Omit<PurityPlan, "updatedAt">;

export const PURITY_FIELDS: PurityField[] =
  ["conviction", "why", "boundaries", "avoid", "communicate", "accountable"];

export function emptyPurityPlan(now: Date = new Date()): PurityPlan {
  return { updatedAt: now.toISOString() };
}

export function withPurityField(
  plan: Partial<PurityPlan> | null | undefined, field: PurityField, value: string, now: Date = new Date(),
): PurityPlan {
  const clean = (value ?? "").trim().slice(0, PURITY_FIELD_MAX);
  const next: PurityPlan = { ...normalizePurityPlan(plan), updatedAt: now.toISOString() };
  if (clean) next[field] = clean;
  else delete next[field];
  return next;
}

/**
 * Coerce whatever came back from storage into a usable plan. A document written
 * by an older build (or a partial write) may be missing fields entirely.
 */
export function normalizePurityPlan(plan?: Partial<PurityPlan> | null): PurityPlan {
  const out: PurityPlan = { updatedAt: plan?.updatedAt ?? new Date(0).toISOString() };
  for (const f of PURITY_FIELDS) {
    const v = plan?.[f];
    if (typeof v === "string" && v.trim()) out[f] = v;
  }
  return out;
}

export function purityProgress(plan?: Partial<PurityPlan> | null): { done: number; total: number } {
  return {
    done: PURITY_FIELDS.filter(f => !!(plan?.[f] ?? "").trim()).length,
    total: PURITY_FIELDS.length,
  };
}

export function hasPurityPlan(plan?: Partial<PurityPlan> | null): boolean {
  return !!plan && purityProgress(plan).done > 0;
}

// ── After-Date Reflection ────────────────────────────────────────────────────
// Records what the USER felt, noticed, and decided. There is deliberately no
// name field, no rating, and no compatibility number anywhere in this type.

export type AfterDateReflection = {
  id:   string;
  /** Local date key. */
  date: string;
  /** One of REFLECTION_FEELINGS, or the user's own word. */
  feeling?: string;
  /** Answers keyed by REFLECTION_PROMPTS[].key. All optional. */
  answers: Record<string, string>;
  notes?: string;
  createdAt: string;
};

export function createReflection(
  fields: { feeling?: string; answers?: Record<string, string>; notes?: string },
  id: string, now: Date = new Date(),
): AfterDateReflection | null {
  const answers: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields.answers ?? {})) {
    if (typeof v !== "string") continue;
    const clean = v.trim().slice(0, REFLECTION_MAX);
    if (clean) answers[k] = clean;
  }
  const notes   = cap(fields.notes, REFLECTION_MAX);
  const feeling = cap(fields.feeling, 60);
  // Nothing written at all isn't a reflection.
  if (!feeling && !notes && Object.keys(answers).length === 0) return null;
  return {
    id, date: localDateKey(now),
    ...(feeling ? { feeling } : {}),
    answers,
    ...(notes ? { notes } : {}),
    createdAt: now.toISOString(),
  };
}

export function sortReflections(list?: AfterDateReflection[] | null): AfterDateReflection[] {
  return [...(list ?? [])].sort((a, b) => ((a.createdAt ?? "") < (b.createdAt ?? "") ? 1 : -1));
}

// ── Before We Get Serious ────────────────────────────────────────────────────
// A checklist of conversations HAD, not of agreements reached. Marking a topic
// says "we talked about this", never "we agree".

export type ChecklistState = {
  /** Topic ids the user has marked as discussed. */
  discussed: ChecklistTopicId[];
  /** Optional private note per topic. */
  notes:     Record<string, string>;
  updatedAt: string;
};

export function emptyChecklist(now: Date = new Date()): ChecklistState {
  return { discussed: [], notes: {}, updatedAt: now.toISOString() };
}

/**
 * Coerce a stored checklist into a usable one. `discussed` and `notes` are
 * required by the type but may be absent from a document written before they
 * existed — reading them blind is exactly the crash this guards against.
 */
export function normalizeChecklist(state?: Partial<ChecklistState> | null): ChecklistState {
  return {
    discussed: Array.isArray(state?.discussed) ? state!.discussed : [],
    notes:     (state?.notes && typeof state.notes === "object") ? state.notes : {},
    updatedAt: state?.updatedAt ?? new Date(0).toISOString(),
  };
}

export function withTopicToggled(
  state: Partial<ChecklistState> | null | undefined, topic: ChecklistTopicId, now: Date = new Date(),
): ChecklistState {
  const safe = normalizeChecklist(state);
  const discussed = safe.discussed.includes(topic)
    ? safe.discussed.filter(t => t !== topic)
    : [...safe.discussed, topic];
  return { ...safe, discussed, updatedAt: now.toISOString() };
}

export function withTopicNote(
  state: Partial<ChecklistState> | null | undefined, topic: ChecklistTopicId, note: string, now: Date = new Date(),
): ChecklistState {
  const safe  = normalizeChecklist(state);
  const notes = { ...safe.notes };
  const clean = (note ?? "").trim().slice(0, REFLECTION_MAX);
  if (clean) notes[topic] = clean;
  else delete notes[topic];
  return { ...safe, notes, updatedAt: now.toISOString() };
}

export function checklistProgress(state?: Partial<ChecklistState> | null): { done: number; total: number } {
  return { done: normalizeChecklist(state).discussed.length, total: CHECKLIST_TOPICS.length };
}

export function checklistComplete(state?: Partial<ChecklistState> | null): boolean {
  const { done, total } = checklistProgress(state);
  return done === total;
}

export function remainingTopics(state?: Partial<ChecklistState> | null): ChecklistTopicId[] {
  const safe = normalizeChecklist(state);
  return CHECKLIST_TOPICS.map(t => t.id).filter(id => !safe.discussed.includes(id));
}

// ── Journey connection ───────────────────────────────────────────────────────
// §16: a core area the user is working on maps to the questions about it. A
// static map, not a recommendation engine.

export const AREA_TO_TOPICS: Record<string, QuestionTopic[]> = {
  faith:            ["faith"],
  know_yourself:    ["character", "habits", "past_relationships"],
  communication:    ["communication"],
  conflict:         ["conflict"],
  money:            ["money"],
  love_intimacy:    ["intimacy", "purity", "boundaries"],
  family_background:["family", "children"],
  future:           ["future_goals", "marriage_expectations", "career"],
  becoming:         ["character", "habits"],
};

export function questionsForArea(areaId: string): DatingQuestion[] {
  const topics = AREA_TO_TOPICS[areaId] ?? [];
  const seen = new Set<string>();
  return topics
    .flatMap(t => questionsForTopic(t))
    .filter(q => (seen.has(q.id) ? false : (seen.add(q.id), true)));
}

// ─────────────────────────────────────────────────────────────────────────────
// My Life — the model.
//
// Pure and dependency-free apart from the area vocabulary: no React, no
// Firestore, no clock of its own. Anything that needs "now" takes it as an
// argument, so all of it can be tested and none of it can drift.
//
// ── One vocabulary ───────────────────────────────────────────────────────────
//
// My Life is built on constants/becomingAreas — the twelve areas, and only the
// twelve. It adds no new category. What it adds is a GROUPING for the picker,
// so twelve choices read as five short sections instead of one long list.
// The groups are presentation only: the user chooses AREAS, and areas are what
// is stored.
//
// ── Faith is not measured ────────────────────────────────────────────────────
//
// Every area carries `measured`. Faith's is false and stays false: My Life will
// never give time with God a score, a percentage, a streak or a "complete"
// state. Later phases that add tracking must check `isMeasured(area)` before
// showing any number at all, and a test holds this file to that.
//
// (The Today's Foundation streak is a separate thing and is unchanged. It
// counts consistency in opening the Foundation, not faith itself, and lives in
// lib/identityStreak.)
// ─────────────────────────────────────────────────────────────────────────────
import {
  BECOMING_AREAS, BECOMING_AREA_IDS, isBecomingAreaId,
  type BecomingArea, type BecomingAreaId,
} from "../../constants/becomingAreas";

// ── Groups ───────────────────────────────────────────────────────────────────

export type MyLifeGroupId = "faith_purpose" | "body_mind" | "people" | "work_money" | "growth";

export type MyLifeGroup = {
  id: MyLifeGroupId;
  /** Section heading in the picker and on the dashboard. */
  title: string;
  /** In picker order. Every one of the twelve areas is in exactly one group. */
  areas: BecomingAreaId[];
};

export const MY_LIFE_GROUPS: MyLifeGroup[] = [
  { id: "faith_purpose", title: "Faith & Purpose", areas: ["faith", "purpose", "character"] },
  { id: "body_mind",     title: "Body & Mind",     areas: ["health", "discipline"] },
  { id: "people",        title: "People",          areas: ["family", "friendship", "relationships", "future_marriage"] },
  { id: "work_money",    title: "Work & Money",    areas: ["work", "finances"] },
  { id: "growth",        title: "Growth",          areas: ["learning"] },
];

/** The group an area belongs to. Every area has one (see the tests). */
export function groupOf(area: BecomingAreaId): MyLifeGroup {
  return MY_LIFE_GROUPS.find(g => g.areas.includes(area)) ?? MY_LIFE_GROUPS[MY_LIFE_GROUPS.length - 1];
}

// ── Measurement rule ─────────────────────────────────────────────────────────

/**
 * Areas that may never show a number: no score, percentage, count, streak or
 * completion state. Faith is the one, by product rule.
 */
export const UNMEASURED_AREAS: readonly BecomingAreaId[] = ["faith"];

/** Whether an area may ever show progress of any kind. */
export function isMeasured(area: BecomingAreaId): boolean {
  return !UNMEASURED_AREAS.includes(area);
}

// ── Settings ─────────────────────────────────────────────────────────────────

export const MY_LIFE_SETTINGS_VERSION = 1;

/**
 * What My Life stores about a person in Phase 1: which areas they chose.
 * Not sensitive, so it is mirrored to their account (users/{id}/myLife/settings)
 * as well as kept on the device.
 */
export type MyLifeSettings = {
  version: number;
  /** Chosen areas, always in the canonical BECOMING_AREAS order, no repeats. */
  areas: BecomingAreaId[];
  /** Epoch ms of the last change, or 0 when nothing has been chosen yet. */
  updatedAt: number;
};

export function emptySettings(): MyLifeSettings {
  return { version: MY_LIFE_SETTINGS_VERSION, areas: [], updatedAt: 0 };
}

/** Canonical order, known ids only, each once. */
export function normaliseAreas(ids: readonly unknown[] | null | undefined): BecomingAreaId[] {
  const chosen = new Set<BecomingAreaId>();
  for (const v of ids ?? []) {
    if (typeof v === "string" && isBecomingAreaId(v)) chosen.add(v);
  }
  return BECOMING_AREA_IDS.filter(id => chosen.has(id));
}

/**
 * Read anything — a stored record from any version, a Firestore document, or
 * garbage — as valid settings. Unknown area ids are dropped rather than failing
 * the whole record, so one retired id can never wipe someone's choices.
 */
export function sanitiseSettings(raw: unknown): MyLifeSettings {
  if (!raw || typeof raw !== "object") return emptySettings();
  const r = raw as Record<string, unknown>;
  const updatedAt = typeof r.updatedAt === "number" && Number.isFinite(r.updatedAt) && r.updatedAt > 0
    ? r.updatedAt : 0;
  return {
    version: MY_LIFE_SETTINGS_VERSION,
    areas: normaliseAreas(Array.isArray(r.areas) ? r.areas : []),
    updatedAt,
  };
}

/** Replace the chosen areas. */
export function withAreas(s: MyLifeSettings, ids: readonly BecomingAreaId[], now: number): MyLifeSettings {
  return { ...s, version: MY_LIFE_SETTINGS_VERSION, areas: normaliseAreas(ids), updatedAt: now };
}

/** Add an area if absent, remove it if present. */
export function toggleArea(ids: readonly BecomingAreaId[], area: BecomingAreaId): BecomingAreaId[] {
  return ids.includes(area) ? normaliseAreas(ids.filter(a => a !== area)) : normaliseAreas([...ids, area]);
}

/** Whether someone has made a choice yet. The dashboard asks them first if not. */
export function hasChosenAreas(s: MyLifeSettings): boolean {
  return s.areas.length > 0;
}

/**
 * Two copies of the settings — the device's and the account's — reconciled.
 * The more recent change wins; on a tie the device copy is kept, because it is
 * what the person is looking at.
 */
export function newerSettings(local: MyLifeSettings, remote: MyLifeSettings): MyLifeSettings {
  return remote.updatedAt > local.updatedAt ? remote : local;
}

// ── Dashboard ────────────────────────────────────────────────────────────────

export type DashboardSection = {
  group: MyLifeGroup;
  areas: BecomingArea[];
};

/**
 * The dashboard: only what the person chose, grouped, in picker order. Groups
 * with nothing chosen are left out entirely — an empty heading is noise.
 */
export function dashboardSections(s: MyLifeSettings): DashboardSection[] {
  const chosen = new Set(s.areas);
  return MY_LIFE_GROUPS
    .map(group => ({
      group,
      areas: group.areas
        .filter(id => chosen.has(id))
        .map(id => BECOMING_AREAS.find(a => a.id === id))
        .filter((a): a is BecomingArea => !!a),
    }))
    .filter(sec => sec.areas.length > 0);
}

// ── Tools ────────────────────────────────────────────────────────────────────

/** The tools My Life offers (Phase 2). Faith's is a space, not a tracker. */
export type MyLifeTool = "routines" | "water" | "reading" | "faith";

/** Which tools an area's screen offers. Areas without one show their question and a link to routines. */
export const TOOLS_BY_AREA: Partial<Record<BecomingAreaId, MyLifeTool[]>> = {
  faith:      ["faith"],
  health:     ["water", "routines"],
  discipline: ["routines"],
  learning:   ["reading"],
};

export function toolsForArea(area: BecomingAreaId): MyLifeTool[] {
  return TOOLS_BY_AREA[area] ?? ["routines"];
}

/**
 * What the Today section shows, in order. Routines are for everyone (they span
 * every area); the others appear only when their area was chosen.
 */
export function todayTools(s: MyLifeSettings): MyLifeTool[] {
  const chosen = new Set(s.areas);
  const out: MyLifeTool[] = ["routines"];
  if (chosen.has("health")) out.push("water");
  if (chosen.has("learning")) out.push("reading");
  if (chosen.has("faith")) out.push("faith");
  return out;
}

/** Every area, in the picker's group order, filtered to the chosen ones — for the grid. */
export function chosenAreasInOrder(s: MyLifeSettings): BecomingArea[] {
  return dashboardSections(s).flatMap(sec => sec.areas);
}

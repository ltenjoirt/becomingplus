// ─────────────────────────────────────────────────────────────────────────────
// Becoming+ growth areas — the twelve user-facing dimensions of a life.
//
// This is THE surface vocabulary. Twelve areas, and only twelve. Everything the
// user ever picks, filters by, or focuses on for a week is one of these.
//
// The product rule this file enforces:
//
//     Fewer choices on the surface. Depth underneath.
//
// Words like "communication", "conflict", "intimacy", and "know yourself" are
// real and the app has a lot of content about them — but they are NOT areas.
// They live in `covers` underneath a broader area, and they reach the twelve
// through the internal tag maps below. No new user-facing category is created
// just because a content file happened to use a narrower word.
//
// ── Why this file exists ─────────────────────────────────────────────────────
//
// Before this, three vocabularies described the same thing and disagreed:
//
//   • `constants/coreAreas.ts`          9 areas, marriage-terminal
//   • `constants/growthWheelContent.ts` 12 wheel categories
//   • `constants/growTodayContent.ts`   14 content categories
//
// Only "faith" and "money/finances" appeared in all three, so no piece of
// content could be attributed to what a user actually said they wanted. This
// file is the single vocabulary they all now map into.
//
// ── What this file deliberately does NOT do ──────────────────────────────────
//
// It changes nothing. Every legacy taxonomy still exists, unedited, and still
// works exactly as before. This is a translation layer added alongside them, so
// that later phases can move the surface over one screen at a time. Nothing in
// the app imports this yet.
//
// Faith is not one of twelve equals in the product's mind — it is foundational,
// and the daily loop treats it that way by starting there. But it needs a tag
// like everything else, so it appears in the list.
// ─────────────────────────────────────────────────────────────────────────────

import type { CoreAreaId } from "./coreAreas";
import type { WheelCategoryId } from "./growthWheelContent";
import { WHEEL_ACTIVITIES } from "./growthWheelContent";
import type { GrowTodayCategory } from "./growTodayContent";
import type { QuestionTopic } from "./datingQuestions";
import type { MemoryCategoryId } from "./singleSeasonContent";

// ─────────────────────────────────────────────────────────────────────────────
// The twelve
// ─────────────────────────────────────────────────────────────────────────────

export type BecomingAreaId =
  | "faith"
  | "character"
  | "family"
  | "friendship"
  | "health"
  | "discipline"
  | "work"
  | "learning"
  | "finances"
  | "relationships"
  | "future_marriage"
  | "purpose";

export type BecomingArea = {
  id: BecomingAreaId;
  /** User-facing name. Never abbreviated, never pluralised differently. */
  title: string;
  /** One line, shown under the title. Present tense, this season. */
  blurb: string;
  /** The question this area asks. Every one is a form of "who am I becoming?" */
  question: string;
  /** Ionicons name — same icon set used across the app. */
  icon: string;
  /** Accent — a rung of the Becoming+ ramp (constants/brandRamp.ts). */
  tint: string;
  /**
   * What lives UNDERNEATH this area. This is the depth: narrower ideas that
   * existing content is written about, which must never become their own
   * user-facing category.
   */
  covers: string[];
};

export const BECOMING_AREAS: BecomingArea[] = [
  {
    id: "faith",
    title: "Faith",
    blurb: "Your life with God — not as a category, but as the ground everything else stands on.",
    question: "Who am I becoming with God?",
    icon: "book-outline",
    tint: "#567276",
    covers: ["prayer", "scripture", "convictions", "spiritual habits", "worship",
             "church", "purity", "obedience", "trust"],
  },
  {
    id: "character",
    title: "Character",
    blurb: "Who you are when nothing is required of you and no one is watching.",
    question: "Who am I when no one is watching?",
    icon: "sparkles-outline",
    tint: "#5D6798",
    covers: ["know yourself", "identity", "self-awareness", "integrity", "humility",
             "emotional regulation", "personal responsibility", "past experiences",
             "courage", "honesty with yourself"],
  },
  {
    id: "family",
    title: "Family",
    blurb: "The people you call family — parents, a spouse, children, siblings — and how you love them now.",
    question: "What kind of family member am I being — to my parents, spouse, children or siblings?",
    icon: "home-outline",
    tint: "#597791",
    covers: ["parents", "siblings", "spouse", "children", "parenting", "upbringing",
             "family patterns", "traditions", "extended family", "honouring",
             "family boundaries", "learned behaviours"],
  },
  {
    id: "friendship",
    title: "Friendship",
    blurb: "The people who are already in your life, and how well you show up for them.",
    question: "Am I the friend I would want to have?",
    icon: "people-outline",
    tint: "#517585",
    covers: ["making friends", "keeping friends", "loyalty", "encouragement",
             "community", "repair", "showing up", "being known"],
  },
  {
    id: "health",
    title: "Health",
    blurb: "Caring for the body and mind you've been given, on the days it isn't urgent.",
    question: "Am I caring for the body I've been given?",
    icon: "fitness-outline",
    tint: "#3F67AB",
    covers: ["fitness", "food", "sleep", "rest", "medical care", "energy",
             "mental health", "recovery"],
  },
  {
    id: "discipline",
    title: "Discipline",
    blurb: "The distance between what you said you'd do and what you actually did.",
    question: "Do I do what I said I would do?",
    icon: "checkmark-done-outline",
    tint: "#67718E",
    covers: ["habits", "consistency", "self-control", "follow-through", "time",
             "focus", "attention", "social media", "procrastination"],
  },
  {
    id: "work",
    title: "Work",
    blurb: "How you do what you're paid or trusted to do — including when it goes unnoticed.",
    question: "Am I working in a way I'd be glad to be known for?",
    icon: "briefcase-outline",
    tint: "#4A6E96",
    covers: ["excellence", "diligence", "attitude", "initiative", "serving others",
             "ambition", "career", "responsibility", "rest from work"],
  },
  {
    id: "learning",
    title: "Learning",
    blurb: "Still growing, on purpose, after no one is assigning it to you.",
    question: "Am I still growing, or just getting older?",
    icon: "school-outline",
    tint: "#4E757E",
    covers: ["curiosity", "reading", "skills", "craft", "teaching", "life skills",
             "practice", "asking questions"],
  },
  {
    id: "finances",
    title: "Finances",
    blurb: "Stewardship of what's in your hands right now, at whatever amount that is.",
    question: "Am I a good steward of what I have?",
    icon: "wallet-outline",
    tint: "#55778B",
    covers: ["budgeting", "debt", "saving", "spending habits", "generosity",
             "contentment", "giving", "financial literacy"],
  },
  {
    id: "relationships",
    title: "Relationships",
    blurb: "How you treat the people in front of you — listening, repairing, telling the truth.",
    question: "How do I show up for the people in front of me?",
    icon: "chatbubbles-outline",
    tint: "#217283",
    covers: ["communication", "listening", "conflict", "forgiveness", "boundaries",
             "honesty", "vulnerability", "apology", "assumptions", "repair"],
  },
  {
    id: "future_marriage",
    title: "Future Marriage",
    blurb: "Becoming the person you're hoping to find — one area among twelve, not the destination.",
    question: "Am I becoming the person I'm hoping to find?",
    icon: "heart-outline",
    tint: "#566F76",
    covers: ["marriage preparation", "dating", "intimacy", "love languages",
             "expectations", "non-negotiables", "standards", "children",
             "purity in relationship", "readiness"],
  },
  {
    id: "purpose",
    title: "Purpose",
    blurb: "Stewarding this season on purpose, rather than treating it as a waiting room.",
    question: "Am I stewarding this season, or waiting through it?",
    icon: "compass-outline",
    tint: "#566E76",
    covers: ["calling", "gifts", "service", "vision", "direction", "this season",
             "generosity with time", "long-term goals", "adventure"],
  },
];

export const BECOMING_AREA_IDS: BecomingAreaId[] = BECOMING_AREAS.map(a => a.id);

const BY_ID: Record<string, BecomingArea> =
  Object.fromEntries(BECOMING_AREAS.map(a => [a.id, a]));

export function becomingArea(id: BecomingAreaId): BecomingArea | undefined {
  return BY_ID[id];
}

export function isBecomingAreaId(v: string): v is BecomingAreaId {
  return Object.prototype.hasOwnProperty.call(BY_ID, v);
}

/** Any piece of Becoming+ content can declare the area it belongs to. */
export type BecomingTagged = { area: BecomingAreaId };

// ─────────────────────────────────────────────────────────────────────────────
// Internal tag maps — the legacy vocabularies, translated
//
// Each map is TOTAL (every legacy key has an entry) and each legacy key resolves
// to exactly ONE area. One-to-one is deliberate: a content item that belongs to
// three areas belongs to none, and the weekly focus needs an unambiguous pool to
// draw from. Where a judgement call was made, it is commented.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The 9 Before+ core areas → the 12.
 *
 * Note the two collapses: `know_yourself` and `becoming` both land on
 * `character`, because both describe the same thing at different distances.
 * `migrateGrowthAreas` dedupes, so a user who chose both keeps one.
 */
export const CORE_AREA_TO_BECOMING: Record<CoreAreaId, BecomingAreaId> = {
  faith:             "faith",
  know_yourself:     "character",
  communication:     "relationships",
  conflict:          "relationships",
  money:             "finances",
  love_intimacy:     "future_marriage",
  family_background: "family",
  future:            "purpose",
  becoming:          "character",
};

/**
 * The 12 Growth Wheel categories → the 12 areas.
 *
 * These are NOT the same twelve despite the matching count — the wheel's list is
 * about kinds of activity ("Rest & Reset", "Courage Zone"), not areas of life.
 *
 * `WHEEL_CATEGORIES` carries its own legacy `areaId` field pointing at the old
 * 9-area vocabulary. This map supersedes it; that field is left untouched.
 */
export const WHEEL_CATEGORY_TO_BECOMING: Record<WheelCategoryId, BecomingAreaId> = {
  adventure:     "purpose",      // living this season rather than waiting through it
  try_new:       "character",
  faith:         "faith",
  skill:         "learning",
  relationships: "relationships",
  serve:         "purpose",      // using what you have for someone who can't repay
  money:         "finances",
  health:        "health",
  rest:          "health",
  courage:       "character",
  create:        "learning",
  fun:           "health",       // rest and delight are part of caring for yourself
};

/**
 * Activity-level corrections, applied over the category map.
 *
 * Only used where an activity's OWN TEXT names a different area than its
 * category implies — the wheel's "relationships" bucket contains actions that
 * are plainly about a parent or a friend. Judgement calls do not belong here;
 * they belong in new content written for the area that lacks it.
 */
export const WHEEL_ACTIVITY_AREA_OVERRIDES: Record<string, BecomingAreaId> = {
  rel_parent:      "family",      // "Ask a parent or elder a real question"
  rel_call_old:    "friendship",  // "Call someone you've lost touch with"
  rel_friend_meal: "friendship",  // "Take a friend to lunch"
  rel_repair:      "friendship",  // "the friend you went quiet on"
};

/** Resolve one wheel activity to its area. Overrides win over the category map. */
export function becomingAreaForActivity(
  activityId: string,
  category: WheelCategoryId,
): BecomingAreaId {
  return WHEEL_ACTIVITY_AREA_OVERRIDES[activityId] ?? WHEEL_CATEGORY_TO_BECOMING[category];
}

/** The 14 Grow Today content categories → the 12 areas. */
export const GROW_TODAY_CATEGORY_TO_BECOMING: Record<GrowTodayCategory, BecomingAreaId> = {
  self_awareness:         "character",
  communication:          "relationships",
  emotional_intelligence: "character",
  conflict:               "relationships",
  money:                  "finances",
  discipline:             "discipline",
  habits:                 "discipline",
  boundaries:             "relationships",
  character:              "character",
  future:                 "purpose",
  family_patterns:        "family",
  relationships:          "relationships",
  faith:                  "faith",
  life_skills:            "learning",
};

/**
 * The 19 Dating Toolkit question topics → the 12 areas.
 *
 * `purity` lands on `future_marriage` rather than `faith`: within the toolkit it
 * is always asked about a relationship. The faith *conviction* behind it is
 * covered by the faith area's own `covers` list.
 */
export const QUESTION_TOPIC_TO_BECOMING: Record<QuestionTopic, BecomingAreaId> = {
  faith:                "faith",
  character:            "character",
  communication:        "relationships",
  conflict:             "relationships",
  money:                "finances",
  family:               "family",
  children:             "future_marriage",
  career:               "work",
  lifestyle:            "purpose",
  boundaries:           "relationships",
  purity:               "future_marriage",
  intimacy:             "future_marriage",
  friendships:          "friendship",
  social_media:         "discipline",
  past_relationships:   "character",
  habits:               "discipline",
  health:               "health",
  future_goals:         "purpose",
  marriage_expectations:"future_marriage",
};

/**
 * The 13 My Single Season memory categories → the 12 areas.
 *
 * This one is NOT total — `other` resolves to null on purpose. A memory the user
 * declined to categorise should not be silently attributed to an area it may not
 * belong to; the weekly attention view is only honest if it counts what it knows.
 */
export const MEMORY_CATEGORY_TO_BECOMING: Record<MemoryCategoryId, BecomingAreaId | null> = {
  adventure:      "purpose",
  faith:          "faith",
  friends:        "friendship",
  family:         "family",
  accomplishment: "work",
  growth:         "character",
  courage:        "character",
  learning:       "learning",
  service:        "purpose",
  health:         "health",
  creativity:     "learning",
  fun:            "health",
  other:          null,
};

// ─────────────────────────────────────────────────────────────────────────────
// Reverse lookups — derived, never hand-maintained
// ─────────────────────────────────────────────────────────────────────────────

function invert<K extends string>(
  map: Record<K, BecomingAreaId>,
): Record<BecomingAreaId, K[]> {
  const out = Object.fromEntries(
    BECOMING_AREA_IDS.map(id => [id, [] as K[]]),
  ) as Record<BecomingAreaId, K[]>;
  for (const key of Object.keys(map) as K[]) out[map[key]].push(key);
  return out;
}

const CORE_BY_AREA  = invert(CORE_AREA_TO_BECOMING);
const WHEEL_BY_AREA = invert(WHEEL_CATEGORY_TO_BECOMING);
const GROW_BY_AREA  = invert(GROW_TODAY_CATEGORY_TO_BECOMING);
const TOPIC_BY_AREA = invert(QUESTION_TOPIC_TO_BECOMING);

/** Which legacy core areas feed this area. May be empty — that is meaningful. */
export function coreAreasFor(area: BecomingAreaId): CoreAreaId[] {
  return CORE_BY_AREA[area];
}

/** Which wheel categories can supply an action for this area. */
export function wheelCategoriesFor(area: BecomingAreaId): WheelCategoryId[] {
  return WHEEL_BY_AREA[area];
}

/** Which Grow Today content categories belong to this area. */
export function growTodayCategoriesFor(area: BecomingAreaId): GrowTodayCategory[] {
  return GROW_BY_AREA[area];
}

/** Which Dating Toolkit topics belong to this area. */
export function questionTopicsFor(area: BecomingAreaId): QuestionTopic[] {
  return TOPIC_BY_AREA[area];
}

// ─────────────────────────────────────────────────────────────────────────────
// Coverage — where the content actually is, and where it isn't
//
// The weekly focus (RECALIBRATE) is only worth offering if choosing an area can
// change what the user is handed the next morning. These constants make the
// honest answer visible in code rather than discovered during Phase B4.
// ─────────────────────────────────────────────────────────────────────────────

/** How many of the 96 Growth Wheel activities resolve to each area. */
export const WHEEL_ACTIVITY_COUNT_BY_AREA: Record<BecomingAreaId, number> =
  WHEEL_ACTIVITIES.reduce((acc, a) => {
    acc[becomingAreaForActivity(a.id, a.category)] += 1;
    return acc;
  }, Object.fromEntries(BECOMING_AREA_IDS.map(id => [id, 0])) as Record<BecomingAreaId, number>);

/**
 * Areas with NO Becoming Action available today.
 *
 * `discipline`, `work`, and `future_marriage` — three areas the product brief
 * names explicitly, including two of its own worked examples ("do one helpful
 * thing today before someone has to ask you" is Work; "identify one habit you
 * would not want to carry into your future marriage" is Future Marriage).
 */
export const AREAS_WITHOUT_WHEEL_ACTIONS: BecomingAreaId[] =
  BECOMING_AREA_IDS.filter(id => WHEEL_ACTIVITY_COUNT_BY_AREA[id] === 0);

/**
 * Below this, an area can't sustain a week of daily actions without repeating.
 * Seven would be a full week; four allows a week with the existing no-repeat
 * memory doing some work.
 */
export const MIN_ACTIONS_PER_AREA = 4;

/**
 * Areas that cannot yet carry a week of focus — the real Phase B2 content list.
 *
 * This is longer than the empty three, and that is the finding worth keeping:
 * the wheel was written as a solo-activity library, not an area library, so its
 * mass sits where activities are easy to invent (health 24, character 16,
 * learning 16, purpose 16) and thins out exactly where the brief's own examples
 * live — family has ONE action, friendship THREE.
 *
 * RECALIBRATE is only worth offering if choosing an area changes what the user
 * is handed the next morning. Until this list is empty, it doesn't, for these
 * areas. A test asserts the contents so the gap can't quietly persist.
 */
export const AREAS_NEEDING_MORE_ACTIONS: BecomingAreaId[] =
  BECOMING_AREA_IDS.filter(id => WHEEL_ACTIVITY_COUNT_BY_AREA[id] < MIN_ACTIONS_PER_AREA);

// ─────────────────────────────────────────────────────────────────────────────
// Migration
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Translate a stored `growthAreas` value into the twelve.
 *
 * Onboarding writes `CoreAreaId[]` to `users/{accountId}.growthAreas`. This runs
 * on read, so no stored document is rewritten and no user is re-onboarded.
 *
 * Tolerant by design, because during the transition an array can hold either
 * vocabulary — or both, if a user edits their areas after a partial rollout:
 *
 *   • already a `BecomingAreaId` → passed through unchanged
 *   • a legacy `CoreAreaId`      → translated
 *   • anything else              → dropped, not guessed
 *
 * Order is preserved (the user chose it) and duplicates are removed, which
 * matters because `know_yourself` and `becoming` both become `character`.
 */
export function migrateGrowthAreas(stored: readonly string[] | null | undefined): BecomingAreaId[] {
  if (!stored) return [];
  const out: BecomingAreaId[] = [];
  for (const raw of stored) {
    const mapped: BecomingAreaId | undefined =
      isBecomingAreaId(raw)
        ? raw
        : CORE_AREA_TO_BECOMING[raw as CoreAreaId];
    if (mapped && !out.includes(mapped)) out.push(mapped);
  }
  return out;
}

/** Areas in canonical order, filtered to a user's chosen set. */
export function areasInOrder(ids: readonly BecomingAreaId[]): BecomingArea[] {
  return BECOMING_AREAS.filter(a => ids.includes(a.id));
}

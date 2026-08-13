# Becoming+ — Phase B1 Report

**One vocabulary.** The twelve user-facing growth areas, and internal tag maps
translating every existing content taxonomy into them.

Additive only. No UI change. Nothing imports this yet.

---

## 1. Files

**Added — 2 (plus this report):**

| File | Lines | What it is |
|---|---|---|
| `constants/becomingAreas.ts` | 397 | The twelve areas, five tag maps, reverse lookups, coverage constants, migration |
| `__tests__/becomingAreas.test.ts` | 232 | 39 tests |

**Modified: none. Deleted: none.**

Verified by `git status`: all three files are untracked additions (`??`). No
tracked file was edited. The 26 modified files visible in `git diff` are the
pre-existing uncommitted Before+ Phase 1–5 work that was already in the working
tree before this phase began.

---

## 2. The twelve

Exactly as briefed, in this order:

Faith · Character · Family · Friendship · Health · Discipline · Work · Learning ·
Finances · Relationships · Future Marriage · Purpose

Each carries a `title`, `blurb`, `question`, `icon`, `tint`, and `covers`.

The `question` is always a form of *"who am I becoming?"* — e.g. Discipline asks
*"Do I do what I said I would do?"*, Purpose asks *"Am I stewarding this season,
or waiting through it?"*

`covers` is where **"fewer choices on the surface, depth underneath"** is
enforced. Narrow words the existing content is written about live there and are
never promoted:

| Narrow word | Lives under |
|---|---|
| communication, conflict, boundaries, forgiveness, vulnerability | **Relationships** |
| know yourself, identity, self-awareness, emotional regulation | **Character** |
| intimacy, love languages, non-negotiables, purity in relationship | **Future Marriage** |
| habits, self-control, follow-through, social media | **Discipline** |

A test asserts each of these appears in some `covers` list and in **no** area
title or id.

---

## 3. The five tag maps

Every legacy vocabulary now resolves to exactly one of the twelve. Each map is
total (asserted) and one-to-one — a content item belonging to three areas
belongs to none, and the weekly focus needs an unambiguous pool.

| Map | Keys | Notes |
|---|---|---|
| `CORE_AREA_TO_BECOMING` | 9 | `know_yourself` and `becoming` both collapse to **Character** |
| `WHEEL_CATEGORY_TO_BECOMING` | 12 | Not the same twelve — the wheel's list is kinds of *activity* ("Rest & Reset", "Courage Zone"), not areas of life |
| `GROW_TODAY_CATEGORY_TO_BECOMING` | 14 | |
| `QUESTION_TOPIC_TO_BECOMING` | 19 | Dating Toolkit's 92 questions |
| `MEMORY_CATEGORY_TO_BECOMING` | 13 | **Not total by design** — `other` → `null` |

`other` memories resolve to nothing on purpose: a memory the user declined to
categorise shouldn't be silently attributed to an area it may not belong to. The
weekly attention view is only honest if it counts what it knows.

**Four activity-level overrides** correct the wheel's `relationships` bucket,
which contains actions plainly about a parent or a friend:

`rel_parent` → Family · `rel_call_old`, `rel_friend_meal`, `rel_repair` → Friendship

Overrides are used **only** where an activity's own text names a different area.
Judgement calls belong in new content, not in this table.

Reverse lookups (`coreAreasFor`, `wheelCategoriesFor`, …) are derived by
inverting the maps at module load — never hand-maintained, so they cannot drift.

---

## 4. Migration

`migrateGrowthAreas(stored)` translates the `growthAreas` field onboarding
writes to `users/{accountId}`.

**It runs on read.** No stored document is rewritten, no user is re-onboarded,
and nothing is migrated destructively. Behaviour:

- already a `BecomingAreaId` → passed through
- a legacy `CoreAreaId` → translated
- anything else → **dropped, not guessed**

Order is preserved (the user chose it); duplicates are removed, which matters
because `know_yourself` and `becoming` both become Character.

Mixed arrays are handled, because during a partial rollout one array can hold
both vocabularies.

---

## 5. The finding this phase surfaced

Mapping the 96 Growth Wheel activities onto the twelve areas shows the library
is **not** an area library. Its mass sits where activities are easy to invent:

| Area | Actions | | Area | Actions |
|---|---|---|---|---|
| Health | 24 | | Finances | 8 |
| Character | 16 | | Relationships | 4 |
| Learning | 16 | | Friendship | **3** |
| Purpose | 16 | | Family | **1** |
| Faith | 8 | | Discipline / Work / Future Marriage | **0** |

**Five of the twelve areas cannot carry a week of focus**, and the two thinnest
are exactly where the brief's own worked examples live — *"Call one of your
parents today"* (Family, 1 action) and *"Encourage a friend who might need it"*
(Friendship, 3). Two more of its examples are Work (0) and Future Marriage (0).

This matters because RECALIBRATE is only worth offering if choosing a focus area
changes what the user is handed the next morning. For these five, it currently
wouldn't.

Expressed in code as `AREAS_WITHOUT_WHEEL_ACTIONS`, `AREAS_NEEDING_MORE_ACTIONS`,
and `MIN_ACTIONS_PER_AREA`, with exact assertions so the gap can't quietly
persist. **Writing Becoming Actions for these five areas is the first real task
of B2.**

Relationships sits exactly on the threshold at 4 — worth knowing before B4
treats it as comfortably covered.

---

## 6. Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | Clean apart from the pre-existing `lib/firebase.ts:5` Firebase v12 typing error (present since before Phase 1) |
| `jest` | **619 passing** (39 new), 12 failing — all in `fitnessBattles.test.ts`, pre-existing since before Phase 1 and untouched here |
| Files modified | **0** |
| Files deleted | **0** |
| Firestore reads/writes changed | **0** |
| Existing taxonomies edited | **0** — `coreAreas.ts`, `growthWheelContent.ts`, `growTodayContent.ts`, `datingQuestions.ts`, `singleSeasonContent.ts` all untouched |
| Imports of the new module | **0** — nothing in the app reaches it yet |

Bundle size is unchanged: a module nothing imports is not bundled.

**Not verified by me:** nothing requiring a device. This phase adds no UI, no
navigation, and no I/O, so there is nothing on-device to observe.

---

## 7. Deliberately not done

No UI change, no navigation change, no Today screen, no Becoming Action content,
no changes to onboarding, no rewrite of `coreAreas.ts`, no removal of the
Challenges system, no changes to the Growth Wheel. All are later phases.

**Stopping here for review before B2.**

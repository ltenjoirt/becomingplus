# Phase 4G — Growth Wheel

Solo conversion of the Date Night Wheel. Lives in the **Grow** tab.

---

## 1. Existing Date Night Wheel components reused

**Nothing was reusable in the working tree** — `app/date-wheel.tsx` and its entire
supporting layer were deleted in Phase 2. The old wheel was recovered from the
pre-Phase-1 checkpoint (`git show a8e9234:app/date-wheel.tsx`, 2,061 lines) and
mined for the parts worth keeping.

Reused, extracted into **`components/SpinWheel.tsx`** (a dumb component that
knows nothing about activities, filters, or Before+ content):

| Reused | What it is |
|---|---|
| `polarToXY` / `pieSegmentPath` | SVG pie-wedge geometry |
| Multi-phase spin | `Animated.timing` on `Easing.bezier(0.17, 0.89, 0.41, 1)` for 2,600 ms, then `Animated.spring(friction 6, tension 100)` — the spring is what makes it feel physical |
| Hub pulse | Scale sequence on landing |
| Visual treatment | Radial gloss gradient, double outer ring, divider lines, hub glow rings, drop shadow |
| Vibration on spin start / land | `Vibration.vibrate(30)` / `(18)` |

Discarded from the old file: all 2,000 lines of couple logic — preference
weighting across two partners, `LANDING_COLLAPSE` (12 categories → 6 segments),
venue/location lookup, itinerary generation, the shared result sheet, the prefs
gate, and the `Us+` mood/mode/budget tag system.

**One bug was fixed during extraction.** The old wheel computed its landed
segment as `floor((totalRotation % 360) / segAngle)` — the rotation, not its
inverse. Rotating clockwise by θ moves content from angle `a` to `a + θ`, so the
segment under a top pointer is at `-θ`, not `+θ`. This was invisible in Us+
because that wheel had **no pointer**; it just showed a label chip below. Before+
draws a pointer, so `SpinWheel.spinTo` uses `desiredDeg = 360 - localAngle`.

The pointer can't lie for a second reason: **the outcome is decided before the
animation starts**. `lib/growthWheel.spin()` picks the category and activity,
then the screen animates to that segment index. There is no
"compute-where-it-stopped" step to get wrong.

## 2. Date Night components removed

**None — this phase removed nothing.** Everything wheel-related was already gone
before Phase 4G started (deleted in Phase 2): `app/date-wheel.tsx`,
`lib/dateIdeasDb.ts`, `lib/dateRecommendation.ts`, and the date-idea content
files. See §7 for what *did* survive Phase 2.

## 3. Activity data structure

`constants/growthWheelContent.ts` — pure data, no React, no Firestore.

```ts
type WheelActivity = {
  id:       string;          // stable; entries reference it
  category: WheelCategoryId; // one of 12
  title:    string;
  detail:   string;          // one or two sentences: what to actually do
  time:     "quick" | "hour" | "half_day" | "full_day";
  cost:     "free" | "low" | "moderate";
  location: "home" | "out" | "either";   // `either` is a wildcard
  energy:   "low" | "medium" | "high";
};
```

Categories carry a fixed hex `color` (not a theme token — they're pie segments
and must stay distinguishable in both light and dark), an Ionicons `icon`, an
optional `areaId` linking to one of the 9 Before+ core areas, and
`faithOnly?: true`.

## 4. Activities per category

**96 total, 8 per category** (brief asked for ≥75). Eight per category is the
floor that keeps every single-axis filter spinnable.

| Category | n | Category | n |
|---|---|---|---|
| Solo Adventure | 8 | Money | 8 |
| Try Something New | 8 | Health | 8 |
| Faith | 8 | Rest & Reset | 8 |
| Build a Skill | 8 | Courage Zone | 8 |
| Relationships | 8 | Create | 8 |
| Serve | 8 | Just For Fun | 8 |

**Faith preference is respected structurally, not cosmetically.** When
`faithPreference === "no"`, `visibleCategories()` drops Faith entirely — the
wheel renders **11 segments**, not 12 with one that never lands. The 8 faith
activities leave the pool too.

**Tone.** A test (`solo framing`) asserts the entire corpus — every title,
detail, category label, blurb, and the tagline — contains none of: `your
partner`, `your spouse`, `couple`, `date night`, `while you wait`, `until you
meet`, `before you're married`, `for your future marriage`. This season is the
point, so the copy is never allowed to say otherwise.

## 5. Filter implementation

Four optional axes in `WheelFilters`. **Empty axis = no restriction**, so the
wheel is always spinnable without configuring anything first.

- Within an axis, selections are **OR**'d; across axes they're **AND**'d.
- `location: "either"` is a wildcard — it satisfies whichever location was asked
  for, so "at home" doesn't hide the many activities that work either way.
- Filters change only via `toggleFilter` (selecting twice deselects).

**The wheel only lands where it can deliver.** `landableCategories()` returns
categories that still have a match under the active filters, and `pickCategory`
draws only from those. If filters exclude everything, `canSpin` is false and the
CTA reads *"Nothing matches those filters. Loosen one to spin."* rather than
spinning to a dead end.

**Repeat avoidance**, two levels: `pickCategory` won't return the same category
twice in a row when there's a choice; `withoutRecent` drops the last 12 activity
ids, falling back to excluding only the single most recent if that would empty
the pool. The recent list is **local only** (AsyncStorage) — it's a UI nicety,
not user data — and is seeded from real history on a fresh install so a reinstall
doesn't immediately re-serve the last thing they did.

## 6. Saved / completed data structure

One document per entry at **`users/{accountId}/growthWheel/{activityId__YYYY-MM-DD}`**.

```ts
type WheelEntry = {
  id:           string;              // `${activityId}__${localDay}`
  activityId:   string;
  category:     WheelCategoryId;
  status:       "saved" | "completed";
  title, detail, time, cost, location, energy;   // SNAPSHOT
  savedAt:      string;              // ISO
  completedAt?: string;
  reflection?:  string;              // optional, ≤400 chars
};
```

Two decisions that matter for the future Memories timeline:

- **Keyed by activity *and* local day.** Saving then completing the same thing
  today updates one document; doing it again in six months becomes its own
  entry. The timeline gets distinct occasions, not one mutated row.
- **The activity is snapshot onto the entry, not referenced by id.** Editing the
  library later can never rewrite what someone actually did.

`countByCategory()` already returns completed-count-per-category — the seed of a
Memories view — but no such screen is built here.

Registered in `USER_SUBCOLLECTIONS` as `growthWheel`, so it's swept on account
deletion (asserted in test).

## 7. Remaining Date Night technical debt

1. **`components/DateNightQuestSetup.tsx` still exists and is still imported** by
   `app/grow-together-category.tsx:23`, which builds a challenge with
   `growActivity: "datenight"`, `dateNightFrequency`, `dateNightBudget`,
   `dateNightStyle`. It is a couple feature that survived Phase 2.
   **It appears unreachable**: `GROW_CATEGORIES` in the Grow tab has only three
   entries (Relationships, Faith, Health) and all three use `route`, so the
   `/grow-together-category` branch is never taken. Orphaned, but still compiled
   into the bundle.
2. **`datenight` is still a live entry in `lib/growTogetherCategories.ts`**
   (lines 65, 84, 120) — `"Date Night Quest" … "Intentional time together, on
   repeat."`
3. **Stale comment** at `lib/growTogetherCategories.ts:148-150` referencing
   `app/date-wheel.tsx`, a file that no longer exists. Comment only, no dead
   route (verified: 0 dead route links repo-wide).
4. `dateNight`-shaped fields remain in `lib/activityTracker.ts`,
   `lib/homeHero.ts` (`dateNightsCount`, already passed `null` from Home with the
   comment "date features deleted in Phase 2"), `lib/accountabilityEngine.ts`,
   `lib/activeJourneys.ts`, `lib/notificationService.ts`, `components/GoalWizard.tsx`.

None of this is touched by Phase 4G — the Growth Wheel shares no code with it.
Clearing items 1–2 means editing the grow-together/challenge system, which is a
broader change than this phase.

**Also noted, unrelated to Date Night:** the Grow tab still reads *"Build a
stronger relationship, one step at a time"* under the page title, and the
`grow_together` challenge system underneath it is couple-shaped throughout.

---

## Files

**New**
- `constants/growthWheelContent.ts` — 12 categories, 96 activities, filter options
- `lib/growthWheel.ts` — filtering, landing, repeat avoidance, entry shape (pure)
- `components/SpinWheel.tsx` — the wheel, extracted from the Us+ original
- `context/GrowthWheelContext.tsx` — Firestore + local-first persistence
- `app/growth-wheel.tsx` — the screen
- `__tests__/growthWheel.test.ts` — 45 tests

**Modified**
- `app/(tabs)/goals.tsx` — Growth Wheel entry card at the top of Grow
- `app/_layout.tsx` — `GrowthWheelProvider`
- `constants/userSubcollections.ts` — `growthWheel`

## Verification

- `tsc --noEmit` — clean apart from the pre-existing `lib/firebase.ts:5` error
- `jest` — **438 passing**, 12 failing (all pre-existing `fitnessBattles`)
- `expo export --platform ios` — succeeds, 7.45 MB (was 7.38 MB)
- 0 dead route links repo-wide; `/growth-wheel` resolves

## Not built (deliberately)

No AI, no recommendations, no scoring. No Memories timeline screen — only the
data shape that will support one. No changes to navigation, Home, or the
existing journey/challenge system.

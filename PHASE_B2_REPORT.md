# Becoming+ — Phase B2 Report

**The Today screen.** RECEIVE → CHOOSE → BECOME → LIVE, as one guided flow.

No navigation restructure. No REFLECT. No RECALIBRATE. Nothing deleted.

---

## 1. Files

**Added — 4:**

| File | Lines | What it is |
|---|---|---|
| `lib/todayFlow.ts` | 143 | The state machine. Pure — no React, no Firestore, no clock of its own |
| `context/TodayContext.tsx` | 118 | Persistence: local-first AsyncStorage, then Firestore |
| `app/today.tsx` | 355 | The screen — four steps and the quiet state |
| `__tests__/todayFlow.test.ts` | 186 | 26 tests |

**Modified — 3, all insertions, nothing removed:**

| File | Change |
|---|---|
| `app/_layout.tsx` | +2 lines — import and mount `TodayProvider` |
| `constants/userSubcollections.ts` | +1 line — `"todayFlow"`, so account deletion sweeps it |
| `app/(tabs)/index.tsx` | +26 lines — one entry row above the carousel (see §6) |

**Deleted: nothing.**

---

## 2. The flow

One screen, one step at a time, one CTA per step. A 260 ms crossfade between
steps so it reads as a single screen rather than four.

| Step | Content | CTA |
|---|---|---|
| **RECEIVE** | `Good morning, {Name}` · today's Proverbs chapter · scripture in its own card with translation credit · the takeaway · one practical thing to carry | **Carry this with me** |
| **CHOOSE** | *What matters today?* / *Choose the three things that would make today meaningful.* · three underlined fields, numbered | **Set My 3** (disabled until all three) |
| **BECOME** | *Today's Becoming Action* · the area in its own tint, small · the action, large · the `why`, quiet | **I'll do it** |
| **LIVE** | TODAY · Scripture reference · My 3 · Becoming Action · *You know what matters today.* | **GO LIVE IT** |
| **(living)** | The same summary, calm. *"Go and live it. This will be here tomorrow."* | none |

Wayfinding is four small dots. No streaks, no XP, no confetti, no percentages,
no counters, no competing cards.

**The greeting is time-aware** (`Good morning` / `afternoon` / `evening`) rather
than fixed to "Good morning" — someone opening at 3pm shouldn't be told
otherwise. It reuses the same `greetingForHour` shape Home already uses.

---

## 3. Everything is reused

This screen owns **no content**. It sequences systems that already existed:

| Step | Reads from |
|---|---|
| RECEIVE | `lib/proverbOfTheDay.ts`, `constants/proverbs.ts`, `constants/bibleTranslations.ts` — unchanged |
| CHOOSE | `lib/myThree.ts` + `MyThreeContext` — writes to the **existing** `dailyPriorities` document, so `/my-three` still sees it |
| BECOME | `lib/becomingActions.ts` + the Phase B2A library — unchanged |
| Focus area | `migrateGrowthAreas()` from Phase B1 — its first real consumer |
| Everything | `useTheme`, `FullThemeColors`, `LinearGradient`, `lib/haptics`, `lib/devClock`, `lib/dailyCycle` |

Scripture and Before+ commentary stay visually separate, matching `app/proverb.tsx`.

**Focus area, until RECALIBRATE exists:** the growth areas chosen at onboarding,
translated through B1's migration and rotated by day so a multi-area user isn't
handed the same area every morning. When B4 lands, the weekly choice replaces
this with a one-line change.

---

## 4. State and resume

One document per local day at **`users/{accountId}/todayFlow/{YYYY-MM-DD}`**.

```ts
{ date, step, scriptureId?, scriptureRef?, actionId?, actionArea?, startedAt?, livedAt? }
```

- **Resume** — closing and reopening lands on the step you left, not the start.
- **After GO LIVE IT** — reopening shows the quiet summary. It never restarts.
- **Daily reset is not an operation.** State is keyed by local date, so a new day
  simply has no document and `hydrate` returns a fresh one. Yesterday is left
  exactly where it is — no timer, no cleanup job, no delete. A test asserts
  yesterday's object is never mutated.
- Local-first, so reopening resumes without a flash of the first screen.

**Two decisions that prevent real bugs:**

1. **The action is drawn once**, the moment BECOME is first shown, and persisted
   immediately. Drawing during render would hand the user a different action on
   every re-render; drawing on the CTA would let them reroll by leaving and
   coming back. `withAction` refuses to replace an existing action — asserted.
2. **My 3 set on `/my-three` skips CHOOSE.** That screen still works, and asking
   someone to retype three things they'd already entered would be a bug, not a
   flow. `syncedWithMyThree` only ever moves forward, only from `choose`.

---

## 5. Nothing was deleted

- Zero files deleted. Zero lines removed from any existing file.
- `/my-three`, `/proverb`, `/growth-wheel`, the Home carousel, all five tabs, and
  every other screen work exactly as before.
- No existing Firestore collection is read differently or written differently.
  `todayFlow` is a new sibling collection; `dailyPriorities` is written through
  the existing `saveDay`.
- No schema migration. `migrateGrowthAreas` runs on read and rewrites nothing.
- `todayFlow` registered in `USER_SUBCOLLECTIONS` so it is swept on account
  deletion (asserted in test).
- Covered by the existing `users/{accountId}/**` rule — no `firestore.rules`
  change needed.

---

## 6. The one thing to flag

**`app/(tabs)/index.tsx` gained a 26-line entry row.** Navigation is not
restructured until B5, so `/today` would otherwise have been unreachable and
impossible to try on a device. Rather than that, one row sits above the priority
carousel: an icon, "Today", one line of supporting text.

It is the smallest change that makes the flow usable, it is commented as
temporary, and it is expected to be deleted when Today becomes a tab in B5.
Nothing else in that 2,800-line file was touched.

---

## 7. Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | Clean apart from the pre-existing `lib/firebase.ts:5` error |
| `jest` | **694 passing** (26 new), 12 failing — all `fitnessBattles`, pre-existing since before Phase 1 |
| `expo export --platform ios` | Succeeds — **7.81 MB** (was 7.69) |
| Files deleted | **0** |
| Lines removed from existing files | **0** |

**Verified by test:** step order, one-at-a-time advance, never past `living`,
resume at every step, the quiet state persisting, the daily reset producing a
fresh day, yesterday never mutated, scripture snapshotting, the action never
being replaced, `livedAt` stamped once, My 3 sync only moving forward, the
subcollection registration, no partner/streak/score field in the stored shape,
and every function being pure.

**Not verified by me — needs a device pass:** the actual rendering (spacing,
dark/light, keyboard behaviour on CHOOSE), the crossfade, and Firestore
round-tripping on a real account. I can't run the app, so this is verified
structurally rather than by observation.

---

## 8. Not built

No REFLECT, no RECALIBRATE, no navigation change, no Home redesign, no changes
to the Growth Wheel, Challenges, or any existing feature.

**Stopping here for approval before B3.**

# Before+ — Phase 4A Report

**The Before+ Home screen, built as an evolution of the Us+ Home rather than a
replacement.** Same card system, spacing, shadows, typography, animations and
carousel — new content and purpose.

---

## 1. Existing Us+ Home components reused

Everything structural was kept. `app/(tabs)/index.tsx` was edited in place, not
rewritten.

| Reused | Notes |
|---|---|
| `PriorityCard` | Untouched. Entry stagger, "ready" shimmer, completion badge animation, press scale, fixed footprint. |
| `DailyCard` queue model | `defaultPriority` / `isAvailable` / `isCompletedToday` / `canMoveToBack` / `render(i)`. New cards are just new entries. |
| Priority carousel + grid | `PRIORITY_COLS`, `PRIORITY_CARD_WIDTH/HEIGHT`, headroom, expand/collapse ("See All"). |
| `useSharedPriorityOrder` | The completion-order log that sinks finished cards behind unfinished ones. |
| `ActiveJourneyCard` + action sheet | Gratitude / Fitness journeys keep their existing cards. |
| `HomeHero` | Kept. |
| `InspirationCard` | Kept. |
| `SoloCheckInModal` | Now the only check-in modal. |
| Header shell, bell, `NotificationBadge`, section stagger (`slideIn`), `HomeLayout`, `PRIORITY_ACCENT`, `makeStyles` | All kept. |

---

## 2. What changed

**Header** — same row, same height. The greeting now occupies the space the
couple photos used: `Good morning, {firstName}` (time-based, from the existing
`devNow()` clock) plus one quiet rotating line, day-indexed so it's stable while
you're reading it:

> Keep becoming who you're called to be. · Small choices today shape who you
> become tomorrow. · Prepare today for the marriage you hope to build someday. · …

**Settings access — this was broken.** Settings was only reachable by tapping the
couple photo row, which is gated on `mode === "paired"` and therefore hasn't
rendered since Phase 1. **There was no way into Settings from Home at all.** A
settings button now sits beside the bell.

**Priority cards** — the section already read "TODAY'S PRIORITIES"; the card set
is now:

| Card | Supporting text | Priority |
|---|---|---|
| Daily Check-In | "How are you showing up today?" | 100 |
| Weekly Reflection *(when due)* | "Take a moment to look back and grow." | 150 |
| Monthly Growth Check *(when due)* | "Look at how you've grown this month." | 160 |
| Daily Devotional | "Strengthen your faith and perspective." | 200 or 600 |
| Know Yourself | "Understand yourself before building a life with someone else." | 300 |
| Marriage Prep | *current area* | 400 |
| Growth Challenge | "One intentional action to grow today." | 500 |

**Faith preference behaviour** (deliberately simple, no recommendation engine):

- `yes` → priority 200, directly behind the check-in
- `sometimes` → priority 600, present but behind the preparation cards
- `no` → `isAvailable: false`, not a Home priority card at all

**Marriage Prep status line** is built to carry a real `Category · Lesson`. Until
the curriculum exists it names the first area the user actually chose during
onboarding ("Start with Communication") — it does not invent a lesson title.

**Your Journey** — one compact card below the carousel, same shell/radius/shadow:

```
YOUR JOURNEY
   3            12           4
Focus Areas  Days Active  Challenges
```

All three are real: focus areas from onboarding `growthAreas`, days active from
`streak.history` (the per-day activity log), challenges from
`completedChallenges`. **No lesson count** (no curriculum) and **no readiness
percentage** (no assessment). Showing less beat inventing either.

**Weekly / Monthly scheduling** — new `lib/reflectionSchedule.ts`: pure ISO-week
and month keys plus due checks, with persistence split into
`reflectionScheduleStore.ts` so the maths is testable without a React Native
environment. "Due" means this period's reflection hasn't been done, so a new user
is due immediately — an invitation, not an overdue task.

---

## 3. What was removed

- **Couple profile photo row** (`CheckInAvatarRow`) — the Home screen's couple identity.
- **`CoupleCheckInModal`** — shared daily question, partner mood, "need a little extra love". The `appMode === "solo" ? … : …` ternary around the check-in modal is gone; only the solo modal remains.
- **Shared Calendar card**, and the dead `weekly_connection` / `play` card types.
- **Couple encouragement copy** — "You're building something great together", "Keep choosing each other" → solo equivalents.
- Old `"Today's Devotional"` naming → **"Daily Devotional"** per the brief.

Nothing was removed merely for having once contained couple content:
`PriorityCard`, the carousel, `ActiveJourneyCard`, `HomeHero`, `InspirationCard`
and the whole style sheet were repurposed rather than replaced.

---

## 4. Placeholder destinations created

A shared `components/PreparationScreen.tsx` renders all four, using the app's own
theme, card radius, shadows and typography. **None says "Coming Soon"** — each
states what the area is for, what working through it involves, and gives a real
action where one exists.

| Route | Real action it offers |
|---|---|
| `app/know-yourself.tsx` | "About You" (the working self-knowledge screens) + write a reflection |
| `app/marriage-prep.tsx` | Lists the 9 real marriage-prep topics from `constants/marriagePrepTopics`; links to growth areas |
| `app/weekly-reflection.tsx` | Write this week's reflection |
| `app/monthly-growth-check.tsx` | Write this month's reflection |

---

## 5. Verification

| Check | Result |
|---|---|
| Home loads for an authenticated onboarded user | ✅ typechecks + bundles; no unguarded reads |
| `firstName` appears | ✅ via `userDisplayName(user)` (firstName → name → "You") |
| Greeting works | ✅ morning/afternoon/evening off the existing `devNow()` clock |
| `faithPreference` affects devotional | ✅ 3 behaviours, 3 tests |
| Priority carousel works | ✅ unchanged component and layout |
| Completed cards move behind unfinished | ✅ `isDone` + `useSharedPriorityOrder` unchanged; 3 tests |
| Weekly Reflection appears when due | ✅ 3 tests |
| Monthly Growth Check appears when due | ✅ 3 tests |
| No priority waits for another user | ✅ no card reads a partner value |
| No partner/couple language on Home | ✅ grep of JSX text returns nothing |
| Settings access works | ✅ **restored** — it was broken (§2) |
| Home survives restart | ✅ state from AsyncStorage + Firestore as before |
| TypeScript / build | ✅ clean apart from the pre-existing `firebase.ts` typing error; bundles at 7.42 MB |

Tests: **210 passing** (16 new in `homePriorities.test.ts`), 12 failing — all
`fitnessBattles`, pre-existing since before Phase 1.

**Not verified by me:** the on-device run. Header proportions and the Your
Journey card's rhythm against the carousel are the kind of thing only a real
screen confirms.

---

## 6. Navigation

Unchanged, as instructed: **Home · Grow · Challenges**. No dead links — a full
route-link audit across `app/`, `components/`, `context/`, `lib/`, `constants/`
returns zero.

**One thing to note rather than fix here:** the tab bar is three tabs in a
capsule sized for five. It isn't broken, but Home now points at Know Yourself and
Marriage Prep as first-class destinations that have no tab. That's the Phase 4B/
navigation conversation, so I've left it alone.

---

## 7. Old Home functionality still needing conversion

1. **`HomeHero`** still selects from `lib/homeHero.ts`, whose config carries
   couple-era variants (`daysTogether`, `marriedYears`, `isAnniversaryToday`).
   Phase 2 hard-nulled those inputs so they never fire, but the hero's copy has
   not been rewritten for a solo user — it's the largest remaining piece of
   couple-era content on Home.
2. **`InspirationCard`** draws from `constants/InspirationContent.ts`, still the
   biggest couple-voiced corpus in the app (~326 hits). Flagged since Phase 2.
3. **Daily Check-In content** — `SoloCheckInModal` works, but its mood/focus
   options are generic wellbeing rather than the "how are you showing up" self-
   awareness check-in this card is eventually meant to open.
4. **Growth Challenge** routes to the Challenges tab, which still carries the
   Us+ wizard's stakes/wager framing. It is solo-safe (Phase 2 removed opponents,
   winners and shared proof) but not yet *designed* as a personal growth challenge.
5. **`streak.history` as "Days Active"** counts days with any streak-eligible
   activity. Honest, but it will drift from "days you did Before+ work" once the
   curriculum lands and deserves its own counter then.
6. **Gratitude / Fitness journey cards** remain from Us+. Both are solo and
   working; neither is yet framed as Before+ preparation.

---

## 8. Not built (as instructed)

No curriculum, no readiness assessment or percentage, no recommendations, no AI,
no compatibility, no partner functionality, no new achievement system, no
navigation redesign.

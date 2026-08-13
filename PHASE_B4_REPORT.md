# Becoming+ — Phase B4 Report

**RECALIBRATE.** The weekly zoom-out, and the close of the behavioural loop.

RECEIVE → CHOOSE → BECOME → LIVE → REFLECT → **RECALIBRATE**

No navigation change. No GROW tab. No ME history. Nothing deleted.

---

## 1. Files

**Added — 5:**

| File | Lines | What it is |
|---|---|---|
| `lib/growthAttention.ts` | 275 | Where attention has been. Pure. Bands, not scores |
| `lib/recalibration.ts` | 103 | The weekly record, due check, current focus. Pure |
| `context/RecalibrateContext.tsx` | 84 | One document per ISO week, local-first |
| `components/GrowthWheelChart.tsx` | 137 | The wheel — a radial picture, not a spinner |
| `app/recalibrate.tsx` | 268 | The four steps |
| `__tests__/recalibrate.test.ts` | 300 | 39 tests |

**Modified — 5, all additive:**

| File | Change |
|---|---|
| `lib/todayFlow.ts` | The requested copy change only |
| `context/TodayContext.tsx` | Exposes `days` (the history the wheel reads) |
| `app/_layout.tsx` | +2 lines — mount `RecalibrateProvider` |
| `constants/userSubcollections.ts` | +1 line — `"recalibrations"` |
| `app/today.tsx` | The quiet weekly prompt, and the weekly focus now steering actions |

**Deleted: nothing.** The original Growth Wheel — `app/growth-wheel.tsx`,
`components/SpinWheel.tsx`, `context/GrowthWheelContext.tsx`,
`lib/growthWheel.ts`, `constants/growthWheelContent.ts` — is **byte-for-byte
untouched** and still fully reachable from the Grow tab.

---

## 2. Copy change

> ~~"Where could you have been better?"~~ → **"Where can you grow?"**

---

## 3. The flow

**The prompt.** In Today's quiet state, below Reflect, separated by a hairline:

> **Time to recalibrate.**
> Take a minute to look at who you're becoming.
> → View My Growth Wheel

No modal, no interruption, no timer. It is due when the current ISO week has no
recalibration, and it simply isn't there once done.

**Step 1 — the wheel.** *"Who are you becoming?"* Twelve wedges, each drawn from
the centre outward to its attention band. Then
*"This isn't a score. It's a picture of where your attention has been."* and up to
three observations.

**Step 2 — notice.** *"What stands out to you?"* All twelve areas in a grid, each
with its icon and its band word ("Quiet", "Some", "Steady"). Tap one. Below:
*"Friendship has been the quietest — but this is your call."* — offered, never
preselected.

**Step 3 — recalibrate.** `THIS WEEK` / **Family** / *"Be more intentional here."*
/ the area's own question / *"Your Becoming Actions will lean this way this week —
not every day, just more often."* CTA: **Focus Here This Week**.

**Step 4 — close.** `RECALIBRATED` / *"You don't have to change everything. Just
keep becoming."* / **Done** → back to Today.

---

## 4. Not a spinner, and not a score

**Not a spinner.** `GrowthWheelChart` is a new component with no rotation, no
animation, no randomness, and no `spin` anything. `SpinWheel.tsx` is untouched
and still serves the old screen.

**Not a score — enforced, not merely intended:**

- A test requires that **no exported function** of either new lib is named
  anything matching `score|grade|rank|percent|rating|streak|xp`.
- Areas are described in words — Quiet · A little · Some · Steady — and a test
  asserts no band label contains a digit.
- The snapshot carries **no** `total`, `average`, `percent`, `max` or `rank`, and
  returns areas in the canonical vocabulary order, **never sorted by weight**, so
  the wheel cannot render as a league table.
- Nothing on the drawing carries a value: no axis, no tick, no gridline, no
  number.

Raw weights are stored on the record so a future ME view can redraw exactly what
the user saw, even if banding thresholds are tuned. They are never rendered.

---

## 5. What counts as attention — and what deliberately doesn't

| Signal | Weight |
|---|---|
| Becoming Action **completed** in an area | 3 |
| Becoming Action **given** in an area | 1 |
| Area **chosen** as a weekly focus | 2 |

Over a 28-day window.

**My 3 priorities are NOT attributed to any area, on purpose.** "Clean the
kitchen" belongs to no area, and keyword-matching free text into one would be
inventing a fact about someone's life and showing it back to them as truth. My 3
and reflections count as **engagement** — how many days this person showed up —
which softens observations for a new user, never as area attention. A test
asserts five days of My 3 activity moves no area off zero, and that no function
in the module is named `keyword|classify|guess|infer|match`.

Your brief listed My 3 as a context source, so flagging this as a deliberate
departure. If you want it attributed, the honest route is letting the user tag a
priority themselves — that's a real feature, not an inference.

---

## 6. Observations — awareness, not shame

Five kinds, at most three shown, gentlest first:

| Kind | Example |
|---|---|
| `early` | "This is early days. The picture gets more useful the longer you keep showing up." |
| `steady` | "Your attention to Faith has been consistent lately." |
| `concentrated` | "Most of your attention has gone to Work." |
| `said_not_lived` | "You chose Family as a focus before. It's been quiet since." |
| `quiet` | "Friendship hasn't had much of your attention lately." |

**Week one says nothing about patterns.** Below five active days the snapshot is
not `meaningful` and only the `early` line is returned — inventing a pattern from
two days would be both wrong and discouraging. This is the mechanism behind
"the wheel becomes more meaningful over time".

A test runs several histories through and asserts no observation ever contains
"you should", "you need to", "you must", "failed", "neglect", "poor", "worst",
"you're not", or "try harder". None of them tells the user what to do — that's
what Step 2 is for.

---

## 7. Faith

With `faithPreference: "no"`, **Faith is absent from the wheel entirely** — 11
wedges, not 12 with an empty one. It's the same treatment the original Growth
Wheel used, and it means no Faith activity is ever fabricated. A test asserts
that even a stored Faith action produces no Faith area for such a user.

With faith on, Faith is one area among twelve, as briefed.

---

## 8. The loop is closed

`app/today.tsx` now asks `currentFocus(history)` first, and falls back to the
onboarding growth areas only before the first recalibration. The focus
**weights** the draw (5 entries vs 1) rather than filtering it — a test fires 400
draws and asserts focus-area actions come up clearly more often but never
exclusively.

A focus stays in force until deliberately replaced, rather than expiring at
midnight on Sunday.

---

## 9. Data

`users/{accountId}/recalibrations/{YYYY-Www}`

```ts
{ weekKey, recalibratedAt, focusArea, attention, activeDays, observations }
```

**Weeks cannot collide**, so saving this week cannot overwrite last week — the
same mechanism that makes the daily reset free. A test asserts two different
weeks produce different keys, and that history sorts newest-first ready for ME.

Registered in `USER_SUBCOLLECTIONS`; covered by the existing
`users/{accountId}/**` owner rule, so no `firestore.rules` change.

---

## 10. Nothing was deleted

- Zero files deleted, zero fields removed or renamed.
- The **old Growth Wheel is fully intact** and still works from the Grow tab.
- No Before+/couples code touched.
- `TodayContext` gained a `days` field; nothing was changed about how days are
  read or written.
- No migration — a user with no recalibrations simply has none.

---

## 11. Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | Clean apart from the pre-existing `lib/firebase.ts:5` error |
| `jest` | **770 passing** (+39), 12 failing — all `fitnessBattles`, pre-existing since before Phase 1 |
| `expo export --platform ios` | Succeeds — 7.85 MB (was 7.81) |
| Files deleted | **0** |

**Not verified by me — the device pass matters most here:** the SVG wheel at
real sizes, whether 12 labels around a 320pt circle stay legible (especially
"Future Marriage"), the three-column grid on small screens, and dark mode on the
wedge opacities.

---

## 12. Not built

No navigation change, no GROW tab, no ME history, no removal of the old Growth
Wheel, no removal of Before+/couples code, no reminder or notification.

**Stopping here for device testing before B5.**

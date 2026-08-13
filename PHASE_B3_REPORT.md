# Becoming+ — Phase B3 Report

**REFLECT.** Three steps, entered by choice, about sixty seconds.

No RECALIBRATE. No navigation change. No other screen touched. Nothing deleted.

---

## 1. Files

**Modified — 3. Added — 0.**

| File | Change |
|---|---|
| `lib/todayFlow.ts` | Three new steps, `DayReflection`, the three questions, seven transition/save functions |
| `app/today.tsx` | The requested copy change, the Reflect CTA, and three new faces |
| `__tests__/todayFlow.test.ts` | +24 tests (60 total in this file) |

REFLECT lives **inside** `/today` rather than as a new route — the day is one
record and one screen, and adding a route would have been a navigation change.

---

## 2. The copy change

> ~~"Go and live it. This will be here tomorrow."~~
> **"Go live it. Come back tonight to reflect."**

---

## 3. The flow

```
living  ──[Reflect on today]──▶  reflect_review  ──▶  reflect_write  ──▶  complete
```

**Entered by choice, never by a timer.** `advance()` stops at `living` and has no
path into reflection; only `startReflection()` gets there, and it only fires from
the CTA. `canReflect()` is true in exactly one step. There is no clock check
anywhere in the phase — a test walks `advance()` eight times and asserts it is
still sitting in `living`.

**Step 1 — "How did today go?"**
My 3 with their real completion states, and the Becoming Action with its own.
The scripture line is hidden here — the review is about how the day went, not
what started it. Rows stay tappable, so someone who didn't tick anything during
the day can record it now. CTA: **Reflect on today**.

**Step 2 — the three questions, one screen.**
Grateful · Where could you have been better · Where did you see God.
Multiline, capped at 280 characters, placeholders that lower the stakes
("One thing is enough", "No need to be hard on yourself"). CTA: **Finish My Day**.

**Complete.**
`TODAY IS COMPLETE` / *"You showed up. Tomorrow is another opportunity to
become."* / the day's scripture reference. CTA: **Done**.

Back from the questions returns to the review rather than leaving the screen —
losing typed answers to a mis-tap would be the worst possible moment for it.

---

## 4. No grading, structurally

The brief was emphatic, so this is enforced rather than merely intended:

- **No function exists that could compute a score.** A test enumerates every
  export of `lib/todayFlow.ts` and fails on any name matching
  `score|grade|rating|percent|streak|xp|points`.
- **No such field is stored** — asserted across both the day and the reflection.
- **No confetti, no XP, no streak, no percentage, no "2 of 3".** The closing
  moment is one label, two lines, and a reference.
- The questions are asserted to be questions, and never to contain "score",
  "rate", "how well", "grade", or "out of".

---

## 5. Data

Reflection is stored **alongside** the morning on the same document,
`users/{accountId}/todayFlow/{YYYY-MM-DD}`:

```ts
reflection?: { grateful?, better?, sawGod?, completedAt }
```

A test constructs a full day — scripture → action → completion → reflection —
and asserts that saving the evening leaves `scriptureId`, `scriptureRef`,
`actionId`, `actionArea`, `actionCompleted`, `startedAt` and `livedAt`
**byte-identical**. `withReflection` only ever adds.

My 3 completion continues to live in the existing `dailyPriorities` document via
`myThree.withToggled` — unchanged, and still visible to `/my-three`.

Together those two documents are the "one Becoming+ day" the brief describes, and
they are already sufficient for the ME history later.

**Answers are trimmed, empty ones omitted rather than stored as `""`, and capped
at 280 characters.** None of the three is required — a blank reflection still
closes the day, because a required text field at 10pm is friction, not
reflection. `hasWrittenReflection()` distinguishes the two for later.

---

## 6. One judgement call to flag

**"Where did you see God today?" is hidden when `faithPreference` is `"no"`.**

The brief listed all three questions unconditionally. Asking that question of
someone who explicitly said they don't want faith content would contradict the
preference they already gave, and it's the same gating the Becoming Action
library and the Home devotional already use. Faith-on users see three questions;
faith-off users see two. Say the word if you'd rather it always appear.

---

## 7. Nothing was deleted

- Zero files deleted. Zero existing fields removed or renamed.
- `reflection` is a new optional field — no migration, and a day saved before B3
  loads unchanged.
- `TodayStep` gained three values; the four existing ones are untouched, so any
  in-flight day resumes exactly where it was.
- `/my-three`, `/proverb`, the Home carousel, all five tabs and every other
  screen are unchanged.
- No Firestore collection added, and no rules change (still covered by the
  existing `users/{accountId}/**` owner rule).

---

## 8. Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | Clean apart from the pre-existing `lib/firebase.ts:5` error |
| `jest` | **731 passing** (+24), 12 failing — all `fitnessBattles`, pre-existing since before Phase 1 |
| `expo export --platform ios` | Succeeds |
| Files deleted | **0** |

**Known limitation, not a bug:** answers live in component state until *Finish My
Day*. Leaving `/today` mid-typing and returning loses what was typed — the step
is remembered, the draft isn't. For a sixty-second screen that seemed the right
trade against persisting keystrokes; worth revisiting if it bites on device.

**Not verified by me:** the device pass — the one-screen layout with three
multiline fields and the keyboard up is the thing most worth looking at.

---

## 9. Not built

No RECALIBRATE, no Growth Wheel change, no navigation change, no ME history, no
reminder or notification to reflect.

**Stopping here for approval before B4.**

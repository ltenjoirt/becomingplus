# Becoming+ — Phase B2A Report

**The Becoming Action library.** 161 actions, balanced across all twelve areas.

Content only. No Today screen, no UI, no navigation change.

---

## 1. Files

**Added — 3:**

| File | Lines | What it is |
|---|---|---|
| `constants/becomingActions.ts` | 483 | 161 actions, plus derived indexes |
| `lib/becomingActions.ts` | 116 | Pure selection: faith gating, no-repeat, focus weighting |
| `__tests__/becomingActions.test.ts` | 320 | 49 tests |

**Modified: none. Deleted: none.**

---

## 2. Balance

| Area | Total | Reused | New | | Area | Total | Reused | New |
|---|---|---|---|---|---|---|---|---|
| Faith | 13 | 6 | 7 | | Work | 13 | 0 | **13** |
| Character | 13 | 5 | 8 | | Learning | 15 | 14 | 1 |
| Family | 13 | 1 | **12** | | Finances | 13 | 5 | 8 |
| Friendship | 13 | 3 | **10** | | Relationships | 13 | 5 | 8 |
| Health | 15 | 14 | 1 | | Future Marriage | 14 | 0 | **14** |
| Discipline | 13 | 4 | **9** | | Purpose | 13 | 6 | 7 |

**161 total — 63 reused from the Growth Wheel, 98 newly written.**

Every area sits in a 13–15 band. Nothing dominates, and the five gaps B1 found
(Discipline 0, Work 0, Future Marriage 0, Family 1, Friendship 3) are closed.

---

## 3. Reuse: what happened to the Growth Wheel's 96 activities

**63 were reused.** Each carries `fromWheel` with the original activity id —
provenance, asserted by test, so the link can never silently break.

They were **reclassified, not rewritten**: B1's tag maps decided the area, and
the text was re-voiced from an activity ("Take a walk and pray out loud") into a
today-sized action with a `why`. The idea is preserved; the framing is now daily.

**15 were re-homed** away from where B1's category map alone would have put them,
because the activity's own text belongs elsewhere. Each exception is listed
explicitly in the test so drift is impossible:

| Activity | Wheel category → | Re-homed to | Why |
|---|---|---|---|
| `new_route`, `rest_phone_off`, `mon_no_spend`, `hea_water` | character / health / finances | **Discipline** | All four are self-control exercises wearing another subject |
| `cou_hard_convo`, `cou_stranger` | character | **Relationships** | Courage aimed at another person |
| `cou_first` | character | **Friendship** | Explicitly about reaching out |
| `serve_letter` | purpose | **Relationships** | Encouraging a specific person |
| `cre_letter_future`, `adv_new_neighborhood`, `adv_sunrise` | learning / purpose | **Purpose** | Stewarding this season |
| `new_genre`, `new_recipe_hard`, `new_instrument` | character | **Learning** | All three are skill acquisition |

**33 were NOT reused, and none were deleted.** They remain in
`constants/growthWheelContent.ts`, untouched, as the weekend activity library:
day trips, restaurant meals, half-day volunteering, museum visits, hikes. Good
activities; poor daily actions. A test asserts the wheel still holds all 96.

---

## 4. The five writing rules, enforced by test

1. **Specific, never generic.** No "be more", "be better", "try to be", "work on
   yourself". No action opens "Be more/less X" — a state can't be completed.
2. **Doable today**, without a booking or a free Saturday.
3. **Free.** No action asks the user to buy, pay for, or spend. The two that name
   spending point at *not* doing it ("Wait twenty-four hours before buying…",
   "identify one purchase you didn't need").
4. **Outside the app.** No action mentions tapping, logging, marking complete, or
   any screen. Asserted across both `action` and `why`.
5. **Character over engagement.** Every action carries a `why`.

---

## 5. Faith

`faithExplicit` marks the 27 actions (17%) that presuppose Christian practice —
prayer, Scripture, church, worship, confession. A test asserts **every** action
mentioning those is flagged, and that flagged actions stay under 20% of the
library.

The distinction the brief asked for is structural: **the worldview shapes the
`why`, not the doing.** "Do a job properly that nobody will inspect" is shaped by
a Christian view of work and integrity, requires no religious practice, and is
given to everyone.

With faith off, **131 actions remain** and eleven of the twelve areas still hold
a full week. Faith is the one area that collapses — correctly — so
`selectableAreas(false)` drops it rather than offering a focus that would hand
the user almost nothing.

Faith is deliberately broader than Bible reading: only 2 of its 13 actions are
chapter-or-verse. The rest span prayer, gratitude, silence, generosity,
forgiveness, worship, confession, obedience, fasting, and intercession.

---

## 6. Two areas the brief was specific about

**Future Marriage never tells the user to find someone.** A test bans "find
someone", "meet someone", "start dating", "put yourself out there", "while you
wait". Every one of its 14 actions points at the reader's own formation —
communication, conflict, money, selflessness, household competence, emotional
maturity, family patterns, forgiveness, integrity, expectations.

**Relationships and Future Marriage stay distinct.** Relationships is general
interpersonal skill and never says "marriage" or "spouse"; Future Marriage is
explicitly marriage-facing. Asserted both ways.

**Purpose is about using gifts in this season**, not discovering one life
calling — ask three people what you're good at, name what only this season
allows, do the thing you've been saving for when life settles down.

---

## 7. Selection (`lib/becomingActions.ts`)

Pure, in the same shape as `lib/growToday.ts`. Returns **one** action — the
BECOME step never hands out a list.

- **Faith gating** removes `faithExplicit` actions when the preference is off.
- **No-repeat memory** of 21 (three weeks) — falls back gracefully rather than
  returning null.
- **Focus weighting**, not filtering: a focus-area action is entered 5× in the
  draw. A week of nothing but Finances would be worse product than an occasional
  detour, and a hard filter would make a 13-action area repeat inside a fortnight.

No screen calls any of this yet.

---

## 8. Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | Clean apart from the pre-existing `lib/firebase.ts:5` error |
| `jest` | **668 passing** (49 new), 12 failing — all `fitnessBattles`, pre-existing since before Phase 1 |
| Files modified | **0** |
| Files deleted | **0** |
| Growth Wheel library | Unchanged, all 96 activities present (asserted) |
| User data touched | **None** — no Firestore read, write, or schema change |
| Imports by the app | **0** — nothing reaches this yet |

**Not verified by me:** nothing requiring a device. This phase adds no UI and no
I/O.

---

## 9. Deliberately not done

No Today screen. No BECOME step wiring. No changes to the Growth Wheel, Home,
navigation, onboarding, or any existing feature.

**Stopping here for approval before the Today screen.**

# Before+ — Phase 2 Report

**Removing the Us+ features that don't belong in Before+, and establishing the
product's content spine.** No UI redesign; the design system, reusable
components, and navigation shell are unchanged apart from removing destinations
that belonged to deleted features.

---

## 1. Final check — status

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | App/build checks | ✅ | `tsc --noEmit` clean (0 errors, incl. the Phase 1 `firebase.ts` one, now gone); cold `expo export` bundles **7.46 MB** (was 8.93 MB — 16% smaller) |
| 2 | Deleted routes unreachable | ✅ | Route-link audit finds **0 dead links**; grep of the shipped bundle finds 0 hits for every deleted feature |
| 3 | No screen requires another user | ✅ | No screen reads a non-null `partner`; the two Phase 1 blockers stay fixed |
| 4 | Authentication works | ✅ | Untouched — anonymous/Apple/email, create, sign in/out, delete, recover. Settings screen preserved (restored, see §5) |
| 5 | Solo features still load | ✅ | Devotional, Faith Journey, Living Your Faith, Reflection, Gratitude, Goals, Challenges, Debt Payoff, self-knowledge screens all present and typecheck |
| 6 | No leftover imports/references | ✅ | All **600** relative imports resolve; 0 unresolved |
| 7 | What was deleted | ✅ | §2 |
| 8 | What was preserved | ✅ | §4 |
| 9 | Remaining couple code | ✅ | §7 |

**Tests:** 158 passing, 12 failing — all 12 in `fitnessBattles.test.ts`, which is
**pre-existing** (it was failing before Phase 1; neither `constants/fitnessBattles.ts`
nor its test has been touched since the checkpoint — `git diff HEAD` on both is empty).
The other pre-existing failures (`weeklyConnection*`) are gone because those tests
were deleted with the feature.

**Security rules:** `firestore.rules` compiles (dry-run against the live project).
`storage.rules` updated to match.

---

## 2. Deleted

### Multiplayer & games (everything)
All 11 game screens, 25 game components, 7 game lib directories, 15 game lib
modules, `GameSessionContext`, 12 game constants files, and 10 game artwork
assets. This includes the dangling `GameArtwork` → `rock-paper-scissors.png`
reference flagged at the end of Phase 1 — resolved by deleting the file that
carried it.

*Play Together · play-game-session/setup/history · Sketch & Guess · Draw Together
· Step Showdown · Partner Quiz · Verse Duel · Bible Trivia · Chore Race/Relay ·
Connect Four · Dots & Boxes · Tic-Tac-Toe · Hangman · Most Likely To · Truth or
Dare · Photo Prompt · Finish the Sentence · Rank It*

### Couple features
| Deleted | What it was |
|---|---|
| Date Night, Date Wheel, Saved Dates, Date History, Date Itinerary, Date Preferences | Planning dates with someone you're already with |
| Shared Calendar | Two people's shared events |
| Couple Tasks / Shared Workload, chore library | Splitting housework between two people |
| Couple Memories | Shared photo history |
| Partner Profile, Pairing, Partner Notes | Direct partner surfaces |
| Us relationship dashboard (`us` tab) | The couple's identity screen |
| Us+ Score, Couple Streak, Relationship Snapshot, Relationship Streak card | Couple statistics |
| Partner workout challenges, Fitness Challenge + photo proof | Head-to-head fitness |
| Weekly Connection (+ history, recap, settings) | The couple's weekly ritual |
| Intimacy Check-In, Connection (shared question reveal) | Two-person check-ins |
| Family Night (+ saved, board) | Family activity matching between two people |
| Marriage Journey | Lessons that advanced only when BOTH partners finished |
| Saved Meals / meal planning | Shared meal planning |
| Anniversary, Timeline | Couple history |
| Partner-facing Cheat Sheet view | Reading your partner's answers |

### Contexts deleted (15)
`Calendar` · `Workload` · `PartnerNotes` · `UsScore` · `Connection` ·
`IntimacyCheckIn` · `PlannedDates` · `SavedDates` · `DatePreferences` ·
`SavedMeals` · `FamilyNight` · `WeeklyConnection` · `RelationshipSnapshot` ·
`WeeklyRules` · `GameSession`

### Navigation
Tabs went from 5 to 3: **Home · Grow · Challenges**. `workload` (Tasks) and `us`
were removed. **Nothing was invented to fill the empty slots** — the Before+
navigation is redesigned deliberately in a later phase.

### Security rules
`workloadTasks`, `choreTemplates`, `connection_entries`, `coupleMemories`,
`familyNightEvents`, `plannedDates`, `savedDates`, `savedMeals`, `coupleNotes`,
`familyNightBoards`, `marriage_lessons`, `challenges/*/verseAttempts`,
`challenges/*/workoutProofs` and the Storage `workoutProofs/**` path are now
denied outright rather than left on an ownership check nothing satisfies.
Existing documents/objects are untouched; only client access is closed.

**Scale:** 49 routes (was 73), 16 contexts (was 31), 14 test suites, bundle
7.46 MB (was 8.93 MB).

---

## 3. Core content areas — the new spine

**`constants/coreAreas.ts`** defines the nine areas as the product's vocabulary:

`faith` · `know_yourself` · `communication` · `conflict` · `money` ·
`love_intimacy` · `family_background` · `future` · `becoming`

Each carries a title, a blurb, **the question it exists to help the user answer**,
an icon, a tint from the existing palette, and a `covers` list for tagging.
`becoming` is marked as the area everything eventually rolls up into
(`BECOMING_AREA_ID`), and an `AreaTagged` type is exported so future content can
declare its area.

The Marriage Readiness profile itself is **not built** — this is the foundation
for it, as instructed. Every area is answerable by one person who isn't dating
anyone; that is the test for whether something belongs in an area at all.

**`constants/marriagePrepTopics.ts`** preserves the nine marriage-preparation
topics extracted from the deleted `marriageJourneyService`. The two-person
lesson machinery was dropped; the subject matter was kept, rewritten to address
the individual, and each topic is now tagged with its `CoreAreaId`.

---

## 4. Preserved for conversion

Everything on the keep list survives and no longer depends on a partner:

**Daily Check-In** (completes on the user's own entry) · **Devotionals** ·
**Faith Journey** · **Living Your Faith / Monthly Mission** · **Growth content
and journeys** · **Challenges** (personal stakes retained — a reward or
consequence you set for yourself still means something) · **Reflections** ·
**Goals + progress tracking** · **Streaks** · **Achievements/badges** ·
**Notifications** · **Photos/journaling** (profile photo, mission photos) ·
**Self-knowledge screens** (the six "About You" category editors) ·
**Authentication** and account deletion.

**Weekly and Monthly Check-In** are kept as *concepts*, not code: the Us+ Weekly
Connection was built entirely on two people's answers and was deleted. Nothing
is ever "due", so the Daily Check-In is never displaced. Phase 3 defines what a
solo weekly/monthly review is.

**Restored after over-deletion** (caught by the typechecker, worth recording):
`CheatSheetContext`, the Settings screen (now `app/settings.tsx` — it holds Sign
Out, Delete Account, Notifications, Appearance, Support), `custom-challenge`,
`constants/outcomePool`, `lib/cheatDateReminders`, `CalendarPickerModal` (a
generic date picker, not part of Shared Calendar), `Confetti`, and the haptics
helper (renamed `lib/playTogetherHaptics` → `lib/haptics`).

---

## 5. Language

A curated pass rewrote **57 user-visible strings across 32 files** — titles,
labels, descriptions, empty states, and JSX copy. Examples:

- "Grow Together" → "Grow" · "Continue Growing Together" → "Keep Growing"
- "Couple Streak" → "Your Streak" · "Best Together" → "Personal Best"
- "Partner Expectations" → "Marriage Expectations"
- "+100 Couple XP" → "+100 XP" · "Couple Presets" → "Presets"
- "Hold hands if you're together…" → "Settle in, and take one deep breath."
- "…so your partner can shop for you with ease" → "Keep your sizes, favorite brands, and go-to stores in one place."
- "This will remove the challenge for both you and your partner." → "This will remove the challenge."

**A grep for couple language in JSX text now returns nothing.** The remaining raw
counts (`partner` 1510, `couple` 619, `together` 720) are **not** user-visible —
see §7.

---

## 6. What was deliberately not done

No navigation redesign, no replacement tabs, no new features, no Marriage
Readiness profile, no UI redesign. The design system, typography, card styling,
animations, and theming are untouched.

---

## 7. Remaining couple-oriented code — for a later phase

1. **Dead `partner` branches (the bulk of the raw counts).** `UserContext` still
   exposes the Phase 1 shims — `partner` (always null) and `mode` (always
   `"solo"`). Guarded branches like `partner?.name ?? "Partner"` and
   `if (partner) { … }` compile and resolve to the single-user path but are
   unreachable. You asked to leave these; they remain the largest cleanup.
   List: `grep -rn "\bpartner\b" app components context`.
2. **`sendConnectionPush` is still a no-op** in `lib/accountService.ts`, called
   from unreachable branches. Delete with the shims.
3. **Content corpora still written for couples.** `constants/InspirationContent.ts`
   is the biggest; `lib/deepConversationsContent.ts`, `constants/CheckInQuestions.ts`,
   and the devotional/reflection content also address two readers. These need
   *rewriting*, not renaming — they're the main Phase 3 content job.
4. **`GrowTogetherDashboard`** still contains unreachable Date Night Quest and
   Marriage Journey branches (`isDateNight`, `isMarriageJourney` can never be
   true). Typed `any` to keep them compiling.
5. **Screens with couple framing that survived on solo merit** and want a
   rewrite: `grow-together-category` (name and framing), `relationships-category`,
   `deep-conversations` (prompts assume two people talking), `fitness`,
   `history`, `goal-setup` subtitles.
6. **Collection names still say "couple"** — `coupleMemories`, `coupleNotes` (now
   denied, so cosmetic only).
7. **Pre-existing `fitnessBattles` test failures (12)** — untouched by Phase 1 or
   Phase 2, still failing.
8. **Account id is still the generated code, not the Firebase uid** (carried from
   Phase 1; one-line change, one place).

---

## 8. Uncommitted

Phase 1 and Phase 2 are both **uncommitted** on `dev-test-couple`, on top of the
`a8e9234` checkpoint. That is now a large working tree. Worth committing before
Phase 3.

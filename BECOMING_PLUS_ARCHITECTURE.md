# Becoming+ — Proposed Restructuring Architecture

**Status:** proposal for approval. No code changed.
**Scope of this document:** inventory of what exists, what it maps to, what conflicts, and the smallest path from Before+ to Becoming+.

---

## 0. The headline

**Becoming+ is mostly already built. It is buried.**

Every stage of RECEIVE → CHOOSE → BECOME → LIVE → REFLECT → RECALIBRATE already has
working code, tested and persisted, except one: **LIVE**. That is a single new screen.

The work is not building. The work is **subtraction and sequencing** — taking six systems
that currently sit as peers in a carousel of eleven cards across five tabs, and putting them
in an order.

The largest risk to this project is not missing features. It is the ~6,100 lines of
Us+ couple-and-competition code still compiled into the bundle (`challenges.tsx`,
`index.tsx`), which pulls the product in the exact opposite direction from the brief.

---

## 1. Inventory

### 1.1 Navigation as it stands

Five tabs (`app/(tabs)/_layout.tsx`, labels in `components/BottomTabBar.tsx`):

| Tab | File | Lines | What it is today |
|---|---|---|---|
| Home | `app/(tabs)/index.tsx` | 2,831 | Greeting + a priority carousel of up to **11 cards** + journey stats |
| Journey | `app/(tabs)/journey.tsx` | 188 | Dating Toolkit door + the 9 core areas (mostly "Lessons in progress") |
| Grow | `app/(tabs)/goals.tsx` | 599 | Growth Wheel card + featured journey + 3 category doors |
| Wisdom | `app/(tabs)/wisdom.tsx` | 176 | Today's Proverbs chapter + month grid + saved counts |
| Me | `app/(tabs)/me.tsx` | 151 | 5 rows: Single Season, About You, Speak Life, Saved Wisdom, Settings |
| *(hidden)* | `app/(tabs)/challenges.tsx` | 3,284 | **1v1 competition** — arena, VS, opponents, wagers, trivia duels |

Plus **~70 stack routes** under `app/`, and **20 React contexts** all mounted globally at
launch in `app/_layout.tsx`.

### 1.2 The eleven Home cards

`app/(tabs)/index.tsx:1585–1778` — every one a peer, ordered by a numeric priority:

Daily Check-In (100) · My 3 (120) · Weekly Reflection (150) · Monthly Growth Check (160) ·
Daily Devotional (200/600) · Know Yourself (300) · Speak Life (350) · Marriage Prep (400) ·
Growth Challenge (500) · Active Journeys (550/560) · Live Your Faith (700)

This is the single clearest violation of *"One primary action should be visually obvious on
each screen."*

---

## 2. Mapping the existing app onto the loop

### RECEIVE — **exists, near-perfect fit**

| Asset | Verdict |
|---|---|
| `lib/proverbOfTheDay.ts` | **Keep as the backbone.** Chapter = local day of month; 31-day cycle. |
| `app/proverb.tsx` (192) | **Keep.** Already renders exactly *scripture → takeaway → action*, with Before+ commentary visually separated from the text. This is the brief's RECEIVE screen, already written. |
| `components/ProverbOfTheDayCard.tsx` | Keep as the Today-screen surface. |
| `constants/proverbs.ts`, `constants/bibleTranslations.ts`, `lib/bibleTextSource.ts` | Keep. |
| `lib/proverbOfTheDay.proverbPlacement()` | Keep — already honours `faithPreference`. |
| `app/devotional.tsx` (**2,111**) | **Demote to Grow.** A paged multi-card devotional is a 15-minute experience. It is not RECEIVE. |
| `app/(tabs)/wisdom.tsx`, `app/proverbs-chapter.tsx` | **Demote to Grow** as the Proverbs archive. Loses its tab. |

### CHOOSE — **exists, near-perfect fit**

| Asset | Verdict |
|---|---|
| `lib/myThree.ts` (232, pure + tested) | **Keep unchanged.** Already caps at 3, 120-char items, carry-forward with reasons, day keys, completion counts. |
| `context/MyThreeContext.tsx` | Keep. |
| `app/my-three.tsx` (481) | **Reuse as the CHOOSE step**, inlined into Today rather than a separate destination. |

`MY 3 FOR TODAY` is already the literal feature name. Nothing to design here.

### BECOME — **exists, needs narrowing**

| Asset | Verdict |
|---|---|
| `constants/growthWheelContent.ts` — **96 activities across 12 categories**, each with title, one-line detail, time/cost/location/energy bands | **This is the Becoming Action library.** It already exists and its tone is test-locked against couple/waiting language. |
| `lib/growthWheel.ts` — filtering, repeat avoidance (last 12), faith gating | **Keep the selection engine, drop the spinner framing.** |
| `constants/growTodayContent.ts` + `lib/growToday.ts` + `components/GrowTodayCard.tsx` | **Keep the delivery mechanism, narrow the content.** Currently serves six types (fact / tip / reflection / action / wisdom / faith). Becoming+ wants **only `action`**. |
| `context/GrowthWheelContext.tsx` | Keep — already persists saved/completed with a per-day key. |

**The gap:** neither library is indexed by the brief's twelve life areas, and neither is
influenced by a weekly focus choice. That link is the real BECOME work.

### LIVE — **does not exist**

The only genuinely new screen. It is small: a summary of the three things already decided
this session, one line of copy, one button.

```
Scripture received      →  from RECEIVE
My 3 for today          →  from CHOOSE
Today's Becoming Action →  from BECOME

        "You know what matters today."

              [ GO LIVE IT ]
```

No new data model — it reads state the first three steps already wrote.

### REFLECT — **exists four times over**

This is the most fragmented area in the app.

| Surface | Problem |
|---|---|
| `SoloCheckInModal` (in `index.tsx`) | Mood + focus emoji picker. Generic wellbeing, unconnected to My 3. |
| `app/reflection.tsx` + `app/reflection-session.tsx` | Still couple-worded: *"before you check in with each other"*; reads `partner`; has a **reflection streak**. |
| `app/weekly-reflection.tsx` (32) | Placeholder wrapper. |
| `app/monthly-growth-check.tsx` | Placeholder wrapper. |
| `lib/myThree.withDayFinished()` / `needsYesterdayReview()` | **Already the right primitive** — closes the day against the three priorities. |

**Proposal:** one evening flow, ~60 seconds, built on `myThree`'s day-close:
three priority checkboxes → Becoming Action done? → 2 rotating questions from a fixed set of
three (*grateful for · could have been better · saw God*). Retire the other three surfaces
into it.

### RECALIBRATE — **exists, but is a different thing wearing the same name**

This needs a decision, so it is called out plainly.

`app/growth-wheel.tsx` + `components/SpinWheel.tsx` is a **randomiser**: a physics-y pie
wheel you spin to be handed an activity. The brief's Growth Wheel is a **reflection
instrument**: a view of which life areas are getting attention, ending in *"What would you
like to focus on this week?"*

Same name, opposite purpose. Both are defensible; they cannot both be "the Growth Wheel."

What is reusable regardless: the 12 categories, the 96 activities, `countByCategory()`
(already returns completed-count-per-area — the exact input a recalibration view needs), and
the completion history.

---

## 3. What conflicts with the philosophy

Ordered by how much it costs to leave in place.

**1. The Challenges tab — 3,284 lines of 1v1 competition.**
Arena cards, VS scoreboards, opponents, wagers, "First to 10", trivia duels, reward &
consequence wheels. Reachable from Home's Growth Challenge card and two notification
handlers. This is a *couple competition* feature in a solo, calm, faith-centred app. It
contradicts the brief on at least four counts (not gamified, not a dating app, no XP, no
competing CTAs).

**2. Three competing taxonomies.** Content cannot flow into the loop until there is one.

| Source | Count | Contents |
|---|---|---|
| Brief | 12 | Faith · Character · Family · Friendship · Health · Discipline · Work · Learning · Finances · Relationships · Future Marriage · Purpose |
| `constants/coreAreas.ts` | 9 | faith · know_yourself · communication · conflict · money · love_intimacy · family_background · future · becoming |
| `constants/growthWheelContent.ts` | 12 | Solo Adventure · Try Something New · Faith · Build a Skill · Relationships · Serve · Money · Health · Rest & Reset · Courage Zone · Create · Just For Fun |

Only **Faith** and **Money/Finances** appear in all three. Onboarding already writes
`growthAreas` using the 9-area vocabulary, so any change needs a migration map.

**3. `coreAreas.ts` is marriage-terminal.** Its own header says every area *"rolls up into a
single Marriage Readiness picture"*, and the `becoming` area's question is *"What kind of
spouse am I becoming?"* Under Becoming+, marriage is one of twelve areas, not the destination
all others serve.

**4. Gamification surfaces.** `context/StreakContext.tsx`, `AnimatedStreakFlame`,
`AnimatedStreakTrophy`, `Confetti` / `ConfettiOverlay` / `UsPlusConfettiBurst`,
`constants/achievements.ts`, `app/faith-badges.tsx`, the reflection streak, and Home's
"Days Active" counter. The brief rules out streaks, badges, and XP explicitly.

**5. Sub-apps that hold users inside.** `app/fitness.tsx` + `workout-session.tsx`,
`app/debt-payoff/`, `app/love-languages.tsx` + quiz, the six `cheat-sheet-*` screens,
`app/deep-conversations*`, `app/communication-exercises*`, `app/conflict-resolution*`.
Each is a full experience that argues against *"5 minutes in Becoming+, the rest of the day
becoming."* None should be deleted; none belongs in the daily path.

**6. Couple-era residue.** 108 files reference `partner`, 87 reference `couple`, 43
reference `Us+` — including the tab bar's own comments. `app/grow-together-category.tsx`
still imports `DateNightQuestSetup`. `lib/locationService.ts` is orphaned but still
justifies an iOS location permission.

**7. Twenty global providers.** Every context — Fitness, CheatSheet, Challenges,
LivingFaith, DatingToolkit, … — mounts at launch for a user whose daily session is three
taps.

---

## 4. Proposed navigation

**Three tabs.** Five became five by accretion, and the brief says features do not
automatically earn tabs.

```
┌─────────────┬─────────────┬─────────────┐
│    TODAY    │    GROW     │     ME      │
└─────────────┴─────────────┴─────────────┘
```

### TODAY — the loop, and the only tab that changes daily

One screen, stateful by time of day. Not six screens; one screen with a morning face and an
evening face.

- **Morning (unstarted)** → one card, one button: *Begin today*.
- **In flow** → RECEIVE → CHOOSE → BECOME → LIVE, one step at a time, one CTA each.
- **After LIVE** → collapses to a quiet summary. The app gets out of the way.
- **Evening** → *Close today* → REFLECT.
- **Weekly** → RECALIBRATE surfaces once, in place, when due.

### GROW — everything deeper, browsed on purpose

Not a feed. Four sections, each a list:

| Section | Absorbs |
|---|---|
| Faith | Devotional, Proverbs archive (ex-Wisdom tab), Living Your Faith, Speak Life, Faith Journey |
| Relationships & Marriage | Dating Toolkit (9 screens), Marriage Prep, Non-Negotiables, Boundaries, Purity Plan, My Standards, Know Yourself, Love Languages |
| Life | Money & Debt, Health & Fitness, Learning, Work, Purpose, Life Skills |
| Character | Growth Wheel activity library, Single Season, monthly check |

### ME — identity and settings

My Single Season · About You · my 12 areas & current focus · history · Settings.

**Retired as tabs:** Journey (its 9 areas become Grow sections), Wisdom (folds into RECEIVE +
Grow → Faith), Challenges (decision required — see §6).

---

## 5. Phasing

Small, shippable, each independently revertible. **No phase deletes a feature** — features
move, get demoted, or get hidden behind a flag until you say otherwise.

| Phase | Work | Risk |
|---|---|---|
| **B1 · One vocabulary** | `constants/becomingAreas.ts` — the brief's 12 areas. Bidirectional maps from the 9 core areas and the 12 wheel categories. Migration for existing `growthAreas`. Tag all 96 activities and the Grow Today corpus. **No UI change.** | Low — additive |
| **B2 · Today screen** | New `app/(tabs)/today.tsx` running the four morning steps over the existing proverb / myThree / growToday code. **Build LIVE.** Home stays reachable and untouched behind it. | Medium — the core |
| **B3 · Reflect** | One 60-second evening flow on `myThree.withDayFinished`. Fold in the check-in modal, `reflection-session`, weekly, monthly. | Medium |
| **B4 · Recalibrate** | Weekly attention view over `countByCategory()` + focus selection. Focus feeds B2's Becoming Action choice — this is what closes the loop. | Medium |
| **B5 · Navigation** | 5 tabs → 3. Build Grow as the library. Retire Journey and Wisdom tabs; every route still resolves. | Medium — most visible |
| **B6 · Calm** | Remove streaks, badges, confetti, XP, "Days Active" from the primary experience. Decide Challenges (§6). | Low once B5 lands |
| **B7 · Sweep** | Couple-era residue, orphaned files, unused iOS permissions, lazy-mount the 20 providers. | Low, high hygiene |

Old Home (`index.tsx`) is not deleted until B5, and only then if Today has fully replaced it.

---

## 6. Decisions I need from you

These change what gets built, so they are not assumed.

1. **The Challenges tab (3,284 lines of 1v1 competition).** Hide it entirely / keep it as a
   hidden-but-reachable legacy route / rebuild it as a personal (non-competitive) challenge /
   delete it. *My recommendation: hide in B6, delete in a later phase once you've confirmed
   nobody is mid-challenge.*

2. **The Growth Wheel name.** The spinner and the recalibration instrument cannot share it.
   *My recommendation: RECALIBRATE becomes "Growth Wheel" (it matches your brief's language),
   and the spinner becomes "Spin for something to do" inside Grow → Character.*

3. **Three tabs or four?** Four would keep Wisdom separate, given the 31-day Proverbs system
   is a real anchor. *My recommendation: three. Proverbs is RECEIVE; its archive is a Grow
   section.*

4. **The twelve areas — yours verbatim, or reconciled?** Your list has no direct home for
   `communication`, `conflict`, `know_yourself`, or `love_intimacy`, which is where most
   existing content lives. *My recommendation: your 12 stay the user-facing vocabulary; the
   9 core areas become internal content tags mapped underneath.*

5. **Do the sub-apps (Fitness, Debt Payoff, Love Languages, Cheat Sheets) stay?** They work
   and hold real user data. *My recommendation: keep, move to Grow → Life, never surface in
   Today.*

6. **What happens to the 2,111-line Devotional?** Keep in Grow as a longer optional
   experience, or retire in favour of the 3-part Proverbs RECEIVE? *My recommendation: keep
   in Grow.*

# Becoming+ — Remaining user-facing Before+/Us+ residue

Scan of what a real user can still SEE. Nothing in this list has been changed —
it is the input for a later cleanup phase.

Ordered by how visible it is.

---

## 1. Brand — the app still calls itself Before+

| Where | What the user sees |
|---|---|
| `app/(tabs)/goals.tsx:361` | **"Before+"** logo in the Grow tab's top bar |
| `constants/onboardingContent.ts:161` | Onboarding welcome brand: **"Before+"** |
| `constants/onboardingContent.ts:165,171,176,179,195` | *"Before+ helps you understand yourself…"*, *"your Before+ journey"*, *"What brought you to Before+?"*, *"part of your Before+ journey"* |
| `app.json` | App display name, and the icon/splash assets |

**This is the single most visible item.** Every new user reads "Before+" five
times during onboarding, before they ever reach Becoming+.

---

## 2. The Grow tab is still couple-shaped

| Where | What the user sees |
|---|---|
| `app/(tabs)/goals.tsx:367` | Page subtitle: **"Build a stronger relationship, one step at a time."** |
| `app/(tabs)/goals.tsx:251` | Category card: *"Relationships — Strengthen your relationship intentionally."* |
| `app/(tabs)/goals.tsx:146, 210` | Journey fallback text: *"Keep building this together."* |
| `app/(tabs)/goals.tsx:195` | *"Workouts, steps & streaks — together."* |
| `app/(tabs)/goals.tsx:280` | `partnerName = partner?.name ?? "Partner"` |
| `app/(tabs)/goals.tsx:486` | A **"Log Together"** amount-entry modal |
| `app/(tabs)/goals.tsx:302, 455` | Routes into `/relationships-category` and `/grow-together-category` |

The whole `grow_together` challenge system sits underneath this tab and is
couple-shaped throughout.

---

## 3. The Challenges tab — 1v1 competition, still reachable

`app/(tabs)/challenges.tsx` (3,284 lines) is hidden from the tab bar but **still
reachable from two places**:

- `app/(tabs)/index.tsx:1705` — the Home **"Growth Challenge"** priority card
- `app/history.tsx:371` — the "Rematch" button

It contains arena scoreboards, "VS", opponents, wagers, "First to 10", trivia
duels, and reward/consequence wheels. You decided in B0 to hide it; the Home card
is the remaining door.

---

## 4. Home still carries couple-era machinery

| Where | What |
|---|---|
| `app/(tabs)/index.tsx:1189` | `label = { partnerWord: "you", PartnerWord: "You" }` — a shim feeding ~18 copy sites |
| `app/(tabs)/index.tsx:1239` | `partnerCheckedIn` / `orbState` — a two-person check-in orb |
| `app/(tabs)/index.tsx:1264` | `const appMode: "solo" \| "couple" = "solo"` |
| `app/(tabs)/index.tsx:1376` | `partnerName: partner?.name ?? "your partner"` |
| `app/(tabs)/index.tsx:2308` | Another **"Log Together"** modal |

Not visible as text today (the values are hard-nulled), but the plumbing is live
and one regression away from surfacing.

---

## 5. Home cards that no longer fit the loop

Still in the carousel, all currently `isAvailable: true`:

| Card | Why it's residue |
|---|---|
| **Growth Challenge** | The only remaining door into the 1v1 Challenges tab |
| **Daily Check-In** | Generic mood/focus emoji picker; REFLECT now does this job |
| **Weekly Reflection** | Superseded by REFLECT + RECALIBRATE |
| **Monthly Growth Check** | Superseded by RECALIBRATE |
| **Marriage Prep** | Real content, but it's a GROW resource, not a daily card |
| **Know Yourself** | Same — a GROW resource |
| **Live Your Faith** | Same — belongs under GROW → FAITH |
| **Fitness / Gratitude journeys** | Us+ journeys, still framed as daily priorities |

Home therefore still shows **7–9 competing cards** — the "dashboard, not a
guided flow" problem the whole restructure exists to fix.

---

## 6. Five tabs, and Today isn't one of them

`components/BottomTabBar.tsx:63-67` — Home · Journey · Grow · Wisdom · Me.

Today is reached by a launch push and a temporary Home row. The Journey tab
(`app/(tabs)/journey.tsx`) still opens on the **nine old core areas**, most
showing *"Lessons in progress"*, plus the Dating Toolkit door.

`components/BottomTabBar.tsx:74` also still has a comment describing the active
colour as "a Us+ pink".

---

## 7. Orphaned but compiled

| Where | What |
|---|---|
| `components/GrowTogetherDashboard.tsx:342, 504` | Two more `/devotional` entry points, inside the couple dashboard |
| `app/grow-together-category.tsx:420` | Another `/devotional` push; also still imports `DateNightQuestSetup` |
| `app/gratitude-journey.tsx` | ~15 `[FirstJourney]` code paths, now unreachable |
| `lib/growTogetherCategories.ts` | `datenight` still a live entry |
| `lib/photoSelection.ts`, `lib/locationService.ts` | Unused; the latter still justifies an iOS location permission |

---

## Recommended order

1. **Brand** (§1) — highest visibility, lowest risk, mostly string changes.
2. **Home cards** (§5) + the Challenges door (§3) — makes Today the real front door.
3. **Navigation** (§6) — the B5 work; retires the Grow tab's copy problem (§2) with it.
4. **Plumbing** (§4, §7) — safe to sweep once nothing renders it.

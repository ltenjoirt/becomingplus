# Before+ — Phase 1 Report

**Converting the Us+ foundation to a solo-only product.**
Scope: remove the couple architecture, re-root the data model on the individual
user, and keep everything else working. No feature redesign, no visual redesign.

---

## 1. Final check — status

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | App must launch | ✅ | `npx expo export --platform ios` bundles clean (8.93 MB Hermes bytecode — every module resolves) |
| 2 | Authentication still works | ✅ | Anonymous baseline, Apple, email create/sign-in/sign-out/delete/recover all preserved; only pairing was removed from `UserContext` |
| 3 | One user can use the app alone | ✅ | Every data path roots at `users/{accountId}`, which exists for any onboarded user |
| 4 | No required pairing flow | ✅ | `AppShell` gates on `onboardingComplete` only; pairing screen unregistered |
| 5 | No screen blocked waiting for another user | ✅ | Two real blockers found and fixed (§5); 21 screens that could not function alone were disabled |
| 6 | Reusable systems intact | ✅ | Firebase, Auth, Storage, theming, navigation, notifications, all UI components preserved |
| 7 | Report | ✅ | This document |

**Verification**
- `npx tsc --noEmit` → clean, except one **pre-existing** error
  (`lib/firebase.ts:5` — `getReactNativePersistence` missing from Firebase v12 types; runtime-fine, present before this work).
- `npx jest` → **467 passing**, 14 failing across 3 suites
  (`fitnessBattles`, `weeklyConnection`, `weeklyConnectionService`).
  Those 14 failures are **pre-existing** — verified by stashing this work and
  re-running at the checkpoint commit: identical failures.
- `firebase deploy --only firestore:rules --dry-run` → **rules compile successfully**.
- `storage.rules` could not be dry-run: Firebase Storage is not yet initialised
  on the `before-plus` project (Console → Storage → Get Started). **Action needed by you.**

---

## 2. Data model — the core change

**Before:** `coupleId = sort(myCode, partnerCode).join("_")`, so `coupleId` was
`null` for a solo user and every couple-scoped feature was dead.

**After:** `accountId` = the user's own stable id, **never null** once onboarded.

```
couples/{coupleId}/…        →   users/{accountId}/…
where("coupleId","==",…)    →   where("accountId","==",…)
UserProfile.inviteCode      →   UserProfile.accountId
```

- 111 files migrated; 79 Firestore path literals re-rooted.
- All 24 former couple subcollections (`calendarEvents`, `dailyReflections`,
  `usScore`, `savedInspirations`, `cheatSheets`, `weeklyConnection`, …) now hang
  off the owner's own document.
- Top-level collections (`goals`, `challenges`, `workloadTasks`, …) stayed
  top-level; their ownership field is now `accountId`.
- `accountId` is derived in **one place** (`context/UserContext.tsx`), so
  switching the data root to the Firebase Auth uid later is a one-line change.

> **Existing data does not migrate.** The collection root, the ownership field
> name, and the id value all changed. Test accounts start fresh. This is
> intentional — a migration would have preserved couple-shaped records that have
> no meaning in Before+.

**Local storage:** `usplus_user_v4` → `beforeplus_user_v5`. The v4 record held
pairing state, so it is deliberately not migrated; legacy keys are cleaned up on reset.

---

## 3. Removed

| Thing | Where it lived |
|---|---|
| Pairing service (`pairByCodes`, `unpairByCodes`, couple docs, partners subcollection) | `lib/pairingService.ts` → replaced by `lib/accountService.ts` |
| `CoupleContext` | deleted (was already a shim over `UserContext`) |
| Invite-code generation for sharing, code entry, code display, "Share your code" | onboarding, settings |
| Partner listener, partner photo sync, `partnerRecords`, `healPartnerPhoto` | `UserContext`, Home |
| "Partner unpaired us" modal, incoming-pair celebration | `app/_layout.tsx` |
| `pairingComplete` routing gate | `app/_layout.tsx` |
| Onboarding step 13 (shared relationship start date) and step 17 ("Connect with your Partner") | `app/onboarding.tsx` |
| Couple settings section (Partner Profile, Manage Pairing, Relationship Date, Pairing Code, Unpair) | `app/us-settings.tsx` |
| Partner photo-sync debug panel, Connect-Partner banner | Home |
| Unpair / Re-pair dev tools | `components/dev/DevTestingSection.tsx` |
| `UserProfile.relationshipStartDate`, `appMode`, `hasEverBeenPaired`, `joinMethod` | `UserContext` |
| `"married"`, `"couple"`, `"friends"`, `"family"` relationship types | `UserContext` |
| Couple membership from all security rules | `firestore.rules`, `storage.rules` |

---

## 4. Disabled (files kept, unreachable)

Moved to **`_disabled/app/`** — outside `app/`, so expo-router does not register
them; excluded from `tsconfig.json`. Confirmed absent from the production bundle.
Nothing was deleted; each is a Phase 2 keep / convert / delete decision.

**Two-player games (11)** — cannot function with one player
`play-together`, `play-game-session`, `play-game-setup`, `play-together-history`,
`sketch-guess`, `draw-together-gallery`, `step-showdown`, `partner-quiz`,
`household-balance`, `pairing-screen`, `partner`

**Two-person rituals (10)** — every one compared or waited on two people's answers
`connection`, `check-in-reflection`, `check-in-answers`, `weekly-connection`,
`weekly-connection-history`, `weekly-connection-recap`, `weekly-connection-settings`,
`cheat-sheet` (viewing the *partner's* sheet), `anniversary`, `timeline`

Supporting game infrastructure in `components/` and `lib/` (game shells, board
renderers, artwork, turn/round engines, animations) was **left in place** — it is
reusable and only reachable from the disabled routes.

**Security rules** now deny `gameSessions`, `gameSessionPointers`,
`sketchGuessMatches`, `partnerQuizMatches`, `stepChallenges` outright, rather
than leaving membership checks that can never be satisfied.

---

## 5. Blockers found and fixed

Two places would have left a solo user permanently stuck — both are exactly what
final check #5 forbids.

**Faith Journey** — progress was `min(p1Done, p2Done)`. With one user that
minimum could never rise above zero, pinning the journey to day 1 forever.
Rewritten to a single `daysDone` counter that advances immediately
(`lib/faithJourneyService.ts`, `context/FaithJourneyContext.tsx`, tests updated).

**Daily Check-In** — a regression introduced by the re-rooting. The solo listeners
were gated on `if (coupleId) return;` ("skip when paired"). After re-rooting, the
scope id is *always* set, so the solo path was skipped forever and every solo
check-in would have been silently dropped. Re-gated on the actual pairing signal
(`context/CheckInContext.tsx`).

Verified as **not** blocking (each already had a solo path): Devotional
`bothComplete`, Gratitude `requiredKeys`, Marriage Journey `bothComplete`, Fitness
`bothDoneToday`, `activeJourneys` waiting states.

---

## 6. Preserved

Firebase app/Firestore/Storage/Auth · anonymous + Apple + email auth · account
creation, sign-in, sign-out, deletion, recovery · `accountProfiles/{uid}` restore
· first-run seeding · listener teardown registry · deletion-reset guards · theming
and dark mode · typography, cards, spacing, animations · bottom tab bar and all
navigation · notifications · every reusable UI component · Home priority carousel
· goals, challenges, workload, fitness, devotionals, journeys, reflections,
cheat-sheet self-knowledge screens.

---

## 7. Language audit

Counts are **reachable code only** (excludes `_disabled/`).

| Term | Hits | Files |
|---|---:|---:|
| partner | 2894 | 203 |
| together | 1306 | 166 |
| couple | 860 | 137 |
| marriage | 353 | 39 |
| date night | 130 | 54 |
| your relationship | 72 | 17 |
| both of you | 26 | 17 |
| wife | 17 | 5 |
| husband | 11 | 2 |
| spouse | 6 | 4 |
| boyfriend / girlfriend / fiancé(e) | 0 | 0 |

**This is not a find-and-replace job.** The counts are dominated by two things
that should be handled differently:

1. **Dead code paths** — `partner?.name ?? "Partner"`, `if (partner) { … }`.
   These compile against a permanently-null `partner` and resolve to the
   single-user branch at runtime. They are inert, not wrong.
2. **Content corpora** — `constants/InspirationContent.ts` alone accounts for 326
   hits. That is written couple content, not UI chrome; it needs rewriting or
   replacing, not renaming.

### Per-feature recommendation

| Feature | Recommendation | Note |
|---|---|---|
| `constants/InspirationContent.ts` (326) | **Rewrite** | Largest single content corpus; entirely couple-voiced |
| Daily Check-In (`CheckInContext`, 135) | **Rewrite for solo** | Works today; couple-mode branches are dead |
| Challenges (`challenges.tsx` + context, 265) | **Repurpose** | Compete/versus modes need a solo framing (self-competition, streaks) |
| Home (`index.tsx`, 145) | **Rewrite** | Hero copy, card titles ("Play Together", "Weekly Connection") |
| Workload / chores (200) | **Repurpose or remove** | Built on splitting tasks between two people |
| Devotional (126) | **Rewrite for solo** | Solo path works; conversation prompts assume two readers |
| `IntimacyCheckInContext` (81) | **Remove** | No solo meaning |
| `ConnectionContext` (84) | **Remove** | Shared question/reveal — its screen is already disabled |
| Marriage Journey (55) | **Repurpose** | Strong Before+ fit as *preparation*, not maintenance |
| Date features (`date-*`, `saved-dates`, 130) | **Repurpose** | "Date night" → dating intentionally / what to look for |
| `lib/partnerQuiz.ts`, Play Together content (144) | **Remove or convert** | Tied to disabled games |
| Cheat-sheet self-knowledge screens | **Keep** | Already solo; renamed "About You" in settings |
| Goals, Fitness, Faith Journey, Reflections | **Keep** | Already individual |

---

## 8. Known debt — carry into Phase 2

1. **`partner` / `mode` solo shims.** `UserContext` still exposes
   `partner: PartnerProfile | null` (always `null`) and `mode: "solo" | "paired"`
   (always `"solo"`). The types stay wide on purpose — narrowing them to `null` /
   `"solo"` turns every guarded branch into a compile error at once (315 of them,
   measured). Nothing can set them; the paired branches are unreachable.
   Cleanup list: `grep -rn "\bpartner\b" app components context`.
2. **`sendConnectionPush` is a no-op** in `lib/accountService.ts`, called from ~30
   dead `if (partner)` branches. Delete with the shims.
3. **Account id is still the generated code, not the Firebase uid.** It is now
   10 chars (was a 4-digit shareable pairing code), internal-only, never
   displayed. Derived in one place — switching to the uid is a one-line change.
4. **Firebase Storage is not initialised** on the `before-plus` project, so
   `storage.rules` is unverified. Initialise it, then
   `firebase deploy --only storage`.
5. **Collection names still say "couple"** — `coupleMemories`, `coupleNotes`.
   Left alone to avoid a second data migration in one phase.
6. **Onboarding steps 13 and 17 are skipped, not renumbered.** `TOTAL_STEPS` is
   still 17 with `SKIPPED_STEPS = {13}`; renumbering would touch every
   `step === n` branch for no user-visible gain.
7. **Pre-existing test failures** (14) in `fitnessBattles` and `weeklyConnection`
   — untouched by this work, still failing.

---

## 9. Not done — deliberately

Per the Phase 1 brief: no navigation redesign, no new features, no visual
redesign, no rewrite of couple-voiced *content*. The tab bar still reads
Home / Goals / Challenges / Workload / Us, and the "Us" tab is still the profile
surface with its couple sections stripped out rather than replaced.

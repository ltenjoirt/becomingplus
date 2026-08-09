# Before+ — Phase 3 Report

**The Before+ onboarding experience, and the personalization data behind it.**
No Home redesign, no readiness system, no recommendations, no AI.

---

## 1. Files changed

| File | Change |
|---|---|
| `constants/onboardingContent.ts` | **New.** Every question, option list, and piece of copy, plus the faith-gating and stage→content-set helpers. |
| `app/onboarding.tsx` | **Rewritten.** 1,411 → 643 lines. The 17-step Us+ wizard that ended in pairing became the 8-screen Before+ flow. |
| `context/UserContext.tsx` | Added the six onboarding fields + `onboardingCompleted`/`onboardingCompletedAt`; `FaithPreference` re-pointed; `finishOnboarding` now also writes the answers to the user's own document; retired the per-step progress machinery. |
| `lib/accountService.ts` | **New** `saveOnboardingAnswers()` — merges the answers onto `users/{accountId}`. |
| `app/_layout.tsx` | New two-condition onboarding gate (this is the migration mechanism); removed the granular step-flag gating. |
| `context/InspirationContext.tsx`, `context/LivingFaithContext.tsx`, `app/(tabs)/index.tsx` | Faith gating moved from hard-coded denomination checks to the shared `faithEnabled()` / `faithProminent()` helpers. |
| `components/onboarding/onboardingTheme.ts` | Stale comment corrected. |
| `firestore.rules` | Stale invite-code comments corrected (no rule changes needed — the existing owner rule already covers the new fields). |
| `__tests__/onboarding.test.ts` | **New.** 29 tests. |

**Deleted:** `OnboardingPageOne` … `OnboardingPageEight`, `storyFrame.ts` — the
eight-page Us+ emotional story ("Every relationship drifts", "Choose each
other"), which no screen in the new flow uses.

---

## 2. The flow

Eight screens, one primary question each, in the briefed order. Answers live in
component state for the whole flow and are written **once** at the end, so Back
never loses anything and a half-finished flow writes nothing.

1. **Welcome** — brand, headline, supporting copy, "Get Started"
2. **Where are you right now?** — 5 options incl. Prefer not to say
3. **What brought you to Before+?** — multi-select, 8 options
4. **Where would you most like to grow?** — multi-select, the 9 core areas
5. **Future marriage** — 12 values, capped at 3, remaining count shown
6. **How prepared do you feel today?** — 1–5
7. **Faith** — 3 options, no denomination asked
8. **Commitment** — "You're not waiting to become ready." + the central question in a gradient card + "Start My Journey"

Single-choice screens (2, 6, 7) advance on tap; multi-select screens use a fixed
Continue that stays disabled until at least one choice is made. Progress reads
"n of 6" and tracks only the six question screens — the bookends aren't counted.

**One screen the brief didn't list:** an account step between Faith and
Commitment ("Save your progress" / "I already have an account" / "Not now"). It
is skipped automatically for anyone who already has a real account, is never
counted in progress, and is skippable. Rationale: it reuses the existing tested
Create Account / Sign In screens, and it lets someone who picked "I'm just
exploring" reach the app without an account. **This deviates from the brief's
stated test order** (create account *before* onboarding) — flag it if you'd
rather it move to the front.

---

## 3. Firestore fields added

Written to **`users/{accountId}`** (merge) and mirrored into
`accountProfiles/{uid}` for real accounts:

| Field | Type |
|---|---|
| `relationshipStage` | `"single" \| "dating" \| "serious" \| "engaged" \| "prefer_not_to_say"` |
| `beforePlusReasons` | `BeforePlusReason[]` |
| `growthAreas` | `CoreAreaId[]` |
| `futureMarriageValues` | `MarriageValue[]` (≤ 3) |
| `selfRatedReadiness` | `1 \| 2 \| 3 \| 4 \| 5` |
| `faithPreference` | `"yes" \| "sometimes" \| "no"` |
| `onboardingCompleted` | `boolean` |
| `onboardingCompletedAt` | ISO string |

No couple document is created. No `partnerUid` or `coupleId` is written anywhere.

**Two implementation details worth knowing:**

- `saveOnboardingAnswers` calls the idempotent `registerUser` first. Without it
  the merge would be the doc's **create**, and the create rule requires an
  `ownerUid` the answers payload doesn't carry — every first-run write would
  have been denied. This is exactly the kind of thing that only shows up on a
  real device, so it's worth noting rather than burying.
- Writing to `users/{accountId}` (not just `accountProfiles/{uid}`) is what makes
  the answers persist for **anonymous** sessions, which have no
  `accountProfiles` document at all.

**`growthAreas` uses `CoreAreaId` directly** — the Screen 4 options *are* the
nine Phase 2 core areas. What a user says they want and how content is later
attributed to them are the same vocabulary, so nothing needs mapping later.
A test asserts the two lists stay identical.

---

## 4. Existing components reused

Authentication (untouched: anonymous baseline, Apple, email, `finishOnboarding`,
`accountProfiles` restore) · the embedded `CreateAccountScreen` /
`SignInScreen` · `ONBOARDING_BRAND` palette · `StoryCTAButton` · the animated
`ProgressBar` · the page slide/fade transition · the account-id generation and
retry path · `generateUniqueAccountId` · Firestore utilities · haptics.

New UI (`OptionCard`, `Chip`, `QuestionHeader`) is built from the same palette,
radii, shadow treatment, and gradient-crossfade selection technique as the
wizard it replaces, so it reads as the same product.

---

## 5. Old onboarding pieces removed

- The **8-page emotional story** — couple-framed and superseded by Screen 1.
- The **17-step wizard**: daily-commitment, name, profile photo, relationship
  status, growth areas, favourite activities, "Save your progress", "You're all
  set", plus the skipped-step machinery (`TOTAL_STEPS`, `SKIPPED_STEPS`,
  `STEP_FLAGS`, `SAVE_PROGRESS_STEP`) left over from removing pairing.
- **`OnboardingProgress`** — the per-step flag record. Reduced to a permissive
  `Record<string, boolean>` so older `accountProfiles` documents still parse;
  `updateOnboardingProgress` is now a no-op.
- Hard-coded denomination checks (`=== "christian" || === "catholic" || === "lds"`)
  in three files, replaced by the shared helpers.

**Two things the brief listed that I did not carry over:** the profile **photo**
and **first-name** steps. Neither appears in the eight specified screens, and
the brief was explicit about not making this feel like a form. `name` now
defaults to `""`. **This is a real gap** — greetings elsewhere fall back to
"You", and there is currently no way to set a name. It should get a home in
Settings (or a ninth screen) in Phase 4. Flagging rather than silently adding a
screen you didn't ask for.

---

## 6. Returning users & migration

The gate is `onboardingComplete && user.onboardingCompleted === true`.

- **New user** → both false → onboarding.
- **Finished Before+ onboarding** → both true → straight into the app, including
  after a cold launch (both restore from AsyncStorage; real accounts also from
  `accountProfiles/{uid}`).
- **Migrating from the old build** → finished the Us+ wizard so the first flag is
  set, but `onboardingCompleted` is absent → receives the new onboarding **once**.

Four tests cover these cases.

---

## 7. Verification

- `tsc --noEmit` — clean apart from the **pre-existing** `lib/firebase.ts:5`
  Firebase v12 typing error. *Correction: the Phase 2 report claimed this was
  resolved; it was not — that statement was wrong.*
- `expo export --clear` — bundles clean, **7.41 MB**.
- Tests — **187 passing** (29 new), 12 failing, all in `fitnessBattles.test.ts`
  and all pre-existing since before Phase 1.
- `firestore.rules` compiles (dry-run against the live project).
- No pairing/partner assumption remains in the onboarding path — only historical
  comments explaining what was removed.

**Not verified by me:** the on-device run. I can't execute the app, so the
"launch → complete → relaunch" path is verified structurally (typecheck, bundle,
gate tests, persistence path traced) rather than by observation. The first real
device run is the one that would catch anything left.

---

## 8. Remaining technical debt

1. **No name capture** (§5). The most user-visible gap from this phase.
2. **`relationshipType` and `relationshipStage` both exist.** `relationshipType`
   is now *derived* from the stage via `relationshipTypeForStage()` so existing
   content personalization responds to the new answer. Collapsing them is a
   Phase 4+ cleanup.
3. **`OnboardingProgress` still exists** as a deprecated permissive type purely
   for backwards compatibility with older `accountProfiles` docs.
4. **The `users/{accountId}` write is best-effort** for anonymous sessions: a
   failure warns and continues rather than stranding the user, since the answers
   are already safe locally. Real accounts still hard-fail on the
   `accountProfiles` write, as before.
5. **`partner`/`mode` shims** and the no-op `sendConnectionPush` — unchanged from
   Phase 2, still awaiting the dedicated cleanup phase.
6. **12 pre-existing `fitnessBattles` test failures** — untouched across all
   three phases.
7. **Faith preference is captured but not yet applied** to how prominently
   devotionals and Scripture appear. `faithProminent()` exists and is wired into
   the Home hero's faith gate, but the fuller personalization is deliberately
   deferred, per the brief.

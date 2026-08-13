# Phase 4H — My Single Season

A private visual record of a life being lived. Entry point in **Me**. No new tab.

---

## 1. Existing Us+ Memories components reused

The Us+ Memories screen (`app/memories.tsx`, 1,223 lines) was **deleted in Phase 2** and
was not worth recovering: it was couple-shaped at the root —
`coupleId = makeCoupleId(userId, partnerId)`, `partnerNames?: string[]` rendered
on every card, and a Storage path of `memories/{coupleId}/{memId}/photo_{i}.jpg`.
None of that survives a solo conversion.

What **was** reused is the photo pipeline that outlived it:

| Reused | Where | What it does |
|---|---|---|
| `lib/photoOptimize.ts` | unchanged | Re-encodes to JPEG under the 5 MB Storage ceiling. Also strips **all EXIF, including GPS** — a memory photo shouldn't carry the user's coordinates into the bucket. |
| `components/FullscreenPhotoViewer.tsx` | unchanged | Pinch-zoom / swipe-to-dismiss viewer on memory detail. |
| `components/CalendarPickerModal.tsx` | **+1 prop** | Date picker for "when was this?" |
| `lib/livingFaith/photos.ts` | pattern only | The upload shape (`optimize → blob → uploadBytes → getDownloadURL`, null on failure) is copied into `lib/singleSeasonPhotos.ts`. |
| `lib/haptics.ts` | **+1 variant** | Added `"warning"` for the delete confirm. |
| Firestore/Storage/auth, `useUser`, theming, `USER_SUBCOLLECTIONS`, `trackedListeners` | unchanged | |

**The one real change to a shared component.** `CalendarPickerModal` hard-disabled
every past date (`isPast = iso < today`) — correct for scheduling a date night,
useless for recording something that already happened. Rather than forking it, it
gained an opt-in `allowPast?: boolean`, defaulting to `false`, so no existing
caller changes behaviour.

## 2. Components replaced

Nothing was deleted this phase. `app/memories.tsx` and `lib/familyNightMemoryService.ts`
were already gone (Phase 2). Built fresh:

| New | Role |
|---|---|
| `constants/singleSeasonContent.ts` | 13 categories, copy, wheel→memory category map |
| `lib/singleSeason.ts` | Memory record, validation, timeline grouping, year stats (pure) |
| `lib/singleSeasonPhotos.ts` | Upload / delete a memory photo |
| `context/SingleSeasonContext.tsx` | CRUD + listener, local-first |
| `app/single-season.tsx` | The timeline + empty state |
| `app/memory-edit.tsx` | Add **and** edit (identical fields — one screen) |
| `app/memory-detail.tsx` | Detail, milestone toggle, edit, delete |

`lib/photoSelection.ts` was **not** reused: it's bound to the deleted Photo Prompt
game's `promptId`/`sessionId` model. Left untouched (see §7).

## 3. Firestore structure

```
users/{accountId}/singleSeasonMemories/{memoryId}
  id, userId, title, date,            // date = local YYYY-MM-DD, editable
  category?, reflection?,
  photoUrl?, photoPath?, photoAspect?,
  isMilestone, source, sourceId?,
  createdAt, updatedAt
```

`source` is one of `manual | growthWheel | goal | other`. Covered by the existing
`users/{accountId}/**` rule (`ownsAccount()`); registered in
`USER_SUBCOLLECTIONS` as `singleSeasonMemories`.

Two fields beyond the brief, both load-bearing: **`photoPath`** (the exact
Storage object, so it can be deleted without list permission on the bucket) and
**`photoAspect`** (so the timeline can lay out before the image loads).

Only **title** is required. Photo, reflection, and category are all genuinely
optional — `createMemory` omits empty keys rather than writing empty strings.

## 4. Firebase Storage structure

```
singleSeasonMemories/{accountId}/{memoryId}.jpg
```

New rule in `storage.rules`, read and write both gated on the same
`ownsAccount(accountId)` check used everywhere else.

**Upload ordering matters.** The photo is uploaded against a *pre-allocated*
memory id, then the document is written under that same id. A failed upload
therefore never leaves a document pointing at an object that doesn't exist, and
never silently drops the photo — the form says the upload failed and offers to
save without it, keeping everything typed.

Photos are cleaned up in three places: replacing one deletes the old object,
deleting a memory deletes its object, and **account deletion** now reads
`singleSeasonMemories` *before* the subcollection sweep to collect every
`photoPath` and delete each object (`lib/accountDeletionService.ts`). Without
that ordering the documents naming the objects would already be gone.

**iOS permissions were wrong and are fixed** (`app.json`):
- `NSCameraUsageDescription` described *"workout-proof photos for fitness challenges"* — a feature deleted in Phase 2. Rewritten.
- `NSPhotoLibraryUsageDescription` was **missing entirely** — launching the library would have crashed on a real device.
- `NSMicrophoneUsageDescription` / `NSSpeechRecognitionUsageDescription` removed: Phase 4C explicitly forbade microphone use and nothing imports any audio API. Declared-but-unused permissions draw App Store review questions.

## 5. Growth Wheel connection

`markCompleted` now returns the stored `WheelEntry`. After the completion
reflection saves, a second modal offers **ADD TO MY SINGLE SEASON** / *"Not this
one"*. The completion is already persisted at that point, so declining costs
nothing.

Accepting opens `memory-edit?wheelId=…`, prefilled via `draftFromWheelEntry`:
title, date (the completion date), category (mapped through
`WHEEL_TO_MEMORY_CATEGORY` — all 12 wheel categories map to a valid memory
category, asserted in test), and the wheel reflection if one was written. The
user is only asked for what the wheel can't know: a photo and any further
reflection, neither required. `source: "growthWheel"`, `sourceId: entry.id`, and
detail shows *"From Growth Wheel"*.

**Goals** (§9): `source: "goal"` is reserved and `sourceLabel` already returns
*"From a goal"*. No Goals system was built.

**My 3** (§10) and **Wisdom** (§11): no automatic path exists, by design — most
daily tasks are not memories. Anything significant can be added manually, and a
test asserts `myThree`/`wisdom` are not source values.

## 6. Privacy implementation

Private is the structure, not a setting:

- The collection reference is built from the signed-in account's own id. There is no query, index, or code path that reads another account's memories.
- Firestore: the existing `ownsAccount()` rule. Storage: **read uses the same single-owner check as write** — there is no rule under which a second account could view a memory photo.
- The record has **no** `visibility`, `isPublic`, `sharedWith`, `likes`, `comments`, `viewCount`, or `followers` field, and a test asserts none appears in a serialized memory.
- No sharing or export UI exists.
- Signing out clears the local AsyncStorage cache, so the next person to sign in on that device can't see the previous account's memories.
- EXIF (including GPS) is stripped by `optimizeForUpload` before anything is uploaded.

## 7. Old couple-memory technical debt

1. **`lib/photoSelection.ts`** — the deleted Photo Prompt game's selection model. Its comments still say *"never sent to the partner"* and it keys an in-memory store by `(userId, sessionId)`. Unused by anything now; left in place rather than swept mid-phase.
2. **Storage: orphaned objects from the Us+ era.** `memories/{coupleId}/…` and `creative-games/couples/{coupleId}/…` objects still exist in the bucket for any pre-conversion account. Rules deny all access (default deny / explicit `if false`), so they're unreachable but not reclaimed. Deleting them needs Admin-SDK access, not a client change.
3. **`lib/locationService.ts` is orphaned** — nothing imports it, yet `NSLocationWhenInUseUsageDescription` ("suggest places nearby") is still declared. It was the Date Night Wheel's venue lookup. Left alone: removing the permission is a judgement call about future features, not a Phase 4H decision.
4. Carried over from the Phase 4G report and untouched: `components/DateNightQuestSetup.tsx` still imported by `app/grow-together-category.tsx`, `datenight` still live in `lib/growTogetherCategories.ts`, and `dateNight` fields across six files.

---

## Verification

- `tsc --noEmit` — clean apart from the pre-existing `lib/firebase.ts:5` error
- `jest` — **432 passing** (39 new), 12 failing (all pre-existing `fitnessBattles`)
- `expo export --platform ios` — succeeds, 7.51 MB (was 7.45)
- 0 dead route links; `/single-season`, `/memory-edit`, `/memory-detail` all resolve
- `app.json` still valid JSON after the infoPlist edit
- No `coupleId` / `partnerUid` / `makeCoupleId` anywhere in the new code

**Verified by test** (39): title-only requirement, optional photo, optional
reflection, optional category, editable past dates, invalid-date rejection,
field clearing on edit, milestone toggle, Growth Wheel prefill and mapping,
duplicate-source detection, timeline ordering and month grouping across a year
boundary, year-stats shape, privacy field absence, account-deletion sweep, and
the full tone corpus.

**Not covered by automated test** — needs a device pass: camera and library
pickers, real Storage upload/download, dark/light rendering, persistence across
restart. The permission fixes in §4 mean the library picker would previously
have crashed on device; that path is now declared correctly but unexercised here.

## Not built (deliberately)

Year in Review (§16) — only the data shape, proven by `statsForYear` /
`yearsWithMemories` tests so the recap needs no migration later. No Us+
integration (§18). No Goals system. No sharing, export, or social surface of any
kind.

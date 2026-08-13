# Phase 5 — Dating Toolkit

Solo. Entry point in **Journey**. No new tab. The person being dated needs no
account, no invitation, no pairing, and never sees any of it.

---

## 1. Screens created

Nine, all reachable from the Dating Toolkit home:

| Screen | Role |
|---|---|
| `app/dating-toolkit.tsx` | Landing — seven doors, the six-step philosophy, and the pace note |
| `app/dating-questions.tsx` | Browse by stage, by topic, or saved; search across all 92 |
| `app/dating-question-detail.tsx` | Question → why it matters → **ask yourself first** → listen for → pay attention to |
| `app/my-standards.tsx` | Five levels, create/recategorise, and the Mirror Question |
| `app/dating-flags.tsx` | The four-level distinction, then green flags and concerning patterns |
| `app/dating-boundaries.tsx` | Four-step boundary builder across nine categories |
| `app/purity-plan.tsx` | Six fields, saved as you write |
| `app/after-date-reflection.tsx` | Optional private reflection, no score |
| `app/before-we-get-serious.tsx` | 16-topic conversation checklist with private notes |

Plus `constants/datingQuestions.ts`, `constants/datingToolkitContent.ts`,
`lib/datingToolkit.ts` (pure), `context/DatingToolkitContext.tsx`, and
`__tests__/datingToolkit.test.ts`.

**Two ordering decisions carry the product argument:**

- On question detail, **ASK YOURSELF FIRST sits above "listen for"**. It's the whole Before+ differentiator: you don't get to require what you won't examine in yourself.
- On the flags screen, the **difference → concern → pattern → dealbreaker** distinction is placed above the lists and can't be skipped past. Without it a red-flag list turns an ordinary person into a suspect, which is the exact failure this feature is meant to prevent.

## 2. Existing components reused

No new dependencies, no new design primitives. Everything reuses the Before+
system already in place: `useTheme`/`FullThemeColors` (so dark and light are
automatic), `useUser`, `LinearGradient` on `colors.gradient`, the card/chip/
sheet/modal patterns from Growth Wheel and My Single Season, `lib/haptics.ts`,
`lib/dailyCycle.localDateKey` for reflection dates, `lib/trackedListeners`, and
`formatMemoryDate` from `lib/singleSeason` for reflection dates.

`suggestedStage()` reads the `relationshipStage` captured in Phase 3 onboarding
so the question browser opens where the user actually is.

## 3. Question library structure

```ts
type DatingQuestion = {
  id, stage, topics: QuestionTopic[],
  question,
  whyThisMatters,          // why it's worth asking — never why to be suspicious
  askYourselfFirst,        // required on EVERY question
  listenFor?:      string[],   // healthy indicators
  payAttentionTo?: string[],   // patterns; NEVER present on stage 1
};
```

Built for hundreds more: add an entry and browse-by-stage, browse-by-topic,
search, saving, and the checklist's per-topic links all pick it up with no other
change. Saved questions store **only ids**, so improving a question's wording
improves everyone's saved copy.

**A design decision worth flagging:** `listenFor` and `payAttentionTo` are
optional, and **every stage-1 question deliberately has neither** (asserted in
test). Attaching a watch-list to "what does your ideal weekend look like?" would
teach users to screen a stranger over coffee. Those lists appear once a
relationship is actually meaningful.

## 4. Questions by stage and topic

**92 total** (brief asked ≥75).

| Stage | n |
|---|---|
| Getting to Know Someone | 20 |
| Dating Intentionally | 24 |
| Before Getting Serious | 26 |
| Considering Marriage | 22 |

All **19 briefed topics** are covered with at least one question (asserted in
test), across faith, character, communication, conflict, money, family,
children, career, lifestyle, boundaries, purity, sex & intimacy, friendships,
social media, past relationships, habits, health, future goals, and marriage
expectations. Questions carry multiple topics, so topic counts sum above 92.

## 5. Firestore structure

```
users/{accountId}/datingToolkit/saved        { questionIds: string[] }
users/{accountId}/datingToolkit/purityPlan   PurityPlan
users/{accountId}/datingToolkit/checklist    ChecklistState
users/{accountId}/datingStandards/{id}       Standard
users/{accountId}/datingBoundaries/{id}      DatingBoundary
users/{accountId}/datingReflections/{id}     AfterDateReflection
```

Three singletons share the `datingToolkit` collection because each is
one-per-user; the three per-item collections are their own. All covered by the
existing `users/{accountId}/**` rule (`ownsAccount()`) — no rules change needed.
All four registered in `USER_SUBCOLLECTIONS`, asserted in test.

## 6. Privacy implementation

- **Structural, not a setting.** Every collection reference is built from the signed-in account's own id. There is no partner document, no invitation, no shared collection, and no send/share code path anywhere in the feature.
- **No record of the other person.** `AfterDateReflection` has no name, contact, photo, age, or profile field — asserted in test. §15 is enforced by the type, not by guidance.
- **No compatibility score, ever.** No score, rating, percentage, or match field exists in any type (asserted). `NO_SCORE_NOTE` tells the user why: a number would make it easier to ignore what they actually noticed.
- **Checklist records conversations HAD, not agreements reached** — the field is `discussed`, and `agreed`/`compatible`/`aligned` are asserted absent.
- Signing out clears the local AsyncStorage cache, so one account's private reflections aren't left on the device for whoever signs in next.

## 7. Technical debt

1. **`app/my-standards.tsx` is 480 lines** with two modals inline. It works and typechecks, but the add-sheet and mirror-modal are the natural extraction if it grows.
2. **The Mirror Question and growth nudges are keyword lookups** (`MIRROR_PROMPTS`, `GROWTH_NUDGES`). Deliberate — the brief said no recommendation AI — but the consequence is that "I want someone who is fiscally prudent" falls through to the generic fallback. The fallback is a real question rather than a wrong guess, so it degrades honestly; the keyword lists just need extending over time.
3. **`purity-plan.tsx` commits on blur.** If the app is killed with a field focused and unblurred, that field's edit is lost. Acceptable for free-text fields the user returns to, but it's not the same guarantee as save-on-change.
4. **Checklist topic → question topic mapping is one-to-one** (`TOPIC_TO_QUESTIONS`), so "debt" opens money questions and "roles" opens marriage-expectations questions. The count shown is that topic's total, and the questions screen currently opens on its default view rather than pre-filtered to that topic — a small gap between the label and the destination.
5. **Journey's nine core areas still have no lesson content** (Phase 4E built the spine only). `questionsForArea()` and `AREA_TO_TOPICS` exist and are tested, so §16's connection is ready, but nothing calls it yet — there are no lessons to call it from.
6. Carried over, untouched: the Date Night residue from the Phase 4G report, and `lib/photoSelection.ts` / orphaned Storage objects from Phase 4H.

---

## Verification

- `tsc --noEmit` — clean apart from the pre-existing `lib/firebase.ts:5` error
- `jest` — **501 passing** (69 new), 12 failing (all pre-existing `fitnessBattles`)
- `expo export --platform ios` — succeeds, 7.69 MB (was 7.51)
- 0 dead route links; all nine new routes resolve
- No `coupleId` / `partnerUid` / `makeCoupleId` anywhere in the new code

**Verified by test** (69): 92 questions across four stages, all 19 topics
covered, every question has an Ask Yourself First, stage 1 carries no watch-list,
save/unsave and ordering, the five standard levels, dealbreaker caution firing
without blocking, mirror matching and fallback, growth nudges staying silent
rather than inventing, the four flag levels, flags describing behaviour and never
diagnosing, nine boundary categories and the four steps, incomplete-boundary
detection, purity plan never asking about history, reflections having no score
and no identity for the other person, checklist toggling and progress, and the
absence of any pairing field in every stored shape.

**Not covered by automated test** — needs a device pass: dark/light rendering of
the nine screens, keyboard behaviour in the sheets, and persistence across
restart.

## Not built (deliberately)

No compatibility scoring. No partner pairing, invitations, or profiles for
dates. No recommendation AI. No public sharing or dating history. No Goals
system, and no Journey lesson content.

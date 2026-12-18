import { passageById } from "../constants/proverbs";
import { identityPiecesFor } from "../constants/carryContent";
import { builtInIdentityWord } from "./identityScripture";
import { scriptureForDisplay, type DisplayScripture } from "./proverbOfTheDay";
import { resolveDailyContent } from "./dailyContent";
import {
  DEMO_DEFAULT, EXAMPLE_IDENTITIES, demoFoundationFor, type DemoIdentity,
} from "../constants/onboardingFlow";

// ─────────────────────────────────────────────────────────────────────────────
// The onboarding tutorial's state, and the sample Foundation it teaches from.
//
// Onboarding now shows the REAL Today's Foundation components rather than a
// drawn imitation of them, which is the whole point of the redesign: what the
// user is taught on day zero is what they open on day one. That creates one
// risk worth naming, because it is the risk that matters here —
//
//   the tutorial must never write a day.
//
// ── How isolation is enforced ───────────────────────────────────────────────
//
// STRUCTURALLY, not by a flag. This module imports no context, no storage and
// no writer: not TodayContext, not UserContext, not AsyncStorage. There is no
// code path from here into a saved day because there is no import that could
// reach one. A `tutorialMode` boolean threaded through the real components
// would have been the other option, and it is strictly worse — a mode flag has
// to be read correctly at every write site forever, whereas a module that
// cannot reach a writer cannot be made to write by a later edit.
//
// The sample identity is likewise never handed to the app. `Patient` lives in
// this module's own state, is passed down as props, and is dropped when the
// screen unmounts. The first identity the app actually stores is the one the
// user picks on their first real Foundation.
//
// ── Why the content is real ─────────────────────────────────────────────────
//
// The sample is looked up from the shipped library — the same passage table and
// the same content bundles the daily flow reads — rather than written here.
// Onboarding-only prose was how the old tour came to describe a screen the app
// no longer had. Content that is looked up cannot drift from content that is
// shipped, and a devotional fetched by (identity, verse) is guaranteed to be
// about the verse printed above it.
// ─────────────────────────────────────────────────────────────────────────────

/** The guided steps, in order. */
export const TUTORIAL_STEPS = [
  "become", "receive", "carry", "live", "reflect",
] as const;

export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

/**
 * The date the demonstration is resolved against.
 *
 * Fixed on purpose: the tutorial teaches one example, and an example that
 * changed between the morning and the evening would be a different lesson
 * depending on when someone installed the app.
 */
export const TUTORIAL_DATE_KEY = "tutorial";

/** The word the tutorial opens on, and teaches from unless the user changes it. */
export const TUTORIAL_IDENTITY: DemoIdentity = DEMO_DEFAULT;

export type TutorialFoundation = {
  identity: string;
  /** The passage, rendered exactly as RECEIVE renders it. */
  scripture: DisplayScripture | null;
  /** Handed to FoundationFeed whole, so the three panels share one lesson. */
  bundle: { devotional: string; tip: string; action: string } | null;
  /** CARRY — one line to hold on to. */
  carry: string;
  /**
   * SPEAK LIFE — the affirmation for this word.
   *
   * Taken from the identity's own shipped pieces rather than written again for
   * the tutorial: the demo must teach the step the app actually runs, and the
   * app draws this from the same table. Fixed, like everything else here — no
   * date, no rotation, the same example for everyone.
   */
  speakLife: string;
  /**
   * Where the lesson came from. "bundle" is a real (identity, verse) bundle;
   * "sample" is the onboarding example, used for the few demo words the
   * library has no bundle for yet. Exposed so a test can assert which ran.
   */
  source: "bundle" | "sample";
};

/**
 * The sample Foundation for a demo identity.
 *
 * Two tiers, deliberately the same two the daily flow uses (see
 * lib/dailyContent's resolveDailyContent): the real bundle for the pair when
 * the library has one, and the identity's devotional plus the onboarding
 * example otherwise. Every demo word therefore has a complete Foundation, and
 * the ones the library has written are taught from the library.
 */
export function tutorialFoundation(
  identity: string,
  preferredTranslationId?: string,
): TutorialFoundation {
  const demo = demoFoundationFor(identity);
  const passage = passageById(demo.scriptureId);
  const scripture = passage
    ? scriptureForDisplay(passage, preferredTranslationId)
    : null;

  // The DEVOTIONAL comes through the app's own resolver — the same call
  // app/today.tsx makes — so the tutorial cannot show a panel the daily flow
  // would fill differently, and cannot show a blank one: resolveDailyContent
  // returns a complete bundle for every identity or nothing at all.
  //
  // `dateKey` is fixed rather than today's, because a demonstration must not
  // change from morning to evening while someone is being taught with it.
  const resolved = resolveDailyContent({
    identity,
    scriptureId: demo.scriptureId,
    dateKey: TUTORIAL_DATE_KEY,
  });
  const devotional = resolved?.devotional ?? null;

  // SPEAK LIFE — the identity's first shipped affirmation. `identityPiecesFor`
  // is the same table the daily Foundation draws from, and taking the first
  // rather than a rotated one keeps the demonstration identical for everybody.
  const speakLife = identityPiecesFor(builtInIdentityWord(identity))
    .find(piece => piece.kind === "speak_life")?.text ?? "";

  // TIP and ACTION are the onboarding examples rather than the bundle's own.
  //
  // The bundle's are written for a real day and run to several sentences each;
  // a tutorial needs a line the reader takes in at a glance while they are
  // still working out what the screen is. Same identity, same verse, same
  // point — stated shorter. The TIP slide carries the one truth to hold on to,
  // which is what its note promises and what CARRY used to be its own page for.
  //
  // The DEVOTIONAL is the exception and is always the library's, because it is
  // the panel that has to be ABOUT the passage printed beneath it.
  //
  // None of this touches the daily flow, which still shows all three in full.
  return {
    identity,
    scripture,
    bundle: devotional
      ? { devotional, tip: demo.carry, action: demo.action }
      : null,
    carry: demo.carry,
    speakLife,
    source: resolved?.source === "bundle" ? "bundle" : "sample",
  };
}

/** Whether a word is one the tutorial can teach from. */
export function isTutorialIdentity(word?: string | null): word is DemoIdentity {
  return !!word && (EXAMPLE_IDENTITIES as readonly string[]).includes(word.trim());
}

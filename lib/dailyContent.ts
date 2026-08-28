import { bundleFor, type ContentBundle } from "../constants/identityBundles";
import { devotionalFor, devotionalForPair } from "../constants/identityDevotionals";
import { IDENTITY_CONTENT } from "../constants/identityContent";
import { actionById, ACTIONS_BY_IDENTITY } from "../constants/becomingActions";
import type { IdentityWord } from "../constants/todayContent";

/**
 * The day's devotional, tip and action — resolved so that all three are always
 * present, for every identity, on every passage.
 *
 * ── The bug this exists to prevent ──────────────────────────────────────────
 *
 * Screens used to read `bundleFor(identity, verse)` directly. Verse-paired
 * bundles are written for 15 of the 53 identities, so for the other 38 the
 * lookup returned null and the summary drew three headings with nothing beneath
 * them. The verse still appeared, because it comes from the scripture hook
 * rather than the bundle — which is why the failure looked partial and specific
 * rather than like a missing lookup.
 *
 * ── And the bug the first fix left behind ───────────────────────────────────
 *
 * The fallback below used to require `actionId`, and returned null without one.
 * That made the DEVOTIONAL conditional on the ACTION — two unrelated things —
 * so any identity without a bundle rendered no devotional until an action had
 * been saved. Generous is the reported case: it has eight verse-paired
 * devotionals written and showed none of them, because nothing here read that
 * map and the tier that could have rescued it was gated on an unrelated field.
 *
 * Both are structural failures of the same kind: content existed, and the
 * resolver had no path to it. So resolution is now a LADDER, every rung of
 * which produces a complete bundle, and the bottom rung cannot fail.
 *
 *   1. bundle           the lesson written for this exact identity AND passage
 *   2. verse-devotional a verse-paired devotional, with this identity's own
 *                       tip and action beneath it
 *   3. identity         the identity's devotional, tip and action
 *   4. emergency        real content that fits any identity — see EMERGENCY
 *
 * Rungs 1–3 are all "shipped content". Rung 4 exists so a user can never meet
 * an empty heading, and a test asserts no shipped identity ever reaches it.
 *
 * ── Why the selection is deterministic rather than random ───────────────────
 *
 * Reopening a finished day must show what the person actually received, and the
 * next time they pick the same identity should not be the same words again.
 * Both hold because every rung is a pure function of values already persisted
 * on the day record — identity, date, scripture id, action id. There is nothing
 * extra to store and nothing to migrate, and no write is made to a completed
 * day, which is the other thing that must not happen here.
 *
 * Rotation between DAYS comes from the passage: the scripture pool is drawn
 * least-recently-seen-first (lib/identityScripture's pickCurated), and both
 * rungs 1 and 2 are keyed by the passage, so a new verse brings a new lesson.
 */

export type DailyContentSource =
  | "bundle" | "verse-devotional" | "identity-fallback" | "emergency";

export type DailyContent = ContentBundle & {
  /** Which rung produced this. Diagnostic; the shape is identical on all four. */
  source: DailyContentSource;
};

export type ResolveInput = {
  identity?: string | null;
  /** The passage on the day record — what the person actually saw. */
  scriptureId?: string | null;
  /** Local date key, so a choice is stable within a day and varies between. */
  dateKey?: string | null;
  /** The action already chosen and saved by the flow. */
  actionId?: string | null;
};

/**
 * The bottom rung.
 *
 * Deliberately real: a placeholder would be a blank section wearing a costume.
 * It is written to be true of any identity a person might choose to practise,
 * so if it is ever reached the day is still usable. Reaching it at all is a
 * content bug, which is why __DEV__ shouts and a test forbids it.
 */
export const EMERGENCY_BUNDLE: ContentBundle = {
  devotional:
    "Scripture keeps returning to the same quiet idea: who you are becoming is " +
    "settled in ordinary moments rather than dramatic ones. Today's passage is " +
    "worth sitting with for a minute before you do anything with it. Ask what " +
    "it would look like for this to be true of you by tonight — not perfectly, " +
    "and not for the rest of your life, but once, today, in something small " +
    "enough that you could actually do it.",
  tip:
    "Pick the next hour rather than the whole day. A short stretch you can " +
    "picture clearly is easier to live deliberately than a day you cannot.",
  action:
    "Name one moment coming up today where this identity will be tested, and " +
    "decide now how you want to respond to it.",
};

/** What was missing, when the ladder had to fall through a rung. */
export type ContentGap = {
  identity: string;
  scriptureId: string | null;
  /** The pieces this identity has no shipped content for. */
  missing: Array<"verse-bundle" | "devotional" | "tip" | "action">;
};

/** Stable small hash. Same inputs, same index, on every device and every open. */
function hashIndex(seed: string, length: number): number {
  if (length <= 0) return 0;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % length;
}

/** Present, and actually words — an empty string is not content. */
function filled(v?: string | null): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function tipsFor(identity: string): readonly string[] {
  return (IDENTITY_CONTENT[identity as IdentityWord]?.tips ?? []).filter(filled);
}

/**
 * One action for this identity, as a full instruction.
 *
 * The SAVED action wins whenever it resolves, because that is the step the
 * person was actually given and a reopened day must show it. Otherwise a
 * deterministic pick from the identity's own pool — which is what makes the
 * devotional independent of whether an action has been chosen yet.
 */
function actionFor(identity: string, seed: string, actionId?: string | null): string | null {
  const saved = actionId ? actionById(actionId) : undefined;
  const pool = (ACTIONS_BY_IDENTITY[identity] ?? []).filter(a => filled(a.action));
  const chosen = saved ?? pool[hashIndex(seed, pool.length)];
  if (!chosen || !filled(chosen.action)) return null;
  return filled(chosen.why) ? `${chosen.action} ${chosen.why}` : chosen.action;
}

/** A bundle is only a bundle when all three parts are really there. */
type MaybeBundle = { [K in keyof ContentBundle]: string | null | undefined };
function complete(b: MaybeBundle): b is ContentBundle {
  return filled(b.devotional) && filled(b.tip) && filled(b.action);
}

/**
 * Where this identity's content runs out, or null when it does not.
 *
 * Exported so the coverage test and the development harness can report the gap
 * precisely rather than only observing that the emergency rung was reached.
 */
export function contentGapFor(input: ResolveInput): ContentGap | null {
  const identity = input.identity?.trim();
  if (!identity) return null;
  const scriptureId = input.scriptureId?.trim() || null;
  const seed = `${identity}:${input.dateKey ?? ""}:${scriptureId ?? ""}`;

  const missing: ContentGap["missing"] = [];
  if (!bundleFor(identity, scriptureId)) missing.push("verse-bundle");
  if (!filled(devotionalForPair(identity, scriptureId)) && !filled(devotionalFor(identity))) {
    missing.push("devotional");
  }
  if (tipsFor(identity).length === 0) missing.push("tip");
  if (!actionFor(identity, seed, input.actionId)) missing.push("action");

  return missing.length ? { identity, scriptureId, missing } : null;
}

/**
 * Resolve the day's content.
 *
 * @returns A COMPLETE bundle whenever there is an identity, and null only when
 *          there is no identity to resolve for. It never returns a partial one.
 */
export function resolveDailyContent(input: ResolveInput): DailyContent | null {
  const identity = input.identity?.trim();
  if (!identity) return null;

  const scriptureId = input.scriptureId?.trim() || null;
  const seed = `${identity}:${input.dateKey ?? ""}:${scriptureId ?? ""}`;

  // 1 — the lesson written for this exact identity and passage.
  const paired = bundleFor(identity, scriptureId);
  if (paired && complete(paired)) return { ...paired, source: "bundle" };

  const tips = tipsFor(identity);
  const tip = tips.length ? tips[hashIndex(seed, tips.length)] : null;
  const action = actionFor(identity, seed, input.actionId);

  // 2 — a devotional written for this identity AND passage, even where no full
  //     bundle exists for the pair. Generous had eight of these and no path to
  //     any of them.
  const versed = devotionalForPair(identity, scriptureId);
  const candidate2 = { devotional: versed, tip, action };
  if (complete(candidate2)) return { ...candidate2, source: "verse-devotional" };

  // 3 — the identity's own devotional. Every shipped identity has one.
  const generic = devotionalFor(identity);
  const candidate3 = { devotional: generic, tip, action };
  if (complete(candidate3)) return { ...candidate3, source: "identity-fallback" };

  // 4 — never a blank section. Reaching here is a content bug, not a state a
  //     shipped identity is allowed to be in.
  if (__DEV__) {
    const gap = contentGapFor(input);
    console.warn(
      "[dailyContent] EMERGENCY content used — this identity is missing shipped content.",
      JSON.stringify(gap ?? { identity, scriptureId }),
    );
  }
  return { ...EMERGENCY_BUNDLE, source: "emergency" };
}

/**
 * True when there is enough on the record to resolve anything at all.
 *
 * Used to tell "still loading" apart from "genuinely nothing", so a screen can
 * hold a loader instead of drawing empty headings.
 */
export function canResolveDailyContent(input: ResolveInput): boolean {
  return !!input.identity?.trim();
}

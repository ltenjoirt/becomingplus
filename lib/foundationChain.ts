// ─────────────────────────────────────────────────────────────────────────────
// The Foundation as ONE thought.
//
//   BECOME    who I need to be today          ← the user's decision
//     ↓
//   RECEIVE   what Scripture says about that  ← given
//     ↓
//   CARRY     the truth I hold from it        ← given
//     ↓
//   LIVE      what I do about it today        ← given
//
// One function builds all four, in order, each from the one before. Building
// them separately is what made the old flow feel like four unrelated screens:
// a verse about anger, a slogan about practice, and a task about listening can
// each be good and still not be a Foundation.
//
// ── One decision, then a day built around it ─────────────────────────────────
//
// BECOME is the only choice. Everything downstream is Becoming+ answering it,
// which is why nothing here returns a list.
//
// ── Deterministic ────────────────────────────────────────────────────────────
//
// Every step is a pure function of the local date key, the identity, and the
// ids seen on previous days. No clock, no randomness, so the chain resolves the
// same way on every render, and after closing and reopening the app.
// ─────────────────────────────────────────────────────────────────────────────

import type { ProverbPassage, ProverbTheme } from "../constants/proverbs";
import type { BecomingAction } from "../constants/becomingActions";
import {
  scriptureForIdentity, themesForIdentity, type ScriptureSource,
} from "./identityScripture";
import { carryTruthFor, type CarryTruth } from "./carryTruths";
import { actionForFoundation } from "./becomingActions";

export type FoundationChain = {
  /** The themes the identity resolved to. Empty when it means nothing to us. */
  themes:   ProverbTheme[];
  passage:  ProverbPassage | null;
  /** Where the Scripture came from — today's chapter, or the broader Bible. */
  source:   ScriptureSource;
  carry:    CarryTruth | null;
  action:   BecomingAction | null;
};

export type ChainInput = {
  dateKey: string;
  identity?: string | null;
  /** Overrides the Scripture step — used once RECEIVE has been completed. */
  passage?: ProverbPassage | null;
  faithEnabled?: boolean;
  recentScriptureIds?: readonly string[];
  recentActionIds?: readonly string[];
};

/**
 * Build today's Foundation from the identity.
 *
 * `passage` is passed in once the day has a saved verse, so the rest of the
 * chain is built from the Scripture the user ACTUALLY received rather than from
 * whatever the selector would choose now. That is what keeps CARRY and LIVE
 * attached to a Foundation the user is midway through.
 */
export function buildFoundation(o: ChainInput): FoundationChain {
  const themes = themesForIdentity(o.identity);

  const chosen = o.passage
    ? { passage: o.passage, source: "todays_chapter" as ScriptureSource }
    : scriptureForIdentity({
        dateKey: o.dateKey, identity: o.identity, recentIds: o.recentScriptureIds,
      });

  const carry = carryTruthFor({
    passage: chosen.passage, identity: o.identity, dateKey: o.dateKey,
  });

  const action = actionForFoundation({
    identity: o.identity,
    // The themes the identity and the verse agreed on lead, so LIVE practices
    // the same thing CARRY is about rather than the identity in general.
    themes: carry ? [carry.theme, ...themes.filter(t => t !== carry.theme)] : themes,
    dateKey: o.dateKey,
    faithEnabled: o.faithEnabled,
    recentIds: o.recentActionIds,
  });

  return { themes, passage: chosen.passage, source: chosen.source, carry, action };
}

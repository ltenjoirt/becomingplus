// ─────────────────────────────────────────────────────────────────────────────
// Today's Foundation Scripture, wired to the user.
//
// One hook, used by every surface that shows it — the RECEIVE step and Home's
// preview of it — so the two can never disagree about what today's verse is.
// The selection itself lives in `lib/proverbOfTheDay`; this only gathers the
// three inputs it needs from the contexts that already hold them:
//
//   • the areas chosen at onboarding      → users/{id}.growthAreas
//   • the ids received on previous days   → users/{id}/todayFlow/*
//   • today's own record                  → the saved id always wins
//
// ── `ready` matters ──────────────────────────────────────────────────────────
//
// The draw skips recently-seen passages, so it cannot be trusted until the day
// history has loaded — drawing early and redrawing after the snapshot arrives
// would change the verse under the user, which is the one thing a daily
// Scripture must never do. Callers show a placeholder until `ready`.
//
// Nothing here writes. The day's record is created when the user completes
// RECEIVE, not when a verse is resolved for display.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo } from "react";

import { useUser } from "../context/UserContext";
import { useToday } from "../context/TodayContext";
import { useLocalDateKey } from "./dailyCycle";
import { recentScriptureIds } from "./todayFlow";
import { foundationScripture, RECENT_SCRIPTURE_WINDOW } from "./proverbOfTheDay";
import { scriptureForIdentity, type ScriptureSource } from "./identityScripture";
import { buildFoundation, type FoundationChain } from "./foundationChain";
import { faithEnabled } from "../constants/onboardingContent";
import { scriptureFitsIdentity } from "./todayFlow";
import { migrateGrowthAreas } from "../constants/becomingAreas";
import type { ProverbPassage } from "../constants/proverbs";

export type FoundationToday = FoundationScripture & {
  /** Today's carried truth — given, never chosen. */
  carry: FoundationChain["carry"];
  /** Today's one action, drawn for the same identity and truth. */
  action: FoundationChain["action"];
};

export type FoundationScripture = {
  /** Today's passage, or null until `ready`. */
  passage: ProverbPassage | null;
  /** False while the day history is still loading. */
  ready: boolean;
  /** Where it came from. For diagnostics and tests, not shown to the user. */
  source?: ScriptureSource | "saved" | "growth_areas";
};

/**
 * @param identityOverride
 *   Resolve the Foundation for a word the user is only LOOKING at, rather than
 *   the one recorded on the day. Used by the Foundation feed's identity header,
 *   where tapping a different word has to re-answer the whole day before
 *   anything is committed.
 *
 *   Optional and defaulted, so every existing caller is unchanged. It exists as
 *   a parameter rather than a second copy of this logic in the screen precisely
 *   because of the rule at the top of this file: one hook, so two surfaces can
 *   never disagree about what today's verse is.
 */
export function useFoundationScripture(identityOverride?: string): FoundationScripture {
  const { user } = useUser();
  const { today, days, loading } = useToday();
  const dateKey = useLocalDateKey();          // re-runs at local midnight

  // Stored areas may still hold the legacy 9-area vocabulary; migrate on read,
  // exactly as the rest of the app does. No document is rewritten.
  const areas = useMemo(
    () => migrateGrowthAreas(user?.growthAreas as string[] | undefined),
    [user?.growthAreas],
  );

  const recentIds = useMemo(
    () => recentScriptureIds(days, dateKey, RECENT_SCRIPTURE_WINDOW),
    [days, dateKey],
  );

  // BECOME comes first now, so the identity is the primary signal. A saved
  // verse is only honoured while it still belongs to the recorded identity —
  // going back and choosing a different word before the day is finished has to
  // change what is received, or RECEIVE would be answering a question the user
  // has already withdrawn.
  const committed = today?.identity;
  const preview   = identityOverride?.trim() || "";
  const identity  = preview || committed;
  // A saved verse is the one RECEIVE recorded for the COMMITTED word. While a
  // different word is being previewed it must not be honoured, or the preview
  // would show the old identity's Scripture under the new identity's name.
  const previewing = !!preview && preview !== (committed?.trim() || "");
  const saved = !previewing && scriptureFitsIdentity(today) ? today.scriptureId : undefined;

  return useMemo(() => {
    // A received verse is a recorded fact and needs no history to resolve, so
    // it is honoured even while the rest is still loading.
    if (!saved && loading) return { passage: null, ready: false };

    // 1. The identity's own Scripture — today's chapter first, broader Bible
    //    only where the chapter genuinely has nothing to say.
    if (!saved) {
      const chosen = scriptureForIdentity({ dateKey, identity, recentIds });
      if (chosen.passage) return { passage: chosen.passage, ready: true, source: chosen.source };
    }

    // 2. No identity, or nothing recognisable in it: the date-and-areas
    //    selection this step already used. A real verse, chosen a defensible
    //    way, rather than a forced one.
    return {
      passage: foundationScripture(saved, { dateKey, areas, recentIds }),
      ready: true,
      source: saved ? "saved" : "growth_areas",
    };
  }, [saved, identity, loading, dateKey, areas, recentIds]);
}


/**
 * The whole Foundation for today: Scripture, truth, action.
 *
 * One hook so the four steps cannot disagree about what today is. It builds
 * downstream of whatever RECEIVE resolved to — including a verse already saved
 * — so CARRY and LIVE are always about the Scripture actually on the screen.
 *
 * Nothing here writes. Each step persists its own answer when its CTA is
 * pressed, exactly as before.
 */
export function useFoundationToday(identityOverride?: string): FoundationToday {
  const { user } = useUser();
  const { today, recentActionIds } = useToday();
  const dateKey = useLocalDateKey();
  const scripture = useFoundationScripture(identityOverride);

  // The whole chain follows the previewed word, not just the verse — the truth
  // and the action are drawn FROM the identity, so a preview that changed only
  // the Scripture would show one identity's verse beside another's action.
  const identity = identityOverride?.trim() || today?.identity;
  const faithOn  = faithEnabled(user?.faithPreference);

  return useMemo(() => {
    if (!scripture.ready || !scripture.passage) {
      return { ...scripture, carry: null, action: null };
    }
    const chain = buildFoundation({
      dateKey,
      identity,
      passage: scripture.passage,
      faithEnabled: faithOn,
      recentActionIds,
    });
    return { ...scripture, carry: chain.carry, action: chain.action };
  }, [scripture.passage?.id, scripture.ready, identity, dateKey, faithOn, recentActionIds]);
}

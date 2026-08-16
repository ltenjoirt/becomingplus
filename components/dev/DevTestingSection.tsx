import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, deleteDoc, enableNetwork, disableNetwork, waitForPendingWrites } from "firebase/firestore";
import { useRouter } from "expo-router";
import { db } from "../../lib/firebase";
import { useTheme } from "../../context/ThemeContext";
import { useUser } from "../../context/UserContext";
import { useToday } from "../../context/TodayContext";
import { useStreak } from "../../context/StreakContext";
import { useInspiration } from "../../context/InspirationContext";
import { useSelfChallenge } from "../../context/SelfChallengeContext";
import { DevDataModal, type DevDataView } from "./DevDataModal";

import {
  hydrate, formationSummary, advance,
  withScripture, withCarryTruth, withIdentity, withAction, withLived, withActionDone,
  STEP_ORDER, FLOW_VERSION,
  withEveningReflection,
  type TodayState,
} from "../../lib/todayFlow";
import { BECOMING_ACTIONS, actionById } from "../../constants/becomingActions";
import { proverbForDay, chapterForDate } from "../../lib/proverbOfTheDay";
import { getFeaturedInspiration, isSaved } from "../../lib/inspiration";
import { CATEGORY_LABEL } from "../../constants/inspiration";
import { faithEnabled } from "../../constants/onboardingContent";
import { devOverrides } from "../../lib/devOverrides";
import { advanceDays, resetDevClock, devNow, devTodayStr, isDevClockShifted, getDevClockOffsetMs } from "../../lib/devClock";
import { buildSeedDay, seedRange, isSeeded, type SeedDepth } from "../../lib/devSeed";
import { challengeLabel } from "../../lib/selfChallenge";
import { startupDestination } from "../../lib/startupRouting";
import {
  formatReflectionTime, toReflectionTime, isReflectionTimeReached,
  reflectionCardState, DEFAULT_REFLECTION_TIME,
} from "../../lib/reflectionTime";
import { PERSONAL_BEST_ACTIVITIES } from "../../constants/challengeContent";

// ─────────────────────────────────────────────────────────────────────────────
// Becoming+ Development Testing.
//
// Every tool drives the SAME state the product does. There is no parallel dev
// store anywhere in this file:
//
//   Formation  → TodayContext.save() with the real lib/todayFlow reducers, which
//                writes users/{accountId}/todayFlow/{date} and the AsyncStorage
//                mirror. The live onSnapshot listener updates every screen.
//   History    → the same save() for past dates, marked `devSeeded` so clearing
//                test data can never reach a genuine day.
//   Inspiration→ nothing to reset: the daily assignment is a pure function of the
//                date, so "reset" and "force new" move the DEV-ONLY nudge in
//                lib/devOverrides. Production still has exactly one per day.
//   Date/Time  → lib/devClock, the app's single clock. Shifting it moves
//                formation, inspiration, calendar and history together, because
//                they all already read it.
//   Bookmarks  → InspirationContext, i.e. users/{accountId}/savedInspirations.
//
// Everything Us+ is gone with its features: check-in, devotional, gratitude,
// play together, games, pairing, partner simulation, celebration windows.
// ─────────────────────────────────────────────────────────────────────────────

type DevAction = {
  label: string;
  run: () => Promise<string>;
  /** Read-only inspection — opens the data modal, no confirm. */
  inspect?: boolean;
  destructive?: boolean;
  /** Non-destructive mutation that does not need a confirm. */
  noConfirm?: boolean;
};
type DevCategory = { title: string; actions: DevAction[] };

const SAMPLE_REFLECTION = {
  didLiveItAnswer:   "mostly" as const,
  didLiveItNotes:    "Held it together until about four, then let one email set the tone.",
  memorableMoment:   "A colleague covered for me without making it a favour.",
  carryIntoTomorrow: "Deal with the hard message first instead of circling it.",
};

export function DevTestingSection({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { user, accountId, resetOnboardingOnly, sessionActive, everOnboarded, isLoaded, onboardingComplete, setReflectionTime } = useUser();
  const { days, save } = useToday();
  const { streak, recordActivity, devMarkActive } = useStreak();
  const { saved, toggleSaved } = useInspiration();
  const challenge = useSelfChallenge();

  const [toast, setToast] = useState<string | null>(null);
  const [dataView, setDataView] = useState<DevDataView | null>(null);

  if (!__DEV__) return null;

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2600); };
  const need = <T,>(v: T | null | undefined, msg: string): T => {
    if (v == null) throw new Error(msg); return v;
  };

  const dateKey = devTodayStr();
  const faithOn = faithEnabled(user?.faithPreference);
  const state = hydrate(days.find(d => d.date === dateKey), dateKey, new Date());

  const go = (path: string) => { onClose(); setTimeout(() => router.push(path as any), 80); };
  const reloadHome = () => { onClose(); setTimeout(() => router.replace("/(tabs)" as any), 80); };

  // ── Formation primitives — the production reducers, nothing bespoke ────────
  const stepTo = async (
    build: (s: TodayState) => TodayState,
  ) => { await save(advance(build(state), new Date())); };

  const completeReceive = (s: TodayState) => {
    if (s.scriptureRef) return s;
    const p = proverbForDay(new Date());
    return withScripture(s, p?.id ?? `proverbs-${chapterForDate(new Date())}`,
      p?.reference ?? `Proverbs ${chapterForDate(new Date())}`);
  };
  const completeCarry   = (s: TodayState) => withCarryTruth(s, s.truth ?? "Do the hard thing first.");
  const completeBecome  = (s: TodayState) => withIdentity(s, s.identity ?? "Attentive");
  const completeLive    = (s: TodayState) => {
    const a = BECOMING_ACTIONS[0];
    return withLived(withAction(s, s.actionId ?? a.id, s.actionArea ?? a.area), new Date());
  };
  const fullFormation = (s: TodayState) =>
    completeLive(completeBecome(completeCarry(completeReceive(s))));

  /** Write a range of past days through the real save path. */
  const seedDays = async (count: number) => {
    const keys = seedRange(dateKey, count);
    const written: string[] = [];
    for (const key of keys) {
      const day = buildSeedDay(key);
      await save(day);
      // A day that never got past Receive is not "active" — seeding should not
      // paint the calendar fuller than the history it just created.
      if (day.step !== STEP_ORDER[0]) written.push(key);
    }
    devMarkActive(written);
    return keys.length;
  };

  /** Open a past day built to a known shape. */
  const openSeededDay = async (opts: { depth?: SeedDepth; withReflection?: boolean }) => {
    const key = seedRange(dateKey, 1)[0];
    await save(buildSeedDay(key, opts));
    go(`/daily-recap?date=${key}`);
    return key;
  };

  /**
   * Reset today's Foundation — progress only.
   *
   * Writes a fresh record for TODAY through the same `save` the flow uses, which
   * now REPLACES the document rather than merging into it. That is the whole
   * fix: the old write left `truth`, `identity`, `actionId` and `livedAt` in
   * Firestore, and the snapshot listener promptly restored the completed state.
   *
   * Deliberately untouched: the day's Inspiration (computed from the date, never
   * stored), every other date, and the streak history. Only this document is
   * rewritten, so nothing else can be caught by it.
   *
   * Reports the real outcome so the toast cannot claim a reset that did not
   * persist.
   */
  const resetFoundation = async () => {
    const ok = await save({ date: dateKey, step: STEP_ORDER[0], flowVersion: FLOW_VERSION });
    if (!ok) throw new Error("the write did not reach Firestore");
    return "Today's Foundation reset.";
  };

  /**
   * Remove ONLY days this menu created.
   *
   * `devSeeded` is the whole safety mechanism: a day the user actually lived
   * never carries the marker, so this cannot reach real data.
   */
  const clearSeeded = async () => {
    const cid = need(accountId, "Not signed in");
    const seeded = days.filter(isSeeded);
    for (const d of seeded) {
      await deleteDoc(doc(db, "users", cid, "todayFlow", d.date)).catch(() => {});
    }
    return seeded.length
      ? `Removed ${seeded.length} seeded day(s). Real days untouched.`
      : "No seeded days to remove.";
  };

  const show = (view: DevDataView) => { setDataView(view); return view.title; };
  const ts = (v?: string) => (v ? new Date(v).toLocaleString() : null);

  const CATEGORIES: DevCategory[] = [
    {
      title: "Daily Formation",
      actions: [
        { label: "Reset Today's Foundation", destructive: true, run: resetFoundation },
        { label: "Complete Receive", noConfirm: true, run: async () => {
          await stepTo(completeReceive); return "Receive complete.";
        } },
        { label: "Complete Choose", noConfirm: true, run: async () => {
          await stepTo(s => completeCarry(completeReceive(s))); return "Choose complete.";
        } },
        { label: "Complete Become", noConfirm: true, run: async () => {
          await stepTo(s => completeBecome(completeCarry(completeReceive(s)))); return "Become complete.";
        } },
        { label: "Complete Live", noConfirm: true, run: async () => {
          await stepTo(fullFormation);
          await recordActivity().catch(() => {});
          return "Live complete — the day is now in progress.";
        } },
        { label: "Complete Entire Formation", noConfirm: true, run: async () => {
          await save(advance(withActionDone(fullFormation(state), true, new Date()), new Date()));
          await recordActivity().catch(() => {});
          return "Formation completed end to end.";
        } },
        { label: "View Current Formation State", inspect: true, run: async () => {
          const summary = formationSummary(state);
          const action = state.actionId ? actionById(state.actionId) : undefined;
          return show({
            title: "Formation State",
            rows: [
              { label: "Date", value: state.date || null },
              { label: "Step", value: state.step },
              { label: "Received", value: state.scriptureRef ?? null },
              { label: "Scripture id", value: state.scriptureId ?? null },
              { label: "Truth", value: state.truth ?? null },
              { label: "Identity", value: state.identity ?? null },
              { label: "Action", value: action?.action ?? state.actionId ?? null },
              { label: "Action area", value: state.actionArea ?? null },
              { label: "Receive complete", value: state.scriptureRef ? "yes" : "no" },
              { label: "Choose complete", value: state.truth ? "yes" : "no" },
              { label: "Become complete", value: state.identity ? "yes" : "no" },
              { label: "Live complete", value: state.livedAt ? "yes" : "no" },
              { label: "Action marked done", value: state.actionCompleted ? "yes" : "no" },
              { label: "Overall", value: `${summary.status} (${summary.doneCount} of ${summary.total})` },
              { label: "Started at", value: ts(state.startedAt) },
              { label: "Lived at", value: ts(state.livedAt) },
              { label: "Action completed at", value: ts(state.actionCompletedAt) },
              { label: "Reflection completed at", value: ts(state.reflection?.completedAt) },
              { label: "Dev seeded", value: isSeeded(state) ? "yes" : "no" },
            ],
            footnote: "users/{accountId}/todayFlow/{date}, mirrored to AsyncStorage.",
          });
        } },
      ],
    },
    {
      title: "Today's Inspiration",
      actions: [
        { label: "Reset Today's Inspiration", noConfirm: true, run: async () => {
          devOverrides.resetInspiration();
          return "Back to the real assignment for today.";
        } },
        { label: "Force New Test Inspiration", noConfirm: true, run: async () => {
          devOverrides.nudgeInspiration(1);
          const next = getFeaturedInspiration(faithOn);
          return next ? `Now showing ${CATEGORY_LABEL[next.category]}.` : "No inspiration available.";
        } },
        { label: "Open Think About It State", noConfirm: true, run: async () => {
          devOverrides.setForceThinkAboutIt(true);
          go("/inspiration");
          return "Opening on the Think About It face.";
        } },
        { label: "Reset Inspiration Card Face", noConfirm: true, run: async () => {
          devOverrides.setForceThinkAboutIt(false);
          return "Cards will open on the inspiration again.";
        } },
        { label: "View Inspiration State", inspect: true, run: async () => {
          const item = getFeaturedInspiration(faithOn);
          if (!item) return show({ title: "Inspiration State", rows: [{ label: "Featured", value: null }] });
          return show({
            title: "Inspiration State",
            rows: [
              { label: "Assigned date", value: dateKey },
              { label: "Inspiration id", value: item.id },
              { label: "Category", value: CATEGORY_LABEL[item.category] },
              { label: "Inspiration", value: item.inspiration },
              { label: "Source / reference", value: item.reference ?? null },
              { label: "Think About It", value: item.reflection },
              { label: "Bookmarked", value: isSaved(saved, item.id) ? "yes" : "no" },
              { label: "Faith content", value: faithOn ? "on" : "off" },
              { label: "Dev nudge", value: String(devOverrides.getState().inspirationNudge) },
            ],
            footnote: "Assignment is computed from the local date — nothing is stored. Bookmarks live in users/{accountId}/savedInspirations.",
          });
        } },
        { label: "Bookmark Today's Inspiration", noConfirm: true, run: async () => {
          const item = need(getFeaturedInspiration(faithOn), "No inspiration today");
          const nowSaved = await toggleSaved(item);
          return nowSaved ? "Bookmarked." : "Bookmark removed.";
        } },
      ],
    },
    {
      title: "Reflection",
      actions: [
        { label: "Open Evening Reflection", noConfirm: true, run: async () => {
          go("/today"); return "Opening Today at its stored step.";
        } },
        { label: "Force Reflection Available", noConfirm: true, run: async () => {
          await save(advance(fullFormation(state), new Date()));
          return "Day is Live — Reflect on today is now offered.";
        } },
        { label: "Save Sample Reflection", noConfirm: true, run: async () => {
          const lived = advance(fullFormation(state), new Date());
          await save(withEveningReflection(lived, SAMPLE_REFLECTION, new Date()));
          return "Sample reflection saved for today.";
        } },
        { label: "Clear Today's Reflection", destructive: true, run: async () => {
          const { reflection, ...rest } = state;
          await save({ ...rest, step: state.livedAt ? "living" : rest.step });
          return "Today's reflection cleared.";
        } },
        { label: "View Reflection State", inspect: true, run: async () => {
          const r = state.reflection;
          return show({
            title: "Reflection State",
            rows: [
              { label: "Date", value: state.date || null },
              { label: "Written", value: r ? "yes" : "no" },
              { label: "Grateful for", value: r?.grateful ?? null },
              { label: "Where to grow", value: r?.better ?? null },
              { label: "Saw God", value: r?.sawGod ?? null },
              { label: "Completed at", value: ts(r?.completedAt) },
              { label: "Offered yet", value: state.step === "living" || !!r ? "yes" : "no — day is not Live" },
            ],
            footnote: "Stored on the same todayFlow document as the formation. There is no time-of-day gate in production — Reflect is offered once the day is Live.",
          });
        } },
      ],
    },
    {
      title: "Reflection Time",
      actions: [
        { label: "Set Reflection Time to Now", noConfirm: true, run: async () => {
          const n = devNow();
          setReflectionTime(toReflectionTime(n.getHours(), n.getMinutes()));
          return `Reflection time is now ${formatReflectionTime(toReflectionTime(n.getHours(), n.getMinutes()))}.`;
        } },
        { label: "Set Reflection Time + 1 Minute", noConfirm: true, run: async () => {
          const n = new Date(devNow().getTime() + 60_000);
          const t = toReflectionTime(n.getHours(), n.getMinutes());
          setReflectionTime(t);
          return `Card appears at ${formatReflectionTime(t)} — watch it arrive.`;
        } },
        { label: "Force Reflect Tonight Available", noConfirm: true, run: async () => {
          setReflectionTime("00:00");
          return "Reflection time set to midnight — the card is available now.";
        } },
        { label: "Force Reflect Tonight Complete", noConfirm: true, run: async () => {
          await save(withEveningReflection(state, {
            didLiveItAnswer: "mostly",
            didLiveItNotes: "Marked complete from the development menu.",
          }, devNow()));
          return "Reflection marked complete for today.";
        } },
        { label: "Reset Today's Reflection", destructive: true, run: async () => {
          const { reflection, ...rest } = state;
          await save({ ...rest, step: state.livedAt ? "living" : rest.step });
          return "Today's reflection cleared — the card returns to Reflect Tonight.";
        } },
        { label: "Reset Reflection Time to Default", noConfirm: true, run: async () => {
          setReflectionTime(DEFAULT_REFLECTION_TIME);
          return `Back to ${formatReflectionTime(DEFAULT_REFLECTION_TIME)}.`;
        } },
        { label: "View Reflection Schedule State", inspect: true, run: async () => {
          const now = devNow();
          const time = user?.reflectionTime;
          const reached = isReflectionTimeReached(time, now);
          const foundationComplete = formationSummary(state).status === "complete";
          const reflectionComplete = !!state.reflection?.reflectionCompleted;
          const card = reflectionCardState({
            timeReached: reached, foundationComplete, reflectionComplete,
          });
          return show({
            title: "Reflection Schedule",
            rows: [
              { label: "Device time", value: now.toLocaleTimeString() },
              { label: "App date", value: dateKey },
              { label: "Configured reflectionTime", value: formatReflectionTime(time) },
              { label: "Stored value", value: time ?? "not set (using default)" },
              { label: "foundationCompleted", value: foundationComplete ? "yes" : "no" },
              { label: "reflectionAvailable", value: reached ? "yes" : "no — before the chosen time" },
              { label: "reflectionCompleted", value: reflectionComplete ? "yes" : "no" },
              { label: "Expected card state", value: card },
            ],
            footnote: "Availability is computed from the clock — nothing is scheduled or stored, so reopening late still shows the card.",
          });
        } },
      ],
    },
    {
      title: "Calendar & History",
      actions: [
        { label: "Seed Past 7 Days", run: async () => `Seeded ${await seedDays(7)} days of history.` },
        { label: "Seed Past 30 Days", run: async () => `Seeded ${await seedDays(30)} days of history.` },
        { label: "Open Yesterday's Recap", noConfirm: true, run: async () => {
          const key = seedRange(dateKey, 1)[0];
          go(`/daily-recap?date=${key}`);
          return `Opening ${key}.`;
        } },
        { label: "Test Completed Past Day", run: async () =>
          `Opening a completed day (${await openSeededDay({ depth: "complete", withReflection: false })}).` },
        { label: "Test Incomplete Past Day", run: async () =>
          `Opening a partial day (${await openSeededDay({ depth: "partial" })}).` },
        { label: "Test Past Day With Reflection", run: async () =>
          `Opening a reflected day (${await openSeededDay({ depth: "complete", withReflection: true })}).` },
        { label: "Test Past Day Without Reflection", run: async () =>
          `Opening a day with no reflection (${await openSeededDay({ depth: "complete", withReflection: false })}).` },
        { label: "Clear Seeded History", destructive: true, run: clearSeeded },
        { label: "View Calendar History Data", inspect: true, run: async () => {
          const seeded = days.filter(isSeeded).length;
          const withRefl = days.filter(d => d.reflection).length;
          const complete = days.filter(d => formationSummary(d).status === "complete").length;
          return show({
            title: "Calendar History",
            rows: [
              { label: "Stored days", value: String(days.length) },
              { label: "Completed", value: String(complete) },
              { label: "With a reflection", value: String(withRefl) },
              { label: "Dev seeded", value: String(seeded) },
              { label: "Genuine days", value: String(days.length - seeded) },
              { label: "Streak history entries", value: String((streak.history ?? []).length) },
              { label: "Earliest", value: days.length ? [...days].map(d => d.date).sort()[0] : null },
              { label: "Latest", value: days.length ? [...days].map(d => d.date).sort().slice(-1)[0] : null },
            ],
          });
        } },
      ],
    },
    {
      title: "Challenge Yourself",
      // Every one of these goes through SelfChallengeContext — the same store
      // the production screens read, so the UI updates the moment they run.
      actions: [
        { label: "Create Hard Thing Challenge", noConfirm: true, run: async () => {
          await challenge.accept({
            type: "hard_thing", title: "Have the conversation you keep postponing.",
            linkedBeing: state.identity,
          });
          return "Hard Thing accepted for today.";
        } },
        { label: "Create Do It Now Challenge", noConfirm: true, run: async () => {
          await challenge.accept({
            type: "do_it_now", title: "Put away five things.", linkedBeing: state.identity,
          });
          return "Do It Now accepted for today.";
        } },
        { label: "Create Beat Yesterday Challenge", noConfirm: true, run: async () => {
          const a = PERSONAL_BEST_ACTIVITIES[1];   // pages read
          const best = challenge.bestFor(a.id);
          const previous = best?.record ?? 10;
          await challenge.accept({
            type: "beat_yesterday", title: `${a.label}: ${previous + 1}+ ${a.unit}`,
            linkedBeing: state.identity, measurementType: a.id,
            previousValue: previous, targetValue: previous + 1,
          });
          return `Beat Yesterday accepted — target ${previous + 1} ${a.unit}.`;
        } },
        { label: "Create Test Personal Best", noConfirm: true, run: async () => {
          const a = PERSONAL_BEST_ACTIVITIES[1];
          const r = await challenge.recordResult({
            id: a.id, activity: a.label, unit: a.unit, value: 12,
          });
          return `Recorded 12 ${a.unit}${r.isRecord ? " — new record." : "."}`;
        } },
        { label: "Force Personal Best Record", noConfirm: true, run: async () => {
          const a = PERSONAL_BEST_ACTIVITIES[1];
          const current = challenge.bestFor(a.id)?.record ?? 0;
          const r = await challenge.recordResult({
            id: a.id, activity: a.label, unit: a.unit, value: current + 7,
          });
          return `New record: ${r.best.record} ${a.unit} (was ${r.previous ?? "none"}).`;
        } },
        { label: "Mark Active Challenge Complete", noConfirm: true, run: async () => {
          const active = challenge.today.activeChallenge;
          if (!active) throw new Error("no active challenge");
          await challenge.complete(active.id);
          return `${challengeLabel(active.type)} marked complete.`;
        } },
        { label: "Clear Active Challenge", destructive: true, run: async () => {
          if (!challenge.today.activeChallenge) return "Nothing active to clear.";
          await challenge.clearActive();
          return "Active challenge cleared.";
        } },
        { label: "Simulate 7 Days of Challenge History", run: async () => {
          // Straight through `accept` + `complete`, so seeded days are ordinary
          // records — there is no dev-only shape for the UI to treat specially.
          const types = ["hard_thing", "do_it_now", "beat_yesterday"] as const;
          for (let i = 0; i < 7; i++) {
            const c = await challenge.accept({
              type: types[i % types.length],
              title: [
                "Made the call I kept avoiding.", "Cleared one surface.",
                "Read one more page than yesterday.",
              ][i % 3],
              linkedBeing: state.identity,
            });
            await challenge.complete(c.id, i % 3 === 2 ? 10 + i : undefined);
          }
          return "Seeded 7 completed challenges.";
        } },
        { label: "View Challenge State", inspect: true, run: async () => {
          const a = challenge.today.activeChallenge;
          return show({
            title: "Challenge State",
            rows: [
              { label: "Date", value: challenge.today.date || null },
              { label: "Active challenge", value: a ? challengeLabel(a.type) : null },
              { label: "Title", value: a?.title ?? null },
              { label: "Linked being", value: a?.linkedBeing ?? state.identity ?? null },
              { label: "Status", value: a?.status ?? null },
              { label: "Previous value", value: a?.previousValue != null ? String(a.previousValue) : null },
              { label: "Target value", value: a?.targetValue != null ? String(a.targetValue) : null },
              { label: "Completed today", value: String(challenge.today.completedChallenges.length) },
              { label: "Personal bests tracked", value: String(challenge.personalBests.length) },
              { label: "Challenges stored", value: String(challenge.challenges.length) },
            ],
            footnote: "users/{accountId}/selfChallenges and users/{accountId}/personalBests.",
          });
        } },
        { label: "View Challenge History", inspect: true, run: async () => show({
          title: "Challenge History",
          rows: challenge.history.length === 0
            ? [{ label: "History", value: null }]
            : challenge.history.flatMap(d => d.challenges.map(c => ({
                label: `${d.date} · ${challengeLabel(c.type)}`,
                value: c.resultValue != null ? `${c.title} (${c.resultValue})` : c.title,
              }))),
        }) },
        { label: "Reset Challenge Data", destructive: true, run: async () => {
          await challenge.resetAll();
          return "All challenge data and personal bests cleared.";
        } },
      ],
    },
    {
      title: "Date & Time",
      actions: [
        { label: "Go Back One Day", noConfirm: true, run: async () => { advanceDays(-1); return `Now simulating ${devTodayStr()}.`; } },
        { label: "Advance One Day", noConfirm: true, run: async () => { advanceDays(1); return `Now simulating ${devTodayStr()}.`; } },
        { label: "Advance Seven Days", noConfirm: true, run: async () => { advanceDays(7); return `Now simulating ${devTodayStr()}.`; } },
        { label: "Advance to Tomorrow", noConfirm: true, run: async () => { advanceDays(1); return `Now simulating ${devTodayStr()}.`; } },
        { label: "Reset Mock Date to Today", noConfirm: true, run: async () => { resetDevClock(); return "Clock back to real time."; } },
      ],
    },
    {
      title: "Startup Testing",
      // Each of these puts the app into the state a launch would find, then
      // sends you Home so the next cold start behaves like the case named.
      actions: [
        { label: "Test Fresh Install Startup", destructive: true, run: async () => {
          resetOnboardingOnly();
          reloadHome();
          return "Onboarding incomplete — next launch opens onboarding.";
        } },
        { label: "Test Onboarding Complete Startup", noConfirm: true, run: async () => {
          reloadHome();
          return "Onboarded — next launch opens Today.";
        } },
        { label: "Test Foundation Incomplete Startup", noConfirm: true, run: async () => {
          await save({ date: dateKey, step: STEP_ORDER[0], flowVersion: FLOW_VERSION });
          reloadHome();
          return "Foundation cleared — Today shows the RECEIVE card.";
        } },
        { label: "Test Foundation Complete Startup", noConfirm: true, run: async () => {
          await save(advance(withActionDone(fullFormation(state), true, new Date()), new Date()));
          reloadHome();
          return "Foundation complete — Today still opens on Today.";
        } },
        { label: "Test Reflection Available Startup", noConfirm: true, run: async () => {
          await save(advance(fullFormation(state), new Date()));
          reloadHome();
          return "Day is Live — Reflect is offered, never forced open.";
        } },
        { label: "View Startup Routing State", inspect: true, run: async () => {
          const decision = startupDestination({
            isLoaded,
            onboardingComplete,
            profileOnboardingCompleted: user?.onboardingCompleted === true,
    hasFirstName: !!(user?.firstName ?? user?.name)?.trim(),
          });
          const summary = formationSummary(state);
          return show({
            title: "Startup Routing",
            rows: [
              { label: "Local state loaded", value: isLoaded ? "yes" : "no" },
              { label: "onboardingComplete (session)", value: onboardingComplete ? "yes" : "no" },
              { label: "onboardingCompleted (profile)", value: user?.onboardingCompleted ? "yes" : "no" },
              { label: "App date", value: dateKey },
              { label: "Foundation", value: `${state.step} · ${summary.status}` },
              { label: "Foundation complete", value: summary.status === "complete" ? "yes" : "no" },
              { label: "Reflection written", value: state.reflection ? "yes" : "no" },
              { label: "Firebase session (not used for routing)", value: sessionActive ? "yes" : "no" },
              { label: "Ever onboarded, device (not used for routing)", value: everOnboarded ? "yes" : "no" },
              { label: "Startup destination", value: decision.destination },
              { label: "Reason", value: decision.reason },
            ],
            footnote: "Daily state and session state are listed for context only — neither is an input to the decision. Becoming+ routes on local onboarding state alone. See lib/startupRouting.",
          });
        } },
      ],
    },
    {
      title: "Data & Sync",
      actions: [
        { label: "Refresh Firestore", noConfirm: true, run: async () => {
          await disableNetwork(db); await enableNetwork(db); return "Firestore reconnected.";
        } },
        { label: "Force Sync", noConfirm: true, run: async () => {
          await waitForPendingWrites(db); await enableNetwork(db); return "Pending writes flushed.";
        } },
        { label: "Clear Local Cache", destructive: true, run: async () => {
          await AsyncStorage.clear(); reloadHome(); return "Local cache cleared.";
        } },
        { label: "View Today's Firestore Document", inspect: true, run: async () => {
          const cid = need(accountId, "Not signed in");
          const snap = await getDoc(doc(db, "users", cid, "todayFlow", dateKey));
          if (!snap.exists()) {
            return show({
              title: `todayFlow/${dateKey}`,
              rows: [{ label: "Document", value: null }],
              footnote: "No document yet — the day has not been started.",
            });
          }
          const d = snap.data() as Record<string, unknown>;
          return show({
            title: `todayFlow/${dateKey}`,
            rows: Object.keys(d).sort().map(k => ({
              label: k,
              value: typeof d[k] === "object" ? JSON.stringify(d[k], null, 1) : String(d[k]),
            })),
            footnote: `users/${cid}/todayFlow/${dateKey}`,
          });
        } },
        { label: "View User Growth Data", inspect: true, run: async () => show({
          title: "User Growth",
          rows: [
            { label: "Signed in", value: accountId ? "yes" : "no" },
            { label: "Faith content", value: faithOn ? "on" : "off" },
            { label: "Current streak", value: String(streak.personal) },
            { label: "Best streak", value: String(streak.personalBest) },
            { label: "Active days recorded", value: String((streak.history ?? []).length) },
            { label: "Days stored", value: String(days.length) },
            { label: "Saved inspirations", value: String(Object.keys(saved).length) },
          ],
        }) },
        { label: "View Current Daily State", inspect: true, run: async () => show({
          title: "Current Daily State",
          rows: [
            { label: "App date", value: dateKey },
            { label: "Clock shifted", value: isDevClockShifted() ? `yes (${Math.round(getDevClockOffsetMs() / 86_400_000)}d)` : "no" },
            { label: "Formation step", value: state.step },
            { label: "Formation status", value: formationSummary(state).status },
            { label: "Reflection written", value: state.reflection ? "yes" : "no" },
            { label: "Featured inspiration", value: getFeaturedInspiration(faithOn)?.id ?? null },
            { label: "Debug labels", value: devOverrides.getState().debugLabels ? "on" : "off" },
          ],
        }) },
      ],
    },
    {
      title: "Developer Utilities",
      actions: [
        { label: "Seed Sample Data", run: async () => {
          const n = await seedDays(14);
          await save(advance(fullFormation(state), new Date()));
          const item = getFeaturedInspiration(faithOn);
          if (item && !isSaved(saved, item.id)) await toggleSaved(item);
          return `Seeded ${n} past days, today in progress, one bookmark.`;
        } },
        { label: "Toggle Debug Labels", noConfirm: true, run: async () =>
          devOverrides.toggleDebugLabels() ? "Debug labels on." : "Debug labels off." },
        { label: "Reset Onboarding", destructive: true, run: async () => {
          // The existing context routine: clears completion and progress and
          // leaves the profile and every piece of app data alone.
          resetOnboardingOnly();
          reloadHome();
          return "Onboarding will show again.";
        } },
      ],
    },
    {
      title: "Destructive Actions",
      // Everything that removes data, gathered in one place. Each entry calls
      // the same function as its counterpart above — no duplicated logic, so a
      // fix in one is a fix in both.
      actions: [
        { label: "Reset Today's Foundation", destructive: true, run: resetFoundation },
        { label: "Clear Today's Reflection", destructive: true, run: async () => {
          const { reflection, ...rest } = state;
          await save({ ...rest, step: state.livedAt ? "living" : rest.step });
          return "Today's reflection cleared.";
        } },
        { label: "Clear Seeded History", destructive: true, run: clearSeeded },
        { label: "Clear Local Cache", destructive: true, run: async () => {
          await AsyncStorage.clear(); reloadHome(); return "Local cache cleared.";
        } },
        { label: "Reset All Becoming+ Test Data", destructive: true, run: async () => {
          const cleared = await clearSeeded();
          await resetFoundation();
          devOverrides.resetAll();
          resetDevClock();
          reloadHome();
          return `Reset: today cleared, overrides and clock reset. ${cleared}`;
        } },
      ],
    },
  ];

  const confirmText = (a: DevAction) =>
    a.label === "Reset All Becoming+ Test Data"
      ? "This clears development and testing data — today's formation, every seeded history day, all dev overrides and the simulated clock — and returns the app to a fresh testing state. Real days you completed yourself are not touched."
      : "This changes real data in your development account.";

  const invoke = (a: DevAction) => {
    const fire = () => {
      a.run()
        .then(msg => { if (!a.inspect) showToast(msg); })
        .catch((e: unknown) => showToast(
          a.label.startsWith("Reset Today's Foundation")
            ? `Couldn't reset today's Foundation — ${(e as Error)?.message ?? "unknown error"}.`
            : `Failed: ${(e as Error)?.message ?? "unknown error"}`,
        ));
    };
    if (a.inspect || a.noConfirm) return fire();
    Alert.alert(
      a.destructive && a.label === "Reset All Becoming+ Test Data"
        ? "Reset Becoming+ test data?"
        : `${a.label}?`,
      confirmText(a),
      [{ text: "Cancel", style: "cancel" },
       { text: a.destructive ? "Reset" : "Run", style: a.destructive ? "destructive" : "default", onPress: fire }],
    );
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.mutedForeground }]}>Testing</Text>

      {isDevClockShifted() && (
        <View style={[styles.clockBanner, { backgroundColor: colors.primarySoft, borderColor: colors.primary + "55" }]}>
          <Text style={[styles.clockText, { color: colors.primaryText }]}>
            Simulating {devTodayStr()} · {Math.round(getDevClockOffsetMs() / 86_400_000)}d offset
          </Text>
        </View>
      )}

      <ScrollView style={styles.list} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
        {CATEGORIES.map(cat => (
          <View key={cat.title} style={{ marginTop: 16 }}>
            <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>{cat.title}</Text>
            <View style={{ gap: 8, marginTop: 8 }}>
              {cat.actions.map(a => (
                <Pressable
                  key={a.label}
                  onPress={() => invoke(a)}
                  accessibilityRole="button"
                  accessibilityLabel={a.label}
                  style={({ pressed }) => [
                    styles.row,
                    { backgroundColor: colors.card, borderColor: a.destructive ? "#DC2626" + "55" : colors.border },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text style={[styles.rowText, { color: a.destructive ? "#DC2626" : colors.foreground }]}>
                    {a.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      {toast && (
        <View style={[styles.toast, { backgroundColor: colors.foreground }]}>
          <Text style={[styles.toastText, { color: colors.background }]} numberOfLines={3}>{toast}</Text>
        </View>
      )}

      <DevDataModal view={dataView} onClose={() => setDataView(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  heading: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1, marginTop: 12 },

  clockBanner: {
    marginTop: 10, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 9,
  },
  clockText: { fontSize: 12.5, fontWeight: "800" },

  list: { flex: 1 },
  groupLabel: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1 },
  row: {
    borderWidth: StyleSheet.hairlineWidth, borderRadius: 12,
    paddingVertical: 13, paddingHorizontal: 14, minHeight: 44, justifyContent: "center",
  },
  rowText: { fontSize: 14.5, fontWeight: "700" },

  toast: {
    position: "absolute", left: 0, right: 0, bottom: 8,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11,
  },
  toastText: { fontSize: 13.5, fontWeight: "700" },
});

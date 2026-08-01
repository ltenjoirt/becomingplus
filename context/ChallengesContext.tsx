import React, { createContext, useContext, useEffect, useState } from "react";
import {
  collection, query, where, onSnapshot, getDocs,
  addDoc, updateDoc, deleteDoc, doc,
} from "../lib/trackedListeners";
import type { Unsubscribe } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { sendConnectionPush } from "../lib/pairingService";
import { gratitudeDayKey } from "../lib/gratitudeDay";

export type ChallengeCategory = "Fitness" | "Nutrition" | "Chores" | "Devotionals" | "Reading" | "Custom";
export type VerificationStatus = "not_required" | "self_confirmed";
// pending = waiting for partner to accept; accepted_confirmation = both accepted, waiting for both to tap Start; declined = partner declined
export type ChallengeStatus = "pending" | "accepted_confirmation" | "active" | "completed" | "expired" | "declined";
export type RecurringSchedule = "none" | "daily" | "weekly" | "monthly";

// Rarity tiers — architecture ready for Legendary Lucky Moments in future
export type LuckyMomentRarity = "lucky" | "epic" | "legendary";

export const CHALLENGE_CATEGORIES: { key: ChallengeCategory; icon: string; color: string }[] = [
  { key: "Fitness",     icon: "barbell-outline",    color: "#F0427A" },
  { key: "Nutrition",   icon: "nutrition-outline",  color: "#22C55E" },
  { key: "Chores",      icon: "home-outline",       color: "#F97316" },
  { key: "Devotionals", icon: "book-outline",       color: "#8B5CF6" },
  { key: "Reading",     icon: "library-outline",    color: "#06B6D4" },
  { key: "Custom",      icon: "sparkles-outline",   color: "#F4724A" },
];

export type LogEntry = {
  player: "p1" | "p2";
  date:   string;
  amount: number;
};

export type CelebrationExtras = {
  luckyMomentTriggered?: boolean;
  luckyMomentRarity?: LuckyMomentRarity;
  doubleOrNothingResult?: string;
  // One-time free re-spin tracking (see components/OutcomeFlow.tsx). Set true the
  // moment the winner/loser spends their single re-spin on that outcome, so it
  // stays consumed across app restarts, reconnects, and on the partner's device.
  rewardReSpun?: boolean;
  consequenceReSpun?: boolean;
};

export type TriviaDifficulty = "easy" | "medium" | "hard";

export type TriviaAnswer = { questionId: string; choiceIndex: number; correct: boolean };

export type TriviaSessionResult = {
  correctCount: number;
  totalMs:      number;
  completedAt:  string;
  answers:      TriviaAnswer[];
};

// Verse Duel: both partners memorize the same fixed verse and self-confirm
// when they've got it — first to mark complete wins (self-confirmation only
// for beta; AI verification is a future addition, not built yet).
export type VerseSessionResult = {
  completedAt: string;
};

// Chore Relay: both partners race through the SAME checklist (chosen by the
// creator at setup, fixed for the life of the challenge) — first to check
// off every item wins. Self-confirmed, same as every other beta mini-flow.
export type ChoreRelayItem = {
  id:    string;
  label: string;
};

// Home Project: an AI-generated, phased checklist — each item records who
// checked it off (doneBy) and who it's assigned to (assignedTo), grouped by
// phase label for the roadmap view.
export type ChecklistItem = {
  id:     string;
  label:  string;
  done:   boolean;
  doneBy?: "p1" | "p2";
  phase?:      string;
  assignedTo?: "p1" | "p2" | "both";
};

export type Challenge = {
  id:           string;
  title:        string;
  category:     ChallengeCategory;
  reward:       string;
  consequence:  string;
  revealMode?:  "mystery" | "revealed";
  dueDate?:     string | null;
  recurring?:   RecurringSchedule;
  p1Progress:   number;
  p2Progress:   number;
  total:        number;
  // Gym Gauntlet adaptive ability balancing — when set, each partner races to
  // THEIR OWN target (scaled from their self-reported fitness baseline)
  // instead of both racing to the same raw `total`. Undefined = classic
  // shared-target race (unaffected — this is additive, not a replacement).
  p1Target?:    number;
  p2Target?:    number;
  verification: VerificationStatus;
  status:       ChallengeStatus;
  mode?:              "compete" | "grow_together";
  winner:             "p1" | "p2" | "tie" | "both" | null;
  sharedProgress?:    number;  // Grow Together: shared counter (both partners log to this)
  // Canonical inviteCodes of winner/loser — written once at completion, read by
  // every device. Never inferred locally from isP1 to avoid per-device divergence.
  winnerId?:          string | null;
  loserId?:           string | null;
  createdAt:          string;
  completedAt?:       string;
  acceptedAt?:        string;      // when challenge moved from pending → active
  acceptedBy?:        string[];    // inviteCodes of both partners who accepted
  acceptedReady?:     Record<string, boolean>; // inviteCode → true when user taps "Start Challenge"
  startAnimationAt?:  number;      // epoch ms — both phones start countdown at the same time
  // epoch ms — the ONE shared moment the challenge truly begins (Verse Duel:
  // when the verse is revealed and the memorize race starts). Written once, on
  // acceptance, and read identically by both devices so neither relies on its
  // own clock to decide when the challenge started. See VerseDuelGameScreen.
  challengeStartsAt?: number;
  growCelebAckedBy?:  string[];    // inviteCodes of partners who dismissed the GT celebration
  winnersChoice?:     string;
  lastLogP1?:         string;
  lastLogP2?:         string;
  recentLogs?:        LogEntry[];
  coupleId:           string;
  createdBy:          string;
  celebrationPhase?:  "winner_spin" | "loser_spin" | "complete";
  celebrationReward?:     string;
  celebrationConsequence?: string;
  luckyMomentTriggered?:  boolean;
  luckyMomentRarity?:     LuckyMomentRarity;
  doubleOrNothingResult?: string;
  // One-time free re-spin — consumed flags, persisted + synced to both partners.
  rewardReSpun?:          boolean;
  consequenceReSpun?:     boolean;
  // Bible Trivia mini-game — see components/TriviaGameScreen.tsx
  // Verse Duel mini-game — see components/VerseDuelGameScreen.tsx
  // Chore Race mini-game — see components/ChoreRaceGameScreen.tsx
  // (Would You Rather / This or That / Most Likely To /
  // Truth or Dare are NOT challenges — they're instant, ephemeral sessions;
  // see context/GameSessionContext.tsx.)
  gameType?:           "trivia" | "verse" | "chore";
  triviaDifficulty?:   TriviaDifficulty;
  triviaQuestionIds?:  string[];  // fixed set both partners answer, chosen once at send time
  triviaSessions?:     Record<string, TriviaSessionResult>;  // keyed by inviteCode
  verseId?:            string;   // fixed verse both partners memorize, chosen once at send time
  verseDifficulty?:    TriviaDifficulty; // reuses the same easy/medium/hard scale
  verseSessions?:      Record<string, VerseSessionResult>;  // keyed by inviteCode
  // Chore Relay (LEGACY) — shared checklist fixed at creation (same list for
  // both partners), plus each partner's own completed-item ids. Kept so any
  // in-flight pre-redesign relay still works. New chore challenges set
  // choreAssigned instead (see below).
  choreRelayItems?:    ChoreRelayItem[];
  choreRelayDone?:     Record<string, string[]>; // inviteCode -> completed item ids
  // Chore Challenge (current) — chores are drawn from the shared Household
  // Chore Library, split/balanced between partners, and each assignment becomes
  // an active Shared Workload task (source: "choreChallenge", challengeId set).
  // Completion lives on those task records — the single source of truth — and is
  // mirrored back into p1Progress/p2Progress/p1Target/p2Target here by
  // WorkloadContext.toggleTask. See lib/choreLibrary.ts + WorkloadContext.
  choreAssigned?:     boolean;
  choreTemplateIds?:  string[];
  // Grow Together activity discriminator — lets the dashboard render bespoke
  // content per activity (see components/GrowTogetherDashboard.tsx). Extend as
  // more activities get their own setup flow; undefined = generic dashboard.
  growActivity?:        "datenight" | "devotional" | "save" | "pray" | "walk" | "home" | "gratitude"
                       | "family" | "adventure" | "book" | "volunteer" | "custom_gt";
  dateNightFrequency?:  "weekly" | "biweekly" | "monthly" | "custom";
  dateNightBudget?:     "$" | "$$" | "$$$" | "$$$$";
  dateNightStyle?:      "indoor" | "outdoor" | "surprise" | "mix";
  devotionalTranslation?:     "NIV" | "ESV" | "KJV" | "NLT";
  devotionalSchedule?:        "morning" | "evening" | "flexible";
  devotionalReminderEnabled?: boolean;
  devotionalReminderHour?:    number;
  saveCategory?:        "vacation" | "emergency" | "home" | "wedding" | "custom";
  prayerFrequency?:        "daily" | "weekly_few" | "weekly";
  prayerReminderEnabled?:  boolean;
  prayerReminderHour?:     number;
  prayerFocus?:            "gratitude" | "strength" | "family" | "open";
  walkFrequency?:          "daily" | "few_times" | "weekends";
  walkLength?:             15 | 30 | 45;
  walkConversationPrompts?: boolean;
  checklist?:           ChecklistItem[];
  // Home Project — AI-generated, one-time summary strings (not structured/
  // interactive data — real cost-estimation/scheduling is a future enhancement).
  estimatedTimeframe?:  string;
  estimatedBudget?:     string;
  // Marriage Journey — which library topic this "book" journey is on
  // (Communication, Trust, etc. — see lib/marriageJourneyService.ts).
  marriageTopic?:       string;
  gratitudeFrequency?:        "daily" | "few_times";
  gratitudeReminderEnabled?:  boolean;
  gratitudeReminderHour?:     number;
  // Blind reveal: keyed by date ("YYYY-MM-DD") — neither partner's entry for
  // a day is meant to be shown to the other until both keys are present.
  gratitudeEntries?:          Record<string, { p1?: string; p2?: string }>;
  // Active Journey management (Home screen) — grow_together only. Undefined
  // reads as "not paused"/"not archived", so pre-existing docs need no backfill.
  paused?:   boolean;
  archived?: boolean;
};

function getCoupleId(a: string, b: string) {
  return [a, b].sort().join("_");
}

type AddChallengeData = Omit<Challenge,
  | "id" | "createdAt" | "completedAt" | "acceptedAt" | "acceptedBy"
  | "status" | "winner" | "p1Progress" | "p2Progress"
  | "coupleId" | "createdBy" | "recurring"
  | "winnersChoice" | "lastLogP1" | "lastLogP2" | "recentLogs"
  | "celebrationPhase" | "celebrationReward" | "celebrationConsequence"
  | "luckyMomentTriggered" | "luckyMomentRarity" | "doubleOrNothingResult"
  | "acceptedReady" | "sharedProgress"
  | "startAnimationAt" | "growCelebAckedBy"
  | "triviaSessions" | "verseSessions" | "choreRelayDone"
>;

type ChallengesContextType = {
  pendingChallenges:     Challenge[];
  confirmingChallenges:  Challenge[];
  activeChallenges:      Challenge[];
  completedChallenges:   Challenge[];
  loading:             boolean;
  addChallenge:        (c: AddChallengeData) => Promise<string | null>;
  incrementProgress:   (id: string, player: "p1" | "p2") => Promise<boolean>;
  addProgress:         (id: string, player: "p1" | "p2", amount: number) => Promise<boolean>;
  completeChallenge:   (id: string, winner: "p1" | "p2" | "tie") => Promise<void>;
  submitTriviaSession: (id: string, playerCode: string, session: TriviaSessionResult) => Promise<void>;
  submitVerseSession:  (id: string, playerCode: string, session: VerseSessionResult) => Promise<void>;
  toggleChoreRelayItem: (id: string, playerCode: string, itemId: string, done: boolean) => Promise<void>;
  updateChallenge:     (id: string, patch: Partial<Pick<Challenge, "title" | "category" | "reward" | "consequence" | "dueDate" | "recurring" | "total" | "verification">>) => Promise<void>;
  deleteChallenge:     (id: string) => Promise<void>;
  logGrowTogether:     (id: string, amount: number) => Promise<boolean>;
  toggleChecklistItem: (id: string, itemId: string) => Promise<boolean>;
  assignChecklistItem: (id: string, itemId: string, assignedTo: "p1" | "p2" | "both") => Promise<void>;
  submitGratitudeEntry: (id: string, text: string) => Promise<void>;
  acceptChallenge:     (id: string) => Promise<void>;
  markReady:           (id: string) => Promise<void>;
  declineChallenge:    (id: string) => Promise<void>;
  cancelChallenge:     (id: string) => Promise<void>;
  recordWinnersChoice: (id: string, choice: string) => Promise<void>;
  updateCelebrationPhase: (id: string, phase: Challenge["celebrationPhase"], reward?: string, consequence?: string, extras?: CelebrationExtras) => Promise<void>;
  ackGrowCelebration:     (id: string) => Promise<void>;
  // Active Journey management (Home screen) — grow_together only
  pauseChallenge:   (id: string) => Promise<void>;
  resumeChallenge:  (id: string) => Promise<void>;
  restartChallenge: (id: string) => Promise<void>;
  archiveChallenge: (id: string) => Promise<void>;
};

const Ctx = createContext<ChallengesContextType>({
  pendingChallenges: [], confirmingChallenges: [], activeChallenges: [], completedChallenges: [], loading: true,
  logGrowTogether:   async () => false,
  toggleChecklistItem: async () => false,
  assignChecklistItem: async () => {},
  submitGratitudeEntry: async () => {},
  addChallenge:      async () => null,
  incrementProgress: async () => false,
  addProgress:       async () => false,
  completeChallenge: async () => {},
  submitTriviaSession: async () => {},
  submitVerseSession:  async () => {},
  toggleChoreRelayItem: async () => {},
  updateChallenge:   async () => {},
  deleteChallenge:     async () => {},
  acceptChallenge:     async () => {},
  markReady:           async () => {},
  declineChallenge:    async () => {},
  cancelChallenge:     async () => {},
  recordWinnersChoice: async () => {},
  updateCelebrationPhase: async () => {},
  ackGrowCelebration:     async () => {},
  pauseChallenge:   async () => {},
  resumeChallenge:  async () => {},
  restartChallenge: async () => {},
  archiveChallenge: async () => {},
});

export function ChallengesProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading,    setLoading]    = useState(true);

  const coupleId = user && partner
    ? getCoupleId(user.inviteCode, partner.inviteCode)
    : user?.inviteCode ?? null;

  useEffect(() => {
    if (!coupleId) { setChallenges([]); setLoading(false); return; }
    setLoading(true);
    let unsub: Unsubscribe | undefined;
    try {
      const q = query(
        collection(db, "challenges"),
        where("coupleId", "==", coupleId),
      );
      unsub = onSnapshot(q, snap => {
        setChallenges(snap.docs.map(d => ({ id: d.id, ...d.data() } as Challenge)));
        setLoading(false);
      }, () => setLoading(false));
    } catch {
      setLoading(false);
    }
    return () => { unsub?.(); };
  }, [coupleId]);

  const pendingChallenges    = challenges.filter(c => c.status === "pending" && !c.archived);
  const confirmingChallenges = challenges.filter(c => c.status === "accepted_confirmation" && !c.archived);
  const activeChallenges     = challenges.filter(c => c.status === "active" && !c.archived);
  const completedChallenges  = challenges.filter(c => (c.status === "completed" || c.status === "expired") && !c.archived);

  // ── One-time cleanup: dedupe pre-existing duplicate grow_together plans ──────
  // Before the race-condition fix above existed, both partners tapping "start"
  // at nearly the same moment could each create their own active challenge for
  // the same growActivity. Detect any such group here, keep the one with the
  // most progress, fold the other's logged days into it, and archive the
  // rest — so Home (which derives its cards from activeChallenges) only ever
  // shows one. Guarded by a ref so each duplicate group is only processed once
  // per app session, not on every snapshot update.
  const dedupedRef = React.useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!coupleId) return;
    const groups = new Map<string, Challenge[]>();
    for (const c of activeChallenges) {
      if (c.mode !== "grow_together" || !c.growActivity) continue;
      const key = `${c.coupleId}__${c.growActivity}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(c);
    }
    for (const [key, group] of groups) {
      if (group.length < 2 || dedupedRef.current.has(key)) continue;
      dedupedRef.current.add(key);

      const score = (c: Challenge) => (c.sharedProgress ?? 0) * 1000 + (c.recentLogs?.length ?? 0);
      const sorted = [...group].sort((a, b) => {
        const diff = score(b) - score(a);
        if (diff !== 0) return diff;
        return a.createdAt.localeCompare(b.createdAt); // tie-break: earliest wins
      });
      const [keep, ...dupes] = sorted;

      // Merge any logged days the duplicates have that the keeper doesn't.
      const mergedLogs = [...(keep.recentLogs ?? [])];
      const seen = new Set(mergedLogs.map(l => `${l.player}_${l.date}_${l.amount}`));
      for (const dupe of dupes) {
        for (const log of dupe.recentLogs ?? []) {
          const sig = `${log.player}_${log.date}_${log.amount}`;
          if (!seen.has(sig)) { seen.add(sig); mergedLogs.push(log); }
        }
      }
      const mergedSharedProgress = Math.max(keep.sharedProgress ?? 0, ...dupes.map(d => d.sharedProgress ?? 0));

      (async () => {
        if (mergedLogs.length !== (keep.recentLogs?.length ?? 0) || mergedSharedProgress !== (keep.sharedProgress ?? 0)) {
          await updateDoc(doc(db, "challenges", keep.id), {
            recentLogs: mergedLogs.slice(-60), sharedProgress: mergedSharedProgress,
          }).catch(() => {});
        }
        for (const dupe of dupes) {
          await updateDoc(doc(db, "challenges", dupe.id), { archived: true }).catch(() => {});
        }
        console.log(`[ChallengesContext] Deduped ${dupes.length} duplicate grow_together plan(s) for ${key}, kept ${keep.id}`);
      })();
    }
  }, [activeChallenges, coupleId]);

  const addChallenge = async (data: AddChallengeData): Promise<string | null> => {
    if (!user?.inviteCode || !coupleId) return null;
    // Paired mode: compete-mode challenges need partner acceptance before
    // going active (it's a wager/invite). Grow Together journeys are a
    // shared habit, not a challenge invite — they go active immediately for
    // both partners, same as solo mode, matching every other Grow Together
    // journey's "start now, discover together" design.
    const needsAcceptance = !!partner && data.mode !== "grow_together";

    // Duplicate-plan guard: if both partners tap "start" on the same journey
    // around the same time, the cached `activeChallenges` list on either
    // device may not have caught up with the other's write yet — a plain
    // client-side check (findActiveFor in grow-together-category.tsx) can
    // race. Re-query Firestore directly, right before writing, for an
    // already-active grow_together challenge of this exact growActivity for
    // this couple (matches the app's existing one-per-growActivity rule —
    // see findActiveFor) and reuse it instead of creating a second one.
    if (data.mode === "grow_together" && data.growActivity) {
      try {
        const dupeQuery = query(
          collection(db, "challenges"),
          where("coupleId", "==", coupleId),
          where("mode", "==", "grow_together"),
          where("growActivity", "==", data.growActivity),
          where("status", "==", "active"),
        );
        const dupeSnap = await getDocs(dupeQuery);
        const existing = dupeSnap.docs.find(d => !(d.data() as Challenge).archived);
        if (existing) return existing.id;
      } catch (e) {
        console.error("[addChallenge] duplicate-plan check failed:", e);
      }
    }

    try {
      const payload: Record<string, unknown> = {
        ...data,
        mode:        data.mode ?? "compete",
        p1Progress:  0,
        p2Progress:  0,
        status:      needsAcceptance ? "pending" : "active",
        winner:      null,
        createdAt:   new Date().toISOString().split("T")[0],
        coupleId,
        createdBy:   user.inviteCode,
        participants: [user.inviteCode, ...(partner ? [partner.inviteCode] : [])],
        // Creator implicitly accepts by creating — acceptedBy tracks both sides
        acceptedBy:  [user.inviteCode],
      };
      if (!needsAcceptance) payload.startedAt = new Date().toISOString();
      if (data.mode === "grow_together") payload.sharedProgress = 0;
      // Strip any undefined values Firestore would reject
      Object.keys(payload).forEach(k => payload[k] === undefined && delete payload[k]);
      const docRef = await addDoc(collection(db, "challenges"), payload);
      return docRef.id;
    } catch (e) {
      console.error("[addChallenge] Firestore write failed:", e);
      return null;
    }
  };

  // p1 = challenge.createdBy. p2 = the other person in the couple.
  // Returns [winnerId, loserId] as inviteCodes.
  const resolveWinnerIds = (
    challenge: Challenge,
    winner: "p1" | "p2" | "tie",
  ): { winnerId: string | null; loserId: string | null } => {
    if (winner === "tie") return { winnerId: null, loserId: null };
    const p1Code = challenge.createdBy;
    const p2Code = user?.inviteCode === p1Code
      ? partner?.inviteCode ?? null
      : user?.inviteCode ?? null;
    if (winner === "p1") return { winnerId: p1Code, loserId: p2Code };
    return { winnerId: p2Code, loserId: p1Code };
  };

  // Adaptive targets: when p1Target/p2Target are set (Gym Gauntlet ability
  // balancing), each player races to their OWN target instead of the shared
  // `total`. Completion is "first to reach your own target" — if the other
  // player already reached theirs earlier, it's a tie, not a loss for them.
  const myTargetFor    = (c: Challenge, player: "p1" | "p2") => (player === "p1" ? c.p1Target : c.p2Target) ?? c.total;
  const otherTargetFor = (c: Challenge, player: "p1" | "p2") => (player === "p1" ? c.p2Target : c.p1Target) ?? c.total;

  const incrementProgress = async (id: string, player: "p1" | "p2"): Promise<boolean> => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "active") return false;
    const field  = player === "p1" ? "p1Progress" : "p2Progress";
    const myTarget = myTargetFor(challenge, player);
    const newVal = Math.min(challenge[field] + 1, myTarget);
    const today   = new Date().toISOString().split("T")[0];
    const logKey  = player === "p1" ? "lastLogP1" : "lastLogP2";
    const newLog: LogEntry = { player, date: today, amount: 1 };
    const newLogs = [...(challenge.recentLogs ?? []).slice(-29), newLog];
    if (newVal >= myTarget) {
      const otherScore  = player === "p1" ? challenge.p2Progress : challenge.p1Progress;
      const otherTarget = otherTargetFor(challenge, player);
      const winner: "p1" | "p2" | "tie" = otherScore >= otherTarget ? "tie" : player;
      const { winnerId, loserId } = resolveWinnerIds(challenge, winner);
      await updateDoc(doc(db, "challenges", id), {
        [field]: newVal, status: "completed", winner, winnerId, loserId,
        completedAt: new Date().toISOString(), [logKey]: today, recentLogs: newLogs,
      }).catch(() => {});
      return true;
    } else {
      await updateDoc(doc(db, "challenges", id), { [field]: newVal, [logKey]: today, recentLogs: newLogs }).catch(() => {});
      return false;
    }
  };

  const addProgress = async (id: string, player: "p1" | "p2", amount: number): Promise<boolean> => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "active") return false;
    const field  = player === "p1" ? "p1Progress" : "p2Progress";
    const myTarget = myTargetFor(challenge, player);
    const newVal = Math.min(challenge[field] + amount, myTarget);
    const today   = new Date().toISOString().split("T")[0];
    const logKey  = player === "p1" ? "lastLogP1" : "lastLogP2";
    const newLog: LogEntry = { player, date: today, amount };
    const newLogs = [...(challenge.recentLogs ?? []).slice(-29), newLog];
    if (newVal >= myTarget) {
      const otherScore  = player === "p1" ? challenge.p2Progress : challenge.p1Progress;
      const otherTarget = otherTargetFor(challenge, player);
      const winner: "p1" | "p2" | "tie" = otherScore >= otherTarget ? "tie" : player;
      const { winnerId, loserId } = resolveWinnerIds(challenge, winner);
      await updateDoc(doc(db, "challenges", id), {
        [field]: newVal, status: "completed", winner, winnerId, loserId,
        completedAt: new Date().toISOString(), [logKey]: today, recentLogs: newLogs,
      }).catch(() => {});
      return true;
    } else {
      await updateDoc(doc(db, "challenges", id), { [field]: newVal, [logKey]: today, recentLogs: newLogs }).catch(() => {});
      return false;
    }
  };

  const completeChallenge = async (id: string, winner: "p1" | "p2" | "tie") => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge) return;
    const { winnerId, loserId } = resolveWinnerIds(challenge, winner);
    await updateDoc(doc(db, "challenges", id), {
      status: "completed", winner, winnerId, loserId,
      completedAt: new Date().toISOString(),
    }).catch(() => {});
  };

  // Bible Trivia: each partner plays their fixed question set independently and
  // submits a final session. Once both sessions are in, resolves a winner by
  // comparing correctCount and reuses completeChallenge() for the rest.
  const submitTriviaSession = async (id: string, playerCode: string, session: TriviaSessionResult) => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "active") return;
    const isP1 = playerCode === challenge.createdBy;
    const field = isP1 ? "p1Progress" : "p2Progress";
    const sessions = { ...(challenge.triviaSessions ?? {}), [playerCode]: session };
    await updateDoc(doc(db, "challenges", id), {
      [field]: session.correctCount,
      triviaSessions: sessions,
    }).catch(() => {});

    const otherCode = Object.keys(sessions).find(code => code !== playerCode);
    const otherSession = otherCode ? sessions[otherCode] : undefined;
    // Solo mode: no partner will ever submit a second session — complete now
    // rather than leaving the challenge stuck "active" forever.
    if (!otherSession && partner) return;

    const myScore    = session.correctCount;
    const otherScore = otherSession?.correctCount ?? 0;
    const winner: "p1" | "p2" | "tie" = myScore === otherScore
      ? "tie"
      : (myScore > otherScore) === isP1 ? "p1" : "p2";
    await completeChallenge(id, winner);
  };

  // Verse Duel: both partners memorize the same fixed verse and recite it back
  // independently. Higher accuracy wins; a tie on accuracy is broken by whoever
  // finished faster (totalMs); reuses completeChallenge() for the rest.
  // Verse Duel: self-confirmation race — whoever marks the verse complete
  // first wins. No accuracy grading for beta (see VerseSessionResult).
  const submitVerseSession = async (id: string, playerCode: string, session: VerseSessionResult) => {
    const challenge = challenges.find(c => c.id === id);
    // Reject any completion before the challenge is officially active AND its
    // shared start time has been reached — this is the server-of-record guard
    // behind the UI, so a stale/delayed screen can never submit an early win.
    if (!challenge || challenge.status !== "active") return;
    if (challenge.challengeStartsAt && Date.now() < challenge.challengeStartsAt) return;
    if (challenge.verseSessions?.[playerCode]) return;   // never overwrite an existing result
    const isP1 = playerCode === challenge.createdBy;
    const field = isP1 ? "p1Progress" : "p2Progress";
    const sessions = { ...(challenge.verseSessions ?? {}), [playerCode]: session };
    await updateDoc(doc(db, "challenges", id), {
      [field]: 1,
      verseSessions: sessions,
    }).catch(() => {});

    const otherCode = Object.keys(sessions).find(code => code !== playerCode);
    const otherSession = otherCode ? sessions[otherCode] : undefined;
    // Solo mode: no partner will ever submit a second session — complete now
    // rather than leaving the challenge stuck "active" forever.
    if (!otherSession) {
      if (partner) return;
      await completeChallenge(id, "p1");
      return;
    }

    const winner: "p1" | "p2" | "tie" = session.completedAt === otherSession.completedAt
      ? "tie"
      : (session.completedAt < otherSession.completedAt) === isP1 ? "p1" : "p2";
    await completeChallenge(id, winner);
  };

  // Chore Relay: both partners race through the SAME checklist (fixed at
  // creation). Toggling an item updates my own done-list and my progress
  // count; first to check off every item wins.
  const toggleChoreRelayItem = async (id: string, playerCode: string, itemId: string, done: boolean) => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "active") return;
    const isP1 = playerCode === challenge.createdBy;
    const field = isP1 ? "p1Progress" : "p2Progress";
    const current = challenge.choreRelayDone?.[playerCode] ?? [];
    const nextDone = done
      ? (current.includes(itemId) ? current : [...current, itemId])
      : current.filter(i => i !== itemId);
    const doneMap = { ...(challenge.choreRelayDone ?? {}), [playerCode]: nextDone };
    const total = challenge.choreRelayItems?.length ?? 0;

    await updateDoc(doc(db, "challenges", id), {
      [field]: nextDone.length,
      choreRelayDone: doneMap,
    }).catch(() => {});

    if (done && total > 0 && nextDone.length >= total) {
      await completeChallenge(id, isP1 ? "p1" : "p2");
    }
  };


  const updateChallenge = async (
    id: string,
    patch: Partial<Pick<Challenge, "title" | "category" | "reward" | "consequence" | "dueDate" | "recurring" | "total" | "verification">>
  ) => {
    await updateDoc(doc(db, "challenges", id), patch as any).catch(() => {});
  };

  const deleteChallenge = async (id: string) => {
    await deleteDoc(doc(db, "challenges", id)).catch(() => {});
  };

  // Grow Together: both partners log to a shared counter. Completes when sharedProgress >= total.
  const logGrowTogether = async (id: string, amount: number): Promise<boolean> => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "active") return false;
    const newProgress = Math.min((challenge.sharedProgress ?? 0) + amount, challenge.total);
    // Record who logged what, when — this is what lets the Grow Together
    // dashboard show a real streak and timeline instead of just a bare counter.
    const today   = new Date().toISOString().split("T")[0];
    const isP1    = user?.inviteCode === challenge.createdBy;
    const newLog: LogEntry = { player: isP1 ? "p1" : "p2", date: today, amount };
    const newLogs = [...(challenge.recentLogs ?? []).slice(-59), newLog];
    if (newProgress >= challenge.total) {
      await updateDoc(doc(db, "challenges", id), {
        sharedProgress: newProgress,
        status: "completed",
        winner: "both",
        completedAt: new Date().toISOString(),
        growCelebAckedBy: [],  // reset so both partners see the celebration
        recentLogs: newLogs,
      }).catch(() => {});
      return true;
    }
    await updateDoc(doc(db, "challenges", id), { sharedProgress: newProgress, recentLogs: newLogs }).catch(() => {});
    return false;
  };

  // Home Project: toggling a checklist item is the entire progress model —
  // sharedProgress/total just mirror the checked/total item counts so the
  // universal ring and "journey complete" banner keep working unmodified.
  const toggleChecklistItem = async (id: string, itemId: string): Promise<boolean> => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "active") return false;
    const isP1 = user?.inviteCode === challenge.createdBy;
    const items = challenge.checklist ?? [];
    const updated = items.map(it => {
      if (it.id !== itemId) return it;
      if (it.done) {
        const { doneBy, ...rest } = it;
        return { ...rest, done: false };
      }
      return { ...it, done: true, doneBy: (isP1 ? "p1" : "p2") as "p1" | "p2" };
    });
    const doneCount = updated.filter(it => it.done).length;
    const total = Math.max(updated.length, 1);
    if (updated.length > 0 && doneCount === updated.length) {
      await updateDoc(doc(db, "challenges", id), {
        checklist: updated, sharedProgress: doneCount, total,
        status: "completed", winner: "both",
        completedAt: new Date().toISOString(), growCelebAckedBy: [],
      }).catch(() => {});
      return true;
    }
    await updateDoc(doc(db, "challenges", id), { checklist: updated, sharedProgress: doneCount, total }).catch(() => {});
    return false;
  };

  // Home Project: assigns a checklist item to Me / My Partner / Both —
  // independent of completion state (doneBy), purely who's on the hook for it.
  const assignChecklistItem = async (id: string, itemId: string, assignedTo: "p1" | "p2" | "both"): Promise<void> => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "active") return;
    const updated = (challenge.checklist ?? []).map(it => it.id === itemId ? { ...it, assignedTo } : it);
    await updateDoc(doc(db, "challenges", id), { checklist: updated }).catch(() => {});
  };

  // Gratitude Journey: blind reveal — my entry is written immediately, but
  // stays hidden from my partner (and their entry from me) until both of us
  // have submitted for today. Once both are in, bump sharedProgress/
  // recentLogs once (guarded so re-reading doesn't double count) so the
  // universal streak/XP/timeline machinery works here too.
  const submitGratitudeEntry = async (id: string, text: string): Promise<void> => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "active") return;
    const isP1  = user?.inviteCode === challenge.createdBy;
    const today = gratitudeDayKey();   // one local-date key shared by both partners
    const entries: Record<string, { p1?: string; p2?: string }> = { ...(challenge.gratitudeEntries ?? {}) };
    const todayEntry = { ...(entries[today] ?? {}) };
    // Snapshot BOTH slots BEFORE writing mine — used to fire the partner nudge
    // exactly once (on my first submission) and only while it is genuinely
    // "their turn" (they haven't gone yet). A network retry re-runs with mine
    // already set, so `mineWasSet` is true and no duplicate push is sent.
    const mineWasSet    = !!(isP1 ? todayEntry.p1 : todayEntry.p2);
    const partnerWasSet = !!(isP1 ? todayEntry.p2 : todayEntry.p1);
    todayEntry[isP1 ? "p1" : "p2"] = text;
    entries[today] = todayEntry;

    const requiredKeys: ("p1" | "p2")[] = partner ? ["p1", "p2"] : ["p1"];
    const bothIn = requiredKeys.every(k => !!todayEntry[k]);
    const alreadyLoggedToday = (challenge.recentLogs ?? []).some(l => l.date === today);

    const updates: any = { gratitudeEntries: entries };
    if (bothIn && !alreadyLoggedToday) {
      const newLog: LogEntry = { player: isP1 ? "p1" : "p2", date: today, amount: 1 };
      updates.recentLogs = [...(challenge.recentLogs ?? []).slice(-59), newLog];
      const newProgress = Math.min((challenge.sharedProgress ?? 0) + 1, challenge.total);
      updates.sharedProgress = newProgress;
      if (newProgress >= challenge.total) {
        updates.status = "completed";
        updates.winner = "both";
        updates.completedAt = new Date().toISOString();
        updates.growCelebAckedBy = [];
      }
    }
    await updateDoc(doc(db, "challenges", id), updates).catch(() => {});

    // Cross-device OS push so the partner is nudged even when their app is
    // backgrounded or closed (the in-app center entry is created separately on
    // THEIR device by the data-driven bridge in app/_layout). Fire only on my
    // first submission today and only while it's genuinely their turn — never
    // reveal the gratitude text (privacy: title/body carry no entry content).
    // The submitter never notifies themselves. Deep-link payload opens today's
    // Gratitude Journey on tap.
    if (partner?.inviteCode && !mineWasSet && !partnerWasSet) {
      const myName = user?.name?.trim() || "Your partner";
      sendConnectionPush(
        partner.inviteCode,
        `${myName} completed today's gratitude`,
        "Your turn to add what you're grateful for.",
        { type: "gratitude", challengeId: id, day: today },
      ).catch(() => {});
    }
  };

  // Partner accepts the pending challenge invitation. When both partners have
  // accepted (acceptedBy.length >= 2), the challenge transitions directly to
  // "active" — no intermediate confirmation phase or "Start Challenge" tap required.
  // Both devices detect the pending → active transition and show the acceptance
  // animation automatically via Firestore real-time sync.
  const acceptChallenge = async (id: string) => {
    if (!user?.inviteCode) return;
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "pending") return;
    if ((challenge.acceptedBy ?? []).includes(user.inviteCode)) return;
    const newAcceptedBy = [...(challenge.acceptedBy ?? []), user.inviteCode];
    const updates: any = { acceptedBy: newAcceptedBy };
    if (newAcceptedBy.length >= 2) {
      const startAnim = Date.now() + 1800;
      updates.status           = "active";
      updates.acceptedAt       = new Date().toISOString();
      updates.startedAt        = new Date().toISOString();
      // Both phones use this timestamp to start the countdown at the same moment.
      // 1800ms buffer gives both devices time to receive the Firestore update and
      // run their entrance animation before the countdown begins.
      updates.startAnimationAt = startAnim;
      // The single shared "challenge truly begins" instant — after the countdown.
      // Verse Duel reveals the verse and starts the memorize race exactly here,
      // identically on both devices, and rejects any completion before it.
      updates.challengeStartsAt = startAnim + 1800;
    }
    await updateDoc(doc(db, "challenges", id), updates).catch(() => {});
  };

  // No-op kept for backward compatibility with any challenges still in
  // "accepted_confirmation" state from before this flow change.
  const markReady = async (id: string) => {
    if (!user?.inviteCode) return;
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "accepted_confirmation") return;
    const newReady: Record<string, boolean> = { ...(challenge.acceptedReady ?? {}), [user.inviteCode]: true };
    const updates: any = { acceptedReady: newReady };
    const allReady = (challenge.acceptedBy ?? []).every(code => newReady[code] === true);
    if (allReady) updates.status = "active";
    await updateDoc(doc(db, "challenges", id), updates).catch(() => {});
  };

  const declineChallenge = async (id: string) => {
    await updateDoc(doc(db, "challenges", id), { status: "declined" }).catch(() => {});
  };

  // Creator cancels a challenge they sent before the partner has accepted it.
  const cancelChallenge = async (id: string) => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge || challenge.status !== "pending") return;
    if (challenge.createdBy !== user?.inviteCode) return;
    await deleteDoc(doc(db, "challenges", id)).catch(() => {});
  };

  const recordWinnersChoice = async (id: string, choice: string) => {
    await updateDoc(doc(db, "challenges", id), { winnersChoice: choice }).catch(() => {});
  };

  const ackGrowCelebration = async (id: string) => {
    if (!user?.inviteCode) return;
    const challenge = challenges.find(c => c.id === id);
    if (!challenge) return;
    const already = challenge.growCelebAckedBy ?? [];
    if (already.includes(user.inviteCode)) return;
    await updateDoc(doc(db, "challenges", id), {
      growCelebAckedBy: [...already, user.inviteCode],
    }).catch(() => {});
  };

  // ── Active Journey management (Home screen) — grow_together only ─────────────
  const pauseChallenge = async (id: string) => {
    await updateDoc(doc(db, "challenges", id), { paused: true }).catch(() => {});
  };

  const resumeChallenge = async (id: string) => {
    await updateDoc(doc(db, "challenges", id), { paused: false }).catch(() => {});
  };

  // Full reset — wipes shared progress AND all history (logs, checklist,
  // gratitude entries) back to a clean slate.
  const restartChallenge = async (id: string) => {
    const challenge = challenges.find(c => c.id === id);
    if (!challenge) return;
    const reset: Record<string, unknown> = {
      sharedProgress: 0, status: "active", paused: false,
      completedAt: null, winner: null, growCelebAckedBy: [],
      recentLogs: [], lastLogP1: null, lastLogP2: null,
    };
    if (challenge.growActivity === "home") {
      reset.checklist = (challenge.checklist ?? []).map(({ doneBy, ...rest }) => ({ ...rest, done: false }));
    }
    if (challenge.growActivity === "gratitude") reset.gratitudeEntries = {};
    await updateDoc(doc(db, "challenges", id), reset as any).catch(() => {});
  };

  const archiveChallenge = async (id: string) => {
    await updateDoc(doc(db, "challenges", id), { archived: true }).catch(() => {});
  };

  const updateCelebrationPhase = async (
    id: string,
    phase: Challenge["celebrationPhase"],
    reward?: string,
    consequence?: string,
    extras?: CelebrationExtras,
  ) => {
    const updates: Record<string, unknown> = { celebrationPhase: phase };
    if (reward      !== undefined) updates.celebrationReward      = reward;
    if (consequence !== undefined) updates.celebrationConsequence = consequence;
    if (extras?.luckyMomentTriggered !== undefined) updates.luckyMomentTriggered = extras.luckyMomentTriggered;
    if (extras?.luckyMomentRarity   !== undefined) updates.luckyMomentRarity    = extras.luckyMomentRarity;
    if (extras?.doubleOrNothingResult !== undefined) updates.doubleOrNothingResult = extras.doubleOrNothingResult;
    if (extras?.rewardReSpun        !== undefined) updates.rewardReSpun        = extras.rewardReSpun;
    if (extras?.consequenceReSpun   !== undefined) updates.consequenceReSpun   = extras.consequenceReSpun;
    await updateDoc(doc(db, "challenges", id), updates as any).catch(() => {});
  };

  return (
    <Ctx.Provider value={{
      pendingChallenges, confirmingChallenges, activeChallenges, completedChallenges, loading,
      addChallenge, incrementProgress, addProgress, completeChallenge, submitTriviaSession, submitVerseSession, toggleChoreRelayItem, logGrowTogether, toggleChecklistItem, assignChecklistItem, submitGratitudeEntry,
      updateChallenge, deleteChallenge, acceptChallenge, markReady, declineChallenge,
      cancelChallenge, recordWinnersChoice, updateCelebrationPhase, ackGrowCelebration,
      pauseChallenge, resumeChallenge, restartChallenge, archiveChallenge,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useChallenges() {
  return useContext(Ctx);
}

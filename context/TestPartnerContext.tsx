import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { collection, query, where, onSnapshot, doc } from "firebase/firestore";
import type { Unsubscribe } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import * as TP from "../lib/testPartner";
import { IS_DEV_BUILD, type PartnerBehaviorMode, type TestPartnerCtx, type TestPartnerIdentity } from "../lib/testPartner";

// ─────────────────────────────────────────────────────────────────────────────
// Developer Test Partner — app-wide provider (DEVELOPMENT BUILDS ONLY)
// ─────────────────────────────────────────────────────────────────────────────
// Owns the sim-partner identity + behavior mode, exposes every testing action
// to the Developer Menu, and (in Instant / Random Delay modes) runs an
// auto-responder that reacts to the real user's actions by writing to Firebase
// as the partner. In production/TestFlight builds (__DEV__ === false) this is a
// transparent passthrough: no state, no listeners, all actions are no-ops.
// ─────────────────────────────────────────────────────────────────────────────

type ActionResult = { ok: boolean; message: string };

type Ctx = {
  available:   boolean;                 // true only in dev builds
  enabled:     boolean;
  mode:        PartnerBehaviorMode;
  identity:    TestPartnerIdentity | null;
  isPairedWithTestPartner: boolean;

  setEnabled:  (v: boolean) => void;
  setMode:     (m: PartnerBehaviorMode) => void;

  // Actions (used by the Developer Menu = Manual mode)
  pairTestPartner:    () => Promise<ActionResult>;
  resetCouple:        () => Promise<ActionResult>;
  generateFakeActivity: () => Promise<ActionResult>;
  completeCheckIn:    () => Promise<ActionResult>;
  completeAllTasks:   () => Promise<ActionResult>;
  completeDevotional: () => Promise<ActionResult>;
  answerAllGames:     () => Promise<ActionResult>;
  acceptChallenge:    () => Promise<ActionResult>;
  declineChallenge:   () => Promise<ActionResult>;
  completeChallenge:  () => Promise<ActionResult>;
  triggerNotification:() => Promise<ActionResult>;
  clearTestData:      () => Promise<ActionResult>;
  refreshSync:        () => Promise<ActionResult>;
};

const noop = async (): Promise<ActionResult> => ({ ok: false, message: "Test Partner Mode is unavailable in this build." });

const DEFAULT: Ctx = {
  available: false, enabled: false, mode: "instant", identity: null, isPairedWithTestPartner: false,
  setEnabled: () => {}, setMode: () => {},
  pairTestPartner: noop, resetCouple: noop, generateFakeActivity: noop, completeCheckIn: noop,
  completeAllTasks: noop, completeDevotional: noop, answerAllGames: noop, acceptChallenge: noop,
  declineChallenge: noop, completeChallenge: noop, triggerNotification: noop, clearTestData: noop, refreshSync: noop,
};

const TestPartnerCtxObj = createContext<Ctx>(DEFAULT);

export function useTestPartner() {
  return useContext(TestPartnerCtxObj);
}

export function TestPartnerProvider({ children }: { children: React.ReactNode }) {
  // Hard gate: in production/TestFlight this whole feature collapses to a
  // passthrough — no hooks state, no listeners, no Firebase writes.
  if (!IS_DEV_BUILD) return <>{children}</>;
  return <TestPartnerProviderDev>{children}</TestPartnerProviderDev>;
}

function TestPartnerProviderDev({ children }: { children: React.ReactNode }) {
  const { user, partner, coupleId, pairWithPartner, unpair } = useUser();
  const today = useLocalDateKey();

  const [enabled,  setEnabledState]  = useState(false);
  const [mode,     setModeState]     = useState<PartnerBehaviorMode>("instant");
  const [identity, setIdentityState] = useState<TestPartnerIdentity | null>(null);

  // Load persisted state once.
  useEffect(() => {
    TP.loadTestPartnerState().then(s => {
      setEnabledState(s.enabled); setModeState(s.mode); setIdentityState(s.identity);
    });
  }, []);

  const setEnabled = useCallback((v: boolean) => { setEnabledState(v); TP.saveEnabled(v); }, []);
  const setMode    = useCallback((m: PartnerBehaviorMode) => { setModeState(m); TP.saveMode(m); }, []);

  const isPairedWithTestPartner =
    !!partner && !!identity && partner.inviteCode === identity.code;

  // The action context — null unless we're genuinely paired with the sim partner.
  const actionCtx: TestPartnerCtx | null = useMemo(() => {
    if (!user || !partner || !coupleId) return null;
    return {
      coupleId,
      userCode:    user.inviteCode,
      userName:    user.name ?? "You",
      partnerCode: partner.inviteCode,
      partnerName: partner.name ?? "Partner",
    };
  }, [user, partner, coupleId]);

  // ── Manual actions (Developer Menu buttons) ─────────────────────────────────
  const need = (): TestPartnerCtx | null => {
    if (!actionCtx) return null;
    return actionCtx;
  };

  const pairTestPartner = useCallback(async (): Promise<ActionResult> => {
    if (!user) return { ok: false, message: "Sign in first." };
    if (partner && (!identity || partner.inviteCode !== identity.code)) {
      return { ok: false, message: "You're already paired with a real partner. Use Reset Couple first." };
    }
    if (isPairedWithTestPartner) return { ok: true, message: `Already paired with ${partner?.name}.` };
    let id = identity;
    if (!id) {
      id = await TP.createTestPartner();
      if (!id) return { ok: false, message: "Could not create test partner." };
      setIdentityState(id);
    }
    const res = await pairWithPartner(id.code);
    if (!res.success) return { ok: false, message: res.error || "Pairing failed." };
    if (!enabled) setEnabled(true);
    return { ok: true, message: `Paired with ${id.name}.` };
  }, [user, partner, identity, isPairedWithTestPartner, pairWithPartner, enabled, setEnabled]);

  const resetCouple = useCallback(async (): Promise<ActionResult> => {
    const code = identity?.code ?? partner?.inviteCode ?? null;
    if (actionCtx) await TP.clearTestData(actionCtx).catch(() => {});
    if (partner) await unpair().catch(() => {});
    if (code) await TP.deleteTestPartnerAccount(code).catch(() => {});
    setIdentityState(null);
    return { ok: true, message: "Couple reset — back to solo." };
  }, [identity, partner, actionCtx, unpair]);

  const wrap = (fn: (ctx: TestPartnerCtx) => Promise<ActionResult>) => async (): Promise<ActionResult> => {
    const ctx = need();
    if (!ctx) return { ok: false, message: "Pair the Test Partner first." };
    if (!isPairedWithTestPartner) return { ok: false, message: "Pair the Test Partner first." };
    return fn(ctx);
  };

  const generateFakeActivity = useCallback(wrap(async ctx => {
    await TP.generateFakeActivity(ctx);
    return { ok: true, message: "Generated fake partner activity." };
  }), [actionCtx, isPairedWithTestPartner]);

  const completeCheckIn = useCallback(wrap(async ctx => {
    await TP.completeCheckIn(ctx);
    await TP.completeIntimacyCheckIn(ctx);
    return { ok: true, message: `${ctx.partnerName} completed today's check-in.` };
  }), [actionCtx, isPairedWithTestPartner]);

  const completeAllTasks = useCallback(wrap(async ctx => {
    const n = await TP.completeAllTasks(ctx);
    return { ok: true, message: n ? `Completed ${n} task${n === 1 ? "" : "s"}.` : "No open tasks to complete." };
  }), [actionCtx, isPairedWithTestPartner]);

  const completeDevotional = useCallback(wrap(async ctx => {
    const r = await TP.completeDevotional(ctx);
    return r === "ok"
      ? { ok: true, message: `${ctx.partnerName} completed today's devotional.` }
      : { ok: false, message: "Today's devotional hasn't been generated yet — open the Devotional screen first." };
  }), [actionCtx, isPairedWithTestPartner]);

  const answerAllGames = useCallback(wrap(async ctx => {
    const n = await TP.answerAllGames(ctx);
    return { ok: true, message: n ? `Answered ${n} game${n === 1 ? "" : "s"}.` : "No pending games to answer." };
  }), [actionCtx, isPairedWithTestPartner]);

  const acceptChallenge = useCallback(wrap(async ctx => {
    const n = await TP.acceptPendingChallenges(ctx);
    return { ok: true, message: n ? `Accepted ${n} challenge${n === 1 ? "" : "s"}.` : "No pending challenges." };
  }), [actionCtx, isPairedWithTestPartner]);

  const declineChallenge = useCallback(wrap(async ctx => {
    const n = await TP.declinePendingChallenges(ctx);
    return { ok: true, message: n ? `Declined ${n} challenge${n === 1 ? "" : "s"}.` : "No pending challenges." };
  }), [actionCtx, isPairedWithTestPartner]);

  const completeChallenge = useCallback(wrap(async ctx => {
    const n = await TP.completeActiveChallenges(ctx);
    return { ok: true, message: n ? `Completed ${n} challenge objective${n === 1 ? "" : "s"}.` : "No active challenges." };
  }), [actionCtx, isPairedWithTestPartner]);

  const triggerNotification = useCallback(wrap(async ctx => {
    await TP.triggerNotification(ctx);
    return { ok: true, message: "Notification sent (needs a registered push token to appear)." };
  }), [actionCtx, isPairedWithTestPartner]);

  const clearTestData = useCallback(wrap(async ctx => {
    const n = await TP.clearTestData(ctx);
    return { ok: true, message: `Cleared ${n} test data item${n === 1 ? "" : "s"}.` };
  }), [actionCtx, isPairedWithTestPartner]);

  const refreshSync = useCallback(wrap(async ctx => {
    await TP.refreshSync(ctx);
    return { ok: true, message: "Forced a Firebase sync round-trip." };
  }), [actionCtx, isPairedWithTestPartner]);

  // ── Auto-responder (Instant / Random Delay modes) ───────────────────────────
  // Watches the systems the real user acts in and responds AS the partner,
  // after the mode's delay. Each response is naturally idempotent: once the
  // partner's side is written, the triggering condition no longer holds. A
  // per-system "pending" flag prevents duplicate scheduling during the delay.
  const pendingRef = useRef<Record<string, boolean>>({});
  const timersRef  = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const active = IS_DEV_BUILD && enabled && mode !== "manual" && isPairedWithTestPartner && !!actionCtx;
    if (!active || !actionCtx) return;
    const ctx = actionCtx;

    const schedule = (key: string, fn: () => Promise<unknown>) => {
      if (pendingRef.current[key]) return;
      pendingRef.current[key] = true;
      const delay = mode === "instant" ? 0 : TP.randomBehaviorDelayMs();
      timersRef.current[key] = setTimeout(async () => {
        pendingRef.current[key] = false;
        try { await fn(); } catch {}
      }, delay);
    };

    const unsubs: Unsubscribe[] = [];

    // Challenges — accept pending, complete active partner objectives.
    unsubs.push(onSnapshot(
      query(collection(db, "challenges"), where("coupleId", "==", ctx.coupleId)),
      snap => {
        const docs = snap.docs.map(d => d.data() as any);
        const anyPending = docs.some(c => c.status === "pending" && !(c.acceptedBy ?? []).includes(ctx.partnerCode));
        const anyActive = docs.some(c => {
          if (c.status !== "active") return false;
          if (c.mode === "grow_together") return (c.sharedProgress ?? 0) < (c.total ?? 0);
          const isP1 = c.createdBy === ctx.partnerCode;
          const prog = isP1 ? (c.p1Progress ?? 0) : (c.p2Progress ?? 0);
          const target = (isP1 ? c.p1Target : c.p2Target) ?? c.total ?? 1;
          return prog < target;
        });
        if (anyPending) schedule("ch_accept", () => TP.acceptPendingChallenges(ctx));
        if (anyActive) schedule("ch_complete", () => TP.completeActiveChallenges(ctx));
      },
      () => {},
    ));

    // Play Together games — answer pending comparison games.
    unsubs.push(onSnapshot(
      query(collection(db, "gameSessions"), where("participantIds", "array-contains", ctx.partnerCode)),
      snap => {
        const need = snap.docs.some(d => {
          const s = d.data() as any;
          return s.status !== "completed"
            && !(s.completedBy ?? []).includes(ctx.partnerCode)
            && ["would_you_rather", "this_or_that", "never_have_i_ever", "most_likely"].includes(s.gameType);
        });
        if (need) schedule("games", () => TP.answerAllGames(ctx));
      },
      () => {},
    ));

    // Tasks — complete tasks assigned to the partner.
    unsubs.push(onSnapshot(
      query(collection(db, "workloadTasks"), where("coupleId", "==", ctx.coupleId)),
      snap => {
        const need = snap.docs.some(d => {
          const t = d.data() as any;
          return t.assignedToUserId === ctx.partnerCode && !t.completed;
        });
        if (need) schedule("tasks", () => TP.completePartnerTasks(ctx));
      },
      () => {},
    ));

    // Daily check-in — respond once the user has checked in.
    unsubs.push(onSnapshot(
      doc(db, "couples", ctx.coupleId, "dailyReflections", today),
      snap => {
        if (!snap.exists()) return;
        const r = (snap.data() as any).responses ?? {};
        const userIn = r[ctx.userCode]?.date === today;
        const partnerIn = r[ctx.partnerCode]?.date === today;
        if (userIn && !partnerIn) schedule("checkin", () => TP.completeCheckIn(ctx));
      },
      () => {},
    ));

    // Devotional — complete the partner's sections if today's exists.
    unsubs.push(onSnapshot(
      doc(db, "devotionals", `${ctx.coupleId}_${today}`),
      snap => {
        if (!snap.exists()) return;
        const player = ctx.partnerCode <= ctx.userCode ? "p1" : "p2";
        const prog = (snap.data() as any)[`${player}Progress`] ?? {};
        const need = ["verse", "reflection", "prayer", "conversation"].some(s => !prog[s]);
        if (need) schedule("devotional", () => TP.completeDevotional(ctx));
      },
      () => {},
    ));

    return () => {
      unsubs.forEach(u => { try { u(); } catch {} });
      Object.values(timersRef.current).forEach(t => clearTimeout(t));
      timersRef.current = {};
      pendingRef.current = {};
    };
  }, [enabled, mode, isPairedWithTestPartner, actionCtx, today]);

  const value: Ctx = {
    available: true, enabled, mode, identity, isPairedWithTestPartner,
    setEnabled, setMode,
    pairTestPartner, resetCouple, generateFakeActivity, completeCheckIn, completeAllTasks,
    completeDevotional, answerAllGames, acceptChallenge, declineChallenge, completeChallenge,
    triggerNotification, clearTestData, refreshSync,
  };

  return <TestPartnerCtxObj.Provider value={value}>{children}</TestPartnerCtxObj.Provider>;
}

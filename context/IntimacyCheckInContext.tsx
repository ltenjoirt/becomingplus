import React, { createContext, useContext, useEffect, useState } from "react";
import {
  doc, setDoc, updateDoc, getDoc, onSnapshot,
  type Unsubscribe,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";

// ── Types ─────────────────────────────────────────────────────────────────────

export type IntimacyCheckInDoc = {
  coupleId:                      string;
  date:                          string;        // yyyy-MM-dd
  partnerAUserId:                string;
  partnerBUserId:                string;
  partnerAStatus:                string | null;
  partnerBStatus:                string | null;
  partnerACheckedInAt:           string | null;
  partnerBCheckedInAt:           string | null;
  bothCheckedIn:                 boolean;
  revealedAt:                    string | null;
  partnerANotified:              boolean;
  partnerBNotified:              boolean;
  bothCheckedInNotificationSent: boolean;
  lastNotificationSentAt:        string | null;
};

type IntimacyCtxType = {
  myStatus:         string | null;
  partnerStatus:    string | null;
  myCheckedIn:      boolean;
  partnerCheckedIn: boolean;
  bothCheckedIn:    boolean;
  needsBadge:       boolean;
  checkIn:          (status: string) => Promise<void>;
  reset:            () => Promise<void>;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

function getCoupleId(a: string, b: string): string {
  return [a, b].sort().join("_");
}

async function sendPush(partnerCode: string, title: string, body: string, type: string): Promise<void> {
  try {
    const snap = await getDoc(doc(db, "users", partnerCode));
    if (!snap.exists()) return;
    const token = (snap.data() as any).expoPushToken as string | null;
    if (!token) return;
    await fetch("https://exp.host/--/api/v2/push/send", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: token, title, body, data: { type }, sound: "default" }),
    });
  } catch {}
}

// ── Context ───────────────────────────────────────────────────────────────────

const DEFAULT: IntimacyCtxType = {
  myStatus: null, partnerStatus: null,
  myCheckedIn: false, partnerCheckedIn: false, bothCheckedIn: false, needsBadge: false,
  checkIn: async () => {}, reset: async () => {},
};

const IntimacyCtx = createContext<IntimacyCtxType>(DEFAULT);

export function IntimacyCheckInProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [record, setRecord] = useState<IntimacyCheckInDoc | null>(null);

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const myName    = user?.name          ?? "Your partner";
  const coupleId  = userId && partnerId ? getCoupleId(userId, partnerId) : null;

  // partnerA = lexicographically first code (matches coupleId sort order)
  const isPartnerA = !!coupleId && [userId, partnerId].sort()[0] === userId;

  // ── Real-time listener on today's shared doc ─────────────────────────────
  useEffect(() => {
    if (!coupleId || !userId || !partnerId) { setRecord(null); return; }
    const today = todayISO();
    const ref = doc(db, "couples", coupleId, "intimacyCheckIns", today);
    const unsub: Unsubscribe = onSnapshot(ref, snap => {
      setRecord(snap.exists() ? (snap.data() as IntimacyCheckInDoc) : null);
    });
    return () => unsub();
  }, [coupleId, userId, partnerId]);

  // ── checkIn ───────────────────────────────────────────────────────────────
  const checkIn = async (status: string) => {
    if (!coupleId || !userId || !partnerId) return;
    const today = todayISO();
    const [pA, pB] = [userId, partnerId].sort();
    const ref  = doc(db, "couples", coupleId, "intimacyCheckIns", today);
    const snap = await getDoc(ref);
    const now  = new Date().toISOString();
    const existing = snap.exists() ? (snap.data() as IntimacyCheckInDoc) : null;

    // Determine partner's current state so we can decide notifications
    const partnerAlreadyDone = existing
      ? !!(isPartnerA ? existing.partnerBStatus : existing.partnerAStatus)
      : false;
    const alreadyNotifiedPartner = existing
      ? (isPartnerA ? existing.partnerBNotified : existing.partnerANotified)
      : false;

    // What the doc will look like after this write
    const updatedA = isPartnerA ? status : (existing?.partnerAStatus ?? null);
    const updatedB = isPartnerA ? (existing?.partnerBStatus ?? null) : status;
    const newBothCheckedIn = !!updatedA && !!updatedB;

    // Build the merge patch
    const patch: Record<string, any> = {
      coupleId,
      date:           today,
      partnerAUserId: pA,
      partnerBUserId: pB,
      [isPartnerA ? "partnerAStatus"      : "partnerBStatus"]:      status,
      [isPartnerA ? "partnerACheckedInAt" : "partnerBCheckedInAt"]: now,
      bothCheckedIn: newBothCheckedIn,
    };
    if (newBothCheckedIn && !existing?.revealedAt) patch.revealedAt = now;

    // Notify partner they're next (only if they haven't checked in yet and we haven't notified)
    const shouldNotifyPartner = !partnerAlreadyDone && !alreadyNotifiedPartner;
    if (shouldNotifyPartner) {
      patch[isPartnerA ? "partnerBNotified" : "partnerANotified"] = true;
      patch.lastNotificationSentAt = now;
    }
    // Mark both-checked-in notification as queued
    const bothNotifAlreadySent = existing?.bothCheckedInNotificationSent ?? false;
    if (newBothCheckedIn && !bothNotifAlreadySent) {
      patch.bothCheckedInNotificationSent = true;
    }

    await setDoc(ref, patch, { merge: true }).catch(() => {});

    // Fire-and-forget pushes (do not await so UI is instant)
    if (shouldNotifyPartner) {
      sendPush(
        partnerId,
        "💑 Intimacy Check-In",
        `${myName} answered today's vibe check. Your turn ❤️`,
        "intimacy_checkin",
      );
    }
    if (newBothCheckedIn && !bothNotifAlreadySent) {
      // Send "both in" push to partner
      sendPush(partnerId, "❤️ Both check-ins are in!", "Tap to see today's vibe.", "intimacy_reveal");
    }
  };

  // ── reset (clears only the current user's response) ──────────────────────
  const reset = async () => {
    if (!coupleId || !userId) return;
    const today = todayISO();
    const ref = doc(db, "couples", coupleId, "intimacyCheckIns", today);
    await updateDoc(ref, {
      [isPartnerA ? "partnerAStatus"      : "partnerBStatus"]:      null,
      [isPartnerA ? "partnerACheckedInAt" : "partnerBCheckedInAt"]: null,
      bothCheckedIn: false,
      revealedAt:    null,
      bothCheckedInNotificationSent: false,
    }).catch(() => {});
  };

  // ── Derived state ─────────────────────────────────────────────────────────
  const myStatus         = record ? (isPartnerA ? record.partnerAStatus : record.partnerBStatus) : null;
  const partnerStatus    = record ? (isPartnerA ? record.partnerBStatus : record.partnerAStatus) : null;
  const myCheckedIn      = !!myStatus;
  const partnerCheckedIn = !!partnerStatus;
  const bothCheckedIn    = record?.bothCheckedIn ?? false;
  // Badge: partner answered but I haven't — prompt me to complete
  const needsBadge       = partnerCheckedIn && !myCheckedIn;

  return (
    <IntimacyCtx.Provider value={{
      myStatus, partnerStatus, myCheckedIn, partnerCheckedIn, bothCheckedIn, needsBadge,
      checkIn, reset,
    }}>
      {children}
    </IntimacyCtx.Provider>
  );
}

export function useIntimacyCheckIn() {
  return useContext(IntimacyCtx);
}

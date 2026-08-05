import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, setDoc, updateDoc, onSnapshot, getDoc, serverTimestamp } from "../lib/trackedListeners";
import { deleteDoc } from "firebase/firestore";
import type { Unsubscribe } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { useNotifications } from "./NotificationsContext";
import { useStreak } from "./StreakContext";
import { writePartnerNote } from "./PartnerNotesContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import { askClaude } from "../lib/anthropicClient";
import { devTodayStr } from "../lib/devClock";

// This file's diagnostic logging traces user/couple IDs and, in a few spots,
// the couple's actual check-in reflection content — real relationship data
// that has no business reaching a production build's device logs. devLog is
// a drop-in console.log that's a no-op outside __DEV__.
function devLog(...args: unknown[]): void {
  if (__DEV__) console.log(...args);
}

// ── Types ──────────────────────────────────────────────────────────────────────

export type SoloMood =
  | "locked_in" | "good" | "okay" | "tired" | "stressed";

export type SoloFocus =
  | "fitness" | "faith" | "family" | "work" | "personal_growth" | "health";

export type CoupleMood =
  | "great" | "good" | "okay" | "down" | "stressed" | "frustrated" | "need_support";

export type ConnectionLevel =
  | "very_connected" | "connected" | "neutral" | "distant";

export type IntimacyStatus =
  | "feeling_connected" | "open_to_affection" | "neutral" | "not_today" | "lets_talk";

export type CheckIn = {
  userId:           string;
  date:             string;           // YYYY-MM-DD
  timestamp:        string;           // ISO
  mode:             "solo" | "couple";
  // Solo fields
  soloMood?:        SoloMood;
  focusArea?:       SoloFocus;
  // Couple fields
  coupleMood?:      CoupleMood;
  connectionLevel?: ConnectionLevel;
  intimacyStatus?:  IntimacyStatus;
  optionalNote?:    string;
  coupleId?:        string;
  // Daily question system
  dailyQuestion?:   string;
  wantsSupport?:    boolean;
};

export type PulseMessage = {
  text:     string;
  emoji:    string;
  color:    string;
  insight?: string;   // AI-generated, optional
};

// ── Utilities ──────────────────────────────────────────────────────────────────

export function todayStr(): string {
  // Routes through the Dev Clock so the whole app's notion of "today" can be
  // shifted from the Dev Menu in development. In production the offset is always
  // 0, so this equals the real local date.
  return devTodayStr();
}

// ── Pulse computation ──────────────────────────────────────────────────────────

const DISCONNECTED = new Set<ConnectionLevel>(["neutral", "distant"]);

export function computePulseMessage(my: CheckIn, partner: CheckIn, myName: string, partnerName: string): PulseMessage {
  if (my.intimacyStatus === "lets_talk" || partner.intimacyStatus === "lets_talk") {
    return { text: "Time for a conversation", emoji: "💬", color: "#8B5CF6" };
  }
  // Dynamic, name-based support messaging — driven by the explicit
  // wantsSupport flag each partner sets during check-in (not inferred from
  // mood), so this only ever fires when someone actually asked for it.
  if (my.wantsSupport && partner.wantsSupport) {
    return { text: "You both could use a little extra love today", emoji: "💙", color: "#3B82F6" };
  }
  if (my.wantsSupport) {
    return { text: `${myName} could use a little extra love today`, emoji: "💙", color: "#3B82F6" };
  }
  if (partner.wantsSupport) {
    return { text: `${partnerName} could use a little extra love today`, emoji: "💙", color: "#3B82F6" };
  }
  if (DISCONNECTED.has(my.connectionLevel!) && DISCONNECTED.has(partner.connectionLevel!)) {
    return { text: "Check in with each other tonight", emoji: "💛", color: "#F59E0B" };
  }
  if (!DISCONNECTED.has(my.connectionLevel!) && !DISCONNECTED.has(partner.connectionLevel!)) {
    return { text: "Both partners are feeling connected today", emoji: "❤️", color: "#F4724A" };
  }
  return { text: "You're in this together", emoji: "❤️", color: "#F4724A" };
}

// ── Push & AI helpers ──────────────────────────────────────────────────────────

async function sendSupportNotification(partnerCode: string, myName: string): Promise<void> {
  try {
    const snap = await getDoc(doc(db, "users", partnerCode));
    if (!snap.exists()) return;
    const token = (snap.data() as any).expoPushToken as string | null;
    if (!token) return;
    await fetch("https://exp.host/--/api/v2/push/send", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to:    token,
        title: "💙 Extra Love Needed",
        body:  `${myName} could use a little extra love from you today 💕`,
        data:  { type: "support_request" },
        sound: "default",
      }),
    });
  } catch {}
}

async function sendPushToPartner(partnerCode: string, myName: string): Promise<void> {
  try {
    const snap = await getDoc(doc(db, "users", partnerCode));
    if (!snap.exists()) return;
    const token = (snap.data() as any).expoPushToken as string | null;
    if (!token) return;
    await fetch("https://exp.host/--/api/v2/push/send", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to:    token,
        title: "💕 Relationship Check-In",
        body:  `${myName} completed today's relationship check-in ❤️`,
        data:  { type: "relationship_checkin" },
        sound: "default",
      }),
    });
  } catch {}
}

async function fetchAIInsight(
  myMood: string, myConn: string,
  ptMood: string, ptConn: string,
): Promise<string | null> {
  try {
    const text = await askClaude({
      prompt: `One partner feels ${myMood} and ${myConn}. The other feels ${ptMood} and ${ptConn}. Write one warm, concise relationship encouragement sentence. No emojis. No names.`,
      model: "claude-haiku-4-5-20251001",
      maxTokens: 80,
    });
    return text.trim() || null;
  } catch {
    return null;
  }
}

// ── Context ────────────────────────────────────────────────────────────────────

type CtxType = {
  myCheckIn:              CheckIn | null;
  partnerCheckIn:         CheckIn | null;
  // Whether THIS user has completed today's check-in, and whether that status
  // has finished loading (so the launch flow can wait before routing).
  hasCheckedInToday:      boolean;
  dailyStatusLoaded:      boolean;
  submitting:             boolean;
  pulseMessage:           PulseMessage | null;
  insightLoading:         boolean;
  dailyQuestion:          string | null;
  submitSoloCheckIn:      (mood: SoloMood, focus: SoloFocus) => Promise<void>;
  submitCoupleCheckIn:    (
    mood:            CoupleMood,
    connection:      ConnectionLevel,
    intimacy:        IntimacyStatus,
    dailyQuestion?:  string,
    wantsSupport?:   boolean,
    note?:           string,
  ) => Promise<void>;
  setCoupleDailyQuestion: (question: string) => Promise<void>;
  // Today's reflection "viewed" tracking — reflectionViewed reflects whether
  // the CURRENT user has opened today's reflection since it was last updated.
  // Resets to false for both partners whenever either submits/edits a
  // response, so the Home badge reappears until each has re-viewed it.
  reflectionViewed:       boolean;
  markReflectionViewed:   () => Promise<void>;
  // Dev tooling: fully reset today's check-in for the whole couple (clears every
  // source of truth + local state). Resolves {ok:false} on failure — never a
  // false success.
  resetTodayCheckIn:      () => Promise<{ ok: boolean; error?: string }>;
};

const Ctx = createContext<CtxType>({
  myCheckIn: null, partnerCheckIn: null,
  hasCheckedInToday: false, dailyStatusLoaded: false,
  submitting: false,
  pulseMessage: null, insightLoading: false, dailyQuestion: null,
  submitSoloCheckIn:      async () => {},
  submitCoupleCheckIn:    async () => {},
  setCoupleDailyQuestion: async () => {},
  reflectionViewed:       false,
  markReflectionViewed:   async () => {},
  resetTodayCheckIn:      async () => ({ ok: false }),
});

const LOCAL_KEY = "usplus_checkin_v3";

export function CheckInProvider({ children }: { children: React.ReactNode }) {
  // coupleId from UserContext is the authoritative shared couple ID derived from
  // both partners' invite codes. Always use this — never recompute locally.
  const { user, partner, coupleId: sharedCoupleId } = useUser();
  const { addNotification } = useNotifications();
  const { recordActivity }  = useStreak();

  const [myCheckIn,      setMyCheckIn]      = useState<CheckIn | null>(null);
  const [partnerCheckIn, setPartnerCheckIn] = useState<CheckIn | null>(null);
  const [submitting,     setSubmitting]     = useState(false);
  const [pulseMessage,   setPulseMessage]   = useState<PulseMessage | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [dailyQuestion,  setDailyQuestion]  = useState<string | null>(null);
  const [reflectionViewed, setReflectionViewed] = useState(false);
  // Has THIS user's today-status finished loading? The launch flow waits on this
  // so Home never flashes before the Daily Check-In decision. Reset whenever the
  // user / couple / local day changes; set true by the listeners below, and by a
  // safety timeout so a slow/failed load can never hang the splash.
  const [dailyStatusLoaded, setDailyStatusLoaded] = useState(false);
  const prevPartnerRef = useRef<CheckIn | null>(null);
  // Live local-date key — flips exactly at local midnight even if the app has
  // been open since yesterday, so these listeners re-bind to today's doc
  // instead of staying stuck on yesterday's.
  const dateKey = useLocalDateKey();

  // ── Daily-status "loaded" gate ────────────────────────────────────────────
  // On any change of user / couple / local day, mark the status un-loaded and
  // arm a safety timeout that forces it loaded after a few seconds — so the
  // launch splash always proceeds even if Firestore is slow or errors. The
  // listeners below set it loaded as soon as they resolve (usually well under a
  // second). Signed-out users have no listeners, so the timeout is what resolves
  // them (harmless — they never route to Home anyway).
  useEffect(() => {
    setDailyStatusLoaded(false);
    const t = setTimeout(() => setDailyStatusLoaded(true), 3500);
    return () => clearTimeout(t);
  }, [dateKey, sharedCoupleId, user?.inviteCode]);

  const hasCheckedInToday = myCheckIn?.date === todayStr();

  // ── Load from local storage (solo fast path only) ─────────────────────────
  // For paired users, the Firestore subcollection is the single source of truth.
  // Never use AsyncStorage to determine paired check-in status.
  useEffect(() => {
    if (!user?.inviteCode || sharedCoupleId) return; // skip when paired
    AsyncStorage.getItem(LOCAL_KEY).then(raw => {
      if (!raw) return;
      try {
        const stored: CheckIn = JSON.parse(raw);
        if (stored.date === todayStr() && stored.userId === user.inviteCode) {
          setMyCheckIn(stored);
        } else {
          AsyncStorage.removeItem(LOCAL_KEY);
        }
      } catch {}
    });
  }, [user?.inviteCode, sharedCoupleId]);

  // ── Firebase listener: own per-user check-in doc (solo users only) ─────────
  // Paired users use the subcollection listener below as their ONLY source of truth.
  useEffect(() => {
    if (!user?.inviteCode || sharedCoupleId) return; // skip when paired
    let unsub: Unsubscribe | undefined;
    try {
      unsub = onSnapshot(doc(db, "checkIns", `${user.inviteCode}_${todayStr()}`), snap => {
        setDailyStatusLoaded(true);
        if (snap.exists()) {
          const data = snap.data() as CheckIn;
          if (data.date === todayStr()) setMyCheckIn(data);
        }
      });
    } catch {}
    return () => { unsub?.(); };
  }, [user?.inviteCode, sharedCoupleId, dateKey]);

  // ── Firebase listener: couples/{coupleId}/dailyReflections/{date} ─────────
  // Primary real-time source for BOTH partners' responses when paired.
  // Uses a dedicated subcollection doc keyed by date so each partner's entry
  // is stored separately under responses[userId] and merged independently.
  useEffect(() => {
    const myId      = user?.inviteCode;
    const partnerId = partner?.inviteCode;
    if (!myId || !sharedCoupleId) return;

    const today   = todayStr();
    const docPath = `couples/${sharedCoupleId}/dailyReflections/${today}`;

    devLog("[DailyReflection] currentUserId:", myId);
    devLog("[DailyReflection] coupleId:", sharedCoupleId);
    devLog("[DailyReflection] partnerUserId:", partnerId ?? "none");
    devLog("[DailyReflection] Attaching listener →", docPath);

    // Clear BOTH check-ins when coupleId or date changes — never carry stale state
    setMyCheckIn(null);
    setPartnerCheckIn(null);
    setPulseMessage(null);
    setDailyQuestion(null);
    setReflectionViewed(false);
    prevPartnerRef.current = null;

    let unsub: Unsubscribe | undefined;
    try {
      unsub = onSnapshot(
        doc(db, "couples", sharedCoupleId, "dailyReflections", today),
        (snap) => {
          setDailyStatusLoaded(true);
          if (!snap.exists()) {
            // No reflection submitted yet today — both partners are "Not Started"
            devLog("[DailyReflection] No doc for today yet — both Not Started");
            setMyCheckIn(null);
            setPartnerCheckIn(null);
            setDailyQuestion(null);
            setReflectionViewed(false);
            return;
          }
          const snapData = snap.data();
          // Sync the shared daily question across both devices
          if (snapData.dailyQuestion) setDailyQuestion(snapData.dailyQuestion as string);
          const viewedBy = (snapData.viewedBy ?? {}) as Record<string, boolean>;
          setReflectionViewed(!!viewedBy[myId]);
          const responses = (snapData.responses ?? {}) as Record<string, any>;
          const myCheckedIn      = !!(responses[myId]?.date === today);
          const partnerCheckedIn = !!(partnerId && responses[partnerId]?.date === today);
          devLog("[DailyReflection] responses received:", JSON.stringify(responses));
          devLog("[DailyReflection] currentUserCheckedIn:", myCheckedIn, "partnerCheckedIn:", partnerCheckedIn);

          // ── My response: status comes ONLY from today's doc ─────────────
          const myResp = responses[myId];
          if (myResp?.date === today) {
            setMyCheckIn({
              userId:          myId,
              date:            today,
              timestamp:       myResp.submittedAt ?? new Date().toISOString(),
              mode:            "couple",
              coupleMood:      myResp.coupleMood,
              connectionLevel: myResp.connectionLevel,
              intimacyStatus:  myResp.intimacyStatus,
              optionalNote:    myResp.optionalNote ?? undefined,
              coupleId:        sharedCoupleId,
            });
          } else {
            // Doc exists but my entry is missing or from a different day
            setMyCheckIn(null);
          }

          // ── Partner response: status comes ONLY from today's doc ─────────
          if (partnerId) {
            const pResp = responses[partnerId];
            devLog("[DailyReflection] partner entry:", JSON.stringify(pResp ?? null));

            if (pResp?.date === today) {
              const partnerCI: CheckIn = {
                userId:          partnerId,
                date:            today,
                timestamp:       pResp.submittedAt ?? new Date().toISOString(),
                mode:            "couple",
                coupleMood:      pResp.coupleMood,
                connectionLevel: pResp.connectionLevel,
                intimacyStatus:  pResp.intimacyStatus,
                optionalNote:    pResp.optionalNote ?? undefined,
                coupleId:        sharedCoupleId,
              };
              // Fire in-app notification once per session when partner first appears
              if (!prevPartnerRef.current) {
                addNotification({
                  type:  "relationship_checkin",
                  title: "💕 Relationship Check-In",
                  body:  `${partner?.name ?? "Your partner"} completed today's check-in ❤️`,
                  data:  { type: "relationship_checkin" },
                });
              }
              prevPartnerRef.current = partnerCI;
              setPartnerCheckIn(partnerCI);
            } else {
              // Partner entry missing or from a different day
              setPartnerCheckIn(null);
            }
          }
        },
        (err) => {
          setDailyStatusLoaded(true); // never block routing on a listener error
          console.error("[DailyReflection] Listener error:", err.message);
        },
      );
    } catch (err: any) {
      console.error("[DailyReflection] onSnapshot setup error:", err?.message);
    }

    return () => {
      devLog("[DailyReflection] Detaching listener →", docPath);
      unsub?.();
    };
  }, [sharedCoupleId, user?.inviteCode, partner?.inviteCode, dateKey]);

  // ── Pulse + AI insight when both submitted ────────────────────────────────
  useEffect(() => {
    const today = todayStr();
    const my  = myCheckIn?.date === today && myCheckIn.mode === "couple" ? myCheckIn : null;
    const ptn = partnerCheckIn?.date === today && partnerCheckIn.mode === "couple" ? partnerCheckIn : null;
    if (!my || !ptn) { setPulseMessage(null); return; }

    const base = computePulseMessage(my, ptn, user?.name ?? "You", partner?.name ?? "Partner");
    setPulseMessage(base);

    if (user?.enablePulseInsights === false) return;
    setInsightLoading(true);
    fetchAIInsight(
      my.coupleMood ?? "okay", my.connectionLevel ?? "neutral",
      ptn.coupleMood ?? "okay", ptn.connectionLevel ?? "neutral",
    ).then(insight => {
      if (insight) setPulseMessage(prev => prev ? { ...prev, insight } : prev);
      setInsightLoading(false);
    });
  }, [myCheckIn, partnerCheckIn, user?.enablePulseInsights]);

  // ── Submit helpers ────────────────────────────────────────────────────────
  const persist = async (ci: CheckIn) => {
    try {
      await setDoc(doc(db, "checkIns", `${ci.userId}_${ci.date}`), ci);
    } catch {}
    setMyCheckIn(ci);
    AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(ci)).catch(() => {});
    recordActivity();
  };

  const submitSoloCheckIn = async (mood: SoloMood, focus: SoloFocus) => {
    if (!user?.inviteCode || myCheckIn?.date === todayStr()) return;
    if (user?.enableDailyCheckIn === false) return;
    setSubmitting(true);
    await persist({
      userId:    user.inviteCode,
      date:      todayStr(),
      timestamp: new Date().toISOString(),
      mode:      "solo",
      soloMood:  mood,
      focusArea: focus,
    });
    setSubmitting(false);
  };

  const submitCoupleCheckIn = async (
    mood: CoupleMood, connection: ConnectionLevel,
    intimacy: IntimacyStatus, dailyQuestionText?: string,
    wantsSupport?: boolean, note?: string,
  ) => {
    if (!user?.inviteCode || myCheckIn?.date === todayStr()) return;
    if (user?.enableDailyCheckIn === false) return;
    setSubmitting(true);

    const now    = new Date().toISOString();
    const today  = todayStr();
    const userId = user.inviteCode;

    // 1. Write to per-user check-in doc (history, streak, solo display)
    await persist({
      userId,
      date:            today,
      timestamp:       now,
      mode:            "couple",
      coupleMood:      mood,
      connectionLevel: connection,
      intimacyStatus:  intimacy,
      optionalNote:    note?.trim() || undefined,
      coupleId:        sharedCoupleId ?? undefined,
      dailyQuestion:   dailyQuestionText,
      wantsSupport:    wantsSupport,
    });

    // 2. Write to shared couple dailyReflections subcollection
    //    Path: couples/{coupleId}/dailyReflections/{date}
    //    Each partner's response is stored under responses[userId] and merged
    //    independently — never overwrites the partner's entry.
    if (sharedCoupleId) {
      const reflPath = `couples/${sharedCoupleId}/dailyReflections/${today}`;
      devLog("[DailyReflection] Writing to:", reflPath);
      devLog("[DailyReflection] userId:", userId, "coupleId:", sharedCoupleId);

      const myResponse = {
        userId,
        displayName:     user.name,
        coupleMood:      mood,
        connectionLevel: connection,
        intimacyStatus:  intimacy,
        optionalNote:    note?.trim() || null,
        wantsSupport:    wantsSupport ?? false,
        submittedAt:     now,
        date:            today,
      };

      try {
        // updateDoc with dot-notation: only writes this user's entry, never touches partner's
        const updatePayload: Record<string, unknown> = {
          [`responses.${userId}`]: myResponse,
          // A submit/edit invalidates any prior "viewed" state for both
          // partners — the badge should reappear until each re-views.
          viewedBy: {},
        };
        // Write shared daily question to the doc if provided (first submitter wins)
        if (dailyQuestionText) updatePayload.dailyQuestion = dailyQuestionText;
        await updateDoc(doc(db, "couples", sharedCoupleId, "dailyReflections", today), updatePayload as any);
        devLog("[DailyReflection] updateDoc succeeded");
      } catch (err: any) {
        // Doc doesn't exist yet — create it with this user's entry
        devLog("[DailyReflection] Doc not found, creating:", err?.code);
        try {
          await setDoc(
            doc(db, "couples", sharedCoupleId, "dailyReflections", today),
            {
              coupleId:      sharedCoupleId,
              date:          today,
              dailyQuestion: dailyQuestionText ?? null,
              responses:     { [userId]: myResponse },
              viewedBy:      {},
            },
          );
          devLog("[DailyReflection] setDoc (create) succeeded");
        } catch (e2: any) {
          console.error("[DailyReflection] Both writes failed:", e2?.message);
        }
      }
    }

    // 3. Push notification to partner
    if (partner?.inviteCode && user?.enablePushNotifications !== false) {
      if (wantsSupport) {
        sendSupportNotification(partner.inviteCode, user.name);
      } else {
        sendPushToPartner(partner.inviteCode, user.name);
      }
    }

    // 4. Surface optional note in shared Notes card
    if (note?.trim() && partner?.inviteCode && sharedCoupleId) {
      writePartnerNote(sharedCoupleId, userId, user.name, partner.inviteCode, note.trim()).catch(() => {});
    }

    setSubmitting(false);
  };

  const markReflectionViewed = async () => {
    const myId = user?.inviteCode;
    if (!myId || !sharedCoupleId || reflectionViewed) return;
    setReflectionViewed(true); // optimistic — avoids a flash of the badge while the write is in flight
    try {
      await updateDoc(doc(db, "couples", sharedCoupleId, "dailyReflections", todayStr()), {
        [`viewedBy.${myId}`]: true,
      });
    } catch {}
  };

  const setCoupleDailyQuestion = async (question: string) => {
    if (!sharedCoupleId || dailyQuestion) return; // already set — first writer wins
    const today = todayStr();
    setDailyQuestion(question);
    try {
      await updateDoc(doc(db, "couples", sharedCoupleId, "dailyReflections", today), {
        dailyQuestion: question,
      });
    } catch {
      // Doc doesn't exist yet — create the shell; submit will fill responses
      try {
        await setDoc(
          doc(db, "couples", sharedCoupleId, "dailyReflections", today),
          { coupleId: sharedCoupleId, date: today, dailyQuestion: question, responses: {} },
        );
      } catch {}
    }
  };

  // ── Full reset of TODAY's check-in for the whole couple (dev tooling) ────────
  // Clears every source of truth the Home screen reads, using the SAME paths /
  // date key the production flow writes: the shared dailyReflections doc (the
  // authority for paired status of BOTH partners), each partner's per-user
  // history doc, the solo AsyncStorage cache, and this provider's local state.
  // Verifies from Firestore that the authoritative state is incomplete before
  // reporting success. Returns {ok:false} (never a false "cleared") on failure.
  const resetTodayCheckIn = async (): Promise<{ ok: boolean; error?: string }> => {
    const myId = user?.inviteCode;
    if (!myId) return { ok: false, error: "No signed-in user" };
    const today = todayStr();
    const partnerId = partner?.inviteCode ?? null;

    // Every doc this reset touches, logged up front so the full flow is visible.
    const reflectionPath = sharedCoupleId ? `couples/${sharedCoupleId}/dailyReflections/${today}` : null;
    const myCheckInPath = `checkIns/${myId}_${today}`;
    const partnerCheckInPath = partnerId ? `checkIns/${partnerId}_${today}` : null;
    if (__DEV__) {
      console.log("[ResetCheckIn] resetTodayCheckIn() called");
      console.log("[ResetCheckIn] currentUser:", myId, "| partner:", partnerId ?? "(none)", "| coupleId:", sharedCoupleId ?? "(solo)");
      console.log("[ResetCheckIn] paths:", JSON.stringify({ reflectionPath, myCheckInPath, partnerCheckInPath }));
      console.log("[ResetCheckIn] BEFORE:", JSON.stringify({
        myCheckedIn: myCheckIn?.date === today, partnerCheckedIn: partnerCheckIn?.date === today,
      }));
    }

    // Best-effort delete that logs (never silently swallows) and reports whether
    // it actually removed the doc. A single doc's failure must not abort the
    // whole reset — the post-reset verification below is the real gate.
    const del = async (path: string, ref: ReturnType<typeof doc>): Promise<boolean> => {
      try {
        await deleteDoc(ref);
        if (__DEV__) console.log("[ResetCheckIn] deleted:", path);
        return true;
      } catch (e: any) {
        console.error("[ResetCheckIn] delete FAILED:", path, "|", e?.code ?? "", e?.message ?? e, "\n", e?.stack ?? "");
        return false;
      }
    };

    try {
      // 1. Shared couple reflection doc — the source of truth for paired status.
      if (sharedCoupleId && reflectionPath) {
        await del(reflectionPath, doc(db, "couples", sharedCoupleId, "dailyReflections", today));
      }
      // 2. Per-user history docs for BOTH partners (drives solo status + history).
      await del(myCheckInPath, doc(db, "checkIns", `${myId}_${today}`));
      if (partnerId && partnerCheckInPath) await del(partnerCheckInPath, doc(db, "checkIns", `${partnerId}_${today}`));
      // 3. Solo AsyncStorage cache.
      await AsyncStorage.removeItem(LOCAL_KEY).catch(() => {});
      // 4. Optimistic local clear so the UI updates immediately (the listener
      //    confirms the same shortly after).
      setMyCheckIn(null);
      setPartnerCheckIn(null);
      setPulseMessage(null);
      setReflectionViewed(false);
      prevPartnerRef.current = null;

      // 5. Confirm the authoritative state is now incomplete before success.
      let incomplete = true;
      if (sharedCoupleId) {
        const snap = await getDoc(doc(db, "couples", sharedCoupleId, "dailyReflections", today));
        const responses = snap.exists() ? ((snap.data() as any).responses ?? {}) : {};
        incomplete = !(responses[myId]?.date === today) && !(partnerId && responses[partnerId]?.date === today);
      } else {
        incomplete = !(await getDoc(doc(db, "checkIns", `${myId}_${today}`))).exists();
      }
      if (__DEV__) console.log("[ResetCheckIn] AFTER: confirmedIncomplete =", incomplete, incomplete ? "→ SUCCESS" : "→ FAILURE");
      return incomplete ? { ok: true } : { ok: false, error: "Still marked complete after reset" };
    } catch (e: any) {
      console.error("[ResetCheckIn] FAILED:", e?.code ?? "", e?.message ?? e, "\n", e?.stack ?? "");
      return { ok: false, error: e?.message ?? "Reset failed" };
    }
  };

  return (
    <Ctx.Provider value={{
      myCheckIn, partnerCheckIn,
      hasCheckedInToday, dailyStatusLoaded,
      submitting,
      pulseMessage, insightLoading, dailyQuestion,
      submitSoloCheckIn, submitCoupleCheckIn, setCoupleDailyQuestion,
      reflectionViewed, markReflectionViewed, resetTodayCheckIn,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCheckIn() {
  return useContext(Ctx);
}

// ── Backward-compat: old MoodOption alias ─────────────────────────────────────
export type MoodOption = CoupleMood;

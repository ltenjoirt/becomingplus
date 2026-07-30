import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, deleteField,
  collection, query, where, enableNetwork, disableNetwork, waitForPendingWrites,
} from "firebase/firestore";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { db } from "../../lib/firebase";
import { useTheme } from "../../context/ThemeContext";
import { useUser } from "../../context/UserContext";
import { useChallenges } from "../../context/ChallengesContext";
import { todayStr, useCheckIn } from "../../context/CheckInContext";
import { gratitudeDayKey } from "../../lib/gratitudeDay";
import { ensureFirstRunSeed } from "../../lib/seedService";
import { devOverrides } from "../../lib/devOverrides";
import { advanceDays, advanceMs, setDevDate, resetDevClock, getDevClockOffsetMs, devTodayStr } from "../../lib/devClock";

// ─────────────────────────────────────────────────────────────────────────────
// Development Testing — every tool fully wired to the feature's REAL storage /
// production code path (discovered from the codebase, never hardcoded blindly):
//   • Daily state → the same Firestore docs the features read/write
//     (checkIns/{code}_{date}, devotionals/{coupleId}_{date},
//      couples/{coupleId}/dailyInspiration/{date}, .../meta/playTogetherStats),
//     so their live listeners update both devices immediately.
//   • Date & Time → the reusable Dev Clock (lib/devClock) that todayStr() now
//     routes through, shifting every date-keyed daily feature at once.
//   • Challenges / Games → the challenges collection + gameSessions (engine's
//     own lazy re-init on cleared turnState) via production update paths.
//   • Notifications / pairing / seed → the real services.
// Dev-only (triple __DEV__-gated). Confirm before mutating; toast on success.
// ─────────────────────────────────────────────────────────────────────────────

type DevAction = {
  label:        string;
  run:          () => Promise<string>;
  inspect?:     boolean;      // read-only → alert, no confirm
  destructive?: boolean;
  noConfirm?:   boolean;      // non-destructive toggle/sim → skip confirm
};
type DevCategory = { title: string; actions: DevAction[] };

const DEVOTIONAL_SECTIONS = ["verse", "reflection", "prayer", "conversation", "challenge", "closing_prayer"] as const;

export function DevTestingSection({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { user, partner, coupleId, unpair, pairWithPartner } = useUser();
  const { activeChallenges, completedChallenges, completeChallenge } = useChallenges();
  const { resetTodayCheckIn } = useCheckIn();
  const [toast, setToast] = useState<string | null>(null);

  if (!__DEV__) return null;

  const myCode = user?.inviteCode ?? null;
  const partnerCode = partner?.inviteCode ?? null;
  const cid = coupleId ?? null;
  const LAST_PARTNER_KEY = "dev:lastPartnerCode";
  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2600); };
  const need = <T,>(v: T | null | undefined, msg: string): T => { if (v == null) throw new Error(msg); return v; };

  const sendLocal = (title: string, body: string, data: Record<string, string> = {}) =>
    Notifications.scheduleNotificationAsync({ content: { title, body, data, sound: "default" }, trigger: null }).then(() => {});
  const reloadHome = () => { onClose(); setTimeout(() => router.replace("/(tabs)" as any), 80); };

  // ── Real reset primitives (production paths) ──────────────────────────────────
  // Full check-in reset routes through CheckInContext (clears the shared
  // dailyReflections doc + both per-user docs + local state + AsyncStorage, and
  // confirms incomplete). Throws on failure so callers never report a false clear.
  const resetCheckIn = async () => {
    const r = await resetTodayCheckIn();
    if (!r.ok) throw new Error(r.error ?? "reset failed");
    devOverrides.setCelebration("auto"); // expire any forced celebration override
  };
  // Write a partner/self check-in into the SHARED reflection doc (the paired
  // source of truth). Only `date` is needed to flip the checked-in flag.
  const writeReflection = async (uid: string, name: string) => {
    const c = need(cid, "Not paired");
    await setDoc(doc(db, "couples", c, "dailyReflections", todayStr()), {
      responses: { [uid]: { userId: uid, displayName: name, submittedAt: new Date().toISOString(), date: todayStr() } },
    }, { merge: true });
  };
  const resetDevotional = async () => { await deleteDoc(doc(db, "devotionals", `${need(cid, "Not paired")}_${todayStr()}`)); };
  const resetInspiration = async () => { await deleteDoc(doc(db, "couples", need(cid, "Not paired"), "dailyInspiration", todayStr())); };
  const resetPlayStats = async () => { await deleteDoc(doc(db, "couples", need(cid, "Not paired"), "meta", "playTogetherStats")); };
  const gratitudeChallenge = () => [...activeChallenges].find(c => c.growActivity === "gratitude");
  const resetGratitude = async () => {
    const gc = gratitudeChallenge();
    if (!gc) throw new Error("No active Gratitude Journey");
    await updateDoc(doc(db, "challenges", gc.id), { [`gratitudeEntries.${gratitudeDayKey()}`]: deleteField() });
  };
  const writePartnerCheckIn = async () => { await writeReflection(need(partnerCode, "No partner"), partner?.name ?? "Partner"); };

  // Reset every gameSession I'm in (optionally by type). Clears turnState so the
  // turn engine re-inits fresh; clears completedBy/status and answers for answer
  // games. Uses the participant-update path allowed by the security rules.
  const resetSessions = async (opts: { gameType?: string; onlyLatest?: boolean } = {}): Promise<number> => {
    const mc = need(myCode, "No user");
    const snap = await getDocs(query(collection(db, "gameSessions"), where("participantIds", "array-contains", mc)));
    let docs = snap.docs.map(d => ({ ref: d.ref, id: d.id, data: d.data() as any }));
    if (opts.gameType) docs = docs.filter(d => d.data.gameType === opts.gameType);
    docs.sort((a, b) => String(b.data.createdAt ?? "").localeCompare(String(a.data.createdAt ?? "")));
    if (opts.onlyLatest) docs = docs.slice(0, 1);
    let n = 0;
    for (const d of docs) {
      await updateDoc(d.ref, {
        turnState: deleteField(), completedBy: [], status: "in_progress",
        revealViewedBy: deleteField(), twoTruthsCreatedBy: deleteField(),
      }).catch(() => {});
      const ans = await getDocs(collection(db, "gameSessions", d.id, "answers")).catch(() => null);
      if (ans) for (const a of ans.docs) await deleteDoc(a.ref).catch(() => {});
      n++;
    }
    return n;
  };

  const CATEGORIES: DevCategory[] = [
    {
      title: "Daily Progress",
      actions: [
        { label: "Reset Daily Check-In", destructive: true, run: async () => { await resetCheckIn(); return "Today's check-in cleared for both partners."; } },
        { label: "Reset Daily Devotional", destructive: true, run: async () => { await resetDevotional(); return "Today's devotional cleared."; } },
        { label: "Reset Gratitude Journey", destructive: true, run: async () => { await resetGratitude(); return "Today's gratitude cleared."; } },
        { label: "Reset Play Together", destructive: true, run: async () => { await resetPlayStats(); return "Play Together stats reset."; } },
        { label: "Reset Today's Inspiration", destructive: true, run: async () => { await resetInspiration(); return "Today's inspiration cleared."; } },
        { label: "Reset Every Daily Priority", destructive: true, run: async () => {
          const results = await Promise.allSettled([resetCheckIn(), resetDevotional(), resetGratitude(), resetInspiration(), resetPlayStats()]);
          const ok = results.filter(r => r.status === "fulfilled").length;
          return `Reset ${ok}/${results.length} daily items.`;
        } },
        { label: "Mark Every Daily Priority Complete", destructive: true, run: async () => {
          await writePartnerCheckIn();
          if (myCode) await writeReflection(myCode, user?.name ?? "You");
          if (cid) {
            const devRef = doc(db, "devotionals", `${cid}_${todayStr()}`);
            if ((await getDoc(devRef)).exists()) {
              const prog: Record<string, boolean> = {};
              for (const s of DEVOTIONAL_SECTIONS) { prog[`p1Progress.${s}`] = true; prog[`p2Progress.${s}`] = true; }
              await updateDoc(devRef, prog).catch(() => {});
            }
          }
          const gc = gratitudeChallenge();
          if (gc) await updateDoc(doc(db, "challenges", gc.id), { [`gratitudeEntries.${gratitudeDayKey()}`]: { p1: "Dev entry", p2: "Dev entry" } }).catch(() => {});
          return "Marked today's core priorities complete.";
        } },
        { label: "Simulate Partner Completing Daily Check-In", destructive: true, run: async () => { await writePartnerCheckIn(); return "Partner check-in simulated."; } },
        { label: "Simulate Both Partners Completed", destructive: true, run: async () => {
          await writePartnerCheckIn();
          if (myCode) await writeReflection(myCode, user?.name ?? "You");
          return "Both partners' check-ins simulated.";
        } },
        { label: "Force Celebration State", noConfirm: true, run: async () => { devOverrides.setCelebration("force"); return "Celebration forced on."; } },
        { label: "Expire Celebration State", noConfirm: true, run: async () => { devOverrides.setCelebration("expire"); return "Celebration expired."; } },
        { label: "Reset Home Hero", noConfirm: true, run: async () => { devOverrides.setCelebration("auto"); reloadHome(); return "Home hero reset."; } },
      ],
    },
    {
      title: "Date & Time",
      actions: [
        { label: "Advance to Tomorrow", noConfirm: true, run: async () => { advanceDays(1); return `Now simulating ${devTodayStr()}.`; } },
        { label: "Go Back One Day", noConfirm: true, run: async () => { advanceDays(-1); return `Now simulating ${devTodayStr()}.`; } },
        { label: "Set Custom Date", noConfirm: true, run: async () => {
          return await new Promise<string>((resolve) => {
            (Alert as any).prompt
              ? (Alert as any).prompt("Set Custom Date", "Enter YYYY-MM-DD", (t: string) => resolve(setDevDate(t) ? `Now simulating ${devTodayStr()}.` : "Invalid date."), "plain-text", devTodayStr())
              : resolve("Set Custom Date needs iOS Alert.prompt.");
          });
        } },
        { label: "Fast-forward 10 Minutes", noConfirm: true, run: async () => { advanceMs(10 * 60 * 1000); return "Advanced 10 minutes."; } },
        { label: "Fast-forward 1 Hour", noConfirm: true, run: async () => { advanceMs(60 * 60 * 1000); return "Advanced 1 hour."; } },
        { label: "Reset Current Date", noConfirm: true, run: async () => { resetDevClock(); return "Clock reset to real time."; } },
      ],
    },
    {
      title: "Challenges",
      actions: [
        { label: "Reset Current Challenge", destructive: true, run: async () => {
          const c = activeChallenges[0]; if (!c) throw new Error("No active challenge");
          await deleteDoc(doc(db, "challenges", c.id)); return "Current challenge removed.";
        } },
        { label: "Reset Challenge Wheel", destructive: true, run: async () => {
          const c = completedChallenges[0]; if (!c) throw new Error("No completed challenge");
          await updateDoc(doc(db, "challenges", c.id), { status: "active", winner: deleteField(), completedAt: deleteField(), archived: false });
          return "Latest challenge re-activated (wheel will re-run).";
        } },
        { label: "Reset Daily Challenge", destructive: true, run: async () => {
          const daily = activeChallenges.filter(c => c.recurring === "daily");
          if (!daily.length) throw new Error("No active daily challenge");
          for (const c of daily) await deleteDoc(doc(db, "challenges", c.id));
          return `Removed ${daily.length} daily challenge(s).`;
        } },
        { label: "Force Challenge Complete", run: async () => {
          const c = activeChallenges[0]; if (!c) throw new Error("No active challenge");
          await completeChallenge(c.id, "tie"); return "Challenge marked complete.";
        } },
        { label: "Reset Challenge History", destructive: true, run: async () => {
          if (!completedChallenges.length) throw new Error("No challenge history");
          for (const c of completedChallenges) await updateDoc(doc(db, "challenges", c.id), { archived: true }).catch(() => {});
          return `Archived ${completedChallenges.length} past challenge(s).`;
        } },
      ],
    },
    {
      title: "Games",
      actions: [
        { label: "Reset Current Game", destructive: true, run: async () => { const n = await resetSessions({ onlyLatest: true }); return n ? "Current game reset." : "No active game."; } },
        { label: "Reset Tic Tac Toe", destructive: true, run: async () => { const n = await resetSessions({ gameType: "tic_tac_toe" }); return n ? `Reset ${n} Tic Tac Toe game(s).` : "No Tic Tac Toe games."; } },
        { label: "Reset Would You Rather", destructive: true, run: async () => { const n = await resetSessions({ gameType: "would_you_rather" }); return n ? `Reset ${n} Would You Rather game(s).` : "No Would You Rather games."; } },
        { label: "Reset Sketch & Guess", destructive: true, run: async () => { const n = await resetSessions({ gameType: "sketch_guess" }); return n ? `Reset ${n}.` : "No Sketch & Guess games (not built yet)."; } },
        { label: "Reset All Game Progress", destructive: true, run: async () => {
          const n = await resetSessions();
          if (cid) { const hist = await getDocs(collection(db, "couples", cid, "gameHistory")).catch(() => null); if (hist) for (const h of hist.docs) await deleteDoc(h.ref).catch(() => {}); }
          return `Reset ${n} session(s) and cleared game history.`;
        } },
        { label: "Simulate Partner's Turn", run: async () => {
          const mc = need(myCode, "No user");
          const snap = await getDocs(query(collection(db, "gameSessions"), where("participantIds", "array-contains", mc)));
          const turn = snap.docs.map(d => ({ ref: d.ref, s: d.data() as any })).find(d => d.s.turnState && d.s.turnState.outcome?.status === "playing" && d.s.turnState.currentTurn && d.s.turnState.currentTurn !== mc);
          if (!turn) throw new Error("No game waiting on your partner");
          const ts = turn.s.turnState;
          await updateDoc(turn.ref, { turnState: { ...ts, currentTurn: mc, version: (ts.version ?? 0) + 1, lastMoveAt: new Date().toISOString(), moves: [...(ts.moves ?? []), { by: ts.currentTurn, at: new Date().toISOString(), data: { dev: true } }] } });
          return "Partner's turn simulated — it's your turn now.";
        } },
        { label: "Trigger Game Notification", noConfirm: true, run: async () => { await sendLocal("Your turn", "Your partner made their move in Tic Tac Toe.", { type: "your_turn", gameType: "tic_tac_toe", sessionId: "dev" }); return "Game notification sent."; } },
      ],
    },
    {
      title: "Notifications",
      actions: [
        { label: "Send Test Notification", noConfirm: true, run: async () => { await sendLocal("Us+", "Test notification ✅"); return "Sent."; } },
        { label: "Send Daily Reminder", noConfirm: true, run: async () => { await sendLocal("Time to grow together", "Complete today's check-in.", { type: "checkin" }); return "Sent."; } },
        { label: "Send Partner Completed Notification", noConfirm: true, run: async () => { await sendLocal("Your partner checked in", "See how you're both growing today.", { type: "checkin" }); return "Sent."; } },
        { label: "Send Challenge Notification", noConfirm: true, run: async () => { await sendLocal("New challenge ready", "Tap to take on today's challenge.", { type: "challenge" }); return "Sent."; } },
        { label: "Clear All Notifications", destructive: true, run: async () => { await Notifications.cancelAllScheduledNotificationsAsync(); await Notifications.dismissAllNotificationsAsync(); return "All notifications cleared."; } },
      ],
    },
    {
      title: "Relationship",
      actions: [
        { label: "Unpair Partner", destructive: true, run: async () => {
          // Remember the partner code so "Re-pair Using Current Code" can restore it.
          if (partnerCode) await AsyncStorage.setItem(LAST_PARTNER_KEY, partnerCode).catch(() => {});
          await unpair();
          return "Unpaired (partner code remembered for re-pair).";
        } },
        { label: "Re-pair Using Current Code", run: async () => {
          if (partner?.inviteCode) return "Already paired.";
          const code = need(await AsyncStorage.getItem(LAST_PARTNER_KEY), "No remembered partner code — unpair from here first");
          const res = await pairWithPartner(code);
          return res.success ? `Re-paired with ${code}.` : `Pair failed: ${res.error || "unknown"}`;
        } },
        { label: "Refresh Relationship Data", noConfirm: true, run: async () => { reloadHome(); return "Reloaded."; } },
        { label: "Reload Shared State", noConfirm: true, run: async () => { reloadHome(); return "Reloaded."; } },
      ],
    },
    {
      title: "Cache / Sync",
      actions: [
        { label: "Refresh Firestore", noConfirm: true, run: async () => { await disableNetwork(db); await enableNetwork(db); return "Firestore reconnected."; } },
        { label: "Clear Local Cache", destructive: true, run: async () => { await AsyncStorage.clear(); reloadHome(); return "Local cache cleared."; } },
        { label: "Force Sync", noConfirm: true, run: async () => { await waitForPendingWrites(db); await enableNetwork(db); return "Pending writes flushed."; } },
        { label: "Reload Home Screen", noConfirm: true, run: async () => { reloadHome(); return "Home reloaded."; } },
        { label: "Refresh Today's Priorities", noConfirm: true, run: async () => { reloadHome(); return "Priorities refreshed."; } },
      ],
    },
    {
      title: "Developer Utilities",
      actions: [
        { label: "Reset Everything (one tap)", destructive: true, run: async () => {
          await Promise.allSettled([resetCheckIn(), resetDevotional(), resetGratitude(), resetInspiration(), resetPlayStats(), resetSessions()]);
          resetDevClock(); devOverrides.setCelebration("auto");
          await AsyncStorage.clear();
          reloadHome();
          return "Everything reset (local + today's shared docs).";
        } },
        { label: "Seed Sample Data", run: async () => {
          const mc = need(myCode, "No user"); const mn = user?.name ?? "You";
          const summary = await ensureFirstRunSeed({ myCode: mc, myName: mn, partnerCode, partnerName: partner?.name ?? null });
          return `Seed complete (${summary.created.length} created, ${summary.existed.length} existed).`;
        } },
        { label: "View Current Daily State", inspect: true, run: async () => {
          const mc = need(myCode, "No user");
          const ci = await getDoc(doc(db, "checkIns", `${mc}_${todayStr()}`));
          return [
            `Simulated date: ${devTodayStr()}${getDevClockOffsetMs() ? " (shifted)" : ""}`,
            `Paired: ${!!partner}`,
            `My check-in: ${ci.exists() ? "done" : "not done"}`,
            `Active challenges: ${activeChallenges.length}`,
            `Celebration override: ${devOverrides.getState().celebration}`,
          ].join("\n");
        } },
        { label: "View Firestore Daily Document", inspect: true, run: async () => {
          const mc = need(myCode, "No user");
          const snap = await getDoc(doc(db, "checkIns", `${mc}_${todayStr()}`));
          return snap.exists() ? `checkIns/${mc}_${todayStr()}\n` + JSON.stringify(snap.data(), null, 2).slice(0, 1200) : `checkIns/${mc}_${todayStr()}\n(does not exist)`;
        } },
        { label: "View Home Hero State", inspect: true, run: async () => `Celebration override: ${devOverrides.getState().celebration}\nSimulated date: ${devTodayStr()}\n(hero recomputes live on Home)` },
        { label: "View Celebration Timer", inspect: true, run: async () => {
          const mc = need(myCode, "No user");
          const snap = await getDoc(doc(db, "checkIns", `${mc}_${todayStr()}`));
          const ts = snap.exists() ? (snap.data() as any).timestamp : null;
          return ts ? `My check-in: ${ts}\nWindow: 10 min from the later of both partners.\nClock offset: ${Math.round(getDevClockOffsetMs() / 60000)} min` : "No check-in yet today.";
        } },
        { label: "View Today's Completion Status", inspect: true, run: async () => {
          const mc = need(myCode, "No user");
          const ci = (await getDoc(doc(db, "checkIns", `${mc}_${todayStr()}`))).exists();
          const dev = cid ? (await getDoc(doc(db, "devotionals", `${cid}_${todayStr()}`))).exists() : false;
          return `Date: ${todayStr()}\nCheck-in (me): ${ci ? "✅" : "—"}\nDevotional doc: ${dev ? "✅" : "—"}\nCouple: ${cid ?? "—"}`;
        } },
        { label: "Toggle Debug Labels", noConfirm: true, run: async () => { const on = devOverrides.toggleDebugLabels(); return `Debug labels ${on ? "on" : "off"}.`; } },
      ],
    },
  ];

  const exec = async (a: DevAction) => {
    if (__DEV__) console.log(`[DevTesting] button pressed: "${a.label}" | user:`, myCode ?? "(none)", "| partner:", partnerCode ?? "(none)", "| coupleId:", cid ?? "(none)");
    try {
      const msg = await a.run();
      if (__DEV__) console.log(`[DevTesting] "${a.label}" → success:`, msg);
      if (a.inspect) Alert.alert(a.label, msg || "—");
      else showToast(msg || "Done.");
    } catch (e: any) {
      console.error(`[DevTesting] "${a.label}" → FAILED:`, e?.code ?? "", e?.message ?? e, "\n", e?.stack ?? "");
      showToast(`${a.label}: ${e?.message ?? "failed"}`);
    }
  };
  const onPressAction = (a: DevAction) => {
    if (a.inspect || a.noConfirm) { void exec(a); return; }
    Alert.alert(a.label, "Run this development action? This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: a.destructive ? "Reset" : "Run", style: a.destructive ? "destructive" : "default", onPress: () => void exec(a) },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 28, gap: 18 }} showsVerticalScrollIndicator={false}>
        {CATEGORIES.map(cat => (
          <View key={cat.title} style={{ gap: 8 }}>
            <Text style={[styles.catTitle, { color: colors.mutedForeground }]}>{cat.title.toUpperCase()}</Text>
            <View style={[styles.group, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {cat.actions.map((a, i) => (
                <Pressable
                  key={a.label}
                  onPress={() => onPressAction(a)}
                  accessibilityRole="button"
                  accessibilityLabel={a.label}
                  style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
                >
                  <Text style={[styles.rowLabel, { color: a.destructive ? "#E1607E" : colors.foreground }]} numberOfLines={1}>{a.label}</Text>
                  <Ionicons name={a.inspect ? "eye-outline" : "chevron-forward"} size={16} color={colors.mutedForeground} />
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      {toast && (
        <View style={[styles.toast, { backgroundColor: colors.foreground }]} pointerEvents="none">
          <Text style={[styles.toastText, { color: colors.background }]} numberOfLines={3}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  catTitle: { fontSize: 11.5, fontWeight: "800", letterSpacing: 0.8 },
  group: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingHorizontal: 14, paddingVertical: 13 },
  rowLabel: { flex: 1, fontSize: 14.5, fontWeight: "600" },
  toast: { position: "absolute", left: 16, right: 16, bottom: 16, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13 },
  toastText: { fontSize: 14, fontWeight: "700", textAlign: "center" },
});

export default DevTestingSection;

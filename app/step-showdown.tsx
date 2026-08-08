import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Platform, Pressable,
  RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import Avatar from "../components/Avatar";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import { useUser } from "../context/UserContext";
import { StepPermissionSheet } from "../components/StepPermissionSheet";
import { getStepConnectionStatus } from "../lib/stepService";
import {
  StepChallenge, StepParticipant, StepMode, StepModeMeta, STEP_MODES, modeMeta,
  computeWeekendWindow, formatWindowLocal, firstName, stepsToDistanceKm, formatDistanceKm,
  percentComplete, leaderSummary, isEnded, shouldFinalize, combinedProgress, formatRemaining, formatSyncedAgo,
} from "../lib/stepShowdown/model";
import {
  listenToCurrentStepChallenge, listenToStepChallenge, createStepChallenge,
  acceptStepChallenge, declineStepChallenge, cancelStepChallenge, finalizeStepChallenge,
  useStepShowdownHistory, StepShowdownHistoryEntry,
} from "../lib/stepShowdown/service";
import { startStepSyncEngine, listenToParticipants, syncMyStepTotal, StepSyncResult } from "../lib/stepShowdown/sync";
import { haptic } from "../lib/playTogetherHaptics";

// ── Step Showdown — the full experience (Phase 8) ─────────────────────────────
// Five modes (First to Goal, Most Steps Today, Weekend Showdown, Seven-Day, and
// the co-op Walk Together). Setup is mode-first. Both partners accept before the
// window begins. Live shows only challenge-window steps; a partner's total comes
// ONLY from Firestore (never their raw Health). Auto-finishes on goal/time, then
// celebrates + writes couple history.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#0891B2", ACCENT2 = "#06B6D4";
const GOLD = "#F5A623", DAY = 86_400_000;

type Person = { code: string; name: string; photo?: string | null };
const fmtDate = (ms: number) => new Date(ms).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function StepShowdownScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  // When opened from Fitness → <category> → Step Showdown, return to that category
  // on exit (header back / decline / Done); otherwise plain back to wherever we came.
  const { fromFitnessCat } = useLocalSearchParams<{ fromFitnessCat?: string }>();
  const goBack = () => {
    if (typeof fromFitnessCat === "string" && fromFitnessCat) {
      router.replace({ pathname: "/(tabs)/challenges", params: { reopenFitnessCat: fromFitnessCat } } as any);
    } else {
      router.back();
    }
  };
  const { user, partner, coupleId, mode } = useUser();
  const myCode = user?.inviteCode ?? "";
  const partnerCode = partner?.inviteCode ?? "";
  const me: Person = { code: myCode, name: user?.name ?? "You", photo: user?.profilePicture };
  const them: Person = { code: partnerCode, name: partner?.name ?? "Partner", photo: partner?.profilePicture };

  const [challenge, setChallenge] = useState<StepChallenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveId, setLiveId] = useState<string | null>(null);

  const [connected, setConnected] = useState(false);
  const [showPerm, setShowPerm] = useState(false);
  const pendingAction = useRef<null | (() => void)>(null);

  useEffect(() => {
    if (!coupleId) { setLoading(false); return; }
    const unsub = listenToCurrentStepChallenge(coupleId, c => { setChallenge(c); setLoading(false); });
    return () => unsub();
  }, [coupleId]);

  useEffect(() => { if (challenge && challenge.status === "active") setLiveId(challenge.id); }, [challenge]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const status = await getStepConnectionStatus();
      if (cancelled) return;
      if (status === "granted") setConnected(true); else setShowPerm(true);
    })();
    return () => { cancelled = true; };
  }, []);

  const withPermission = (action: () => void) => {
    if (connected) { action(); return; }
    pendingAction.current = action;
    setShowPerm(true);
  };
  const resolvePending = () => { const a = pendingAction.current; pendingAction.current = null; a?.(); };

  const header = (title: string) => (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={goBack} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
      <View style={S.navBtn} />
    </View>
  );

  const permSheet = (
    <StepPermissionSheet
      visible={showPerm}
      onConnected={() => { setConnected(true); setShowPerm(false); resolvePending(); }}
      onManual={() => { setShowPerm(false); resolvePending(); }}
      onDismiss={() => { setShowPerm(false); resolvePending(); }}
    />
  );

  let content: React.ReactNode;

  if (mode !== "paired" || !coupleId) {
    content = (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header("Step Showdown")}
        <View style={S.center}>
          <Ionicons name="footsteps-outline" size={34} color={colors.mutedForeground} />
          <Text style={[S.body, { color: colors.mutedForeground, textAlign: "center" }]}>Connect with your partner to start a Step Showdown.</Text>
        </View>
      </View>
    );
  } else if (loading) {
    content = <View style={[S.root, { backgroundColor: colors.background }]}>{header("Step Showdown")}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  } else if (liveId) {
    content = (
      <StepShowdownLive
        S={S} colors={colors} insets={insets} header={header} router={router}
        challengeId={liveId} me={me} them={them}
        connected={connected} onConnectSteps={() => { pendingAction.current = null; setShowPerm(true); }}
        onExit={goBack}
      />
    );
  } else if (challenge && challenge.status === "pending") {
    const iCreated = challenge.createdBy === myCode;
    content = iCreated ? (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header("Step Showdown")}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A" }]}><Ionicons name="hourglass-outline" size={28} color={ACCENT} /></View>
          <Text style={[S.h1, { color: colors.foreground, marginTop: 14 }]}>{challenge.name}</Text>
          <Text style={[S.body, { color: colors.mutedForeground, marginTop: 8 }]}>Waiting for {firstName(them.name)} to accept. Tracking begins once you both accept.</Text>
          <ChallengeSummary challenge={challenge} S={S} colors={colors} />
          <Pressable style={[S.secondaryBtn, { borderColor: colors.border + "90", marginTop: 22 }]} onPress={async () => { await cancelStepChallenge(challenge.id, myCode); }} accessibilityRole="button" accessibilityLabel="Cancel challenge">
            <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Cancel</Text>
          </Pressable>
        </ScrollView>
      </View>
    ) : (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header("Step Showdown")}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A" }]}><Ionicons name={modeMeta(challenge.mode).icon as any} size={28} color={ACCENT} /></View>
          <Text style={[S.h1, { color: colors.foreground, marginTop: 14 }]}>{challenge.name}</Text>
          <Text style={[S.body, { color: colors.mutedForeground, marginTop: 8 }]}>{firstName(them.name)} invited you to {modeMeta(challenge.mode).label}. Accept to start — tracking begins once you both accept.</Text>
          <ChallengeSummary challenge={challenge} S={S} colors={colors} />
          <View style={{ gap: 10, marginTop: 22 }}>
            <Pressable style={S.primaryWrap} onPress={() => { haptic("medium"); withPermission(async () => { await acceptStepChallenge(challenge.id, myCode, Date.now()); }); }} accessibilityRole="button" accessibilityLabel="Accept">
              <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}><Text style={S.primaryTxt}>Accept Challenge</Text></LinearGradient>
            </Pressable>
            <Pressable style={S.ghostBtn} onPress={async () => { await declineStepChallenge(challenge.id, myCode); goBack(); }} accessibilityRole="button" accessibilityLabel="Decline">
              <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Decline</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  } else {
    content = <SetupForm {...{ S, colors, insets, header, them, myCode, partnerCode, coupleId, withPermission }} />;
  }

  return <>{content}{permSheet}</>;
}

// ── LIVE + celebration ────────────────────────────────────────────────────────
function StepShowdownLive({ S, colors, insets, header, router, challengeId, me, them, connected, onConnectSteps, onExit }: {
  S: any; colors: ThemeColors; insets: any; header: (t: string) => React.ReactNode; router: any;
  challengeId: string; me: Person; them: Person; connected: boolean; onConnectSteps: () => void;
  onExit: () => void;
}) {
  const [challenge, setChallenge] = useState<StepChallenge | null>(null);
  const [parts, setParts] = useState<Record<string, StepParticipant>>({});
  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const challengeCache = useRef<StepChallenge | null>(null);
  const finalizedRef = useRef(false);
  challengeCache.current = challenge;

  useEffect(() => { const u = listenToStepChallenge(challengeId, setChallenge); return () => u(); }, [challengeId]);
  useEffect(() => { const u = listenToParticipants(challengeId, setParts); return () => u(); }, [challengeId]);
  useEffect(() => {
    const onResult = (r: StepSyncResult) => { if (r.ok && !("skipped" in r && r.skipped)) setLastSynced(Date.now()); };
    const stop = startStepSyncEngine(() => challengeCache.current, me.code, { onResult });
    return stop;
  }, [me.code]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const totalsByCode = useMemo(() => {
    const m: Record<string, number> = {};
    (challenge?.participantIds ?? []).forEach(c => {
      const fromFinal = challenge?.finalTotals?.[c];
      const fromLive = parts[c]?.steps;
      const v = typeof fromFinal === "number" ? fromFinal : (typeof fromLive === "number" ? fromLive : undefined);
      if (typeof v === "number") m[c] = v;
    });
    return m;
  }, [challenge, parts]);

  // Auto-finish when a real completion condition is met (time up, goal reached,
  // or combined goal reached). finalize double-checks the condition server-side.
  useEffect(() => {
    if (challenge?.status === "active" && !finalizedRef.current && shouldFinalize(challenge, totalsByCode, now)) {
      finalizedRef.current = true;
      finalizeStepChallenge(challenge, Date.now());
    }
  }, [now, challenge, totalsByCode]);

  const doRefresh = async () => { const r = await syncMyStepTotal(challengeCache.current, me.code, { force: true }); if (r.ok) setLastSynced(Date.now()); };
  const onRefresh = async () => { setRefreshing(true); await doRefresh(); setRefreshing(false); };

  if (!challenge) {
    return <View style={[S.root, { backgroundColor: colors.background }]}>{header("Step Showdown")}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  }

  const meta = modeMeta(challenge.mode);
  const done = challenge.status === "completed" || challenge.status === "expired_incomplete";
  const isCoop = challenge.kind === "coop";
  const stepsOf = (code: string): number | null => (code in totalsByCode ? totalsByCode[code] : null);
  const remainingMs = (challenge.endAtMs ?? now) - now;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {header(challenge.name)}
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 28 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ACCENT} colors={[ACCENT]} />}
      >
        <View style={S.modePillWrap}>
          <View style={[S.modePill, { backgroundColor: colors.card, borderColor: colors.border + "70" }]}>
            <Ionicons name={meta.icon as any} size={14} color={ACCENT} />
            <Text style={[S.modePillTxt, { color: colors.mutedForeground }]}>{meta.label}</Text>
          </View>
        </View>

        {done
          ? (isCoop
              ? <CoopCelebration S={S} colors={colors} challenge={challenge} totalsByCode={totalsByCode} />
              : <Celebration S={S} colors={colors} challenge={challenge} me={me} them={them} myTotal={stepsOf(me.code)} theirTotal={stepsOf(them.code)} />)
          : <CountdownPill S={S} colors={colors} text={formatRemaining(remainingMs)} />}

        {!connected && !done && (
          <Pressable onPress={onConnectSteps} style={[S.ctaCard, { backgroundColor: ACCENT + "12", borderColor: ACCENT + "55" }]} accessibilityRole="button" accessibilityLabel="Connect your steps">
            <Ionicons name="footsteps" size={20} color={ACCENT} />
            <View style={{ flex: 1 }}>
              <Text style={[S.ctaTitle, { color: colors.foreground }]}>Connect your steps</Text>
              <Text style={[S.ctaBody, { color: colors.mutedForeground }]}>Turn on Health access so your steps count automatically.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ACCENT} />
          </Pressable>
        )}

        {isCoop
          ? <CoopBoard S={S} colors={colors} challenge={challenge} me={me} them={them} totalsByCode={totalsByCode} />
          : <VersusBoard S={S} colors={colors} challenge={challenge} me={me} them={them} myTotal={stepsOf(me.code)} theirTotal={stepsOf(them.code)} done={done} />}

        {/* Last synced + manual refresh */}
        <View style={S.syncRow}>
          <Text style={[S.syncTxt, { color: colors.mutedForeground }]}>{formatSyncedAgo(lastSynced, now)}</Text>
          <Pressable onPress={doRefresh} hitSlop={10} accessibilityRole="button" accessibilityLabel="Refresh now">
            <Text style={[S.syncBtn, { color: ACCENT }]}>Refresh now</Text>
          </Pressable>
        </View>

        <View style={[S.infoCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          <InfoRow label="Window" value={formatWindowLocal(challenge.startAtMs, challenge.endAtMs)} S={S} colors={colors} />
          {challenge.stepGoal != null && <InfoRow label={isCoop ? "Combined goal" : "Goal"} value={`${challenge.stepGoal.toLocaleString()} steps`} S={S} colors={colors} />}
          {!isCoop && !!challenge.reward && <InfoRow label="Reward" value={challenge.reward} S={S} colors={colors} />}
          {!isCoop && !!challenge.consequence && <InfoRow label="Consequence" value={challenge.consequence} S={S} colors={colors} />}
          {!isCoop && !!challenge.wager && <InfoRow label="Wager" value={challenge.wager} S={S} colors={colors} />}
        </View>

        {done && (
          <Pressable style={[S.primaryWrap, { marginTop: 22 }]} onPress={onExit} accessibilityRole="button" accessibilityLabel="Done">
            <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}><Text style={S.primaryTxt}>Done</Text></LinearGradient>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

// ── Versus board (two partners side by side) ──
function VersusBoard({ S, colors, challenge, me, them, myTotal, theirTotal, done }: {
  S: any; colors: ThemeColors; challenge: StepChallenge; me: Person; them: Person; myTotal: number | null; theirTotal: number | null; done: boolean;
}) {
  const goal = challenge.stepGoal ?? null;
  const lead = leaderSummary({ id: me.code, name: me.name, total: myTotal }, { id: them.code, name: them.name, total: theirTotal });
  const badgeFor = (code: string): Badge | null => {
    if (!done) return null;
    if (challenge.winnerId === "tie") return { label: "Tie", icon: "hand-left", color: ACCENT };
    if (challenge.winnerId === code) return { label: "Winner", icon: "trophy", color: GOLD };
    if (challenge.winnerId) return { label: "Finisher", icon: "ribbon", color: colors.mutedForeground };
    return null;
  };
  return (
    <>
      <View style={S.playersRow}>
        <PlayerCard S={S} colors={colors} person={me} isYou total={myTotal} goal={goal} otherTotal={theirTotal} isLeader={lead.leaderId === me.code} badge={badgeFor(me.code)} />
        <View style={S.vsWrap}><Text style={[S.vsTxt, { color: colors.mutedForeground }]}>VS</Text></View>
        <PlayerCard S={S} colors={colors} person={them} total={theirTotal} goal={goal} otherTotal={myTotal} isLeader={lead.leaderId === them.code} badge={badgeFor(them.code)} />
      </View>
      {!done && !!lead.text && (
        <View style={[S.leaderBanner, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          <Ionicons name={lead.tie ? "swap-horizontal" : "flame"} size={18} color={lead.tie ? colors.mutedForeground : GOLD} />
          <Text style={[S.leaderTxt, { color: colors.foreground }]}>{lead.text}</Text>
        </View>
      )}
    </>
  );
}

// ── Co-op board (Walk Together) ──
function CoopBoard({ S, colors, challenge, me, them, totalsByCode }: {
  S: any; colors: ThemeColors; challenge: StepChallenge; me: Person; them: Person; totalsByCode: Record<string, number>;
}) {
  const cp = combinedProgress(challenge, totalsByCode);
  const nameFor = (code: string) => (code === me.code ? "You" : firstName(them.name));
  const personFor = (code: string) => (code === me.code ? me : them);
  return (
    <View style={[S.coopCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
      <Text style={[S.coopLabel, { color: colors.mutedForeground }]}>COMBINED STEPS</Text>
      <Text style={[S.coopTotal, { color: colors.foreground }]}>{cp.combined.toLocaleString()}</Text>
      {cp.goal > 0 && <Text style={[S.coopGoal, { color: colors.mutedForeground }]}>of {cp.goal.toLocaleString()} · {Math.round(cp.pct * 100)}%</Text>}
      <View style={{ width: "100%", marginTop: 14 }}>
        <ProgressBar frac={cp.pct} color={ACCENT} track={colors.border + "80"} />
      </View>
      {cp.goal > 0 && <Text style={[S.coopRemaining, { color: colors.foreground }]}>{cp.remaining.toLocaleString()} steps to go</Text>}

      <View style={[S.coopDivider, { backgroundColor: colors.border + "70" }]} />

      {cp.contributions.map(c => (
        <View key={c.code} style={S.contribRow}>
          <View style={[S.contribAvatar, { borderColor: ACCENT + "55" }]}>
            <View style={S.contribAvatarInner}><Avatar uri={personFor(c.code).photo ?? undefined} name={personFor(c.code).name} textSize={16} /></View>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={[S.contribName, { color: colors.foreground }]}>{nameFor(c.code)}</Text>
              <Text style={[S.contribSteps, { color: colors.foreground }]}>{c.steps == null ? "—" : c.steps.toLocaleString()}</Text>
            </View>
            <View style={{ marginTop: 6 }}><ProgressBar frac={c.share} color={ACCENT2} track={colors.border + "60"} /></View>
            <Text style={[S.contribShare, { color: colors.mutedForeground }]}>{Math.round(c.share * 100)}% of combined</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function CountdownPill({ S, colors, text }: { S: any; colors: ThemeColors; text: string }) {
  return (
    <View style={S.countWrap}>
      <View style={[S.countPill, { backgroundColor: ACCENT + "14" }]}>
        <Ionicons name="time-outline" size={16} color={ACCENT} />
        <Text style={[S.countTxt, { color: ACCENT }]}>{text === "Ended" ? "Finishing…" : `${text} left`}</Text>
      </View>
    </View>
  );
}

function Celebration({ S, colors, challenge, me, them, myTotal, theirTotal }: {
  S: any; colors: ThemeColors; challenge: StepChallenge; me: Person; them: Person; myTotal: number | null; theirTotal: number | null;
}) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => { haptic("success"); Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start(); }, []);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const tie = challenge.winnerId === "tie";
  const iWon = challenge.winnerId === me.code;
  const title = tie ? "It's a Tie" : iWon ? "You win" : `${firstName(them.name)} wins`;
  const sub = tie ? "Neck and neck — great effort from you both." : (() => {
    const w = iWon ? myTotal : theirTotal, l = iWon ? theirTotal : myTotal;
    if (w == null || l == null) return "Challenge complete.";
    const diff = Math.abs(w - l);
    return `Won by ${diff.toLocaleString()} ${diff === 1 ? "step" : "steps"}.`;
  })();
  const line = challenge.reward || challenge.consequence;
  return (
    <Animated.View style={[S.celebrate, { transform: [{ scale }] }]}>
      <View style={[S.celebrateIcon, { backgroundColor: (tie ? ACCENT : GOLD) + "1A" }]}>
        <Ionicons name={tie ? "people" : "trophy"} size={40} color={tie ? ACCENT : GOLD} />
      </View>
      <Text style={[S.celebrateTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[S.celebrateSub, { color: colors.mutedForeground }]}>{sub}</Text>
      {!!line && <Text style={[S.celebratePrize, { color: ACCENT }]}>{challenge.reward ? `Reward: ${challenge.reward}` : `Consequence: ${challenge.consequence}`}</Text>}
    </Animated.View>
  );
}

function CoopCelebration({ S, colors, challenge, totalsByCode }: { S: any; colors: ThemeColors; challenge: StepChallenge; totalsByCode: Record<string, number> }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => { haptic("success"); Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start(); }, []);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const cp = combinedProgress(challenge, totalsByCode);
  const reached = cp.goal > 0 && cp.combined >= cp.goal;
  return (
    <Animated.View style={[S.celebrate, { transform: [{ scale }] }]}>
      <View style={[S.celebrateIcon, { backgroundColor: ACCENT + "1A" }]}><Ionicons name="people" size={40} color={ACCENT} /></View>
      <Text style={[S.celebrateTitle, { color: colors.foreground }]}>{reached ? "Goal reached" : "Time's up"}</Text>
      <Text style={[S.celebrateSub, { color: colors.mutedForeground }]}>Together you walked {cp.combined.toLocaleString()} steps.</Text>
      <View style={[S.teamBadge, { backgroundColor: ACCENT + "16" }]}>
        <Ionicons name="ribbon" size={13} color={ACCENT} />
        <Text style={[S.teamBadgeTxt, { color: ACCENT }]}>Teamwork</Text>
      </View>
    </Animated.View>
  );
}

type Badge = { label: string; icon: any; color: string };
function PlayerCard({ S, colors, person, total, goal, otherTotal, isLeader, isYou, badge }: {
  S: any; colors: ThemeColors; person: Person; total: number | null; goal: number | null;
  otherTotal: number | null; isLeader?: boolean; isYou?: boolean; badge?: Badge | null;
}) {
  const frac = percentComplete(total, goal, otherTotal);
  const pct = Math.round(frac * 100);
  const km = stepsToDistanceKm(total);
  return (
    <View style={[S.playerCard, { backgroundColor: colors.card, borderColor: isLeader ? GOLD : colors.border + "55", borderWidth: isLeader ? 2 : 1 }]}>
      {badge && (
        <View style={[S.badge, { backgroundColor: badge.color + "1A" }]}>
          <Ionicons name={badge.icon} size={12} color={badge.color} />
          <Text style={[S.badgeTxt, { color: badge.color }]}>{badge.label}</Text>
        </View>
      )}
      <View style={[S.avatarRing, { borderColor: isLeader ? GOLD : ACCENT + "55" }]}>
        <View style={S.avatarInner}><Avatar uri={person.photo ?? undefined} name={person.name} textSize={24} /></View>
      </View>
      <Text style={[S.playerName, { color: colors.foreground }]} numberOfLines={1}>{isYou ? "You" : firstName(person.name)}</Text>
      <Text style={[S.playerSteps, { color: colors.foreground }]}>{total == null ? "—" : total.toLocaleString()}</Text>
      <Text style={[S.playerUnit, { color: colors.mutedForeground }]}>steps</Text>
      <View style={{ width: "100%", marginTop: 12 }}><ProgressBar frac={frac} color={isLeader ? GOLD : ACCENT} track={colors.border + "80"} /></View>
      <View style={S.metaRow}>
        {goal ? <Text style={[S.metaTxt, { color: colors.mutedForeground }]}>{pct}% of goal</Text> : <Text style={[S.metaTxt, { color: colors.mutedForeground }]} />}
        {km != null && <Text style={[S.metaTxt, { color: colors.mutedForeground }]}>{formatDistanceKm(km)}</Text>}
      </View>
    </View>
  );
}

function ProgressBar({ frac, color, track }: { frac: number; color: string; track: string }) {
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(w, { toValue: Math.max(0, Math.min(1, frac)), duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [frac]);
  const width = w.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  return (
    <View style={{ height: 8, borderRadius: 6, backgroundColor: track, overflow: "hidden" }}>
      <Animated.View style={{ height: "100%", borderRadius: 6, backgroundColor: color, width }} />
    </View>
  );
}

function InfoRow({ label, value, S, colors }: { label: string; value: string; S: any; colors: ThemeColors }) {
  return (
    <View style={S.infoRow}>
      <Text style={[S.infoLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[S.infoValue, { color: colors.foreground }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

function ChallengeSummary({ challenge, S, colors }: { challenge: StepChallenge; S: any; colors: ThemeColors }) {
  const meta = modeMeta(challenge.mode);
  const isCoop = challenge.kind === "coop";
  return (
    <View style={[S.infoCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
      <InfoRow label="Mode" value={meta.label} S={S} colors={colors} />
      {challenge.fixedWindow && !!challenge.startAtMs && !!challenge.endAtMs
        ? <InfoRow label="Window" value={formatWindowLocal(challenge.startAtMs, challenge.endAtMs)} S={S} colors={colors} />
        : <InfoRow label="When" value={windowHint(challenge.mode)} S={S} colors={colors} />}
      {challenge.stepGoal != null && <InfoRow label={isCoop ? "Combined goal" : "Goal"} value={`${challenge.stepGoal.toLocaleString()} steps`} S={S} colors={colors} />}
      {!isCoop && !!challenge.reward && <InfoRow label="Reward" value={challenge.reward} S={S} colors={colors} />}
      {!isCoop && !!challenge.consequence && <InfoRow label="Consequence" value={challenge.consequence} S={S} colors={colors} />}
      {!isCoop && !!challenge.wager && <InfoRow label="Wager" value={challenge.wager} S={S} colors={colors} />}
    </View>
  );
}

function windowHint(mode: StepMode): string {
  switch (mode) {
    case "most_today": return "Until tonight's midnight";
    case "seven_day": return "Seven days after you both accept";
    case "first_to_goal": return "First to reach the goal (max 7 days)";
    case "walk_together": return "Until the goal or time window ends";
    case "weekend": return "This weekend";
  }
}

// ── SETUP (mode-first) ────────────────────────────────────────────────────────
function SetupForm({ S, colors, insets, header, them, myCode, partnerCode, coupleId, withPermission }: any) {
  const [selected, setSelected] = useState<StepMode | null>(null);
  const { history } = useStepShowdownHistory(coupleId);

  if (!selected) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        {header("New Step Showdown")}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
          <Text style={[S.body, { color: colors.mutedForeground, marginBottom: 16 }]}>Choose a challenge mode to get started.</Text>
          {STEP_MODES.map(m => (
            <Pressable key={m.key} onPress={() => setSelected(m.key)} style={[S.modeCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} accessibilityRole="button" accessibilityLabel={m.label}>
              <View style={[S.modeIcon, { backgroundColor: (m.kind === "coop" ? ACCENT2 : ACCENT) + "18" }]}>
                <Ionicons name={m.icon as any} size={22} color={m.kind === "coop" ? ACCENT2 : ACCENT} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[S.modeTitle, { color: colors.foreground }]}>{m.label}</Text>
                <Text style={[S.modeTagline, { color: colors.mutedForeground }]}>{m.tagline}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </Pressable>
          ))}

          {history.length > 0 && (
            <View style={{ marginTop: 26 }}>
              <Text style={[S.fieldLabel, { color: colors.foreground, marginBottom: 10 }]}>Past Showdowns</Text>
              {history.map((h: StepShowdownHistoryEntry) => <HistoryRow key={h.id} h={h} myCode={myCode} S={S} colors={colors} />)}
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  return <ModeSettings {...{ S, colors, insets, header, them, myCode, partnerCode, coupleId, withPermission, mode: selected, onBack: () => setSelected(null) }} />;
}

function ModeSettings({ S, colors, insets, header, them, myCode, partnerCode, coupleId, withPermission, mode, onBack }: any) {
  const meta: StepModeMeta = modeMeta(mode);
  const isCoop = meta.kind === "coop";
  const [name, setName] = useState(meta.label);
  const [goalPreset, setGoalPreset] = useState<number | "custom" | null>(meta.goalPresets?.[isCoop ? 2 : 1] ?? null);
  const [customGoal, setCustomGoal] = useState("");
  const [durationDays, setDurationDays] = useState("7"); // walk_together
  const [reward, setReward] = useState("");
  const [consequence, setConsequence] = useState("");
  const [wager, setWager] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Weekend window (default upcoming weekend; editable).
  const defWeekend = useMemo(() => computeWeekendWindow(Date.now()), []);
  const [startMs, setStartMs] = useState(defWeekend.startMs);
  const [endMs, setEndMs] = useState(defWeekend.endMs);
  const [picker, setPicker] = useState<null | "start" | "end">(null);

  const goalNum = meta.needsGoal
    ? (goalPreset === "custom" ? (customGoal.trim() ? parseInt(customGoal.replace(/[^0-9]/g, ""), 10) : null) : goalPreset)
    : null;

  const validate = (): string | null => {
    if (meta.needsGoal && (!goalNum || goalNum <= 0)) return `Choose a ${isCoop ? "combined" : "step"} goal.`;
    if (mode === "weekend" && endMs <= startMs) return "End time must be after the start time.";
    return null;
  };

  const create = async () => {
    if (busy) return;
    const v = validate();
    if (v) { setError(v); return; }
    setBusy(true); setError(null);
    const res = await createStepChallenge({
      coupleId, createdBy: myCode, partnerCode, mode,
      name,
      stepGoal: goalNum ?? null,
      customDurationMs: mode === "walk_together" ? Math.max(1, parseInt(durationDays || "1", 10)) * DAY : null,
      fixedStartMs: mode === "weekend" ? startMs : null,
      fixedEndMs: mode === "weekend" ? endMs : null,
      reward: isCoop ? null : reward.trim() || null,
      consequence: isCoop ? null : consequence.trim() || null,
      wager: isCoop ? null : wager.trim() || null,
    });
    setBusy(false);
    if (!res.ok) setError("Couldn't create the challenge. Please try again.");
  };

  const goalChip = (active: boolean) => [S.chip, { backgroundColor: active ? ACCENT + "16" : colors.card, borderColor: active ? ACCENT : colors.border + "55" }];
  const field = (label: string, value: string, set: (s: string) => void, placeholder: string, keyboardType?: any) => (
    <View style={{ marginTop: 16 }}>
      <Text style={[S.fieldLabel, { color: colors.foreground }]}>{label}</Text>
      <TextInput value={value} onChangeText={set} placeholder={placeholder} placeholderTextColor={colors.mutedForeground} keyboardType={keyboardType}
        style={[S.input, { backgroundColor: colors.card, borderColor: colors.border + "70", color: colors.foreground }]} accessibilityLabel={label} />
    </View>
  );

  return (
    <KeyboardAvoidingView style={[S.root, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {header(meta.label)}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onBack} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 6 }} accessibilityRole="button" accessibilityLabel="Change mode">
          <Ionicons name="chevron-back" size={16} color={ACCENT} />
          <Text style={[S.linkTxt, { color: ACCENT }]}>Change mode</Text>
        </Pressable>
        <Text style={[S.body, { color: colors.mutedForeground }]}>{meta.tagline}. {firstName(them.name)} accepts, then tracking starts once you both accept.</Text>

        {/* Goal */}
        {meta.needsGoal && (
          <>
            <Text style={[S.fieldLabel, { color: colors.foreground, marginTop: 18 }]}>{meta.goalLabel}</Text>
            <View style={S.chipRow}>
              {(meta.goalPresets ?? []).map(g => (
                <Pressable key={g} onPress={() => setGoalPreset(g)} style={goalChip(goalPreset === g)} accessibilityRole="button" accessibilityState={{ selected: goalPreset === g }}>
                  <Text style={[S.chipTxt, { color: goalPreset === g ? ACCENT : colors.foreground }]}>{g.toLocaleString()}</Text>
                </Pressable>
              ))}
              <Pressable onPress={() => setGoalPreset("custom")} style={goalChip(goalPreset === "custom")} accessibilityRole="button" accessibilityState={{ selected: goalPreset === "custom" }}>
                <Text style={[S.chipTxt, { color: goalPreset === "custom" ? ACCENT : colors.foreground }]}>Custom</Text>
              </Pressable>
            </View>
            {goalPreset === "custom" && (
              <TextInput value={customGoal} onChangeText={setCustomGoal} keyboardType="number-pad" placeholder="e.g. 12000" placeholderTextColor={colors.mutedForeground}
                style={[S.input, { marginTop: 10, backgroundColor: colors.card, borderColor: colors.border + "70", color: colors.foreground }]} accessibilityLabel="Custom goal" />
            )}
          </>
        )}

        {/* Duration / window */}
        {mode === "walk_together" && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18 }}>
            <View style={{ flex: 1 }}>
              <Text style={[S.fieldLabel, { color: colors.foreground }]}>Time window</Text>
              <Text style={[S.hintTxt, { color: colors.mutedForeground }]}>Ends when the goal is reached or time runs out.</Text>
            </View>
            <TextInput value={durationDays} onChangeText={setDurationDays} keyboardType="number-pad"
              style={[S.input, { width: 66, textAlign: "center", backgroundColor: colors.card, borderColor: colors.border + "70", color: colors.foreground }]} accessibilityLabel="Duration days" />
            <Text style={[S.body, { color: colors.mutedForeground }]}>days</Text>
          </View>
        )}
        {mode === "weekend" && (
          <View style={{ marginTop: 18 }}>
            <Text style={[S.fieldLabel, { color: colors.foreground }]}>Window</Text>
            <Pressable onPress={() => setPicker("start")} style={[S.dateRow, { backgroundColor: colors.card, borderColor: colors.border + "70" }]} accessibilityRole="button" accessibilityLabel="Start time">
              <Text style={[S.dateLabel, { color: colors.mutedForeground }]}>Starts</Text>
              <Text style={[S.dateVal, { color: colors.foreground }]}>{fmtDate(startMs)}</Text>
            </Pressable>
            <Pressable onPress={() => setPicker("end")} style={[S.dateRow, { backgroundColor: colors.card, borderColor: colors.border + "70", marginTop: 8 }]} accessibilityRole="button" accessibilityLabel="End time">
              <Text style={[S.dateLabel, { color: colors.mutedForeground }]}>Ends</Text>
              <Text style={[S.dateVal, { color: colors.foreground }]}>{fmtDate(endMs)}</Text>
            </Pressable>
            {picker && (
              <DateTimePicker
                value={new Date(picker === "start" ? startMs : endMs)}
                mode="datetime"
                onChange={(_e, d) => {
                  setPicker(Platform.OS === "ios" ? picker : null);
                  if (d) { if (picker === "start") setStartMs(d.getTime()); else setEndMs(d.getTime()); }
                }}
              />
            )}
          </View>
        )}
        {(mode === "most_today" || mode === "seven_day" || mode === "first_to_goal") && (
          <View style={[S.hintCard, { backgroundColor: colors.card, borderColor: colors.border + "55" }]}>
            <Ionicons name="information-circle-outline" size={16} color={colors.mutedForeground} />
            <Text style={[S.hintTxt, { color: colors.mutedForeground, flex: 1 }]}>{windowHint(mode)}.</Text>
          </View>
        )}

        {field("Challenge name (optional)", name, setName, meta.label)}

        {/* Reward / consequence — versus only */}
        {!isCoop && (
          <>
            {field("Reward (optional)", reward, setReward, "Winner picks the movie")}
            {field("Consequence (optional)", consequence, setConsequence, "Loser does the dishes")}
            {field("Wager (optional)", wager, setWager, "Loser owes a coffee")}
          </>
        )}

        {/* Review */}
        <View style={[S.infoCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          <InfoRow label="Mode" value={meta.label} S={S} colors={colors} />
          {mode === "weekend"
            ? <InfoRow label="Window" value={formatWindowLocal(startMs, endMs)} S={S} colors={colors} />
            : <InfoRow label="When" value={windowHint(mode)} S={S} colors={colors} />}
          {meta.needsGoal && <InfoRow label={meta.goalLabel ?? "Goal"} value={goalNum ? `${goalNum.toLocaleString()} steps` : "—"} S={S} colors={colors} />}
        </View>

        {!!error && <Text style={S.errTxt}>{error}</Text>}

        <Pressable style={[S.primaryWrap, { marginTop: 20 }]} onPress={() => withPermission(create)} disabled={busy} accessibilityRole="button" accessibilityLabel="Send challenge">
          <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Send to {firstName(them.name)}</Text>}
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function HistoryRow({ h, myCode, S, colors }: { h: StepShowdownHistoryEntry; myCode: string; S: any; colors: ThemeColors }) {
  const isCoop = h.kind === "coop";
  const outcome = isCoop
    ? (h.teamComplete ? "Goal reached" : "Completed")
    : (h.winnerId === "tie" ? "Tie" : h.winnerId === myCode ? "You won" : h.winnerId ? "You lost" : "—");
  const mine = h.totals?.[myCode];
  const partnerCode = h.participantIds.find(c => c !== myCode) ?? "";
  const theirs = h.totals?.[partnerCode];
  const detail = isCoop
    ? ` · ${h.combinedTotal?.toLocaleString?.() ?? 0} combined`
    : (typeof mine === "number" && typeof theirs === "number" ? ` · ${mine.toLocaleString()} vs ${theirs.toLocaleString()}` : "");
  const icon = isCoop ? "people" : h.winnerId === myCode ? "trophy" : h.winnerId === "tie" ? "swap-horizontal" : "footsteps";
  const tint = isCoop ? ACCENT2 : h.winnerId === myCode ? GOLD : ACCENT;
  return (
    <View style={[S.histRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
      <View style={[S.histIcon, { backgroundColor: tint + "1A" }]}><Ionicons name={icon as any} size={16} color={tint} /></View>
      <View style={{ flex: 1 }}>
        <Text style={[S.histName, { color: colors.foreground }]} numberOfLines={1}>{h.name}</Text>
        <Text style={[S.histSub, { color: colors.mutedForeground }]} numberOfLines={1}>{modeMeta(h.mode).label} · {outcome}{detail}</Text>
      </View>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 10 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 12 },
  iconTile: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  h1: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5 },
  body: { fontSize: 15, fontWeight: "500", lineHeight: 22 },
  linkTxt: { fontSize: 13.5, fontWeight: "800" },
  fieldLabel: { fontSize: 14, fontWeight: "800", marginBottom: 8 },
  hintTxt: { fontSize: 12.5, fontWeight: "500", lineHeight: 17 },
  hintCard: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, borderWidth: 1, padding: 12, marginTop: 18 },
  input: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 15 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1.5, paddingVertical: 9, paddingHorizontal: 15 },
  chipTxt: { fontSize: 14, fontWeight: "800" },
  dateRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderWidth: 1, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 14 },
  dateLabel: { fontSize: 13, fontWeight: "700" },
  dateVal: { fontSize: 14, fontWeight: "800" },
  infoCard: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 16, gap: 12 },
  infoRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  infoLabel: { fontSize: 12.5, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase" },
  infoValue: { fontSize: 14.5, fontWeight: "700", flex: 1, textAlign: "right" },
  errTxt: { fontSize: 13.5, fontWeight: "600", color: "#E0603A", marginTop: 14 },
  primaryWrap: { borderRadius: 16, overflow: "hidden" },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondaryBtn: { borderWidth: 1.5, borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  secondaryTxt: { fontSize: 15.5, fontWeight: "800" },
  ghostBtn: { paddingVertical: 12, alignItems: "center" },
  ghostTxt: { fontSize: 14.5, fontWeight: "700" },

  // Mode picker
  modeCard: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 10 },
  modeIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  modeTitle: { fontSize: 16, fontWeight: "800" },
  modeTagline: { fontSize: 13, fontWeight: "500", marginTop: 3, lineHeight: 17 },

  // Live
  modePillWrap: { alignItems: "center", marginBottom: 12 },
  modePill: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  modePillTxt: { fontSize: 12.5, fontWeight: "800", letterSpacing: 0.2 },
  countWrap: { alignItems: "center", marginBottom: 6 },
  countPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999 },
  countTxt: { fontSize: 14, fontWeight: "800" },
  ctaCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 14 },
  ctaTitle: { fontSize: 14.5, fontWeight: "800" },
  ctaBody: { fontSize: 12.5, fontWeight: "500", marginTop: 2, lineHeight: 17 },
  playersRow: { flexDirection: "row", alignItems: "stretch", marginTop: 16, gap: 8 },
  vsWrap: { justifyContent: "center", alignItems: "center", width: 24 },
  vsTxt: { fontSize: 13, fontWeight: "900", letterSpacing: 0.5 },
  playerCard: { flex: 1, borderRadius: 22, padding: 16, alignItems: "center" },
  badge: { position: "absolute", top: 10, right: 10, flexDirection: "row", alignItems: "center", gap: 3, paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999 },
  badgeTxt: { fontSize: 10.5, fontWeight: "900", letterSpacing: 0.2 },
  avatarRing: { width: 68, height: 68, borderRadius: 999, borderWidth: 2, alignItems: "center", justifyContent: "center", marginTop: 6 },
  avatarInner: { width: 58, height: 58, borderRadius: 999, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: ACCENT },
  playerName: { fontSize: 15, fontWeight: "800", marginTop: 10 },
  playerSteps: { fontSize: 30, fontWeight: "900", letterSpacing: -1, marginTop: 8 },
  playerUnit: { fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  metaRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", marginTop: 8, minHeight: 16 },
  metaTxt: { fontSize: 12, fontWeight: "700" },
  leaderBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, borderWidth: 1, paddingVertical: 12, marginTop: 14 },
  leaderTxt: { fontSize: 14.5, fontWeight: "800" },

  // Co-op
  coopCard: { borderRadius: 22, borderWidth: 1, padding: 20, marginTop: 16, alignItems: "center" },
  coopLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.6 },
  coopTotal: { fontSize: 44, fontWeight: "900", letterSpacing: -1.5, marginTop: 4 },
  coopGoal: { fontSize: 14, fontWeight: "700", marginTop: 2 },
  coopRemaining: { fontSize: 13.5, fontWeight: "800", marginTop: 10 },
  coopDivider: { height: 1, width: "100%", marginVertical: 18 },
  contribRow: { flexDirection: "row", alignItems: "center", gap: 12, width: "100%", marginBottom: 14 },
  contribAvatar: { width: 40, height: 40, borderRadius: 999, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  contribAvatarInner: { width: 32, height: 32, borderRadius: 999, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: ACCENT },
  contribName: { fontSize: 14, fontWeight: "800" },
  contribSteps: { fontSize: 14, fontWeight: "800" },
  contribShare: { fontSize: 11.5, fontWeight: "600", marginTop: 4 },

  syncRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  syncTxt: { fontSize: 12.5, fontWeight: "600" },
  syncBtn: { fontSize: 12.5, fontWeight: "800" },

  celebrate: { alignItems: "center", paddingVertical: 12 },
  celebrateIcon: { width: 84, height: 84, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  celebrateTitle: { fontSize: 26, fontWeight: "900", letterSpacing: -0.6, marginTop: 14, textAlign: "center" },
  celebrateSub: { fontSize: 15, fontWeight: "600", marginTop: 6, textAlign: "center" },
  celebratePrize: { fontSize: 14, fontWeight: "800", marginTop: 10, textAlign: "center" },
  teamBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, marginTop: 12 },
  teamBadgeTxt: { fontSize: 12.5, fontWeight: "900", letterSpacing: 0.3 },

  histRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 8 },
  histIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  histName: { fontSize: 14.5, fontWeight: "800" },
  histSub: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },
});

import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { GameSession } from "../context/GameSessionContext";
import { haptic } from "../lib/playTogetherHaptics";
import { readyPhase, countdownRemaining, allReady as allReadyFn } from "../lib/readyGate/model";
import { markReady } from "../lib/readyGate/service";

// ── ReadyGate — the shared two-player start standard for synchronous games ─────
// Wrap any synchronous game with <ReadyGate>: it shows "I'm Ready" → a waiting
// state with the partner's live readiness → a synchronized 3·2·1 countdown, then
// renders the game (its children) only once BOTH are ready and the countdown has
// finished — so no one gets a head start. All state is server-authoritative on
// the session doc; both devices derive the same phase from `countdownStartedAt`.
// Theme-driven; Light/Dark automatic.
// ──────────────────────────────────────────────────────────────────────────────

export function useReadyGate(session: GameSession, myCode: string) {
  const participantIds = session.participantIds ?? [];
  const readyBy = session.readyBy ?? [];
  const cd = session.countdownStartedAt ?? null;
  const phase = readyPhase(participantIds, readyBy, cd);

  // Re-render each second while the shared countdown runs so it ticks to 0 and
  // then flips to "active" for both devices off the same server timestamp.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (phase !== "countdown") return;
    const iv = setInterval(() => setTick(t => t + 1), 250);
    return () => clearInterval(iv);
  }, [phase]);

  return {
    phase,
    active: phase === "active",
    iAmReady: readyBy.includes(myCode),
    partnerReady: participantIds.some(p => p !== myCode && readyBy.includes(p)),
    bothReady: allReadyFn(participantIds, readyBy),
    remaining: countdownRemaining(cd),
    markReady: () => markReady(session.id, myCode),
  };
}

export function ReadyGate({
  session, myCode, partnerName, title, subtitle, onClose, children,
}: {
  session: GameSession; myCode: string; partnerName: string; title: string;
  subtitle?: string; onClose: () => void; children: React.ReactNode;
}) {
  const gate = useReadyGate(session, myCode);
  if (gate.active) return <>{children}</>;
  return (
    <ReadyGateScreen
      title={title} subtitle={subtitle} partnerName={partnerName} onClose={onClose}
      phase={gate.phase} iAmReady={gate.iAmReady} partnerReady={gate.partnerReady}
      remaining={gate.remaining} onReady={() => { haptic("medium"); gate.markReady(); }}
    />
  );
}

function ReadyGateScreen({
  title, subtitle, partnerName, onClose, phase, iAmReady, partnerReady, remaining, onReady,
}: {
  title: string; subtitle?: string; partnerName: string; onClose: () => void;
  phase: "waiting" | "countdown" | "active"; iAmReady: boolean; partnerReady: boolean;
  remaining: number; onReady: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = React.useMemo(() => makeStyles(colors), [colors]);
  const [busy, setBusy] = useState(false);

  const tapReady = async () => { if (busy || iAmReady) return; setBusy(true); try { await onReady(); } finally { setBusy(false); } };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={S.center}>
          {phase === "countdown" ? (
            <>
              <Text style={[S.big, { color: colors.primary }]}>{remaining > 0 ? remaining : "Let's Play!"}</Text>
              <Text style={[S.sub, { color: colors.mutedForeground }]}>Both ready — starting…</Text>
            </>
          ) : (
            <>
              <Ionicons name="game-controller-outline" size={44} color={colors.primary} />
              <Text style={[S.title, { color: colors.foreground }]}>{title}</Text>
              {!!subtitle && <Text style={[S.sub, { color: colors.mutedForeground }]}>{subtitle}</Text>}

              {iAmReady ? (
                <View style={{ alignItems: "center", gap: 8, marginTop: 12 }}>
                  <View style={[S.readyChip, { borderColor: colors.primary, backgroundColor: colors.primary + "1A" }]}>
                    <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                    <Text style={[S.readyChipTxt, { color: colors.primary }]}>You're Ready</Text>
                  </View>
                  <Text style={[S.sub, { color: colors.mutedForeground }]}>Waiting for {partnerName}…</Text>
                </View>
              ) : (
                <View style={{ alignItems: "center", gap: 10, marginTop: 12, width: "100%" }}>
                  <Text style={[S.sub, { color: partnerReady ? colors.primary : colors.mutedForeground, fontWeight: partnerReady ? "800" : "600" }]}>
                    {partnerReady ? `${partnerName} is ready — tap when you're ready.` : `You'll both start together.`}
                  </Text>
                  <Pressable onPress={tapReady} disabled={busy} accessibilityRole="button" accessibilityLabel="I'm ready" style={S.primaryWrap}>
                    <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                      {busy ? <ActivityIndicator color={colors.onBrand} /> : <Text style={[S.primaryTxt, { color: colors.onBrand }]}>I'm Ready</Text>}
                    </LinearGradient>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "800", textAlign: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 10 },
  title: { fontSize: 26, fontWeight: "900", letterSpacing: -0.5, textAlign: "center", marginTop: 6 },
  sub: { fontSize: 14.5, fontWeight: "600", textAlign: "center", lineHeight: 21 },
  big: { fontSize: 88, fontWeight: "900", letterSpacing: -1 },
  readyChip: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 18, paddingVertical: 11 },
  readyChipTxt: { fontSize: 16, fontWeight: "900" },
  primaryWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 4 },
  primary: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800" },
});

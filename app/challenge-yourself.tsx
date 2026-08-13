import React, { useMemo } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useToday } from "../context/TodayContext";
import { useSelfChallenge } from "../context/SelfChallengeContext";
import { haptic } from "../lib/haptics";
import { ChallengeScreen, Panel } from "../components/ChallengeKit";
import { recommendedFor, challengeLabel } from "../lib/selfChallenge";
import {
  CHALLENGE_TYPES, HUB_TITLE, HUB_SUBTITLE, HUB_PRINCIPLE, PROVE_IT_LABEL,
  type ChallengeType,
} from "../constants/challengeContent";

// ─────────────────────────────────────────────────────────────────────────────
// Challenge Yourself — the hub.
//
// Four ways to turn today's chosen identity into something that actually
// happened. The identity from BECOME decides which one is put FORWARD, never
// which ones are available: all four are always listed, in the same order, so a
// recommendation can be ignored without hunting for the alternative.
//
// No score, no level, no badge. "Your Progress" counts things that happened.
// ─────────────────────────────────────────────────────────────────────────────

const ROUTES: Record<ChallengeType, string> = {
  personal_best:  "/challenge-personal-best",
  beat_yesterday: "/challenge-beat-yesterday",
  hard_thing:     "/challenge-hard-thing",
  do_it_now:      "/challenge-do-it-now",
};

export default function ChallengeYourselfScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { today: todayState } = useToday();
  const { today, stats } = useSelfChallenge();

  const being = todayState.identity;
  const recommendation = useMemo(() => recommendedFor(being), [being]);
  const active = today.activeChallenge;

  const open = (path: string) => { haptic("light"); router.push(path as never); };

  return (
    <ChallengeScreen>
      <Text style={S.title}>{HUB_TITLE}</Text>
      <Text style={S.subtitle}>{HUB_SUBTITLE}</Text>

      {/* ── Today's active challenge, when there is one ─────────────────── */}
      {active && (
        <Panel style={S.activePanel}>
          <Text style={S.activeLabel}>TODAY'S CHALLENGE</Text>
          <Text style={S.activeType}>{challengeLabel(active.type)}</Text>
          <Text style={S.activeTitle}>{active.title}</Text>
          <Pressable
            onPress={() => open(ROUTES[active.type])}
            style={S.activeLink}
            accessibilityRole="button"
            accessibilityLabel="Open today's challenge"
          >
            <Text style={S.activeLinkText}>OPEN</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.primaryText} />
          </Pressable>
        </Panel>
      )}

      {/* ── What today's identity suggests ──────────────────────────────── */}
      {!!being && recommendation && !active && (
        <Panel style={S.provePanel}>
          <Text style={S.proveLabel}>{PROVE_IT_LABEL}</Text>
          <Text style={S.proveBeing}>You're becoming {being}.</Text>
          <Text style={S.proveType}>{challengeLabel(recommendation.type)}</Text>
          <Text style={S.proveReason}>{recommendation.reason}</Text>
          <Pressable
            onPress={() => open(ROUTES[recommendation.type])}
            style={S.activeLink}
            accessibilityRole="button"
            accessibilityLabel={`Try ${challengeLabel(recommendation.type)}`}
          >
            <Text style={S.activeLinkText}>TRY IT</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.primaryText} />
          </Pressable>
        </Panel>
      )}

      {/* ── The four, always all of them ────────────────────────────────── */}
      <View style={S.cards}>
        {CHALLENGE_TYPES.map(t => (
          <Pressable
            key={t.id}
            onPress={() => open(ROUTES[t.id])}
            style={S.card}
            accessibilityRole="button"
            accessibilityLabel={`${t.title}. ${t.blurb}`}
          >
            <Ionicons name={t.icon as never} size={19} color={colors.primaryText} />
            <View style={{ flex: 1 }}>
              <Text style={S.cardTitle}>{t.title}</Text>
              <Text style={S.cardBlurb}>{t.blurb}</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.mutedForeground} />
          </Pressable>
        ))}
      </View>

      {/* ── Your progress — counts, never points ────────────────────────── */}
      <Text style={S.sectionLabel}>YOUR PROGRESS</Text>
      <Panel>
        <StatRow label="Challenges completed"  value={stats.completed} S={S} />
        <StatRow label="Personal bests"        value={stats.personalBests} S={S} />
        <StatRow label="Hard things completed" value={stats.hardThings} S={S} />
        <StatRow label="Times you beat yesterday" value={stats.beatYesterday} S={S} />
        <StatRow label="Current consistency"   value={stats.streak}
          suffix={stats.streak === 1 ? "day" : "days"} S={S} last />
      </Panel>

      <Pressable
        onPress={() => open("/challenge-history")}
        style={S.historyLink}
        accessibilityRole="button"
        accessibilityLabel="Challenge history"
      >
        <Text style={S.historyText}>CHALLENGE HISTORY</Text>
        <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground} />
      </Pressable>

      <Text style={S.principle}>{HUB_PRINCIPLE}</Text>
    </ChallengeScreen>
  );
}

function StatRow({ label, value, suffix, last, S }: {
  label: string; value: number; suffix?: string; last?: boolean;
  S: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={[S.statRow, last && { borderBottomWidth: 0 }]}>
      <Text style={S.statLabel}>{label}</Text>
      <Text style={S.statValue}>{value}{suffix ? ` ${suffix}` : ""}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  title: {
    fontSize: 30, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.7, marginTop: 10,
  },
  subtitle: { fontSize: 15, lineHeight: 23, color: c.mutedForeground, marginTop: 8 },

  activePanel: { marginTop: 26 },
  activeLabel: { fontSize: 9.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.3 },
  activeType:  { fontSize: 12, fontWeight: "800", color: c.primaryText, letterSpacing: 0.8, marginTop: 10 },
  activeTitle: { fontSize: 18, lineHeight: 27, fontWeight: "700", color: c.foreground, marginTop: 6 },
  activeLink:  { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 16 },
  activeLinkText: { fontSize: 11.5, fontWeight: "800", color: c.primaryText, letterSpacing: 1.1 },

  provePanel:  { marginTop: 26, borderColor: c.primary + "55" },
  proveLabel:  { fontSize: 9.5, fontWeight: "800", color: c.primaryText, letterSpacing: 1.3 },
  proveBeing:  { fontSize: 18, fontWeight: "800", color: c.foreground, marginTop: 10, letterSpacing: -0.3 },
  proveType:   { fontSize: 12, fontWeight: "800", color: c.mutedForeground, letterSpacing: 0.8, marginTop: 14 },
  proveReason: { fontSize: 15.5, lineHeight: 24, color: c.foreground, marginTop: 5 },

  cards: { marginTop: 26, gap: 10 },
  card: {
    flexDirection: "row", alignItems: "center", gap: 14,
    paddingVertical: 18, paddingHorizontal: 18, borderRadius: 18,
    borderWidth: 1, borderColor: c.border + "70", backgroundColor: c.card,
  },
  cardTitle: { fontSize: 16.5, fontWeight: "800", color: c.foreground, letterSpacing: -0.2 },
  cardBlurb: { fontSize: 13.5, color: c.mutedForeground, marginTop: 3 },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginTop: 38, marginBottom: 12,
  },
  statRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.border,
  },
  statLabel: { fontSize: 14.5, color: c.mutedForeground, flex: 1 },
  statValue: { fontSize: 16, fontWeight: "800", color: c.foreground },

  historyLink: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    marginTop: 26, paddingVertical: 14,
  },
  historyText: { fontSize: 12, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.1 },

  principle: {
    fontSize: 13, lineHeight: 20, color: c.mutedForeground,
    textAlign: "center", marginTop: 30, paddingHorizontal: 10,
  },
});

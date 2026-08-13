import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, StyleSheet } from "react-native";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useToday } from "../context/TodayContext";
import { useSelfChallenge } from "../context/SelfChallengeContext";
import { devNow } from "../lib/devClock";
import {
  ChallengeScreen, Panel, Title, Lead, Eyebrow, OptionRow, PrimaryButton, QuietButton,
} from "../components/ChallengeKit";
import {
  DO_IT_NOW_SUGGESTIONS, DO_IT_NOW_COPY, type QuickAction,
} from "../constants/challengeContent";

// ─────────────────────────────────────────────────────────────────────────────
// Do It Now.
//
// Small enough that thinking about it costs more than doing it. The suggestions
// rotate by day so the same three are not always on top, and the timer appears
// ONLY for tasks where a countdown helps — making the bed does not need one, and
// putting a stopwatch on everything would turn a nudge into a chore.
// ─────────────────────────────────────────────────────────────────────────────

export default function DoItNowScreen() {
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { today: todayState } = useToday();
  const { today, accept, complete } = useSelfChallenge();

  const [picked, setPicked] = useState<QuickAction | null>(null);
  const [custom, setCustom] = useState("");
  const [justDone, setJustDone] = useState(false);

  // Rotated by day — a different three lead each morning.
  const suggestions = useMemo(() => {
    const day = Math.floor(devNow().getTime() / 86_400_000);
    const n = DO_IT_NOW_SUGGESTIONS.length;
    return Array.from({ length: n }, (_, i) => DO_IT_NOW_SUGGESTIONS[(day + i) % n]);
  }, []);

  const active = today.activeChallenge?.type === "do_it_now" ? today.activeChallenge : null;
  const chosen: QuickAction | null = custom.trim()
    ? { id: "custom", label: custom.trim() }
    : picked;

  const onStart = async () => {
    if (!chosen) return;
    await accept({
      type: "do_it_now", title: chosen.label, linkedBeing: todayState.identity,
    });
  };

  const onDone = async () => {
    if (!active) return;
    await complete(active.id);
    setJustDone(true);
  };

  if (justDone) {
    return (
      <ChallengeScreen title="Do It Now">
        <Text style={S.doneLabel}>{DO_IT_NOW_COPY.done}</Text>
        <Text style={S.doneLine}>{DO_IT_NOW_COPY.after}</Text>
      </ChallengeScreen>
    );
  }

  if (active) {
    const timed = DO_IT_NOW_SUGGESTIONS.find(s => s.label === active.title)?.minutes;
    return (
      <ChallengeScreen title="Do It Now">
        <Eyebrow>{DO_IT_NOW_COPY.ready}</Eyebrow>
        <Panel style={{ marginTop: 18 }}>
          <Text style={S.activeText}>{active.title}</Text>
        </Panel>
        {timed ? <Timer minutes={timed} S={S} colors={colors} /> : null}
        <PrimaryButton label={DO_IT_NOW_COPY.done} onPress={onDone} />
      </ChallengeScreen>
    );
  }

  return (
    <ChallengeScreen title="Do It Now">
      <Title>{DO_IT_NOW_COPY.prompt}</Title>
      <Lead>Pick one and start before you have time to talk yourself out of it.</Lead>

      <View style={S.options}>
        {suggestions.map(s => (
          <OptionRow
            key={s.id}
            label={s.label}
            sub={s.minutes ? `${s.minutes} min` : undefined}
            selected={picked?.id === s.id && !custom.trim()}
            onPress={() => { setPicked(s); setCustom(""); }}
          />
        ))}
      </View>

      <Text style={S.orLabel}>{DO_IT_NOW_COPY.own}</Text>
      <TextInput
        value={custom}
        onChangeText={t => { setCustom(t); setPicked(null); }}
        placeholder="Something small you can finish now"
        placeholderTextColor={colors.mutedForeground}
        style={S.input}
        accessibilityLabel="Your own quick action"
      />

      <PrimaryButton label={DO_IT_NOW_COPY.start} onPress={onStart} disabled={!chosen} />
    </ChallengeScreen>
  );
}

/** A plain countdown. No alarm, no penalty — it just shows the time passing. */
function Timer({ minutes, S, colors }: {
  minutes: number; S: ReturnType<typeof makeStyles>; colors: FullThemeColors;
}) {
  const [left, setLeft] = useState(minutes * 60);
  const [running, setRunning] = useState(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) return;
    tick.current = setInterval(() => setLeft(v => (v > 0 ? v - 1 : 0)), 1000);
    return () => { if (tick.current) clearInterval(tick.current); };
  }, [running]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <View style={S.timerWrap}>
      <Text style={[S.timer, left === 0 && { color: colors.primaryText }]}>{mm}:{ss}</Text>
      {!running && <QuietButton label="START TIMER" onPress={() => setRunning(true)} />}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  options: { marginTop: 24, gap: 9 },
  orLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginTop: 30, marginBottom: 10,
  },
  input: {
    borderRadius: 16, borderWidth: 1, borderColor: c.border,
    backgroundColor: c.card, paddingHorizontal: 16, paddingVertical: 15,
    fontSize: 16, color: c.foreground,
  },
  activeText: { fontSize: 21, lineHeight: 31, fontWeight: "700", color: c.foreground },
  timerWrap:  { alignItems: "center", marginTop: 26 },
  timer: {
    fontSize: 46, fontWeight: "800", color: c.foreground,
    letterSpacing: -1, fontVariant: ["tabular-nums"],
  },
  doneLabel: {
    fontSize: 30, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.6, marginTop: 34,
  },
  doneLine: { fontSize: 16, lineHeight: 25, color: c.mutedForeground, marginTop: 16 },
});

import React, { useMemo, useState } from "react";
import { View, Text, TextInput, StyleSheet } from "react-native";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useToday } from "../context/TodayContext";
import { useSelfChallenge } from "../context/SelfChallengeContext";
import {
  ChallengeScreen, Panel, Title, Lead, Eyebrow, OptionRow, PrimaryButton,
} from "../components/ChallengeKit";
import { beatTarget, didBeat, lastResult } from "../lib/selfChallenge";
import {
  PERSONAL_BEST_ACTIVITIES, BEAT_YESTERDAY_COPY, type MeasuredActivity,
} from "../constants/challengeContent";

// ─────────────────────────────────────────────────────────────────────────────
// Beat Yesterday.
//
// Reads the last recorded result for an activity and asks for one more. It
// shares the Personal Best store rather than keeping its own numbers — the two
// are the same measurements viewed differently, and a second store would let
// them disagree.
//
// Falling short is recorded and never scolded. The streak counts consecutive
// days with a completed challenge and simply stops when a day is missed; there
// is no language anywhere about breaking or losing it.
// ─────────────────────────────────────────────────────────────────────────────

export default function BeatYesterdayScreen() {
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { today: todayState } = useToday();
  const { today, bestFor, accept, complete, recordResult } = useSelfChallenge();

  const [activity, setActivity] = useState<MeasuredActivity | null>(null);
  const [value, setValue] = useState("");
  const [outcome, setOutcome] = useState<{ beat: boolean; previous: number; result: number } | null>(null);

  const active = today.activeChallenge?.type === "beat_yesterday" ? today.activeChallenge : null;
  const previousEntry = activity ? lastResult(bestFor(activity.id)) : null;
  const previous = active?.previousValue ?? previousEntry?.value ?? null;
  const target = previous !== null ? beatTarget(previous) : null;

  const numeric = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(numeric) && numeric > 0;

  const onAccept = async () => {
    if (!activity || previous === null || target === null) return;
    await accept({
      type: "beat_yesterday",
      title: `${activity.label}: ${target}+ ${activity.unit}`.trim(),
      linkedBeing: todayState.identity,
      measurementType: activity.id,
      previousValue: previous,
      targetValue: target,
    });
  };

  const onResult = async () => {
    if (!active || !valid) return;
    const prev = active.previousValue ?? 0;
    // Recorded in the SAME place Personal Best reads from, so a good day here
    // can also become a record there without being entered twice.
    if (active.measurementType) {
      const meta = PERSONAL_BEST_ACTIVITIES.find(a => a.id === active.measurementType);
      if (meta) await recordResult({ id: meta.id, activity: meta.label, unit: meta.unit, value: numeric });
    }
    await complete(active.id, numeric);
    setOutcome({ beat: didBeat(prev, numeric), previous: prev, result: numeric });
  };

  if (outcome) {
    return (
      <ChallengeScreen title="Beat Yesterday">
        <Text style={S.resultLabel}>{outcome.beat ? "YOU BEAT IT" : "RECORDED"}</Text>
        <Panel style={{ marginTop: 22 }}>
          <View style={S.row}>
            <Text style={S.rowLabel}>Before</Text>
            <Text style={S.rowOld}>{outcome.previous}</Text>
          </View>
          <View style={S.row}>
            <Text style={S.rowLabel}>Today</Text>
            <Text style={S.rowNew}>{outcome.result}</Text>
          </View>
        </Panel>
        <Text style={S.line}>
          {outcome.beat
            ? BEAT_YESTERDAY_COPY.success
            : "You measured it honestly. That is the part that compounds."}
        </Text>
      </ChallengeScreen>
    );
  }

  if (active) {
    return (
      <ChallengeScreen title="Beat Yesterday">
        <Eyebrow>TODAY'S TARGET</Eyebrow>
        <Panel style={{ marginTop: 18 }}>
          <View style={S.row}>
            <Text style={S.rowLabel}>Yesterday</Text>
            <Text style={S.rowOld}>{active.previousValue}</Text>
          </View>
          <View style={S.row}>
            <Text style={S.rowLabel}>Today</Text>
            <Text style={S.rowNew}>{active.targetValue}+</Text>
          </View>
        </Panel>
        <Text style={S.line}>{BEAT_YESTERDAY_COPY.encouragement}</Text>
        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder="Today's result"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="number-pad"
          style={S.input}
          accessibilityLabel="Today's result"
        />
        <PrimaryButton label="SAVE RESULT" onPress={onResult} disabled={!valid} />
      </ChallengeScreen>
    );
  }

  return (
    <ChallengeScreen title="Beat Yesterday">
      <Title>Do a little better than before.</Title>
      <Lead>{BEAT_YESTERDAY_COPY.encouragement}</Lead>

      <View style={S.options}>
        {PERSONAL_BEST_ACTIVITIES.map(a => {
          const last = lastResult(bestFor(a.id));
          return (
            <OptionRow
              key={a.id}
              label={a.label}
              sub={last ? `Last: ${last.value} ${a.unit}` : "No result yet"}
              selected={activity?.id === a.id}
              onPress={() => setActivity(a)}
            />
          );
        })}
      </View>

      {activity && previous === null && (
        <Text style={S.line}>{BEAT_YESTERDAY_COPY.nothingYet}</Text>
      )}
      {activity && target !== null && (
        <Text style={S.line}>Your target today is {target} {activity.unit}.</Text>
      )}

      <PrimaryButton
        label={BEAT_YESTERDAY_COPY.cta}
        onPress={onAccept}
        disabled={!activity || previous === null}
      />
    </ChallengeScreen>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  options: { marginTop: 24, gap: 9 },
  row: {
    flexDirection: "row", alignItems: "baseline",
    justifyContent: "space-between", paddingVertical: 10,
  },
  rowLabel: { fontSize: 13.5, color: c.mutedForeground },
  rowOld:   { fontSize: 19, fontWeight: "700", color: c.mutedForeground },
  rowNew:   { fontSize: 27, fontWeight: "800", color: c.foreground, letterSpacing: -0.5 },
  line:     { fontSize: 15.5, lineHeight: 24, color: c.mutedForeground, marginTop: 20 },
  input: {
    marginTop: 22, borderRadius: 18, borderWidth: 1, borderColor: c.border,
    backgroundColor: c.card, paddingHorizontal: 18, paddingVertical: 18,
    fontSize: 26, fontWeight: "800", color: c.foreground, textAlign: "center",
  },
  resultLabel: {
    fontSize: 12, fontWeight: "800", color: c.primaryText,
    letterSpacing: 1.6, marginTop: 24,
  },
});

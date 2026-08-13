import React, { useMemo, useState } from "react";
import { View, Text, TextInput, StyleSheet } from "react-native";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useSelfChallenge } from "../context/SelfChallengeContext";
import {
  ChallengeScreen, Panel, Title, Lead, Eyebrow, OptionRow, PrimaryButton, QuietButton,
} from "../components/ChallengeKit";
import { personalBestHistory } from "../lib/selfChallenge";
import {
  PERSONAL_BEST_ACTIVITIES, PERSONAL_BEST_COPY, type MeasuredActivity,
} from "../constants/challengeContent";

// ─────────────────────────────────────────────────────────────────────────────
// Personal Best.
//
// Pick an activity, see the number to beat, enter today's. The only comparison
// is against the user's own previous best — there is no leaderboard here and no
// way to add one, because nothing in the model knows about another person.
//
// A result that falls short is still recorded. Showing up is the evidence; the
// record is only the highest point of it.
// ─────────────────────────────────────────────────────────────────────────────

type Phase = "choose" | "enter" | "result";

export default function PersonalBestScreen() {
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { bestFor, recordResult } = useSelfChallenge();

  const [phase, setPhase] = useState<Phase>("choose");
  const [activity, setActivity] = useState<MeasuredActivity | null>(null);
  const [custom, setCustom] = useState("");
  const [value, setValue] = useState("");
  const [outcome, setOutcome] = useState<{ isRecord: boolean; previous?: number; value: number } | null>(null);

  const chosen: MeasuredActivity | null = activity
    ?? (custom.trim() ? { id: `custom_${custom.trim().toLowerCase().replace(/\s+/g, "_")}`, label: custom.trim(), unit: "" } : null);
  const existing = chosen ? bestFor(chosen.id) : null;
  const numeric = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(numeric) && numeric > 0;

  const save = async () => {
    if (!chosen || !valid) return;
    const res = await recordResult({
      id: chosen.id, activity: chosen.label, unit: chosen.unit, value: numeric,
    });
    setOutcome({ isRecord: res.isRecord, previous: res.previous, value: numeric });
    setPhase("result");
  };

  const restart = () => {
    setPhase("choose"); setActivity(null); setCustom(""); setValue(""); setOutcome(null);
  };

  // ── The celebration, such as it is ────────────────────────────────────────
  if (phase === "result" && outcome && chosen) {
    return (
      <ChallengeScreen title="Personal Best">
        {outcome.isRecord ? (
          <>
            <Text style={S.recordLabel}>{PERSONAL_BEST_COPY.newRecord}</Text>
            <Panel style={{ marginTop: 24 }}>
              {outcome.previous !== undefined && (
                <View style={S.compareRow}>
                  <Text style={S.compareLabel}>Previous</Text>
                  <Text style={S.compareOld}>{outcome.previous} {chosen.unit}</Text>
                </View>
              )}
              <View style={S.compareRow}>
                <Text style={S.compareLabel}>New</Text>
                <Text style={S.compareNew}>{outcome.value} {chosen.unit}</Text>
              </View>
            </Panel>
            <Text style={S.raised}>{PERSONAL_BEST_COPY.raised}</Text>
          </>
        ) : (
          <>
            <Text style={S.recordLabel}>RECORDED</Text>
            <Panel style={{ marginTop: 24 }}>
              <View style={S.compareRow}>
                <Text style={S.compareLabel}>Today</Text>
                <Text style={S.compareNew}>{outcome.value} {chosen.unit}</Text>
              </View>
              <View style={S.compareRow}>
                <Text style={S.compareLabel}>Your best</Text>
                <Text style={S.compareOld}>{existing?.record ?? outcome.value} {chosen.unit}</Text>
              </View>
            </Panel>
            <Text style={S.raised}>It still counts. You showed up and measured it.</Text>
          </>
        )}
        <PrimaryButton label="DONE" onPress={restart} />
      </ChallengeScreen>
    );
  }

  // ── Enter today's result ──────────────────────────────────────────────────
  if (phase === "enter" && chosen) {
    const history = personalBestHistory(existing);
    return (
      <ChallengeScreen title="Personal Best" onBack={() => setPhase("choose")}>
        <Eyebrow>{chosen.label.toUpperCase()}</Eyebrow>
        {existing ? (
          <>
            <Title>Your record is {existing.record} {chosen.unit}.</Title>
            <Lead>Enter today's result.</Lead>
          </>
        ) : (
          <>
            <Title>Set the first one.</Title>
            <Lead>{PERSONAL_BEST_COPY.noRecord}</Lead>
          </>
        )}

        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder="0"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="number-pad"
          style={S.input}
          accessibilityLabel={`Today's result in ${chosen.unit || chosen.label}`}
        />

        <PrimaryButton label="SAVE RESULT" onPress={save} disabled={!valid} />

        {history.length > 0 && (
          <>
            <Text style={S.historyLabel}>HISTORY</Text>
            <Panel>
              {history.slice(0, 10).map((h, i) => (
                <View key={`${h.achievedAt}-${i}`} style={S.historyRow}>
                  <Text style={S.historyDate}>{h.date}</Text>
                  <Text style={S.historyValue}>
                    {h.value} {chosen.unit}
                    {h.isRecord ? "  ·  RECORD" : ""}
                  </Text>
                </View>
              ))}
            </Panel>
          </>
        )}
      </ChallengeScreen>
    );
  }

  // ── Choose an activity ────────────────────────────────────────────────────
  return (
    <ChallengeScreen title="Personal Best">
      <Title>How far can you go?</Title>
      <Lead>Choose something you can measure, then try to beat your own number.</Lead>

      <View style={S.options}>
        {PERSONAL_BEST_ACTIVITIES.map(a => {
          const best = bestFor(a.id);
          return (
            <OptionRow
              key={a.id}
              label={a.label}
              sub={best ? `Best: ${best.record} ${a.unit}` : undefined}
              selected={activity?.id === a.id}
              onPress={() => { setActivity(a); setCustom(""); }}
            />
          );
        })}
      </View>

      <Text style={S.historyLabel}>OR YOUR OWN</Text>
      <TextInput
        value={custom}
        onChangeText={t => { setCustom(t); setActivity(null); }}
        placeholder="Something else you measure"
        placeholderTextColor={colors.mutedForeground}
        style={S.customInput}
        accessibilityLabel="Custom activity"
      />

      <PrimaryButton label="CONTINUE" onPress={() => setPhase("enter")} disabled={!chosen} />
      <QuietButton label="VIEW ALL HISTORY" onPress={() => { /* history lives on the hub */ }} />
    </ChallengeScreen>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  options: { marginTop: 24, gap: 9 },

  input: {
    marginTop: 24, borderRadius: 18, borderWidth: 1, borderColor: c.border,
    backgroundColor: c.card, paddingHorizontal: 18, paddingVertical: 18,
    fontSize: 30, fontWeight: "800", color: c.foreground, textAlign: "center",
  },
  customInput: {
    marginTop: 12, borderRadius: 16, borderWidth: 1, borderColor: c.border,
    backgroundColor: c.card, paddingHorizontal: 16, paddingVertical: 15,
    fontSize: 16, color: c.foreground,
  },

  recordLabel: {
    fontSize: 12, fontWeight: "800", color: c.primaryText,
    letterSpacing: 1.6, marginTop: 24,
  },
  compareRow: {
    flexDirection: "row", alignItems: "baseline",
    justifyContent: "space-between", paddingVertical: 10,
  },
  compareLabel: { fontSize: 13.5, color: c.mutedForeground },
  compareOld:   { fontSize: 19, fontWeight: "700", color: c.mutedForeground },
  compareNew:   { fontSize: 27, fontWeight: "800", color: c.foreground, letterSpacing: -0.5 },
  raised: { fontSize: 16, lineHeight: 25, color: c.foreground, marginTop: 22 },

  historyLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginTop: 34, marginBottom: 12,
  },
  historyRow: {
    flexDirection: "row", justifyContent: "space-between",
    paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.border,
  },
  historyDate:  { fontSize: 13.5, color: c.mutedForeground },
  historyValue: { fontSize: 14, fontWeight: "700", color: c.foreground },
});

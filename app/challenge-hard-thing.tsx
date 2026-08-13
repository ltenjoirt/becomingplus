import React, { useMemo, useState } from "react";
import { View, Text, TextInput, StyleSheet } from "react-native";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useToday } from "../context/TodayContext";
import { useSelfChallenge } from "../context/SelfChallengeContext";
import {
  ChallengeScreen, Panel, Title, Lead, Eyebrow, OptionRow, PrimaryButton,
} from "../components/ChallengeKit";
import { HARD_THING_SUGGESTIONS, HARD_THING_COPY } from "../constants/challengeContent";

// ─────────────────────────────────────────────────────────────────────────────
// The Hard Thing.
//
// Name the thing being avoided, accept it, and later say you did it. The whole
// screen is three sentences long on purpose — the difficulty is not choosing,
// and adding options would only offer somewhere else to put the energy.
// ─────────────────────────────────────────────────────────────────────────────

export default function HardThingScreen() {
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { today: todayState } = useToday();
  const { today, accept, complete } = useSelfChallenge();

  const [choice, setChoice] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [justDone, setJustDone] = useState(false);

  const active = today.activeChallenge?.type === "hard_thing" ? today.activeChallenge : null;
  const text = custom.trim() || choice || "";

  const onAccept = async () => {
    if (!text) return;
    await accept({
      type: "hard_thing", title: text,
      linkedBeing: todayState.identity,
    });
  };

  const onComplete = async () => {
    if (!active) return;
    await complete(active.id);
    setJustDone(true);
  };

  // ── Completed ─────────────────────────────────────────────────────────────
  if (justDone) {
    return (
      <ChallengeScreen title="The Hard Thing">
        <Text style={S.doneLabel}>{HARD_THING_COPY.done}</Text>
        <Text style={S.doneLine}>{HARD_THING_COPY.courage}</Text>
      </ChallengeScreen>
    );
  }

  // ── Accepted, waiting to be done ──────────────────────────────────────────
  if (active) {
    return (
      <ChallengeScreen title="The Hard Thing">
        <Eyebrow>TODAY'S HARD THING</Eyebrow>
        <Panel style={{ marginTop: 18 }}>
          <Text style={S.activeText}>{active.title}</Text>
        </Panel>
        <Text style={S.notReady}>{HARD_THING_COPY.notReady}</Text>
        <PrimaryButton label={HARD_THING_COPY.complete} onPress={onComplete} />
      </ChallengeScreen>
    );
  }

  // ── Choose it ─────────────────────────────────────────────────────────────
  return (
    <ChallengeScreen title="The Hard Thing">
      <Title>{HARD_THING_COPY.prompt}</Title>
      <Lead>Name it plainly. Naming it is most of the work.</Lead>

      <View style={S.options}>
        {HARD_THING_SUGGESTIONS.map(s => (
          <OptionRow
            key={s}
            label={s}
            selected={choice === s && !custom.trim()}
            onPress={() => { setChoice(s); setCustom(""); }}
          />
        ))}
      </View>

      <Text style={S.orLabel}>OR YOUR OWN</Text>
      <TextInput
        value={custom}
        onChangeText={t => { setCustom(t); setChoice(null); }}
        placeholder="The thing you keep putting off"
        placeholderTextColor={colors.mutedForeground}
        multiline
        style={S.input}
        textAlignVertical="top"
        accessibilityLabel="Your own hard thing"
      />

      <Text style={S.notReady}>{HARD_THING_COPY.notReady}</Text>
      <PrimaryButton label={HARD_THING_COPY.accept} onPress={onAccept} disabled={!text} />
    </ChallengeScreen>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  options: { marginTop: 24, gap: 9 },
  orLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginTop: 30, marginBottom: 10,
  },
  input: {
    minHeight: 96, borderRadius: 18, borderWidth: 1, borderColor: c.border,
    backgroundColor: c.card, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, lineHeight: 24, color: c.foreground,
  },
  notReady:   { fontSize: 15.5, lineHeight: 24, color: c.mutedForeground, marginTop: 24 },
  activeText: { fontSize: 21, lineHeight: 31, fontWeight: "700", color: c.foreground },
  doneLabel: {
    fontSize: 26, lineHeight: 35, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.5, marginTop: 34,
  },
  doneLine: { fontSize: 16, lineHeight: 25, color: c.mutedForeground, marginTop: 16 },
});

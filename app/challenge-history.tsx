import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useSelfChallenge } from "../context/SelfChallengeContext";
import { ChallengeScreen, Panel } from "../components/ChallengeKit";
import { challengeLabel } from "../lib/selfChallenge";
import { longDateLabel } from "../lib/calendarGrid";
import type { Challenge } from "../lib/selfChallenge";

// ─────────────────────────────────────────────────────────────────────────────
// Challenge history.
//
// Chronological, newest first, and nothing else — no totals per day, no rating,
// no "you missed a day". It is a record of what happened, which is the only
// reward the feature offers.
// ─────────────────────────────────────────────────────────────────────────────

export default function ChallengeHistoryScreen() {
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { history } = useSelfChallenge();

  return (
    <ChallengeScreen title="Challenge History">
      {history.length === 0 ? (
        <Text style={S.empty}>
          Nothing here yet. Completed challenges appear on the day you finished them.
        </Text>
      ) : (
        history.map(day => (
          <View key={day.date} style={S.day}>
            <Text style={S.dayLabel}>{longDateLabel(day.date).toUpperCase()}</Text>
            <Panel>
              {day.challenges.map((c, i) => (
                <Row key={c.id} c={c} last={i === day.challenges.length - 1} S={S} />
              ))}
            </Panel>
          </View>
        ))
      )}
    </ChallengeScreen>
  );
}

function Row({ c, last, S }: {
  c: Challenge; last: boolean; S: ReturnType<typeof makeStyles>;
}) {
  const detail =
    c.type === "beat_yesterday" && c.previousValue !== undefined && c.resultValue !== undefined
      ? `${c.previousValue} → ${c.resultValue}`
      : c.title;
  const outcome =
    c.type === "beat_yesterday"
      ? (c.resultValue ?? 0) > (c.previousValue ?? 0) ? "BEAT IT" : "RECORDED"
      : "COMPLETED";

  return (
    <View style={[S.row, last && { borderBottomWidth: 0 }]}>
      <Text style={S.rowType}>{challengeLabel(c.type)}</Text>
      <Text style={S.rowDetail}>{detail}</Text>
      <Text style={S.rowOutcome}>{outcome}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  empty: { fontSize: 15, lineHeight: 24, color: c.mutedForeground, marginTop: 24 },
  day:   { marginTop: 26 },
  dayLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginBottom: 12,
  },
  row: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.border,
  },
  rowType:    { fontSize: 11, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1 },
  rowDetail:  { fontSize: 16, lineHeight: 24, color: c.foreground, marginTop: 6 },
  rowOutcome: { fontSize: 10.5, fontWeight: "800", color: c.primaryText, letterSpacing: 1.1, marginTop: 8 },
});

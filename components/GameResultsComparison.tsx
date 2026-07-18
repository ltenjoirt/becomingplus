import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/playTogetherHaptics";
import { RoundPrompt } from "./RoundRevealGame";

const MATCH_COLOR    = "#14B8A6"; // teal/green — matches
const DIFFERENT_COLOR = "#C026D3"; // purple/pink — different answers

type Filter = "all" | "matches" | "different";

interface GameResultsComparisonProps {
  rounds:         RoundPrompt[];
  myAnswers:      Record<string, string>;
  partnerAnswers: Record<string, string>;
  myName:         string;
  partnerName:    string;
  accentColor:    string;
  allowBoth?:     boolean;
  unitLabel?:     string;
  onDone:         () => void;
}

function labelFor(round: RoundPrompt, value: string | undefined, allowBoth?: boolean): string {
  if (!value) return "—";
  if (value === "left") return round.left.label;
  if (value === "right") return round.right.label;
  if (value === "both" && allowBoth) return "Both of us";
  return "—";
}

function initial(name: string): string {
  return (name.trim()[0] || "?").toUpperCase();
}

export function GameResultsComparison(props: GameResultsComparisonProps) {
  const { rounds, myAnswers, partnerAnswers, myName, partnerName, accentColor, allowBoth, unitLabel = "Round", onDone } = props;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const [filter, setFilter] = useState<Filter>("all");

  const items = useMemo(() => {
    return rounds
      .map(round => {
        const mine = myAnswers[round.id];
        const theirs = partnerAnswers[round.id];
        const isMatch = !!mine && !!theirs && mine === theirs;
        return { round, mine, theirs, isMatch };
      })
      .filter(i => i.mine && i.theirs);
  }, [rounds, myAnswers, partnerAnswers]);

  const matches = items.filter(i => i.isMatch).length;
  const different = items.length - matches;
  const percent = items.length > 0 ? Math.round((matches / items.length) * 100) : 0;
  const surprising = items.find(i => !i.isMatch);

  const filtered = items.filter(i => {
    if (filter === "matches") return i.isMatch;
    if (filter === "different") return !i.isMatch;
    return true;
  });

  const showDifferences = () => {
    haptic("medium");
    setFilter("different");
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <View style={{ width: 40 }} />
        <Text style={[S.navTitle, { color: colors.foreground }]}>Your Results</Text>
        <Pressable onPress={onDone} hitSlop={16} style={S.navBtn}>
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
        <View style={S.statsRow}>
          <View style={[S.statCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={[S.statValue, { color: MATCH_COLOR }]}>{matches}</Text>
            <Text style={[S.statLabel, { color: colors.mutedForeground }]}>Matches</Text>
          </View>
          <View style={[S.statCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={[S.statValue, { color: DIFFERENT_COLOR }]}>{different}</Text>
            <Text style={[S.statLabel, { color: colors.mutedForeground }]}>Different</Text>
          </View>
          <View style={[S.statCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={[S.statValue, { color: accentColor }]}>{percent}%</Text>
            <Text style={[S.statLabel, { color: colors.mutedForeground }]}>Match</Text>
          </View>
        </View>

        {surprising && (
          <View style={S.section}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>MOST SURPRISING ANSWER</Text>
            <View style={[S.surpriseCard, { backgroundColor: colors.card, borderColor: DIFFERENT_COLOR + "50" }]}>
              {surprising.round.prompt && (
                <Text style={[S.surprisePrompt, { color: colors.foreground }]}>{surprising.round.prompt}</Text>
              )}
              <AnswerRow name={myName} label={labelFor(surprising.round, surprising.mine, allowBoth)} color={colors.foreground} />
              <AnswerRow name={partnerName} label={labelFor(surprising.round, surprising.theirs, allowBoth)} color={colors.foreground} />
            </View>
          </View>
        )}

        <View style={S.filterRow}>
          {(["all", "matches", "different"] as Filter[]).map(f => {
            const active = filter === f;
            const label = f === "all" ? "All" : f === "matches" ? "Matches" : "Different";
            return (
              <Pressable
                key={f}
                onPress={() => { haptic("light"); setFilter(f); }}
                style={[
                  S.filterChip,
                  { backgroundColor: active ? accentColor : colors.card, borderColor: active ? accentColor : colors.border + "40" },
                ]}
              >
                <Text style={[S.filterChipText, { color: active ? "#fff" : colors.mutedForeground }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={S.section}>
          {filtered.map(({ round, mine, theirs, isMatch }, idx) => (
            <View key={round.id} style={[S.qCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <View style={S.qCardHeader}>
                <Text style={[S.qNumber, { color: colors.mutedForeground }]}>{unitLabel} {idx + 1}</Text>
                <View style={[S.dot, { backgroundColor: isMatch ? MATCH_COLOR : DIFFERENT_COLOR }]} />
              </View>
              {round.prompt && <Text style={[S.qPrompt, { color: colors.foreground }]}>{round.prompt}</Text>}
              <AnswerRow name={myName} label={labelFor(round, mine, allowBoth)} color={colors.foreground} />
              <AnswerRow name={partnerName} label={labelFor(round, theirs, allowBoth)} color={colors.foreground} />
            </View>
          ))}
          {filtered.length === 0 && (
            <Text style={[S.emptyText, { color: colors.mutedForeground }]}>Nothing to show here.</Text>
          )}
        </View>
      </ScrollView>

      {different > 0 && (
        <View style={[S.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Pressable style={[S.discussBtn, { backgroundColor: DIFFERENT_COLOR }]} onPress={showDifferences}>
            <Text style={S.discussBtnText}>Discuss Your Differences</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function AnswerRow({ name, label, color }: { name: string; label: string; color: string }) {
  return (
    <View style={rowStyles.row}>
      <View style={[rowStyles.avatar, { backgroundColor: color + "22" }]}>
        <Text style={[rowStyles.avatarText, { color }]}>{initial(name)}</Text>
      </View>
      <Text style={[rowStyles.name, { color }]} numberOfLines={1}>{name}</Text>
      <Text style={[rowStyles.answer, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  avatar: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 12, fontWeight: "800" },
  name: { fontSize: 13, fontWeight: "700", width: 78 },
  answer: { flex: 1, fontSize: 14, fontWeight: "600" },
});

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 20, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: c.border + "30",
  },
  navBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },

  statsRow: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 20 },
  statCard: { flex: 1, borderRadius: 16, borderWidth: 1, alignItems: "center", paddingVertical: 16, gap: 4 },
  statValue: { fontSize: 24, fontWeight: "900" },
  statLabel: { fontSize: 12, fontWeight: "700" },

  section: { paddingHorizontal: 20, marginTop: 22, gap: 10 },
  sectionLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.5 },

  surpriseCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 4 },
  surprisePrompt: { fontSize: 14, fontWeight: "700", marginBottom: 4 },

  filterRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, marginTop: 22 },
  filterChip: { flex: 1, borderRadius: 12, borderWidth: 1, alignItems: "center", paddingVertical: 10 },
  filterChipText: { fontSize: 13, fontWeight: "700" },

  qCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 2 },
  qCardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  qNumber: { fontSize: 12, fontWeight: "700" },
  dot: { width: 10, height: 10, borderRadius: 5 },
  qPrompt: { fontSize: 14, fontWeight: "700", marginBottom: 6, lineHeight: 19 },

  emptyText: { fontSize: 14, fontWeight: "600", textAlign: "center", paddingVertical: 24 },

  footer: { paddingHorizontal: 20, paddingTop: 10 },
  discussBtn: { borderRadius: 16, alignItems: "center", paddingVertical: 16 },
  discussBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

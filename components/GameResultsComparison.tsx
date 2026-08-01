import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/playTogetherHaptics";
import { RoundPrompt } from "./RoundRevealGame";

const MATCH_COLOR     = "#14B8A6"; // teal/green — matches / shared
const DIFFERENT_COLOR = "#C026D3"; // purple/pink — differences

// Per-item category: agreement framing (matched vs different vs %). It's a
// comparison, never correct/incorrect.
type Cat = "match" | "diff";

interface GameResultsComparisonProps {
  rounds:         RoundPrompt[];
  myAnswers:      Record<string, string>;
  partnerAnswers: Record<string, string>;
  myName:         string;
  partnerName:    string;
  accentColor:    string;
  allowBoth?:     boolean;
  unitLabel?:     string;
  conversationStarters?: string[];
  onDone:         () => void;
}

function labelFor(round: RoundPrompt, value: string | undefined, allowBoth?: boolean): string {
  if (!value) return "—";
  if (value === "left") return round.left.label;
  if (value === "right") return round.right.label;
  if (value === "both" && allowBoth) return "Both of us";
  return "—";
}

function categorize(mine: string, theirs: string): Cat {
  return mine === theirs ? "match" : "diff";
}

function catColor(cat: Cat): string {
  return cat === "match" ? MATCH_COLOR : DIFFERENT_COLOR;
}

function initial(name: string): string {
  return (name.trim()[0] || "?").toUpperCase();
}

export function GameResultsComparison(props: GameResultsComparisonProps) {
  const {
    rounds, myAnswers, partnerAnswers, myName, partnerName, accentColor,
    allowBoth, unitLabel = "Round", conversationStarters = [], onDone,
  } = props;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const items = useMemo(() => {
    return rounds
      .map(round => {
        const mine = myAnswers[round.id];
        const theirs = partnerAnswers[round.id];
        return { round, mine, theirs, cat: (mine && theirs) ? categorize(mine, theirs) : ("diff" as Cat) };
      })
      .filter(i => i.mine && i.theirs);
  }, [rounds, myAnswers, partnerAnswers]);

  const total = items.length;
  const counts = {
    match: items.filter(i => i.cat === "match").length,
    diff:  items.filter(i => i.cat === "diff").length,
  };
  const percent = total > 0 ? Math.round((counts.match / total) * 100) : 0;

  const stats = [
    { value: `${counts.match}`, label: "Matches",   color: MATCH_COLOR },
    { value: `${counts.diff}`,  label: "Different", color: DIFFERENT_COLOR },
    { value: `${percent}%`,     label: "In sync",   color: accentColor },
  ];

  // The "difference" bucket the results highlight + let you filter to.
  const diffCount = counts.diff;
  const highlightLabel = "MOST SURPRISING ANSWER";
  const discussLabel   = "Discuss Your Differences";
  const highlight = items.find(i => i.cat === "diff");

  const filters: { key: string; label: string; test: (c: Cat) => boolean }[] = [
    { key: "all",   label: "All",       test: () => true },
    { key: "match", label: "Matches",   test: c => c === "match" },
    { key: "diff",  label: "Different", test: c => c === "diff" },
  ];
  const [filterKey, setFilterKey] = useState("all");
  const activeFilter = filters.find(f => f.key === filterKey) ?? filters[0];
  const filtered = items.filter(i => activeFilter.test(i.cat));

  const showDifferences = () => {
    haptic("medium");
    setFilterKey("diff");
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
          {stats.map(s => (
            <View key={s.label} style={[S.statCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <Text style={[S.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={[S.statLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
            </View>
          ))}
        </View>

        {highlight && (
          <View style={S.section}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>{highlightLabel}</Text>
            <View style={[S.surpriseCard, { backgroundColor: colors.card, borderColor: DIFFERENT_COLOR + "50" }]}>
              {highlight.round.prompt && (
                <Text style={[S.surprisePrompt, { color: colors.foreground }]}>{highlight.round.prompt}</Text>
              )}
              <AnswerRow name={myName} label={labelFor(highlight.round, highlight.mine, allowBoth)} color={colors.foreground} />
              <AnswerRow name={partnerName} label={labelFor(highlight.round, highlight.theirs, allowBoth)} color={colors.foreground} />
            </View>
          </View>
        )}

        <View style={S.filterRow}>
          {filters.map(f => {
            const active = filterKey === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => { haptic("light"); setFilterKey(f.key); }}
                style={[S.filterChip, { backgroundColor: active ? accentColor : colors.card, borderColor: active ? accentColor : colors.border + "40" }]}
              >
                <Text style={[S.filterChipText, { color: active ? "#fff" : colors.mutedForeground }]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={S.section}>
          {filtered.map(({ round, mine, theirs, cat }, idx) => (
            <View key={round.id} style={[S.qCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <View style={S.qCardHeader}>
                <Text style={[S.qNumber, { color: colors.mutedForeground }]}>{unitLabel} {idx + 1}</Text>
                <View style={[S.dot, { backgroundColor: catColor(cat) }]} />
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

        {conversationStarters.length > 0 && (
          <View style={S.section}>
            <View style={[S.startersCard, { backgroundColor: accentColor + "10", borderColor: accentColor + "2A" }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 8 }}>
                <Ionicons name="chatbubbles-outline" size={16} color={accentColor} />
                <Text style={[S.startersTitle, { color: accentColor }]}>Talk about it</Text>
              </View>
              {conversationStarters.map((s, i) => (
                <Text key={i} style={[S.starterText, { color: colors.foreground }]}>{`•  ${s}`}</Text>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {diffCount > 0 && (
        <View style={[S.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Pressable style={[S.discussBtn, { backgroundColor: DIFFERENT_COLOR }]} onPress={showDifferences}>
            <Text style={S.discussBtnText}>{discussLabel}</Text>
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

  startersCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 6 },
  startersTitle: { fontSize: 13, fontWeight: "800" },
  starterText: { fontSize: 14, lineHeight: 21 },

  footer: { paddingHorizontal: 20, paddingTop: 10 },
  discussBtn: { borderRadius: 16, alignItems: "center", paddingVertical: 16 },
  discussBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

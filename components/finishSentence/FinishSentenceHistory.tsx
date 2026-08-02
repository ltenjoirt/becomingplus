import React from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { FinishSentenceRound, FinishSentenceState } from "../../lib/finishSentence/model";
import { ftsReactionIcon, ftsReactionLabel } from "./reactions";

// ── Finish the Sentence — Round History (Phase 9) ─────────────────────────────
// Read-only list of the COMPLETED rounds within the ACTIVE session (from the live
// finishSentence.rounds on the session doc). This is in-session round history —
// distinct from the couple's completed-GAME history (couples/{id}/gameHistory).
// Newest first, matching the game-history ordering. Theme-aware; FlatList keeps
// long sessions smooth.
// ──────────────────────────────────────────────────────────────────────────────

function shortTime(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function FinishSentenceHistory({
  visible, onClose, state, myCode, myName, partnerName,
}: {
  visible: boolean;
  onClose: () => void;
  state: FinishSentenceState | null | undefined;
  myCode: string;
  myName: string;
  partnerName: string;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = React.useMemo(() => makeStyles(colors), [colors]);

  const rounds: FinishSentenceRound[] = (state?.rounds ?? [])
    .filter(r => r.status === "completed" && !!r.response)
    .sort((a, b) => b.roundNumber - a.roundNumber);

  const nameFor = (code: string) => (code === myCode ? myName : partnerName);

  const renderItem = ({ item }: { item: FinishSentenceRound }) => {
    const reactors = Object.entries(item.reactions ?? {});
    return (
      <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
        <View style={S.cardHead}>
          <Text style={[S.round, { color: colors.primary }]}>ROUND {item.roundNumber}</Text>
          {!!item.completedAt && <Text style={[S.time, { color: colors.mutedForeground }]}>{shortTime(item.completedAt)}</Text>}
        </View>
        <Text style={[S.prompt, { color: colors.foreground }]}>{item.selectedPromptText}</Text>
        <Text style={[S.answer, { color: colors.primary }]}>{item.response}</Text>
        <Text style={[S.credit, { color: colors.mutedForeground }]}>
          {nameFor(item.selectorUserId)} chose · {nameFor(item.responderUserId)} finished
        </Text>
        {reactors.length > 0 && (
          <View style={S.reactRow}>
            {reactors.map(([code, id]) => (
              <View key={code} style={[S.reactChip, { backgroundColor: colors.primary + "14", borderColor: colors.primary + "33" }]}>
                <Ionicons name={(ftsReactionIcon(id) ?? "heart-outline") as any} size={12} color={colors.primary} />
                <Text style={[S.reactText, { color: colors.primary }]} numberOfLines={1}>
                  {nameFor(code)}: {ftsReactionLabel(id) ?? id}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close history">
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
          <Text style={[S.navTitle, { color: colors.foreground }]}>Round History</Text>
          <View style={{ width: 40 }} />
        </View>

        {rounds.length === 0 ? (
          <View style={S.empty}>
            <Ionicons name="time-outline" size={44} color={colors.mutedForeground} />
            <Text style={[S.emptyTitle, { color: colors.foreground }]}>No completed rounds yet</Text>
            <Text style={[S.emptySub, { color: colors.mutedForeground }]}>Finished sentences will appear here as you play.</Text>
          </View>
        ) : (
          <FlatList
            data={rounds}
            keyExtractor={r => r.roundId}
            renderItem={renderItem}
            contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 28, gap: 12 }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 17, fontWeight: "800", textAlign: "center" },

  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: "800", textAlign: "center" },
  emptySub: { fontSize: 14, fontWeight: "600", textAlign: "center", lineHeight: 20 },

  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 6 },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  round: { fontSize: 11.5, fontWeight: "800", letterSpacing: 0.6 },
  time: { fontSize: 11.5, fontWeight: "600" },
  prompt: { fontSize: 16, fontWeight: "700", lineHeight: 22, marginTop: 2 },
  answer: { fontSize: 16, fontWeight: "700", lineHeight: 22 },
  credit: { fontSize: 12, fontWeight: "700", marginTop: 4 },
  reactRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  reactChip: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  reactText: { fontSize: 11, fontWeight: "700" },
});

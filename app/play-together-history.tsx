import React, { useEffect, useMemo, useState } from "react";
import { View, Text, SectionList, TextInput, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useGameHistory, GameHistoryEntry } from "../lib/gameHistoryService";
import { historyMeta, HISTORY_FILTERS } from "../constants/playHistoryMeta";
import { HistoryCard } from "../components/play/HistoryCard";
import { GameSceneSvg, makeTones } from "../components/play/gameArt";
import { loadFavorites, saveFavorites, loadHistoryFilter, saveHistoryFilter } from "../lib/historyPrefs";

// ── Play History (Phase 7A) — a shared scrapbook of every completed game ───────
// One reusable timeline for ALL game types: newest-first, grouped into natural
// buckets (Today / Yesterday / Earlier This Week / Earlier This Month / Older),
// with filters, search, and favorite stars. Reuses the existing gameHistory
// docs + summaries (no migration, no new networking); tapping a card reopens
// that session's read-only results/reveal/replay. Nostalgic, not a scoreboard.
// ──────────────────────────────────────────────────────────────────────────────

const FILTERS = ["All", ...HISTORY_FILTERS] as const;
type FilterKey = typeof FILTERS[number];

function bucketOf(iso: string, now: Date): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "Older";
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86400000;
  const startWeek = startToday - 6 * 86400000;
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const t = d.getTime();
  if (t >= startToday) return "Today";
  if (t >= startYesterday) return "Yesterday";
  if (t >= startWeek) return "Earlier This Week";
  if (t >= startMonth) return "Earlier This Month";
  return "Older";
}

const BUCKET_ORDER = ["Today", "Yesterday", "Earlier This Week", "Earlier This Month", "Older"];

export default function PlayTogetherHistoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const { user, partner } = useUser();
  const S = makeStyles(colors);

  const coupleId = user && partner
    ? [user.inviteCode, partner.inviteCode].sort().join("_")
    : user?.inviteCode ?? null;

  const { history, loading } = useGameHistory(coupleId);

  const [filter, setFilter] = useState<FilterKey>("All");
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  // Restore last filter + favorites.
  useEffect(() => { loadHistoryFilter().then(f => { if (f && (FILTERS as readonly string[]).includes(f)) setFilter(f as FilterKey); }); }, []);
  useEffect(() => { if (coupleId) loadFavorites(coupleId).then(setFavorites); }, [coupleId]);

  const pickFilter = (f: FilterKey) => { setFilter(f); saveHistoryFilter(f); };
  const toggleFavorite = (id: string) => {
    setFavorites(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      if (coupleId) saveFavorites(coupleId, next);
      return next;
    });
  };

  // Filter + search over the already-loaded summaries (cheap; no asset loads).
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter(e => {
      const meta = historyMeta(e.gameType);
      if (filter !== "All" && meta.filter !== filter) return false;
      if (!q) return true;
      const hay = `${meta.label} ${e.resultSummary} ${meta.filter} ${new Date(e.completedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`.toLowerCase();
      return hay.includes(q);
    });
  }, [history, filter, search]);

  const sections = useMemo(() => {
    const now = new Date();
    const groups: Record<string, GameHistoryEntry[]> = {};
    for (const e of filtered) (groups[bucketOf(e.completedAt, now)] ??= []).push(e);
    return BUCKET_ORDER.filter(b => groups[b]?.length).map(b => ({ title: b, data: groups[b] }));
  }, [filtered]);

  const openEntry = (e: GameHistoryEntry) =>
    e.sessionId ? () => router.push({ pathname: "/play-game-session", params: { sessionId: e.sessionId! } } as any) : undefined;

  const isEmpty = !loading && history.length === 0;
  const noMatches = !loading && history.length > 0 && filtered.length === 0;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Play History</Text>
        <View style={{ width: 40 }} />
      </View>

      {isEmpty ? (
        <EmptyState colors={colors} darkMode={darkMode} onPlay={() => router.replace("/play-together" as any)} insets={insets} S={S} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 40 }}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View>
              <Text style={[S.intro, { color: colors.mutedForeground }]}>Your shared memories — every game you've finished together.</Text>
              {/* Search */}
              <View style={[S.searchBox, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                <Ionicons name="search" size={16} color={colors.mutedForeground} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search games, prompts, words…"
                  placeholderTextColor={colors.mutedForeground}
                  style={[S.searchInput, { color: colors.foreground }]}
                  returnKeyType="search"
                  accessibilityLabel="Search play history"
                />
                {search.length > 0 && (
                  <Pressable onPress={() => setSearch("")} hitSlop={10} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={17} color={colors.mutedForeground} /></Pressable>
                )}
              </View>
              {/* Filters */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }} style={{ marginBottom: 6 }}>
                {FILTERS.map(f => {
                  const on = filter === f;
                  return (
                    <Pressable key={f} onPress={() => pickFilter(f)} accessibilityRole="button" accessibilityState={{ selected: on }}
                      style={[S.filterChip, { backgroundColor: on ? colors.foreground : colors.card, borderColor: on ? colors.foreground : colors.border + "60" }]}>
                      <Text style={[S.filterText, { color: on ? colors.background : colors.foreground }]}>{f}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              {noMatches && <Text style={[S.noMatch, { color: colors.mutedForeground }]}>No games match your search.</Text>}
            </View>
          }
          renderSectionHeader={({ section }) => (
            <View style={S.sectionHeader}>
              <View style={[S.sectionDot, { backgroundColor: colors.primary ?? "#EC4899" }]} />
              <Text style={[S.sectionTitle, { color: colors.foreground }]}>{section.title}</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <View style={[S.timelineRow, { borderColor: colors.border + "30" }]}>
              <HistoryCard
                entry={item}
                favorited={favorites.has(item.id)}
                onToggleFavorite={() => toggleFavorite(item.id)}
                onOpen={openEntry(item)}
              />
            </View>
          )}
        />
      )}
    </View>
  );
}

function EmptyState({ colors, darkMode, onPlay, insets, S }: { colors: FullThemeColors; darkMode: boolean; onPlay: () => void; insets: any; S: ReturnType<typeof makeStyles> }) {
  return (
    <View style={[S.emptyWrap, { paddingBottom: insets.bottom + 40 }]}>
      <View style={[S.emptyArt, { backgroundColor: (colors.primary ?? "#EC4899") + "14" }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <GameSceneSvg gameId="connect-four" tones={makeTones(colors.primary ?? "#EC4899", darkMode)} size={96} />
      </View>
      <Text style={[S.emptyTitle, { color: colors.foreground }]}>Your shared memories will appear here.</Text>
      <Text style={[S.emptySub, { color: colors.mutedForeground }]}>Start playing together to build your collection.</Text>
      <Pressable onPress={onPlay} accessibilityRole="button" accessibilityLabel="Play Together" style={[S.emptyBtn, { backgroundColor: colors.primary ?? "#EC4899" }]}>
        <Ionicons name="game-controller" size={17} color="#fff" />
        <Text style={S.emptyBtnText}>Play Together</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 12, paddingBottom: 8,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800" },

  intro: { fontSize: 13.5, fontWeight: "500", lineHeight: 19, marginTop: 2, marginBottom: 14 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 13, borderWidth: 1, paddingHorizontal: 12, height: 44, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 14.5, fontWeight: "500", paddingVertical: 0 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  filterText: { fontSize: 13, fontWeight: "800" },
  noMatch: { fontSize: 13.5, fontWeight: "500", textAlign: "center", paddingVertical: 30 },

  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 18, marginBottom: 10 },
  sectionDot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  timelineRow: { paddingLeft: 14, borderLeftWidth: 1.5, marginLeft: 3.5, paddingBottom: 10 },

  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 10 },
  emptyArt: { width: 132, height: 132, borderRadius: 34, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  emptyTitle: { fontSize: 18, fontWeight: "800", textAlign: "center", letterSpacing: -0.3 },
  emptySub: { fontSize: 14, fontWeight: "500", textAlign: "center", lineHeight: 20 },
  emptyBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 16, marginTop: 14 },
  emptyBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

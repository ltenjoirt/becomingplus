import React, { useMemo, useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useSavedInspirations } from "../context/SavedInspirationsContext";
import { SavedInspirationDoc } from "../lib/savedInspirationsService";
import { stripInspirationEmoji } from "../constants/InspirationContent";
import { ThemeColors } from "../constants/Themes";
import { InspirationItemType } from "../constants/InspirationContent";
import { CATEGORY_CONFIG, getCategoryTheme } from "../constants/inspirationCategories";

// ── Types ─────────────────────────────────────────────────────────────────────

type Category = "all" | "favorites" | InspirationItemType;
type SortOrder = "newest" | "oldest";

// Generated from the single shared category config so every one of the 23
// active categories always has a filter tab — nothing to keep in sync by
// hand, and nothing can silently fall out of the list again.
const CATEGORY_TABS: { id: Category; label: string; emoji: string }[] = [
  { id: "all",       label: "All",       emoji: "✨" },
  ...Object.values(CATEGORY_CONFIG).map(cat => ({ id: cat.id as Category, label: cat.label, emoji: cat.icon })),
  { id: "favorites", label: "Favorites", emoji: "⭐" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const d    = Math.floor(diff / 86_400_000);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7)  return `${d} days ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

// ── SavedCard ─────────────────────────────────────────────────────────────────

function SavedCard({
  doc, userId, partnerName, partnerId, colors,
  onRemove, onToggleFav,
}: {
  doc:         SavedInspirationDoc;
  userId:      string;
  partnerName: string;
  partnerId:   string | null;
  colors:      ThemeColors;
  onRemove:    () => void;
  onToggleFav: () => void;
}) {
  const cfg     = getCategoryTheme(doc.type);
  const isFav   = doc.favoritedBy.includes(userId);
  const iMeSaved = doc.savedBy.includes(userId);
  const partnerSaved = partnerId ? doc.savedBy.includes(partnerId) : false;
  const [expanded, setExpanded] = useState(false);

  const savedByLabel =
    iMeSaved && partnerSaved ? `You & ${partnerName}` :
    iMeSaved                 ? "You" :
    partnerSaved             ? partnerName : "—";

  return (
    <View style={[S.card, { backgroundColor: colors.card, borderColor: cfg.borderColor }]}>
      {/* Top row: badge + who saved + fav + time */}
      <View style={S.cardTop}>
        <View style={[S.typeBadge, { backgroundColor: cfg.badgeColor, borderColor: cfg.badgeBorder }]}>
          <Text style={{ fontSize: 10 }}>{cfg.icon}</Text>
          <Text style={[S.typeBadgeText, { color: cfg.accentColor }]}>{cfg.label.toUpperCase()}</Text>
        </View>
        <View style={S.cardMeta}>
          <Text style={[S.savedByText, { color: colors.mutedForeground }]}>
            {savedByLabel}
          </Text>
          <Text style={[S.timeText, { color: colors.mutedForeground + "80" }]}>
            {timeAgo(doc.lastSavedAt)}
          </Text>
        </View>
        <TouchableOpacity onPress={onToggleFav} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons
            name={isFav ? "star" : "star-outline"}
            size={18}
            color={isFav ? "#F59E0B" : colors.mutedForeground + "60"}
          />
        </TouchableOpacity>
      </View>

      {/* Content */}
      <Text
        style={[S.cardContent, { color: colors.foreground }]}
        numberOfLines={expanded ? undefined : 4}
        onPress={() => setExpanded(e => !e)}
      >
        "{stripInspirationEmoji(doc.content)}"
      </Text>
      <Text style={[S.cardRef, { color: colors.mutedForeground }]}>{stripInspirationEmoji(doc.reference)}</Text>

      {/* Question hint */}
      <TouchableOpacity
        style={[S.questionRow, { borderTopColor: colors.border + "40" }]}
        onPress={() => setExpanded(e => !e)}
        activeOpacity={0.7}
      >
        <Ionicons name="chatbubble-ellipses-outline" size={13} color={cfg.accentColor} />
        <Text style={[S.questionText, { color: colors.mutedForeground }]} numberOfLines={2}>
          {stripInspirationEmoji(doc.question)}
        </Text>
      </TouchableOpacity>

      {/* Actions */}
      {iMeSaved && (
        <TouchableOpacity
          style={[S.removeBtn, { borderTopColor: colors.border + "30" }]}
          onPress={onRemove}
          activeOpacity={0.7}
        >
          <Ionicons name="trash-outline" size={13} color={colors.mutedForeground + "80"} />
          <Text style={[S.removeBtnText, { color: colors.mutedForeground + "80" }]}>Remove</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function SavedInspirationsScreen() {
  const { colors }  = useTheme();
  const { user, partner } = useUser();
  const { items, loading, removeItem, toggleFavorite } = useSavedInspirations();

  const userId      = user?.inviteCode ?? "";
  const partnerId   = partner?.inviteCode ?? null;
  const partnerName = partner?.name ?? "Partner";

  const [query,    setQuery]    = useState("");
  const [category, setCategory] = useState<Category>("all");
  const [sort,     setSort]     = useState<SortOrder>("newest");

  const filtered = useMemo(() => {
    let list = [...items];

    // Category / favorites filter
    if (category === "favorites") {
      list = list.filter(i => i.favoritedBy.includes(userId));
    } else if (category !== "all") {
      list = list.filter(i => i.type === category);
    }

    // Search
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(i =>
        i.content.toLowerCase().includes(q) ||
        i.reference.toLowerCase().includes(q) ||
        i.question.toLowerCase().includes(q)
      );
    }

    // Sort
    list.sort((a, b) =>
      sort === "newest"
        ? b.lastSavedAt - a.lastSavedAt
        : a.lastSavedAt - b.lastSavedAt
    );

    return list;
  }, [items, category, query, sort, userId]);

  const handleRemove = (doc: SavedInspirationDoc) => {
    Alert.alert(
      "Remove Inspiration?",
      "This will remove it from your library. Your partner's copy is unaffected.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: () => removeItem(doc.id) },
      ]
    );
  };

  return (
    <SafeAreaView style={[S.root, { backgroundColor: colors.background }]}>
      {/* Nav */}
      <View style={[S.nav, { borderBottomColor: colors.border + "40" }]}>
        <TouchableOpacity
          style={S.navBack}
          onPress={() => router.back()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={S.navCenter}>
          <Text style={[S.navTitle, { color: colors.foreground }]}>Saved Inspirations</Text>
          {items.length > 0 && (
            <Text style={[S.navCount, { color: colors.mutedForeground }]}>
              {items.length} saved
            </Text>
          )}
        </View>
        {/* Sort toggle */}
        <TouchableOpacity
          style={[S.sortBtn, { borderColor: colors.border + "60" }]}
          onPress={() => setSort(s => s === "newest" ? "oldest" : "newest")}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={sort === "newest" ? "arrow-down" : "arrow-up"}
            size={14}
            color={colors.mutedForeground}
          />
          <Text style={[S.sortBtnText, { color: colors.mutedForeground }]}>
            {sort === "newest" ? "Newest" : "Oldest"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={[S.searchWrap, { borderBottomColor: colors.border + "40" }]}>
        <View style={[S.searchBar, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
          <Ionicons name="search-outline" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[S.searchInput, { color: colors.foreground }]}
            placeholder="Search inspirations…"
            placeholderTextColor={colors.mutedForeground + "70"}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery("")}>
              <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Category tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={S.tabsRow}
        style={[S.tabsScroll, { borderBottomColor: colors.border + "40" }]}
      >
        {CATEGORY_TABS.map(tab => {
          const active = category === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[
                S.tab,
                active
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.card, borderColor: colors.border + "60" },
              ]}
              onPress={() => setCategory(tab.id)}
              activeOpacity={0.75}
            >
              <Text style={{ fontSize: 11 }}>{tab.emoji}</Text>
              <Text style={[S.tabText, { color: active ? "#fff" : colors.mutedForeground }]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Content */}
      {loading ? (
        <View style={S.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          category={category}
          hasItems={items.length > 0}
          hasQuery={query.length > 0}
          colors={colors}
        />
      ) : (
        <ScrollView
          contentContainerStyle={S.list}
          showsVerticalScrollIndicator={false}
        >
          {filtered.map(doc => (
            <SavedCard
              key={doc.id}
              doc={doc}
              userId={userId}
              partnerName={partnerName}
              partnerId={partnerId}
              colors={colors}
              onRemove={() => handleRemove(doc)}
              onToggleFav={() => toggleFavorite(doc.id)}
            />
          ))}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ── Empty State ───────────────────────────────────────────────────────────────

function EmptyState({
  category, hasItems, hasQuery, colors,
}: {
  category: Category;
  hasItems: boolean;
  hasQuery: boolean;
  colors:   ThemeColors;
}) {
  const { emoji, title, sub } = useMemo(() => {
    if (hasQuery) return {
      emoji: "🔍",
      title: "No results found",
      sub: "Try different keywords or clear your search.",
    };
    if (category === "favorites") return {
      emoji: "⭐",
      title: "No favorites yet",
      sub: "Tap the star on any saved inspiration to add it here.",
    };
    if (hasItems) return {
      emoji: getCategoryTheme(category as string).icon,
      title: `No ${CATEGORY_TABS.find(t => t.id === category)?.label ?? "items"} saved`,
      sub: "Save inspirations from the home screen and they'll appear here.",
    };
    return {
      emoji: "❤️",
      title: "Your library is empty",
      sub: "Hold any inspiration card on the home screen and tap Save — it'll show up here for both of you.",
    };
  }, [category, hasItems, hasQuery]);

  return (
    <View style={S.center}>
      <Text style={{ fontSize: 48, marginBottom: 16 }}>{emoji}</Text>
      <Text style={[S.emptyTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[S.emptySub, { color: colors.mutedForeground }]}>{sub}</Text>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  root: { flex: 1 },

  // Nav
  nav: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBack:   { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  navCenter: { flex: 1, alignItems: "center", gap: 2 },
  navTitle:  { fontSize: 16, fontWeight: "700" },
  navCount:  { fontSize: 11 },
  sortBtn:   {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: 10, borderWidth: 1,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  sortBtnText: { fontSize: 11, fontWeight: "600" },

  // Search
  searchWrap: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchBar: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderRadius: 12, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 9,
  },
  searchInput: { flex: 1, fontSize: 14 },

  // Tabs
  tabsScroll: { borderBottomWidth: StyleSheet.hairlineWidth, flexGrow: 0 },
  tabsRow:    { paddingHorizontal: 14, paddingVertical: 10, gap: 8, flexDirection: "row" },
  tab: {
    flexDirection: "row", alignItems: "center", gap: 5,
    borderRadius: 20, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  tabText: { fontSize: 12, fontWeight: "600" },

  // List
  list: { padding: 16, gap: 14 },

  // Card
  card: {
    borderRadius: 18, borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTop: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10,
  },
  typeBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: 20, borderWidth: 1,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  typeBadgeText: { fontSize: 8, fontWeight: "800", letterSpacing: 0.6 },
  cardMeta: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  savedByText: { fontSize: 11, fontWeight: "600" },
  timeText:    { fontSize: 10 },
  cardContent: {
    fontSize: 15, fontWeight: "500",
    lineHeight: 23, fontStyle: "italic",
    paddingHorizontal: 14, marginBottom: 6,
  },
  cardRef: { fontSize: 11, fontWeight: "600", paddingHorizontal: 14, marginBottom: 10 },
  questionRow: {
    flexDirection: "row", alignItems: "flex-start", gap: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  questionText: { flex: 1, fontSize: 12, lineHeight: 18 },
  removeBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14, paddingVertical: 8,
  },
  removeBtnText: { fontSize: 11, fontWeight: "500" },

  // Empty / loading
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyTitle: { fontSize: 18, fontWeight: "800", textAlign: "center", marginBottom: 8 },
  emptySub:   { fontSize: 13, lineHeight: 20, textAlign: "center" },
});

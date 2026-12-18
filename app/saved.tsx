import React, { useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme, type FullThemeColors } from "../context/ThemeContext";
import {
  useSavedCarry, savedCarryOfKind, type SavedCarry, type SavedKind,
} from "../lib/carrySaved";
import { ShareCardImage, type ShareCardHandle } from "../components/ShareCardImage";
import { shareCardImage } from "../lib/shareImage";
import { statementCard, quoteCard } from "../lib/shareCard";
import { haptic } from "../lib/haptics";

/**
 * Saved — the things worth coming back to.
 *
 * Carry has had a bookmark for a while with nowhere for the bookmarks to go.
 * This is that place: the same words, the same labels, read back in the order
 * they were kept.
 *
 * ── It reads the store that already exists ──────────────────────────────────
 *
 * No new key and no new format. lib/carrySaved owns the map, migrates entries
 * written before PRACTICE became TIP, and is shared by every screen — so a
 * bookmark removed here empties on Carry without a relaunch.
 */

/**
 * The tabs, and the kind each one filters to. `null` is everything.
 *
 * Two kinds are saveable now — the Foundation's SPEAK LIFE affirmations and the
 * main screen's WORDS TO CARRY quotes — so there are two filters and an All.
 *
 * There is no Tips or Thoughts tab, and that is not an oversight: those kinds
 * are no longer produced anywhere in the app. Entries saved from the old Carry
 * rotation are still on people's devices, still readable, and still listed
 * under All — deleting somebody's saved words to tidy up a filter row would be
 * a far worse outcome than an All tab with three kinds in it.
 */
const FILTERS: { id: string; label: string; kind: SavedKind | null }[] = [
  { id: "all",        label: "All",        kind: null },
  { id: "speak_life", label: "Speak Life", kind: "speak_life" },
  { id: "quote",      label: "Quotes",     kind: "quote" },
];

export const SAVED_EMPTY_TITLE = "Nothing saved yet.";
export const SAVED_EMPTY_BODY =
  "Save a Speak Life reminder or quote to come back to it later.";

export default function SavedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { saved, loading, remove } = useSavedCarry();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [filter, setFilter] = useState<string>("all");
  const kind = FILTERS.find(f => f.id === filter)?.kind ?? null;
  const items = useMemo(() => savedCarryOfKind(saved, kind), [saved, kind]);

  // One off-screen renderer, pointed at whichever card is being shared. A
  // renderer per row would mount one SVG per saved item for no reason.
  const cardRef = useRef<ShareCardHandle>(null);
  const sharing = useRef(false);
  const [sharingItem, setSharingItem] = useState<SavedCarry | null>(null);

  const onShare = async (item: SavedCarry) => {
    if (sharing.current) return;
    sharing.current = true;
    haptic("light");
    setSharingItem(item);
    try {
      // Let the renderer commit with this item's words before exporting.
      await new Promise(r => setTimeout(r, 0));
      await shareCardImage({
        toPng: async () => (await cardRef.current?.toPng()) ?? null,
        spec: specFor(item),
        fallbackText: item.attribution
          ? `\u201C${item.text}\u201D\n\n\u2014 ${item.attribution}\n\nBecoming+`
          : item.text,
      });
    } finally {
      sharing.current = false;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Saved</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* ── Filters ───────────────────────────────────────────────────────
          Always shown, including when empty: the tabs are part of what the
          screen IS, and hiding them would make an empty Saved page look like
          a different screen from a full one. */}
      <View style={S.filters}>
        {FILTERS.map(f => {
          const on = f.id === filter;
          return (
            <Pressable
              key={f.id}
              onPress={() => { haptic("light"); setFilter(f.id); }}
              style={[S.filter, {
                backgroundColor: on ? colors.primary : "transparent",
                borderColor: on ? colors.primary : colors.border,
              }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={f.label}
            >
              <Text style={[S.filterText, { color: on ? colors.onPrimary : colors.mutedForeground }]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 48, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 && !loading ? (
          <View style={S.empty}>
            <Ionicons name="bookmark-outline" size={34} color={colors.mutedForeground} />
            <Text style={[S.emptyTitle, { color: colors.foreground }]}>{SAVED_EMPTY_TITLE}</Text>
            <Text style={[S.emptyBody, { color: colors.mutedForeground }]}>{SAVED_EMPTY_BODY}</Text>
          </View>
        ) : (
          items.map(item => (
            <View key={item.id}
              style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
              {/* The label the card carried when it was saved. */}
              <Text style={[S.kind, { color: colors.primaryText }]}>{item.label}</Text>
              <Text style={[S.text, { color: colors.foreground }]}>{item.text}</Text>

              <View style={S.meta}>
                <Text style={[S.metaText, { color: colors.mutedForeground }]}>
                  {savedMeta(item)}
                </Text>

                <View style={S.actions}>
                  <Pressable
                    onPress={() => onShare(item)}
                    hitSlop={10}
                    style={({ pressed }) => [S.action, pressed && { opacity: 0.55 }]}
                    accessibilityRole="button"
                    accessibilityLabel={shareLabel(item)}
                  >
                    <Ionicons name="share-outline" size={19} color={colors.mutedForeground} />
                  </Pressable>

                  {/* Filled, because everything here is saved. Tapping removes. */}
                  <Pressable
                    onPress={() => { haptic("light"); remove(item.id); }}
                    hitSlop={10}
                    style={({ pressed }) => [S.action, pressed && { opacity: 0.55 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove from Saved`}
                  >
                    <Ionicons name="bookmark" size={19} color={colors.primary} />
                  </Pressable>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Drawn off-screen purely so Share has something to export. */}
      {!!sharingItem && (
        <ShareCardImage ref={cardRef} spec={specFor(sharingItem)} />
      )}
    </View>
  );
}

/**
 * What the share button announces.
 *
 * `item.label` alone produced "Share this words to carry", which is the kind of
 * sentence a screen reader has to be listened to twice to parse.
 */
export function shareLabel(item: SavedCarry): string {
  if (item.kind === "quote") return "Share this quote";
  if (item.kind === "speak_life") return "Share this affirmation";
  return `Share this ${item.label.toLowerCase()}`;
}

/**
 * The card each saved thing shares as.
 *
 * A quote carries its speaker onto the image; everything else is a statement
 * under its own heading. Built from what was STORED, so an entry shares
 * correctly even if its content has since left the app.
 */
export function specFor(item: SavedCarry) {
  return item.kind === "quote" && item.attribution
    ? quoteCard(item.text, item.attribution)
    : statementCard(item.kind, item.text);
}

/**
 * The line under a saved thing: where it came from, and when.
 *
 * An affirmation's context is the identity it was carried for; a quote's is the
 * person who said it. Both are shown ahead of the date, because the date is the
 * least interesting thing about either.
 */
export function savedMeta(item: SavedCarry): string {
  const from = item.kind === "quote" ? item.attribution?.trim() : item.identity?.trim();
  const on = savedOn(item.savedAt);
  return from ? `${from} · ${on}` : on;
}

/** "12 August 2026" — the day it was kept, not the hour. */
export function savedOn(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
                  "August", "September", "October", "November", "December"];
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },

  filters: { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingVertical: 14 },
  filter: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  filterText: { fontSize: 13, fontWeight: "700" },

  card: { borderRadius: 16, borderWidth: 1, padding: 18, gap: 10 },
  kind: { fontSize: 10, fontWeight: "800", letterSpacing: 2 },
  text: { fontSize: 17, lineHeight: 26, fontWeight: "600", letterSpacing: -0.2 },
  meta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 },
  metaText: { fontSize: 12.5, flex: 1 },
  actions: { flexDirection: "row", gap: 4 },
  action: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },

  empty: { alignItems: "center", gap: 10, paddingTop: 72, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3 },
  emptyBody: { fontSize: 15, lineHeight: 23, textAlign: "center" },
});

import React, { useMemo, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView } from "react-native";
import { useRouter, usePathname, useGlobalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { useUser } from "../../context/UserContext";
import { DevScreenRow } from "./DevScreenRow";
import {
  DEV_ROUTES, DEV_ROUTE_CATEGORIES, resolveDevRouteState, matchesDevSearch, normalizeDevPath,
} from "../../utils/dev/devRoutes";
import { devNavigateTo, devGoHome, devGoBack, devCopyRoute } from "../../utils/dev/devNavigation";

// ─────────────────────────────────────────────────────────────────────────────
// "Go To Screen" — the dev Screen Picker (Phase 2).
//
// Lists ONLY real, registered routes (from utils/dev/devRoutes.ts). Search
// filters by name / path / category / aliases. Auth-gated routes disable
// themselves when there is no live session; param / live-data routes stay
// disabled with a reason. Reuses the existing router — no new nav container.
// ─────────────────────────────────────────────────────────────────────────────

export function DevScreenPicker({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const globalParams = useGlobalSearchParams();
  const { sessionActive } = useUser();

  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const isAuthenticated = sessionActive;

  // Current route → human name + whether params are present (values never shown).
  const currentPath = normalizeDevPath(pathname);
  const currentRoute = useMemo(
    () => DEV_ROUTES.find(r => normalizeDevPath(r.pathname) === currentPath),
    [currentPath],
  );
  const currentName = currentRoute?.displayName ?? "Unknown / nested screen";
  const currentRequiresAuth = currentRoute?.requiresAuthentication ?? null;
  const paramsPresent = Object.keys(globalParams ?? {}).length > 0;

  const filtered = useMemo(
    () => DEV_ROUTES.filter(r => matchesDevSearch(r, query)),
    [query],
  );

  const navigate = (pathnameTo: string) => {
    onClose();
    setTimeout(() => devNavigateTo(router, pathnameTo), 60);
  };

  const copyCurrent = async () => {
    const ok = await devCopyRoute(pathname || "/");
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.mutedForeground }]}>Go To Screen</Text>

      {/* Current route card */}
      <View style={[styles.currentCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.currentTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.currentLabel, { color: colors.mutedForeground }]}>Current screen</Text>
            <Text style={[styles.currentName, { color: colors.foreground }]} numberOfLines={1}>{currentName}</Text>
            <Text style={[styles.currentPath, { color: colors.mutedForeground }]} numberOfLines={1} ellipsizeMode="middle">
              {pathname || "/"}
            </Text>
          </View>
          <Pressable
            onPress={copyCurrent}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Copy current route"
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name={copied ? "checkmark" : "copy-outline"} size={16} color={colors.foreground} />
          </Pressable>
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.metaChip, { color: colors.mutedForeground, borderColor: colors.border }]}>
            {currentRequiresAuth === null ? "Auth: n/a" : currentRequiresAuth ? "Requires auth" : "Public"}
          </Text>
          <Text style={[styles.metaChip, { color: colors.mutedForeground, borderColor: colors.border }]}>
            {paramsPresent ? "Params: present" : "Params: none"}
          </Text>
        </View>
      </View>

      {/* Back / Home actions */}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => { onClose(); setTimeout(() => devGoBack(router), 60); }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="arrow-back" size={16} color={colors.foreground} />
          <Text style={[styles.actionText, { color: colors.foreground }]}>Go Back</Text>
        </Pressable>
        <Pressable
          onPress={() => { onClose(); setTimeout(() => devGoHome(router), 60); }}
          accessibilityRole="button"
          accessibilityLabel="Go home"
          style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="home-outline" size={16} color={colors.foreground} />
          <Text style={[styles.actionText, { color: colors.foreground }]}>Go Home</Text>
        </Pressable>
      </View>

      {/* Search */}
      <View style={[styles.searchWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={16} color={colors.mutedForeground} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search screens"
          placeholderTextColor={colors.mutedForeground}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.searchInput, { color: colors.foreground }]}
          accessibilityLabel="Search screens"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")} hitSlop={8} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>

      {/* Grouped list */}
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 12 }}>
        {filtered.length === 0 ? (
          <Text style={[styles.empty, { color: colors.mutedForeground }]}>No screens match “{query.trim()}”.</Text>
        ) : (
          DEV_ROUTE_CATEGORIES.map(category => {
            const rows = filtered.filter(r => r.category === category);
            if (rows.length === 0) return null;
            return (
              <View key={category} style={{ marginTop: 16 }}>
                <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>{category}</Text>
                <View style={{ gap: 8, marginTop: 8 }}>
                  {rows.map(route => {
                    const state = resolveDevRouteState(route, isAuthenticated);
                    return (
                      <DevScreenRow
                        key={`${route.category}:${route.displayName}`}
                        route={route}
                        openable={state.openable}
                        reason={state.reason}
                        onPress={() => navigate(route.pathname)}
                      />
                    );
                  })}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 12 },
  heading: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1, marginTop: 12 },

  currentCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 14, gap: 10 },
  currentTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  currentLabel: { fontSize: 10.5, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6 },
  currentName: { fontSize: 16, fontWeight: "800", marginTop: 3, letterSpacing: -0.2 },
  currentPath: { fontSize: 12, fontWeight: "500", marginTop: 2 },
  iconBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth },
  metaRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  metaChip: { fontSize: 11, fontWeight: "700", borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, overflow: "hidden" },

  actionsRow: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingVertical: 12, minHeight: 44 },
  actionText: { fontSize: 14, fontWeight: "700" },

  searchWrap: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 12, height: 44 },
  searchInput: { flex: 1, fontSize: 15, fontWeight: "500", paddingVertical: 0 },

  list: { flex: 1 },
  empty: { fontSize: 14, fontWeight: "600", textAlign: "center", marginTop: 28 },
  groupLabel: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1 },
});

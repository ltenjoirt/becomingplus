import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput, Modal,
  useWindowDimensions, KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useGrowthWheel } from "../context/GrowthWheelContext";
import { SpinWheel, SpinWheelHandle } from "../components/SpinWheel";
import { faithEnabled } from "../constants/onboardingContent";
import {
  spin, visibleCategories, categoryById, filterActivities, canSpin,
  activeFilterCount, clearFilters, toggleFilter, isSaved,
  timeLabel, costLabel, locationLabel, energyLabel,
  type WheelActivity, type WheelCategoryId, type WheelFilters, type WheelEntry,
} from "../lib/growthWheel";
import {
  NO_FILTERS, WHEEL_TAGLINE, WHEEL_SPIN_CTA,
  WHEEL_REFLECTION_PROMPT, WHEEL_REFLECTION_MAX,
  TIME_OPTIONS, COST_OPTIONS, LOCATION_OPTIONS, ENERGY_OPTIONS,
} from "../constants/growthWheelContent";
import { WHEEL_ADD_CTA } from "../constants/singleSeasonContent";

// ─────────────────────────────────────────────────────────────────────────────
// Growth Wheel.
//
// The solo descendant of the Us+ Date Night Wheel. Same gesture — spin, get
// handed something, go do it — pointed at one person's own life rather than at
// an evening for two.
//
// The wheel decides WHERE to land before it starts moving (lib/growthWheel), so
// the segment under the pointer is always the category the result actually came
// from. It only lands on categories that still have something matching the
// active filters.
//
// No AI, no recommendations, no scoring. A filtered random draw, and nothing
// about this screen waits on another person.
// ─────────────────────────────────────────────────────────────────────────────

export default function GrowthWheelScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const { user } = useUser();
  const { width } = useWindowDimensions();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const {
    saved, completed, recentIds, lastCategory,
    noteSpun, saveForLater, unsave, markCompleted,
  } = useGrowthWheel();

  const faithOn = faithEnabled(user?.faithPreference);

  const [filters, setFilters]   = useState<WheelFilters>(NO_FILTERS);
  const [showFilters, setShowF] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult]     = useState<WheelActivity | null>(null);
  const [landedCat, setLanded]  = useState<WheelCategoryId | null>(null);
  const [reflectFor, setReflectFor] = useState<WheelActivity | null>(null);
  const [reflection, setReflection] = useState("");
  // The entry just completed — offered as a memory before the modal closes.
  const [justDone, setJustDone] = useState<WheelEntry | null>(null);

  const wheelRef = useRef<SpinWheelHandle>(null);

  const categories = useMemo(() => visibleCategories(faithOn), [faithOn]);
  const segments = useMemo(
    () => categories.map(c => ({ id: c.id, color: c.color, icon: c.icon })),
    [categories],
  );

  const matchCount = useMemo(() => filterActivities(filters, faithOn).length, [filters, faithOn]);
  const spinnable  = canSpin(filters, faithOn);
  const filterCount = activeFilterCount(filters);

  const WHEEL_SIZE = Math.round(Math.min(width - 48, 340));

  const doSpin = useCallback(async () => {
    if (spinning || !spinnable) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    // Decide first, animate second — the pointer can never disagree with what
    // gets shown, because the outcome is already fixed before anything moves.
    const outcome = spin(filters, faithOn, recentIds, lastCategory);
    if (!outcome) return;

    setSpinning(true);
    setResult(null);
    setLanded(null);

    const idx = categories.findIndex(c => c.id === outcome.category);
    await wheelRef.current?.spinTo(idx >= 0 ? idx : 0);

    setSpinning(false);
    setLanded(outcome.category);
    setResult(outcome.activity);
    noteSpun(outcome.activity);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [spinning, spinnable, filters, faithOn, recentIds, lastCategory, categories, noteSpun]);

  const onSaveToggle = useCallback(async (a: WheelActivity) => {
    Haptics.selectionAsync().catch(() => {});
    if (isSaved(saved, a.id)) await unsave(a);
    else await saveForLater(a);
  }, [saved, unsave, saveForLater]);

  const onDoIt = useCallback((a: WheelActivity) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setReflection("");
    setReflectFor(a);
  }, []);

  const finishReflection = useCallback(async (withText: boolean) => {
    const a = reflectFor;
    if (!a) return;
    setReflectFor(null);
    const entry = await markCompleted(a, withText ? reflection : undefined);
    setReflection("");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    // Completing is already saved at this point. The memory offer is a second,
    // entirely optional step — declining it loses nothing.
    setJustDone(entry);
  }, [reflectFor, reflection, markCompleted]);

  const addToSeason = useCallback(() => {
    const entry = justDone;
    setJustDone(null);
    if (entry) router.push({ pathname: "/memory-edit", params: { wheelId: entry.id } } as any);
  }, [justDone, router]);

  const landed = landedCat ? categoryById(landedCat) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        {/* Header */}
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={S.iconBtn}>
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Growth Wheel</Text>
          <Pressable onPress={() => setShowF(true)} hitSlop={12} style={S.iconBtn}>
            <Ionicons name="options-outline" size={23} color={filterCount ? colors.primary : colors.foreground} />
            {filterCount > 0 && (
              <View style={[S.filterDot, { backgroundColor: colors.primary }]}>
                <Text style={S.filterDotText}>{filterCount}</Text>
              </View>
            )}
          </Pressable>
        </View>

        <Text style={S.tagline}>{WHEEL_TAGLINE}</Text>

        {/* Wheel */}
        <View style={{ paddingTop: 18, paddingBottom: 6 }}>
          <SpinWheel
            ref={wheelRef}
            segments={segments}
            size={WHEEL_SIZE}
            darkMode={darkMode}
            primary={colors.primary}
            spinning={spinning}
            landedIcon={landed?.icon ?? null}
          />
        </View>

        {/* Landed category chip */}
        {landed && !spinning && (
          <View style={S.landedWrap}>
            <View style={[S.landedChip, { backgroundColor: landed.color + "18", borderColor: landed.color + "40" }]}>
              <Ionicons name={landed.icon as any} size={15} color={landed.color} />
              <Text style={[S.landedText, { color: landed.color }]}>{landed.label}</Text>
            </View>
          </View>
        )}

        {/* Result */}
        {result && !spinning && (
          <View style={S.resultWrap}>
            <View style={[S.resultCard, { borderColor: (landed?.color ?? colors.primary) + "33" }]}>
              <Text style={S.resultTitle}>{result.title}</Text>
              <Text style={S.resultDetail}>{result.detail}</Text>

              <View style={S.metaRow}>
                <Meta S={S} colors={colors} icon="time-outline"     label={timeLabel(result.time)} />
                <Meta S={S} colors={colors} icon="pricetag-outline" label={costLabel(result.cost)} />
                <Meta S={S} colors={colors} icon="location-outline" label={locationLabel(result.location)} />
                <Meta S={S} colors={colors} icon="battery-half-outline" label={energyLabel(result.energy)} />
              </View>

              <Pressable onPress={() => onDoIt(result)} style={({ pressed }) => [S.primaryBtn, { opacity: pressed ? 0.9 : 1 }]}>
                <LinearGradient
                  colors={colors.gradient}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={S.primaryBtnGrad}
                >
                  <Ionicons name="checkmark-circle" size={19} color="#fff" />
                  <Text style={S.primaryBtnText}>DO IT</Text>
                </LinearGradient>
              </Pressable>

              <View style={S.secondaryRow}>
                <Pressable onPress={doSpin} style={({ pressed }) => [S.secondaryBtn, { opacity: pressed ? 0.8 : 1 }]}>
                  <Ionicons name="refresh" size={17} color={colors.foreground} />
                  <Text style={S.secondaryText}>Spin again</Text>
                </Pressable>
                <Pressable onPress={() => onSaveToggle(result)} style={({ pressed }) => [S.secondaryBtn, { opacity: pressed ? 0.8 : 1 }]}>
                  <Ionicons
                    name={isSaved(saved, result.id) ? "bookmark" : "bookmark-outline"}
                    size={17}
                    color={isSaved(saved, result.id) ? colors.primary : colors.foreground}
                  />
                  <Text style={[S.secondaryText, isSaved(saved, result.id) && { color: colors.primary }]}>
                    {isSaved(saved, result.id) ? "Saved" : "Save for later"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}

        {/* Spin CTA — hidden once a result is showing (Spin again takes over) */}
        {!result && (
          <View style={S.spinWrap}>
            <Pressable
              onPress={doSpin}
              disabled={spinning || !spinnable}
              style={({ pressed }) => [S.primaryBtn, { opacity: pressed || spinning || !spinnable ? 0.7 : 1 }]}
            >
              <LinearGradient
                colors={colors.gradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={S.primaryBtnGrad}
              >
                <Ionicons name={spinning ? "sync" : "flash"} size={19} color="#fff" />
                <Text style={S.primaryBtnText}>{spinning ? "SPINNING…" : WHEEL_SPIN_CTA}</Text>
              </LinearGradient>
            </Pressable>

            {!spinnable && (
              <Text style={S.emptyFilters}>
                Nothing matches those filters. Loosen one to spin.
              </Text>
            )}
            {spinnable && filterCount > 0 && (
              <Pressable onPress={() => setFilters(clearFilters())} hitSlop={8}>
                <Text style={S.filterSummary}>
                  {matchCount} activities match · tap to clear filters
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Saved for later */}
        {saved.length > 0 && (
          <View style={S.section}>
            <Text style={S.sectionTitle}>Saved for later</Text>
            {saved.slice(0, 6).map(e => {
              const cat = categoryById(e.category);
              return (
                <View key={e.id} style={S.savedRow}>
                  <View style={[S.savedDot, { backgroundColor: cat?.color ?? colors.primary }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={S.savedTitle} numberOfLines={2}>{e.title}</Text>
                    <Text style={S.savedMeta}>{cat?.label} · {timeLabel(e.time)} · {costLabel(e.cost)}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Completed count — the seed of a future Memories timeline */}
        {completed.length > 0 && (
          <View style={S.section}>
            <View style={S.doneStrip}>
              <Ionicons name="trophy-outline" size={18} color={colors.gold} />
              <Text style={S.doneStripText}>
                {completed.length} {completed.length === 1 ? "thing" : "things"} you've actually gone and done
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ── Filters ────────────────────────────────────────────────────────── */}
      <Modal visible={showFilters} animationType="slide" transparent onRequestClose={() => setShowF(false)}>
        <View style={S.modalBackdrop}>
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.sheetHeader}>
              <Text style={S.sheetTitle}>Filters</Text>
              <Pressable onPress={() => setShowF(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <FilterAxis
                S={S} colors={colors} title="Time"
                options={TIME_OPTIONS} selected={filters.time}
                onToggle={id => setFilters(f => toggleFilter(f, "time", id as any))}
              />
              <FilterAxis
                S={S} colors={colors} title="Cost"
                options={COST_OPTIONS} selected={filters.cost}
                onToggle={id => setFilters(f => toggleFilter(f, "cost", id as any))}
              />
              <FilterAxis
                S={S} colors={colors} title="Where"
                options={LOCATION_OPTIONS} selected={filters.location}
                onToggle={id => setFilters(f => toggleFilter(f, "location", id as any))}
              />
              <FilterAxis
                S={S} colors={colors} title="Energy"
                options={ENERGY_OPTIONS} selected={filters.energy}
                onToggle={id => setFilters(f => toggleFilter(f, "energy", id as any))}
              />
            </ScrollView>

            <View style={S.sheetFooter}>
              <Pressable onPress={() => setFilters(clearFilters())} style={S.clearBtn}>
                <Text style={S.clearText}>Clear all</Text>
              </Pressable>
              <Pressable onPress={() => setShowF(false)} style={{ flex: 1 }}>
                <LinearGradient
                  colors={colors.gradient}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={S.primaryBtnGrad}
                >
                  <Text style={S.primaryBtnText}>
                    {matchCount > 0 ? `SHOW ${matchCount}` : "NOTHING MATCHES"}
                  </Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Completion + optional reflection ───────────────────────────────── */}
      <Modal visible={!!reflectFor} animationType="fade" transparent onRequestClose={() => setReflectFor(null)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={S.modalBackdropCenter}
        >
          <View style={S.reflectCard}>
            <Ionicons name="checkmark-circle" size={40} color={colors.primary} style={{ alignSelf: "center" }} />
            <Text style={S.reflectDone}>Done.</Text>
            <Text style={S.reflectSub} numberOfLines={2}>{reflectFor?.title}</Text>

            <Text style={S.reflectPrompt}>{WHEEL_REFLECTION_PROMPT}</Text>
            <TextInput
              value={reflection}
              onChangeText={t => setReflection(t.slice(0, WHEEL_REFLECTION_MAX))}
              placeholder="Optional — a line for your own memory."
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={S.reflectInput}
            />

            <Pressable onPress={() => finishReflection(true)} style={S.primaryBtn}>
              <LinearGradient
                colors={colors.gradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={S.primaryBtnGrad}
              >
                <Text style={S.primaryBtnText}>SAVE IT</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => finishReflection(false)} hitSlop={8} style={{ marginTop: 12 }}>
              <Text style={S.skipText}>Skip</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Optional: keep it in My Single Season ──────────────────────────── */}
      <Modal visible={!!justDone} animationType="fade" transparent onRequestClose={() => setJustDone(null)}>
        <View style={S.modalBackdropCenter}>
          <View style={S.reflectCard}>
            <Ionicons name="images-outline" size={38} color={colors.primary} style={{ alignSelf: "center" }} />
            <Text style={S.reflectDone}>Worth remembering?</Text>
            <Text style={S.reflectSub} numberOfLines={2}>{justDone?.title}</Text>

            <Pressable onPress={addToSeason} style={S.primaryBtn}>
              <LinearGradient
                colors={colors.gradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={S.primaryBtnGrad}
              >
                <Text style={S.primaryBtnText}>{WHEEL_ADD_CTA}</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => setJustDone(null)} hitSlop={8} style={{ marginTop: 12 }}>
              <Text style={S.skipText}>Not this one</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Small pieces ─────────────────────────────────────────────────────────────

function Meta({ S, colors, icon, label }: { S: any; colors: FullThemeColors; icon: string; label: string }) {
  if (!label) return null;
  return (
    <View style={S.metaChip}>
      <Ionicons name={icon as any} size={13} color={colors.mutedForeground} />
      <Text style={S.metaText}>{label}</Text>
    </View>
  );
}

function FilterAxis({
  S, colors, title, options, selected, onToggle,
}: {
  S: any; colors: FullThemeColors; title: string;
  options: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <View style={{ marginBottom: 22 }}>
      <Text style={S.axisTitle}>{title}</Text>
      <View style={S.axisRow}>
        {options.map(o => {
          const on = selected.includes(o.id);
          return (
            <Pressable
              key={o.id}
              onPress={() => onToggle(o.id)}
              style={[S.pill, on && { backgroundColor: colors.primary + "18", borderColor: colors.primary }]}
            >
              <Text style={[S.pillText, on && { color: colors.primary, fontWeight: "800" }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 4,
  },
  iconBtn:     { padding: 6 },
  headerTitle: { fontSize: 19, fontWeight: "800", color: c.foreground },
  filterDot: {
    position: "absolute", top: 0, right: 0, minWidth: 16, height: 16, borderRadius: 8,
    alignItems: "center", justifyContent: "center", paddingHorizontal: 4,
  },
  filterDotText: { fontSize: 10, fontWeight: "800", color: "#fff" },

  tagline: {
    fontSize: 15, color: c.mutedForeground, textAlign: "center",
    paddingHorizontal: 40, marginTop: 6, lineHeight: 21,
  },

  landedWrap: { alignItems: "center", marginTop: 12 },
  landedChip: {
    flexDirection: "row", alignItems: "center", gap: 7,
    paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20, borderWidth: 1,
  },
  landedText: { fontSize: 14, fontWeight: "700" },

  resultWrap: { paddingHorizontal: 20, marginTop: 16 },
  resultCard: {
    backgroundColor: c.card, borderRadius: 22, borderWidth: 1.5, padding: 20,
    shadowColor: c.homeCardShadow, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1, shadowRadius: 16, elevation: 4,
  },
  resultTitle:  { fontSize: 21, fontWeight: "800", color: c.foreground, lineHeight: 27 },
  resultDetail: { fontSize: 15, color: c.mutedForeground, lineHeight: 22, marginTop: 8 },

  metaRow:  { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16, marginBottom: 18 },
  metaChip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: c.surface, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
  },
  metaText: { fontSize: 12, fontWeight: "600", color: c.mutedForeground },

  spinWrap:     { paddingHorizontal: 20, marginTop: 22, gap: 12 },
  primaryBtn:   { borderRadius: 20, overflow: "hidden" },
  primaryBtnGrad: {
    paddingVertical: 17, alignItems: "center", justifyContent: "center",
    flexDirection: "row", gap: 9, borderRadius: 20,
  },
  primaryBtnText: { fontSize: 16, fontWeight: "800", color: "#fff", letterSpacing: 0.4 },

  secondaryRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  secondaryBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
    paddingVertical: 13, borderRadius: 16, backgroundColor: c.surface,
    borderWidth: 1, borderColor: c.border,
  },
  secondaryText: { fontSize: 14, fontWeight: "700", color: c.foreground },

  emptyFilters:  { fontSize: 13, color: c.mutedForeground, textAlign: "center" },
  filterSummary: { fontSize: 13, color: c.mutedForeground, textAlign: "center" },

  section:      { paddingHorizontal: 20, marginTop: 30 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: c.foreground, marginBottom: 12 },
  savedRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: c.card, borderRadius: 16, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: c.border,
  },
  savedDot:   { width: 9, height: 9, borderRadius: 5 },
  savedTitle: { fontSize: 15, fontWeight: "700", color: c.foreground },
  savedMeta:  { fontSize: 12, color: c.mutedForeground, marginTop: 3 },

  doneStrip: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: c.goldTint, borderRadius: 16, padding: 14,
  },
  doneStripText: { fontSize: 14, fontWeight: "600", color: c.foreground, flex: 1 },

  // Sheets
  modalBackdrop:       { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  modalBackdropCenter: { flex: 1, backgroundColor: "#00000088", justifyContent: "center", paddingHorizontal: 24 },
  sheet: {
    backgroundColor: c.background, borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 20, paddingTop: 18, maxHeight: "84%",
  },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  sheetTitle:  { fontSize: 20, fontWeight: "800", color: c.foreground },
  sheetFooter: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 12 },
  clearBtn: {
    paddingHorizontal: 18, paddingVertical: 17, borderRadius: 20,
    backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
  },
  clearText: { fontSize: 14, fontWeight: "700", color: c.foreground },

  axisTitle: { fontSize: 14, fontWeight: "800", color: c.foreground, marginBottom: 10 },
  axisRow:   { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14,
    backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.border,
  },
  pillText: { fontSize: 14, fontWeight: "600", color: c.foreground },

  reflectCard:   { backgroundColor: c.card, borderRadius: 24, padding: 24 },
  reflectDone:   { fontSize: 24, fontWeight: "800", color: c.foreground, textAlign: "center", marginTop: 10 },
  reflectSub:    { fontSize: 15, color: c.mutedForeground, textAlign: "center", marginTop: 4, marginBottom: 18 },
  reflectPrompt: { fontSize: 15, fontWeight: "700", color: c.foreground, marginBottom: 8 },
  reflectInput: {
    minHeight: 90, borderRadius: 16, backgroundColor: c.surface, padding: 14,
    fontSize: 15, color: c.foreground, textAlignVertical: "top", marginBottom: 18,
    borderWidth: 1, borderColor: c.border,
  },
  skipText: { fontSize: 14, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },
});

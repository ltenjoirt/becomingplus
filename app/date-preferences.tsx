import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  Modal, KeyboardAvoidingView, Platform, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useDatePreferences } from "../context/DatePreferencesContext";
import { ThemeColors } from "../constants/Themes";
import {
  FavoriteRestaurant, PriceLevel, ActivityCategory,
  ACTIVITY_CATEGORY_ORDER, CATEGORY_ICON, activitiesByCategory,
  labelForActivity, MAX_RESTAURANTS, MAX_ACTIVITIES,
  BUDGET_OPTIONS, LENGTH_OPTIONS, TIME_OPTIONS, ENERGY_OPTIONS, KIDS_OPTIONS, STYLE_OPTIONS,
} from "../constants/dateActivities";
import {
  generateRecommendationList, todayEpochDay, currentSeason,
} from "../lib/dateRecommendation";

const NON_FAITH = ["none", "prefer-not-to-say"];
const PRICES: PriceLevel[] = ["$", "$$", "$$$"];

export default function DatePreferencesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useUser();
  const {
    datePreferences: prefs, updateDatePreferences,
    addRestaurant, updateRestaurant, removeRestaurant, moveRestaurant,
    toggleActivity, addCustomActivity, removeActivity,
  } = useDatePreferences();

  const faith  = !!user?.faithPreference && !NON_FAITH.includes(user.faithPreference);
  const season = currentSeason();
  const epochDay = todayEpochDay();

  // ── Live preview recommendation ────────────────────────────────────────────
  const recoList = useMemo(
    () => generateRecommendationList({ prefs, epochDay, faith, season }),
    [prefs, epochDay, faith, season],
  );
  const [previewIdx, setPreviewIdx] = useState(0);
  const reco = recoList.length ? recoList[previewIdx % recoList.length] : null;

  // ── Restaurant add/edit sheet ──────────────────────────────────────────────
  const restaurants = prefs.restaurants ?? [];
  const [rSearch, setRSearch] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing]     = useState<FavoriteRestaurant | null>(null);
  const [fName, setFName]       = useState("");
  const [fCuisine, setFCuisine] = useState("");
  const [fMeal, setFMeal]       = useState("");
  const [fPrice, setFPrice]     = useState<PriceLevel | undefined>(undefined);

  const openAdd = () => {
    if (restaurants.length >= MAX_RESTAURANTS) {
      Alert.alert("That's a full list", `You can save up to ${MAX_RESTAURANTS} favorite restaurants.`);
      return;
    }
    setEditing(null); setFName(""); setFCuisine(""); setFMeal(""); setFPrice(undefined); setSheetOpen(true);
  };
  const openEdit = (r: FavoriteRestaurant) => {
    setEditing(r); setFName(r.name); setFCuisine(r.cuisine ?? ""); setFMeal(r.meal ?? ""); setFPrice(r.price); setSheetOpen(true);
  };
  const saveSheet = async () => {
    if (!fName.trim()) return;
    if (editing) await updateRestaurant(editing.id, { name: fName, cuisine: fCuisine, meal: fMeal, price: fPrice });
    else         await addRestaurant({ name: fName, cuisine: fCuisine, meal: fMeal, price: fPrice });
    setSheetOpen(false);
  };

  const searching = rSearch.trim().length > 0;
  const filteredRestaurants = searching
    ? restaurants.filter(r =>
        (r.name + " " + (r.cuisine ?? "") + " " + (r.meal ?? "")).toLowerCase().includes(rSearch.trim().toLowerCase()))
    : restaurants;

  // ── Activities ─────────────────────────────────────────────────────────────
  const activities = prefs.activities ?? [];
  const activitySet = useMemo(() => new Set(activities), [activities]);
  const customActivities = activities.filter(a => a.startsWith("custom:"));
  const [aSearch, setASearch]   = useState("");
  const [customAct, setCustomAct] = useState("");
  const aq = aSearch.trim().toLowerCase();

  const addCustom = async () => {
    if (!customAct.trim()) return;
    if (activities.length >= MAX_ACTIVITIES) {
      Alert.alert("That's a full list", `You can save up to ${MAX_ACTIVITIES} activities.`);
      return;
    }
    await addCustomActivity(customAct);
    setCustomAct("");
  };

  // ── Small render helpers ───────────────────────────────────────────────────
  const OptionRow = <T extends string>(
    label: string, options: { id: T; label: string }[], value: T | undefined,
    onPick: (v: T | undefined) => void,
  ) => (
    <View style={S.optionBlock}>
      <Text style={S.optionLabel}>{label}</Text>
      <View style={S.chipWrap}>
        {options.map(o => {
          const on = value === o.id;
          return (
            <Pressable key={o.id} style={[S.chip, on && S.chipOn]} onPress={() => onPick(on ? undefined : o.id)}>
              <Text style={[S.chipText, on && S.chipTextOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={[S.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 12 }]}>
        <Pressable style={S.headerBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Date Preferences</Text>
        <View style={S.headerBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.content} keyboardShouldPersistTaps="handled">
        {/* ── Preview recommendation ─────────────────────────────────────────── */}
        <View style={S.previewCard}>
          <View style={S.previewHead}>
            <LinearGradient colors={[colors.primary, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.previewChip}>
              <Ionicons name="sparkles" size={12} color="#fff" />
              <Text style={S.previewChipText}>Tonight's Idea for You</Text>
            </LinearGradient>
            <Pressable style={S.refreshBtn} onPress={() => setPreviewIdx(i => i + 1)} hitSlop={8}>
              <Ionicons name="refresh" size={18} color={colors.primary} />
            </Pressable>
          </View>

          {reco ? (
            <>
              <Text style={S.previewTitle}>{reco.title}</Text>
              <View style={S.metaRow}>
                <View style={S.metaPill}><Ionicons name="cash-outline" size={12} color={colors.mutedForeground} /><Text style={S.metaText}>{reco.cost}</Text></View>
                <View style={S.metaPill}><Ionicons name="time-outline" size={12} color={colors.mutedForeground} /><Text style={S.metaText}>{reco.time}</Text></View>
                <View style={S.metaPill}><Ionicons name={reco.setting === "home" ? "home-outline" : "walk-outline"} size={12} color={colors.mutedForeground} /><Text style={S.metaText}>{reco.setting === "home" ? "At Home" : "Going Out"}</Text></View>
              </View>
              <Text style={S.previewDesc}>{reco.description}</Text>
              <View style={S.whyRow}>
                <Ionicons name="heart" size={12} color={colors.primary} />
                <Text style={S.whyText}>{reco.why}</Text>
              </View>
            </>
          ) : (
            <Text style={S.previewEmpty}>
              Add a few favorite restaurants and activities below, and we'll craft date ideas made just for you.
            </Text>
          )}
        </View>

        {/* ── Favorite Restaurants ───────────────────────────────────────────── */}
        <View style={S.sectionHead}>
          <Text style={S.sectionTitle}>Favorite Restaurants</Text>
          <Text style={S.sectionCount}>{restaurants.length}/{MAX_RESTAURANTS}</Text>
        </View>
        <Text style={S.sectionSub}>Your go-to spots. We'll suggest them on nights you'd rather not cook.</Text>

        {restaurants.length > 3 && (
          <View style={S.searchBox}>
            <Ionicons name="search" size={16} color={colors.mutedForeground} />
            <TextInput
              style={S.searchInput} value={rSearch} onChangeText={setRSearch}
              placeholder="Search your restaurants" placeholderTextColor={colors.mutedForeground}
            />
          </View>
        )}

        {filteredRestaurants.map((r, i) => (
          <View key={r.id} style={S.rowCard}>
            <Pressable style={S.rowMain} onPress={() => openEdit(r)}>
              <Text style={S.rowTitle} numberOfLines={1}>{r.name}</Text>
              <View style={S.rowMetaRow}>
                {r.cuisine ? <Text style={S.rowMeta}>{r.cuisine}</Text> : null}
                {r.meal ? <Text style={S.rowMeta} numberOfLines={1}>· {r.meal}</Text> : null}
                {r.price ? <View style={S.pricePill}><Text style={S.pricePillText}>{r.price}</Text></View> : null}
              </View>
            </Pressable>
            {!searching && (
              <View style={S.rowActions}>
                <Pressable disabled={i === 0} style={S.iconBtn} onPress={() => moveRestaurant(r.id, -1)} hitSlop={6}>
                  <Ionicons name="chevron-up" size={18} color={i === 0 ? colors.border : colors.mutedForeground} />
                </Pressable>
                <Pressable disabled={i === restaurants.length - 1} style={S.iconBtn} onPress={() => moveRestaurant(r.id, 1)} hitSlop={6}>
                  <Ionicons name="chevron-down" size={18} color={i === restaurants.length - 1 ? colors.border : colors.mutedForeground} />
                </Pressable>
              </View>
            )}
            <Pressable style={S.iconBtn} onPress={() => removeRestaurant(r.id)} hitSlop={6}>
              <Ionicons name="close-circle" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
        ))}

        <Pressable style={S.addRow} onPress={openAdd}>
          <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
          <Text style={S.addRowText}>Add a restaurant</Text>
        </Pressable>

        {/* ── Favorite Activities ────────────────────────────────────────────── */}
        <View style={[S.sectionHead, { marginTop: 26 }]}>
          <Text style={S.sectionTitle}>Favorite Activities</Text>
          <Text style={S.sectionCount}>{activities.length}/{MAX_ACTIVITIES}</Text>
        </View>
        <Text style={S.sectionSub}>Tap the things you both enjoy. The more you pick, the better your ideas.</Text>

        <View style={S.searchBox}>
          <Ionicons name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={S.searchInput} value={aSearch} onChangeText={setASearch}
            placeholder="Search activities" placeholderTextColor={colors.mutedForeground}
          />
        </View>

        {ACTIVITY_CATEGORY_ORDER.map(cat => {
          const items = activitiesByCategory(cat as ActivityCategory)
            .filter(a => !aq || a.label.toLowerCase().includes(aq));
          if (items.length === 0) return null;
          return (
            <View key={cat} style={S.catBlock}>
              <View style={S.catHead}>
                <Ionicons name={CATEGORY_ICON[cat as ActivityCategory] as any} size={14} color={colors.mutedForeground} />
                <Text style={S.catName}>{cat}</Text>
              </View>
              <View style={S.chipWrap}>
                {items.map(a => {
                  const on = activitySet.has(a.id);
                  return (
                    <Pressable key={a.id} style={[S.chip, on && S.chipOn]} onPress={() => toggleActivity(a.id)}>
                      {on && <Ionicons name="checkmark" size={13} color={colors.primary} style={{ marginRight: 4 }} />}
                      <Text style={[S.chipText, on && S.chipTextOn]}>{a.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}

        {/* Custom activities */}
        <View style={S.catBlock}>
          <View style={S.catHead}>
            <Ionicons name="add-outline" size={14} color={colors.mutedForeground} />
            <Text style={S.catName}>Add your own</Text>
          </View>
          {customActivities.length > 0 && (
            <View style={[S.chipWrap, { marginBottom: 10 }]}>
              {customActivities.map(a => (
                <Pressable key={a} style={[S.chip, S.chipOn]} onPress={() => removeActivity(a)}>
                  <Text style={[S.chipText, S.chipTextOn]}>{labelForActivity(a)}</Text>
                  <Ionicons name="close" size={13} color={colors.primary} style={{ marginLeft: 4 }} />
                </Pressable>
              ))}
            </View>
          )}
          <View style={S.customRow}>
            <TextInput
              style={S.customInput} value={customAct} onChangeText={setCustomAct}
              placeholder="e.g. Pottery class" placeholderTextColor={colors.mutedForeground}
              returnKeyType="done" onSubmitEditing={addCustom}
            />
            <Pressable style={S.customAddBtn} onPress={addCustom}>
              <Text style={S.customAddText}>Add</Text>
            </Pressable>
          </View>
        </View>

        {/* ── Preferences ────────────────────────────────────────────────────── */}
        <View style={[S.sectionHead, { marginTop: 26 }]}>
          <Text style={S.sectionTitle}>Your Vibe</Text>
        </View>
        <Text style={S.sectionSub}>Optional — these fine-tune what we recommend.</Text>

        {OptionRow("Typical budget", BUDGET_OPTIONS, prefs.budget, v => updateDatePreferences({ budget: v }))}
        {OptionRow("Preferred date length", LENGTH_OPTIONS, prefs.dateLength, v => updateDatePreferences({ dateLength: v }))}
        {OptionRow("Preferred time", TIME_OPTIONS, prefs.time, v => updateDatePreferences({ time: v }))}
        {OptionRow("Energy level", ENERGY_OPTIONS, prefs.energy, v => updateDatePreferences({ energy: v }))}
        {OptionRow("Kids", KIDS_OPTIONS, prefs.kids, v => updateDatePreferences({ kids: v }))}
        {OptionRow("Preferred style", STYLE_OPTIONS, prefs.style, v => updateDatePreferences({ style: v }))}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Add / edit restaurant sheet ─────────────────────────────────────── */}
      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={S.overlay} onPress={() => setSheetOpen(false)} />
          <View style={[S.sheet, { backgroundColor: colors.card }]}>
            <View style={[S.sheetHandle, { backgroundColor: colors.border }]} />
            <Text style={[S.sheetTitle, { color: colors.foreground }]}>{editing ? "Edit Restaurant" : "Add Restaurant"}</Text>

            <Text style={S.fieldLabel}>Name</Text>
            <TextInput style={S.sheetInput} value={fName} onChangeText={setFName} placeholder="Texas Roadhouse" placeholderTextColor={colors.mutedForeground} autoFocus />

            <Text style={S.fieldLabel}>Cuisine (optional)</Text>
            <TextInput style={S.sheetInput} value={fCuisine} onChangeText={setFCuisine} placeholder="Steakhouse" placeholderTextColor={colors.mutedForeground} />

            <Text style={S.fieldLabel}>Favorite meal (optional)</Text>
            <TextInput style={S.sheetInput} value={fMeal} onChangeText={setFMeal} placeholder="Ribs & rolls" placeholderTextColor={colors.mutedForeground} />

            <Text style={S.fieldLabel}>Price</Text>
            <View style={S.chipWrap}>
              {PRICES.map(p => {
                const on = fPrice === p;
                return (
                  <Pressable key={p} style={[S.chip, on && S.chipOn]} onPress={() => setFPrice(on ? undefined : p)}>
                    <Text style={[S.chipText, on && S.chipTextOn]}>{p}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={S.sheetActions}>
              <Pressable style={[S.cancelBtn, { borderColor: colors.border }]} onPress={() => setSheetOpen(false)}>
                <Text style={{ color: colors.foreground, fontWeight: "700" }}>Cancel</Text>
              </Pressable>
              <Pressable style={[S.saveBtn, !fName.trim() && { opacity: 0.5 }]} onPress={saveSheet} disabled={!fName.trim()}>
                <LinearGradient colors={[colors.primary, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.saveGrad}>
                  <Text style={S.saveText}>{editing ? "Save" : "Add"}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  container:   { flex: 1 },
  header:      { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "40" },
  headerTitle: { fontSize: 20, fontWeight: "800", flex: 1, textAlign: "center" },
  headerBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  content:     { padding: 20, paddingBottom: 60 },

  // Preview
  previewCard:  { borderRadius: 22, padding: 18, backgroundColor: c.card, borderWidth: 1, borderColor: c.primary + "33", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3, gap: 10 },
  previewHead:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  previewChip:  { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999 },
  previewChipText: { fontSize: 11, fontWeight: "800", color: "#fff", letterSpacing: 0.2 },
  refreshBtn:   { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: c.primary + "12" },
  previewTitle: { fontSize: 18, fontWeight: "800", color: c.foreground },
  previewDesc:  { fontSize: 14, lineHeight: 21, color: c.foreground },
  previewEmpty: { fontSize: 14, lineHeight: 21, color: c.mutedForeground },
  metaRow:      { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  metaPill:     { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: c.surface, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
  metaText:     { fontSize: 11, fontWeight: "700", color: c.mutedForeground },
  whyRow:       { flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: 2 },
  whyText:      { flex: 1, fontSize: 12.5, fontStyle: "italic", color: c.mutedForeground, lineHeight: 18 },

  // Sections
  sectionHead:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 28, marginBottom: 2 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },
  sectionCount: { fontSize: 13, fontWeight: "700", color: c.mutedForeground },
  sectionSub:   { fontSize: 12.5, color: c.mutedForeground, lineHeight: 18, marginBottom: 12 },

  searchBox:    { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10 },
  searchInput:  { flex: 1, fontSize: 14, color: c.foreground, padding: 0 },

  // Restaurant rows
  rowCard:      { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.card, borderRadius: 14, borderWidth: 1, borderColor: c.border + "50", paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8 },
  rowMain:      { flex: 1, gap: 3 },
  rowTitle:     { fontSize: 15, fontWeight: "700", color: c.foreground },
  rowMetaRow:   { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  rowMeta:      { fontSize: 12, color: c.mutedForeground },
  pricePill:    { backgroundColor: c.surface, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  pricePillText:{ fontSize: 11, fontWeight: "800", color: c.mutedForeground },
  rowActions:   { flexDirection: "row" },
  iconBtn:      { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
  addRow:       { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12 },
  addRowText:   { fontSize: 14, fontWeight: "700", color: c.primary },

  // Activities
  catBlock:     { marginTop: 14 },
  catHead:      { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  catName:      { fontSize: 12, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.4 },
  chipWrap:     { flexDirection: "row", flexWrap: "wrap", rowGap: 9, columnGap: 9 },
  chip:         { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14, borderWidth: 1, borderColor: c.border + "70", backgroundColor: c.surface },
  chipOn:       { borderColor: c.primary, backgroundColor: c.primary + "14" },
  chipText:     { fontSize: 13, fontWeight: "600", color: c.foreground },
  chipTextOn:   { color: c.primary, fontWeight: "700" },
  customRow:    { flexDirection: "row", gap: 8, alignItems: "center" },
  customInput:  { flex: 1, backgroundColor: c.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, color: c.foreground },
  customAddBtn: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 12, backgroundColor: c.primary + "18" },
  customAddText:{ fontSize: 14, fontWeight: "800", color: c.primary },

  // Option groups
  optionBlock:  { marginTop: 16 },
  optionLabel:  { fontSize: 13, fontWeight: "700", color: c.foreground, marginBottom: 9 },

  // Sheet
  overlay:      { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet:        { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, gap: 8 },
  sheetHandle:  { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  sheetTitle:   { fontSize: 20, fontWeight: "800", marginBottom: 6 },
  fieldLabel:   { fontSize: 11, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 8 },
  sheetInput:   { backgroundColor: c.surface, borderRadius: 12, padding: 13, fontSize: 15, color: c.foreground, marginTop: 4 },
  sheetActions: { flexDirection: "row", gap: 12, marginTop: 20 },
  cancelBtn:    { flex: 1, padding: 15, borderRadius: 14, alignItems: "center", borderWidth: 1 },
  saveBtn:      { flex: 1.4, borderRadius: 14, overflow: "hidden" },
  saveGrad:     { padding: 15, alignItems: "center" },
  saveText:     { fontSize: 15, fontWeight: "800", color: "#fff" },
});

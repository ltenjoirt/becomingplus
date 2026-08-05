import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal, TextInput,
  KeyboardAvoidingView, Platform, Alert, Switch,
} from "react-native";
import DateTimePicker, { DateTimePickerAndroid, DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useCheatSheet } from "../context/CheatSheetContext";
import {
  CHEAT_CATEGORY_META, DATE_SUGGESTIONS, DATE_AGE_LABELS, DATE_YEARS_LABELS,
  labelEmoji, CheatItem,
} from "../constants/cheatSheet";
import { nextOccurrence, daysUntil, scheduleDateReminder, cancelDateReminder } from "../lib/cheatDateReminders";
import { ThemeColors } from "../constants/Themes";
import { FadeIn } from "../components/FadeIn";

const ACCENT = CHEAT_CATEGORY_META.dates.color;

type Draft = { id?: string; label: string; title: string; date: Date; reminder: boolean; custom: boolean };

const monthDay = (d: Date) => d.toLocaleDateString(undefined, { month: "long", day: "numeric" });
const countdownLabel = (days: number) => days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `in ${days} days`;

// "Turns 30" / "5 years" — only when the stored year is a real past year.
function yearsText(item: CheatItem): string | null {
  if (!item.date) return null;
  const origYear = new Date(item.date).getFullYear();
  const now = new Date().getFullYear();
  if (origYear < 1900 || origYear >= now) return null;
  const yearsAtNext = nextOccurrence(item.date).getFullYear() - origYear;
  if (DATE_AGE_LABELS.has(item.label ?? "")) return `Turns ${yearsAtNext}`;
  if (DATE_YEARS_LABELS.has(item.label ?? "")) return `${yearsAtNext} year${yearsAtNext === 1 ? "" : "s"}`;
  return null;
}

export default function CheatSheetDatesScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { partner } = useUser();
  const { itemsByCategory, addItem, updateItem, deleteItem, loaded } = useCheatSheet();

  const S = useMemo(() => makeStyles(colors), [colors]);
  const items = itemsByCategory("dates");
  const firstName = partner?.name?.trim().split(/\s+/)[0];

  const [draft, setDraft] = useState<Draft | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const sorted = useMemo(
    () => items.filter(i => i.date).sort((a, b) => daysUntil(a.date!) - daysUntil(b.date!)),
    [items]
  );

  // Re-arm reminders for the next occurrence once, on mount (keeps yearly reminders rolling).
  const rearmed = useRef(false);
  useEffect(() => {
    if (!loaded || rearmed.current) return;
    rearmed.current = true;
    items.filter(i => i.reminder && i.date).forEach(i =>
      scheduleDateReminder(i.id, i.title?.trim() || i.label || "Important date", i.date!)
    );
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const openNew  = () => setPickerOpen(true);
  const pickType = (label: string) => { setPickerOpen(false); setDraft({ label, title: "", date: new Date(), reminder: false, custom: false }); };
  const pickCustom = () => { setPickerOpen(false); setDraft({ label: "", title: "", date: new Date(), reminder: false, custom: true }); };
  const openEdit = (item: CheatItem) => {
    const isSuggested = DATE_SUGGESTIONS.some(s => s.label.toLowerCase() === (item.label ?? "").toLowerCase());
    setDraft({
      id: item.id, label: item.label ?? "", title: item.title ?? "",
      date: item.date ? new Date(item.date) : new Date(), reminder: !!item.reminder, custom: !isSuggested,
    });
  };

  const openDatePicker = () => {
    if (!draft) return;
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: draft.date, mode: "date", display: "spinner",
        onChange: (e: DateTimePickerEvent, d?: Date) => { if (e.type === "set" && d) setDraft(dr => dr ? { ...dr, date: d } : dr); },
      });
    } else {
      setShowDatePicker(v => !v);
    }
  };

  const closeEditor = () => { setDraft(null); setShowDatePicker(false); };

  const saveDraft = async () => {
    if (!draft) return;
    const label = draft.label.trim();
    if (!label) return; // suggested labels are preset; custom requires a name
    const iso = draft.date.toISOString();
    const title = draft.title.trim();
    const displayTitle = title || label;
    const fields = { category: "dates" as const, label, title: title || undefined, date: iso, reminder: draft.reminder };

    let id = draft.id;
    if (id) await updateItem(id, fields);
    else id = (await addItem(fields)).id;

    if (draft.reminder) await scheduleDateReminder(id, displayTitle, iso);
    else await cancelDateReminder(id);

    closeEditor();
  };

  const confirmDelete = () => {
    if (!draft?.id) return;
    Alert.alert("Delete this date?", `Remove "${draft.title.trim() || draft.label}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        await cancelDateReminder(draft.id!);
        await deleteItem(draft.id!);
        closeEditor();
      } },
    ]);
  };

  const canSave = !!draft && draft.label.trim().length > 0;

  const renderCard = (item: CheatItem, hero: boolean) => {
    const days = daysUntil(item.date!);
    const yt = yearsText(item);
    const name = item.title?.trim() || item.label || "Date";
    return (
      <Pressable key={item.id} onPress={() => openEdit(item)} style={({ pressed }) => [
        hero ? S.hero : S.card,
        hero && { backgroundColor: ACCENT + "12", borderColor: ACCENT + "40" },
        pressed && { opacity: 0.9 },
      ]}>
        <View style={[hero ? S.heroTile : S.iconTile, { backgroundColor: ACCENT + (hero ? "22" : "14") }]}>
          <Text style={{ fontSize: hero ? 30 : 26 }}>{labelEmoji(DATE_SUGGESTIONS, item.label, "📅")}</Text>
        </View>
        <View style={{ flex: 1 }}>
          {hero && <Text style={S.heroKicker}>NEXT UP</Text>}
          <Text style={hero ? S.heroName : S.cardName} numberOfLines={1}>{name}</Text>
          <Text style={S.cardMeta}>
            {monthDay(new Date(item.date!))}{yt ? `  ·  ${yt}` : ""}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 6 }}>
          <View style={[S.countdown, hero && { backgroundColor: ACCENT }]}>
            <Text style={[S.countdownText, hero ? { color: "#fff" } : { color: ACCENT }]}>{countdownLabel(days)}</Text>
          </View>
          {item.reminder ? <Ionicons name="notifications" size={14} color={colors.mutedForeground} /> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[S.header, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Pressable onPress={openNew} hitSlop={12} style={[S.addTop, { backgroundColor: ACCENT + "18" }]}>
            <Ionicons name="add" size={22} color={ACCENT} />
          </Pressable>
        </View>

        {/* Title */}
        <View style={S.titleBlock}>
          <View style={S.titleRow}>
            <Text style={S.titleEmoji}>{CHEAT_CATEGORY_META.dates.emoji}</Text>
            <Text style={S.title}>Important Dates</Text>
          </View>
          <Text style={S.subtitle}>{firstName ? `The days that matter to ${firstName}.` : "The days that matter."}</Text>
        </View>

        {sorted.length === 0 ? (
          <View style={S.empty}>
            <View style={[S.emptyIcon, { backgroundColor: ACCENT + "14" }]}><Text style={{ fontSize: 34 }}>📅</Text></View>
            <Text style={S.emptyTitle}>No dates yet</Text>
            <Text style={S.emptySub}>Add birthdays, anniversaries, and milestones — and never miss the moments that matter.</Text>
            <Pressable style={[S.cta, { backgroundColor: ACCENT }]} onPress={openNew}>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={S.ctaText}>Add a Date</Text>
            </Pressable>
          </View>
        ) : (
          <View style={S.cards}>
            <FadeIn>{renderCard(sorted[0], true)}</FadeIn>
            {sorted.length > 1 && <Text style={S.allLabel}>ALL DATES</Text>}
            {sorted.slice(1).map((item, i) => (
              <FadeIn key={item.id} delay={(i + 1) * 40}>{renderCard(item, false)}</FadeIn>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Type picker */}
      <Modal visible={pickerOpen} animationType="slide" transparent onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={S.overlay} onPress={() => setPickerOpen(false)}>
          <Pressable style={[S.sheet, { paddingBottom: insets.bottom + 20 }]} onPress={e => e.stopPropagation()}>
            <View style={S.handle} />
            <Text style={S.sheetTitle}>Add a Date</Text>
            <View style={S.chipWrap}>
              {DATE_SUGGESTIONS.map(s => (
                <Pressable key={s.label} style={S.chip} onPress={() => pickType(s.label)}>
                  <Text style={{ fontSize: 16 }}>{s.emoji}</Text>
                  <Text style={S.chipText}>{s.label}</Text>
                </Pressable>
              ))}
              <Pressable style={[S.chip, { borderStyle: "dashed" }]} onPress={pickCustom}>
                <Ionicons name="add" size={16} color={colors.mutedForeground} />
                <Text style={S.chipText}>Custom</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Editor */}
      <Modal visible={!!draft} animationType="slide" transparent onRequestClose={closeEditor}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.overlay}>
          <Pressable style={{ flex: 1 }} onPress={closeEditor} />
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.handle} />
            <View style={S.editorHead}>
              <Text style={S.editorEmoji}>{labelEmoji(DATE_SUGGESTIONS, draft?.label, "📅")}</Text>
              <Text style={S.sheetTitle}>{draft?.id ? "Edit Date" : draft?.custom ? "Custom Date" : draft?.label}</Text>
            </View>

            {draft?.custom && (
              <>
                <Text style={S.fieldLabel}>NAME</Text>
                <TextInput style={S.input} value={draft?.label}
                  onChangeText={t => setDraft(d => d ? { ...d, label: t } : d)}
                  placeholder="e.g. Baptism, Move-in Day" placeholderTextColor={colors.mutedForeground} />
              </>
            )}

            {!draft?.custom && (
              <>
                <Text style={S.fieldLabel}>WHO / WHAT (OPTIONAL)</Text>
                <TextInput style={S.input} value={draft?.title}
                  onChangeText={t => setDraft(d => d ? { ...d, title: t } : d)}
                  placeholder="e.g. Mom, Grandma's 90th" placeholderTextColor={colors.mutedForeground} />
              </>
            )}

            <Text style={S.fieldLabel}>DATE</Text>
            <Pressable style={[S.input, S.dateRow]} onPress={openDatePicker}>
              <Text style={{ fontSize: 16, color: colors.foreground }}>
                {draft ? draft.date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : ""}
              </Text>
              <Ionicons name="calendar-outline" size={18} color={ACCENT} />
            </Pressable>
            {showDatePicker && Platform.OS === "ios" && draft && (
              <DateTimePicker
                value={draft.date}
                mode="date"
                display="spinner"
                textColor={colors.foreground}
                onChange={(e: DateTimePickerEvent, d?: Date) => { if (d) setDraft(dr => dr ? { ...dr, date: d } : dr); }}
              />
            )}

            <Pressable style={S.reminderRow} onPress={() => setDraft(d => d ? { ...d, reminder: !d.reminder } : d)}>
              <View style={{ flex: 1 }}>
                <Text style={S.reminderLabel}>Remind me each year</Text>
                <Text style={S.reminderSub}>A notification the morning of</Text>
              </View>
              <Switch
                value={!!draft?.reminder}
                onValueChange={v => setDraft(d => d ? { ...d, reminder: v } : d)}
                trackColor={{ true: ACCENT, false: colors.border + "80" }}
                thumbColor="#fff"
              />
            </Pressable>

            <Pressable style={[S.saveBtn, { backgroundColor: ACCENT }, !canSave && { opacity: 0.5 }]} onPress={saveDraft} disabled={!canSave}>
              <Text style={S.saveText}>Save</Text>
            </Pressable>
            {draft?.id ? (
              <Pressable style={S.deleteBtn} onPress={confirmDelete}><Text style={S.deleteText}>Delete</Text></Pressable>
            ) : (
              <Pressable style={S.deleteBtn} onPress={closeEditor}><Text style={[S.deleteText, { color: colors.mutedForeground }]}>Cancel</Text></Pressable>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: 20, paddingBottom: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
    addTop: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },

    titleBlock: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 8 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    titleEmoji: { fontSize: 26 },
    title: { fontSize: 28, fontWeight: "800", color: c.foreground, letterSpacing: -0.6 },
    subtitle: { fontSize: 15, color: c.mutedForeground, marginTop: 6 },

    cards: { paddingHorizontal: 20, paddingTop: 16, gap: 12 },
    allLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, letterSpacing: 1, marginTop: 10, marginBottom: -2, marginLeft: 4 },

    hero: {
      flexDirection: "row", alignItems: "center", gap: 16,
      borderRadius: 24, padding: 20, borderWidth: 1,
    },
    heroTile: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    heroKicker: { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1, marginBottom: 2 },
    heroName: { fontSize: 20, fontWeight: "800", color: c.foreground, letterSpacing: -0.3 },

    card: {
      flexDirection: "row", alignItems: "center", gap: 14,
      backgroundColor: c.card, borderRadius: 20, padding: 16,
      borderWidth: 1, borderColor: c.border + "50",
      shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2,
    },
    iconTile: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    cardName: { fontSize: 16, fontWeight: "700", color: c.foreground },
    cardMeta: { fontSize: 13, color: c.mutedForeground, marginTop: 3 },

    countdown: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 9, backgroundColor: c.border + "40" },
    countdownText: { fontSize: 12, fontWeight: "800" },

    empty: { alignItems: "center", paddingHorizontal: 40, paddingTop: 48, gap: 12 },
    emptyIcon: { width: 76, height: 76, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },
    emptySub: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },
    cta: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 16, marginTop: 8 },
    ctaText: { color: "#fff", fontSize: 15, fontWeight: "700" },

    overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    sheet: { backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 8, maxHeight: "88%" },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border + "80", alignSelf: "center", marginBottom: 12 },
    sheetTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },

    chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 8 },
    chip: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: c.background, borderWidth: 1, borderColor: c.border + "70" },
    chipText: { fontSize: 14, fontWeight: "600", color: c.foreground },

    editorHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
    editorEmoji: { fontSize: 24 },
    fieldLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, letterSpacing: 0.6, marginTop: 12, marginBottom: 6 },
    input: { backgroundColor: c.background, borderRadius: 14, borderWidth: 1, borderColor: c.border + "70", paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: c.foreground, minHeight: 48 },
    dateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },

    reminderRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16, paddingVertical: 4 },
    reminderLabel: { fontSize: 15, fontWeight: "700", color: c.foreground },
    reminderSub: { fontSize: 12, color: c.mutedForeground, marginTop: 1 },

    saveBtn: { borderRadius: 14, paddingVertical: 15, alignItems: "center", marginTop: 18 },
    saveText: { color: "#fff", fontSize: 15, fontWeight: "800" },
    deleteBtn: { alignItems: "center", paddingVertical: 14 },
    deleteText: { fontSize: 14, fontWeight: "700", color: "#EF4444" },
  });

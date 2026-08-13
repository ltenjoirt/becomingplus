import React, { useState, useEffect, useMemo } from "react";
import {
  View, Text, Pressable, StyleSheet, Modal, ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { ThemeColors } from "../constants/Themes";

// ── Date helpers (exported so callers can use them) ───────────────────────────

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
}

export function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

export function getDateRange(start: string, end: string): string[] {
  const a = start <= end ? start : end;
  const b = start <= end ? end : start;
  const dates: string[] = [];
  let cur = a;
  while (cur <= b) { dates.push(cur); cur = addDays(cur, 1); }
  return dates;
}

export function fmtDateShort(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function fmtDateFull(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function getThisWeekend(): string[] {
  const today = new Date();
  const dow = today.getDay();
  const iso = today.toISOString().split("T")[0];
  if (dow === 6) return [iso, addDays(iso, 1)];
  if (dow === 0) return [iso];
  const sat = addDays(iso, 6 - dow);
  return [sat, addDays(sat, 1)];
}

function getNextWeek(): string[] {
  const today = new Date();
  const dow = today.getDay();
  const iso = today.toISOString().split("T")[0];
  const daysToMon = dow === 0 ? 1 : 8 - dow;
  const mon = addDays(iso, daysToMon);
  return getDateRange(mon, addDays(mon, 6));
}

function buildMonthCells(year: number, month: number): (string | null)[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  return cells;
}

const DAY_LABELS   = ["S", "M", "T", "W", "T", "F", "S"];
const MONTH_NAMES  = ["January","February","March","April","May","June","July","August","September","October","November","December"];

// ── Types ─────────────────────────────────────────────────────────────────────

export type CalSelMode = "single" | "range" | "multi";

export interface CalPickerResult {
  dates: string[];
  startDate: string | null;
  endDate: string | null;
}

export interface CalendarPickerProps {
  visible:       boolean;
  onClose:       () => void;
  onSave:        (result: CalPickerResult) => void;
  initialDates?: string[];
  title?:        string;
  defaultMode?:  CalSelMode;
  accentColor?:  string;
  /**
   * Allow selecting dates in the past. Off by default: this picker was built
   * for SCHEDULING, where a past date is meaningless. My Single Season records
   * things that already happened, so it opts in.
   */
  allowPast?:    boolean;
  colors:        ThemeColors;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function CalendarPickerModal({
  visible,
  onClose,
  onSave,
  initialDates = [],
  title = "Select Date",
  defaultMode = "single",
  accentColor,
  allowPast = false,
  colors,
}: CalendarPickerProps) {
  const now       = new Date();
  const today     = now.toISOString().split("T")[0];
  const primary   = accentColor ?? colors.primary;

  const [selMode,     setSelMode]     = useState<CalSelMode>(defaultMode);
  const [selected,    setSelected]    = useState<string[]>([]);
  const [rangeAnchor, setRangeAnchor] = useState<string | null>(null);
  const [viewYear,    setViewYear]    = useState(now.getFullYear());
  const [viewMonth,   setViewMonth]   = useState(now.getMonth());

  useEffect(() => {
    if (!visible) return;
    setSelected(initialDates.length ? [...initialDates].sort() : []);
    setSelMode(defaultMode);
    setRangeAnchor(null);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  }, [visible]);

  // ── Quick picks ───────────────────────────────────────────────────────────

  const QUICK = [
    { label: "Today",        dates: [today] },
    { label: "Tomorrow",     dates: [addDays(today, 1)] },
    { label: "This Weekend", dates: getThisWeekend() },
    { label: "Next Week",    dates: getNextWeek() },
  ];

  const handleQuick = (dates: string[]) => {
    setRangeAnchor(null);
    setSelected([...dates].sort());
    if (selMode === "single" && dates.length > 1) setSelMode("range");
  };

  // ── Cell tap logic ─────────────────────────────────────────────────────────

  const handleCell = (iso: string) => {
    if (selMode === "single") {
      setSelected([iso]);
      setRangeAnchor(null);
    } else if (selMode === "multi") {
      setSelected(prev =>
        prev.includes(iso) ? prev.filter(d => d !== iso) : [...prev, iso].sort()
      );
    } else {
      if (!rangeAnchor) {
        setRangeAnchor(iso);
        setSelected([iso]);
      } else if (rangeAnchor === iso) {
        setRangeAnchor(null);
        setSelected([]);
      } else {
        setSelected(getDateRange(rangeAnchor, iso));
        setRangeAnchor(null);
      }
    }
  };

  // ── Month navigation ───────────────────────────────────────────────────────

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  // ── Derived ───────────────────────────────────────────────────────────────

  const cells     = buildMonthCells(viewYear, viewMonth);
  const sorted    = [...selected].sort();
  const startDate = sorted[0] ?? null;
  const endDate   = sorted[sorted.length - 1] ?? null;
  const duration  = startDate && endDate && startDate !== endDate
    ? Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1
    : null;

  const S = useMemo(() => makeStyles(colors, primary), [colors, primary]);

  const getCellStyle = (iso: string | null) => {
    if (!iso) return {};
    const isSel     = selected.includes(iso);
    const isAnchor  = rangeAnchor === iso && !isSel;
    const inRange   = selected.length > 1 && iso > sorted[0] && iso < sorted[sorted.length - 1];
    const isStart   = iso === sorted[0] && sorted.length > 1;
    const isEnd     = iso === sorted[sorted.length - 1] && sorted.length > 1;
    return { isSel, isAnchor, inRange, isStart, isEnd, isToday: iso === today };
  };

  const canSave = selected.length > 0;
  const saveBtnLabel = selected.length === 0
    ? "Select a Date"
    : selected.length === 1
      ? `Set ${fmtDateShort(selected[0])}`
      : `Set ${selected.length} Dates`;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={S.overlay} onPress={onClose}>
        <Pressable style={[S.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={[S.handle, { backgroundColor: colors.border }]} />
            <Text style={[S.title, { color: colors.foreground }]}>{title}</Text>

            {/* Quick options */}
            <View style={S.quickRow}>
              {QUICK.map(q => {
                const active = q.dates.length === selected.length && q.dates.every(d => selected.includes(d));
                return (
                  <Pressable
                    key={q.label}
                    style={[S.quickBtn, { borderColor: active ? primary : colors.border + "60", backgroundColor: active ? primary : colors.card }]}
                    onPress={() => handleQuick(q.dates)}
                  >
                    <Text style={[S.quickText, { color: active ? "#fff" : colors.foreground }]}>{q.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Mode toggle */}
            <View style={[S.modePill, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              {(["single", "range", "multi"] as CalSelMode[]).map(m => (
                <Pressable
                  key={m}
                  style={[S.modeBtn, selMode === m && { backgroundColor: primary }]}
                  onPress={() => { setSelMode(m); setSelected([]); setRangeAnchor(null); }}
                >
                  <Text style={[S.modeBtnText, { color: selMode === m ? "#fff" : colors.mutedForeground }]}>
                    {m === "single" ? "Single" : m === "range" ? "Range" : "Multi"}
                  </Text>
                </Pressable>
              ))}
            </View>

            {selMode === "range" && (
              <Text style={[S.hint, { color: colors.mutedForeground }]}>
                {rangeAnchor
                  ? `Start: ${fmtDateShort(rangeAnchor)} — tap end date`
                  : "Tap start date, then end date"}
              </Text>
            )}

            {/* Month nav */}
            <View style={S.calNav}>
              <Pressable onPress={prevMonth} hitSlop={12} style={S.calNavBtn}>
                <Ionicons name="chevron-back" size={20} color={colors.foreground} />
              </Pressable>
              <Text style={[S.calMonth, { color: colors.foreground }]}>
                {MONTH_NAMES[viewMonth]} {viewYear}
              </Text>
              <Pressable onPress={nextMonth} hitSlop={12} style={S.calNavBtn}>
                <Ionicons name="chevron-forward" size={20} color={colors.foreground} />
              </Pressable>
            </View>

            <View style={S.dayHeaders}>
              {DAY_LABELS.map((d, i) => (
                <Text key={i} style={[S.dayHdr, { color: colors.mutedForeground }]}>{d}</Text>
              ))}
            </View>

            <View style={S.grid}>
              {cells.map((iso, i) => {
                if (!iso) return <View key={i} style={S.cell} />;
                const { isSel, isAnchor, inRange, isStart, isEnd, isToday } = getCellStyle(iso);
                const isPast = !allowPast && iso < today;
                return (
                  <Pressable
                    key={i}
                    style={[
                      S.cell,
                      inRange && { backgroundColor: primary + "22" },
                      (isSel || isAnchor) && { backgroundColor: primary },
                    ]}
                    onPress={() => !isPast && handleCell(iso)}
                    disabled={isPast}
                  >
                    <Text style={[
                      S.cellText,
                      { color: isPast ? colors.border : colors.foreground },
                      isToday && !isSel && !inRange && { color: primary, fontWeight: "800" },
                      inRange && { color: primary, fontWeight: "600" },
                      (isSel || isAnchor) && { color: "#fff", fontWeight: "800" },
                    ]}>
                      {new Date(iso + "T00:00:00").getDate()}
                    </Text>
                    {isToday && !isSel && (
                      <View style={[S.todayDot, { backgroundColor: primary }]} />
                    )}
                  </Pressable>
                );
              })}
            </View>

            {/* Selected chips */}
            {selected.length > 0 && selMode !== "range" && (
              <View style={{ gap: 8, marginTop: 12 }}>
                <Text style={[S.sectionLbl, { color: colors.mutedForeground }]}>Selected ({selected.length})</Text>
                <View style={S.chipRow}>
                  {sorted.slice(0, 12).map(iso => (
                    <Pressable
                      key={iso}
                      style={[S.chip, { backgroundColor: primary + "15", borderColor: primary + "40" }]}
                      onPress={() => selMode === "multi" && setSelected(prev => prev.filter(d => d !== iso))}
                    >
                      <Text style={[S.chipText, { color: primary }]}>{fmtDateShort(iso)}</Text>
                      {selMode === "multi" && <Text style={{ color: primary, fontSize: 11, lineHeight: 16 }}>✕</Text>}
                    </Pressable>
                  ))}
                  {sorted.length > 12 && (
                    <View style={[S.chip, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                      <Text style={[S.chipText, { color: colors.mutedForeground }]}>+{sorted.length - 12}</Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Range summary text */}
            {selMode === "range" && selected.length > 1 && (
              <View style={{ marginTop: 12 }}>
                <Text style={[S.sectionLbl, { color: colors.mutedForeground }]}>Selected Range</Text>
                <View style={S.chipRow}>
                  <View style={[S.chip, { backgroundColor: primary + "15", borderColor: primary + "40" }]}>
                    <Text style={[S.chipText, { color: primary }]}>{fmtDateShort(startDate!)} → {fmtDateShort(endDate!)}</Text>
                  </View>
                  <Pressable style={[S.chip, { backgroundColor: colors.card, borderColor: colors.border + "50" }]} onPress={() => setSelected([])}>
                    <Text style={[S.chipText, { color: colors.mutedForeground }]}>Clear</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Summary card */}
            {startDate && (
              <View style={[S.summary, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                {startDate !== endDate ? (
                  <>
                    <View style={S.summaryRow}>
                      <Ionicons name="play-circle-outline" size={15} color="#22C55E" />
                      <Text style={[S.summaryLbl, { color: colors.mutedForeground }]}>Starts</Text>
                      <Text style={[S.summaryVal, { color: colors.foreground }]}>{fmtDateFull(startDate)}</Text>
                    </View>
                    <View style={S.summaryRow}>
                      <Ionicons name="flag-outline" size={15} color="#EF4444" />
                      <Text style={[S.summaryLbl, { color: colors.mutedForeground }]}>Ends</Text>
                      <Text style={[S.summaryVal, { color: colors.foreground }]}>{fmtDateFull(endDate!)}</Text>
                    </View>
                    {duration && (
                      <View style={S.summaryRow}>
                        <Ionicons name="time-outline" size={15} color={primary} />
                        <Text style={[S.summaryLbl, { color: colors.mutedForeground }]}>Duration</Text>
                        <Text style={[S.summaryVal, { color: colors.foreground }]}>{duration} days</Text>
                      </View>
                    )}
                  </>
                ) : (
                  <View style={S.summaryRow}>
                    <Ionicons name="calendar-outline" size={15} color={primary} />
                    <Text style={[S.summaryLbl, { color: colors.mutedForeground }]}>Selected</Text>
                    <Text style={[S.summaryVal, { color: colors.foreground }]}>{fmtDateFull(startDate)}</Text>
                  </View>
                )}
              </View>
            )}

            <View style={S.btns}>
              <Pressable style={[S.cancelBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={onClose}>
                <Text style={[S.cancelText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[S.saveBtn, !canSave && { opacity: 0.4 }]}
                disabled={!canSave}
                onPress={() => { onSave({ dates: sorted, startDate, endDate }); onClose(); }}
              >
                <LinearGradient colors={[primary, colors.accent ?? primary]} style={S.saveBtnGrad}>
                  <Text style={S.saveText}>{saveBtnLabel}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors, primary: string) => StyleSheet.create({
  overlay:    { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  sheet:      { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 50, maxHeight: "92%" },
  handle:     { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  title:      { fontSize: 20, fontWeight: "800", marginBottom: 16 },

  quickRow:   { flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 14 },
  quickBtn:   { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5 },
  quickText:  { fontSize: 13, fontWeight: "700" },

  modePill:   { flexDirection: "row", borderRadius: 12, padding: 3, marginBottom: 8, borderWidth: 1 },
  modeBtn:    { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: "center" },
  modeBtnText:{ fontSize: 13, fontWeight: "700" },
  hint:       { fontSize: 12, textAlign: "center", marginBottom: 8 },

  calNav:     { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  calNavBtn:  { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  calMonth:   { fontSize: 16, fontWeight: "700" },
  dayHeaders: { flexDirection: "row", marginBottom: 2 },
  dayHdr:     { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "700", paddingVertical: 4 },

  grid:       { flexDirection: "row", flexWrap: "wrap" },
  cell:       { width: `${100/7}%` as any, aspectRatio: 1, alignItems: "center", justifyContent: "center", borderRadius: 100, position: "relative" },
  cellText:   { fontSize: 14 },
  todayDot:   { position: "absolute", bottom: 3, width: 4, height: 4, borderRadius: 2 },

  sectionLbl: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  chipRow:    { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip:       { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  chipText:   { fontSize: 12, fontWeight: "600" },

  summary:    { borderRadius: 14, padding: 14, borderWidth: 1, gap: 8, marginTop: 14 },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  summaryLbl: { fontSize: 13, fontWeight: "600", flex: 1 },
  summaryVal: { fontSize: 13, fontWeight: "700" },

  btns:       { flexDirection: "row", gap: 12, marginTop: 18 },
  cancelBtn:  { flex: 1, padding: 15, borderRadius: 14, alignItems: "center", borderWidth: 1 },
  cancelText: { fontSize: 15, fontWeight: "700" },
  saveBtn:    { flex: 2, borderRadius: 14, overflow: "hidden" },
  saveBtnGrad:{ padding: 15, alignItems: "center" },
  saveText:   { fontSize: 15, fontWeight: "700", color: "#fff" },
});

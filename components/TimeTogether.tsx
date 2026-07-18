import React, { useState, useMemo } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";

// ── Helpers ───────────────────────────────────────────────────────────────────

export function parseRelationshipDate(s: string): Date | null {
  const MONTHS = [
    "january","february","march","april","may","june",
    "july","august","september","october","november","december",
  ];
  const parts = s.trim().split(/[\s,]+/);
  if (parts.length >= 2) {
    const mIdx = MONTHS.indexOf(parts[0].toLowerCase());
    const yr = parseInt(parts[parts.length - 1]);
    if (mIdx >= 0 && !isNaN(yr) && yr > 1900 && yr <= new Date().getFullYear())
      return new Date(yr, mIdx, 1);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function fmt(n: number): string {
  return n.toLocaleString();
}

interface TimeStats {
  sinceLabel: string;
  formats: { value: string; label: string }[];
}

function calcStats(start: Date): TimeStats {
  const now = new Date();
  const ms = now.getTime() - start.getTime();
  const days    = Math.floor(ms / 86_400_000);
  const weeks   = Math.floor(days / 7);
  const months  = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  const years   = parseFloat((ms / (86_400_000 * 365.25)).toFixed(1));
  const hours   = Math.floor(ms / 3_600_000);
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor(ms / 1_000);

  const MO = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const sinceLabel = `${MO[start.getMonth()]} ${start.getFullYear()}`;

  return {
    sinceLabel,
    formats: [
      { value: fmt(days),    label: "Days Together" },
      { value: fmt(weeks),   label: "Weeks Together" },
      { value: fmt(months),  label: "Months Together" },
      { value: `${years}`,   label: "Years Together" },
      { value: fmt(hours),   label: "Hours Together" },
      { value: fmt(minutes), label: "Minutes Together" },
      { value: fmt(seconds), label: "Seconds Together" },
    ],
  };
}

// ── Compact Card (Home screen) ────────────────────────────────────────────────

export function TimeTogetherCard({ startDateStr }: { startDateStr: string }) {
  const { colors } = useTheme();
  const [idx, setIdx] = useState(0);
  const C = useMemo(() => makeCardStyles(colors), [colors]);

  const date  = useMemo(() => parseRelationshipDate(startDateStr), [startDateStr]);
  const stats = useMemo(() => (date ? calcStats(date) : null), [date]);

  if (!stats) return null;

  const { value, label } = stats.formats[idx];

  return (
    <View style={C.card}>
      <LinearGradient
        colors={[colors.primary, colors.purple]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={C.accentBar}
      />

      <View style={C.body}>
        {/* Title row */}
        <View style={C.titleRow}>
          <LinearGradient
            colors={[colors.primary + "28", colors.purple + "22"]}
            style={C.iconWrap}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          >
            <Ionicons name="heart" size={14} color={colors.primary} />
          </LinearGradient>
          <Text style={C.titleText}>Time Together</Text>
        </View>

        {/* Tappable number block */}
        <View style={C.center}>
          <Pressable
            onPress={() => setIdx(i => (i + 1) % stats.formats.length)}
            hitSlop={12}
            style={({ pressed }) => [C.numberWrap, pressed && { opacity: 0.7 }]}
          >
            <Text style={C.number}>{value}</Text>
          </Pressable>
          <Text style={C.label}>{label}</Text>
          <Text style={C.since}>Since {stats.sinceLabel}</Text>
          <Text style={C.hint}>Tap number to switch</Text>
        </View>
      </View>
    </View>
  );
}

// ── Large Card (Profile screen) ───────────────────────────────────────────────

export function TimeTogetherLarge({ startDateStr }: { startDateStr: string }) {
  const { colors } = useTheme();
  const [idx, setIdx] = useState(0);
  const L = useMemo(() => makeLargeStyles(colors), [colors]);

  const date  = useMemo(() => parseRelationshipDate(startDateStr), [startDateStr]);
  const stats = useMemo(() => (date ? calcStats(date) : null), [date]);

  if (!stats) return null;

  const { value, label } = stats.formats[idx];
  const total = stats.formats.length;

  return (
    <View style={L.card}>
      <LinearGradient
        colors={[colors.primary, colors.purple]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={L.accentBar}
      />

      <LinearGradient
        colors={[colors.primary + "14", colors.purple + "0A"]}
        style={L.body}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      >
        {/* Header */}
        <View style={L.titleRow}>
          <LinearGradient
            colors={[colors.primary, colors.purple]}
            style={L.iconWrap}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          >
            <Ionicons name="heart" size={15} color="#fff" />
          </LinearGradient>
          <Text style={L.titleText}>Time Together</Text>
        </View>

        {/* Tappable number block */}
        <View style={L.center}>
          <Pressable
            onPress={() => setIdx(i => (i + 1) % total)}
            hitSlop={16}
            style={({ pressed }) => [L.numberWrap, pressed && { opacity: 0.7 }]}
          >
            <Text style={L.number}>{value}</Text>
          </Pressable>
          <Text style={L.label}>{label}</Text>
          <Text style={L.since}>Since {stats.sinceLabel}</Text>

          {/* Dot progress indicator */}
          <View style={L.dots}>
            {stats.formats.map((_, i) => (
              <View key={i} style={[L.dot, i === idx && L.dotActive]} />
            ))}
          </View>

          <Text style={L.hint}>Tap number to switch</Text>
        </View>
      </LinearGradient>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeCardStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: {
      borderRadius: 18,
      backgroundColor: c.card,
      overflow: "hidden",
      shadowColor: c.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.14,
      shadowRadius: 16,
      elevation: 6,
      borderWidth: 1,
      borderColor: c.primary + "22",
    },
    accentBar: { height: 3 },
    body: { padding: 18, gap: 14 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    iconWrap: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
    },
    titleText: { fontSize: 13, fontWeight: "700", color: c.foreground, letterSpacing: 0.1 },
    center: { alignItems: "center", gap: 4, paddingBottom: 4 },
    numberWrap: { paddingVertical: 4, paddingHorizontal: 8 },
    number: {
      fontSize: 40,
      fontWeight: "800",
      color: c.primary,
      letterSpacing: -1,
    },
    label: { fontSize: 13, fontWeight: "600", color: c.foreground },
    since: { fontSize: 11, color: c.mutedForeground, marginTop: 2 },
    hint: { fontSize: 10, color: c.mutedForeground + "80", marginTop: 6, letterSpacing: 0.2 },
  });

const makeLargeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: {
      borderRadius: 20,
      overflow: "hidden",
      shadowColor: c.primary,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.18,
      shadowRadius: 20,
      elevation: 8,
      borderWidth: 1,
      borderColor: c.primary + "28",
    },
    accentBar: { height: 3 },
    body: { padding: 24, gap: 18 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    iconWrap: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
    },
    titleText: { fontSize: 15, fontWeight: "700", color: c.foreground },
    center: { alignItems: "center", gap: 6, paddingVertical: 8 },
    numberWrap: { paddingVertical: 6, paddingHorizontal: 12 },
    number: {
      fontSize: 60,
      fontWeight: "800",
      color: c.primary,
      letterSpacing: -2,
    },
    label: { fontSize: 16, fontWeight: "600", color: c.foreground },
    since: { fontSize: 12, color: c.mutedForeground, marginTop: 2 },
    dots: { flexDirection: "row", gap: 5, marginTop: 10 },
    dot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: c.border,
    },
    dotActive: { backgroundColor: c.primary, width: 14 },
    hint: { fontSize: 11, color: c.mutedForeground + "70", marginTop: 6, letterSpacing: 0.2 },
  });

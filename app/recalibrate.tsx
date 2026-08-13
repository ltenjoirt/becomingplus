import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useToday } from "../context/TodayContext";
import { useRecalibrate } from "../context/RecalibrateContext";

import { devNow } from "../lib/devClock";
import { haptic } from "../lib/haptics";
import { faithEnabled } from "../constants/onboardingContent";
import { becomingArea, type BecomingAreaId } from "../constants/becomingAreas";
import {
  buildSnapshot, observationsFor, quietestArea, wheelAreas,
  BAND_LABEL, NOT_A_SCORE_NOTE, type DayActivity,
} from "../lib/growthAttention";
import { makeRecalibration, pastFocuses } from "../lib/recalibration";
import { GrowthWheelChart } from "../components/GrowthWheelChart";

// ─────────────────────────────────────────────────────────────────────────────
// RECALIBRATE — the weekly zoom-out.
//
//   wheel → notice → focus → done
//
// The daily loop asks "what matters today?". This asks "who are you becoming?",
// once a week, by invitation. It is never forced, never a blocking modal, and it
// never scores anything.
//
// The user chooses. The app may say "Friendship has been quiet" — that is an
// observation, and it sits next to eleven other equally selectable areas rather
// than being preselected for them.
// ─────────────────────────────────────────────────────────────────────────────

type Step = "wheel" | "notice" | "focus" | "done";

export default function RecalibrateScreen() {
  const insets   = useSafeAreaInsets();
  const router   = useRouter();
  const { colors, darkMode } = useTheme();
  const { user }   = useUser();
  const { width }  = useWindowDimensions();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const now      = devNow();
  const faithOn  = faithEnabled(user?.faithPreference);
  const { days } = useToday();
  const { history, save } = useRecalibrate();

  const [step, setStep]       = useState<Step>("wheel");
  const [chosen, setChosen]   = useState<BecomingAreaId | null>(null);

  // ── The picture ───────────────────────────────────────────────────────────
  const activity: DayActivity[] = useMemo(
    () => days.map(d => ({
      date: d.date,
      actionArea: d.actionArea,
      actionCompleted: d.actionCompleted,
      engaged: !!d.livedAt || !!d.reflection,
    })),
    [days],
  );

  const past     = useMemo(() => pastFocuses(history), [history]);
  const snapshot = useMemo(
    () => buildSnapshot(activity, past, faithOn, now),
    [activity, past, faithOn],   // eslint-disable-line react-hooks/exhaustive-deps
  );
  const observations = useMemo(() => observationsFor(snapshot, past), [snapshot, past]);
  const quietest     = useMemo(() => quietestArea(snapshot), [snapshot]);

  const areas       = wheelAreas(faithOn);
  const chosenMeta  = chosen ? becomingArea(chosen) : null;
  const wheelSize   = Math.min(width - 48, 320);

  // ── Steps ─────────────────────────────────────────────────────────────────
  const onSeeWheel = () => { haptic("light"); setStep("notice"); };

  const onPick = (id: BecomingAreaId) => {
    haptic("light");
    setChosen(prev => (prev === id ? null : id));
  };

  const onConfirmArea = () => {
    if (!chosen) return;
    haptic("light");
    setStep("focus");
  };

  const onSetFocus = async () => {
    if (!chosen) return;
    haptic("success");
    await save(makeRecalibration(chosen, snapshot, observations, now));
    setStep("done");
  };

  const Header = (
    <View style={[S.header, { paddingTop: insets.top + 6 }]}>
      <Pressable
        onPress={() => (step === "notice" ? setStep("wheel")
                      : step === "focus"  ? setStep("notice")
                      : router.back())}
        hitSlop={14} style={S.backBtn}
        accessibilityRole="button" accessibilityLabel="Back"
      >
        {step !== "done" && <Ionicons name="chevron-back" size={24} color={colors.foreground} />}
      </Pressable>
      <View style={{ flex: 1 }} />
      <View style={S.backBtn} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {Header}
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── STEP 1 · THE WHEEL ─────────────────────────────────────────── */}
        {step === "wheel" && (
          <>
            <Text style={S.title}>Who are you becoming?</Text>
            <GrowthWheelChart areas={snapshot.areas} colors={colors} size={wheelSize} isDark={darkMode} />
            <Text style={S.note}>{NOT_A_SCORE_NOTE}</Text>

            {observations.length > 0 && (
              <View style={{ marginTop: 26 }}>
                {observations.map((o, i) => (
                  <View key={i} style={S.observation}>
                    <View style={[S.dot, {
                      backgroundColor: o.area
                        ? becomingArea(o.area)?.tint ?? colors.mutedForeground
                        : colors.mutedForeground,
                    }]} />
                    <Text style={S.observationText}>{o.text}</Text>
                  </View>
                ))}
              </View>
            )}

            <PrimaryCTA label="Continue" onPress={onSeeWheel} colors={colors} S={S} />
          </>
        )}

        {/* ── STEP 2 · NOTICE ────────────────────────────────────────────── */}
        {step === "notice" && (
          <>
            <Text style={S.title}>What stands out to you?</Text>
            <Text style={S.subtitle}>
              Choose one area you'd like to be more intentional about this week.
            </Text>

            <View style={S.grid}>
              {areas.map(id => {
                const meta = becomingArea(id)!;
                const att  = snapshot.areas.find(a => a.area === id)!;
                const on   = chosen === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => onPick(id)}
                    style={[S.cell, {
                      borderColor: on ? meta.tint : colors.border + "70",
                      backgroundColor: on ? meta.tint + "14" : colors.card,
                    }]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${meta.title}, ${BAND_LABEL[att.band].toLowerCase()} attention`}
                  >
                    <Ionicons name={meta.icon as any} size={17} color={meta.tint} />
                    <Text style={[S.cellTitle, on && { color: colors.primaryText }]} numberOfLines={1}>
                      {meta.title}
                    </Text>
                    <Text style={S.cellBand}>{BAND_LABEL[att.band]}</Text>
                  </Pressable>
                );
              })}
            </View>

            {!!quietest && !chosen && (
              <Text style={S.hint}>
                {becomingArea(quietest)?.title} has been the quietest — but this is your call.
              </Text>
            )}

            <PrimaryCTA label="Continue" onPress={onConfirmArea} disabled={!chosen}
              colors={colors} S={S} />
          </>
        )}

        {/* ── STEP 3 · RECALIBRATE ───────────────────────────────────────── */}
        {step === "focus" && !!chosenMeta && (
          <View style={{ paddingTop: 30 }}>
            <Text style={S.thisWeek}>THIS WEEK</Text>
            <Text style={[S.focusArea, { color: chosenMeta.tint }]}>{chosenMeta.title}</Text>
            <Text style={S.focusLine}>Be more intentional here.</Text>
            <Text style={S.focusQuestion}>{chosenMeta.question}</Text>
            <Text style={S.focusNote}>
              Your Becoming Actions will lean this way this week — not every day, just more often.
            </Text>
            <PrimaryCTA label="Focus Here This Week" onPress={onSetFocus} colors={colors} S={S} />
          </View>
        )}

        {/* ── STEP 4 · CLOSE ─────────────────────────────────────────────── */}
        {step === "done" && (
          <View style={{ paddingTop: 48 }}>
            <Text style={S.doneLabel}>RECALIBRATED</Text>
            <Text style={S.doneBody}>
              You don't have to change everything.{"\n"}Just keep becoming.
            </Text>
            <PrimaryCTA label="Done" onPress={() => router.back()} colors={colors} S={S} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function PrimaryCTA({ label, onPress, disabled, colors, S }: {
  label: string; onPress: () => void; disabled?: boolean;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }} style={{ marginTop: 32 }}>
      <LinearGradient
        colors={disabled ? [colors.border, colors.border] : colors.ctaGradient}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={S.cta}
      >
        <Text style={[S.ctaText, disabled && { color: colors.mutedForeground }]}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  title:    { fontSize: 29, fontWeight: "800", color: c.foreground, letterSpacing: -0.7, marginTop: 8, lineHeight: 36 },
  subtitle: { fontSize: 15.5, lineHeight: 23, color: c.mutedForeground, marginTop: 12 },
  note:     { fontSize: 13.5, lineHeight: 21, color: c.mutedForeground, textAlign: "center", marginTop: 18 },

  observation:     { flexDirection: "row", alignItems: "flex-start", gap: 11, marginBottom: 14 },
  dot:             { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  observationText: { flex: 1, fontSize: 15.5, lineHeight: 24, color: c.foreground },

  grid:  { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 26 },
  cell:  {
    width: "31.5%", borderRadius: 16, borderWidth: 1, paddingVertical: 14,
    paddingHorizontal: 8, alignItems: "center", gap: 6,
  },
  cellTitle: { fontSize: 12.5, fontWeight: "700", color: c.foreground, textAlign: "center" },
  cellBand:  { fontSize: 10.5, color: c.mutedForeground },

  hint: { fontSize: 14, lineHeight: 22, color: c.mutedForeground, marginTop: 22, textAlign: "center" },

  thisWeek:  { fontSize: 11, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.6 },
  focusArea: { fontSize: 40, fontWeight: "800", letterSpacing: -1, marginTop: 12 },
  focusLine: { fontSize: 19, lineHeight: 28, fontWeight: "600", color: c.foreground, marginTop: 16 },
  focusQuestion: { fontSize: 15.5, lineHeight: 24, color: c.mutedForeground, marginTop: 20, fontStyle: "italic" },
  focusNote: { fontSize: 14, lineHeight: 22, color: c.mutedForeground, marginTop: 22 },

  doneLabel: { fontSize: 11, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.6, textAlign: "center", marginBottom: 22 },
  doneBody:  { fontSize: 21, lineHeight: 32, fontWeight: "700", color: c.foreground, textAlign: "center", letterSpacing: -0.3 },

  cta:     { alignItems: "center", justifyContent: "center", paddingVertical: 18, borderRadius: 16 },
  ctaText: { fontSize: 15.5, fontWeight: "700", color: "#fff", letterSpacing: 0.2 },
});

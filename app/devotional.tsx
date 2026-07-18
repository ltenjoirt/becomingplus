/**
 * Devotional screen — rebuilt from scratch.
 *
 * Architecture:
 *   - Native horizontal ScrollView with pagingEnabled (not manual translateX)
 *   - Each card is exactly screenWidth × measured container height
 *   - Only ONE card is ever visible; no neighboring cards bleed in
 *   - Duolingo-style fixed progress bar (below carousel, above safe area)
 *   - Dot indicators removed
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, Share, StyleSheet, Text, TextInput, Vibration, View, Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useDevotional, DevotionalLength, SectionKey } from "../context/DevotionalContext";
import { useStreak } from "../context/StreakContext";
import { useCompanion } from "../context/CompanionContext";
import { useGoals } from "../context/GoalsContext";
import { useChallenges } from "../context/ChallengesContext";
import { ThemeColors } from "../constants/Themes";

const { width: SW } = Dimensions.get("window");

// Speech shim — replace with expo-speech when available
const Speech = {
  speak: (text: string, _opts?: any) => {
    try { (global as any).speechSynthesis?.speak(new SpeechSynthesisUtterance(text)); } catch {}
  },
  stop: () => {
    try { (global as any).speechSynthesis?.cancel(); } catch {}
  },
};

// ── Constants ─────────────────────────────────────────────────────────────────

const SECTION_COLORS: Record<SectionKey, string> = {
  prayer:         "#A07AFF",
  verse:          "#A07AFF",
  reflection:     "#F59E0B",
  conversation:   "#06B6D4",
  challenge:      "#F0427A",
  closing_prayer: "#A07AFF",
};

const SECTION_LABELS: Record<SectionKey, string> = {
  prayer:         "Prayer",
  verse:          "Scripture",
  reflection:     "Reflection",
  conversation:   "Talk Together",
  challenge:      "❤️ Couple Challenge",
  closing_prayer: "🙏 Closing Prayer",
};

function getCompletionMessages(theme: string | undefined): { title: string; subtitle: string } {
  const t = (theme ?? "").toLowerCase();
  if (t.includes("humil"))            return { title: "You chose humility over pride today.", subtitle: "May that humility continue shaping your marriage this week." };
  if (t.includes("forgiv"))           return { title: "You chose forgiveness today.", subtitle: "Every act of grace strengthens your relationship." };
  if (t.includes("patience") || t.includes("patient"))
                                       return { title: "You practiced patience together today.", subtitle: "God grows strong marriages one faithful day at a time." };
  if (t.includes("serv"))             return { title: "You served each other with love today.", subtitle: "Small acts of service build lasting marriages." };
  if (t.includes("gratitude") || t.includes("thanksgiv"))
                                       return { title: "You gave thanks together today.", subtitle: "Grateful couples see God's hand in everything." };
  if (t.includes("trust") || t.includes("faith"))
                                       return { title: "You chose to trust God together today.", subtitle: "Faith built in small moments becomes unshakable over time." };
  if (t.includes("love"))             return { title: "You chose love today.", subtitle: "Love practiced daily becomes the foundation of your marriage." };
  if (t.includes("strength") || t.includes("hardship"))
                                       return { title: "You found strength together today.", subtitle: "The trials you face together only make your bond stronger." };
  if (t.includes("faithfulness") || t.includes("faithful"))
                                       return { title: "You reflected on God's faithfulness today.", subtitle: "He who began a good work in you will carry it through." };
  if (t.includes("unity"))            return { title: "You chose unity today.", subtitle: "Two become one — and today you lived that out." };
  if (t.includes("growing") || t.includes("spiritual"))
                                       return { title: "You grew together spiritually today.", subtitle: "Every seed of faithfulness planted today will bear fruit." };
  const themeName = theme ?? "faith";
  return { title: `You grew closer through ${themeName} today.`, subtitle: "Keep building your marriage one faithful day at a time." };
}

const ENCOURAGEMENTS = [
  "You grew closer to God together today. 🌟",
  "Healthy marriages are built one faithful day at a time.",
  "Small daily habits become lifelong blessings.",
  "Keep choosing each other — every single day.",
  "Every prayer you pray together strengthens your bond.",
  "Your consistency today is building something beautiful.",
  "Grace, love, and faithfulness — you're living it.",
  "The couple that prays together stays together.",
  "You're writing a beautiful story one devotional at a time.",
  "Love rooted in faith grows deeper every season.",
];

function getDailyEncouragement(): string {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return ENCOURAGEMENTS[dayOfYear % ENCOURAGEMENTS.length];
}

// ── Confetti ──────────────────────────────────────────────────────────────────

const CONFETTI_COLORS = ["#A07AFF","#F0427A","#22C55E","#F59E0B","#06B6D4","#F4724A"];

function ConfettiOverlay({ active }: { active: boolean }) {
  const particles = useMemo(() =>
    Array.from({ length: 20 }, (_, i) => ({
      id: i, x: Math.random() * 100,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      delay: Math.random() * 500,
      size: 5 + Math.random() * 8,
      angle: Math.random() * 360,
    })), []);
  const anims = useRef(particles.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (!active) { anims.forEach(a => a.setValue(0)); return; }
    Animated.parallel(anims.map((anim, i) =>
      Animated.sequence([
        Animated.delay(particles[i].delay),
        Animated.timing(anim, { toValue: 1, duration: 1600, useNativeDriver: true }),
      ])
    )).start();
  }, [active]);

  if (!active) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p, i) => {
        const translateY = anims[i].interpolate({ inputRange: [0, 1], outputRange: [-20, 700] });
        const opacity    = anims[i].interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });
        const rotate     = anims[i].interpolate({ inputRange: [0, 1], outputRange: [`${p.angle}deg`, `${p.angle + 360}deg`] });
        return (
          <Animated.View key={p.id} style={{
            position: "absolute", left: `${p.x}%` as any, top: 0,
            width: p.size, height: p.size, borderRadius: p.size / 4,
            backgroundColor: p.color, opacity, transform: [{ translateY }, { rotate }],
          }} />
        );
      })}
    </View>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function SkeletonCard({ colors, height = 120 }: { colors: ThemeColors; height?: number }) {
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.9, duration: 900, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.4, duration: 900, useNativeDriver: true }),
    ])).start();
  }, []);
  return (
    <Animated.View style={{
      opacity: pulse, borderRadius: 20, height,
      backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40",
    }} />
  );
}

// ── Duolingo progress bar ─────────────────────────────────────────────────────
// Width is driven directly by the carousel scroll position so it tracks
// the user's finger in real time, not just after the snap settles.

function ProgressBar({ scrollX, total, currentPage, colors }: {
  scrollX: Animated.Value; total: number; currentPage: number; colors: ThemeColors;
}) {
  const inputRange  = Array.from({ length: total }, (_, i) => i * SW);
  const outputRange = Array.from({ length: total }, (_, i) => `${((i + 1) / total) * 100}%`);
  const barWidth = scrollX.interpolate({ inputRange, outputRange, extrapolate: "clamp" });

  return (
    <View style={{ paddingHorizontal: 28, paddingTop: 10, paddingBottom: 4, gap: 5 }}>
      <View style={{
        height: 10, borderRadius: 5,
        backgroundColor: colors.border + "40",
        overflow: "hidden",
      }}>
        <Animated.View style={{
          height: "100%",
          borderRadius: 5,
          backgroundColor: colors.purple,
          width: barWidth,
        }} />
      </View>
      <Text style={{
        fontSize: 12, fontWeight: "700",
        color: colors.mutedForeground,
        textAlign: "center",
      }}>
        {currentPage + 1} / {total}
      </Text>
    </View>
  );
}

// ── Animated XP counter ───────────────────────────────────────────────────────

function AnimatedCounter({ to, suffix = "", style }: { to: number; suffix?: string; style?: any }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    anim.addListener(({ value }) => setDisplay(Math.round(value)));
    Animated.timing(anim, { toValue: to, duration: 1200, useNativeDriver: false, delay: 400 }).start();
    return () => anim.removeAllListeners();
  }, [to]);

  return <Text style={style}>{display}{suffix}</Text>;
}

// ── Partner sync pill ─────────────────────────────────────────────────────────

function PartnerSyncPill({ partnerName, partnerDone, colors }: {
  partnerName: string; partnerDone: boolean; colors: ThemeColors;
}) {
  if (partnerDone) {
    return (
      <View style={{
        flexDirection: "row", alignItems: "center", gap: 6,
        paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
        backgroundColor: "#22C55E12", borderWidth: 1, borderColor: "#22C55E30",
        alignSelf: "center",
      }}>
        <Ionicons name="checkmark-circle" size={13} color="#22C55E" />
        <Text style={{ fontSize: 11, fontWeight: "700", color: "#22C55E" }}>
          {partnerName} completed this
        </Text>
      </View>
    );
  }
  return (
    <View style={{
      flexDirection: "row", alignItems: "center", gap: 6,
      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
      backgroundColor: colors.border + "20", borderWidth: 1, borderColor: colors.border + "50",
      alignSelf: "center",
    }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#F59E0B" }} />
      <Text style={{ fontSize: 11, fontWeight: "600", color: colors.mutedForeground }}>
        Waiting for {partnerName}…
      </Text>
    </View>
  );
}

// ── Page CTA ──────────────────────────────────────────────────────────────────

function PageCTA({ done, onMark, onContinue, markLabel, colors, accentColor, isLast = false }: {
  done: boolean; onMark: () => void; onContinue: () => void;
  markLabel: string; colors: ThemeColors; accentColor: string; isLast?: boolean;
}) {
  const checkScale = useRef(new Animated.Value(done ? 1 : 0)).current;
  const checkOp    = useRef(new Animated.Value(done ? 1 : 0)).current;

  useEffect(() => {
    if (done) {
      Animated.parallel([
        Animated.spring(checkScale, { toValue: 1, speed: 22, bounciness: 14, useNativeDriver: true }),
        Animated.timing(checkOp, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      checkScale.setValue(0);
      checkOp.setValue(0);
    }
  }, [done]);

  if (!done) {
    return (
      <Pressable onPress={onMark} style={{ borderRadius: 18, overflow: "hidden" }}>
        <LinearGradient
          colors={[accentColor, accentColor + "CC"] as [string, string]}
          style={{ paddingVertical: 18, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        >
          <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
          <Text style={{ fontSize: 17, fontWeight: "800", color: "#fff" }}>{markLabel}</Text>
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <Animated.View style={{ alignItems: "center", transform: [{ scale: checkScale }], opacity: checkOp }}>
        <View style={{
          flexDirection: "row", alignItems: "center", gap: 8,
          paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14,
          backgroundColor: accentColor + "14", borderWidth: 1, borderColor: accentColor + "35",
        }}>
          <Ionicons name="checkmark-circle" size={18} color={accentColor} />
          <Text style={{ fontSize: 15, fontWeight: "800", color: accentColor }}>Complete!</Text>
        </View>
      </Animated.View>
      {!isLast && (
        <Pressable onPress={onContinue} style={{ borderRadius: 18, overflow: "hidden" }}>
          <LinearGradient
            colors={[colors.purple, "#F0427A"] as [string, string]}
            style={{ paddingVertical: 18, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            <Text style={{ fontSize: 17, fontWeight: "800", color: "#fff" }}>Continue</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </LinearGradient>
        </Pressable>
      )}
    </View>
  );
}

// ── Length modal ──────────────────────────────────────────────────────────────

function LengthModal({ visible, current, colors, onSelect, onClose }: {
  visible: boolean; current: DevotionalLength; colors: ThemeColors;
  onSelect: (l: DevotionalLength) => void; onClose: () => void;
}) {
  const OPTIONS: { l: DevotionalLength; emoji: string; label: string; desc: string; sections: string }[] = [
    { l: "2min",  emoji: "⚡",  label: "2 Minutes",  desc: "Perfect for busy mornings",    sections: "Prayer · Scripture · Reflection · Discussion" },
    { l: "5min",  emoji: "⏱️", label: "5 Minutes",  desc: "Recommended daily experience", sections: "Prayer · Scripture · Reflection · Discussion · Closing" },
    { l: "10min", emoji: "🌿", label: "10 Minutes", desc: "Deep dive together",            sections: "All sections + Extra Scripture & Reflection" },
  ];
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }} onPress={onClose}>
        <Pressable
          style={{ backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 48, gap: 16 }}
          onPress={e => e.stopPropagation()}
        >
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 4 }} />
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.foreground }}>Devotional Length</Text>
          {OPTIONS.map(opt => (
            <Pressable
              key={opt.l}
              style={{
                flexDirection: "row", alignItems: "center", gap: 14, padding: 16,
                borderRadius: 16, borderWidth: 1.5,
                borderColor:     current === opt.l ? colors.purple + "60" : colors.border + "50",
                backgroundColor: current === opt.l ? colors.purple + "10" : colors.card,
              }}
              onPress={() => { onSelect(opt.l); onClose(); }}
            >
              <Text style={{ fontSize: 28 }}>{opt.emoji}</Text>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: colors.foreground }}>{opt.label}</Text>
                <Text style={{ fontSize: 12, color: colors.mutedForeground }}>{opt.desc}</Text>
                <Text style={{ fontSize: 10, color: colors.purple, fontWeight: "700", marginTop: 2 }}>{opt.sections}</Text>
              </View>
              {current === opt.l && <Ionicons name="checkmark-circle" size={22} color={colors.purple} />}
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function DevotionalScreen() {
  const insets      = useSafeAreaInsets();
  const router      = useRouter();
  const { colors }  = useTheme();
  const { user, partner } = useUser();
  const { recordActivity } = useStreak();
  const { addXP } = useCompanion();
  const { trackActivity } = useGoals();
  const {
    devotional, loading, generating, myProgress, partnerProgress,
    myResponse, partnerResponse, length, setLength,
    markSection, submitResponse, bothComplete,
  } = useDevotional();
  const { activeChallenges, logGrowTogether } = useChallenges();

  const isPaired    = !!(user && partner);
  const myName      = user?.name    ?? "You";
  const partnerName = partner?.name ?? "Partner";
  const isLoading   = loading || generating;

  // ── Bridge: once both partners finish today's devotional, log it into the
  // active Daily Devotional journey's own history so its day-count/streak
  // keeps advancing — mirrors components/GrowTogetherDashboard.tsx's copy of
  // this same effect (kept there too, for when the dashboard is opened from
  // Grow Together). Guarded against double-counting via recentLogs, so it's
  // safe for both copies to run the same day. ───────────────────────────────
  const devotionalChallenge = activeChallenges.find(c => c.mode === "grow_together" && c.growActivity === "devotional");
  useEffect(() => {
    if (!devotionalChallenge || !bothComplete) return;
    const today = new Date().toISOString().split("T")[0];
    const alreadyLogged = (devotionalChallenge.recentLogs ?? []).some(l => l.date === today);
    if (alreadyLogged) return;
    logGrowTogether(devotionalChallenge.id, 1).catch(() => {});
  }, [devotionalChallenge, bothComplete, logGrowTogether]);

  // ── Page list ─────────────────────────────────────────────────────────────
  // Order: Scripture → Reflection → Prayer → Talk Together → Couple Challenge → Closing Prayer
  const SECTION_PAGES: SectionKey[] = length === "2min"
    ? ["verse", "reflection", "prayer", "conversation"]
    : ["verse", "reflection", "prayer", "conversation", "challenge", "closing_prayer"];

  // Completion is the last page in the carousel
  type PageKey = SectionKey | "complete";
  const ALL_PAGES: PageKey[] = [...SECTION_PAGES, "complete"];
  const TOTAL_PAGES = ALL_PAGES.length;
  const COMPLETION_IDX = TOTAL_PAGES - 1;

  // ── Pager state ───────────────────────────────────────────────────────────
  const scrollRef      = useRef<ScrollView>(null);
  const scrollX        = useRef(new Animated.Value(0)).current;
  const [currentPage, setCurrentPage] = useState(0);
  // Measured height of the carousel area — used to size each card exactly
  const [pageHeight, setPageHeight] = useState(0);
  const hasAutoJumped = useRef(false);

  const goToPage = useCallback((page: number) => {
    const target = Math.max(0, Math.min(page, TOTAL_PAGES - 1));
    scrollRef.current?.scrollTo({ x: target * SW, animated: true });
    setCurrentPage(target);
  }, [TOTAL_PAGES]);

  const onMomentumScrollEnd = useCallback((e: any) => {
    const page = Math.round(e.nativeEvent.contentOffset.x / SW);
    setCurrentPage(Math.max(0, Math.min(page, TOTAL_PAGES - 1)));
  }, [TOTAL_PAGES]);

  // Jump to first incomplete section on load
  useEffect(() => {
    if (!devotional || hasAutoJumped.current || pageHeight === 0) return;
    hasAutoJumped.current = true;
    const firstIncomplete = SECTION_PAGES.findIndex(s => !myProgress[s]);
    const target = firstIncomplete === -1 ? COMPLETION_IDX : firstIncomplete;
    if (target > 0) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ x: target * SW, animated: false });
        setCurrentPage(target);
      }, 60);
    }
  }, [devotional, pageHeight]);

  // Reset carousel when length changes mid-session
  const prevLength = useRef(length);
  useEffect(() => {
    if (prevLength.current === length) return;
    prevLength.current = length;
    hasAutoJumped.current = false;
    scrollRef.current?.scrollTo({ x: 0, animated: false });
    setCurrentPage(0);
  }, [length]);

  // ── UI state ──────────────────────────────────────────────────────────────
  const [showLengthModal, setShowLengthModal] = useState(false);
  const [responseText,    setResponseText]    = useState("");
  const [showPartnerResp, setShowPartnerResp] = useState(false);
  const [isSpeaking,      setIsSpeaking]      = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const prevBothComplete = useRef(false);

  useEffect(() => {
    if (bothComplete && !prevBothComplete.current) {
      setShowCelebration(true);
      recordActivity();
      addXP("devotional-complete");
    }
    prevBothComplete.current = bothComplete;
  }, [bothComplete]);

  useEffect(() => {
    if (myResponse) setResponseText(myResponse);
  }, [myResponse]);

  // ── Fade-in when content is ready ─────────────────────────────────────────
  const fadeAnim     = useRef(new Animated.Value(0)).current;
  const waitingPulse = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (!isLoading && devotional) {
      Animated.timing(fadeAnim, { toValue: 1, duration: 380, useNativeDriver: true }).start();
    }
  }, [isLoading, devotional]);

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(waitingPulse, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(waitingPulse, { toValue: 0.5, duration: 800, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleMark = useCallback((section: SectionKey) => {
    if (!myProgress[section]) {
      markSection(section);
      addXP("devotional-section");
      Vibration.vibrate(50);
      // Auto-update any matching goals — idempotent, safe to call every section
      if (section === "prayer" || section === "closing_prayer") {
        trackActivity("prayer");
      }
      trackActivity("devotional");
    }
  }, [myProgress, markSection, addXP, trackActivity]);

  const handleSubmitResponse = useCallback(async () => {
    if (!responseText.trim()) return;
    await submitResponse(responseText.trim());
    Vibration.vibrate(50);
  }, [responseText, submitResponse]);

  const toggleSpeech = useCallback(() => {
    if (!devotional) return;
    if (isSpeaking) {
      Speech.stop(); setIsSpeaking(false);
    } else {
      Speech.speak(`${devotional.content.reference}. ${devotional.content.verse}`, {
        rate: 0.85,
        onDone:  () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
      setIsSpeaking(true);
    }
  }, [devotional, isSpeaking]);

  const shareVerse = useCallback(() => {
    if (!devotional) return;
    Share.share({ message: `"${devotional.content.verse}" — ${devotional.content.reference}\n\nFrom today's Us+ devotional 💑` });
  }, [devotional]);

  const handleBack = () => {
    if (currentPage === 0) router.back();
    else goToPage(currentPage - 1);
  };

  // ── Misc ──────────────────────────────────────────────────────────────────
  const dateLabel   = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const completedFlags = [...SECTION_PAGES.map(s => myProgress[s]), bothComplete];

  // ── Card renderers ────────────────────────────────────────────────────────

  function renderVerseCard(h: number) {
    if (!devotional) return null;
    return (
      <View key="verse" style={{ width: SW, height: h }}>
        <LinearGradient
          colors={[colors.purple + "18", colors.purple + "06", "transparent"] as any}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 0.55 }}
        />
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 32, paddingTop: 20, paddingBottom: 36 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Verse content — vertically centered in available space */}
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 0 }}>
            {/* Decorative open-quote */}
            <Text style={{
              fontSize: 100, lineHeight: 80, fontWeight: "800",
              color: colors.purple, opacity: 0.13,
              alignSelf: "flex-start", marginLeft: -8, marginBottom: -8,
            }}>"</Text>

            {/* Reference */}
            <Text style={{
              fontSize: 11, fontWeight: "800", letterSpacing: 2, textTransform: "uppercase",
              color: colors.purple, textAlign: "center", marginBottom: 18,
            }}>
              {devotional.content.reference}
            </Text>

            {/* Verse text */}
            <Text style={{
              fontSize: 26, fontWeight: "600", lineHeight: 42,
              fontStyle: "italic", textAlign: "center",
              color: colors.foreground, letterSpacing: -0.3,
            }}>
              {devotional.content.verse}
            </Text>
          </View>

          {/* Listen / Share */}
          <View style={{ flexDirection: "row", gap: 10, justifyContent: "center", marginTop: 28 }}>
            <Pressable
              onPress={toggleSpeech}
              style={{
                flexDirection: "row", alignItems: "center", gap: 6,
                paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
                borderWidth: 1, borderColor: colors.purple + "35",
                backgroundColor: colors.purple + "10",
              }}
            >
              <Ionicons name={isSpeaking ? "pause-circle-outline" : "volume-medium-outline"} size={16} color={colors.purple} />
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.purple }}>{isSpeaking ? "Stop" : "Listen"}</Text>
            </Pressable>
            <Pressable
              onPress={shareVerse}
              style={{
                flexDirection: "row", alignItems: "center", gap: 6,
                paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
                borderWidth: 1, borderColor: colors.purple + "35",
                backgroundColor: colors.purple + "10",
              }}
            >
              <Ionicons name="share-outline" size={16} color={colors.purple} />
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.purple }}>Share</Text>
            </Pressable>
          </View>

          {/* Partner pill */}
          {isPaired && (
            <View style={{ marginTop: 16, marginBottom: 4 }}>
              <PartnerSyncPill partnerName={partnerName} partnerDone={partnerProgress.verse} colors={colors} />
            </View>
          )}

          <View style={{ marginTop: isPaired ? 12 : 24 }}>
            <PageCTA
              done={myProgress.verse}
              onMark={() => handleMark("verse")}
              onContinue={() => goToPage(currentPage + 1)}
              markLabel="Mark Verse Read"
              colors={colors}
              accentColor={SECTION_COLORS.verse}
              isLast={true}
            />
          </View>
        </ScrollView>
      </View>
    );
  }

  function renderReflectionCard(h: number) {
    if (!devotional) return null;
    return (
      <View key="reflection" style={{ width: SW, height: h }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 36, gap: 16 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ fontSize: 28 }}>✨</Text>
            <Text style={{ fontSize: 22, fontWeight: "800", letterSpacing: -0.5, color: SECTION_COLORS.reflection, flex: 1 }}>
              Today's Reflection
            </Text>
          </View>

          {devotional.content.reflectionParagraphs.map((p, i) => (
            <Text key={i} style={{ fontSize: 15, lineHeight: 25, color: colors.foreground }}>{p}</Text>
          ))}

          {length === "10min" && devotional.content.personalReflection && (
            <View style={{ borderRadius: 14, padding: 14, borderWidth: 1, gap: 8, backgroundColor: colors.gold + "08", borderColor: colors.gold + "20" }}>
              <Text style={{ fontSize: 9, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, color: colors.gold }}>
                Personal Reflection
              </Text>
              <Text style={{ fontSize: 15, lineHeight: 24, color: colors.foreground }}>
                {devotional.content.personalReflection}
              </Text>
            </View>
          )}

          {isPaired && <PartnerSyncPill partnerName={partnerName} partnerDone={partnerProgress.reflection} colors={colors} />}

          <PageCTA
            done={myProgress.reflection}
            onMark={() => handleMark("reflection")}
            onContinue={() => goToPage(currentPage + 1)}
            markLabel="I've Reflected"
            colors={colors}
            accentColor={SECTION_COLORS.reflection}
            isLast={true}
          />
        </ScrollView>
      </View>
    );
  }

  function renderPrayerCard(h: number) {
    if (!devotional) return null;
    return (
      <View key="prayer" style={{ width: SW, height: h }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 36, gap: 16 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ fontSize: 28 }}>🙏</Text>
            <Text style={{ fontSize: 22, fontWeight: "800", letterSpacing: -0.5, color: SECTION_COLORS.prayer, flex: 1 }}>
              {"Pray Together"}
            </Text>
          </View>

          <Text style={{ fontSize: 13, lineHeight: 20, fontStyle: "italic", color: colors.mutedForeground }}>
            {"Find a quiet moment together and pray this prayer."}
          </Text>

          <View style={{ borderRadius: 16, padding: 20, borderWidth: 1, backgroundColor: colors.gold + "08", borderColor: colors.gold + "20" }}>
            <Text style={{ fontSize: 16, lineHeight: 28, fontStyle: "italic", color: colors.foreground }}>
              {devotional.content.prayer}
            </Text>
          </View>

          {length === "10min" && devotional.content.additionalScripture && (
            <View style={{ borderRadius: 14, padding: 14, borderWidth: 1, gap: 8, backgroundColor: colors.purple + "08", borderColor: colors.purple + "20" }}>
              <Text style={{ fontSize: 9, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, color: colors.purple }}>
                {"Additional Scripture"}
              </Text>
              <Text style={{ fontSize: 14, lineHeight: 22, fontStyle: "italic", color: colors.foreground }}>
                {devotional.content.additionalScripture}
              </Text>
            </View>
          )}

          {isPaired && <PartnerSyncPill partnerName={partnerName} partnerDone={partnerProgress.prayer} colors={colors} />}

          <PageCTA
            done={myProgress.prayer}
            onMark={() => handleMark("prayer")}
            onContinue={() => goToPage(currentPage + 1)}
            markLabel="We Prayed Together"
            colors={colors}
            accentColor={SECTION_COLORS.prayer}
            isLast={true}
          />
        </ScrollView>
      </View>
    );
  }

  function renderConversationCard(h: number) {
    if (!devotional) return null;
    return (
      <View key="conversation" style={{ width: SW, height: h }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 36, gap: 16 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ fontSize: 28 }}>💬</Text>
            <Text style={{ fontSize: 22, fontWeight: "800", letterSpacing: -0.5, color: SECTION_COLORS.conversation, flex: 1 }}>
              Talk Together
            </Text>
          </View>

          <View style={{ borderRadius: 14, padding: 16, borderWidth: 1, backgroundColor: "#06B6D410", borderColor: "#06B6D430" }}>
            <Text style={{ fontSize: 17, fontWeight: "700", lineHeight: 26, color: colors.foreground }}>
              {devotional.content.conversationPrompt}
            </Text>
          </View>

          <Text style={{ fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6, color: colors.mutedForeground }}>
            Your response
          </Text>

          {myProgress.conversation ? (
            <View style={{ borderRadius: 14, padding: 14, borderWidth: 1, backgroundColor: "#06B6D410", borderColor: "#06B6D430" }}>
              <Text style={{ fontSize: 14, lineHeight: 22, color: colors.foreground }}>
                {myResponse || "You marked this complete."}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <TextInput
                style={{
                  borderRadius: 14, borderWidth: 1.5, padding: 14,
                  fontSize: 14, lineHeight: 22, minHeight: 80,
                  backgroundColor: colors.background,
                  borderColor: "#06B6D440", color: colors.foreground,
                }}
                value={responseText}
                onChangeText={setResponseText}
                placeholder="Share your thoughts…"
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
              <Pressable
                style={{ borderRadius: 16, overflow: "hidden", opacity: responseText.trim() ? 1 : 0.4 }}
                disabled={!responseText.trim()}
                onPress={handleSubmitResponse}
              >
                <LinearGradient
                  colors={["#06B6D4", "#3B82F6"] as [string, string]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 }}
                >
                  <Ionicons name="send" size={16} color="#fff" />
                  <Text style={{ fontSize: 15, fontWeight: "800", color: "#fff" }}>Share Response</Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                style={{ paddingHorizontal: 16, padding: 13, borderRadius: 13, borderWidth: 1, alignItems: "center", borderColor: colors.border + "50" }}
                onPress={() => handleMark("conversation")}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.mutedForeground }}>Skip for now</Text>
              </Pressable>
            </View>
          )}

          {isPaired && (
            <View style={{ borderRadius: 14, padding: 14, borderWidth: 1, backgroundColor: colors.card, borderColor: colors.border + "40" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: "#F0427A", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#fff" }}>{partnerName.charAt(0).toUpperCase()}</Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: "700", flex: 1, color: colors.foreground }}>{partnerName}</Text>
                {partnerProgress.conversation
                  ? <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, backgroundColor: "#22C55E14", borderColor: "#22C55E35" }}>
                      <Text style={{ fontSize: 10, fontWeight: "800", color: "#22C55E" }}>Answered</Text>
                    </View>
                  : <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, backgroundColor: colors.border + "30", borderColor: colors.border + "50" }}>
                      <Text style={{ fontSize: 10, fontWeight: "700", color: colors.mutedForeground }}>Waiting…</Text>
                    </View>
                }
              </View>
              {partnerResponse ? (
                showPartnerResp ? (
                  <Text style={{ fontSize: 14, lineHeight: 22, color: colors.foreground }}>{partnerResponse}</Text>
                ) : (
                  <Pressable onPress={() => setShowPartnerResp(true)}>
                    <Text style={{ fontSize: 12, color: "#06B6D4", fontWeight: "700" }}>
                      {partnerName} answered. Tap to read →
                    </Text>
                  </Pressable>
                )
              ) : (
                <Animated.View style={{ flexDirection: "row", alignItems: "center", gap: 8, opacity: waitingPulse }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#F59E0B" }} />
                  <Text style={{ fontSize: 12, color: colors.mutedForeground, fontWeight: "600" }}>
                    Waiting for {partnerName} to respond…
                  </Text>
                </Animated.View>
              )}
            </View>
          )}

          {myProgress.conversation && (
            <View style={{ gap: 12 }}>
              <PageCTA
                done={true}
                onMark={() => {}}
                onContinue={() => goToPage(currentPage + 1)}
                markLabel=""
                colors={colors}
                accentColor={SECTION_COLORS.conversation}
                isLast={true}
              />
              {length === "2min" && (
                <Pressable style={{ borderRadius: 18, overflow: "hidden" }} onPress={() => goToPage(COMPLETION_IDX)}>
                  <LinearGradient
                    colors={[colors.purple, "#F0427A"] as [string, string]}
                    style={{ paddingVertical: 18, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  >
                    <Text style={{ fontSize: 17, fontWeight: "800", color: "#fff" }}>{"✨ Finish Devotional"}</Text>
                  </LinearGradient>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  function renderChallengeCard(h: number) {
    if (!devotional) return null;
    return (
      <View key="challenge" style={{ width: SW, height: h }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 36, gap: 16 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ fontSize: 28 }}>❤️</Text>
            <Text style={{ fontSize: 22, fontWeight: "800", letterSpacing: -0.5, color: SECTION_COLORS.challenge, flex: 1 }}>
              Couple Challenge
            </Text>
          </View>

          <Text style={{ fontSize: 13, lineHeight: 20, fontStyle: "italic", color: colors.mutedForeground }}>
            Do this together today. It only takes a moment.
          </Text>

          <View style={{ borderRadius: 16, padding: 20, borderWidth: 1, backgroundColor: colors.primary + "10", borderColor: colors.primary + "25" }}>
            <Text style={{ fontSize: 16, fontWeight: "700", lineHeight: 26, color: colors.foreground }}>
              {devotional.content.challenge}
            </Text>
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, backgroundColor: "#F59E0B12", borderColor: "#F59E0B30" }}>
              <Text style={{ fontSize: 12 }}>🔥</Text>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#F59E0B" }}>Faith Streak</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }}>
              <Text style={{ fontSize: 12 }}>❤️</Text>
              <Text style={{ fontSize: 10, fontWeight: "700", color: colors.primary }}>Relationship XP</Text>
            </View>
          </View>

          {isPaired && <PartnerSyncPill partnerName={partnerName} partnerDone={partnerProgress.challenge} colors={colors} />}

          <PageCTA
            done={myProgress.challenge}
            onMark={() => handleMark("challenge")}
            onContinue={() => goToPage(currentPage + 1)}
            markLabel="We Did It! ✓"
            colors={colors}
            accentColor={SECTION_COLORS.challenge}
            isLast={true}
          />
        </ScrollView>
      </View>
    );
  }

  function renderClosingPrayerCard(h: number) {
    if (!devotional) return null;
    const closingPrayer = devotional.content.closingPrayer ??
      `Heavenly Father,\n\nThank You for speaking to us through Your Word today.\n\nHelp us carry what we've learned into the rest of our day — in the way we speak to each other, the way we serve one another, and the way we reflect Your love in our home.\n\nMay today's devotional not end here, but continue shaping us into the husband and wife You created us to be.\n\nIn Jesus' name,\nAmen.`;

    return (
      <View key="closing_prayer" style={{ width: SW, height: h }}>
        <LinearGradient
          colors={[colors.purple + "18", colors.purple + "06", "transparent"] as any}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 0.6 }}
        />
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 28, paddingBottom: 40, gap: 20, flexGrow: 1, justifyContent: "center" }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ alignItems: "center", gap: 8 }}>
            <Text style={{ fontSize: 36 }}>{"🙏"}</Text>
            <Text style={{ fontSize: 22, fontWeight: "900", letterSpacing: -0.5, color: colors.purple, textAlign: "center" }}>
              {"Closing Prayer"}
            </Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", fontStyle: "italic" }}>
              {"End together with one voice lifted to God."}
            </Text>
          </View>

          <LinearGradient
            colors={[colors.purple + "12", colors.gold + "08"] as any}
            style={{ borderRadius: 20, padding: 24, borderWidth: 1, borderColor: colors.purple + "25" }}
          >
            <Text style={{ fontSize: 16, lineHeight: 30, fontStyle: "italic", color: colors.foreground, textAlign: "center" }}>
              {closingPrayer}
            </Text>
          </LinearGradient>

          {isPaired && <PartnerSyncPill partnerName={partnerName} partnerDone={partnerProgress.closing_prayer} colors={colors} />}

          <View style={{ gap: 12 }}>
            <PageCTA
              done={myProgress.closing_prayer}
              onMark={() => handleMark("closing_prayer")}
              onContinue={() => goToPage(COMPLETION_IDX)}
              markLabel="Amen 🙏"
              colors={colors}
              accentColor={colors.purple}
              isLast={true}
            />
            {myProgress.closing_prayer && (
              <Pressable style={{ borderRadius: 18, overflow: "hidden" }} onPress={() => goToPage(COMPLETION_IDX)}>
                <LinearGradient
                  colors={[colors.purple, "#F0427A"] as [string, string]}
                  style={{ paddingVertical: 18, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                >
                  <Text style={{ fontSize: 17, fontWeight: "800", color: "#fff" }}>{"✨ Finish Devotional"}</Text>
                </LinearGradient>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </View>
    );
  }

  function renderCompletionCard(h: number) {
    const { title: completionTitle, subtitle: completionSub } = getCompletionMessages(devotional?.content.theme);
    return (
      <View key="complete" style={{ width: SW, height: h }}>
        <ConfettiOverlay active={true} />
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 32, paddingBottom: 40, gap: 18, alignItems: "center" }}
          showsVerticalScrollIndicator={false}
        >
          {/* Glowing celebration circle */}
          <LinearGradient
            colors={[colors.purple + "40", colors.primary + "30"] as [string, string]}
            style={{ width: 100, height: 100, borderRadius: 50, alignItems: "center", justifyContent: "center", shadowColor: colors.purple, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 24 }}
          >
            <Text style={{ fontSize: 52 }}>{"✨"}</Text>
          </LinearGradient>

          <Text style={{ fontSize: 13, fontWeight: "800", textTransform: "uppercase" as const, letterSpacing: 1.5, color: colors.purple, textAlign: "center" }}>
            {"Today's Devotional Complete"}
          </Text>
          <Text style={{ fontSize: 24, fontWeight: "900", textAlign: "center", letterSpacing: -0.5, color: colors.foreground, lineHeight: 32 }}>
            {completionTitle}
          </Text>
          <Text style={{ fontSize: 15, textAlign: "center", lineHeight: 23, color: colors.mutedForeground, fontStyle: "italic" }}>
            {completionSub}
          </Text>

          {/* Section checklist — all green */}
          <View style={{ width: "100%", borderRadius: 18, borderWidth: 1, padding: 16, gap: 12, backgroundColor: colors.card, borderColor: "#22C55E25" }}>
            {SECTION_PAGES.map(s => (
              <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
                <Text style={{ fontSize: 15, fontWeight: "600", flex: 1, color: colors.foreground }}>
                  {SECTION_LABELS[s]}
                </Text>
              </View>
            ))}
          </View>

          {/* Animated XP chips */}
          <View style={{ flexDirection: "row", gap: 10, width: "100%" }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, backgroundColor: colors.primary + "14", borderColor: colors.primary + "30" }}>
              <Text style={{ fontSize: 16 }}>{"❤️"}</Text>
              <AnimatedCounter to={10} suffix=" XP" style={{ fontSize: 11, fontWeight: "800", color: colors.primary }} />
            </View>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, backgroundColor: "#F59E0B14", borderColor: "#F59E0B30" }}>
              <Text style={{ fontSize: 16 }}>{"🔥"}</Text>
              <AnimatedCounter to={1} suffix=" Day" style={{ fontSize: 11, fontWeight: "800", color: "#F59E0B" }} />
            </View>
          </View>

          <Pressable style={{ width: "100%", borderRadius: 18, overflow: "hidden" }} onPress={() => router.back()}>
            <LinearGradient
              colors={[colors.primary, colors.accent] as [string, string]}
              style={{ paddingVertical: 18, alignItems: "center" }}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            >
              <Text style={{ fontSize: 17, fontWeight: "800", color: "#fff" }}>{"Done 🎉"}</Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* ── Header ── */}
      <LinearGradient
        colors={[colors.purple + "20", colors.background] as [string, string]}
        style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 12 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable onPress={handleBack} hitSlop={16} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
            <Text style={{ fontSize: 17, fontWeight: "800", letterSpacing: -0.3, color: colors.foreground }}>
              {!isLoading && devotional
                ? (currentPage < SECTION_PAGES.length ? SECTION_LABELS[SECTION_PAGES[currentPage]] : "Complete!")
                : "Daily Devotional"}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: "500", color: colors.mutedForeground }}>{dateLabel}</Text>
          </View>
          <Pressable
            onPress={() => setShowLengthModal(true)}
            hitSlop={16}
            style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center", borderColor: colors.purple + "40", backgroundColor: colors.purple + "12" }}
          >
            <Text style={{ fontSize: 11, fontWeight: "800", color: colors.purple }}>
              {length === "2min" ? "2m" : length === "5min" ? "5m" : "10m"}
            </Text>
          </Pressable>
        </View>
      </LinearGradient>

      {/* ── Loading state ── */}
      {isLoading && (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 48, gap: 14 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, backgroundColor: colors.purple + "12", borderColor: colors.purple + "25" }}>
            <Text style={{ fontSize: 18 }}>🙏</Text>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.purple, flex: 1, lineHeight: 19 }}>
              Preparing today's devotional…
            </Text>
          </View>
          <SkeletonCard colors={colors} height={160} />
          <SkeletonCard colors={colors} height={130} />
          <SkeletonCard colors={colors} height={110} />
        </ScrollView>
      )}

      {/* ── Carousel ── */}
      {!isLoading && devotional && (
        <>
          {/* This View measures the available vertical space for each card */}
          <Animated.View
            style={{ flex: 1, opacity: fadeAnim }}
            onLayout={e => {
              const h = e.nativeEvent.layout.height;
              if (h > 0 && h !== pageHeight) setPageHeight(h);
            }}
          >
            {pageHeight > 0 && (
              <ScrollView
                ref={scrollRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                bounces={false}
                scrollEventThrottle={16}
                onScroll={Animated.event(
                  [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                  { useNativeDriver: false }
                )}
                onMomentumScrollEnd={onMomentumScrollEnd}
                snapToInterval={SW}
                snapToAlignment="start"
                decelerationRate="fast"
                style={{ flex: 1 }}
                contentContainerStyle={{ flexDirection: "row" }}
              >
                {renderVerseCard(pageHeight)}
                {renderReflectionCard(pageHeight)}
                {renderPrayerCard(pageHeight)}
                {renderConversationCard(pageHeight)}
                {length !== "2min" && renderChallengeCard(pageHeight)}
                {length !== "2min" && renderClosingPrayerCard(pageHeight)}
                {renderCompletionCard(pageHeight)}
              </ScrollView>
            )}
          </Animated.View>

          {/* ── Duolingo progress bar — fixed below carousel ── */}
          <ProgressBar scrollX={scrollX} total={TOTAL_PAGES} currentPage={currentPage} colors={colors} />
          <View style={{ height: Math.max(insets.bottom, 8) }} />
        </>
      )}

      {/* ── Celebration modal ── */}
      <Modal
        visible={showCelebration}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCelebration(false)}
      >
        <ConfettiOverlay active={showCelebration} />
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.75)", alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
          <View style={{ borderRadius: 28, padding: 28, gap: 18, width: "100%", alignItems: "center", backgroundColor: colors.card, shadowColor: colors.purple, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.25, shadowRadius: 32, elevation: 20 }}>
            <LinearGradient
              colors={[colors.purple + "30", colors.primary + "20"] as [string, string]}
              style={{ width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ fontSize: 44 }}>{"✨"}</Text>
            </LinearGradient>
            <Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase" as const, letterSpacing: 1.5, color: colors.purple, textAlign: "center" }}>
              {"✨ Devotional Complete!"}
            </Text>
            <Text style={{ fontSize: 22, fontWeight: "900", textAlign: "center", letterSpacing: -0.5, color: colors.foreground, lineHeight: 30 }}>
              {getCompletionMessages(devotional?.content.theme).title}
            </Text>
            <Text style={{ fontSize: 14, textAlign: "center", lineHeight: 22, color: colors.mutedForeground, fontStyle: "italic" }}>
              {getCompletionMessages(devotional?.content.theme).subtitle}
            </Text>
            <View style={{ flexDirection: "row", gap: 10, width: "100%" }}>
              <View style={{ flex: 1, alignItems: "center", gap: 4, padding: 14, borderRadius: 14, borderWidth: 1, backgroundColor: colors.primary + "14", borderColor: colors.primary + "30" }}>
                <Text style={{ fontSize: 20 }}>{"❤️"}</Text>
                <AnimatedCounter to={10} suffix=" XP" style={{ fontSize: 14, fontWeight: "900", color: colors.primary }} />
                <Text style={{ fontSize: 10, fontWeight: "700", color: colors.primary, opacity: 0.75 }}>{"Relationship"}</Text>
              </View>
              <View style={{ flex: 1, alignItems: "center", gap: 4, padding: 14, borderRadius: 14, borderWidth: 1, backgroundColor: "#F59E0B14", borderColor: "#F59E0B30" }}>
                <Text style={{ fontSize: 20 }}>{"🔥"}</Text>
                <AnimatedCounter to={1} suffix=" Day" style={{ fontSize: 14, fontWeight: "900", color: "#F59E0B" }} />
                <Text style={{ fontSize: 10, fontWeight: "700", color: "#F59E0B", opacity: 0.75 }}>{"Faith Streak"}</Text>
              </View>
            </View>
            <Pressable style={{ width: "100%", borderRadius: 16, overflow: "hidden" }} onPress={() => { setShowCelebration(false); router.back(); }}>
              <LinearGradient
                colors={[colors.primary, colors.accent] as [string, string]}
                style={{ paddingVertical: 16, alignItems: "center" }}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              >
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>{"Amazing! 🎉"}</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ── Length modal ── */}
      <LengthModal
        visible={showLengthModal}
        current={length}
        colors={colors}
        onSelect={setLength}
        onClose={() => setShowLengthModal(false)}
      />
    </KeyboardAvoidingView>
  );
}

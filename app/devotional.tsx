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
import { ShareCardImage, type ShareCardHandle } from "../components/ShareCardImage";
import { shareCardImage } from "../lib/shareImage";
import { verseCard } from "../lib/shareCard";
import {
  Animated, Image, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, Share, StyleSheet, Text, TextInput, Vibration, View, Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { ScriptureBackdrop } from "../components/ScriptureBackdrop";
import { ReflectionBackdrop } from "../components/ReflectionBackdrop";
import { PrayerBackdrop } from "../components/PrayerBackdrop";
import { CardScene } from "../components/CardScene";
import { ClosingPrayerBackdrop } from "../components/ClosingPrayerBackdrop";
import { useReducedMotion } from "../lib/useReducedMotion";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useDevotional, DevotionalLength, SectionKey } from "../context/DevotionalContext";
import { useStreak } from "../context/StreakContext";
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
  challenge:      "Couple Challenge",
  closing_prayer: "Closing Prayer",
};

function getCompletionMessages(theme: string | undefined): { title: string; subtitle: string } {
  const t = (theme ?? "").toLowerCase();
  if (t.includes("humil"))            return { title: "You chose humility over pride today.", subtitle: "May that humility continue shaping your marriage this week." };
  if (t.includes("forgiv"))           return { title: "You chose forgiveness today.", subtitle: "Every act of grace strengthens your relationship." };
  if (t.includes("patience") || t.includes("patient"))
                                       return { title: "You practiced patience together today.", subtitle: "God grows strong marriages one faithful day at a time." };
  if (t.includes("serv"))             return { title: "You served each other with love today.", subtitle: "Small acts of service build lasting marriages." };
  if (t.includes("gratitude") || t.includes("thanksgiv"))
                                       return { title: "You gave thanks together today.", subtitle: "Gratitude trains you to see God's hand in everything." };
  if (t.includes("trust") || t.includes("faith"))
                                       return { title: "You chose to trust God together today.", subtitle: "Faith built in small moments becomes unshakable over time." };
  if (t.includes("love"))             return { title: "You chose love today.", subtitle: "Love practiced daily becomes the foundation of your marriage." };
  if (t.includes("strength") || t.includes("hardship"))
                                       return { title: "You found strength together today.", subtitle: "The trials you face now are shaping who you're becoming." };
  if (t.includes("faithfulness") || t.includes("faithful"))
                                       return { title: "You reflected on God's faithfulness today.", subtitle: "He who began a good work in you will carry it through." };
  if (t.includes("unity"))            return { title: "You chose unity today.", subtitle: "Two become one — and today you lived that out." };
  if (t.includes("growing") || t.includes("spiritual"))
                                       return { title: "You grew together spiritually today.", subtitle: "Every seed of faithfulness planted today will bear fruit." };
  const themeName = theme ?? "faith";
  return { title: `You grew closer through ${themeName} today.`, subtitle: "Keep building your marriage one faithful day at a time." };
}

// One concise, memorable takeaway per devotional theme — the "Today's Takeaway"
// card summarizes the day into a single sentence couples can carry with them.
// Derived from the devotional's own `theme` (substring-matched like the
// completion copy) so it adapts to each day without any new Firestore data.
function getReflectionTakeaway(theme: string | undefined): string {
  const t = (theme ?? "").toLowerCase();
  if (t.includes("gratitude") || t.includes("thanksgiv")) return "Gratitude turns what you have into enough — thank God together for one thing today.";
  if (t.includes("trust") || t.includes("faith"))         return "Trust grows when you choose God's wisdom over your own understanding.";
  if (t.includes("patience") || t.includes("patient"))    return "Love is patient — choose one small, gentle act toward each other today.";
  if (t.includes("forgiv") || t.includes("grace"))        return "Grace given freely today heals what pride would keep broken.";
  if (t.includes("strength") || t.includes("hardship"))   return "The trials you carry together today are quietly making your bond unbreakable.";
  if (t.includes("faithfulness") || t.includes("faithful")) return "God has been faithful before — rest together in the truth that He still is.";
  if (t.includes("unity"))                                return "Two hearts moving as one honor the God who joined them — choose unity today.";
  if (t.includes("growing") || t.includes("spiritual"))   return "Every small step of faith today plants roots that will hold you for a lifetime.";
  if (t.includes("love"))                                 return "Love practiced in the small moments today becomes the foundation of your marriage.";
  return "Carry today's truth into one small, faithful choice before the day ends.";
}

// Shown once both partners have prayed — a quiet, day-stable encouragement.
const PRAYER_ENCOURAGEMENTS = [
  "Prayer changes hearts before it changes circumstances.",
  "You just spent time with God together.",
  "Faith grows one prayer at a time.",
  "The couple that prays together grows together.",
];
function getPrayerEncouragement(): string {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return PRAYER_ENCOURAGEMENTS[dayOfYear % PRAYER_ENCOURAGEMENTS.length];
}

// Shown once both partners have shared their reflection — rotates daily.
const CONVERSATION_ENCOURAGEMENTS = [
  "Great conversations build stronger marriages.",
  "Understanding begins with listening.",
  "The more you share, the closer you grow.",
  "Every honest word is a step toward each other.",
];
function getConversationEncouragement(): string {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return CONVERSATION_ENCOURAGEMENTS[dayOfYear % CONVERSATION_ENCOURAGEMENTS.length];
}

// "Why this matters" for the Couple Challenge — one short line tying the day's
// theme to action. Derived from the devotional's own `theme` (no new data).
function getChallengeWhy(theme: string | undefined): string {
  const t = (theme ?? "").toLowerCase();
  if (t.includes("gratitude") || t.includes("thanksgiv")) return "Gratitude becomes real the moment you put it into action.";
  if (t.includes("trust") || t.includes("faith"))         return "Small acts of obedience build lasting habits of faith.";
  if (t.includes("patience") || t.includes("patient"))    return "Patience is practiced, not just felt — today you live it out.";
  if (t.includes("forgiv") || t.includes("grace"))        return "Grace grows stronger the moment you choose to extend it.";
  if (t.includes("strength") || t.includes("hardship"))   return "Strength is built in the small things you do together today.";
  if (t.includes("faithfulness") || t.includes("faithful")) return "Faithfulness is proven in the ordinary actions of an ordinary day.";
  if (t.includes("unity"))                                return "Unity is forged by moving toward each other, one action at a time.";
  if (t.includes("growing") || t.includes("spiritual"))   return "Today's challenge turns today's lesson into lasting growth.";
  if (t.includes("love"))                                 return "Love is a verb — today's mission is where it takes shape.";
  return "Today's challenge turns today's lesson into action.";
}

// Shown once both partners finish the Closing Prayer — rotates daily.
const CLOSING_ENCOURAGEMENTS = [
  "May God's peace go with both of you today.",
  "Every day spent seeking God together strengthens your marriage.",
  "The strongest marriages are built one faithful day at a time.",
  "Rest in this: you sought God together today.",
];
function getClosingEncouragement(): string {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return CLOSING_ENCOURAGEMENTS[dayOfYear % CLOSING_ENCOURAGEMENTS.length];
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

// ── Scripture (immersive) partner presence ─────────────────────────────────────
// Meaningful partner status with their real avatar, over the dawn artwork. State
// is conveyed by icon + text (never color alone) and never reveals private data.

function ScripturePartnerPresence({ name, photo, done, onArt, onArtSoft, glassBg, glassBorder }: {
  name: string; photo?: string; done: boolean;
  onArt: string; onArtSoft: string; glassBg: string; glassBorder: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={done ? `${name} completed Scripture` : `${name} hasn't read this yet`}
      style={{
        flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 9,
        paddingLeft: 6, paddingRight: 14, paddingVertical: 6, borderRadius: 22,
        backgroundColor: glassBg, borderWidth: 1, borderColor: glassBorder,
      }}
    >
      <View style={{ width: 26, height: 26, borderRadius: 13, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.22)" }}>
        {photo
          ? <Image source={{ uri: photo }} style={{ width: 26, height: 26 }} />
          : <Text style={{ fontSize: 12, fontWeight: "800", color: onArt }}>{name.charAt(0).toUpperCase()}</Text>}
      </View>
      <Text style={{ fontSize: 12.5, fontWeight: "700", color: onArtSoft }}>
        {done ? `${name} completed Scripture` : `${name} hasn’t read this yet`}
      </Text>
      {done && <Ionicons name="checkmark-circle" size={15} color="#6EE7A6" />}
    </View>
  );
}

// ── Scripture (immersive) primary action ────────────────────────────────────────
// "Mark Scripture Read" → "Scripture Read". The checkmark scales in once on the
// false→true transition (respecting Reduce Motion). Duplicate writes are
// prevented upstream by handleMark's `if (!myProgress.verse)` guard, and once
// done the control is static text (no onPress).

function ScriptureCTA({ done, onMark, reducedMotion }: { done: boolean; onMark: () => void; reducedMotion: boolean }) {
  const scale = useRef(new Animated.Value(done ? 1 : 0.6)).current;
  const op    = useRef(new Animated.Value(done ? 1 : 0)).current;
  const prev  = useRef(done);

  useEffect(() => {
    if (done && !prev.current && !reducedMotion) {
      scale.setValue(0.6); op.setValue(0);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, speed: 18, bounciness: 10, useNativeDriver: true }),
        Animated.timing(op, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else if (done) {
      scale.setValue(1); op.setValue(1);
    }
    prev.current = done;
  }, [done, reducedMotion]);

  if (done) {
    return (
      <View
        accessible accessibilityRole="text" accessibilityLabel="Scripture read"
        style={{ borderRadius: 26, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.34)" }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingVertical: 17 }}>
          <Animated.View style={{ opacity: op, transform: [{ scale }] }}>
            <Ionicons name="checkmark-circle" size={22} color="#FFFFFF" />
          </Animated.View>
          <Text style={{ fontSize: 17, fontWeight: "800", color: "#FFFFFF" }}>Scripture Read</Text>
        </View>
      </View>
    );
  }

  return (
    <Pressable onPress={onMark} accessibilityRole="button" accessibilityLabel="Mark Scripture read" style={{ borderRadius: 26, overflow: "hidden" }}>
      <View style={{ backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingVertical: 17 }}>
        <Ionicons name="checkmark-circle-outline" size={20} color="#1E1B33" />
        <Text style={{ fontSize: 17, fontWeight: "800", color: "#1E1B33" }}>Mark Scripture Read</Text>
      </View>
    </Pressable>
  );
}

// ── Immersive partner status (generic) ──────────────────────────────────────────
// Reusable presence chip over immersive artwork: partner avatar + a caller-chosen
// label, with a checkmark when `complete`. State is icon + text (never color
// alone) and reveals no private content. Used by the Reflection page.

function ImmersivePartnerStatus({ name, photo, label, complete, onArt, onArtSoft, glassBg, glassBorder }: {
  name: string; photo?: string; label: string; complete: boolean;
  onArt: string; onArtSoft: string; glassBg: string; glassBorder: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      style={{
        flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 9,
        paddingLeft: 6, paddingRight: 14, paddingVertical: 6, borderRadius: 22,
        backgroundColor: glassBg, borderWidth: 1, borderColor: glassBorder,
      }}
    >
      <View style={{ width: 26, height: 26, borderRadius: 13, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.22)" }}>
        {photo
          ? <Image source={{ uri: photo }} style={{ width: 26, height: 26 }} />
          : <Text style={{ fontSize: 12, fontWeight: "800", color: onArt }}>{name.charAt(0).toUpperCase()}</Text>}
      </View>
      <Text style={{ fontSize: 12.5, fontWeight: "700", color: onArtSoft }}>{label}</Text>
      {complete && <Ionicons name="checkmark-circle" size={15} color="#6EE7A6" />}
    </View>
  );
}

// ── Soft fade-in wrapper ─────────────────────────────────────────────────────────
// Fades its children in the first time `show` becomes true (e.g. the Prayer
// completion encouragement, once both partners have prayed). Respects Reduce
// Motion by appearing instantly. Renders nothing until shown.

function SoftFadeIn({ show, reducedMotion, style, children }: {
  show: boolean; reducedMotion: boolean; style?: any; children: React.ReactNode;
}) {
  const op = useRef(new Animated.Value(show && reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (!show) return;
    if (reducedMotion) { op.setValue(1); return; }
    Animated.timing(op, { toValue: 1, duration: 700, useNativeDriver: true }).start();
  }, [show, reducedMotion]);
  if (!show) return null;
  return <Animated.View style={[{ opacity: op }, style]}>{children}</Animated.View>;
}

// ── Animated status pill ─────────────────────────────────────────────────────────
// A small partner-status chip that gently fades in whenever its status changes
// (remount it by keying on the status). Icon + text convey state, never color
// alone. Respects Reduce Motion.

function StatusPill({ label, color, complete, reducedMotion }: {
  label: string; color: string; complete: boolean; reducedMotion: boolean;
}) {
  const op = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reducedMotion) { op.setValue(1); return; }
    op.setValue(0);
    Animated.timing(op, { toValue: 1, duration: 420, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={{
      opacity: op, flexDirection: "row", alignItems: "center", gap: 6,
      paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12,
      backgroundColor: color + "18", borderWidth: 1, borderColor: color + "3A",
    }}>
      {complete
        ? <Ionicons name="checkmark-circle" size={13} color={color} />
        : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />}
      <Text style={{ fontSize: 11, fontWeight: "800", color }}>{label}</Text>
    </Animated.View>
  );
}

// ── Mission complete button (themed gold) ────────────────────────────────────────
// Warm gradient action → animated completed state. Duplicate writes are prevented
// upstream (handleMark's guard) and, once done, this is static (no onPress).

function MissionCompleteButton({ done, bothDone, onMark, doneLabel, waitingLabel, grad, colors, reducedMotion }: {
  done: boolean; bothDone: boolean; onMark: () => void; doneLabel: string; waitingLabel: string;
  grad: [string, string]; colors: ThemeColors; reducedMotion: boolean;
}) {
  const scale = useRef(new Animated.Value(done ? 1 : 0.6)).current;
  const op    = useRef(new Animated.Value(done ? 1 : 0)).current;
  const prev  = useRef(done);

  useEffect(() => {
    if (done && !prev.current && !reducedMotion) {
      scale.setValue(0.6); op.setValue(0);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, speed: 18, bounciness: 10, useNativeDriver: true }),
        Animated.timing(op, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else if (done) {
      scale.setValue(1); op.setValue(1);
    }
    prev.current = done;
  }, [done, reducedMotion]);

  if (done) {
    const label = bothDone ? doneLabel : waitingLabel;
    return (
      <View
        accessible accessibilityRole="text" accessibilityLabel={label}
        style={{ borderRadius: 18, overflow: "hidden", backgroundColor: grad[0] + "1E", borderWidth: 1, borderColor: grad[0] + "45" }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingVertical: 17 }}>
          <Animated.View style={{ opacity: op, transform: [{ scale }] }}>
            <Ionicons name="checkmark-circle" size={22} color={grad[0]} />
          </Animated.View>
          <Text style={{ fontSize: 16.5, fontWeight: "800", color: grad[0] }}>{label}</Text>
        </View>
      </View>
    );
  }

  return (
    <Pressable onPress={onMark} accessibilityRole="button" accessibilityLabel="Complete mission" style={{ borderRadius: 18, overflow: "hidden" }}>
      <LinearGradient colors={grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingVertical: 17 }}>
        <Ionicons name="flag-outline" size={19} color="#fff" />
        <Text style={{ fontSize: 16.5, fontWeight: "800", color: "#fff" }}>Complete Mission</Text>
      </LinearGradient>
    </Pressable>
  );
}

// ── Immersive primary action (generic) ──────────────────────────────────────────
// Same visual language as the Scripture CTA, with caller-supplied labels. The
// checkmark scales in once on false→true (respecting Reduce Motion). Duplicate
// writes are prevented upstream (handleMark's guard); once done it is static.

function ImmersiveActionButton({ done, onMark, markLabel, doneLabel, reducedMotion }: {
  done: boolean; onMark: () => void; markLabel: string; doneLabel: string; reducedMotion: boolean;
}) {
  const scale = useRef(new Animated.Value(done ? 1 : 0.6)).current;
  const op    = useRef(new Animated.Value(done ? 1 : 0)).current;
  const prev  = useRef(done);

  useEffect(() => {
    if (done && !prev.current && !reducedMotion) {
      scale.setValue(0.6); op.setValue(0);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, speed: 18, bounciness: 10, useNativeDriver: true }),
        Animated.timing(op, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else if (done) {
      scale.setValue(1); op.setValue(1);
    }
    prev.current = done;
  }, [done, reducedMotion]);

  if (done) {
    return (
      <View
        accessible accessibilityRole="text" accessibilityLabel={doneLabel}
        style={{ borderRadius: 26, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.34)" }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingVertical: 17 }}>
          <Animated.View style={{ opacity: op, transform: [{ scale }] }}>
            <Ionicons name="checkmark-circle" size={22} color="#FFFFFF" />
          </Animated.View>
          <Text style={{ fontSize: 17, fontWeight: "800", color: "#FFFFFF" }}>{doneLabel}</Text>
        </View>
      </View>
    );
  }

  return (
    <Pressable onPress={onMark} accessibilityRole="button" accessibilityLabel={markLabel} style={{ borderRadius: 26, overflow: "hidden" }}>
      <View style={{ backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingVertical: 17 }}>
        <Ionicons name="checkmark-circle-outline" size={20} color="#1E1B33" />
        <Text style={{ fontSize: 17, fontWeight: "800", color: "#1E1B33" }}>{markLabel}</Text>
      </View>
    </Pressable>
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
    { l: "10min", emoji: "🌿", label: "10 Minutes", desc: "Deep dive",            sections: "All sections + Extra Scripture & Reflection" },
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

// ── Devotional completion modal ─────────────────────────────────────────────────
// Premium centered modal that replaces the old standalone completion PAGE. Shows
// both partners' photos, the completion message, two reward stat cards, a daily
// encouragement, and a single "Return Home" button. Purely presentational — the
// reward awarding (streak + XP) still happens on the both-complete transition in
// the screen; this only celebrates and returns Home. No emojis, no confetti.
// Motion: soft fade + scale in, reward cards stagger, button fades in last — all
// disabled under Reduce Motion.

function CompletionAvatar({ photo, name, size = 64, colors }: { photo?: string; name: string; size?: number; colors: ThemeColors }) {
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2, overflow: "hidden",
      alignItems: "center", justifyContent: "center",
      backgroundColor: colors.purple, borderWidth: 3, borderColor: colors.card,
    }}>
      {photo
        ? <Image source={{ uri: photo }} style={{ width: size, height: size }} />
        : <Text style={{ fontSize: size * 0.4, fontWeight: "800", color: "#fff" }}>{name.charAt(0).toUpperCase()}</Text>}

    </View>
  );
}

function DevotionalCompletionModal({
  visible, colors, darkMode, reducedMotion, myPhoto, partnerPhoto, myName, partnerName,
  isPaired, encouragement, buttonLabel, buttonDisabled, errorText, onReturnHome,
}: {
  visible: boolean; colors: ThemeColors; darkMode: boolean; reducedMotion: boolean;
  myPhoto?: string; partnerPhoto?: string; myName: string; partnerName: string;
  isPaired: boolean; encouragement: string;
  buttonLabel: string; buttonDisabled: boolean; errorText?: string;
  onReturnHome: () => void;
}) {
  const cardOp    = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.92)).current;
  const r1        = useRef(new Animated.Value(0)).current;
  const r2        = useRef(new Animated.Value(0)).current;
  const encOp     = useRef(new Animated.Value(0)).current;
  const btnOp     = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      cardOp.setValue(1); cardScale.setValue(1); r1.setValue(1); r2.setValue(1); encOp.setValue(1); btnOp.setValue(1);
      return;
    }
    cardOp.setValue(0); cardScale.setValue(0.92); r1.setValue(0); r2.setValue(0); encOp.setValue(0); btnOp.setValue(0);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(cardOp, { toValue: 1, duration: 320, useNativeDriver: true }),
        Animated.spring(cardScale, { toValue: 1, speed: 16, bounciness: 6, useNativeDriver: true }),
      ]),
      Animated.stagger(150, [
        Animated.timing(r1,    { toValue: 1, duration: 380, useNativeDriver: true }),
        Animated.timing(r2,    { toValue: 1, duration: 380, useNativeDriver: true }),
        Animated.timing(encOp, { toValue: 1, duration: 380, useNativeDriver: true }),
        Animated.timing(btnOp, { toValue: 1, duration: 380, useNativeDriver: true }),
      ]),
    ]).start();
  }, [visible, reducedMotion]);

  const rise = (v: Animated.Value) => v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] });

  const RewardCard = ({ anim, icon, tint, label, value }: { anim: Animated.Value; icon: any; tint: string; label: string; value: string }) => (
    <Animated.View style={{ flex: 1, opacity: anim, transform: [{ translateY: rise(anim) }] }}>
      <View style={{ alignItems: "center", gap: 7, paddingVertical: 18, paddingHorizontal: 10, borderRadius: 18, backgroundColor: darkMode ? colors.background : colors.card, borderWidth: 1, borderColor: tint + "33" }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: tint + "1E" }}>
          <Ionicons name={icon} size={21} color={tint} />
        </View>
        <Text style={{ fontSize: 18, fontWeight: "900", color: colors.foreground }} maxFontSizeMultiplier={1.5}>{value}</Text>
        <Text style={{ fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textAlign: "center" }}>{label}</Text>
      </View>
    </Animated.View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onReturnHome} accessibilityViewIsModal>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
        <Animated.View style={{
          width: "100%", maxWidth: 420, borderRadius: 30, padding: 26, paddingTop: 30, gap: 16, alignItems: "center",
          backgroundColor: colors.card, opacity: cardOp, transform: [{ scale: cardScale }],
          shadowColor: colors.purple, shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.28, shadowRadius: 34, elevation: 22,
        }}>
          {/* Photos + soft glow — reinforces "completed together" */}
          <View style={{ alignItems: "center", justifyContent: "center", height: 84 }}>
            <LinearGradient
              colors={[colors.purple + (darkMode ? "3A" : "2E"), "transparent"] as [string, string]}
              style={{ position: "absolute", width: 150, height: 150, borderRadius: 75, top: -34 }}
            />
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={isPaired ? `${myName} and ${partnerName}` : myName}
              style={{ flexDirection: "row", alignItems: "center" }}
            >
              <CompletionAvatar photo={myPhoto} name={myName} colors={colors} />
              {isPaired && (
                <View style={{ marginLeft: -18 }}>
                  <CompletionAvatar photo={partnerPhoto} name={partnerName} colors={colors} />
                </View>
              )}
            </View>
          </View>

          <Text style={{ fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.6, color: colors.purple, textAlign: "center" }}>
            Today's Devotional Complete
          </Text>
          <Text style={{ fontSize: 22, fontWeight: "900", textAlign: "center", letterSpacing: -0.4, lineHeight: 29, color: colors.foreground }} maxFontSizeMultiplier={1.5}>
            You chose to grow closer to God together today.
          </Text>
          <Text style={{ fontSize: 14.5, textAlign: "center", lineHeight: 22, fontStyle: "italic", color: colors.mutedForeground }} maxFontSizeMultiplier={1.6}>
            Small moments of faith build stronger marriages.
          </Text>

          {/* Reward stat cards — animate in one after another */}
          <View style={{ flexDirection: "row", gap: 12, width: "100%", marginTop: 2 }}>
            <RewardCard anim={r1} icon="heart-outline"  tint={colors.purple} label="Relationship XP" value="+10 XP" />
            <RewardCard anim={r2} icon="flame-outline"  tint="#E0A24A"       label="Faith Streak"    value="1 Day" />
          </View>

          {/* Final encouragement */}
          <Animated.Text
            style={{ opacity: encOp, fontSize: 13.5, textAlign: "center", lineHeight: 20, fontStyle: "italic", color: colors.mutedForeground, marginTop: 2 }}
            maxFontSizeMultiplier={1.6}
          >
            {encouragement}
          </Animated.Text>

          {!!errorText && (
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#EF4444", textAlign: "center" }}>{errorText}</Text>
          )}

          {/* Return Home */}
          <Animated.View style={{ width: "100%", opacity: btnOp }}>
            <Pressable
              onPress={onReturnHome}
              disabled={buttonDisabled}
              accessibilityRole="button"
              accessibilityLabel={buttonLabel}
              accessibilityState={{ disabled: buttonDisabled }}
              style={{ width: "100%", borderRadius: 18, overflow: "hidden", opacity: buttonDisabled ? 0.7 : 1 }}
            >
              <LinearGradient
                colors={[colors.primary, colors.accent] as [string, string]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{ paddingVertical: 17, alignItems: "center" }}
              >
                <Text style={{ fontSize: 17, fontWeight: "800", color: "#fff" }}>{buttonLabel}</Text>
              </LinearGradient>
            </Pressable>
          </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function DevotionalScreen() {
  const insets      = useSafeAreaInsets();
  const router      = useRouter();
  const { colors, darkMode } = useTheme();
  const reducedMotion = useReducedMotion();
  const { user, partner, markFirstJourneyComplete } = useUser();
  // First Journey mode is passed ONLY via this explicit route param (from
  // gratitude's "Continue to Today's Journey"). Never inferred from state.
  const { firstJourney } = useLocalSearchParams<{ firstJourney?: string }>();
  const isFirstJourney = firstJourney === "true";
  const [finishing,   setFinishing]   = useState(false);
  const [finishError, setFinishError] = useState(false);
  useEffect(() => { if (__DEV__ && isFirstJourney) console.log("[FirstJourney] devotional mode detected"); }, [isFirstJourney]);
  const { recordActivity } = useStreak();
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
  // Grow). Guarded against double-counting via recentLogs, so it's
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

  // The devotional now ends after the last section — completion is a premium
  // modal, not a standalone page in the carousel.
  const ALL_PAGES: SectionKey[] = [...SECTION_PAGES];
  const TOTAL_PAGES = ALL_PAGES.length;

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
    // All sections already done → land on the last section (completion is a
    // modal now, not a page; never auto-open the modal on reopen).
    const target = firstIncomplete === -1 ? SECTION_PAGES.length - 1 : firstIncomplete;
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
  const [convInputH,      setConvInputH]      = useState(0);      // auto-grow journal input
  const [submittingResp,  setSubmittingResp]  = useState(false);  // duplicate-submit guard
  const [isSpeaking,      setIsSpeaking]      = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const prevBothComplete = useRef(false);

  useEffect(() => {
    if (bothComplete && !prevBothComplete.current) {
      // Faith streak fires exactly once on the both-complete transition,
      // independent of the completion UI.
      recordActivity();
    }
    prevBothComplete.current = bothComplete;
  }, [bothComplete]);

  useEffect(() => {
    if (myResponse) setResponseText(myResponse);
  }, [myResponse]);

  // ── Fade-in when content is ready ─────────────────────────────────────────
  const fadeAnim     = useRef(new Animated.Value(0)).current;
  const waitingPulse = useRef(new Animated.Value(0.5)).current;
  // Immersive Scripture page: the verse rises/fades in gently, the controls
  // follow a beat later. Reduce Motion → appear instantly (no transform).
  const verseFade    = useRef(new Animated.Value(0)).current;
  const verseRise    = useRef(new Animated.Value(14)).current;
  const controlsFade = useRef(new Animated.Value(0)).current;
  // Reflection page: content fades in gently on load.
  const reflectFade  = useRef(new Animated.Value(0)).current;
  // Prayer page: content fades in gently on load.
  const prayerFade   = useRef(new Animated.Value(0)).current;
  // Talk Together page: content fades in gently on load.
  const convFade     = useRef(new Animated.Value(0)).current;
  // Couple Challenge page: content fades in gently on load.
  const challengeFade = useRef(new Animated.Value(0)).current;
  // Closing Prayer page: content fades in gently on load.
  const closingFade   = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isLoading && devotional) {
      Animated.timing(fadeAnim, { toValue: 1, duration: 380, useNativeDriver: true }).start();
      if (reducedMotion) {
        verseFade.setValue(1); verseRise.setValue(0); controlsFade.setValue(1);
        reflectFade.setValue(1); prayerFade.setValue(1); convFade.setValue(1);
        challengeFade.setValue(1); closingFade.setValue(1);
      } else {
        verseFade.setValue(0); verseRise.setValue(14); controlsFade.setValue(0);
        reflectFade.setValue(0); prayerFade.setValue(0); convFade.setValue(0);
        challengeFade.setValue(0); closingFade.setValue(0);
        Animated.parallel([
          Animated.timing(verseFade, { toValue: 1, duration: 560, useNativeDriver: true }),
          Animated.timing(verseRise, { toValue: 0, duration: 640, useNativeDriver: true }),
          Animated.timing(controlsFade, { toValue: 1, duration: 500, delay: 320, useNativeDriver: true }),
          Animated.timing(reflectFade, { toValue: 1, duration: 620, useNativeDriver: true }),
          Animated.timing(prayerFade, { toValue: 1, duration: 640, useNativeDriver: true }),
          Animated.timing(convFade, { toValue: 1, duration: 620, useNativeDriver: true }),
          Animated.timing(challengeFade, { toValue: 1, duration: 620, useNativeDriver: true }),
          Animated.timing(closingFade, { toValue: 1, duration: 640, useNativeDriver: true }),
        ]).start();
      }
    }
  }, [isLoading, devotional, reducedMotion]);

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(waitingPulse, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(waitingPulse, { toValue: 0.5, duration: 800, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);

  // ── Handlers ──────────────────────────────────────────────────────────────
  // ── Auto-advance (premium guided flow) ──────────────────────────────────────
  // After a step is completed, glide to the next slide automatically — no manual
  // swipe or "Next". Advancement is driven ONLY by user completion actions (mark
  // a section / share a response), never by loaded progress, so reopening a
  // partly-done devotional never auto-jumps. The guards below (a) stop a
  // double-tap from skipping more than one slide, and (b) never yank a user who
  // has swiped back to review during the short transition beat.
  const currentPageRef  = useRef(0);
  useEffect(() => { currentPageRef.current = currentPage; }, [currentPage]);
  const markedRef       = useRef<Set<SectionKey>>(new Set()); // sync guard: acted-on this session
  const advancingRef    = useRef(false);                      // one advance per completion
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current); }, []);

  // Final step → the existing premium completion state (communicates success and
  // returns Home). Earlier steps → the next slide, via the same animated pager.
  const finishDevotional = useCallback(() => { setShowCompletionModal(true); }, []);

  const scheduleAdvance = useCallback((fromSection: SectionKey) => {
    if (advancingRef.current) return;
    const idx = SECTION_PAGES.indexOf(fromSection);
    if (idx < 0) return;
    advancingRef.current = true;
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    // Short beat lets the "Complete!" state show before the slide glides in.
    advanceTimerRef.current = setTimeout(() => {
      advancingRef.current = false;
      if (currentPageRef.current !== idx) return; // swiped away to review — don't yank forward
      if (idx < SECTION_PAGES.length - 1) goToPage(idx + 1);
      else finishDevotional();
    }, reducedMotion ? 260 : 480);
  }, [SECTION_PAGES, goToPage, finishDevotional, reducedMotion]);

  const handleMark = useCallback((section: SectionKey) => {
    if (myProgress[section] || markedRef.current.has(section)) return; // sync double-tap guard
    markedRef.current.add(section);
    markSection(section);
    Vibration.vibrate(50);
    // Auto-update any matching goals — idempotent, safe to call every section
    if (section === "prayer" || section === "closing_prayer") {
      trackActivity("prayer");
    }
    trackActivity("devotional");
    scheduleAdvance(section);   // glide to the next step automatically
  }, [myProgress, markSection, trackActivity, scheduleAdvance]);

  const handleSubmitResponse = useCallback(async () => {
    if (!responseText.trim() || submittingResp) return;   // prevents duplicate submissions
    setSubmittingResp(true);
    await submitResponse(responseText.trim());             // marks conversation complete
    Vibration.vibrate(50);
    setSubmittingResp(false);
    // Sharing the reflection completes the discussion step → advance automatically.
    if (!markedRef.current.has("conversation")) {
      markedRef.current.add("conversation");
      scheduleAdvance("conversation");
    }
  }, [responseText, submitResponse, submittingResp, scheduleAdvance]);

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

  // Shared as the card, not as the words — see lib/shareImage. The ref points
  // at an off-screen renderer mounted below.
  const verseCardRef = useRef<ShareCardHandle>(null);
  const sharingVerse = useRef(false);

  const shareVerse = useCallback(async () => {
    if (!devotional || sharingVerse.current) return;
    sharingVerse.current = true;
    try {
      await shareCardImage({
        toPng: async () => (await verseCardRef.current?.toPng()) ?? null,
        spec: verseCard(devotional.content.verse, devotional.content.reference),
        // Only if the image cannot be produced at all.
        fallbackText: `"${devotional.content.verse}" — ${devotional.content.reference}\n\nFrom today's Becoming+ devotional`,
      });
    } finally {
      sharingVerse.current = false;
    }
  }, [devotional]);

  const handleBack = () => {
    // Guided flow: the devotional was entered via router.replace, so there is no
    // back entry on the first page — never call router.back() there.
    if (currentPage === 0) { if (!isFirstJourney) router.back(); return; }
    goToPage(currentPage - 1);
  };

  // Devotional "Done" — normal mode keeps its existing router.back(); First
  // Journey persists completion (only now) and routes EXPLICITLY to Home so the
  // back gesture can't reopen the devotional/gratitude/welcome. On persist
  // failure it stays on the completion state with a Retry (progress not lost).
  const handleDevotionalDone = async () => {
    if (!isFirstJourney) { router.back(); return; }
    if (finishing) return;                       // prevents duplicate taps/navigation
    setFinishing(true);
    setFinishError(false);
    if (__DEV__) console.log("[FirstJourney] final devotional section completed");
    if (__DEV__) console.log("[FirstJourney] firstJourneyComplete persistence started");
    try {
      await markFirstJourneyComplete();
      if (__DEV__) console.log("[FirstJourney] firstJourneyComplete persistence succeeded");
      const homeRoute = "/";
      if (__DEV__) console.log("[FirstJourney] Home route selected:", homeRoute);
      router.replace(homeRoute as any);
      if (__DEV__) console.log("[FirstJourney] navigation to Home completed");
    } catch (e) {
      if (__DEV__) console.warn("[FirstJourney] caught persistence or navigation error:", e);
      setFinishError(true);                      // show Retry; stay on completion state
      setFinishing(false);
    }
  };

  // ── Misc ──────────────────────────────────────────────────────────────────
  const dateLabel   = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const completedFlags = [...SECTION_PAGES.map(s => myProgress[s]), bothComplete];

  // ── Card renderers ────────────────────────────────────────────────────────

  function renderVerseCard(h: number) {
    if (!devotional) return null;
    // Immersive "dawn" theme: light text over the artwork in BOTH modes. A scrim
    // (below) guarantees contrast; glass tones give the controls a floating feel.
    const onArt       = "#FFFFFF";
    const onArtSoft   = "rgba(255,255,255,0.82)";
    const glassBg     = "rgba(255,255,255,0.14)";
    const glassBorder = "rgba(255,255,255,0.30)";
    const textShadow  = { textShadowColor: "rgba(0,0,0,0.35)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;

    return (
      <View key="verse" style={{ width: SW, height: h, overflow: "hidden", backgroundColor: darkMode ? "#0B1026" : "#2E3C6E" }}>
        {/* Full-bleed immersive sunrise canvas (memoized, drift-animated) */}
        <ScriptureBackdrop darkMode={darkMode} reducedMotion={reducedMotion} />
        {/* Readability scrim — keeps white scripture text high-contrast */}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(0,0,0,0.30)", "rgba(0,0,0,0.10)", "rgba(0,0,0,0.34)", "rgba(0,0,0,0.54)"]}
          locations={[0, 0.34, 0.74, 1]}
          style={StyleSheet.absoluteFill}
        />

        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 26, paddingTop: 8, paddingBottom: 24, justifyContent: "space-between" }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Verse — the editorial focus: reference + large verse, readable width,
              vertically balanced, gracefully scrolls when long */}
          <Animated.View
            style={{ flex: 1, justifyContent: "center", alignItems: "center", opacity: verseFade, transform: [{ translateY: verseRise }] }}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${devotional.content.reference}. ${devotional.content.verse}`}
          >
            <View style={{ maxWidth: 440, width: "100%", alignItems: "center" }}>
              <Text
                style={[{ fontSize: 12, fontWeight: "800", letterSpacing: 2.4, textTransform: "uppercase", color: onArtSoft, textAlign: "center", marginBottom: 20 }, textShadow]}
                maxFontSizeMultiplier={1.6}
              >
                {devotional.content.reference}
              </Text>
              <Text
                style={[{ fontSize: 25, fontWeight: "600", lineHeight: 39, fontStyle: "italic", textAlign: "center", color: onArt, letterSpacing: -0.2 }, textShadow]}
                maxFontSizeMultiplier={1.6}
              >
                {devotional.content.verse}
              </Text>
            </View>
          </Animated.View>

          {/* Controls, presence, and primary action — softly faded in a beat later */}
          <Animated.View style={{ opacity: controlsFade, gap: 16, marginTop: 20 }}>
            {/* Subtle glass control row — Listen / Share, not competing with the verse */}
            <View style={{ flexDirection: "row", gap: 12, justifyContent: "center" }}>
              <Pressable
                onPress={toggleSpeech}
                accessibilityRole="button"
                accessibilityLabel={isSpeaking ? "Pause listening to the scripture" : "Listen to the scripture"}
                accessibilityState={{ selected: isSpeaking }}
                style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 18, paddingVertical: 11, borderRadius: 24, backgroundColor: glassBg, borderWidth: 1, borderColor: glassBorder }}
              >
                <Ionicons name={isSpeaking ? "pause" : "play"} size={16} color={onArt} />
                <Text style={{ fontSize: 14, fontWeight: "700", color: onArt }}>{isSpeaking ? "Pause" : "Listen"}</Text>
              </Pressable>
              <Pressable
                onPress={shareVerse}
                accessibilityRole="button"
                accessibilityLabel="Share this scripture"
                style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 18, paddingVertical: 11, borderRadius: 24, backgroundColor: glassBg, borderWidth: 1, borderColor: glassBorder }}
              >
                <Ionicons name="share-outline" size={16} color={onArt} />
                <Text style={{ fontSize: 14, fontWeight: "700", color: onArt }}>Share</Text>
              </Pressable>
            </View>

            {/* Partner presence — avatar + meaningful status (real completion data) */}
            {isPaired && (
              <ScripturePartnerPresence
                name={partnerName}
                photo={partner?.profilePicture}
                done={partnerProgress.verse}
                onArt={onArt}
                onArtSoft={onArtSoft}
                glassBg={glassBg}
                glassBorder={glassBorder}
              />
            )}

            {/* Primary action — preserves handleMark("verse"); no auto-advance (matches isLast) */}
            <ScriptureCTA
              done={myProgress.verse}
              onMark={() => handleMark("verse")}
              reducedMotion={reducedMotion}
            />
          </Animated.View>
        </ScrollView>
      </View>
    );
  }

  function renderReflectionCard(h: number) {
    if (!devotional) return null;
    // Immersive "dawn valley" theme: light text over artwork in both modes, with
    // a scrim (below) guaranteeing contrast and glass tones for elevated cards.
    const onArt       = "#FFFFFF";
    const onArtSoft   = "rgba(255,255,255,0.82)";
    const onArtFaint  = "rgba(255,255,255,0.5)";
    const glassBg     = "rgba(255,255,255,0.13)";
    const glassBorder = "rgba(255,255,255,0.28)";
    const textShadow  = { textShadowColor: "rgba(0,0,0,0.35)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;

    const paragraphs = devotional.content.reflectionParagraphs ?? [];
    const takeaway   = getReflectionTakeaway(devotional.content.theme);

    // Partner status from the SAME real-time completion data (no new sync).
    const iDone = myProgress.reflection;
    const pDone = partnerProgress.reflection;
    const statusLabel    = iDone && pDone ? "Both of you have completed today's reflection."
                         : pDone          ? `${partnerName} finished reflecting.`
                         :                  `${partnerName} is reflecting…`;
    const statusComplete = pDone;

    return (
      <View key="reflection" style={{ width: SW, height: h, overflow: "hidden", backgroundColor: darkMode ? "#0C1626" : "#3B5A73" }}>
        {/* Full-bleed immersive valley canvas (memoized, drift-animated) */}
        <ReflectionBackdrop darkMode={darkMode} reducedMotion={reducedMotion} />
        {/* Readability scrim */}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(0,0,0,0.34)", "rgba(0,0,0,0.16)", "rgba(0,0,0,0.34)", "rgba(0,0,0,0.54)"]}
          locations={[0, 0.3, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 10, paddingBottom: 26 }}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: reflectFade }}>
            {/* Title */}
            <Text
              accessibilityRole="header"
              style={[{ fontSize: 30, fontWeight: "900", letterSpacing: -0.6, color: onArt, marginBottom: 4 }, textShadow]}
            >
              Reflection
            </Text>
            <Text style={[{ fontSize: 12.5, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", color: onArtSoft, marginBottom: 22 }, textShadow]}>
              A quiet moment to take it in
            </Text>

            {/* Reflection broken into readable, generously spaced sections */}
            <View style={{ maxWidth: 460 }}>
              {paragraphs.map((p, i) => (
                <View key={i}>
                  {i > 0 && (
                    <Text style={{ textAlign: "center", color: onArtFaint, letterSpacing: 6, fontSize: 14, marginVertical: 20 }}>•••</Text>
                  )}
                  <Text style={[{ fontSize: 16.5, lineHeight: 27, color: onArt, fontWeight: "500" }, textShadow]} maxFontSizeMultiplier={1.8}>
                    {p}
                  </Text>
                </View>
              ))}
            </View>

            {/* Personal Reflection (10-min) — preserved, in a glass block */}
            {length === "10min" && devotional.content.personalReflection && (
              <View style={{ marginTop: 24, borderRadius: 18, padding: 18, gap: 8, backgroundColor: glassBg, borderWidth: 1, borderColor: glassBorder }}>
                <Text style={{ fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1, color: onArtSoft }}>
                  Personal Reflection
                </Text>
                <Text style={[{ fontSize: 15.5, lineHeight: 24, color: onArt }, textShadow]} maxFontSizeMultiplier={1.8}>
                  {devotional.content.personalReflection}
                </Text>
              </View>
            )}

            {/* Encouragement before moving on */}
            <Text style={[{ fontSize: 14.5, lineHeight: 22, fontStyle: "italic", color: onArtSoft, textAlign: "center", marginTop: 28 }, textShadow]}>
              Take a moment to think about this before moving on.
            </Text>

            {/* Partner presence — real completion data, avatar + status */}
            {isPaired && (
              <View style={{ marginTop: 18 }}>
                <ImmersivePartnerStatus
                  name={partnerName}
                  photo={partner?.profilePicture}
                  label={statusLabel}
                  complete={statusComplete}
                  onArt={onArt}
                  onArtSoft={onArtSoft}
                  glassBg={glassBg}
                  glassBorder={glassBorder}
                />
              </View>
            )}

            {/* ── Today's Takeaway — the signature moment ── */}
            <View
              accessible
              accessibilityRole="text"
              accessibilityLabel={`Today's Takeaway. ${takeaway}`}
              style={{
                marginTop: 26, borderRadius: 22, padding: 20, gap: 12,
                backgroundColor: "rgba(255,255,255,0.15)", borderWidth: 1, borderColor: "rgba(255,255,255,0.32)",
                shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.22, shadowRadius: 20,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(244,192,120,0.20)" }}>
                  <Ionicons name="leaf-outline" size={16} color="#F4C078" />
                </View>
                <Text style={{ fontSize: 11.5, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.4, color: onArtSoft }}>
                  Today's Takeaway
                </Text>
              </View>
              <Text style={[{ fontSize: 18, fontWeight: "700", lineHeight: 27, color: onArt, fontStyle: "italic" }, textShadow]} maxFontSizeMultiplier={1.8}>
                {takeaway}
              </Text>
            </View>

            {/* Primary action — preserves handleMark("reflection"); no auto-advance */}
            <View style={{ marginTop: 22 }}>
              <ImmersiveActionButton
                done={myProgress.reflection}
                onMark={() => handleMark("reflection")}
                markLabel="I've Reflected"
                doneLabel="Reflection Complete"
                reducedMotion={reducedMotion}
              />
            </View>
          </Animated.View>
        </ScrollView>
      </View>
    );
  }

  function renderPrayerCard(h: number) {
    if (!devotional) return null;
    // Immersive "candlelight" theme: light text over artwork in both modes, with
    // a scrim (below) guaranteeing contrast and glass tones for the prayer card.
    const onArt       = "#FFFFFF";
    const onArtSoft   = "rgba(255,255,255,0.82)";
    const onArtFaint  = "rgba(255,255,255,0.62)";
    const glassBg     = "rgba(255,255,255,0.13)";
    const glassBorder = "rgba(255,255,255,0.28)";
    const textShadow  = { textShadowColor: "rgba(0,0,0,0.38)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 9 } as const;

    // Partner status from the SAME real-time completion data (no new sync).
    const iDone = myProgress.prayer;
    const pDone = partnerProgress.prayer;
    const statusLabel    = iDone && pDone ? "Both of you prayed together."
                         : pDone          ? `${partnerName} finished praying.`
                         : iDone          ? "Waiting for your partner…"
                         :                  `${partnerName} is praying…`;
    const bothPrayed = iDone && pDone;

    return (
      <View key="prayer" style={{ width: SW, height: h, overflow: "hidden", backgroundColor: darkMode ? "#0B1026" : "#2E3C6E" }}>
        {/* Full-bleed sunrise canvas — the same landscape as the rest of the
            devotional, just calmer (memoized, gentle drift) */}
        <PrayerBackdrop darkMode={darkMode} reducedMotion={reducedMotion} />
        {/* Readability scrim */}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(0,0,0,0.30)", "rgba(0,0,0,0.12)", "rgba(0,0,0,0.34)", "rgba(0,0,0,0.56)"]}
          locations={[0, 0.3, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 12, paddingBottom: 26, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: prayerFade, flexGrow: 1 }}>
            {/* Centered title */}
            <Text
              accessibilityRole="header"
              style={[{ fontSize: 15, fontWeight: "800", letterSpacing: 3, textTransform: "uppercase", color: onArtSoft, textAlign: "center", marginBottom: 18 }, textShadow]}
            >
              Prayer
            </Text>

            {/* Invitation — a gentle transition into prayer */}
            <View accessible accessibilityRole="text" accessibilityLabel="Take a quiet moment. Settle in, and take one deep breath. When you're ready, pray this." style={{ alignItems: "center", gap: 6, marginBottom: 22 }}>
              <Text style={[{ fontSize: 15, lineHeight: 23, fontStyle: "italic", color: onArtSoft, textAlign: "center" }, textShadow]}>Take a quiet moment.</Text>
              <Text style={[{ fontSize: 15, lineHeight: 23, fontStyle: "italic", color: onArtSoft, textAlign: "center" }, textShadow]}>Settle in, and take one deep breath.</Text>
              <Text style={[{ fontSize: 15, lineHeight: 23, fontStyle: "italic", color: onArtSoft, textAlign: "center" }, textShadow]}>When you're ready, pray this.</Text>
            </View>

            {/* The prayer — a softly elevated floating card */}
            <View style={{
              borderRadius: 22, paddingVertical: 26, paddingHorizontal: 22,
              backgroundColor: glassBg, borderWidth: 1, borderColor: glassBorder,
              shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.24, shadowRadius: 22,
            }}>
              <Text
                style={[{ fontSize: 18.5, lineHeight: 31, fontStyle: "italic", color: onArt, textAlign: "center", fontWeight: "500" }, textShadow]}
                maxFontSizeMultiplier={1.8}
              >
                {devotional.content.prayer}
              </Text>
            </View>

            {/* Additional Scripture (10-min) — preserved, in a glass block */}
            {length === "10min" && devotional.content.additionalScripture && (
              <View style={{ marginTop: 16, borderRadius: 16, padding: 16, gap: 8, backgroundColor: "rgba(255,255,255,0.10)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" }}>
                <Text style={{ fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1, color: onArtSoft }}>
                  {"Additional Scripture"}
                </Text>
                <Text style={[{ fontSize: 14.5, lineHeight: 23, fontStyle: "italic", color: onArt }, textShadow]} maxFontSizeMultiplier={1.8}>
                  {devotional.content.additionalScripture}
                </Text>
              </View>
            )}

            {/* Spacer so the prayer breathes when it's short */}
            <View style={{ flexGrow: 1, minHeight: 20 }} />

            {/* Completion encouragement — fades in once both have prayed */}
            {isPaired && (
              <SoftFadeIn show={bothPrayed} reducedMotion={reducedMotion} style={{ marginBottom: 18 }}>
                <View style={{ flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 8 }}>
                  <Ionicons name="sparkles-outline" size={15} color={onArtFaint} />
                  <Text style={[{ fontSize: 14.5, lineHeight: 21, fontStyle: "italic", color: onArtSoft, textAlign: "center", flexShrink: 1 }, textShadow]}>
                    {getPrayerEncouragement()}
                  </Text>
                </View>
              </SoftFadeIn>
            )}

            {/* Partner presence — real completion data, avatar + status */}
            {isPaired && (
              <View style={{ marginBottom: 16 }}>
                <ImmersivePartnerStatus
                  name={partnerName}
                  photo={partner?.profilePicture}
                  label={statusLabel}
                  complete={pDone}
                  onArt={onArt}
                  onArtSoft={onArtSoft}
                  glassBg={glassBg}
                  glassBorder={glassBorder}
                />
              </View>
            )}

            {/* Primary action — preserves handleMark("prayer"); no auto-advance */}
            <ImmersiveActionButton
              done={myProgress.prayer}
              onMark={() => handleMark("prayer")}
              markLabel="We Prayed Together"
              doneLabel="Prayer Complete"
              reducedMotion={reducedMotion}
            />
          </Animated.View>
        </ScrollView>
      </View>
    );
  }

  function renderConversationCard(h: number) {
    if (!devotional) return null;
    const ACCENT  = "#06B6D4";
    const ACCENT2 = "#3B82F6";
    const PINK    = "#F0427A";
    const iDone         = myProgress.conversation;
    const partnerShared = !!partnerResponse;
    // Reveal is gated on BOTH having an actual response — private until both.
    const bothResponded = !!myResponse && !!partnerResponse;

    return (
      <View key="conversation" style={{ width: SW, height: h }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View style={{ opacity: convFade, gap: 16 }}>
            {/* ── Question card — premium conversation prompt with subtle artwork ── */}
            <View style={{ borderRadius: 22, overflow: "hidden", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40" }}>
              <View pointerEvents="none" style={{ position: "absolute", top: -44, right: -34, width: 150, height: 150, borderRadius: 75, backgroundColor: ACCENT + (darkMode ? "26" : "18") }} />
              <View pointerEvents="none" style={{ position: "absolute", top: -14, right: 44, width: 104, height: 104, borderRadius: 52, backgroundColor: ACCENT2 + (darkMode ? "20" : "14") }} />
              <LinearGradient pointerEvents="none" colors={["transparent", ACCENT + (darkMode ? "14" : "0C")]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <View style={{ padding: 20, gap: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: ACCENT + "1F" }}>
                    <Ionicons name="chatbubbles-outline" size={18} color={ACCENT} />
                  </View>
                  <Text style={{ fontSize: 11.5, fontWeight: "800", letterSpacing: 1.4, textTransform: "uppercase", color: ACCENT }}>
                    Today's Conversation
                  </Text>
                </View>
                <Text style={{ fontSize: 19, fontWeight: "700", lineHeight: 28, color: colors.foreground }} maxFontSizeMultiplier={1.7}>
                  {devotional.content.conversationPrompt}
                </Text>
              </View>
            </View>

            {/* ── Response: journal input, or my shared reflection ── */}
            {!iDone ? (
              <View style={{ borderRadius: 20, padding: 18, gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40" }}>
                <View>
                  <Text style={{ fontSize: 16, fontWeight: "800", color: colors.foreground }}>Your Reflection</Text>
                  <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: 2 }}>Take a minute. There are no wrong answers.</Text>
                </View>
                <TextInput
                  style={{
                    borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12,
                    fontSize: 15.5, lineHeight: 23, minHeight: 130, height: Math.max(130, convInputH),
                    backgroundColor: darkMode ? colors.background : "#FBFAF7",
                    borderColor: ACCENT + "33", color: colors.foreground,
                  }}
                  value={responseText}
                  onChangeText={setResponseText}
                  onContentSizeChange={e => setConvInputH(e.nativeEvent.contentSize.height + 24)}
                  placeholder="Write what came to your heart…"
                  placeholderTextColor={colors.mutedForeground}
                  multiline
                  textAlignVertical="top"
                  maxFontSizeMultiplier={1.7}
                  accessibilityLabel="Your reflection"
                />
                <Pressable
                  disabled={!responseText.trim() || submittingResp}
                  onPress={handleSubmitResponse}
                  accessibilityRole="button"
                  accessibilityLabel="Share with my partner"
                  accessibilityState={{ disabled: !responseText.trim() || submittingResp }}
                  style={{ borderRadius: 16, overflow: "hidden", opacity: responseText.trim() ? 1 : 0.45 }}
                >
                  <LinearGradient
                    colors={[ACCENT, ACCENT2] as [string, string]}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 }}
                  >
                    <Ionicons name="paper-plane-outline" size={16} color="#fff" />
                    <Text style={{ fontSize: 15.5, fontWeight: "800", color: "#fff" }}>{submittingResp ? "Sharing…" : "Share With My Partner"}</Text>
                  </LinearGradient>
                </Pressable>
                <Pressable
                  onPress={() => handleMark("conversation")}
                  accessibilityRole="button"
                  accessibilityLabel="I'll come back later"
                  style={{ paddingVertical: 12, borderRadius: 14, borderWidth: 1, alignItems: "center", borderColor: colors.border + "60" }}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: "600", color: colors.mutedForeground }}>I'll Come Back Later</Text>
                </Pressable>
              </View>
            ) : myResponse ? (
              <View style={{ borderRadius: 20, padding: 18, gap: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: ACCENT + "30" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ flex: 1, fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1, color: ACCENT }}>Your Reflection</Text>
                  <SoftFadeIn show reducedMotion={reducedMotion}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 11, backgroundColor: "#22C55E18", borderWidth: 1, borderColor: "#22C55E3A" }}>
                      <Ionicons name="checkmark" size={12} color="#22C55E" />
                      <Text style={{ fontSize: 11, fontWeight: "800", color: "#22C55E" }}>Shared</Text>
                    </View>
                  </SoftFadeIn>
                </View>
                <Text style={{ fontSize: 15.5, lineHeight: 24, color: colors.foreground }} maxFontSizeMultiplier={1.7}>{myResponse}</Text>
              </View>
            ) : (
              <View style={{ borderRadius: 20, padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40" }}>
                <Text style={{ fontSize: 14, lineHeight: 21, color: colors.mutedForeground }}>
                  You chose to come back to this later. Your reflection is waiting whenever you're ready.
                </Text>
              </View>
            )}

            {/* ── Partner card ── */}
            {isPaired && (
              <View style={{ borderRadius: 20, padding: 16, gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: PINK }}>
                    {partner?.profilePicture
                      ? <Image source={{ uri: partner.profilePicture }} style={{ width: 40, height: 40 }} />
                      : <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>{partnerName.charAt(0).toUpperCase()}</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }}>{partnerName}</Text>
                    <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 1 }}>Reflecting with you</Text>
                  </View>
                  <StatusPill
                    key={partnerShared ? "shared" : "thinking"}
                    label={partnerShared ? "Shared" : "Thinking…"}
                    color={partnerShared ? "#22C55E" : "#F59E0B"}
                    complete={partnerShared}
                    reducedMotion={reducedMotion}
                  />
                </View>
                {!partnerShared && (
                  <Text style={{ fontSize: 13, lineHeight: 20, fontStyle: "italic", color: colors.mutedForeground }}>
                    Your partner hasn't shared yet. Good conversations are worth waiting for.
                  </Text>
                )}
              </View>
            )}

            {/* ── Together — revealed only once BOTH have responded ── */}
            {isPaired && (
              <SoftFadeIn show={bothResponded} reducedMotion={reducedMotion}>
                <View
                  accessible
                  accessibilityLabel={`Together. ${myName}: ${myResponse}. ${partnerName}: ${partnerResponse}. Reflection together: spend a few minutes talking through each other's answers before continuing.`}
                  style={{ borderRadius: 22, overflow: "hidden", borderWidth: 1, borderColor: ACCENT + "33" }}
                >
                  <LinearGradient colors={[ACCENT + "14", PINK + "10"] as [string, string]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  <View style={{ padding: 18, gap: 14 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Ionicons name="heart" size={16} color={PINK} />
                      <Text style={{ fontSize: 11.5, fontWeight: "800", letterSpacing: 1.4, textTransform: "uppercase", color: colors.foreground }}>Together</Text>
                    </View>
                    <View style={{ gap: 5 }}>
                      <Text style={{ fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, color: ACCENT }}>{myName}</Text>
                      <Text style={{ fontSize: 15, lineHeight: 23, color: colors.foreground }} maxFontSizeMultiplier={1.7}>{myResponse}</Text>
                    </View>
                    <View style={{ height: 1, backgroundColor: colors.border + "55" }} />
                    <View style={{ gap: 5 }}>
                      <Text style={{ fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, color: PINK }}>{partnerName}</Text>
                      <Text style={{ fontSize: 15, lineHeight: 23, color: colors.foreground }} maxFontSizeMultiplier={1.7}>{partnerResponse}</Text>
                    </View>
                    <View style={{ height: 1, backgroundColor: colors.border + "55" }} />
                    <View style={{ gap: 4 }}>
                      <Text style={{ fontSize: 14, fontWeight: "800", color: colors.foreground }}>Reflection</Text>
                      <Text style={{ fontSize: 13.5, lineHeight: 20, color: colors.mutedForeground }}>
                        Spend a few minutes talking through each other's answers before continuing.
                      </Text>
                    </View>
                  </View>
                </View>
              </SoftFadeIn>
            )}

            {/* ── Encouragement — appears with the reveal ── */}
            {isPaired && (
              <SoftFadeIn show={bothResponded} reducedMotion={reducedMotion}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, padding: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40" }}>
                  <Ionicons name="sparkles-outline" size={16} color={ACCENT} />
                  <Text style={{ flex: 1, fontSize: 13.5, lineHeight: 20, fontStyle: "italic", color: colors.mutedForeground }}>
                    {getConversationEncouragement()}
                  </Text>
                </View>
              </SoftFadeIn>
            )}

            {/* Discussion is the LAST step on the 2-minute plan → keep a finish
                affordance (also a fallback when reopening an already-complete
                devotional). Fresh completion auto-opens the same completion
                state; on 5/10-min plans the flow auto-advances to the next step,
                so no manual "Continue" is shown. */}
            {iDone && length === "2min" && (
              <Pressable
                style={{ borderRadius: 18, overflow: "hidden" }}
                onPress={() => setShowCompletionModal(true)}
                accessibilityRole="button"
                accessibilityLabel="Finish devotional"
              >
                <LinearGradient
                  colors={[colors.purple, PINK] as [string, string]}
                  style={{ paddingVertical: 18, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                >
                  <Text style={{ fontSize: 17, fontWeight: "800", color: "#fff" }}>Finish Devotional</Text>
                </LinearGradient>
              </Pressable>
            )}
          </Animated.View>
        </ScrollView>
      </View>
    );
  }

  function renderChallengeCard(h: number) {
    if (!devotional) return null;
    // Warm "action & purpose" palette — gold / amber / bronze (no pinks).
    const GOLD  = "#C99A45";
    const AMBER = "#E0A24A";
    const SAND  = "#B8863B";
    const iDone    = myProgress.challenge;
    const pDone    = partnerProgress.challenge;
    const bothDone = iDone && pDone;
    const why      = getChallengeWhy(devotional.content.theme);

    const partnerStatus = bothDone ? "Completed together"
                        : pDone     ? "Completed"
                        : iDone     ? "Waiting for them"
                        :             "Thinking…";
    const partnerStatusColor = pDone ? "#22C55E" : "#E0A24A";

    return (
      <View key="challenge" style={{ width: SW, height: h }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: challengeFade, gap: 16 }}>
            {/* ── Mission card ── */}
            <View style={{ borderRadius: 22, overflow: "hidden", backgroundColor: colors.card, borderWidth: 1, borderColor: GOLD + "3A" }}>
              {/* soft gold wash + premium edge-to-edge scene fading into the card */}
              <LinearGradient pointerEvents="none" colors={[GOLD + (darkMode ? "1E" : "16"), "transparent"] as [string, string]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
              <CardScene darkMode={darkMode} surface={colors.card} seed={devotional?.content?.reference ?? "mission"} height={118} />
              <View style={{ padding: 20, paddingBottom: 92, gap: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: GOLD + "22" }}>
                    <Ionicons name="flag-outline" size={18} color={GOLD} />
                  </View>
                  <Text style={{ fontSize: 11.5, fontWeight: "800", letterSpacing: 1.4, textTransform: "uppercase", color: GOLD, flex: 1 }}>
                    Today's Mission
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 11, backgroundColor: GOLD + "16", borderWidth: 1, borderColor: GOLD + "33" }}>
                    <Ionicons name="time-outline" size={12} color={GOLD} />
                    <Text style={{ fontSize: 10.5, fontWeight: "800", color: GOLD }}>2–5 min</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 19, fontWeight: "700", lineHeight: 28, color: colors.foreground }} maxFontSizeMultiplier={1.7}>
                  {devotional.content.challenge}
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: "700", letterSpacing: 0.3, color: colors.mutedForeground }}>
                  Complete this together today.
                </Text>
              </View>
            </View>

            {/* ── Why this matters ── */}
            <View style={{ borderRadius: 16, padding: 16, gap: 5, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40" }}>
              <Text style={{ fontSize: 10.5, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1, color: SAND }}>Why this matters</Text>
              <Text style={{ fontSize: 14.5, lineHeight: 21, color: colors.foreground }} maxFontSizeMultiplier={1.7}>{why}</Text>
            </View>

            {/* ── Partner status card ── */}
            {isPaired && (
              <View style={{ borderRadius: 20, padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: SAND }}>
                    {partner?.profilePicture
                      ? <Image source={{ uri: partner.profilePicture }} style={{ width: 40, height: 40 }} />
                      : <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>{partnerName.charAt(0).toUpperCase()}</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }}>{partnerName}</Text>
                    <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 1 }}>On this mission with you</Text>
                  </View>
                  <StatusPill
                    key={partnerStatus}
                    label={partnerStatus}
                    color={partnerStatusColor}
                    complete={pDone}
                    reducedMotion={reducedMotion}
                  />
                </View>
              </View>
            )}

            {/* ── Complete button ── */}
            <MissionCompleteButton
              done={iDone}
              bothDone={!isPaired ? iDone : bothDone}
              onMark={() => handleMark("challenge")}
              doneLabel="Mission Complete"
              waitingLabel={`You're done — waiting for ${partnerName}`}
              grad={[GOLD, AMBER]}
              colors={colors}
              reducedMotion={reducedMotion}
            />

            {/* ── Completion reward — revealed once both complete ── */}
            {(isPaired ? bothDone : iDone) && (
              <SoftFadeIn show reducedMotion={reducedMotion}>
                <View style={{ borderRadius: 22, overflow: "hidden", borderWidth: 1, borderColor: GOLD + "40" }}>
                  <LinearGradient colors={[GOLD + "1C", AMBER + "12"] as [string, string]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  <View style={{ padding: 20, gap: 14, alignItems: "center" }}>
                    <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: GOLD + "22" }}>
                      <Ionicons name="ribbon-outline" size={24} color={GOLD} />
                    </View>
                    <Text style={{ fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.4, color: GOLD }}>Mission Complete</Text>
                    <Text style={{ fontSize: 17, fontWeight: "800", lineHeight: 25, color: colors.foreground, textAlign: "center" }} maxFontSizeMultiplier={1.6}>
                      Today's faith wasn't only learned. It was lived.
                    </Text>
                    <View style={{ flexDirection: "row", gap: 12, width: "100%", marginTop: 2 }}>
                      <View style={{ flex: 1, alignItems: "center", gap: 6, paddingVertical: 16, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: "#E0A24A40" }}>
                        <Ionicons name="flame-outline" size={22} color="#E0A24A" />
                        <Text style={{ fontSize: 12.5, fontWeight: "800", color: colors.foreground }}>Faith Streak</Text>
                        <Text style={{ fontSize: 10.5, fontWeight: "600", color: colors.mutedForeground }}>Kept alive today</Text>
                      </View>
                      <View style={{ flex: 1, alignItems: "center", gap: 6, paddingVertical: 16, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: GOLD + "40" }}>
                        <Ionicons name="sparkles-outline" size={22} color={GOLD} />
                        <Text style={{ fontSize: 12.5, fontWeight: "800", color: colors.foreground }}>Relationship XP</Text>
                        <Text style={{ fontSize: 10.5, fontWeight: "600", color: colors.mutedForeground }}>Earned together</Text>
                      </View>
                    </View>
                  </View>
                </View>
              </SoftFadeIn>
            )}
          </Animated.View>
        </ScrollView>
      </View>
    );
  }

  function renderClosingPrayerCard(h: number) {
    if (!devotional) return null;
    const closingPrayer = devotional.content.closingPrayer ??
      `Heavenly Father,\n\nThank You for speaking to us through Your Word today.\n\nHelp us carry what we've learned into the rest of our day — in the way we speak to each other, the way we serve one another, and the way we reflect Your love in our home.\n\nMay today's devotional not end here, but continue shaping us into the husband and wife You created us to be.\n\nIn Jesus' name,\nAmen.`;

    // Immersive "evening" theme: light text over artwork in both modes, with a
    // scrim (below) guaranteeing contrast and glass tones for the prayer card.
    const onArt       = "#FFFFFF";
    const onArtSoft   = "rgba(255,255,255,0.82)";
    const onArtFaint  = "rgba(255,255,255,0.62)";
    const glassBg     = "rgba(255,255,255,0.13)";
    const glassBorder = "rgba(255,255,255,0.28)";
    const textShadow  = { textShadowColor: "rgba(0,0,0,0.4)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 9 } as const;

    // Partner status from the SAME real-time completion data (no new sync).
    const iDone = myProgress.closing_prayer;
    const pDone = partnerProgress.closing_prayer;
    const statusLabel = iDone && pDone ? "Both of you have completed today's prayer."
                      : pDone          ? `${partnerName} finished the closing prayer.`
                      : iDone          ? "Waiting for your partner…"
                      :                  `${partnerName} is finishing today's devotional…`;
    const bothDone = iDone && pDone;

    return (
      <View key="closing_prayer" style={{ width: SW, height: h, overflow: "hidden", backgroundColor: darkMode ? "#0A0A1E" : "#2A2A5A" }}>
        {/* Full-bleed evening canvas (memoized, drift-animated) */}
        <ClosingPrayerBackdrop darkMode={darkMode} reducedMotion={reducedMotion} />
        {/* Readability scrim */}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(0,0,0,0.30)", "rgba(0,0,0,0.12)", "rgba(0,0,0,0.34)", "rgba(0,0,0,0.56)"]}
          locations={[0, 0.3, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 12, paddingBottom: 26, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: closingFade, flexGrow: 1 }}>
            {/* Centered title */}
            <Text
              accessibilityRole="header"
              style={[{ fontSize: 15, fontWeight: "800", letterSpacing: 3, textTransform: "uppercase", color: onArtSoft, textAlign: "center", marginBottom: 18 }, textShadow]}
            >
              Closing Prayer
            </Text>

            {/* Closing thought — a calm transition into the final prayer */}
            <View accessible accessibilityRole="text" accessibilityLabel="Let's end today's devotional in prayer. Take one final quiet moment before finishing today's journey." style={{ alignItems: "center", gap: 6, marginBottom: 22 }}>
              <Text style={[{ fontSize: 15, lineHeight: 23, fontStyle: "italic", color: onArtSoft, textAlign: "center" }, textShadow]}>Let's end today's devotional in prayer.</Text>
              <Text style={[{ fontSize: 15, lineHeight: 23, fontStyle: "italic", color: onArtSoft, textAlign: "center" }, textShadow]}>Take one final quiet moment before finishing today's journey.</Text>
            </View>

            {/* The closing prayer — a softly elevated floating card */}
            <View style={{
              borderRadius: 22, paddingVertical: 26, paddingHorizontal: 22,
              backgroundColor: glassBg, borderWidth: 1, borderColor: glassBorder,
              shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.24, shadowRadius: 22,
            }}>
              <Text
                style={[{ fontSize: 17, lineHeight: 30, fontStyle: "italic", color: onArt, textAlign: "center", fontWeight: "500" }, textShadow]}
                maxFontSizeMultiplier={1.8}
              >
                {closingPrayer}
              </Text>
            </View>

            {/* Spacer so the prayer breathes */}
            <View style={{ flexGrow: 1, minHeight: 18 }} />

            {/* Final encouragement — fades in once both have finished */}
            {isPaired && (
              <SoftFadeIn show={bothDone} reducedMotion={reducedMotion} style={{ marginBottom: 16 }}>
                <View style={{ borderRadius: 18, padding: 16, alignItems: "center", gap: 8, backgroundColor: glassBg, borderWidth: 1, borderColor: glassBorder }}>
                  <Ionicons name="moon-outline" size={18} color={onArtFaint} />
                  <Text style={[{ fontSize: 15, lineHeight: 22, fontStyle: "italic", color: onArt, textAlign: "center" }, textShadow]} maxFontSizeMultiplier={1.7}>
                    {getClosingEncouragement()}
                  </Text>
                </View>
              </SoftFadeIn>
            )}

            {/* Partner presence — real completion data, avatar + status */}
            {isPaired && (
              <View style={{ marginBottom: 16 }}>
                <ImmersivePartnerStatus
                  name={partnerName}
                  photo={partner?.profilePicture}
                  label={statusLabel}
                  complete={pDone}
                  onArt={onArt}
                  onArtSoft={onArtSoft}
                  glassBg={glassBg}
                  glassBorder={glassBorder}
                />
              </View>
            )}

            {/* Primary action — "Amen" → "Prayer Complete"; preserves handleMark */}
            <ImmersiveActionButton
              done={iDone}
              onMark={() => handleMark("closing_prayer")}
              markLabel="Amen"
              doneLabel="Prayer Complete"
              reducedMotion={reducedMotion}
            />

            {/* Finish → open the premium completion modal (no standalone page) */}
            {iDone && (
              <Pressable
                style={{ marginTop: 12, borderRadius: 18, overflow: "hidden" }}
                onPress={() => setShowCompletionModal(true)}
                accessibilityRole="button"
                accessibilityLabel="Finish devotional"
              >
                <View style={{ backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingVertical: 17 }}>
                  <Text style={{ fontSize: 16.5, fontWeight: "800", color: "#1E1B33" }}>Finish Devotional</Text>
                  <Ionicons name="arrow-forward" size={18} color="#1E1B33" />
                </View>
              </Pressable>
            )}
          </Animated.View>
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
                : "Today's Devotional"}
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
              </ScrollView>
            )}
          </Animated.View>

          {/* ── Duolingo progress bar — fixed below carousel ── */}
          <ProgressBar scrollX={scrollX} total={TOTAL_PAGES} currentPage={currentPage} colors={colors} />
          <View style={{ height: Math.max(insets.bottom, 8) }} />
        </>
      )}

      {/* ── Completion modal — the devotional ends here, then returns Home ── */}
      <DevotionalCompletionModal
        visible={showCompletionModal}
        colors={colors}
        darkMode={darkMode}
        reducedMotion={reducedMotion}
        myPhoto={user?.profilePicture}
        partnerPhoto={partner?.profilePicture}
        myName={myName}
        partnerName={partnerName}
        isPaired={isPaired}
        encouragement={getClosingEncouragement()}
        buttonLabel={isFirstJourney ? (finishing ? "Finishing…" : finishError ? "Retry" : "Return Home") : "Return Home"}
        buttonDisabled={finishing}
        errorText={isFirstJourney && finishError ? "Couldn't save your progress. Please try again." : undefined}
        // handleDevotionalDone navigates Home on success (normal: router.back;
        // first-journey: persist + replace). On a first-journey save failure it
        // keeps this modal open showing Retry — so do NOT pre-dismiss here.
        onReturnHome={handleDevotionalDone}
      />

      {/* ── Length modal ── */}
      <LengthModal
        visible={showLengthModal}
        current={length}
        colors={colors}
        onSelect={setLength}
        onClose={() => setShowLengthModal(false)}
      />

      {/* Drawn off-screen purely so Share has something to export. Never
          visible, and never part of the layout above. */}
      {!!devotional && (
        <ShareCardImage
          ref={verseCardRef}
          spec={verseCard(devotional.content.verse, devotional.content.reference)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

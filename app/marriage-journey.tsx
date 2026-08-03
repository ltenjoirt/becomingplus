import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Easing, Image, NativeScrollEvent, NativeSyntheticEvent,
  Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { doc, onSnapshot } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useChallenges } from "../context/ChallengesContext";
import { useStreak } from "../context/StreakContext";
import { ConfettiOverlay } from "../components/ConfettiOverlay";
import { UsPlusConfettiBurst } from "../components/UsPlusConfettiBurst";
import {
  MARRIAGE_TOPICS, MARRIAGE_JOURNEY_TOTAL_DAYS, fetchOrGenerateLesson, markLessonDone,
  normalizeLessonContent,
  type MarriageTopic, type DailyMarriageLesson,
} from "../lib/marriageJourneyService";

// Marriage Journey's lesson screen — a single scrollable page per day (not a
// multi-section carousel like devotional.tsx: a lesson is short and
// single-purpose by design). The day number lives on the active Challenge
// (sharedProgress + 1) and only advances once BOTH partners mark today's
// lesson done — mirrors the exact bridge pattern devotional/every other
// grow_together activity already uses (logGrowTogether, recentLogs-guarded).
//
// Redesigned as a guided experience (Headspace/Fitness+/Duolingo-style)
// rather than an article: a hero, single-idea cards, and a scroll-driven
// Read → Reflect → Action → Complete tracker that guides the couple toward
// today's challenge instead of dumping paragraphs on them.

type Colors = ReturnType<typeof useTheme>["colors"];

const PURPLE_GRADIENT: [string, string] = ["#7C3AED", "#4F46E5"];
const STEPS = ["Read", "Reflect", "Action", "Complete"] as const;
const heroImage = require("../assets/lesson-hero-couple-talking.png");

// ── Scroll-driven step tracker ──────────────────────────────────────────────

function LessonStepTracker({ activeStep, colors }: { activeStep: number; colors: Colors }) {
  return (
    <View style={styles.tracker}>
      {STEPS.map((label, i) => {
        const isActive = i === activeStep;
        const isDone   = i < activeStep;
        return (
          <React.Fragment key={label}>
            {i > 0 && (
              <View style={[styles.trackerLine, { backgroundColor: isDone || isActive ? colors.purple : colors.border }]} />
            )}
            <View style={styles.trackerStep}>
              {isActive ? (
                <View style={styles.trackerDotActiveWrap}>
                  <LinearGradient colors={PURPLE_GRADIENT} style={styles.trackerDotActive} />
                </View>
              ) : (
                <View style={[styles.trackerDot, {
                  backgroundColor: isDone ? colors.purple : "transparent",
                  borderColor:     isDone ? colors.purple : colors.border,
                }]} />
              )}
              <Text style={[styles.trackerLabel, {
                color:      isActive ? colors.foreground : colors.mutedForeground,
                fontWeight: isActive ? "800" : "600",
              }]}>{label}</Text>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

// ── Section primitives ──────────────────────────────────────────────────────

function SectionCard({ colors, children, style }: { colors: Colors; children: React.ReactNode; style?: object }) {
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }, style]}>
      {children}
    </View>
  );
}

function CardHeader({ emoji, title, colors }: { emoji: string; title: string; colors: Colors }) {
  return (
    <View style={styles.cardHeaderRow}>
      <Text style={styles.cardEmoji}>{emoji}</Text>
      <Text style={[styles.cardTitle, { color: colors.foreground }]}>{title}</Text>
    </View>
  );
}

function KeyIdeaCard({ intro, highlight, colors }: { intro: string; highlight: string; colors: Colors }) {
  return (
    <SectionCard colors={colors}>
      <CardHeader emoji="💡" title="Key Idea" colors={colors} />
      <Text style={[styles.bodyText, { color: colors.foreground }]}>{intro}</Text>
      <Text style={[styles.bodyText, { color: colors.primary, fontWeight: "700", marginTop: 8 }]}>{highlight}</Text>
    </SectionCard>
  );
}

// `lines` is optional and defaulted below — belt-and-suspenders alongside
// normalizeLessonContent upstream, so this card can never crash even if a
// future caller (a test, a mock, a refactor) constructs lesson content
// without going through that normalizer.
function BiblicalPerspectiveCard({ lines = [], colors }: { lines?: string[]; colors: Colors }) {
  return (
    <SectionCard colors={colors}>
      <CardHeader emoji="📖" title="Biblical Perspective" colors={colors} />
      <View style={{ gap: 8 }}>
        {(lines ?? []).map((l, i) => (
          <Text key={i} style={[styles.bodyText, { color: colors.foreground }]}>{l}</Text>
        ))}
      </View>
    </SectionCard>
  );
}

function WhatYoullLearnCard({ items = [], colors }: { items?: string[]; colors: Colors }) {
  const safeItems = items ?? [];
  return (
    <SectionCard colors={colors}>
      <Text style={[styles.cardTitle, { color: colors.foreground }]}>What You'll Learn</Text>
      <View style={{ marginTop: 12 }}>
        {safeItems.map((item, i) => (
          <View key={i} style={[styles.learnRow, i < safeItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border + "30" }]}>
            <View style={[styles.learnCheck, { backgroundColor: colors.primary + "18" }]}>
              <Ionicons name="checkmark" size={14} color={colors.primary} />
            </View>
            <Text style={[styles.learnText, { color: colors.foreground }]}>{item}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
          </View>
        ))}
      </View>
    </SectionCard>
  );
}

function ReflectQuestionCard({ index, question, colors }: { index: number; question: string; colors: Colors }) {
  return (
    <SectionCard colors={colors} style={styles.reflectCard}>
      <View style={[styles.reflectBadge, { backgroundColor: colors.purple + "18" }]}>
        <Text style={[styles.reflectBadgeText, { color: colors.purple }]}>{index}</Text>
      </View>
      <Text style={[styles.reflectQuestion, { color: colors.foreground }]}>{question}</Text>
    </SectionCard>
  );
}

// Today's Action — the moment couples put the lesson into practice. No "start":
// the steps are clear instructions the couple can begin immediately, and the only
// primary action ("We Did This Together") lives just below (completion section).
function TodaysActionCard({ subtitle, steps = [], colors }: {
  subtitle: string; steps?: string[]; colors: Colors;
}) {
  const safeSteps = (steps ?? []).filter(s => !!s && s.trim().length > 0);
  return (
    <View style={[styles.challengeCard, { backgroundColor: colors.card, borderColor: colors.purple + "30", shadowColor: colors.purple }]}>
      <View style={styles.challengeHeaderRow}>
        <LinearGradient colors={PURPLE_GRADIENT} style={styles.challengeIconWrap}>
          <Ionicons name="heart-outline" size={18} color="#fff" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={[styles.challengeTitle, { color: colors.foreground }]}>Today's Action</Text>
        </View>
      </View>

      {!!subtitle && (
        <Text style={[styles.actionDescription, { color: colors.foreground }]}>{subtitle}</Text>
      )}

      {safeSteps.length > 0 && (
        <>
          <Text style={[styles.actionStepsLabel, { color: colors.mutedForeground }]}>Action Steps</Text>
          <View style={{ gap: 12 }}>
            {safeSteps.map((s, i) => (
              <View key={i} style={styles.actionStepRow}>
                <View style={[styles.actionBullet, { backgroundColor: colors.purple }]} />
                <Text style={[styles.challengeStepText, { color: colors.foreground }]}>{s}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      <Text style={[styles.takeYourTime, { color: colors.mutedForeground }]}>
        Take your time. Come back when you've completed today's action together.
      </Text>
    </View>
  );
}

function PartnerStatusPill({ partnerName, partnerDone }: { partnerName: string; partnerDone: boolean }) {
  const color = partnerDone ? "#22C55E" : "#F59E0B";
  return (
    <View style={[styles.statusPill, { backgroundColor: color + "14", borderColor: color + "35" }]}>
      <Text style={{ fontSize: 12 }}>{partnerDone ? "🟢" : "🟡"}</Text>
      <Text style={[styles.statusPillText, { color }]}>
        {partnerDone ? `${partnerName} completed this` : `Waiting for ${partnerName}…`}
      </Text>
    </View>
  );
}

function RewardRow({ emoji, text, tint, colors }: { emoji: string; text: string; tint: string; colors: Colors }) {
  return (
    <View style={[styles.rewardRow, { backgroundColor: tint + "14", borderColor: tint + "30" }]}>
      <Text style={{ fontSize: 18 }}>{emoji}</Text>
      <Text style={[styles.rewardText, { color: colors.foreground }]}>{text}</Text>
    </View>
  );
}

function LessonCompleteState({ colors }: { colors: Colors }) {
  const heartScale = useRef(new Animated.Value(1)).current;
  const [burst] = useState(true);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(heartScale, { toValue: 1.08, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(heartScale, { toValue: 1,    duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [heartScale]);

  return (
    <View style={styles.completeWrap}>
      <ConfettiOverlay active={burst} palette={[colors.primary, colors.accent, colors.purple, colors.gold]} />
      <View style={{ alignItems: "center" }}>
        <Animated.View style={{ transform: [{ scale: heartScale }] }}>
          <Text style={{ fontSize: 44 }}>❤️</Text>
        </Animated.View>
        <UsPlusConfettiBurst trigger={burst} size={44} />
      </View>
      <Text style={[styles.completeTitle, { color: colors.foreground }]}>Lesson Complete</Text>

      <View style={{ gap: 10, width: "100%", marginTop: 4 }}>
        <RewardRow emoji="🪙" text="+25 Coins Earned" tint={colors.gold} colors={colors} />
        <RewardRow emoji="🔥" text="Relationship Streak +1" tint={colors.primary} colors={colors} />
        <RewardRow emoji="🔓" text="Next Lesson Unlocks Tomorrow" tint={colors.purple} colors={colors} />
      </View>
    </View>
  );
}

// ── Screen ───────────────────────────────────────────────────────────────────

export default function MarriageJourneyScreen() {
  const router = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const { activeChallenges, logGrowTogether } = useChallenges();
  const { recordActivity } = useStreak();

  const challenge = activeChallenges.find(c => c.mode === "grow_together" && c.growActivity === "book");
  const topic     = (challenge?.marriageTopic as MarriageTopic | undefined) ?? null;
  const topicMeta = topic ? MARRIAGE_TOPICS.find(t => t.id === topic) : undefined;
  const total     = challenge?.total ?? MARRIAGE_JOURNEY_TOTAL_DAYS;
  const shared    = challenge?.sharedProgress ?? 0;
  const day       = Math.min(shared + 1, total);
  const isComplete = shared >= total;

  const isPaired = !!partner;
  const isP1     = !!challenge && user?.inviteCode === challenge.createdBy;
  const partnerName = partner?.name ?? "Partner";

  const [lesson,  setLesson]  = useState<DailyMarriageLesson | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!challenge || !topic || !topicMeta || isComplete) { setLoading(false); return; }
    setLoading(true);
    setLesson(null);
    fetchOrGenerateLesson(challenge.coupleId, topic, topicMeta.label, day, total)
      .then(setLesson)
      .finally(() => setLoading(false));
  }, [challenge?.id, topic, day, total, isComplete]);

  // Live sync so a partner's completion appears without needing to reopen the
  // screen. This reads the same Firestore doc independently of
  // fetchOrGenerateLesson above, so it needs its own normalizeLessonContent
  // pass — without it, a legacy-shaped doc (or any future malformed write)
  // would set undefined array fields (e.g. biblicalPerspective) straight
  // into state and crash the card components that .map() over them.
  useEffect(() => {
    if (!challenge || !topic) return;
    const ref = doc(db, "marriage_lessons", `${challenge.coupleId}_${topic}_${day}`);
    const unsub = onSnapshot(ref, snap => {
      if (!snap.exists()) return;
      const data = snap.data() as DailyMarriageLesson;
      setLesson({ ...data, content: normalizeLessonContent(data.content as unknown as Record<string, unknown>) });
    });
    return () => unsub();
  }, [challenge?.coupleId, topic, day]);

  const myDone      = isP1 ? !!lesson?.p1Done : !!lesson?.p2Done;
  const partnerDone = isP1 ? !!lesson?.p2Done : !!lesson?.p1Done;
  const bothComplete = isPaired ? (myDone && partnerDone) : myDone;

  // Bridge: once both partners finish today's lesson, bump the journey's day
  // count — same idempotent, recentLogs-guarded call devotional/every other
  // grow_together activity already uses, safe to run on every mount.
  useEffect(() => {
    if (!challenge || !bothComplete) return;
    const today = new Date().toISOString().split("T")[0];
    const alreadyLogged = (challenge.recentLogs ?? []).some(l => l.date === today);
    if (alreadyLogged) return;
    logGrowTogether(challenge.id, 1).catch(() => {});
  }, [challenge, bothComplete, logGrowTogether]);

  const handleMarkDone = async () => {
    if (!challenge || !topic || myDone) return;
    await markLessonDone(challenge.coupleId, topic, day, isP1);
    recordActivity();
  };

  // Scroll-driven Read → Reflect → Action tracker; locks to Action/Complete
  // once the couple has actually acted, rather than tracking scroll forever.
  const scrollRef = useRef<ScrollView>(null);
  const sectionY  = useRef({ reflect: 0, challenge: 0, complete: 0 });
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (bothComplete) setActiveStep(3);
    else if (myDone) setActiveStep(2);
  }, [myDone, bothComplete]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (myDone) return;
    const y = e.nativeEvent.contentOffset.y + 220;
    if (y >= sectionY.current.challenge) setActiveStep(2);
    else if (y >= sectionY.current.reflect) setActiveStep(1);
    else setActiveStep(0);
  };

  const scrollToComplete = () => {
    scrollRef.current?.scrollTo({ y: sectionY.current.complete, animated: true });
  };

  // Once both partners have marked the action done, gently advance both to the
  // Complete step (the celebration) — no manual scrolling needed.
  useEffect(() => {
    if (bothComplete) { const t = setTimeout(scrollToComplete, 350); return () => clearTimeout(t); }
  }, [bothComplete]);

  if (!challenge || !topic || !topicMeta) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }]}>
        <Ionicons name="book-outline" size={40} color={colors.mutedForeground} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground, textAlign: "center" }}>No active Marriage Journey</Text>
        <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center" }}>Start one from Grow Together → Marriage.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backRow}>
          <Ionicons name="chevron-back" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        <Text style={[styles.dayLabel, { color: colors.mutedForeground }]}>
          {isComplete ? "JOURNEY COMPLETE" : `DAY ${day} OF ${total}`}
        </Text>
        <Text style={[styles.topicLabel, { color: colors.foreground }]}>{topicMeta.label}</Text>
      </View>

      {!isComplete && !loading && lesson && <LessonStepTracker activeStep={activeStep} colors={colors} />}

      {isComplete ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 32 }}>
          <Text style={{ fontSize: 56 }}>🎉</Text>
          <Text style={{ fontSize: 22, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>
            You completed your{"\n"}{topicMeta.label} journey!
          </Text>
          <Text style={{ fontSize: 14, color: colors.mutedForeground, textAlign: "center" }}>
            Start a new topic anytime from Grow Together → Marriage.
          </Text>
          <Pressable onPress={() => router.back()} style={{ marginTop: 8, borderRadius: 16, overflow: "hidden" }}>
            <LinearGradient colors={PURPLE_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingHorizontal: 28, paddingVertical: 14 }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#fff" }}>Done</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !lesson ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 }}>
          <Ionicons name="cloud-offline-outline" size={32} color={colors.mutedForeground} />
          <Text style={{ fontSize: 14, color: colors.mutedForeground, textAlign: "center" }}>Couldn't load today's lesson. Check your connection and try again.</Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          onScroll={handleScroll}
          scrollEventThrottle={32}
          contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 40, gap: 22 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero */}
          <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
            <View style={[styles.heroImageWrap, { backgroundColor: colors.surface }]}>
              <Image source={heroImage} resizeMode="contain" style={styles.heroImage} />
            </View>
            <View style={styles.heroTextWrap}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                <Text style={{ fontSize: 22 }}>❤️</Text>
                <Text style={[styles.heroTitle, { color: colors.foreground }]}>{lesson.content.title}</Text>
              </View>
              <Text style={[styles.heroSubtitle, { color: colors.mutedForeground }]}>{lesson.content.heroSubtitle}</Text>
            </View>
          </View>

          <KeyIdeaCard intro={lesson.content.keyIdeaIntro} highlight={lesson.content.keyIdeaHighlight} colors={colors} />

          <BiblicalPerspectiveCard lines={lesson.content.biblicalPerspective} colors={colors} />

          <WhatYoullLearnCard items={lesson.content.whatYoullLearn} colors={colors} />

          <View
            style={{ gap: 14 }}
            onLayout={e => { sectionY.current.reflect = e.nativeEvent.layout.y; }}
          >
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>REFLECT TOGETHER</Text>
            {(lesson.content.reflectionQuestions ?? []).slice(0, 2).map((q, i) => (
              <ReflectQuestionCard key={i} index={i + 1} question={q} colors={colors} />
            ))}
          </View>

          <View onLayout={e => { sectionY.current.challenge = e.nativeEvent.layout.y; }}>
            <TodaysActionCard
              subtitle={lesson.content.challengeSubtitle}
              steps={lesson.content.challengeSteps}
              colors={colors}
            />
          </View>

          <View
            style={{ gap: 16, alignItems: "center" }}
            onLayout={e => { sectionY.current.complete = e.nativeEvent.layout.y; }}
          >
            {bothComplete ? (
              <LessonCompleteState colors={colors} />
            ) : myDone ? (
              <>
                <View style={[styles.doneBadge, { backgroundColor: colors.primary + "14", borderColor: colors.primary + "35" }]}>
                  <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                  <Text style={[styles.doneBadgeText, { color: colors.primary }]}>You completed today's action</Text>
                </View>
                {isPaired && <PartnerStatusPill partnerName={partnerName} partnerDone={partnerDone} />}
                {isPaired && (
                  <Text style={{ fontSize: 12, color: colors.mutedForeground, textAlign: "center" }}>
                    Day {day + 1} unlocks once {partnerName} finishes too.
                  </Text>
                )}
              </>
            ) : (
              <>
                {isPaired && <PartnerStatusPill partnerName={partnerName} partnerDone={partnerDone} />}
                <Pressable onPress={handleMarkDone} style={styles.completeBtnWrap}>
                  <LinearGradient colors={PURPLE_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.completeBtn}>
                    <Ionicons name="checkmark-circle-outline" size={22} color="#fff" />
                    <Text style={styles.completeBtnText}>We Did This Together</Text>
                  </LinearGradient>
                </Pressable>
              </>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },

  // Header
  header:   { paddingHorizontal: 20, paddingBottom: 4, gap: 2 },
  backRow:  { flexDirection: "row", alignItems: "center", marginLeft: -6, marginBottom: 6 },
  backText: { fontSize: 16, fontWeight: "600" },
  dayLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  topicLabel: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5, marginTop: 2 },

  // Step tracker
  tracker:     { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 20, marginTop: 18, marginBottom: 4 },
  trackerStep: { alignItems: "center", width: 64, gap: 6 },
  trackerLine: { flex: 1, height: 2, marginTop: 5 },
  trackerDot:  { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  trackerDotActiveWrap: {
    shadowColor: "#7C3AED", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.65, shadowRadius: 8, elevation: 6,
  },
  trackerDotActive: { width: 12, height: 12, borderRadius: 6 },
  trackerLabel: { fontSize: 11 },

  // Generic card
  card: { borderRadius: 24, padding: 20, borderWidth: 1, gap: 10, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 16, elevation: 2 },
  cardHeaderRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardEmoji: { fontSize: 18 },
  cardTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.2 },
  bodyText:  { fontSize: 15, lineHeight: 24 },

  // What You'll Learn
  learnRow:   { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13 },
  learnCheck: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  learnText:  { flex: 1, fontSize: 14.5, fontWeight: "500" },

  // Hero
  heroCard:     { borderRadius: 28, borderWidth: 1, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.14, shadowRadius: 26, elevation: 8 },
  heroImageWrap:{ width: "100%", height: 190, alignItems: "center", justifyContent: "center" },
  heroImage:    { width: "82%", height: "82%" },
  heroTextWrap: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 22, gap: 8 },
  heroTitle:    { flex: 1, fontSize: 23, fontWeight: "800", letterSpacing: -0.5, lineHeight: 29 },
  heroSubtitle: { fontSize: 14.5, lineHeight: 22 },

  // Section label
  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },

  // Reflect
  reflectCard:      { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingVertical: 22 },
  reflectBadge:      { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  reflectBadgeText:  { fontSize: 14, fontWeight: "800" },
  reflectQuestion:   { flex: 1, fontSize: 15.5, lineHeight: 23, fontWeight: "500" },

  // Today's Action
  challengeCard:       { borderRadius: 28, borderWidth: 1.5, padding: 22, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.18, shadowRadius: 24, elevation: 8 },
  challengeHeaderRow:  { flexDirection: "row", alignItems: "center", gap: 14 },
  challengeIconWrap:   { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  challengeTitle:      { fontSize: 19, fontWeight: "800", letterSpacing: -0.3 },
  challengeSubtitle:   { fontSize: 14, lineHeight: 20, marginTop: 2 },
  challengeStepText:   { flex: 1, fontSize: 14.5, fontWeight: "500", lineHeight: 21 },
  actionDescription:   { fontSize: 15.5, lineHeight: 23, marginTop: 14, fontWeight: "500" },
  actionStepsLabel:    { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase", marginTop: 20, marginBottom: 12 },
  actionStepRow:       { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  actionBullet:        { width: 7, height: 7, borderRadius: 3.5, marginTop: 7 },
  takeYourTime:        { fontSize: 13.5, lineHeight: 20, fontWeight: "600", marginTop: 20, fontStyle: "italic" },

  // Waiting / done status pill
  statusPill:     { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, borderWidth: 1 },
  statusPillText: { fontSize: 13, fontWeight: "700" },

  // Done (mine, waiting on partner) badge
  doneBadge:     { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 18, borderWidth: 1 },
  doneBadgeText: { fontSize: 14.5, fontWeight: "800" },

  // Complete button
  completeBtnWrap: {
    width: "100%", borderRadius: 22, overflow: "hidden",
    shadowColor: "#7C3AED", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.35, shadowRadius: 22, elevation: 10,
  },
  completeBtn:     { paddingVertical: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  completeBtnText: { fontSize: 17, fontWeight: "800", color: "#fff" },

  // Lesson complete state
  completeWrap:  { alignItems: "center", gap: 14, paddingTop: 8, width: "100%" },
  completeTitle: { fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  rewardRow:     { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 16, borderWidth: 1 },
  rewardText:    { fontSize: 14.5, fontWeight: "700" },
});

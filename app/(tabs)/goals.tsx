import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Animated, Modal, TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NAV_CLEARANCE } from "../../constants/navigation";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useGoals, Goal } from "../../context/GoalsContext";
import { useChallenges, Challenge } from "../../context/ChallengesContext";
import { useUser } from "../../context/UserContext";
import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useNudges } from "../../context/NudgesContext";
import { GrowTogetherDashboard } from "../../components/GrowTogetherDashboard";
import { GrowTogetherCelebration } from "../../components/GrowTogetherCelebration";
import {
  LifeCategory, CATEGORY_ORDER, GROW_ACTIVITY_META, getCategoryColor,
  GOAL_TYPE_CATEGORY, GROW_ACTIVITY_CATEGORY,
} from "../../lib/growTogetherCategories";
import { isActivePersonalJourney } from "../../lib/journeys";
import { useFitness } from "../../context/FitnessContext";
import { relContentFor, FlagshipJourney } from "../../lib/relationshipContent";

function getFrequencyLabel(goal: Goal): string {
  switch (goal.type) {
    case "prayer":
    case "meditation": return "Daily";
    case "date-night": {
      const f = goal.dateFrequency ?? "monthly";
      return f === "weekly" ? "Weekly" : f === "biweekly" ? "Every 2 Weeks" : "Monthly";
    }
    case "walk":    return "Weekly";
    case "savings": return "Ongoing";
    default:        return "Custom";
  }
}

// ── Animated gradient progress bar ───────────────────────────────────────────

function AnimatedProgressBar({ progress, gradColors, height = 8 }: {
  progress: number;
  gradColors: [string, string];
  height?: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const { colors } = useTheme();

  useEffect(() => {
    Animated.timing(anim, {
      toValue: progress,
      duration: 900,
      delay: 250,
      useNativeDriver: false,
    }).start();
  }, [progress]);

  return (
    <View style={{ height, backgroundColor: colors.border, borderRadius: height / 2, overflow: "hidden" }}>
      <Animated.View style={{
        height,
        borderRadius: height / 2,
        overflow: "hidden",
        width: anim.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }),
      }}>
        <LinearGradient
          colors={gradColors}
          style={{ width: 400, height }}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        />
      </Animated.View>
    </View>
  );
}

// ── Entrance animation ────────────────────────────────────────────────────────

function FadeInView({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: any }) {
  const opacity    = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity,    { toValue: 1, duration: 300, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 260, delay, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

// ── Featured Journey card ──────────────────────────────────────────────────────
// Auto-selects the single most-recently-active thing the couple is working
// on, across both data models (GoalsContext goals + grow_together
// Challenges), and spotlights it the way Apple Fitness spotlights "today's
// activity." No new image assets — a large, low-opacity icon watermark of
// the category's own icon stands in for illustration, matching the same
// "lean on Ionicons + gradients, not new imagery" call made in the original
// Grow Together redesign.

type FeaturedSelection =
  | { kind: "goal"; goal: Goal; started: boolean }
  | { kind: "challenge"; challenge: Challenge; started: boolean }
  | { kind: "fitness"; started: boolean; progress: number }
  | { kind: "suggestion" };

// The hero represents the couple's ONE active journey. Priority:
//   1. The single active personal journey (Trust / Communication / Date Night /
//      Home Project / Build-Your-Own…) — the thing the one-journey rule governs.
//   2. Fitness — the exception that runs alongside a journey; featured when it's
//      the only active journey (a personal journey outranks it above).
//   3. A legacy GoalsContext goal, so goal-only users aren't stranded.
//   4. Otherwise the empty "Choose Your Next Journey" invitation.
// Daily-habit challenges (devotional / gratitude / pray) are intentionally NOT
// featured here — they live on Home, and the hero must not duplicate them.
function pickFeatured(
  goals: Goal[],
  growChallenges: Challenge[],
  fitness: { active: boolean; progress: number },
): FeaturedSelection {
  const personal = growChallenges.find(isActivePersonalJourney);
  if (personal) return { kind: "challenge", challenge: personal, started: true };

  if (fitness.active) return { kind: "fitness", started: fitness.progress > 0, progress: fitness.progress };

  const activeGoals = goals.filter(g => !!g.lastActivityDate);
  if (activeGoals.length > 0) {
    activeGoals.sort((a, b) => b.lastActivityDate!.localeCompare(a.lastActivityDate!));
    return { kind: "goal", goal: activeGoals[0], started: true };
  }
  if (goals.length > 0) return { kind: "goal", goal: goals[0], started: false };
  return { kind: "suggestion" };
}

// Derive the short "where are we" line for an active grow challenge: "Day 3 of
// 7" when the journey has a finite length, otherwise the activity's tagline.
function challengeProgressLine(c: Challenge): string {
  const done = c.sharedProgress ?? 0;
  if (c.total > 0) return `Day ${Math.min(done + 1, c.total)} of ${c.total}`;
  const meta = GROW_ACTIVITY_META[c.growActivity ?? "custom_gt"];
  return meta?.description ?? "Keep building this together.";
}

function FeaturedJourneyCard({ selection, flagship, S, colors, onOpenChallenge, onStartRecommended }: {
  selection: FeaturedSelection;
  flagship: FlagshipJourney;
  S: ReturnType<typeof makeStyles>;
  colors: FullThemeColors;
  onOpenChallenge: (c: Challenge) => void;
  onStartRecommended: () => void;
}) {
  const router = useRouter();

  // ── Empty state — no active journey. Instead of a generic prompt, recommend
  // the ONE flagship journey personalized to the couple's relationship status
  // (Dating → Preparing for Marriage, Engaged → Marriage Preparation, Married →
  // Marriage Foundations). This is their "start your first journey". ─────────
  if (selection.kind === "suggestion") {
    const tint = getCategoryColor("Marriage", colors);
    return (
      <Pressable style={[S.featuredCard, { backgroundColor: colors.card, borderColor: tint + "20" }]} onPress={onStartRecommended}>
        <LinearGradient colors={[tint + "22", tint + "05"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject} />
        <Ionicons name="heart-outline" size={140} color={tint} style={[S.featuredWatermark, { opacity: 0.09 }]} />

        <View style={[S.featuredIconTile, { backgroundColor: tint + "22" }]}>
          <Ionicons name="heart-outline" size={26} color={tint} />
        </View>
        <Text style={[S.featuredLabel, { color: tint }]}>RECOMMENDED FOR YOU</Text>
        <Text style={[S.featuredTitle, { color: colors.foreground }]}>{flagship.title}</Text>
        <Text style={[S.featuredDesc, { color: colors.mutedForeground }]}>{flagship.blurb}</Text>

        <View style={[S.featuredCta, { backgroundColor: tint }]}>
          <Text style={S.featuredCtaText}>Start Your First Journey</Text>
          <Ionicons name="arrow-forward" size={16} color="#fff" />
        </View>
      </Pressable>
    );
  }

  let category: LifeCategory = "Faith";
  let title = "";
  let description = "";
  let progress: number | null = null;
  const ctaLabel = selection.started ? "Continue Journey" : "Start Journey";
  let onPress = () => {};

  if (selection.kind === "fitness") {
    category = "Fitness";
    title = `${selection.started ? "Continue" : "Start"} Fitness`;
    description = "Workouts, steps & streaks — together.";
    progress = selection.progress;
    onPress = () => router.push("/fitness" as any);
  } else if (selection.kind === "goal") {
    const g = selection.goal;
    category = GOAL_TYPE_CATEGORY[g.type];
    title = `${selection.started ? "Continue" : "Start"} ${g.title}`;
    description = getFrequencyLabel(g);
    progress = g.progress;
    onPress = () => router.push(`/goal-details?goalId=${g.id}` as any);
  } else {
    const c = selection.challenge;
    category = GROW_ACTIVITY_CATEGORY[c.growActivity ?? "custom_gt"] ?? "Custom";
    const meta = GROW_ACTIVITY_META[c.growActivity ?? "custom_gt"];
    title = `${selection.started ? "Continue" : "Start"} ${c.title}`;
    description = selection.started ? challengeProgressLine(c) : (meta?.description ?? "Keep building this together.");
    progress = c.total > 0 ? Math.min(((c.sharedProgress ?? 0) / c.total) * 100, 100) : 0;
    onPress = () => onOpenChallenge(c);
  }

  const tint = getCategoryColor(category, colors);
  const icon = CATEGORY_ORDER.find(cat => cat.key === category)?.icon ?? "sparkles-outline";

  return (
    <Pressable style={[S.featuredCard, { backgroundColor: colors.card, borderColor: tint + "20" }]} onPress={onPress}>
      <LinearGradient colors={[tint + "22", tint + "05"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject} />
      <Ionicons name={icon as any} size={140} color={tint} style={[S.featuredWatermark, { opacity: 0.09 }]} />

      <View style={[S.featuredIconTile, { backgroundColor: tint + "22" }]}>
        <Ionicons name={icon as any} size={26} color={tint} />
      </View>
      <Text style={[S.featuredLabel, { color: tint }]}>{category.toUpperCase()}</Text>
      <Text style={[S.featuredTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[S.featuredDesc, { color: colors.mutedForeground }]}>{description}</Text>

      {progress !== null && (
        <View style={{ marginTop: 16, marginBottom: 4 }}>
          <AnimatedProgressBar progress={progress} gradColors={[tint, colors.purple]} height={7} />
          <Text style={[S.featuredProgressText, { color: colors.mutedForeground }]}>{Math.round(progress)}% complete</Text>
        </View>
      )}

      <View style={[S.featuredCta, { backgroundColor: tint }]}>
        <Text style={S.featuredCtaText}>{ctaLabel}</Text>
        <Ionicons name="arrow-forward" size={16} color="#fff" />
      </View>
    </Pressable>
  );
}

// The four primary Grow categories (Phase 1). Date Night / Money / Custom are
// intentionally NOT here — they become journeys inside these categories in
// later phases. `colorKey` maps to an existing LifeCategory purely for the
// accent tint (theme-aware, never hardcoded); navigation targets the existing
// category screens until later phases rebuild them.
const GROW_CATEGORIES: { title: string; icon: string; desc: string; colorKey: LifeCategory; category?: LifeCategory; route?: string }[] = [
  { title: "Relationships", icon: "heart-outline",   desc: "Strengthen your relationship intentionally.", colorKey: "Marriage", route: "/relationships-category" },
  { title: "Faith",         icon: "book-outline",    desc: "Grow closer to God together.",                colorKey: "Faith",    route: "/faith-category" },
  { title: "Home",          icon: "home-outline",    desc: "Build a life you're both proud of.",          colorKey: "Home",     route: "/home-category" },
  { title: "Health",        icon: "barbell-outline", desc: "Build healthy habits together.",              colorKey: "Fitness",  route: "/health-category" },
];

// ── Shared styles for the small "Log Together" amount-entry modal ────────────
const logStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" },
  title: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  optionRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 16 },
  startBtn: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  startBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function GoalsScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const { goals } = useGoals();
  const { activeChallenges, completedChallenges, logGrowTogether, ackGrowCelebration } = useChallenges();
  const { profile: fitnessProfile, weeklyCompletion: fitnessWeekly, paused: fitnessPaused, archived: fitnessArchived } = useFitness();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { unreadNudges, markRead } = useNudges();

  const myName      = user?.name    ?? "You";
  const partnerName = partner?.name ?? "Partner";

  // ── Grow Together: journeys from the Challenge/growActivity system ─────────
  const growChallenges = useMemo(
    // Save Together was removed — never surface any legacy growActivity "save"
    // challenge (from old cached/Firestore data) as a journey, so the feature
    // can't reappear.
    () => activeChallenges.filter(c => c.mode === "grow_together" && c.growActivity !== "save"),
    [activeChallenges],
  );

  const fitnessActive = !!fitnessProfile && !fitnessArchived && !fitnessPaused;
  const featuredSelection = useMemo(
    () => pickFeatured(goals, growChallenges, { active: fitnessActive, progress: fitnessWeekly }),
    [goals, growChallenges, fitnessActive, fitnessWeekly],
  );

  // The recommended flagship journey is personalized to the couple's
  // relationship status (Dating / Engaged / Married). Shown in the empty state.
  const relContent = relContentFor(user?.relationshipType);
  // "Start Your First Journey" opens the Relationships category, where the
  // status-appropriate flagship journey lives.
  const startRecommended = () => router.push("/relationships-category" as any);

  const [growDashChallenge, setGrowDashChallenge] = useState<Challenge | null>(null);
  const [showGrowDash, setShowGrowDash] = useState(false);

  // Generic "Log Together" amount entry — used by every grow_together
  // activity whose dashboard CTA doesn't navigate elsewhere or open its own
  // bespoke modal (Pray Together, Evening Walk, Save Together contributions,
  // and the generic journeys).
  const [logChallengeId, setLogChallengeId] = useState<string | null>(null);
  const [logAmount, setLogAmount] = useState(1);
  const [logAmountText, setLogAmountText] = useState("");
  const logChallenge = growChallenges.find(c => c.id === logChallengeId);
  const isLogSave = logChallenge?.growActivity === "save";

  const handleLogSave = async () => {
    if (!logChallengeId) return;
    const amount = isLogSave ? (parseFloat(logAmountText) || 0) : logAmount;
    if (isLogSave && amount <= 0) return;
    await logGrowTogether(logChallengeId, amount);
    setLogChallengeId(null);
  };

  // ── Grow Together celebration — Firebase-driven so both phones see it ─────
  // Shows whenever a completed GT challenge has NOT been acked by this user.
  const myCode = user?.inviteCode ?? "";
  const [growCelebId, setGrowCelebId] = useState<string | null>(null);
  const [showGrowCeleb, setShowGrowCeleb] = useState(false);
  const growCelebChallenge = growCelebId ? completedChallenges.find(c => c.id === growCelebId) ?? null : null;

  useEffect(() => {
    if (!myCode) return;
    const target = completedChallenges.find(
      c => c.mode === "grow_together" &&
           Array.isArray(c.growCelebAckedBy) &&
           !c.growCelebAckedBy.includes(myCode),
    );
    if (!target) return;
    if (showGrowCeleb && growCelebId === target.id) return;
    const t = setTimeout(() => { setGrowCelebId(target.id); setShowGrowCeleb(true); }, 300);
    return () => clearTimeout(t);
  }, [completedChallenges, myCode]);

  const closeGrowCelebration = () => {
    const id = growCelebId;
    setShowGrowCeleb(false);
    setGrowCelebId(null);
    if (id) ackGrowCelebration(id).catch(() => {});
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
      >
        {/* Top bar */}
        <View style={[S.topBar, { paddingTop: insets.top + 12 }]}>
          <Text style={[S.topBarLogo, { color: colors.primary }]}>Us+</Text>
        </View>

        {/* Page title */}
        <View style={{ paddingHorizontal: 24, paddingBottom: 32 }}>
          <Text style={S.title}>Grow Together</Text>
          <Text style={[S.subtitle, { color: colors.mutedForeground }]}>
            Build a stronger relationship, one step at a time.
          </Text>
        </View>

        <View style={S.content}>
          {/* Nudge banners */}
          {unreadNudges.map(nudge => (
            <View key={nudge.id} style={[S.nudgeBanner, { backgroundColor: colors.primary + "0E", borderColor: colors.primary + "28" }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "800", color: colors.primary }}>
                  {nudge.fromName} sends love
                </Text>
                <Text style={{ fontSize: 14, color: colors.foreground, marginTop: 2 }}>
                  {nudge.goalEmoji} {nudge.goalTitle} — "{nudge.message}"
                </Text>
              </View>
              <Pressable onPress={() => markRead(nudge.id)} hitSlop={12}>
                <Ionicons name="close-circle" size={22} color={colors.primary + "80"} />
              </Pressable>
            </View>
          ))}

          {/* Continue Growing Together — the single hero/featured card and the
              page's focal point: the couple's ONE recommended journey. The
              section title is hidden in the empty state (the card itself becomes
              the "Start Your First Journey" invitation). */}
          <FadeInView>
            <View>
              {featuredSelection.kind !== "suggestion" && (
                <Text style={[S.sectionTitle, { color: colors.foreground }]}>Continue Growing Together</Text>
              )}
              <FeaturedJourneyCard
                selection={featuredSelection}
                flagship={relContent.flagship}
                S={S}
                colors={colors}
                onOpenChallenge={c => { setGrowDashChallenge(c); setShowGrowDash(true); }}
                onStartRecommended={startRecommended}
              />
            </View>
          </FadeInView>

          {/* Explore — four primary categories only. Date Night, Money, and
              Custom are no longer top-level here: they become journeys INSIDE
              these categories (later phases). Tapping a category opens its
              journey list. */}
          <View>
            <Text style={[S.sectionTitle, { color: colors.foreground }]}>Explore</Text>
            <View style={{ gap: 16 }}>
              {GROW_CATEGORIES.map(cat => {
                const tint = getCategoryColor(cat.colorKey, colors);
                return (
                  <Pressable
                    key={cat.title}
                    accessibilityRole="button"
                    accessibilityLabel={`${cat.title}. ${cat.desc}`}
                    style={({ pressed }) => [
                      S.categoryCard,
                      { backgroundColor: colors.card, borderColor: tint + "22", opacity: pressed ? 0.85 : 1 },
                    ]}
                    onPress={() => cat.route
                      ? router.push(cat.route as any)
                      : router.push({ pathname: "/grow-together-category", params: { category: cat.category } } as any)}
                  >
                    <View style={[S.categoryIconTile, { backgroundColor: tint + "12" }]}>
                      <Ionicons name={cat.icon as any} size={23} color={tint} />
                      <View style={[S.categoryIconDot, { backgroundColor: tint }]} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[S.categoryTitle, { color: colors.foreground }]}>{cat.title}</Text>
                      <Text style={[S.categoryDesc, { color: colors.mutedForeground }]}>{cat.desc}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>

      <GrowTogetherDashboard
        visible={showGrowDash}
        challenge={growDashChallenge}
        colors={colors}
        onClose={() => setShowGrowDash(false)}
        onLog={() => {
          setShowGrowDash(false);
          if (growDashChallenge) { setLogAmount(1); setLogAmountText(""); setLogChallengeId(growDashChallenge.id); }
        }}
        onMenu={() => setShowGrowDash(false)}
      />

      {/* ── Generic "Log Together" amount entry ── */}
      <Modal visible={!!logChallengeId} animationType="slide" transparent onRequestClose={() => setLogChallengeId(null)}>
        <Pressable style={logStyles.overlay} onPress={() => setLogChallengeId(null)}>
          <Pressable style={[logStyles.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[logStyles.handle, { backgroundColor: colors.border + "80" }]} />
            <Text style={[logStyles.title, { color: colors.foreground }]}>Log Progress</Text>
            {logChallenge && <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center" }}>{logChallenge.title}</Text>}

            {isLogSave ? (
              <View style={[logStyles.optionRow, { borderColor: colors.primary + "60" }]}>
                <Text style={{ fontSize: 20, fontWeight: "900", color: colors.primary }}>$</Text>
                <TextInput
                  style={{ flex: 1, fontSize: 20, fontWeight: "900", color: colors.foreground, paddingVertical: 8 }}
                  value={logAmountText}
                  onChangeText={setLogAmountText}
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="number-pad"
                  autoFocus
                  returnKeyType="done"
                />
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                {[1, 3, 5, 10].map(n => (
                  <Pressable
                    key={n}
                    style={[logStyles.optionRow, { flex: 1, justifyContent: "center", backgroundColor: logAmount === n ? colors.primary + "18" : colors.card, borderColor: logAmount === n ? colors.primary : colors.border + "40" }]}
                    onPress={() => setLogAmount(n)}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "800", color: logAmount === n ? colors.primary : colors.mutedForeground }}>+{n}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Pressable style={{ borderRadius: 16, overflow: "hidden" }} onPress={handleLogSave}>
              <LinearGradient colors={[colors.primary, colors.purple]} style={logStyles.startBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={logStyles.startBtnText}>Save</Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Grow Together Celebration ── */}
      {showGrowCeleb && growCelebChallenge && (
        <GrowTogetherCelebration
          visible={showGrowCeleb}
          challenge={growCelebChallenge}
          myName={myName}
          myPhoto={user?.profilePicture}
          partnerName={partnerName}
          partnerPhoto={partner?.profilePicture}
          onDismiss={closeGrowCelebration}
        />
      )}
    </>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  topBar:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, paddingBottom: 12 },
  topBarLogo:    { fontSize: 15, fontWeight: "900", letterSpacing: 0.5 },
  title:         { fontSize: 28, fontWeight: "900", color: c.foreground, letterSpacing: -0.7 },
  subtitle:      { fontSize: 14, marginTop: 5, lineHeight: 19 },
  content:       { paddingHorizontal: 20, gap: 44 },
  sectionTitle:  { fontSize: 18, fontWeight: "900", letterSpacing: -0.3, marginBottom: 18 },
  // Nudge banner
  nudgeBanner:   { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, padding: 14, borderWidth: 1, marginBottom: 4 },

  // ── Featured Journey card ── the page's one focal hero, generously
  // padded and softly shadowed rather than hard-bordered, closer to an
  // Apple Fitness/Health "today" card than a bounded box.
  featuredCard:        { borderRadius: 32, padding: 32, borderWidth: 1, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 24, elevation: 4 },
  featuredWatermark:   { position: "absolute", right: -20, top: -20 },
  featuredIconTile:    { width: 54, height: 54, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  featuredLabel:       { fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginBottom: 7 },
  featuredTitle:       { fontSize: 24, fontWeight: "900", letterSpacing: -0.4, lineHeight: 30, marginBottom: 8 },
  featuredDesc:        { fontSize: 14, lineHeight: 21, fontWeight: "500" },
  featuredProgressText:{ fontSize: 11, fontWeight: "600", marginTop: 7 },
  featuredCta:         { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, paddingVertical: 16, marginTop: 22 },
  featuredCtaText:     { fontSize: 15, fontWeight: "800", color: "#fff" },

  // ── Category list (below the hero) ── taller, calmer rows: bigger
  // padding and icon tile, a hairline tint-colored border instead of a
  // neutral one, and a tiny colored dot as the only other accent — the
  // card itself always stays white/neutral.
  categoryCard:     { flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 24, padding: 22, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.04, shadowRadius: 12, elevation: 2 },
  categoryIconTile: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  categoryIconDot:  { position: "absolute", width: 7, height: 7, borderRadius: 3.5, top: 8, right: 8 },
  categoryTitle:    { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  categoryDesc:     { fontSize: 13.5, marginTop: 4, lineHeight: 19, fontWeight: "400" },

  // ── Explore journey rows — compact, scannable library rows ──
  journeyRow:      { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, padding: 16, borderWidth: 1 },
  journeyIconTile: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  journeyTitle:    { fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },
  journeyBlurb:    { fontSize: 13, marginTop: 3, lineHeight: 17, fontWeight: "400" },
});

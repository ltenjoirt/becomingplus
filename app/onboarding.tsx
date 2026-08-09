import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Animated, Easing,
  ActivityIndicator, Alert, Image, TextInput, KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { useUser } from "../context/UserContext";
import { ONBOARDING_BRAND } from "../components/onboarding/onboardingTheme";
import { StoryCTAButton } from "../components/onboarding/StoryCTAButton";
import { generateUniqueAccountId } from "../lib/accountService";
import { auth, ensureAnonymousAuth } from "../lib/firebase";
import CreateAccountScreen from "./create-account";
import SignInScreen from "./sign-in";
import type { CoreAreaId } from "../constants/coreAreas";
import {
  ONBOARDING_COPY, RELATIONSHIP_STAGES, BEFORE_PLUS_REASONS, GROWTH_AREA_OPTIONS,
  FUTURE_MARRIAGE_VALUES, MAX_MARRIAGE_VALUES, READINESS_SCALE, FAITH_OPTIONS,
  FIRST_NAME_MAX, firstNameFromDisplayName,
  relationshipTypeForStage,
  type RelationshipStage, type BeforePlusReason, type MarriageValue,
  type FaithPreference,
} from "../constants/onboardingContent";

// ─────────────────────────────────────────────────────────────────────────────
// Before+ onboarding.
//
// Eight screens, one primary question each, in the order the product brief
// defines them. Nothing here asks about, implies, or requires another person:
// the flow makes complete sense for someone entirely single, and the one
// question that touches relationship status (Screen 2) is personalization only.
//
// Replaces the inherited Us+ wizard, which was 17 steps ending in partner
// pairing. Reused from it: the brand palette, the gradient CTA button, the
// animated progress bar, the page slide/fade transition, the embedded
// Create Account / Sign In screens, and the account-id + finishOnboarding
// persistence path — all of which were already solo-safe after Phases 1-2.
//
// Answers live in component state for the whole flow, so Back never loses one.
// Nothing is written until "Start My Journey".
// ─────────────────────────────────────────────────────────────────────────────

type Screen =
  | "welcome" | "name" | "stage" | "reasons" | "growth" | "values"
  | "readiness" | "faith" | "account" | "commitment";

// Ordered. `account` is infrastructure rather than a question — it is skipped
// automatically for anyone who already has a real account, and is never counted
// in the progress indicator.
const SCREENS: Screen[] = [
  "welcome", "name", "stage", "reasons", "growth", "values",
  "readiness", "faith", "account", "commitment",
];

// Welcome and commitment are bookends, not questions, so the bar tracks the
// answerable middle and reads as "progress through the questions".
const PROGRESS_SCREENS: Screen[] = ["name", "stage", "reasons", "growth", "values", "readiness", "faith"];

const CARD_RADIUS = 18;

// ── Animated progress bar (reused from the previous wizard) ──────────────────
function ProgressBar({ pct, primary, track }: { pct: number; primary: string; track: string }) {
  const width = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(width, { toValue: pct, duration: 320, easing: Easing.inOut(Easing.ease), useNativeDriver: false }).start();
  }, [pct]);
  return (
    <View style={{ height: 6, backgroundColor: track, borderRadius: 3, overflow: "hidden" }}>
      <Animated.View style={{
        height: 6, borderRadius: 3, backgroundColor: primary,
        width: width.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
      }} />
    </View>
  );
}

// ── Selectable option card ───────────────────────────────────────────────────
// One card treatment for every question in the flow, so the whole thing reads
// as one instrument. Selection crossfades a gradient fill in over the resting
// white card rather than swapping styles, which keeps the transition smooth.
function OptionCard({
  label, sub, selected, disabled, onPress,
}: {
  label: string; sub?: string; selected: boolean; disabled?: boolean; onPress: () => void;
}) {
  const c = ONBOARDING_BRAND;
  const scale    = useRef(new Animated.Value(1)).current;
  const selectOp = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(selectOp, { toValue: selected ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [selected]);

  const pressIn  = () => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true, speed: 50, bounciness: 6 }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1,    useNativeDriver: true, speed: 30, bounciness: 8 }).start();

  const body = (
    <>
      <Text style={[O.optionLabel, { color: selected ? "#fff" : c.foreground }]}>{label}</Text>
      {!!sub && (
        <Text style={[O.optionSub, { color: selected ? "rgba(255,255,255,0.85)" : c.mutedForeground }]}>{sub}</Text>
      )}
    </>
  );

  return (
    <Pressable
      onPress={() => { if (!disabled) { Haptics.selectionAsync().catch(() => {}); onPress(); } }}
      onPressIn={disabled ? undefined : pressIn}
      onPressOut={disabled ? undefined : pressOut}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!disabled }}
      accessibilityLabel={sub ? `${label}. ${sub}` : label}
    >
      <Animated.View style={{ transform: [{ scale }], opacity: disabled && !selected ? 0.4 : 1 }}>
        <View style={[O.cardShadow, selected && O.cardShadowSelected]}>
          <View style={[O.card, { backgroundColor: c.card, borderColor: c.border }]}>
            {body}
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: CARD_RADIUS, opacity: selectOp }]}>
              <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={O.card}>
                {body}
              </LinearGradient>
            </Animated.View>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ── Compact chip, for the 12-value question where cards would be a wall ──────
function Chip({ label, selected, disabled, onPress }: {
  label: string; selected: boolean; disabled?: boolean; onPress: () => void;
}) {
  const c = ONBOARDING_BRAND;
  return (
    <Pressable
      onPress={() => { if (!disabled) { Haptics.selectionAsync().catch(() => {}); onPress(); } }}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!disabled }}
      style={{ opacity: disabled && !selected ? 0.35 : 1 }}
    >
      {selected ? (
        <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={O.chip}>
          <Text style={[O.chipText, { color: "#fff" }]}>{label}</Text>
        </LinearGradient>
      ) : (
        <View style={[O.chip, { backgroundColor: c.card, borderWidth: 1, borderColor: c.border }]}>
          <Text style={[O.chipText, { color: c.foreground }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

// ── Question header ──────────────────────────────────────────────────────────
function QuestionHeader({ question, sub }: { question: string; sub?: string }) {
  const c = ONBOARDING_BRAND;
  return (
    <View style={{ gap: 8, marginBottom: 24 }}>
      <Text style={[O.question, { color: c.foreground }]}>{question}</Text>
      {!!sub && <Text style={[O.questionSub, { color: c.mutedForeground }]}>{sub}</Text>}
    </View>
  );
}

// ─── Main ────────────────────────────────────────────────────────────────────
export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const c = ONBOARDING_BRAND;
  const {
    user, finishOnboarding, hasRealAccount,
    replayOnboardingFromStart, setReplayOnboardingFromStart,
  } = useUser();

  // ── Answers. Held for the whole flow so Back never loses one. Seeded from an
  //    existing profile so a replay (or a resumed migration) shows prior picks.
  // Prefilled from an existing profile, or from the authenticated account's
  // display name (Apple / email sign-up may supply one) — always editable.
  const [firstName, setFirstName] = useState<string>(
    () => user?.firstName ?? user?.name ?? firstNameFromDisplayName(auth.currentUser?.displayName),
  );
  const [stage,     setStage]     = useState<RelationshipStage | null>(user?.relationshipStage ?? null);
  const [reasons,   setReasons]   = useState<BeforePlusReason[]>(user?.beforePlusReasons ?? []);
  const [growth,    setGrowth]    = useState<CoreAreaId[]>(user?.growthAreas ?? []);
  const [values,    setValues]    = useState<MarriageValue[]>(user?.futureMarriageValues ?? []);
  const [readiness, setReadiness] = useState<1 | 2 | 3 | 4 | 5 | null>(user?.selfRatedReadiness ?? null);
  const [faith,     setFaith]     = useState<FaithPreference | null>(user?.faithPreference ?? null);

  const [screen,    setScreen]    = useState<Screen>("welcome");
  const [finishing, setFinishing] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);
  const [authScreen, setAuthScreen] = useState<"create-account" | "sign-in" | null>(null);

  // Account id, generated in the background the moment onboarding opens so it's
  // ready long before it's needed. Reused verbatim from the previous wizard.
  const [accountId, setAccountId] = useState<string | null>(() => user?.accountId ?? null);
  const idGenStartedRef = useRef(false);

  useEffect(() => {
    if (accountId || idGenStartedRef.current) return;
    idGenStartedRef.current = true;
    (async () => {
      try {
        await ensureAnonymousAuth();
        if (!auth.currentUser) throw new Error("auth-not-ready");
        setAccountId(await generateUniqueAccountId());
      } catch (e: any) {
        idGenStartedRef.current = false;   // allow one later retry; finish() also self-heals
        if (__DEV__) console.log("[Onboarding] account-id generation deferred:", e?.code ?? e?.message ?? "unknown");
      }
    })();
  }, [accountId]);

  useEffect(() => {
    if (replayOnboardingFromStart) { setScreen("welcome"); setReplayOnboardingFromStart(false); }
  }, [replayOnboardingFromStart]);

  // ── Page transition (slide + fade), reused from the previous wizard ────────
  const pageOp = useRef(new Animated.Value(1)).current;
  const pageTx = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollView>(null);

  const transitionTo = (next: Screen, dir: "fwd" | "back") => {
    Animated.parallel([
      Animated.timing(pageOp, { toValue: 0, duration: 130, useNativeDriver: true }),
      Animated.timing(pageTx, { toValue: dir === "fwd" ? -20 : 20, duration: 130, useNativeDriver: true }),
    ]).start(() => {
      setScreen(next);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      pageTx.setValue(dir === "fwd" ? 20 : -20);
      Animated.parallel([
        Animated.timing(pageOp, { toValue: 1, duration: 170, useNativeDriver: true }),
        Animated.timing(pageTx, { toValue: 0, duration: 170, useNativeDriver: true }),
      ]).start();
    });
  };

  // The account screen is infrastructure: skip it for anyone who already has a
  // real account, in both directions, so Back never lands on a dead step.
  const shouldSkip = (s: Screen) => s === "account" && hasRealAccount;

  const step = (dir: 1 | -1) => {
    let i = SCREENS.indexOf(screen) + dir;
    while (i > 0 && i < SCREENS.length - 1 && shouldSkip(SCREENS[i])) i += dir;
    i = Math.min(Math.max(i, 0), SCREENS.length - 1);
    transitionTo(SCREENS[i], dir === 1 ? "fwd" : "back");
  };
  const goNext = () => step(1);
  const goBack = () => step(-1);

  // Advancing straight off a single-choice tap keeps the flow feeling like a
  // conversation instead of a form — pick, and it moves.
  const pickAndAdvance = <T,>(set: (v: T) => void, v: T) => { set(v); setTimeout(goNext, 180); };

  const toggle = <T,>(list: T[], set: (v: T[]) => void, v: T, max?: number) => {
    if (list.includes(v)) { set(list.filter(x => x !== v)); return; }
    if (max && list.length >= max) return;
    set([...list, v]);
  };

  // Once a real account exists mid-flow (the embedded Create Account / Sign In
  // screens), close them and continue — same pattern the previous wizard used.
  useEffect(() => {
    if (!hasRealAccount) return;
    if (!firstName.trim()) {
      const fromAuth = firstNameFromDisplayName(auth.currentUser?.displayName);
      if (fromAuth) setFirstName(fromAuth);
    }
    if (authScreen) { setAuthScreen(null); goNext(); }
  }, [hasRealAccount]);

  // ── Persist ───────────────────────────────────────────────────────────────
  // Everything lands in ONE write at the end. Nothing is stored under a couple
  // document, and no partner/couple identifier is created anywhere.
  const ensureAccountId = async (): Promise<string | null> => {
    if (accountId) return accountId;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await ensureAnonymousAuth();
        if (!auth.currentUser) continue;
        const id = await generateUniqueAccountId();
        setAccountId(id);
        return id;
      } catch (e: any) {
        if (__DEV__) console.log("[Onboarding] account-id attempt failed:", e?.code ?? e?.message ?? "unknown");
      }
    }
    return null;
  };

  const startJourney = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      const id = await ensureAccountId();
      if (!id) {
        Alert.alert("Almost there", "We couldn't finish setting up your account. Please check your connection and try again.");
        return;
      }
      const res = await finishOnboarding({
        // `name` mirrors firstName so every existing `user?.name` reader
        // (greetings, headers) shows the real name instead of falling back.
        name:                    firstName.trim(),
        firstName:               firstName.trim(),
        accountId:               id,
        focusAreas:              [],
        // Derived, not asked twice: drives the existing content personalization
        // (lib/relationshipContent, Faith Journey track). Content emphasis only.
        relationshipType:        relationshipTypeForStage(stage),
        appearanceTheme:         "beforeplus",
        appearanceMode:          "light",
        enableDailyCheckIn:      true,
        enablePushNotifications: true,
        profilePicture:          user?.profilePicture,

        // ── Before+ onboarding answers ──────────────────────────────────────
        relationshipStage:       stage ?? "prefer_not_to_say",
        beforePlusReasons:       reasons,
        growthAreas:             growth,
        futureMarriageValues:    values,
        selfRatedReadiness:      readiness ?? undefined,
        faithPreference:         faith ?? "sometimes",
        onboardingCompleted:     true,
        onboardingCompletedAt:   new Date().toISOString(),

        // `priorities` already drives existing content selection; seed it from
        // the growth areas so nothing downstream has to change this phase.
        priorities:              growth,
      });
      if (!res.ok) {
        Alert.alert("Almost there", res.error ?? "We couldn't save your answers. Please check your connection and try again.");
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (__DEV__) console.log("[Onboarding] complete — answers saved, entering the app");
    } finally {
      setFinishing(false);
    }
  };

  // ── Per-screen gating ─────────────────────────────────────────────────────
  const canContinue = useMemo(() => {
    switch (screen) {
      case "name":      return firstName.trim().length > 0;
      case "stage":     return stage !== null;
      case "reasons":   return reasons.length > 0;
      case "growth":    return growth.length > 0;
      case "values":    return values.length > 0;
      case "readiness": return readiness !== null;
      case "faith":     return faith !== null;
      default:          return true;
    }
  }, [screen, firstName, stage, reasons, growth, values, readiness, faith]);

  const progressIdx = PROGRESS_SCREENS.indexOf(screen);
  const showChrome  = screen !== "welcome" && screen !== "commitment";
  const showBottom  = showChrome && screen !== "account";

  // Embedded auth screens render in place — there is no navigator mounted here,
  // so their own router.back() would be a no-op.
  if (authScreen === "create-account") {
    return <CreateAccountScreen onBack={() => setAuthScreen(null)} onNavigate={setAuthScreen} />;
  }
  if (authScreen === "sign-in") {
    return <SignInScreen onBack={() => setAuthScreen(null)} onNavigate={setAuthScreen} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {/* ── Top chrome: Back + progress ── */}
      {showChrome && (
        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 28, paddingBottom: 4, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", minHeight: 32 }}>
            <Pressable onPress={goBack} hitSlop={14} accessibilityRole="button" accessibilityLabel="Go back">
              <Ionicons name="chevron-back" size={24} color={c.foreground} />
            </Pressable>
            <View style={{ flex: 1 }} />
            {progressIdx >= 0 && (
              <Text style={{ fontSize: 12.5, fontWeight: "700", color: c.mutedForeground }}>
                {progressIdx + 1} of {PROGRESS_SCREENS.length}
              </Text>
            )}
          </View>
          <ProgressBar
            pct={progressIdx >= 0 ? (progressIdx + 1) / PROGRESS_SCREENS.length : 1}
            primary={c.primary}
            track={c.mutedForeground + "22"}
          />
        </View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top + 60}
        style={{ flex: 1 }}
      >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 28,
          paddingTop: showChrome ? 28 : insets.top + 16,
          paddingBottom: 28,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={[{ opacity: pageOp, transform: [{ translateX: pageTx }] }, !showChrome && { flex: 1 }]}>

          {/* ══ 1 — WELCOME ══════════════════════════════════════════════ */}
          {screen === "welcome" && (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 26 }}>
              <Image source={require("../assets/logo.png")} style={{ width: 92, height: 92 }} resizeMode="contain" />
              <Text style={[O.brand, { color: c.foreground }]}>{ONBOARDING_COPY.welcome.brand}</Text>
              <Text style={[O.welcomeHeadline, { color: c.foreground }]}>
                {ONBOARDING_COPY.welcome.headline}
              </Text>
              <Text style={[O.welcomeBody, { color: c.mutedForeground }]}>
                {ONBOARDING_COPY.welcome.body}
              </Text>
              <View style={{ flex: 1 }} />
              <View style={{ width: "100%", paddingBottom: insets.bottom + 8 }}>
                <StoryCTAButton label={ONBOARDING_COPY.welcome.cta} onPress={goNext} />
              </View>
            </View>
          )}

          {/* ══ 2 — WHAT SHOULD WE CALL YOU ═════════════════════════════ */}
          {screen === "name" && (
            <View>
              <QuestionHeader question={ONBOARDING_COPY.name.question} sub={ONBOARDING_COPY.name.sub} />
              <View style={[O.cardShadow, nameFocused && O.cardShadowSelected]}>
                <TextInput
                  value={firstName}
                  onChangeText={t => setFirstName(t.slice(0, FIRST_NAME_MAX))}
                  onFocus={() => setNameFocused(true)}
                  onBlur={() => setNameFocused(false)}
                  placeholder={ONBOARDING_COPY.name.placeholder}
                  placeholderTextColor={c.mutedForeground + "88"}
                  autoFocus
                  autoCapitalize="words"
                  autoCorrect={false}
                  autoComplete="given-name"
                  textContentType="givenName"
                  returnKeyType="next"
                  maxLength={FIRST_NAME_MAX}
                  onSubmitEditing={() => { if (firstName.trim()) goNext(); }}
                  accessibilityLabel="First name"
                  style={[O.nameInput, {
                    backgroundColor: c.card,
                    color: c.foreground,
                    borderColor: nameFocused ? c.primary : c.border,
                  }]}
                />
              </View>
            </View>
          )}

          {/* ══ 3 — WHERE ARE YOU RIGHT NOW ═════════════════════════════ */}
          {screen === "stage" && (
            <View>
              <QuestionHeader question={ONBOARDING_COPY.stage.question} sub={ONBOARDING_COPY.stage.sub} />
              <View style={{ gap: 12 }}>
                {RELATIONSHIP_STAGES.map(o => (
                  <OptionCard
                    key={o.id}
                    label={o.label}
                    selected={stage === o.id}
                    onPress={() => pickAndAdvance(setStage, o.id)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* ══ 4 — WHY BEFORE+ ═════════════════════════════════════════ */}
          {screen === "reasons" && (
            <View>
              <QuestionHeader question={ONBOARDING_COPY.reasons.question} sub={ONBOARDING_COPY.reasons.sub} />
              <View style={{ gap: 12 }}>
                {BEFORE_PLUS_REASONS.map(o => (
                  <OptionCard
                    key={o.id}
                    label={o.label}
                    selected={reasons.includes(o.id)}
                    onPress={() => toggle(reasons, setReasons, o.id)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* ══ 5 — WHAT DO YOU WANT TO GROW IN ═════════════════════════ */}
          {screen === "growth" && (
            <View>
              <QuestionHeader question={ONBOARDING_COPY.growth.question} sub={ONBOARDING_COPY.growth.sub} />
              <View style={{ gap: 12 }}>
                {GROWTH_AREA_OPTIONS.map(o => (
                  <OptionCard
                    key={o.id}
                    label={o.label}
                    selected={growth.includes(o.id)}
                    onPress={() => toggle(growth, setGrowth, o.id)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* ══ 6 — FUTURE MARRIAGE ═════════════════════════════════════ */}
          {screen === "values" && (
            <View>
              <QuestionHeader question={ONBOARDING_COPY.values.question} sub={ONBOARDING_COPY.values.sub} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {FUTURE_MARRIAGE_VALUES.map(o => (
                  <Chip
                    key={o.id}
                    label={o.label}
                    selected={values.includes(o.id)}
                    disabled={!values.includes(o.id) && values.length >= MAX_MARRIAGE_VALUES}
                    onPress={() => toggle(values, setValues, o.id, MAX_MARRIAGE_VALUES)}
                  />
                ))}
              </View>
              <Text style={{ fontSize: 13, color: c.mutedForeground, marginTop: 18 }}>
                {values.length} of {MAX_MARRIAGE_VALUES} selected
              </Text>
            </View>
          )}

          {/* ══ 7 — PERSONAL REFLECTION ═════════════════════════════════ */}
          {screen === "readiness" && (
            <View>
              <QuestionHeader question={ONBOARDING_COPY.readiness.question} sub={ONBOARDING_COPY.readiness.sub} />
              <View style={{ gap: 12 }}>
                {READINESS_SCALE.map(o => (
                  <OptionCard
                    key={o.value}
                    label={`${o.value}`}
                    sub={o.label}
                    selected={readiness === o.value}
                    onPress={() => pickAndAdvance(setReadiness, o.value)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* ══ 8 — FAITH ═══════════════════════════════════════════════ */}
          {screen === "faith" && (
            <View>
              <QuestionHeader question={ONBOARDING_COPY.faith.question} sub={ONBOARDING_COPY.faith.sub} />
              <View style={{ gap: 12 }}>
                {FAITH_OPTIONS.map(o => (
                  <OptionCard
                    key={o.id}
                    label={o.label}
                    sub={o.sub}
                    selected={faith === o.id}
                    onPress={() => pickAndAdvance(setFaith, o.id)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* ══ ACCOUNT (infrastructure, not a question) ════════════════ */}
          {screen === "account" && (
            <View>
              <QuestionHeader
                question="Save your progress"
                sub="Create an account so your answers and growth follow you to any device. You can skip this and add one later."
              />
              <View style={{ gap: 12 }}>
                <StoryCTAButton label="Create an account" onPress={() => setAuthScreen("create-account")} />
                <Pressable
                  onPress={() => setAuthScreen("sign-in")}
                  style={{ alignItems: "center", paddingVertical: 14 }}
                  accessibilityRole="button"
                >
                  <Text style={{ fontSize: 14.5, fontWeight: "700", color: c.primary }}>I already have an account</Text>
                </Pressable>
                <Pressable
                  onPress={goNext}
                  style={{ alignItems: "center", paddingVertical: 6 }}
                  accessibilityRole="button"
                >
                  <Text style={{ fontSize: 14, fontWeight: "600", color: c.mutedForeground }}>Not now</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* ══ 9 — COMMITMENT ══════════════════════════════════════════ */}
          {screen === "commitment" && (
            <View style={{ flex: 1, justifyContent: "center", gap: 24, paddingTop: insets.top }}>
              {!!firstName.trim() && (
                <Text style={[O.commitGreeting, { color: c.primary }]}>
                  {firstName.trim()}, this is where your journey begins.
                </Text>
              )}
              <Text style={[O.commitHeadline, { color: c.foreground }]}>
                {ONBOARDING_COPY.commitment.headline}
              </Text>
              <Text style={[O.welcomeBody, { color: c.mutedForeground, textAlign: "left" }]}>
                {ONBOARDING_COPY.commitment.body}
              </Text>

              <View style={O.questionCardShadow}>
                <LinearGradient
                  colors={c.gradient}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={O.questionCard}
                >
                  <Text style={O.questionCardText}>{ONBOARDING_COPY.commitment.question}</Text>
                </LinearGradient>
              </View>

              <View style={{ flex: 1 }} />
              <View style={{ paddingBottom: insets.bottom + 8 }}>
                <Pressable onPress={startJourney} disabled={finishing} accessibilityRole="button">
                  <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={O.primaryBtn}>
                    {finishing
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <>
                          <Text style={O.primaryBtnText}>{ONBOARDING_COPY.commitment.cta}</Text>
                          <Ionicons name="arrow-forward" size={16} color="#fff" />
                        </>}
                  </LinearGradient>
                </Pressable>
              </View>
            </View>
          )}

        </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Fixed bottom Continue, for the multi-select questions ── */}
      {showBottom && (
        <View style={{ paddingHorizontal: 28, paddingBottom: insets.bottom + 16, paddingTop: 8, backgroundColor: c.background }}>
          <Pressable onPress={goNext} disabled={!canContinue} accessibilityRole="button">
            <LinearGradient
              colors={c.gradient}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={[O.primaryBtn, { opacity: canContinue ? 1 : 0.4 }]}
            >
              <Text style={O.primaryBtnText}>Continue</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </LinearGradient>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const O = StyleSheet.create({
  brand:           { fontSize: 15, fontWeight: "800", letterSpacing: 2, textTransform: "uppercase" },
  welcomeHeadline: { fontSize: 30, fontWeight: "800", textAlign: "center", letterSpacing: -0.6, lineHeight: 38 },
  welcomeBody:     { fontSize: 15.5, lineHeight: 24, textAlign: "center" },
  commitGreeting:  { fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },
  commitHeadline:  { fontSize: 28, fontWeight: "800", letterSpacing: -0.6, lineHeight: 36 },
  nameInput:       { borderRadius: CARD_RADIUS, borderWidth: 1.5, paddingVertical: 18, paddingHorizontal: 20, fontSize: 18, fontWeight: "600" },

  question:        { fontSize: 25, fontWeight: "800", letterSpacing: -0.5, lineHeight: 33 },
  questionSub:     { fontSize: 14.5, lineHeight: 21 },

  cardShadow: {
    borderRadius: CARD_RADIUS,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  cardShadowSelected: { shadowOpacity: 0.16, shadowRadius: 14, elevation: 5 },
  card: {
    borderRadius: CARD_RADIUS, paddingVertical: 18, paddingHorizontal: 20,
    borderWidth: 1, justifyContent: "center", overflow: "hidden",
  },
  optionLabel: { fontSize: 16, fontWeight: "700" },
  optionSub:   { fontSize: 13.5, lineHeight: 19, marginTop: 3 },

  chip:     { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 999 },
  chipText: { fontSize: 14.5, fontWeight: "700" },

  questionCardShadow: {
    borderRadius: 20,
    shadowColor: "#000", shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16, shadowRadius: 18, elevation: 6,
  },
  questionCard:     { borderRadius: 20, paddingVertical: 30, paddingHorizontal: 24, alignItems: "center" },
  questionCardText: { fontSize: 20, fontWeight: "800", color: "#fff", textAlign: "center", lineHeight: 28, letterSpacing: -0.3 },

  primaryBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 18, borderRadius: 14,
  },
  primaryBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Animated, Easing,
  KeyboardAvoidingView, Platform, useWindowDimensions, Alert, ActivityIndicator, Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/haptics";
import { getInstallationId, adoptInstallationId } from "../lib/installationId";
import {
  DEFAULT_REFLECTION_TIME, formatReflectionTime, reflectionTimeOrDefault, toReflectionTime,
} from "../lib/reflectionTime";
import DateTimePicker from "@react-native-community/datetimepicker";
import { FoundationStaircase } from "../components/FoundationStaircase";
import { OrdinaryDaysAssembly } from "../components/OrdinaryDaysAssembly";
import {
  TOTAL_ONBOARDING_STEPS, SYSTEM_STAGES, ONBOARDING_STEPS, NAME_COPY,
  cleanFirstName, type OnboardingStepId,
  EXAMPLE_IDENTITIES, DEMO_DEFAULT, demoFoundationFor, type DemoIdentity,
  REFLECT_PREVIEW,
  FOCUS_OPTIONS, areasForFocus, faithPreferenceFor,
  REFLECTION_TIME_COPY,
} from "../constants/onboardingFlow";
import { translation, DEFAULT_TRANSLATION_ID } from "../constants/bibleTranslations";
import { passageById } from "../constants/proverbs";

// ─────────────────────────────────────────────────────────────────────────────
// Becoming+ onboarding.
//
// Twelve pages in ONE pager — not twelve routes. `idx` is the only navigation
// state; the swipe, the back arrow, the buttons and the progress bar all read
// and write it, so nothing can disagree and nothing unmounts between screens
// (which is what lets the personalize selections survive going backward).
//
// It is not a feature tour. It argues one thing — your days are shaping who you
// become — then teaches the loop by example, one stage per page. Copy lives in
// constants/onboardingFlow so the whole argument can be read in one place.
//
// The last button does not go Home. It goes straight into RECEIVE, because the
// first thing a new user should do is the thing the app is for.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The credit under the demo's Scripture card.
 *
 * Resolved from the translation registry rather than typed into the screen, so
 * what the card claims can never disagree with the licence the app holds.
 */
const demoTranslation = translation(DEFAULT_TRANSLATION_ID)
  ?? { abbreviation: "", attribution: "" };

const TURN_FRACTION = 0.26;
const FLICK_VELOCITY = 520;
const SPRING = {
  useNativeDriver: true,
  damping: 26, stiffness: 250, mass: 0.9,
  overshootClamping: true,
  restDisplacementThreshold: 0.4, restSpeedThreshold: 0.4,
};

/**
 * Where a step sits in the flow.
 *
 * The pages used to carry hard-coded indices — `goTo(4)`, `idx === 7` — so
 * inserting a step silently pointed every button after it at the wrong page.
 * Looking the position up by id makes ONBOARDING_STEPS the single source of
 * order, and a step can be added or moved without touching one CTA.
 */
import { FirstNamePrompt } from "../components/FirstNamePrompt";

const at = (id: OnboardingStepId) => ONBOARDING_STEPS.indexOf(id);

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const { user, finishOnboarding } = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { width: W } = useWindowDimensions();

  const [idx, setIdx] = useState(0);
  const [focus, setFocus] = useState<string[]>(user?.becomingFocus ?? []);
  const [reflectTime, setReflectTime] = useState(user?.reflectionTime ?? DEFAULT_REFLECTION_TIME);
  const [finishing, setFinishing] = useState(false);
  // The answer to "What should we call you?". Held here, like every other
  // onboarding answer, and written once by finishOnboarding below. Seeded from
  // the profile so re-running onboarding does not blank a name already stored.
  const [firstName, setFirstName] = useState(user?.firstName?.trim() ?? "");

  /**
   * The demo's identity. LOCAL ONLY — it is never saved, never written to
   * today's Foundation, and has nothing to do with the growth areas the user
   * picks later. Screens 5–7 are looked up from it.
   */
  const [demoIdentity, setDemoIdentity] = useState<DemoIdentity>(DEMO_DEFAULT);
  const demoFoundation = demoFoundationFor(demoIdentity);
  // A test asserts every demo id resolves, so the fallbacks are a floor rather
  // than a state the demo can actually reach.
  const demoScripture     = passageById(demoFoundation.scriptureId);
  const demoReference     = demoScripture?.reference ?? "";
  const demoScriptureText = demoScripture?.text[DEFAULT_TRANSLATION_ID] ?? "";

  const x = useRef(new Animated.Value(0)).current;
  const dragFrom = useRef(0);
  const restingX = (i: number) => -i * W;

  const goTo = (i: number) => {
    const target = Math.max(0, Math.min(i, TOTAL_ONBOARDING_STEPS - 1));
    if (target !== idx) haptic("light");
    setIdx(target);
    Animated.spring(x, { ...SPRING, toValue: restingX(target) }).start();
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .failOffsetY([-14, 14])
    .onBegin(() => { dragFrom.current = restingX(idx); })
    .onUpdate(e => {
      const raw = dragFrom.current + e.translationX;
      x.setValue(Math.max(restingX(TOTAL_ONBOARDING_STEPS - 1), Math.min(raw, 0)));
    })
    .onEnd(e => {
      const far   = Math.abs(e.translationX) > W * TURN_FRACTION;
      const flick = Math.abs(e.velocityX) > FLICK_VELOCITY;
      goTo(far || flick ? (e.translationX < 0 ? idx + 1 : idx - 1) : idx);
    });

  const toggleFocus = (id: string) => {
    haptic("light");
    setFocus(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]);
  };

  /**
   * Finish, then go straight to RECEIVE.
   *
   * `finishOnboarding` is the existing writer — it sets both completion flags
   * and persists the answers, so returning users are never shown this again.
   * Nothing about that contract changed; the answers it carries did.
   */
  const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      // A local id, generated on the device. No account, no sign-in, no network
      // probe — the call this replaced could throw when Firestore was
      // unreachable, which is what crashed a first launch.
      //
      // An existing id always wins, and is adopted so the local store agrees
      // with it: switching identifiers must never orphan someone's history.
      let id = user?.accountId;
      if (id) await adoptInstallationId(id);
      else id = await getInstallationId();
      // The name the user just typed wins. `name` is kept in sync with
      // firstName because ~30 existing call sites still read user.name.
      const first = cleanFirstName(firstName) || cleanFirstName(user?.firstName) ||
                    cleanFirstName(user?.name);
      const name = first;
      const res = await finishOnboarding({
        ...(user ?? {}),
        name,
        firstName: first,
        accountId: id,
        focusAreas: [],
        appearanceTheme: "beforeplus",
        appearanceMode: "light",
        enableDailyCheckIn: true,
        enablePushNotifications: true,
        profilePicture: user?.profilePicture,
        // Becoming+ never asks about a relationship, but a lot of legacy content
        // selection still reads this. "solo" is the accurate answer for a
        // single-person app, and it is what an existing value would already be.
        relationshipType: user?.relationshipType ?? "solo",

        // ── The answers this onboarding actually asks for ──────────────────
        becomingFocus: focus,
        // Skipping keeps the sensible default rather than turning it off — the
        // card is the second half of the loop, not an opt-in extra.
        reflectionTime: reflectTime,
        // What content steers by. Three focus options have no area of their
        // own and point at the nearest — see constants/onboardingFlow.
        growthAreas: areasForFocus(focus),
        priorities: areasForFocus(focus),
        // Scripture leads the loop for everyone; choosing Faith promotes it.
        faithPreference: faithPreferenceFor(focus),
        onboardingCompleted: true,
        onboardingCompletedAt: new Date().toISOString(),
      });

      if (!res.ok) {
        Alert.alert(
          "Almost there",
          res.error ?? "We couldn't save your answers. Please check your connection and try again.",
        );
        return;
      }
      haptic("success");
      // Straight into the first Foundation, not Home — and into BECOME, which
      // is where the real flow now starts.
      router.replace("/today?step=become" as never);
    } finally {
      setFinishing(false);
    }
  };

  const last = TOTAL_ONBOARDING_STEPS - 1;

  return (
    <View style={[S.root, { paddingTop: insets.top }]}>
      {/* ── Progress ─────────────────────────────────────────────────────────
          A filling hairline rather than "3 of 12" — it shows movement without
          telling the user how much is left. */}
      <View style={S.topBar}>
        <View style={S.backSlot}>
          {idx > 0 && (
            <Pressable onPress={() => goTo(idx - 1)} hitSlop={14}
              accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={24} color={colors.foreground} />
            </Pressable>
          )}
        </View>
        <View style={S.track}>
          <View style={[S.trackFill, {
            width: `${((idx + 1) / TOTAL_ONBOARDING_STEPS) * 100}%`,
            backgroundColor: colors.primary,
          }]} />
        </View>
        <View style={S.backSlot} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top + 40}
      >
        <GestureDetector gesture={pan}>
          <Animated.View style={[S.row, {
            width: W * TOTAL_ONBOARDING_STEPS, transform: [{ translateX: x }],
          }]}>
            {/* ── 1 · Welcome ──────────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("welcome")} S={S}>
              {/* The official wordmark, cropped to BECOMING+ only — the asset
                  ships with the retired "BECOME YOUR IDEAL SELF" line beneath
                  it, and that is not the brand line any more. Two variants so
                  the lettering is legible either way; `resizeMode="contain"`
                  with only a width set means it can never be distorted. */}
              <Image
                source={darkMode
                  ? require("../assets/becoming-wordmark-light.png")
                  : require("../assets/becoming-wordmark-dark.png")}
                style={S.wordmark}
                resizeMode="contain"
                accessibilityRole="image"
                accessibilityLabel="Becoming+"
              />
              <Text style={S.hero}>You are becoming someone.</Text>
              <Text style={S.lead}>Your days are shaping you.</Text>
              <CTA label="BEGIN" onPress={() => goTo(at("name"))} S={S} />
            </Page>

            {/* ── 2 · What should we call you? ─────────────────────────── */}
            {/* The only thing onboarding asks the user to TYPE. Held in local
                state like every other answer here and written once at the end
                by finishOnboarding — the flow has no per-step saves. The field,
                the copy and the "must enter something" rule live in
                components/FirstNamePrompt, which the one-time gate for existing
                users renders too, so the two cannot drift. */}
            <Page width={W} bottom={insets.bottom} active={idx === at("name")} S={S}>
              <FirstNamePrompt
                initial={firstName || user?.firstName}
                autoFocus={idx === at("name")}
                onSubmit={(n) => { setFirstName(n); goTo(at("idea")); }}
              />
            </Page>

            {/* ── 2 · The idea ─────────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("idea")} S={S}>
              {/* Eleven ordinary pieces settling into one "+". Same argument as
                  the copy below it: no single piece is the one that mattered. */}
              <View style={S.assembly}>
                <OrdinaryDaysAssembly active={idx === at("idea")} colors={colors} />
              </View>

              <Text style={S.title}>Most change doesn't happen all at once.</Text>
              <Text style={S.lead}>It happens in ordinary days.</Text>
              <View style={S.stack}>
                {["What you believe.", "What you choose.",
                  "How you respond.", "What you repeatedly do."].map(t => (
                  <Text key={t} style={S.stackLine}>{t}</Text>
                ))}
              </View>
              {/* Screen 1 already says "Your days are shaping you." — repeating
                  it here spent the page's last line on something the user just
                  read. This closes on the point the list above it is making. */}
              <Text style={S.closing}>Change isn't usually one decision. It's what you practice.</Text>
              <CTA label="CONTINUE" onPress={() => goTo(at("system"))} S={S} />
            </Page>

            {/* ── 3 · The system ───────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("system")} S={S}>
              {/* Fills the space above the headline. Each step lights bottom to
                  top in four stages — BECOME, RECEIVE, CARRY, LIVE — so the
                  graphic says the same thing the list below it says. */}
              <View style={S.staircase}>
                <FoundationStaircase active={idx === at("system")} colors={colors} />
              </View>

              <Text style={S.title}>Build your Foundation.</Text>
              {/* The whole model in two lines, before the four that show it. */}
              <Text style={S.lead}>You choose who to become.</Text>
              <Text style={S.leadStrong}>Becoming+ builds the Foundation.</Text>
              <View style={S.stages}>
                {SYSTEM_STAGES.map(st => (
                  <View key={st.name} style={S.stage}>
                    <Text style={S.stageName}>{st.name}</Text>
                    <Text style={S.stageLine}>{st.line}</Text>
                  </View>
                ))}
              </View>
              <Text style={S.closing}>Then come back tonight and Reflect.</Text>
              <CTA label="SHOW ME" onPress={() => goTo(at("become"))} S={S} />
            </Page>

            {/* ── 4 · Become — the ONE decision the user makes ─────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("become")} S={S}>
              <Text style={S.step}>01 — BECOME</Text>
              <Text style={S.title}>Who do you need to be today?</Text>
              <Text style={S.lead}>Not forever.</Text>
              <Text style={S.leadStrong}>Just today.</Text>
              {/* Really tappable. The three screens after this one are looked up
                  from whatever is chosen here, so the demo teaches the model by
                  behaving like it rather than describing it. */}
              <View style={S.chips}>
                {EXAMPLE_IDENTITIES.map(w => {
                  const on = w === demoIdentity;
                  return (
                    <Pressable
                      key={w}
                      onPress={() => { haptic("light"); setDemoIdentity(w); }}
                      style={[S.chip, on && {
                        backgroundColor: colors.primary, borderColor: colors.primary,
                      }]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={w}
                    >
                      <Text style={[S.chipText, on && { color: colors.onPrimary, fontWeight: "800" }]}>
                        {on ? w.toUpperCase() : w}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={S.closing}>You choose who to become.</Text>
              <Text style={S.closingStrong}>Becoming+ builds the rest.</Text>
              <CTA label="THAT'S WHO I'LL BE" onPress={() => goTo(at("receive"))} S={S} />
            </Page>

            {/* ── 5 · Receive — Scripture for that choice ──────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("receive")} S={S}>
              <Text style={S.step}>02 — RECEIVE</Text>
              <Text style={S.title}>Receive something worth carrying.</Text>
              <Text style={S.lead}>
                Start with what Scripture says about who you're practicing becoming.
              </Text>
              {/* Looked up from the identity, and quoted from the library by id
                  so the wording is the app's own proofread text rather than a
                  verse retyped into a screen. Reference, text, credit. */}
              <Text style={S.demoIdentity}>{demoIdentity.toUpperCase()}</Text>
              <View style={S.card}>
                <Text style={S.cardLabel}>
                  {demoReference.toUpperCase()} · {demoTranslation.abbreviation}
                </Text>
                <Text style={S.cardVerse}>“{demoScriptureText}”</Text>
                <Text style={S.cardCredit}>{demoTranslation.attribution}</Text>
              </View>
              <Text style={S.closing}>You don't need to carry everything.</Text>
              <Text style={S.closingStrong}>You need something worth carrying.</Text>
              <CTA label="RECEIVE THIS" onPress={() => goTo(at("carry"))} S={S} />
            </Page>

            {/* ── 6 · Carry — one truth, given ─────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("carry")} S={S}>
              <Text style={S.step}>03 — CARRY</Text>
              <Text style={S.title}>Carry this with you.</Text>
              <Text style={S.lead}>One truth to return to throughout your day.</Text>
              {/* GIVEN. The citation shows where it came from; the statement
                  itself carries no quote marks, because it is Becoming+'s
                  takeaway from the verse and not the verse. */}
              <View style={S.card}>
                <Text style={S.cardLabel}>FROM {demoReference.toUpperCase()}</Text>
                <Text style={[S.cardTruth, { marginTop: 14 }]}>{demoFoundation.carry}</Text>
              </View>
              <Text style={S.closing}>One truth.</Text>
              <Text style={S.closingStrong}>Not ten goals.</Text>
              <CTA label="CARRY THIS" onPress={() => goTo(at("live"))} S={S} />
            </Page>

            {/* ── 7 · Live — one action, given ─────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("live")} S={S}>
              <Text style={S.step}>04 — LIVE</Text>
              <Text style={S.title}>Now make it real.</Text>
              <Text style={S.lead}>Put today's truth into practice.</Text>
              {/* Also given. The identity is named above it because the action
                  is a consequence of it — a different word on screen 4 shows a
                  different action here. */}
              <Text style={S.demoIdentity}>{demoIdentity.toUpperCase()}</Text>
              <View style={S.card}>
                <Text style={S.cardLabel}>TODAY'S ACTION</Text>
                <Text style={S.cardAction}>{demoFoundation.action}</Text>
              </View>
              <Text style={S.closing}>Small enough to do today.</Text>
              <Text style={S.closingStrong}>Meaningful enough to matter.</Text>
              <CTA label="NEXT" onPress={() => goTo(at("reflect"))} S={S} />
            </Page>

            {/* ── 8 · Reflect ──────────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("reflect")} S={S}>
              <Text style={S.step}>AT THE END OF THE DAY</Text>
              <Text style={S.title}>Come back tonight.</Text>
              <Text style={S.lead}>
                Growth gets easier to see when you actually look back.
              </Text>
              <View style={S.stack}>
                {REFLECT_PREVIEW.map(q => (
                  <View key={q} style={S.question}>
                    <Text style={S.questionText}>{q}</Text>
                  </View>
                ))}
              </View>
              <Text style={S.closing}>No perfect days required.</Text>
              <Text style={S.closingStrong}>Just honest ones.</Text>
              <CTA label="NEXT" onPress={() => goTo(at("calendar"))} S={S} />
            </Page>

            {/* ── 9 · The calendar ─────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("calendar")} S={S}>
              <Text style={S.title}>Watch the days add up.</Text>
              <Text style={S.lead}>
                Every completed Foundation becomes part of your Becoming+ history.
              </Text>
              <MiniCalendar colors={colors} S={S} />
              <View style={S.horizons}>
                {["30 days.", "90 days.", "365 days."].map(t => (
                  <Text key={t} style={S.horizon}>{t}</Text>
                ))}
              </View>
              <Text style={S.closing}>Not a streak for the sake of a streak.</Text>
              <Text style={S.closingStrong}>A record of who you've been becoming.</Text>
              <CTA label="NEXT" onPress={() => goTo(at("personalize"))} S={S} />
            </Page>

            {/* ── 10 · Personalize ─────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("personalize")} S={S}>
              <Text style={S.title}>What are you trying to become better at?</Text>
              <Text style={S.lead}>Choose what matters most right now.</Text>
              <View style={S.chips}>
                {FOCUS_OPTIONS.map(o => {
                  const on = focus.includes(o.id);
                  return (
                    <Pressable
                      key={o.id}
                      onPress={() => toggleFocus(o.id)}
                      style={[S.chip, on && {
                        backgroundColor: colors.primarySoft, borderColor: colors.primary,
                      }]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                    >
                      <Text style={[S.chipText, on && {
                        color: colors.primaryText, fontWeight: "800",
                      }]}>
                        {o.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <CTA label="CONTINUE" onPress={() => goTo(at("reflectionTime"))} S={S} />
            </Page>

            {/* ── 11 · Reflection time ─────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("reflectionTime")} S={S}>
              <Text style={S.title}>{REFLECTION_TIME_COPY.title}</Text>
              <Text style={S.lead}>{REFLECTION_TIME_COPY.lead}</Text>

              <View style={S.timeWrap}>
                <Text style={S.timeValue}>{formatReflectionTime(reflectTime)}</Text>
                <DateTimePicker
                  value={(() => {
                    const { hour, minute } = reflectionTimeOrDefault(reflectTime);
                    const d = new Date(); d.setHours(hour, minute, 0, 0); return d;
                  })()}
                  mode="time"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(_e, date) => {
                    if (date) setReflectTime(toReflectionTime(date.getHours(), date.getMinutes()));
                  }}
                  themeVariant={darkMode ? "dark" : "light"}
                  style={{ alignSelf: "stretch" }}
                />
              </View>

              <Text style={S.lead}>{REFLECTION_TIME_COPY.note}</Text>
              <CTA label={REFLECTION_TIME_COPY.cta} onPress={() => goTo(at("ready"))} S={S} />
              <Pressable onPress={() => goTo(at("ready"))} style={S.skip}
                accessibilityRole="button" accessibilityLabel={REFLECTION_TIME_COPY.skip}>
                <Text style={S.skipText}>{REFLECTION_TIME_COPY.skip}</Text>
              </Pressable>
            </Page>

            {/* ── 13 · Ready ───────────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === last} S={S}>
              <BrandLogo active={idx === last} width={W * 0.6} dark={darkMode} style={S.finalLogo} />
              <Text style={S.hero}>Don't become better someday.</Text>
              <Text style={S.heroStrong}>Become better today.</Text>
              {/* The subtitle this screen used to carry also carried the gap
                  between the headline and the button. `finalActions` puts that
                  breathing room back deliberately, rather than leaving the two
                  lines and the CTA bunched where the sentence used to be. The
                  page centres its content, so the shorter block simply sits
                  higher and stays balanced. */}
              <View style={S.finalActions}>
                {finishing ? (
                  <View style={S.finishing}>
                    <ActivityIndicator color={colors.primary} />
                  </View>
                ) : (
                  <CTA label="BUILD TODAY'S FOUNDATION" onPress={finish} S={S} />
                )}
              </View>
            </Page>
          </Animated.View>
        </GestureDetector>
      </KeyboardAvoidingView>
    </View>
  );
}

/**
 * The full Becoming+ lockup on the closing screen.
 *
 * The SAME asset family the first screen uses, so branding stays consistent —
 * this variant simply keeps the tagline the opening crop removes. Width is a
 * share of the screen with `resizeMode="contain"`, so it scales across devices
 * and can never be stretched.
 *
 * Fades and lifts from 0.96 once, then rests. No glow, no card, no border.
 */
function BrandLogo({ active, width, dark, style }: {
  active: boolean; width: number; dark: boolean; style?: object;
}) {
  const enter = useRef(new Animated.Value(0)).current;
  const played = useRef(false);

  useEffect(() => {
    if (!active || played.current) return;
    played.current = true;
    Animated.timing(enter, {
      toValue: 1, duration: 620, delay: 120,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, [active, enter]);

  return (
    <Animated.Image
      source={dark
        ? require("../assets/becoming-logo-light.png")
        : require("../assets/becoming-logo-dark.png")}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Becoming+"
      style={[
        { width, height: width / 5.5, alignSelf: "center" },
        style,
        {
          opacity: enter,
          transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
        },
      ]}
    />
  );
}

/**
 * One page.
 *
 * Content rises gently into place the first time its page becomes active — a
 * short fade and lift, never on the way out, so moving backward feels like
 * returning to something rather than replaying it.
 */
function Page({ width, bottom, active, S, children }: {
  width: number; bottom: number; active: boolean;
  S: ReturnType<typeof makeStyles>; children: React.ReactNode;
}) {
  const enter = useRef(new Animated.Value(0)).current;
  const shown = useRef(false);

  React.useEffect(() => {
    if (!active || shown.current) return;
    shown.current = true;
    Animated.timing(enter, {
      toValue: 1, duration: 460, delay: 60,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, [active, enter]);

  return (
    <ScrollView
      style={{ width }}
      contentContainerStyle={[S.page, { paddingBottom: bottom + 40 }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View style={{
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
      }}>
        {children}
      </Animated.View>
    </ScrollView>
  );
}

/** A month at a glance, with some days already established. */
function MiniCalendar({ colors, S }: { colors: FullThemeColors; S: ReturnType<typeof makeStyles> }) {
  // Fixed pattern — an illustration, not the user's real history.
  const filled = new Set([2, 3, 4, 6, 9, 10, 11, 12, 15, 16, 18, 19, 20, 23, 24, 25, 26]);
  return (
    <View style={S.calendar} accessibilityLabel="An example month with many days completed">
      {Array.from({ length: 28 }, (_, i) => (
        <View key={i} style={[
          S.calendarDay,
          filled.has(i) && { backgroundColor: colors.primary },
        ]} />
      ))}
    </View>
  );
}

function CTA({ label, onPress, S }: {
  label: string; onPress: () => void; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <Pressable onPress={onPress} style={S.cta}
      accessibilityRole="button" accessibilityLabel={label}>
      <Text style={S.ctaText}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background },

  topBar:   { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, height: 44 },
  backSlot: { width: 32, height: 44, justifyContent: "center" },
  track:    { flex: 1, height: 2, borderRadius: 1, backgroundColor: c.border, overflow: "hidden" },
  trackFill: { height: 2, borderRadius: 1 },

  row:  { flex: 1, flexDirection: "row" },
  page: { paddingHorizontal: 28, paddingTop: 24, flexGrow: 1, justifyContent: "center" },

  // Height is derived from the asset's own 7.6:1 ratio, so the proportions are
  // the logo's rather than something chosen here.
  wordmark: { width: 232, height: 232 / 7.6, alignSelf: "center", marginBottom: 40 },
  step:  { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.6, marginBottom: 16 },

  hero: {
    fontSize: 36, lineHeight: 44, fontWeight: "800",
    color: c.foreground, letterSpacing: -1,
  },
  heroStrong: {
    fontSize: 36, lineHeight: 44, fontWeight: "800",
    color: c.primaryText, letterSpacing: -1,
  },
  title: {
    fontSize: 30, lineHeight: 39, fontWeight: "800",
    color: c.foreground, letterSpacing: -0.8,
  },
  lead: {
    fontSize: 17, lineHeight: 26, color: c.mutedForeground, marginTop: 18,
  },
  leadStrong: {
    fontSize: 17, lineHeight: 26, fontWeight: "700", color: c.foreground, marginTop: 4,
  },

  stack:     { marginTop: 28, gap: 10 },
  stackLine: { fontSize: 19, lineHeight: 28, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },

  closing:       { fontSize: 16, lineHeight: 25, color: c.mutedForeground, marginTop: 28 },
  closingStrong: { fontSize: 16, lineHeight: 25, fontWeight: "700", color: c.foreground, marginTop: 2 },

  stages:    { marginTop: 30, gap: 22 },
  stage:     { gap: 6 },
  stageName: { fontSize: 12, fontWeight: "800", color: c.primaryText, letterSpacing: 1.6 },
  stageLine: { fontSize: 16, lineHeight: 24, color: c.foreground },

  card: {
    marginTop: 28, backgroundColor: c.card, borderRadius: 22,
    borderWidth: 1, borderColor: c.border + "70",
    paddingHorizontal: 22, paddingVertical: 24,
  },
  cardLabel:  { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.4 },
  // The translation credit, sized like the daily card's so the two agree.
  cardCredit: { fontSize: 11, lineHeight: 16, color: c.mutedForeground, marginTop: 12 },
  // What the carried truth asks of a person — a second line of the same
  // thought, not a second idea, so it sits inside the card with it.
  demoNote:   { fontSize: 14.5, lineHeight: 21, color: c.mutedForeground, marginTop: 12 },
  // The chosen identity, above LIVE's action, in the same blue the real LIVE
  // step labels it with.
  demoIdentity: {
    fontSize: 11, fontWeight: "800", letterSpacing: 1.4,
    color: c.primaryText, marginTop: 26,
  },
  cardVerse:  { fontSize: 21, lineHeight: 31, fontWeight: "600", fontStyle: "italic", color: c.foreground, marginTop: 14 },
  cardTruth:  { fontSize: 21, lineHeight: 31, fontWeight: "800", color: c.foreground, letterSpacing: -0.3 },
  cardAction: { fontSize: 19, lineHeight: 29, fontWeight: "600", color: c.foreground, marginTop: 14 },

  chips: { flexDirection: "row", flexWrap: "wrap", gap: 9, marginTop: 28 },
  chip: {
    paddingHorizontal: 15, paddingVertical: 11, borderRadius: 99,
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
  },
  chipText: { fontSize: 14.5, fontWeight: "700", color: c.foreground },

  question:     { paddingVertical: 4 },
  questionText: { fontSize: 18, lineHeight: 27, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },

  // Centred as ONE block: `alignSelf` centres the grid's own box within the
  // page, and `justifyContent` centres the squares inside it — without the
  // second, the rows would sit against the left edge of a centred box and the
  // graphic would read as off-centre. Every row holds the same seven squares,
  // so the block stays a true rectangle.
  calendar: {
    flexDirection: "row", flexWrap: "wrap", gap: 7,
    marginTop: 30, maxWidth: 250, alignSelf: "center", justifyContent: "center",
  },
  calendarDay: { width: 26, height: 26, borderRadius: 8, backgroundColor: c.border },

  // Centred under the grid, so the two read as one unit. Spacing between the
  // three labels is unchanged.
  horizons: { flexDirection: "row", gap: 14, marginTop: 26, alignSelf: "center" },
  horizon:  { fontSize: 15, fontWeight: "800", color: c.foreground },


  cta: {
    marginTop: 34, paddingVertical: 17, borderRadius: 18,
    backgroundColor: c.primary, alignItems: "center",
  },
  ctaText: { fontSize: 13.5, fontWeight: "800", color: c.onPrimary, letterSpacing: 1.2 },

  // Compact on purpose: the four stages and SHOW ME still have to fit.
  staircase: { alignSelf: "stretch", marginBottom: 30 },
  assembly:  { alignSelf: "stretch", marginBottom: 30 },
  // Breathing room above and below, without pushing the copy down the page.
  finalLogo: { marginBottom: 44 },

  timeWrap:  { marginTop: 26, alignItems: "center" },
  timeValue: {
    fontSize: 40, fontWeight: "800", color: c.foreground,
    letterSpacing: -1, marginBottom: 6,
  },
  skip:      { marginTop: 16, alignItems: "center", paddingVertical: 8 },
  skipText:  { fontSize: 12, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.2 },
  // Replaces the space the removed subtitle used to occupy, so the CTA keeps
  // its distance from the headline instead of closing up against it.
  finalActions: { marginTop: 26 },
  // Matches the CTA's own top margin, so the spinner sits exactly where the
  // button was rather than shifting the block while finishing.
  finishing: { marginTop: 34, alignItems: "center" },
});

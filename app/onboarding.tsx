import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View, Text, Pressable, TextInput, StyleSheet, ScrollView,
  KeyboardAvoidingView, Platform, Image, ActivityIndicator, Alert,
  Animated, Dimensions, ActionSheetIOS, Easing, Linking,
} from "react-native";
import { LEGAL_URLS } from "../constants/legal";
import { ONBOARDING_ACTIVITY_IDS, ACTIVITY_BY_ID, MAX_ACTIVITIES } from "../constants/dateActivities";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import DateTimePicker, { DateTimePickerAndroid, DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useUser, RelationshipType, OnboardingProgress } from "../context/UserContext";
import { useCompanion } from "../context/CompanionContext";
import { generateUniqueInviteCode } from "../lib/pairingService";
import { auth, ensureAnonymousAuth } from "../lib/firebase";
import { ONBOARDING_BRAND } from "../components/onboarding/onboardingTheme";
import { OnboardingPageOne } from "../components/onboarding/OnboardingPageOne";
import { OnboardingPageTwo } from "../components/onboarding/OnboardingPageTwo";
import { OnboardingPageThree } from "../components/onboarding/OnboardingPageThree";
import { OnboardingPageFour } from "../components/onboarding/OnboardingPageFour";
import { OnboardingPageFive } from "../components/onboarding/OnboardingPageFive";
import { OnboardingPageSix } from "../components/onboarding/OnboardingPageSix";
import { OnboardingPageSeven } from "../components/onboarding/OnboardingPageSeven";
import { OnboardingPageEight } from "../components/onboarding/OnboardingPageEight";
import CreateAccountScreen from "./create-account";
import SignInScreen from "./sign-in";
import * as AppleAuthentication from "expo-apple-authentication";
import { signInWithApple } from "../lib/appleAuth";

const { width: screenWidth } = Dimensions.get("window");

// ─── Data ────────────────────────────────────────────────────────────────────

// Shared card sizing for both selection screens (Focus Areas, step 14, and
// Relationship Status, step 12) — same clean typography-only style.
const SELECT_CARD_RADIUS = 24;
const SELECT_CARD_PAD_H  = 22;

// Focus areas step (14) — up to 3 selections. Picking a 4th silently evicts
// the oldest pick rather than blocking with a message.
const FOCUS_MAX = 3;
// `value` is what's actually stored in focusAreas/priorities — defaults to
// `label` except for Shared Workload, whose underlying value stays
// "Household Balance" (unchanged label pre-redesign) because that exact
// string is matched elsewhere in the app (household-balance.tsx,
// pairing-screen.tsx's own priorities list, InspirationContent.ts,
// aiCoach.ts) — renaming the stored value here would silently break that
// matching for anyone who picks this card, even though the card itself
// should read "Shared Workload" per the new copy.
const FOCUS_AREA_OPTIONS: { label: string; value?: string }[] = [
  { label: "Communication" },
  { label: "Date Nights" },
  { label: "Fitness" },
  { label: "Faith" },
  { label: "Finances" },
  { label: "Shared Workload", value: "Household Balance" },
  { label: "Parenting" },
  { label: "Habits" },
  { label: "Goals" },
  { label: "Adventure" },
  { label: "Fun" },
  { label: "Intimacy" },
];

const REL_OPTIONS: { key: RelationshipType; label: string; desc: string }[] = [
  { key: "dating",  label: "Dating",  desc: "Building something beautiful together." },
  { key: "engaged", label: "Engaged", desc: "Preparing for a lifetime together."     },
  { key: "married", label: "Married", desc: "Strengthening your forever bond."       },
  { key: "other",   label: "Other",   desc: "Whatever love looks like for you two."  },
];

// Photo step — large rounded-square preview dimensions.
const PHOTO_SIZE = 280;
const PHOTO_RADIUS = 32;

// Daily commitment step (9) — how many minutes a day the couple commits to.
// Full-width horizontal rows, typography-only — no icons, the minutes/label
// pairing carries the whole card.
const TIME_CARD_RADIUS = 20;
const TIME_CARD_PAD_H  = 24;
const TIME_CARD_PAD_V  = 20;
const TIME_OPTIONS: { minutes: number; timeLabel: string; sub: string; recommended?: boolean }[] = [
  { minutes: 3,  timeLabel: "3 min/day",  sub: "Quick Check-In" },
  { minutes: 5,  timeLabel: "5 min/day",  sub: "Stay Connected", recommended: true },
  { minutes: 10, timeLabel: "10 min/day", sub: "Grow Together"  },
  { minutes: 15, timeLabel: "15 min/day", sub: "All In"         },
];

// Name step (11) — large rounded input.
const NAME_INPUT_RADIUS = 20;

// ─── Step map ─────────────────────────────────────────────────────────────────
//  1    Welcome (Page One, FINAL/approved)     10 Name         14  Focus
//  2-8  Emotional story (Pages Two-Eight)      11 Photo        15  Pair
//  9    Daily commitment                       12 Rel Status
//                                               13 Date
// No dedicated Faith step — faith content personalizes automatically after
// onboarding instead of being asked here, see faithPreference below. No
// filler transition screens either — "Let's build your profile" and
// "Almost there" were both pure informational slides between real steps
// with no user action, so they're gone; the flow goes straight from each
// real step to the next. One continuous progress bar spans the whole
// journey (steps 2-15 — step 1 is the Welcome screen and shows no nav bar
// at all, matching its existing FINAL/approved behavior), rather than the
// old split of "dots for 1-8, a separate bar for 9+".
const TOTAL_STEPS = 17;
// Step order after Growth Areas (14): Favorite Activities (15) → Save your
// progress (16) → Connect with your Partner (17 = TOTAL_STEPS).
const SAVE_PROGRESS_STEP = 16;

// ─── Couple illustration (SVG, transparent — replaces the phone-screenshot PNG) ──
// ─── Continuous-line couple illustration ─────────────────────────────────────

// Maps each onboarding step to the progress flag it completes when the user moves forward
const STEP_FLAGS: Record<number, keyof OnboardingProgress> = {
  1:  "hasSeenWelcome",
  9:  "relationshipModeComplete",
  10: "nameComplete",
  11: "profilePhotoComplete",
  12: "relationshipStatusComplete",
  13: "relationshipStartDateComplete",
  14: "growthAreasComplete",
};


// ─── Progress bar ─────────────────────────────────────────────────────────────
// One continuous track for the entire journey (steps 2-15) — no per-page
// dots, no separate "functional steps only" bar. Track is a neutral gray
// (not a pink tint) so the pink fill reads clearly against it; fill animates
// with an explicit ease-in-out so it never feels mechanical.
function ProgressBar({ pct, primary, track }: { pct: number; primary: string; track: string }) {
  const width = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(width, { toValue: pct, duration: 320, easing: Easing.inOut(Easing.ease), useNativeDriver: false }).start();
  }, [pct]);
  return (
    <View style={{ height: 6, backgroundColor: track, borderRadius: 3, overflow: "hidden" }}>
      <Animated.View style={{ height: 6, borderRadius: 3, backgroundColor: primary, width: width.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
    </View>
  );
}

// ─── Photo picker action button (Camera / Photos) ─────────────────────────────
// Circular soft-cream card with a gradient icon, Apple-style. Its own
// press-scale spring is local state — a plain Pressable style callback can't
// hold an Animated.Value across renders the way this needs to.
// Icon-only now (no visible label — the two icons are self-explanatory,
// per the "one obvious action, no unnecessary text" redesign), but keeps an
// accessibilityLabel so it's still announced correctly for screen readers.
function PhotoActionButton({
  icon, accessibilityLabel, onPress, disabled, gradient, surface,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  gradient: [string, string, string];
  surface: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn  = () => Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 50, bounciness: 6 }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1,    useNativeDriver: true, speed: 30, bounciness: 8 }).start();
  return (
    <Pressable
      onPress={onPress} onPressIn={pressIn} onPressOut={pressOut} disabled={disabled}
      accessibilityLabel={accessibilityLabel} accessibilityRole="button"
    >
      <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.5 : 1 }}>
        <View style={[O.photoActionCircle, { backgroundColor: surface }]}>
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={O.photoActionIconWrap}>
            <Ionicons name={icon} size={22} color="#fff" />
          </LinearGradient>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ─── Daily-commitment selection row ───────────────────────────────────────────
// Full-width horizontal row, typography-only — no icons, no checkmark badge.
// Selection reads entirely through the row filling with the Us+ gradient and
// its text crossfading to white, same technique as the focus-area cards: a
// white "base" row plus an absolutely-positioned gradient + white-text row
// that fades in on top (inset:0 against the same padded parent, so its
// content lines up with the base row without a hand-tuned offset).
function TimeCommitmentCard({
  timeLabel, sub, recommended, selected, onPress,
  gradient, primary, foreground, mutedForeground, card, border,
}: {
  timeLabel: string; sub: string; recommended?: boolean;
  selected: boolean; onPress: () => void;
  gradient: [string, string, string]; primary: string; foreground: string;
  mutedForeground: string; card: string; border: string;
}) {
  const scale    = useRef(new Animated.Value(1)).current;
  const selectOp = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(selectOp, { toValue: selected ? 1 : 0, duration: 220, useNativeDriver: true }).start();
  }, [selected]);

  const pressIn  = () => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true, speed: 50, bounciness: 6 }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1,    useNativeDriver: true, speed: 30, bounciness: 8 }).start();

  return (
    <Pressable onPress={onPress} onPressIn={pressIn} onPressOut={pressOut}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <View style={O.timeRowShadow}>
          <View style={[O.timeRow, { backgroundColor: card, borderColor: border }]}>
            <Animated.View pointerEvents="none" style={{ position: "absolute", inset: 0, borderRadius: TIME_CARD_RADIUS, opacity: selectOp }}>
              <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: TIME_CARD_RADIUS }} />
            </Animated.View>

            <Text style={{ fontSize: 17, fontWeight: "800", color: foreground, letterSpacing: -0.3 }}>{timeLabel}</Text>

            <View style={{ alignItems: "flex-end", gap: 6 }}>
              {recommended && (
                <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={O.timeRowBadge}>
                  <Text style={O.timeRowBadgeText}>Recommended</Text>
                </LinearGradient>
              )}
              <Text style={{ fontSize: 13, fontWeight: "600", color: recommended ? primary : mutedForeground }}>{sub}</Text>
            </View>

            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute", inset: 0, paddingHorizontal: TIME_CARD_PAD_H, paddingVertical: TIME_CARD_PAD_V,
                flexDirection: "row", alignItems: "center", justifyContent: "space-between", opacity: selectOp,
              }}
            >
              <Text style={{ fontSize: 17, fontWeight: "800", color: "#fff", letterSpacing: -0.3 }}>{timeLabel}</Text>
              <View style={{ alignItems: "flex-end", gap: 6 }}>
                {recommended && (
                  <View style={O.timeRowBadgeSelected}>
                    <Text style={[O.timeRowBadgeSelectedText, { color: foreground }]}>Recommended</Text>
                  </View>
                )}
                <Text style={{ fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.85)" }}>{sub}</Text>
              </View>
            </Animated.View>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ─── Focus-area selection card ────────────────────────────────────────────────
// Full-width row that fills with the Us+ gradient on selection instead of
// just outlining — done as a white "base" row plus an absolutely-positioned
// gradient + white-text/icon row that fades in on top (inset:0 against the
// same padded parent, so its content lines up with the base row without
// having to hand-tune a matching offset). Selecting also plays a brief
// 1.0 -> 1.03 -> 1.0 scale bounce, separate from the color crossfade.
// Shared by both selection screens (Focus Areas and Relationship Status) so
// they read as the exact same clean style — typography-only, no icons, no
// gradients. Selection is a soft pink tint + thin pink border fading in as
// one overlay (rather than color-interpolating the base card directly,
// which keeps this consistent with every other card on this screen using
// opacity-driven overlays instead of native color interpolation) plus a
// small pink circular checkmark that springs in on the right.
// Shared by every onboarding selection screen (Relationship Status, Focus
// Areas) — one unified language: white card at rest, full Us+ gradient fill
// when selected. No border/outline as the selection signal and no
// checkmark bubble — the gradient fill itself is the only affordance, so
// selection reads unmistakably without extra chrome. The gradient (plus its
// white text) is a second layer that fades in via opacity over the white
// base layer, the same proven technique used everywhere else in this file,
// rather than color-interpolating the base card directly.
function SimpleSelectCard({
  title, subtitle, selected, onPress,
  gradient, foreground, mutedForeground, card,
}: {
  title: string; subtitle?: string; selected: boolean; onPress: () => void;
  gradient: [string, string, string]; foreground: string; mutedForeground: string; card: string;
}) {
  const scale    = useRef(new Animated.Value(1)).current;
  const selectOp = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(selectOp, { toValue: selected ? 1 : 0, duration: 220, useNativeDriver: true }).start();
  }, [selected]);

  const pressIn  = () => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true, speed: 50, bounciness: 6 }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1,    useNativeDriver: true, speed: 30, bounciness: 8 }).start();

  return (
    <Pressable onPress={onPress} onPressIn={pressIn} onPressOut={pressOut}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <View style={[O.simpleCardShadow, selected && O.simpleCardShadowSelected]}>
          <View style={[O.simpleCard, { backgroundColor: card }]}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: foreground }}>{title}</Text>
            {subtitle && <Text style={{ fontSize: 13.5, lineHeight: 19, color: mutedForeground, marginTop: 4 }}>{subtitle}</Text>}

            <Animated.View pointerEvents="none" style={{ position: "absolute", inset: 0, borderRadius: SELECT_CARD_RADIUS, opacity: selectOp }}>
              <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={O.simpleCard}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>{title}</Text>
                {subtitle && <Text style={{ fontSize: 13.5, lineHeight: 19, color: "rgba(255,255,255,0.85)", marginTop: 4 }}>{subtitle}</Text>}
              </LinearGradient>
            </Animated.View>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ─── Pairing option card (Create / Enter code) ────────────────────────────────
// Both variants now share the exact same white card shell (icon badge,
// title, description) so neither reads as "lesser" — the only primary/
// secondary distinction lives in the small button at the bottom (gradient
// vs soft tint), not the card itself. Tap feedback is a gentle lift (scale
// + translateY) rather than a press-down, and the primary button carries a
// slow ambient gradient shimmer — a second gradient layer crossfading in and
// out via opacity, the same proven technique used elsewhere in this file
// instead of animating the gradient's own geometry (fragile across RN
// versions of expo-linear-gradient).
function PairOptionCard({
  variant, icon, title, subtitle, buttonLabel, onPress, disabled, loading,
  gradient, primary, card, foreground, mutedForeground, border,
}: {
  variant: "primary" | "secondary";
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string; subtitle: string; buttonLabel: string; onPress: () => void;
  disabled?: boolean; loading?: boolean;
  gradient: [string, string, string]; primary: string;
  card: string; foreground: string; mutedForeground: string; border: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const lift  = useRef(new Animated.Value(0)).current;
  const pressIn = () => Animated.parallel([
    Animated.spring(scale, { toValue: 1.015, useNativeDriver: true, speed: 50, bounciness: 6 }),
    Animated.spring(lift,  { toValue: -3,     useNativeDriver: true, speed: 50, bounciness: 6 }),
  ]).start();
  const pressOut = () => Animated.parallel([
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 8 }),
    Animated.spring(lift,  { toValue: 0, useNativeDriver: true, speed: 30, bounciness: 8 }),
  ]).start();

  const isPrimary = variant === "primary";
  const shimmerOp = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isPrimary) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerOp, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(shimmerOp, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPrimary]);

  return (
    <Pressable onPress={onPress} onPressIn={pressIn} onPressOut={pressOut} disabled={disabled}>
      <Animated.View style={{ transform: [{ scale }, { translateY: lift }], opacity: disabled ? 0.6 : 1 }}>
        <View style={O.pairCardShadow}>
          <View style={[O.pairCard, { backgroundColor: card, borderColor: border }]}>
            <View style={[O.pairCardIconWrap, { backgroundColor: primary + "12" }]}>
              <Ionicons name={icon} size={19} color={primary} />
            </View>
            <Text style={[O.pairCardTitle, { color: foreground }]}>{title}</Text>
            <Text style={[O.pairCardSub, { color: mutedForeground }]}>{subtitle}</Text>

            {isPrimary ? (
              <View style={O.pairCardBtn}>
                <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFillObject} />
                <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { opacity: shimmerOp }]}>
                  <LinearGradient colors={[gradient[2], gradient[0]]} start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} style={{ flex: 1 }} />
                </Animated.View>
                {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={[O.pairCardBtnText, { color: "#fff" }]}>{buttonLabel}</Text>}
              </View>
            ) : (
              <View style={[O.pairCardBtn, { backgroundColor: primary + "12" }]}>
                <Text style={[O.pairCardBtnText, { color: primary }]}>{buttonLabel}</Text>
              </View>
            )}
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const {
    user, finishOnboarding, setPairingStartChoice, updateOnboardingProgress,
    pairingComplete, partner, replayOnboardingFromStart, setReplayOnboardingFromStart,
    markOnboardingComplete, completePairing, hasRealAccount,
  } = useUser();
  const { setMode: setCompanionMode } = useCompanion();

  // Page transition
  const pageOp = useRef(new Animated.Value(1)).current;
  const pageTx = useRef(new Animated.Value(0)).current;

  // Normally, if `user` already exists we resume near the pairing step
  // (e.g. after tapping back from PairingScreen). When replayOnboardingFromStart
  // is set (via resetOnboardingOnly) it overrides that and forces a full replay
  // from step 1 even though the account still exists.
  const [step,      setStep]      = useState(() => replayOnboardingFromStart ? 1 : (user ? TOTAL_STEPS : 1));
  const [fastTrack, setFastTrack] = useState(false);

  // "Save Your Progress" (step 15) embeds the existing Create Account / Sign
  // In screens directly rather than navigating to them — this file is
  // rendered outside Expo Router's own Stack (see AppShell in
  // app/_layout.tsx), so there's no real navigator to push onto yet. Reusing
  // the screens as plain components (same established pattern as Onboarding
  // itself being embedded by AppShell) avoids that entirely.
  const [authScreen, setAuthScreen] = useState<"create-account" | "sign-in" | null>(null);

  // Guards the "Save Your Progress" step's own buttons against rapid double
  // taps — resets whenever the step changes so it never lingers stale. Also
  // resets on authScreen changes: without this, tapping ANY guarded button
  // (e.g. "Continue with email") latches the lock for the rest of this step,
  // and it never clears on its own when the user backs out of the embedded
  // Create Account/Sign In screen (authScreen -> null) back to this same
  // step — permanently disabling every button here, including "Sign in",
  // until the wizard step itself changes.
  const authStepPressLockRef = useRef(false);
  useEffect(() => { authStepPressLockRef.current = false; }, [step, authScreen]);
  const guardedAuthPress = (fn: () => void) => () => {
    if (authStepPressLockRef.current) return;
    authStepPressLockRef.current = true;
    fn();
  };

  // The ONE "Already have an account? Sign In" navigation handler for the
  // whole onboarding flow — every screen with that link (Step 8's welcome
  // screen, Step 15's "Save Your Progress") calls this same function rather
  // than each wiring up its own. Always resolves to the real Sign In screen,
  // never account creation, and reuses the same double-tap guard as the
  // rest of this step's auth buttons.
  const goToSignIn = guardedAuthPress(() => setAuthScreen("sign-in"));

  // Sign in with Apple — iOS/native-Apple-ecosystem only, and only where the
  // OS actually supports it (isAvailableAsync also covers e.g. iOS
  // Simulator quirks). appleLoading drives the button's own inline spinner;
  // the actual account-linking logic lives in lib/appleAuth.ts.
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [appleLoading,   setAppleLoading]   = useState(false);
  // Final-step (step 16) button guard — prevents double taps and is ALWAYS
  // cleared in finally, so neither button can get stuck disabled.
  const [finishing,      setFinishing]      = useState(false);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => setAppleAvailable(false));
  }, []);

  const handleAppleSignIn = async () => {
    if (appleLoading) return;                 // prevents repeated taps while active
    setAppleLoading(true);
    try {
      const result = await signInWithApple();
      if (!result.success && !result.cancelled) {
        Alert.alert("Couldn't Sign In", result.error);   // the ONE user-facing alert
      }
      // On success, the hasRealAccount effect below advances automatically.
      // On cancellation, do nothing — cancelling isn't an error.
    } finally {
      setAppleLoading(false);                 // always clear the loading state
    }
  };

  // One-shot — consume the replay signal immediately so any later, truly
  // normal "back from pairing" resume isn't accidentally forced to step 1.
  useEffect(() => {
    if (replayOnboardingFromStart) setReplayOnboardingFromStart(false);
  }, []);

  const transitionStep = useCallback((nextStep: number, dir: "fwd" | "back") => {
    const outX = dir === "fwd" ? -18 : 18;
    const inX  = dir === "fwd" ?  18 : -18;
    Animated.parallel([
      Animated.timing(pageOp, { toValue: 0, duration: 100, useNativeDriver: true }),
      Animated.timing(pageTx, { toValue: outX, duration: 100, useNativeDriver: true }),
    ]).start(() => {
      setStep(nextStep);
      pageTx.setValue(inX);
      Animated.parallel([
        Animated.timing(pageOp, { toValue: 1, duration: 160, useNativeDriver: true }),
        Animated.timing(pageTx, { toValue: 0, duration: 160, useNativeDriver: true }),
      ]).start();
    });
  }, []);

  const goNext = () => {
    const flag = STEP_FLAGS[step];
    if (flag) updateOnboardingProgress({ [flag]: true });
    transitionStep(Math.min(step + 1, TOTAL_STEPS), "fwd");
  };
  const goBack = () => {
    if (fastTrack && step === 10) { setFastTrack(false); transitionStep(1, "back"); return; }
    transitionStep(Math.max(step - 1, 1), "back");
  };

  // Skip "Save Your Progress" (step 15) automatically once a real account
  // exists — either because the user already had one on arrival (e.g.
  // replaying onboarding), or because they just created/signed into one via
  // the embedded screen below. hasRealAccount is the reactive value from
  // UserContext (Phase 2.2) — never read auth.currentUser directly here.
  useEffect(() => {
    if (step === SAVE_PROGRESS_STEP && hasRealAccount) {
      if (__DEV__) console.log("[AppleAuth] onboarding continuation triggered");
      setAuthScreen(null);
      goNext();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, hasRealAccount]);

  // State
  // Onboarding always uses the official Us+ brand palette. Theme customization
  // is available in Settings → Appearance after the user completes onboarding.
  const colors = ONBOARDING_BRAND;
  // Us+ is a Christian/Catholic relationship app now, so onboarding no longer
  // asks — every new user personalizes with Christian content automatically
  // (devotionals, verse of the day, prayer prompts), which every existing
  // faith-gated screen elsewhere in the app already keys off of. A returning
  // user who explicitly set something else before this change keeps it.
  const faithPreference = user?.faithPreference ?? "christian";
  const [name, setName] = useState(() => user?.name ?? "");
  // Border/shadow transition when the name field gains or loses focus — a
  // gradient ring (same layered trick as the photo/commitment cards) fades
  // in behind the field rather than the border trying to animate through a
  // multi-stop gradient directly, which plain View borders can't do.
  const nameFocusAnim = useRef(new Animated.Value(0)).current;
  const [inviteCode,    setInviteCode]    = useState<string | null>(() => user?.inviteCode ?? null);
  const [codeGenerating, setCodeGenerating] = useState(false);

  // Guards against duplicate generation from re-renders and React Strict Mode's
  // mount→cleanup→mount (the ref persists across it). Reset to false on failure
  // so a later trigger can retry, but the effect only re-runs when `inviteCode`
  // changes — so a failure never spins Firestore in a loop.
  const codeGenStartedRef = useRef(false);

  // Generate a unique invite code (checked against Firestore) as soon as onboarding
  // starts for a brand-new profile, so it's ready well before step 16 (Create/Enter
  // Code). Skipped entirely if we already have one (returning/in-progress user).
  useEffect(() => {
    if (inviteCode || codeGenStartedRef.current) return;
    codeGenStartedRef.current = true;
    (async () => {
      setCodeGenerating(true);
      try {
        // Wait for a valid (possibly just-replaced, post-account-deletion)
        // anonymous session BEFORE touching Firestore. Awaiting here silently
        // covers "auth still loading" and guarantees request.auth != null, so
        // the invite-code read can't be denied. Never call Firestore first.
        await ensureAnonymousAuth();
        if (!auth.currentUser) throw new Error("auth-not-ready");
        console.log("[Onboarding] invite-code generation started");
        const code = await generateUniqueInviteCode();
        console.log("[Onboarding] fresh invite code ready:", code);
        setInviteCode(code);
      } catch (err: any) {
        // Not fatal and NOT retried in a loop: the pairing screen (step 16)
        // self-heals a missing code, and finish() ignores taps until one is
        // ready. Reset the guard so a genuine later trigger can retry once.
        codeGenStartedRef.current = false;
        if (__DEV__) console.log("[Onboarding] invite-code generation deferred — will retry later:", err?.code ?? err?.message ?? "unknown");
      } finally {
        setCodeGenerating(false);
      }
    })();
  }, [inviteCode]);
  const [profilePhoto,  setProfilePhoto]  = useState<string | null>(() => user?.profilePicture ?? null);
  const [photoLoading,  setPhotoLoading]  = useState(false);

  // Photo-selected animation state: the image fade-in, the soft gradient
  // border glow, the brief top-right checkmark, and the Continue button's
  // enabled-state transition all key off the same profilePhoto change.
  const photoFadeOp     = useRef(new Animated.Value(0)).current;
  const photoGlowOp     = useRef(new Animated.Value(0)).current;
  const photoCheckOp    = useRef(new Animated.Value(0)).current;
  const photoCheckScale = useRef(new Animated.Value(0.5)).current;
  const continueEnableOp = useRef(new Animated.Value(profilePhoto ? 1 : 0.4)).current;

  useEffect(() => {
    if (profilePhoto) {
      photoFadeOp.setValue(0);
      Animated.timing(photoFadeOp, { toValue: 1, duration: 380, useNativeDriver: true }).start();
      Animated.timing(photoGlowOp, { toValue: 1, duration: 420, useNativeDriver: true }).start();
      Animated.timing(continueEnableOp, { toValue: 1, duration: 300, useNativeDriver: true }).start();

      photoCheckOp.setValue(0);
      photoCheckScale.setValue(0.5);
      Animated.sequence([
        Animated.delay(150),
        Animated.parallel([
          Animated.timing(photoCheckOp, { toValue: 1, duration: 180, useNativeDriver: true }),
          Animated.spring(photoCheckScale, { toValue: 1, friction: 5, tension: 200, useNativeDriver: true }),
        ]),
        Animated.delay(1100),
        Animated.timing(photoCheckOp, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
    } else {
      photoGlowOp.setValue(0);
      continueEnableOp.setValue(0.4);
    }
  }, [profilePhoto]);
  const [relType, setRelType] = useState<RelationshipType>(() => {
    const t = user?.relationshipType;
    const valid: RelationshipType[] = ["dating", "engaged", "married", "other"];
    return (t && (valid as string[]).includes(t)) ? t as RelationshipType : "dating";
  });
  const [dailyMinutes, setDailyMinutes] = useState<number | null>(() => user?.dailyTimeCommitmentMinutes ?? null);
  const [startDate, setStartDate] = useState<Date | null>(() => {
    const [y, m, d] = user?.relationshipStartDate?.split("-").map(Number) ?? [];
    return y && m && d ? new Date(y, m - 1, d) : null;
  });
  const [focusAreas, setFocusAreas] = useState<string[]>(() => user?.priorities ?? []);
  // Step 15 — favorite date activities (no minimum required; capped at
  // MAX_ACTIVITIES). Seeds the shared couple Date Preferences after onboarding.
  const [favoriteActivities, setFavoriteActivities] = useState<string[]>(() => user?.favoriteActivities ?? []);
  const toggleActivity = (id: string) => setFavoriteActivities(p =>
    p.includes(id) ? p.filter(x => x !== id) : (p.length >= MAX_ACTIVITIES ? p : [...p, id]));



  // Photo
  const resizePhoto = async (uri: string) => {
    const r = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 300, height: 300 } }], { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    return `data:image/jpeg;base64,${r.base64}`;
  };
  const pickCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") { Alert.alert("Permission Needed", "Camera access is required."); return; }
    setPhotoLoading(true);
    try { const r = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1,1], quality: 1 }); if (!r.canceled) setProfilePhoto(await resizePhoto(r.assets[0].uri)); } catch {}
    setPhotoLoading(false);
  };
  const pickLibrary = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") { Alert.alert("Permission Needed", "Photo library access is required."); return; }
    setPhotoLoading(true);
    try { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images" as any, allowsEditing: true, aspect: [1,1], quality: 1 }); if (!r.canceled) setProfilePhoto(await resizePhoto(r.assets[0].uri)); } catch {}
    setPhotoLoading(false);
  };
  // Tapping an already-selected photo reuses this combined chooser (native
  // action sheet on iOS, equivalent dialog on Android) so replacing it is
  // one tap either way, without needing the two dedicated Camera/Photos
  // buttons to also handle the "already have a photo" case.
  const openPhotoPicker = () => {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ["Cancel", "Take Photo", "Choose from Library"], cancelButtonIndex: 0 },
        buttonIndex => {
          if (buttonIndex === 1) pickCamera();
          else if (buttonIndex === 2) pickLibrary();
        }
      );
    } else {
      Alert.alert("Add Photo", undefined, [
        { text: "Take Photo", onPress: pickCamera },
        { text: "Choose from Library", onPress: pickLibrary },
        { text: "Cancel", style: "cancel" },
      ]);
    }
  };

  const nameValid = name.trim().length > 0;

  // Array order doubles as selection order, so "oldest" is always index 0 —
  // picking a 4th silently bumps it rather than blocking the new pick.
  const toggleFocus = (l: string) => setFocusAreas(p => {
    if (p.includes(l)) return p.filter(x => x !== l);
    if (p.length >= FOCUS_MAX) return [...p.slice(1), l];
    return [...p, l];
  });

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const startDateISO = startDate
    ? `${startDate.getFullYear()}-${pad2(startDate.getMonth() + 1)}-${pad2(startDate.getDate())}`
    : undefined;

  const partnerWord = relType === "married" ? "spouse" : "partner";

  const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const startDateLabel = startDate
    ? `${MONTH_NAMES[startDate.getMonth()]} ${startDate.getDate()}, ${startDate.getFullYear()}`
    : null;

  const openAndroidDatePicker = () => {
    DateTimePickerAndroid.open({
      value: startDate ?? new Date(),
      mode: "date",
      display: "spinner",
      maximumDate: new Date(),
      onChange: (event: DateTimePickerEvent, date?: Date) => {
        if (event.type === "set" && date) setStartDate(date);
      },
    });
  };

  // Persists the finished profile. REQUIRES a real invite code — it must never
  // save inviteCode: "" (an empty code later reads as "no account"). Returns
  // false if no code is available so the caller can surface a recoverable error.
  // Awaits finishOnboarding, which writes onboardingComplete: true to the
  // authenticated account's Firestore doc and only resolves ok once that server
  // write lands. On failure it returns false WITHOUT completing locally, and the
  // caller stays on the final onboarding screen — we never route while the
  // server value could still be false/missing.
  const finish = async (startChoice: "create" | "enter" | undefined, code: string): Promise<boolean> => {
    if (!code) {
      if (__DEV__) console.warn("[OnboardingFinal] finish() aborted — no invite code (never persist empty)");
      return false;
    }
    setCompanionMode("companion");
    if (startChoice) setPairingStartChoice(startChoice);
    const res = await finishOnboarding({
      name:                    name.trim() || "You",
      inviteCode:              code,
      focusAreas:              [],
      relationshipType:        relType,
      faithPreference,
      profilePicture:          profilePhoto ?? undefined,
      appearanceTheme:         "usplus",
      appearanceMode:          "light",
      enableDailyCheckIn:      true,
      enablePushNotifications: true,
      priorities:              focusAreas,
      relationshipStartDate:   startDateISO,
      dailyTimeCommitmentMinutes: dailyMinutes ?? undefined,
      favoriteActivities:      favoriteActivities.length > 0 ? favoriteActivities : undefined,
    });
    if (!res.ok) {
      Alert.alert("Almost there", res.error ?? "We couldn't finish setting up your account. Please check your connection and try again.");
      return false;
    }
    return true;
  };

  // Returns a usable invite code, generating one on demand (with one retry) if
  // the background effect hasn't produced it yet. ensureAnonymousAuth() returns
  // the EXISTING session (Apple-authenticated or anonymous) — it never recreates
  // a new anonymous user or erases the Apple account. Returns null (never an
  // empty string) if generation genuinely fails, so the caller can retry/error.
  const ensureInviteCode = async (): Promise<string | null> => {
    if (inviteCode) return inviteCode;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await ensureAnonymousAuth();
        if (!auth.currentUser) continue;
        const code = await generateUniqueInviteCode();
        setInviteCode(code);
        return code;
      } catch (e: any) {
        if (__DEV__) console.log("[OnboardingFinal] invite-code attempt failed:", e?.code ?? e?.message ?? "unknown");
      }
    }
    return null;
  };

  // Shown when the invite code can't be generated — recoverable, does NOT
  // complete onboarding with invalid (empty) data.
  const showCodeError = () =>
    Alert.alert("Almost there", "We couldn't finish setting up your account. Please check your connection and try again.");

  // "Connect with Partner" — persist onboarding, then let AppShell mount the
  // pairing screen (onboardingComplete=true, pairingComplete=false). Never marks
  // pairing complete here.
  const handleConnect = async () => {
    if (finishing) return;
    if (__DEV__) console.log("[OnboardingFinal] connect pressed");
    setFinishing(true);
    try {
      const code = await ensureInviteCode();
      if (!code) { showCodeError(); return; }   // never finish with an empty code
      if (!(await finish("create", code))) return;   // finish() alerts on a failed server write; stay put
      if (__DEV__) console.log("[OnboardingFinal] opening pairing");
    } finally {
      setFinishing(false);
    }
  };

  // "Go to Home" — completes onboarding solo. Reuses the app's existing solo
  // join (completePairing(null, …, "solo")): onboardingComplete=true +
  // pairingComplete=true, which AppShell reacts to by mounting the tab
  // navigator. No router.back(), no anonymous recreation, no account erase.
  const handleGoHome = async () => {
    if (finishing) return;
    if (__DEV__) console.log("[OnboardingFinal] go home pressed");
    setFinishing(true);
    try {
      const code = await ensureInviteCode();
      if (!code) { showCodeError(); return; }   // never finish with an empty code
      if (__DEV__) console.log("[OnboardingFinal] marking onboarding complete");
      if (!(await finish(undefined, code))) return;   // finish() alerts on a failed server write; stay put
      if (__DEV__) console.log("[OnboardingFinal] onboarding state saved");
      completePairing(null, undefined, "solo");
      if (__DEV__) console.log("[OnboardingFinal] routing to home");
    } finally {
      setFinishing(false);
    }
  };

  // Derived
  const progressPct   = step / TOTAL_STEPS;
  const showNav       = step > 1;
  const showBottomBar = step >= 9 && step !== SAVE_PROGRESS_STEP && step !== TOTAL_STEPS;

  // Bottom button config
  const bottomLabel = (): string => "Continue";
  const bottomAction = (): (() => void) => goNext;
  const bottomDisabled = (): boolean => {
    if (step === 9)  return !dailyMinutes;
    if (step === 10) return !nameValid;
    if (step === 14) return focusAreas.length === 0;
    return false;
  };

  // ─── Embedded auth screens (from "Save your progress") ─────────────────────
  // Rendered as plain components, same reasoning as the authScreen state
  // declaration above. onBack returns to the "Save your progress" choice
  // screen instead of these screens' own default router.back() (which would
  // be a no-op here — there's no real navigator mounted to pop). onNavigate
  // switches between Create Account/Sign In in place, for the same reason —
  // without it, their internal "Sign In"/"Create Account" cross-links would
  // fall back to router.push, which no-ops here. Success is handled by the
  // hasRealAccount effect above, not by these screens directly.
  if (authScreen === "create-account") {
    return <CreateAccountScreen onBack={() => setAuthScreen(null)} onNavigate={setAuthScreen} />;
  }
  if (authScreen === "sign-in") {
    return <SignInScreen onBack={() => setAuthScreen(null)} onNavigate={setAuthScreen} />;
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>

      {/* ── Top navigation bar ────────────────────────────────────────────── */}
      {showNav && (
        <View style={[O.navBar, { paddingTop: insets.top + 8 }]}>
          <Pressable
            style={O.backArrow}
            onPress={goBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>

          <View style={O.navCenter}>
            <ProgressBar pct={progressPct} primary={colors.primary} track={colors.mutedForeground + "22"} />
          </View>
        </View>
      )}

      {/* ── Scrollable content ─────────────────────────────────────────────── */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          contentContainerStyle={[
            O.scroll,
            {
              paddingTop:    step === 1 ? insets.top + 16 : 28,
              paddingBottom: step <= 8 ? 0 : insets.bottom + 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[{ opacity: pageOp, transform: [{ translateX: pageTx }] }, (step <= 8 || step === 11) && { flex: 1 }]}>

            {/* ══════════════════════════════════════════════════════════════
                STEP 1 — Welcome (FINAL / approved — do not modify)
            ══════════════════════════════════════════════════════════════ */}
            {step === 1 && <OnboardingPageOne insets={insets} onNext={goNext} />}

            {/* ══════════════════════════════════════════════════════════════
                STEPS 2-8 — Emotional story
            ══════════════════════════════════════════════════════════════ */}
            {step === 2 && <OnboardingPageTwo insets={insets} onNext={goNext} />}
            {step === 3 && <OnboardingPageThree insets={insets} onNext={goNext} />}
            {step === 4 && <OnboardingPageFour insets={insets} onNext={goNext} />}
            {step === 5 && <OnboardingPageFive insets={insets} onNext={goNext} />}
            {step === 6 && <OnboardingPageSix insets={insets} onNext={goNext} />}
            {step === 7 && <OnboardingPageSeven insets={insets} onNext={goNext} />}
            {step === 8 && <OnboardingPageEight insets={insets} onNext={goNext} onSignIn={goToSignIn} />}

            {/* ══════════════════════════════════════════════════════════════
                STEP 9 — Daily commitment
            ══════════════════════════════════════════════════════════════ */}
            {step === 9 && (
              <View style={O.stepWrap}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>How much time will you invest in your relationship each day?</Text>
                  <Text style={[O.subtitle, { color: colors.mutedForeground }]}>
                    A few intentional minutes can strengthen a lifetime together.
                  </Text>
                </View>

                <View style={{ gap: 14, paddingTop: 8 }}>
                  {TIME_OPTIONS.map(opt => (
                    <TimeCommitmentCard
                      key={opt.minutes}
                      timeLabel={opt.timeLabel}
                      sub={opt.sub}
                      recommended={opt.recommended}
                      selected={dailyMinutes === opt.minutes}
                      onPress={() => setDailyMinutes(opt.minutes)}
                      gradient={colors.gradient}
                      primary={colors.primary}
                      foreground={colors.foreground}
                      mutedForeground={colors.mutedForeground}
                      card={colors.card}
                      border={colors.border + "60"}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* ══════════════════════════════════════════════════════════════
                STEP 10 — Name
            ══════════════════════════════════════════════════════════════ */}
            {step === 10 && (
              <View style={O.stepWrap}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>What's your first name?</Text>
                  <Text style={[O.subtitle, { color: colors.mutedForeground }]}>
                    This is how your {partnerWord} will see you.
                  </Text>
                  <Text style={{ fontSize: 12.5, color: colors.mutedForeground + "99", marginTop: 4 }}>
                    Nicknames are welcome.
                  </Text>
                </View>

                <View style={{ paddingTop: 4 }}>
                  <Animated.View
                    pointerEvents="none"
                    style={{ position: "absolute", top: -2, left: -2, right: -2, bottom: -2, borderRadius: NAME_INPUT_RADIUS + 2, opacity: nameFocusAnim }}
                  >
                    <LinearGradient colors={colors.gradient} style={{ flex: 1, borderRadius: NAME_INPUT_RADIUS + 2 }} />
                  </Animated.View>

                  <Animated.View
                    style={[
                      O.nameInputShadow,
                      { shadowOpacity: nameFocusAnim.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.12] }) },
                    ]}
                  >
                    <TextInput
                      style={[O.nameInput, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border + "60" }]}
                      placeholder="Enter your first name"
                      placeholderTextColor={colors.mutedForeground + "70"}
                      value={name}
                      onChangeText={t => setName(t.charAt(0).toUpperCase() + t.slice(1))}
                      onFocus={() => Animated.timing(nameFocusAnim, { toValue: 1, duration: 220, useNativeDriver: false }).start()}
                      onBlur={() => Animated.timing(nameFocusAnim, { toValue: 0, duration: 220, useNativeDriver: false }).start()}
                      autoFocus
                      autoCapitalize="words"
                      returnKeyType="done"
                      onSubmitEditing={() => name.trim() && goNext()}
                    />
                  </Animated.View>
                </View>
              </View>
            )}

            {/* ══════════════════════════════════════════════════════════════
                STEP 11 — Photo
            ══════════════════════════════════════════════════════════════ */}
            {step === 11 && (
              <View style={[O.stepWrap, { flex: 1 }]}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>Choose a profile picture</Text>
                </View>

                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 36 }}>
                  {/* Large rounded-square preview — plain subtle placeholder
                      until a photo exists, then a soft gradient glow ring +
                      fade-in image. No dashed border — just a quiet tinted
                      square with one hint, per the "instantly obvious,
                      nothing to read" redesign. */}
                  <View style={{ width: PHOTO_SIZE, height: PHOTO_SIZE }}>
                    <Animated.View
                      pointerEvents="none"
                      style={{
                        position: "absolute", top: -3, left: -3, right: -3, bottom: -3,
                        borderRadius: PHOTO_RADIUS + 3, opacity: photoGlowOp,
                      }}
                    >
                      <LinearGradient colors={colors.gradient} style={{ flex: 1, borderRadius: PHOTO_RADIUS + 3 }} />
                    </Animated.View>

                    <Pressable onPress={profilePhoto ? openPhotoPicker : pickLibrary} style={O.photoCardShadow}>
                      <View
                        style={[
                          O.photoCard,
                          {
                            backgroundColor: profilePhoto ? colors.card : colors.surface,
                            borderColor: colors.border + "60",
                            borderWidth: profilePhoto ? 0 : 1,
                          },
                        ]}
                      >
                        {profilePhoto ? (
                          <Animated.Image
                            source={{ uri: profilePhoto }}
                            style={{ width: "100%", height: "100%", opacity: photoFadeOp }}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={{ alignItems: "center", gap: 12 }}>
                            <Ionicons name="image-outline" size={40} color={colors.mutedForeground} />
                            <Text style={{ fontSize: 13.5, fontWeight: "500", color: colors.mutedForeground }}>Tap to add a photo</Text>
                          </View>
                        )}
                        {photoLoading && (
                          <View style={O.photoLoadingOverlay}><ActivityIndicator size="large" color="#fff" /></View>
                        )}
                      </View>
                    </Pressable>

                    <Animated.View
                      pointerEvents="none"
                      style={{
                        position: "absolute", top: -6, right: -6,
                        opacity: photoCheckOp, transform: [{ scale: photoCheckScale }],
                      }}
                    >
                      <View style={O.photoCheckBadge}>
                        <Ionicons name="checkmark" size={17} color="#fff" />
                      </View>
                    </Animated.View>
                  </View>

                  <View style={{ flexDirection: "row", justifyContent: "center", gap: 40 }}>
                    <PhotoActionButton
                      icon="images" accessibilityLabel="Choose from Photo Library" onPress={pickLibrary} disabled={photoLoading}
                      gradient={colors.gradient} surface={colors.surface}
                    />
                    <PhotoActionButton
                      icon="camera" accessibilityLabel="Take a Photo" onPress={pickCamera} disabled={photoLoading}
                      gradient={colors.gradient} surface={colors.surface}
                    />
                  </View>
                </View>
              </View>
            )}

            {/* ══════════════════════════════════════════════════════════════
                STEP 12 — Relationship Status
            ══════════════════════════════════════════════════════════════ */}
            {step === 12 && (
              <View style={O.stepWrap}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>Your relationship</Text>
                  <Text style={[O.subtitle, { color: colors.mutedForeground }]}>
                    This helps us personalize your experience throughout the app.
                  </Text>
                </View>

                <View style={{ gap: 16, paddingTop: 8 }}>
                  {REL_OPTIONS.map(opt => (
                    <SimpleSelectCard
                      key={opt.key}
                      title={opt.label}
                      subtitle={opt.desc}
                      selected={relType === opt.key}
                      onPress={() => setRelType(opt.key)}
                      gradient={colors.gradient}
                      foreground={colors.foreground}
                      mutedForeground={colors.mutedForeground}
                      card={colors.card}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* ══════════════════════════════════════════════════════════════
                STEP 13 — Start Date
            ══════════════════════════════════════════════════════════════ */}
            {step === 13 && (
              <View style={[O.stepWrap, { gap: 28 }]}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>When did your story begin?</Text>
                  <Text style={[O.subtitle, { color: colors.mutedForeground }]}>
                    We'll celebrate your anniversary, relationship milestones, and special memories together.
                  </Text>
                </View>

                <View style={[O.dateCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                  {Platform.OS === "ios" ? (
                    <DateTimePicker
                      value={startDate ?? new Date()}
                      mode="date"
                      display="spinner"
                      maximumDate={new Date()}
                      themeVariant="light"
                      textColor={colors.foreground}
                      onChange={(_, date) => date && setStartDate(date)}
                      style={{ width: "100%", height: 180 }}
                    />
                  ) : (
                    <Pressable onPress={openAndroidDatePicker} style={{ width: "100%", alignItems: "center", paddingVertical: 20 }}>
                      <View style={[O.dateIconCircle, { backgroundColor: colors.primary + "12" }]}>
                        <Ionicons name="calendar-outline" size={26} color={colors.primary} />
                      </View>
                      <Text style={{ fontSize: 20, fontWeight: "800", color: colors.foreground, marginTop: 14, letterSpacing: -0.3 }}>
                        {startDateLabel ?? "Select a date"}
                      </Text>
                      <Text style={{ fontSize: 13.5, fontWeight: "600", color: colors.primary, marginTop: 6 }}>
                        {startDateLabel ? "Tap to change" : "Tap to choose"}
                      </Text>
                    </Pressable>
                  )}
                </View>

                <View style={[O.dateInfoCard, { backgroundColor: colors.primary + "08" }]}>
                  <Text style={{ fontSize: 22 }}>🎉</Text>
                  <Text style={{ fontSize: 13.5, lineHeight: 19, color: colors.mutedForeground, flex: 1 }}>
                    We'll remind you about anniversaries, milestones, and meaningful moments throughout your relationship.
                  </Text>
                </View>
              </View>
            )}

            {/* ══════════════════════════════════════════════════════════════
                STEP 14 — Focus Areas
            ══════════════════════════════════════════════════════════════ */}
            {step === 14 && (
              <View style={O.stepWrap}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>What would you like to strengthen?</Text>
                  <Text style={[O.subtitle, { color: colors.mutedForeground }]}>
                    Choose up to 3 areas you'd like Us+ to help you grow.
                  </Text>
                </View>

                <View style={{ gap: 16, paddingTop: 8 }}>
                  {FOCUS_AREA_OPTIONS.map(opt => {
                    const storedValue = opt.value ?? opt.label;
                    return (
                      <SimpleSelectCard
                        key={opt.label}
                        title={opt.label}
                        selected={focusAreas.includes(storedValue)}
                        onPress={() => toggleFocus(storedValue)}
                        gradient={colors.gradient}
                        foreground={colors.foreground}
                        mutedForeground={colors.mutedForeground}
                        card={colors.card}
                      />
                    );
                  })}
                </View>
              </View>
            )}

            {/* ══════════════════════════════════════════════════════════════
                STEP 15 — Favorite Activities (frictionless: 5+ recommended,
                never required, always skippable). Seeds the shared couple Date
                Preferences so personalized date ideas work right after onboarding.
            ══════════════════════════════════════════════════════════════ */}
            {step === 15 && (
              <View style={O.stepWrap}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>What do you both enjoy doing?</Text>
                  <Text style={[O.subtitle, { color: colors.mutedForeground }]}>
                    Pick a few activities you enjoy. We'll use these to personalize your date ideas.
                  </Text>
                </View>

                <Text style={[O.actProgressText, { color: favoriteActivities.length >= 5 ? colors.primary : colors.mutedForeground }]}>
                  {favoriteActivities.length >= 5
                    ? `${favoriteActivities.length} selected — nicely personal`
                    : `${favoriteActivities.length} of 5 recommended`}
                </Text>

                <View style={O.actGrid}>
                  {ONBOARDING_ACTIVITY_IDS.map(id => {
                    const a = ACTIVITY_BY_ID[id];
                    if (!a) return null;
                    const on = favoriteActivities.includes(id);
                    return (
                      <Pressable
                        key={id}
                        onPress={() => toggleActivity(id)}
                        style={({ pressed }) => [
                          O.actChip,
                          {
                            backgroundColor: on ? colors.primary + "14" : colors.card,
                            borderColor:     on ? colors.primary : colors.border + "60",
                          },
                          pressed && { transform: [{ scale: 0.97 }] },
                        ]}
                      >
                        {on && <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={{ marginRight: 6 }} />}
                        <Text style={[O.actChipText, { color: on ? colors.primary : colors.foreground }]} numberOfLines={1}>
                          {a.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable onPress={goNext} hitSlop={8} style={O.actSkip}>
                  <Text style={[O.actSkipText, { color: colors.mutedForeground }]}>Skip for now</Text>
                </Pressable>
              </View>
            )}

            {/* ══════════════════════════════════════════════════════════════
                STEP 16 — Save Your Progress
            ══════════════════════════════════════════════════════════════ */}
            {step === SAVE_PROGRESS_STEP && !hasRealAccount && (
              <View style={O.stepWrap}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>Save your progress</Text>
                  <Text style={[O.subtitle, { color: colors.mutedForeground }]}>
                    Create an account to securely save your progress and access Us+ on any device.
                  </Text>
                </View>

                <View style={{ gap: 12 }}>
                  {/* Email is the only method actually wired to real
                      authentication today, so it's the one styled with the
                      Us+ gradient — the others are real, clean rounded
                      buttons but neutral until their providers exist. */}
                  <Pressable
                    style={O.primaryBtn}
                    onPress={guardedAuthPress(() => setAuthScreen("create-account"))}
                    accessibilityRole="button"
                    accessibilityLabel="Continue with email"
                  >
                    <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={O.primaryBtnGrad}>
                      <Ionicons name="mail-outline" size={18} color="#fff" />
                      <Text style={O.primaryBtnText}>Continue with email</Text>
                    </LinearGradient>
                  </Pressable>

                  {/* iOS/native-Apple-ecosystem only — hidden entirely on
                      Android and on any device isAvailableAsync reports as
                      unsupported (see the appleAvailable check above). Real
                      Sign in with Apple + Firebase linking, not a
                      placeholder — see lib/appleAuth.ts. */}
                  {appleAvailable && (
                    <Pressable
                      style={[O.authOptionBtn, { backgroundColor: colors.card, borderColor: colors.border }, appleLoading && { opacity: 0.7 }]}
                      onPress={handleAppleSignIn}
                      disabled={appleLoading}
                      accessibilityRole="button"
                      accessibilityLabel="Continue with Apple"
                    >
                      {appleLoading ? (
                        <ActivityIndicator size="small" color={colors.foreground} />
                      ) : (
                        <>
                          <Ionicons name="logo-apple" size={19} color={colors.foreground} />
                          <Text style={[O.authOptionBtnText, { color: colors.foreground }]}>Continue with Apple</Text>
                        </>
                      )}
                    </Pressable>
                  )}

                </View>

                <Pressable
                  style={{ alignItems: "center", paddingVertical: 6, minHeight: 44, justifyContent: "center" }}
                  onPress={goToSignIn}
                  accessibilityRole="button"
                  accessibilityLabel="Already have an account? Sign in"
                >
                  <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>
                    Already have an account?{" "}
                    <Text style={{ color: colors.primary, fontWeight: "700" }}>Sign in</Text>
                  </Text>
                </Pressable>

                <Text style={{ fontSize: 11.5, lineHeight: 17, textAlign: "center", color: colors.mutedForeground }}>
                  By continuing, you agree to our{" "}
                  <Text
                    style={{ color: colors.primary, fontWeight: "600" }}
                    onPress={() => Linking.openURL(LEGAL_URLS.terms).catch(() => {})}
                    accessibilityRole="button"
                    accessibilityLabel="Terms of Service"
                  >
                    Terms of Service
                  </Text>
                  {" "}and{" "}
                  <Text
                    style={{ color: colors.primary, fontWeight: "600" }}
                    onPress={() => Linking.openURL(LEGAL_URLS.privacy).catch(() => {})}
                    accessibilityRole="button"
                    accessibilityLabel="Privacy Policy"
                  >
                    Privacy Policy
                  </Text>
                  .
                </Text>
              </View>
            )}

            {/* ══════════════════════════════════════════════════════════════
                STEP 16 — Pair with partner
            ══════════════════════════════════════════════════════════════ */}
            {step === TOTAL_STEPS && (
              <View style={O.stepWrap}>
                <View style={O.stepHeader}>
                  <Text style={[O.title, { color: colors.foreground }]}>Connect with your Partner</Text>
                  <Text style={[O.subtitle, { color: colors.mutedForeground }]}>
                    Pairing is optional — you can always connect with your partner later.
                  </Text>
                </View>

                {pairingComplete && partner ? (
                  // Replaying onboarding on an account that's already
                  // paired (e.g. via the dev menu's "Reset Onboarding
                  // Only") — skip the create/enter-code flow entirely
                  // rather than risk generating a new code or disturbing
                  // the existing pairing, and just let them continue in.
                  <>
                    <View style={O.pairCardShadow}>
                      <View style={[O.pairCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
                        <View style={[O.pairCardIconWrap, { backgroundColor: colors.primary + "12" }]}>
                          <Ionicons name="checkmark-circle" size={19} color={colors.primary} />
                        </View>
                        <Text style={[O.pairCardTitle, { color: colors.foreground }]}>Already connected</Text>
                        <Text style={[O.pairCardSub, { color: colors.mutedForeground }]}>
                          You're paired with {partner.name}. No need to reconnect.
                        </Text>
                      </View>
                    </View>

                    <Pressable style={O.primaryBtn} onPress={markOnboardingComplete}>
                      <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={O.primaryBtnGrad}>
                        <Text style={O.primaryBtnText}>Continue</Text>
                        <Ionicons name="arrow-forward" size={16} color="#fff" />
                      </LinearGradient>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Pressable style={O.primaryBtn} onPress={handleConnect} disabled={finishing}>
                      <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={O.primaryBtnGrad}>
                        {finishing ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <>
                            <Text style={O.primaryBtnText}>Connect with Partner</Text>
                            <Ionicons name="arrow-forward" size={16} color="#fff" />
                          </>
                        )}
                      </LinearGradient>
                    </Pressable>

                    <Pressable
                      style={{ alignItems: "center", paddingVertical: 10 }}
                      onPress={handleGoHome}
                      disabled={finishing}
                    >
                      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>
                        Go to Home
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            )}

          </Animated.View>
        </ScrollView>

        {/* ── Fixed bottom button ──────────────────────────────────────────── */}
        {showBottomBar && (
          <View style={[O.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
            {step === 11 ? (
              // Photo is required now — no skip link, just the Continue
              // button, which stays disabled (and dimmed via continueEnableOp)
              // until a photo is selected.
              <Animated.View style={{ opacity: continueEnableOp }}>
                <Pressable style={O.primaryBtn} onPress={goNext} disabled={!profilePhoto}>
                  <LinearGradient colors={colors.gradient} start={{ x:0,y:0 }} end={{ x:1,y:0 }} style={O.primaryBtnGrad}>
                    <Text style={O.primaryBtnText}>Continue</Text>
                    <Ionicons name="arrow-forward" size={16} color="#fff" />
                  </LinearGradient>
                </Pressable>
              </Animated.View>
            ) : step === 13 ? (
              <View style={{ gap: 14 }}>
                <Pressable style={O.primaryBtn} onPress={goNext}>
                  <LinearGradient colors={colors.gradient} start={{ x:0,y:0 }} end={{ x:1,y:0 }} style={O.primaryBtnGrad}>
                    <Text style={O.primaryBtnText}>Continue</Text>
                    <Ionicons name="arrow-forward" size={16} color="#fff" />
                  </LinearGradient>
                </Pressable>
                <Pressable onPress={goNext} style={{ alignItems: "center", paddingVertical: 2 }}>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>Skip for now</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={[O.primaryBtn, { opacity: bottomDisabled() ? 0.4 : 1 }]}
                onPress={bottomAction()}
                disabled={bottomDisabled()}
              >
                <LinearGradient colors={colors.gradient} start={{ x:0,y:0 }} end={{ x:1,y:0 }} style={O.primaryBtnGrad}>
                  <Text style={O.primaryBtnText}>{bottomLabel()}</Text>
                  <Ionicons name="arrow-forward" size={16} color="#fff" />
                </LinearGradient>
              </Pressable>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const O = StyleSheet.create({
  // Layout
  navBar:        { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12, gap: 0 },
  backArrow:     { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navCenter:     { flex: 1, paddingHorizontal: 8 },
  scroll:        { paddingHorizontal: 24, flexGrow: 1 },
  stepWrap:      { gap: 20 },
  stepHeader:    { gap: 8 },

  // Step 15 — Favorite Activities grid (large, tappable, two-per-row cards)
  actProgressText: { fontSize: 13, fontWeight: "700", marginTop: -6 },
  actGrid:       { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  actChip:       { flexDirection: "row", alignItems: "center", justifyContent: "center", minWidth: "47%", flexGrow: 1, paddingVertical: 16, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1.5 },
  actChipText:   { fontSize: 15, fontWeight: "700" },
  actSkip:       { alignSelf: "center", paddingVertical: 6, paddingHorizontal: 16 },
  actSkipText:   { fontSize: 14, fontWeight: "600" },
  bottomBar:     { paddingHorizontal: 24, paddingTop: 12, backgroundColor: "transparent" },

  // Typography
  title:         { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle:      { fontSize: 15, fontWeight: "400", lineHeight: 22 },

  // Daily-commitment rows — shadow split from the clipped/tinted row body for
  // the same reason as the photo screen's card (overflow:hidden would
  // otherwise clip the shadow away on iOS).
  timeRowShadow: {
    borderRadius: TIME_CARD_RADIUS,
    shadowColor: "#1A1A1A", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 16, elevation: 3,
  },
  timeRow: {
    borderRadius: TIME_CARD_RADIUS, borderWidth: 1.5,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: TIME_CARD_PAD_V, paddingHorizontal: TIME_CARD_PAD_H,
  },
  // Subtle by design — small pill, soft weight, never louder than the row's
  // own gradient fill once selected.
  timeRowBadge: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3.5 },
  timeRowBadgeText: { fontSize: 10, fontWeight: "700", color: "#fff" },
  // Selected-state badge — a solid gradient pill would vanish against the
  // row's own gradient fill, so it inverts to a soft white pill instead.
  timeRowBadgeSelected: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3.5, backgroundColor: "rgba(255,255,255,0.9)" },
  timeRowBadgeSelectedText: { fontSize: 10, fontWeight: "700" },

  // Appearance (Light/Dark) cards
  appearanceCard:     { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 14, borderWidth: 1 },
  appearanceCardText: { fontSize: 14, flex: 1 },

  // Shared selection-card style (Focus Areas + Relationship Status) — shadow
  // split from the card body, same reason as every other card on this
  // screen (a view can't tint AND cast a visible iOS shadow at once).
  // No border on either state — white-vs-gradient fill is the only
  // selection signal, per the unified "no outlined selection states" rule.
  simpleCardShadow: {
    borderRadius: SELECT_CARD_RADIUS,
    shadowColor: "#1A1A1A", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.05, shadowRadius: 14, elevation: 2,
  },
  // Slightly deeper shadow when selected — "elevation" reads through the
  // shadow alone since the fill itself doesn't animate a border/outline.
  simpleCardShadowSelected: {
    shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 5,
  },
  simpleCard: {
    borderRadius: SELECT_CARD_RADIUS,
    paddingVertical: 20, paddingHorizontal: SELECT_CARD_PAD_H,
  },

  // Name input — shadow kept on a separate, non-clipped wrapper (same reason
  // as the photo/commitment cards: a view can't clip content and cast a
  // visible iOS shadow at the same time), though this field has no content
  // needing clipping — it's just consistent with how every other "premium
  // card" on this screen is built.
  nameInputShadow: {
    borderRadius: NAME_INPUT_RADIUS,
    shadowColor: "#1A1A1A", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.05, shadowRadius: 14, elevation: 3,
  },
  nameInput: { borderRadius: NAME_INPUT_RADIUS, borderWidth: 1.5, paddingVertical: 18, paddingHorizontal: 20, fontSize: 19, fontWeight: "600" },

  // Date
  dateCard:      { borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingVertical: 12, paddingHorizontal: 16, shadowColor: "#1A1A1A", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.06, shadowRadius: 24, elevation: 3 },
  dateIconCircle:{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  dateInfoCard:  { flexDirection: "row", alignItems: "flex-start", gap: 12, borderRadius: 16, padding: 16 },

  // Photo
  // Split shadow (outer, no overflow) from rounded clipping (inner, overflow
  // hidden) — a single View with both loses the shadow on iOS, since
  // overflow:hidden clips it away along with everything else.
  photoCardShadow: {
    flex: 1, borderRadius: PHOTO_RADIUS,
    shadowColor: "#1A1A1A", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 4,
  },
  photoCard: { flex: 1, borderRadius: PHOTO_RADIUS, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  photoLoadingOverlay: { position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center" },
  photoCheckBadge: {
    width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center",
    backgroundColor: "#22C55E", borderWidth: 2.5, borderColor: "#fff",
  },
  photoActionCircle: {
    width: 62, height: 62, borderRadius: 31, alignItems: "center", justifyContent: "center",
    shadowColor: "#1A1A1A", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 2,
  },
  photoActionIconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },

  // Buttons
  primaryBtn:    { borderRadius: 14, overflow: "hidden" },
  primaryBtnGrad:{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  primaryBtnText:{ fontSize: 16, fontWeight: "700", color: "#fff" },

  // Save Your Progress — clean rounded auth-method buttons (Apple),
  // same shape/weight as primaryBtn but neutral/bordered instead of
  // gradient-filled, and >=44px tall for touch target.
  authOptionBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    borderRadius: 14, borderWidth: 1.5, paddingVertical: 15, minHeight: 50,
  },
  authOptionBtnText: { fontSize: 16, fontWeight: "700" },

  // Pair screen cards — shadow split from the card body for the same reason
  // as every other card here (a view can't clip/tint AND cast a visible iOS
  // shadow at once). Both variants share this exact shell — the only
  // primary/secondary distinction is the small button at the bottom.
  pairCardShadow: {
    borderRadius: 22,
    shadowColor: "#1A1A1A", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.06, shadowRadius: 14, elevation: 3,
  },
  pairCard: { borderRadius: 22, borderWidth: 1.5, paddingVertical: 18, paddingHorizontal: 18 },
  pairCardIconWrap: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  pairCardTitle: { fontSize: 16.5, fontWeight: "800", letterSpacing: -0.3 },
  pairCardSub:   { fontSize: 13, lineHeight: 18, marginTop: 4, marginBottom: 14 },
  pairCardBtn:   { borderRadius: 13, height: 42, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pairCardBtnText: { fontSize: 14.5, fontWeight: "700" },
});

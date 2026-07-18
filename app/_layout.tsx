import React, { useState, useRef, useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator, Modal, Text, Pressable, StyleSheet, TextInput, Share, Animated, Image, Easing } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Colors } from "../constants/Colors";
import { UserProvider, useUser } from "../context/UserContext";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import { WeeklyRulesProvider } from "../context/WeeklyRulesContext";
import { CalendarProvider } from "../context/CalendarContext";
import { ChallengesProvider } from "../context/ChallengesContext";
import { WorkloadProvider } from "../context/WorkloadContext";
import { GoalsProvider, useGoals } from "../context/GoalsContext";
import { SavedMealsProvider } from "../context/SavedMealsContext";
import { SavedDatesProvider } from "../context/SavedDatesContext";
import { StreakProvider } from "../context/StreakContext";
import { NotificationsProvider, useNotifications } from "../context/NotificationsContext";
import { CheckInProvider } from "../context/CheckInContext";
import { PartnerNotesProvider } from "../context/PartnerNotesContext";
import { NudgesProvider } from "../context/NudgesContext";
import { RelationshipSnapshotProvider } from "../context/RelationshipSnapshotContext";
import { FitnessProvider } from "../context/FitnessContext";
import { ConnectionProvider } from "../context/ConnectionContext";
import { ENABLE_COMPANIONS } from "../constants/BetaFlags";
import { DevotionalProvider } from "../context/DevotionalContext";
import { InspirationProvider } from "../context/InspirationContext";
import { SavedInspirationsProvider } from "../context/SavedInspirationsContext";
import { CompanionProvider, useCompanion } from "../context/CompanionContext";
import { UsScoreProvider } from "../context/UsScoreContext";
import { PlannedDatesProvider } from "../context/PlannedDatesContext";
import { FamilyNightProvider } from "../context/FamilyNightContext";
import { GameSessionProvider } from "../context/GameSessionContext";
import { TestPartnerProvider } from "../context/TestPartnerContext";
import { Notifications } from "../lib/notificationService";
import { savePushToken } from "../lib/pairingService";
import { Ionicons } from "@expo/vector-icons";
import Onboarding from "./onboarding";
import PairingScreen from "./pairing-screen";
import CompanionSetupScreen from "./companion-setup";
import { generateNudges } from "../lib/accountabilityEngine";

const ACCT_KEY = "usplus_accountability_v1";

// Registers the device push token with Firebase so the partner can send cross-device notifications
function PushTokenRegistrar() {
  const { user, updateUser } = useUser();

  React.useEffect(() => {
    if (!user?.inviteCode) return;
    (async () => {
      try {
        const { status } = await Notifications.getPermissionsAsync() as any;
        if (status !== "granted") return;
        const result = await Notifications.getExpoPushTokenAsync().catch(() => null);
        if (!result?.data) return;
        const token = result.data as string;
        if (user.expoPushToken === token) return;
        updateUser({ expoPushToken: token });
        await savePushToken(user.inviteCode, token).catch(() => {});
      } catch {}
    })();
  }, [user?.inviteCode]);

  return null;
}

// Handles tapping a push notification — the only "acceptance" gesture for a
// Play Together game invite (type: "game_invite"). Deep-links straight into
// the shared game session; no in-app accept/decline screen anywhere.
function NotificationResponseHandler() {
  const router = useRouter();

  useEffect(() => {
    const handle = (data: Record<string, any> | undefined) => {
      if (!data) return;
      if (data.type === "game_invite" && data.sessionId) {
        router.push({ pathname: "/play-game-session", params: { sessionId: data.sessionId } } as any);
      }
    };

    // Cold start — app was closed and opened via the notification tap.
    Notifications.getLastNotificationResponseAsync?.().then((res: any) => {
      if (res?.notification?.request?.content?.data) handle(res.notification.request.content.data);
    }).catch(() => {});

    // Warm — app already running (foreground or background) when tapped.
    const sub = Notifications.addNotificationResponseReceivedListener((res: any) => {
      handle(res?.notification?.request?.content?.data);
    });
    return () => sub.remove();
  }, [router]);

  return null;
}

function AccountabilityChecker() {
  const { goals }           = useGoals();
  const { user }            = useUser();
  const { addNotification } = useNotifications();
  const hasChecked          = React.useRef(false);

  React.useEffect(() => {
    if (!user || goals.length === 0 || hasChecked.current) return;
    hasChecked.current = true;

    (async () => {
      let sent: Record<string, string> = {};
      try {
        const raw = await AsyncStorage.getItem(ACCT_KEY);
        if (raw) sent = JSON.parse(raw);
      } catch {}

      const nudges  = generateNudges(goals);
      const now     = Date.now();
      let changed   = false;

      for (const nudge of nudges) {
        const last = sent[nudge.goalId];
        if (last && now - new Date(last).getTime() < 86_400_000) continue; // once per 24 h
        addNotification({ type: nudge.type, title: nudge.title, body: nudge.body });
        sent[nudge.goalId] = new Date().toISOString();
        changed = true;
      }

      if (changed) AsyncStorage.setItem(ACCT_KEY, JSON.stringify(sent)).catch(() => {});
    })();
  }, [user, goals]);

  return null;
}

function PartnerUnpairedBanner() {
  const { partnerUnpairedUs, partnerWhoUnpairedName, clearPartnerUnpairedNotice } = useUser();
  const { colors } = useTheme();
  const router = useRouter();

  const partnerName = partnerWhoUnpairedName ?? "Your partner";

  const handlePairNew = () => {
    clearPartnerUnpairedNotice();
    router.push("/pairing-screen" as any);
  };

  return (
    <Modal visible={partnerUnpairedUs} transparent animationType="fade">
      <View style={bannerStyles.overlay}>
        <View style={[bannerStyles.sheet, { backgroundColor: colors.card }]}>
          <Text style={{ fontSize: 44, textAlign: "center" }}>💔</Text>
          <Text style={[bannerStyles.title, { color: colors.foreground }]}>
            {partnerName} ended the connection.
          </Text>
          <Text style={[bannerStyles.body, { color: colors.mutedForeground }]}>
            You've been switched to solo mode. You can pair with someone new anytime.
          </Text>
          <Pressable style={bannerStyles.btn} onPress={clearPartnerUnpairedNotice}>
            <Text style={bannerStyles.btnText}>Continue</Text>
          </Pressable>
          <Pressable style={[bannerStyles.secondaryBtn, { borderColor: colors.border + "60" }]} onPress={handlePairNew}>
            <Text style={[bannerStyles.secondaryBtnText, { color: colors.primary }]}>Pair with someone else</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const bannerStyles = StyleSheet.create({
  overlay:         { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet:           { borderRadius: 28, padding: 28, marginHorizontal: 28, gap: 12, alignItems: "center", width: "90%" as any },
  title:           { fontSize: 20, fontWeight: "800", textAlign: "center", letterSpacing: -0.3 },
  body:            { fontSize: 14, textAlign: "center", lineHeight: 22 },
  btn:             { backgroundColor: "#F0427A", borderRadius: 14, paddingVertical: 15, paddingHorizontal: 40, width: "100%", alignItems: "center", marginTop: 4 },
  btnText:         { color: "#fff", fontSize: 15, fontWeight: "700" },
  secondaryBtn:    { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 40, width: "100%", alignItems: "center", borderWidth: 1 },
  secondaryBtnText:{ fontSize: 14, fontWeight: "600" },
});

function NeverPairedPrompt() {
  const { showPairingPrompt, dismissPairingPrompt, user, pairWithPartner } = useUser();
  const { colors } = useTheme();
  const [code,    setCode]    = useState("");
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");
  const [success, setSuccess] = useState<string | null>(null);

  const handleCode = async (digits: string) => {
    if (digits.length !== 4 || loading || success) return;
    setLoading(true);
    setError("");
    const result = await pairWithPartner(digits);
    setLoading(false);
    if (result.success) {
      setSuccess(result.partner.name);
      setTimeout(() => dismissPairingPrompt(), 1800);
    } else {
      setError(result.error);
    }
  };

  const handleShare = () => {
    if (!user?.inviteCode) return;
    Share.share({ message: `Join me on Us+! Use my invite code ${user.inviteCode} to pair with me.` });
  };

  return (
    <Modal
      visible={showPairingPrompt}
      transparent
      animationType="fade"
      onRequestClose={dismissPairingPrompt}
    >
      <View style={nppStyles.overlay}>
        <View style={[nppStyles.sheet, { backgroundColor: colors.card }]}>
          <Text style={{ fontSize: 40, textAlign: "center" }}>❤️</Text>
          <Text style={[nppStyles.title, { color: colors.foreground }]}>Pair With Your Partner</Text>
          <Text style={[nppStyles.body, { color: colors.mutedForeground }]}>
            Us+ works best when both of you are connected.
          </Text>

          {success ? (
            <View style={nppStyles.successBox}>
              <Text style={nppStyles.successText}>Connected with {success}! ❤️</Text>
              <Text style={{ fontSize: 12, color: "#22C55E80", textAlign: "center", marginTop: 4 }}>
                Taking you in…
              </Text>
            </View>
          ) : (
            <>
              <TextInput
                style={[nppStyles.codeInput, {
                  backgroundColor: colors.background,
                  color: colors.foreground,
                  borderColor: error ? "#EF444460" : colors.border + "50",
                }]}
                placeholder="Partner's 4-digit code"
                placeholderTextColor={colors.mutedForeground + "80"}
                value={code}
                onChangeText={t => {
                  const d = t.replace(/\D/g, "").slice(0, 4);
                  setCode(d);
                  setError("");
                  if (d.length === 4) handleCode(d);
                }}
                keyboardType="number-pad"
                maxLength={4}
                editable={!loading}
                textAlign="center"
              />
              {loading && (
                <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: -4 }} />
              )}
              {!!error && <Text style={nppStyles.errorText}>{error}</Text>}

              <Pressable
                style={[nppStyles.shareBtn, { backgroundColor: colors.primary }]}
                onPress={handleShare}
              >
                <Ionicons name="share-outline" size={16} color="#fff" />
                <Text style={nppStyles.shareBtnText}>Share My Code</Text>
              </Pressable>
            </>
          )}

          {!success && (
            <Pressable onPress={dismissPairingPrompt} style={{ marginTop: 4 }}>
              <Text style={[nppStyles.skip, { color: colors.mutedForeground }]}>
                Remind Me Later
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const nppStyles = StyleSheet.create({
  overlay:     { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet:       { borderRadius: 28, padding: 28, marginHorizontal: 28, gap: 14, alignItems: "center", width: "90%" as any },
  title:       { fontSize: 22, fontWeight: "800", textAlign: "center" },
  body:        { fontSize: 14, textAlign: "center", lineHeight: 22 },
  codeInput:   { width: "100%", borderRadius: 14, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 16, fontSize: 24, fontWeight: "800", letterSpacing: 12, textAlign: "center" },
  successBox:  { backgroundColor: "#22C55E15", borderRadius: 14, paddingVertical: 18, paddingHorizontal: 24, alignItems: "center", width: "100%" },
  successText: { fontSize: 16, fontWeight: "800", color: "#22C55E", textAlign: "center" },
  errorText:   { fontSize: 12, color: "#EF4444", textAlign: "center", marginTop: -8 },
  shareBtn:    { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 32, width: "100%" },
  shareBtnText:{ color: "#fff", fontSize: 15, fontWeight: "700" },
  skip:        { fontSize: 13, fontWeight: "500" },
});

// ── Splash screen ─────────────────────────────────────────────────────────────
// Brief logo flash (300-500ms), not a hold screen: fades in over 150ms, then
// waits only for whichever is longer of a 300ms floor (so it never reads as
// a flicker) or real app-data readiness (`ready`, typically already true
// well before the floor elapses), then fades out over 150ms and hands off.
// No artificial delay beyond that floor — this is the one and only gate
// before Home; everything past it renders immediately with its own
// skeleton/fade-in states instead of a second "loading" screen.
function SplashScreen({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const [floorElapsed, setFloorElapsed] = useState(false);

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    const t = setTimeout(() => setFloorElapsed(true), 300);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (floorElapsed && ready) {
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => onDone());
    }
  }, [floorElapsed, ready]);

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
      <Animated.Image
        source={require("../assets/logo.png")}
        style={{ width: 180, height: 180, opacity }}
        resizeMode="contain"
      />
    </View>
  );
}

// ── Onboarding → next-screen transition ──────────────────────────────────────
// Bridges the white onboarding wizard's final screen into whatever's next
// (PairingScreen or Home): a calm, premium "we're setting things up" moment —
// solid black, the Us+ logo, a short checklist connected by a vertical line,
// a thick pink→purple progress bar, and a "Start journey" button that only
// appears — and only becomes tappable — once the whole sequence has actually
// finished playing. The destination mounts silently behind this overlay;
// dismissal is user-driven (onDone() fires when the button is tapped)
// rather than a fixed timeout.
const SETUP_ITEMS = [
  "Tailoring Us+ to fit your relationship.",
  "Building a space for connection and accountability.",
  "Finding ideas and experiences you'll both love.",
  "Preparing simple rituals to help you grow together.",
];
// Per-item "active" duration — how long each step sits with its label lit
// and spinner showing before becoming a checkmark, long enough to actually
// read each line rather than racing through them. Sums to 5.6s; together
// with SETUP_READY_HOLD_MS below the whole checklist plays out over ~6.2s.
const SETUP_STEP_DURATIONS = [1300, 1400, 1400, 1500]; // ms
// ms for the spinner→checkmark crossfade — timed to land in the *tail* of
// each step's own duration above (not appended after it), so consecutive
// steps never feel like they're rushing into one another.
const SETUP_STEP_TRANSITION_MS = 380;
const SETUP_READY_HOLD_MS = 600; // ms pause after the last checkmark before the button appears

function OnboardingTransitionOverlay({ visible, onDone }: { visible: boolean; onDone: () => void }) {
  const [mounted, setMounted] = useState(false);
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const bgProgress    = useRef(new Animated.Value(0)).current; // 0 = white, 1 = black
  const logoOpacity   = useRef(new Animated.Value(0)).current;
  const logoScale     = useRef(new Animated.Value(0.95)).current;
  const titleOpacity  = useRef(new Animated.Value(0)).current;
  const setupOpacity  = useRef(new Animated.Value(0)).current;
  const progress      = useRef(new Animated.Value(0)).current;
  // Per-item lifecycle value: 0 = pending (dimmed), 0.5 = active (spinner,
  // brighter text), 1 = done (checkmark, full-white text, line filled to
  // the next step). Driving text/spinner/checkmark/line off one value per
  // item keeps all four in lockstep instead of popping independently.
  const stepAnim = useRef(SETUP_ITEMS.map(() => new Animated.Value(0))).current;
  const [stepIndex, setStepIndex]     = useState(0); // how many items are done
  const [setupDone, setSetupDone]     = useState(false);
  const [buttonVisible, setButtonVisible] = useState(false);
  const [buttonReady, setButtonReady]     = useState(false);
  const btnOpacity     = useRef(new Animated.Value(0)).current;
  const btnTranslateY  = useRef(new Animated.Value(16)).current;
  const btnScale       = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;

    setMounted(true);
    setStepIndex(0);
    setSetupDone(false);
    setButtonVisible(false);
    setButtonReady(false);
    overlayOpacity.setValue(1);
    bgProgress.setValue(0);
    logoOpacity.setValue(0);
    logoScale.setValue(0.95);
    titleOpacity.setValue(0);
    setupOpacity.setValue(0);
    progress.setValue(0);
    stepAnim.forEach(v => v.setValue(0));
    btnOpacity.setValue(0);
    btnTranslateY.setValue(16);
    btnScale.setValue(0.95);

    // White → solid black, ease-in-out — the emotional hinge of the screen.
    Animated.timing(bgProgress, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: false }).start();

    const runSetupTimeline = async () => {
      // Progress bar crawls gradually toward each step's 25% mark across
      // that step's *entire* active duration (started the moment the step
      // activates, not just tacked onto the end) — it visibly moves the
      // whole time a step is being read, and lands on the mark at the same
      // instant that step's checkmark finishes appearing.
      for (let i = 0; i < SETUP_ITEMS.length; i++) {
        if (cancelled) return;
        const stepDuration = SETUP_STEP_DURATIONS[i];

        // Item i becomes active — spinner fades in, text brightens off the
        // dim floor. Flips `reached` for this item so its dot becomes a
        // spinner right as this animation starts.
        setStepIndex(i);
        Animated.timing(stepAnim[i], { toValue: 0.5, duration: 260, easing: Easing.inOut(Easing.ease), useNativeDriver: false }).start();
        Animated.timing(progress, { toValue: (i + 1) / SETUP_ITEMS.length, duration: stepDuration, easing: Easing.inOut(Easing.ease), useNativeDriver: false }).start();

        // Hold so the label is actually readable, reserving only the final
        // stretch of this window for the checkmark crossfade below — by the
        // time the next step activates, this one has already fully settled.
        await new Promise(r => setTimeout(r, stepDuration - SETUP_STEP_TRANSITION_MS));
        if (cancelled) return;

        // Item i completes — spinner fades into the checkmark, text finishes
        // brightening to full white, and the connector line fills downward.
        Animated.timing(stepAnim[i], { toValue: 1, duration: SETUP_STEP_TRANSITION_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: false }).start();
        try {
          const H = require("expo-haptics");
          H.impactAsync(H.ImpactFeedbackStyle.Light).catch(() => {});
        } catch {}
        await new Promise(r => setTimeout(r, SETUP_STEP_TRANSITION_MS));
      }
      if (cancelled) return;
      setStepIndex(SETUP_ITEMS.length);
      setSetupDone(true);

      // Brief pause so the user actually registers "it's done" before the CTA appears.
      await new Promise(r => setTimeout(r, SETUP_READY_HOLD_MS));
      if (cancelled) return;

      setButtonVisible(true);
      Animated.parallel([
        Animated.timing(btnOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.spring(btnTranslateY, { toValue: 0, friction: 8, tension: 100, useNativeDriver: true }),
        Animated.spring(btnScale, { toValue: 1, friction: 8, tension: 100, useNativeDriver: true }),
      ]).start(() => { if (!cancelled) setButtonReady(true); });
    };

    Animated.sequence([
      Animated.delay(120),
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 420, useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }),
      ]),
      Animated.delay(80),
      Animated.timing(titleOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(200),
      Animated.timing(setupOpacity, { toValue: 1, duration: 320, useNativeDriver: true }),
    ]).start(() => { if (!cancelled) runSetupTimeline(); });

    return () => { cancelled = true; };
  }, [visible]);

  const handleStart = () => {
    if (!buttonReady) return;
    Animated.timing(overlayOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
      setMounted(false);
      onDone();
    });
  };

  if (!mounted) return null;

  const bgColor = bgProgress.interpolate({ inputRange: [0, 1], outputRange: ["#FFFFFF", "#000000"] });

  return (
    <Animated.View
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: overlayOpacity, zIndex: 9999 }}
    >
      <Animated.View style={{ flex: 1, backgroundColor: bgColor, paddingHorizontal: 32 }}>
        {/* Small top spacer + a bigger one below the title — keeps the logo
            in the upper half with generous negative space, rather than
            dead-center, and pushes the setup block toward the lower half. */}
        <View style={{ flex: 0.8 }} />

        <Animated.Image
          source={require("../assets/logo.png")}
          resizeMode="contain"
          style={{ width: 140, height: 140, alignSelf: "center", opacity: logoOpacity, transform: [{ scale: logoScale }] }}
        />

        <Animated.Text
          style={{ marginTop: 24, fontSize: 22, fontWeight: "700", color: "#FFFFFF", textAlign: "center", letterSpacing: -0.3, opacity: titleOpacity }}
        >
          Preparing your journey
        </Animated.Text>

        <View style={{ flex: 1.3 }} />

        <Animated.View style={{ opacity: setupOpacity, width: "100%" }}>
          {/* Thick pink → purple progress bar */}
          <View style={{ width: "100%", height: 9, borderRadius: 4.5, backgroundColor: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
            <Animated.View style={{ height: "100%", width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }}>
              <LinearGradient
                colors={["#FF4FA3", "#8B5CF6"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{ flex: 1, borderRadius: 4.5 }}
              />
            </Animated.View>
          </View>

          {/* Checklist — every step visible from the start (the plan up
              front), connected by a thin pink→purple gradient line. Each
              item's indicator, text brightness, and connector segment are
              all driven off the same `stepAnim[i]` value so the spinner's
              fade into a plain checkmark, the text brightening, and the
              line filling downward all read as one motion instead of three
              separate pops. No circular badges — just a standalone
              checkmark glyph in the Us+ pink accent. */}
          <View style={{ marginTop: 28 }}>
            {SETUP_ITEMS.map((label, i) => {
              const reached = i <= stepIndex; // has this item been activated yet?
              const isLast  = i === SETUP_ITEMS.length - 1;
              return (
                <View key={label} style={{ flexDirection: "row" }}>
                  <View style={{ width: 24, alignItems: "center" }}>
                    {reached ? (
                      <View style={{ width: 20, height: 20, alignItems: "center", justifyContent: "center" }}>
                        <Animated.View
                          style={{
                            position: "absolute",
                            opacity: stepAnim[i].interpolate({ inputRange: [0, 0.35, 0.5, 1], outputRange: [0, 1, 1, 0], extrapolate: "clamp" }),
                          }}
                        >
                          <ActivityIndicator size="small" color="rgba(255,255,255,0.85)" />
                        </Animated.View>
                        <Animated.View
                          style={{
                            position: "absolute",
                            opacity: stepAnim[i].interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: "clamp" }),
                            transform: [{ scale: stepAnim[i].interpolate({ inputRange: [0.5, 1], outputRange: [0.6, 1], extrapolate: "clamp" }) }],
                          }}
                        >
                          <Ionicons name="checkmark" size={18} color="#FF4FA3" />
                        </Animated.View>
                      </View>
                    ) : (
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.18)" }} />
                    )}
                    {!isLast && (
                      <View style={{ width: 1.5, flex: 1, minHeight: 20, marginTop: 4, borderRadius: 1, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.12)" }}>
                        <Animated.View
                          style={{
                            position: "absolute", top: 0, left: 0, right: 0,
                            height: stepAnim[i].interpolate({ inputRange: [0, 0.5, 1], outputRange: ["0%", "0%", "100%"], extrapolate: "clamp" }),
                          }}
                        >
                          <LinearGradient
                            colors={["#FF4FA3", "#8B5CF6"]}
                            start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
                            style={{ flex: 1 }}
                          />
                        </Animated.View>
                      </View>
                    )}
                  </View>
                  <Animated.Text
                    style={{
                      flex: 1, marginLeft: 12, marginBottom: 20,
                      fontSize: 15, fontWeight: "500", lineHeight: 20,
                      color: "#FFFFFF",
                      opacity: stepAnim[i].interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 0.75, 1], extrapolate: "clamp" }),
                    }}
                  >
                    {label}
                  </Animated.Text>
                </View>
              );
            })}
          </View>
        </Animated.View>

        <View style={{ flex: 1 }} />

        {/* "Start journey" — does not exist until setup has actually
            finished; only becomes tappable once its own entrance animation
            completes (buttonReady), never immediately on appearing. */}
        {buttonVisible && (
          <Animated.View style={{ opacity: btnOpacity, transform: [{ translateY: btnTranslateY }, { scale: btnScale }], marginBottom: 16 }}>
            <Pressable onPress={handleStart} disabled={!buttonReady}>
              <LinearGradient
                colors={["#FF4FA3", "#8B5CF6"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{ paddingVertical: 18, borderRadius: 16, alignItems: "center" }}
              >
                <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>Start journey</Text>
              </LinearGradient>
            </Pressable>
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

function AppShell() {
  const {
    onboardingComplete, pairingComplete, mode: coupleMode, isLoaded,
    onboardingProgress, user, partner, coupleId,
    incomingPartnerCelebration,
  } = useUser();
  const { mode: companionMode, isLoaded: companionLoaded, journeyStarted, ceremonyPhase } = useCompanion();

  const [splashDone, setSplashDone] = useState(false);
  const contentFade = useRef(new Animated.Value(0)).current;

  // Onboarding → next-screen transition — shown once, the moment onboarding
  // first completes, so the wizard's final screen doesn't cut straight to
  // whatever's next (PairingScreen or Home). Gated on a baseline recorded the
  // first time `isLoaded` is true (not on mount), so a returning already-
  // onboarded user's persisted `onboardingComplete: true` is never mistaken
  // for a live false→true transition — this only fires for a genuine,
  // in-session completion. Dismissal is user-driven now (the overlay itself
  // calls onDone() once "Start journey" is tapped) rather than a blind
  // timeout — the destination has been mounting silently behind it this
  // whole time either way.
  const [onboardingTransition, setOnboardingTransition] = useState(false);
  const onboardingBaselineSetRef = useRef(false);
  const onboardingWasCompleteRef = useRef(true);
  useEffect(() => {
    if (!isLoaded) return;
    if (!onboardingBaselineSetRef.current) {
      onboardingBaselineSetRef.current = true;
      onboardingWasCompleteRef.current = onboardingComplete;
      return;
    }
    if (onboardingComplete && !onboardingWasCompleteRef.current) {
      setOnboardingTransition(true);
    }
    onboardingWasCompleteRef.current = onboardingComplete;
  }, [isLoaded, onboardingComplete]);

  // Splash plays first and waits internally for `isLoaded` before fading out,
  // so there is no separate blank/white gate after it — the moment splash
  // hands off, real data is already loaded and Home fades directly in.
  if (!splashDone) {
    return (
      <SplashScreen
        ready={isLoaded}
        onDone={() => {
          setSplashDone(true);
          Animated.timing(contentFade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        }}
      />
    );
  }

  // ── Granular onboarding step gating ──────────────────────────────────────────
  const {
    hasSeenWelcome, relationshipModeComplete, themeComplete, faithComplete,
    profileIntroComplete, nameComplete, profilePhotoComplete,
    relationshipStatusComplete, relationshipStartDateComplete, growthAreasComplete,
  } = onboardingProgress;

  // NOTE: allOnboardingStepsDone (derived from the granular per-step flags) is kept
  // only for diagnostic logging below. It must NOT gate routing: growthAreasComplete
  // (step 10) flips true one step before the wizard reaches step 12, where the
  // invite code is generated and finishOnboarding() actually runs. Gating on it
  // caused AppShell to swap to PairingScreen before the user (and their invite
  // code) ever existed in context — the root cause of the invite-code bug.
  const allOnboardingStepsDone =
    hasSeenWelcome &&
    relationshipModeComplete &&
    themeComplete &&
    faithComplete &&
    profileIntroComplete &&
    nameComplete &&
    profilePhotoComplete &&
    relationshipStatusComplete &&
    relationshipStartDateComplete &&
    growthAreasComplete;

  const destination = !onboardingComplete ? "Onboarding"
    : (!pairingComplete || !!incomingPartnerCelebration) ? "PairingScreen"
    : "Home";

  console.log("[AppShell] Routing →", destination, {
    userId:                     user?.inviteCode ?? null,
    isPaired:                   !!partner,
    coupleId,
    onboardingComplete,
    pairingComplete,
    incomingPartnerCelebration: !!incomingPartnerCelebration,
    allOnboardingStepsDone,
    completedSteps: {
      hasSeenWelcome, relationshipModeComplete, themeComplete, faithComplete,
      profileIntroComplete, nameComplete, profilePhotoComplete,
      relationshipStatusComplete, relationshipStartDateComplete, growthAreasComplete,
    },
  });

  // 1. Onboarding wizard not yet finished (finishOnboarding() not yet called) → wizard
  // 2. Pairing incomplete, OR an incoming partner just paired with us from the other device
  //    (incomingPartnerCelebration is set by the Firestore listener in UserContext).
  //    Both cases show PairingScreen so "You're Connected!" plays on BOTH phones.
  // 3. Post-pairing companion setup — gated by beta flag
  // 4. Both complete → main app
  //
  // Built as a single `mainContent` value (rather than returning early from
  // each branch) so OnboardingTransitionOverlay below can always render on
  // top of whichever branch is active — it needs to cover the exact moment
  // onboarding flips to PairingScreen, which an early return would prevent.
  let mainContent: React.ReactNode;

  if (!onboardingComplete) {
    mainContent = <Onboarding />;
  } else if (!pairingComplete || !!incomingPartnerCelebration) {
    mainContent = <PairingScreen />;
  } else if (
    ENABLE_COMPANIONS &&
    coupleMode === "paired" &&
    companionMode === "companion" &&
    companionLoaded &&
    !journeyStarted &&
    ceremonyPhase === null
  ) {
    console.log("[AppShell] Showing CompanionSetupScreen — coupleMode:", coupleMode, "companionMode:", companionMode, "journeyStarted:", journeyStarted, "ceremonyPhase:", ceremonyPhase);
    mainContent = <CompanionSetupScreen />;
  } else {
    // Stack at root means sub-screens pushed from tabs (memories, plans, calendar, etc.)
    // become real stack screens above the tabs — router.back() returns to the originating tab.
    mainContent = (
      <>
        <Stack screenOptions={{ headerShown: false }} />
        <AccountabilityChecker />
        <PartnerUnpairedBanner />
        <NeverPairedPrompt />
        <NotificationResponseHandler />
      </>
    );
  }

  return (
    <>
      <Animated.View style={{ flex: 1, opacity: contentFade }}>
        {mainContent}
      </Animated.View>
      <OnboardingTransitionOverlay visible={onboardingTransition} onDone={() => setOnboardingTransition(false)} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <WeeklyRulesProvider>
            <UserProvider>
              <TestPartnerProvider>
              <CalendarProvider>
              <GoalsProvider>
              <SavedMealsProvider>
              <SavedDatesProvider>
              <WorkloadProvider>
              <ChallengesProvider>
              <StreakProvider>
                <NotificationsProvider>
                  <CheckInProvider>
                  <PartnerNotesProvider>
                  <NudgesProvider>
                  <RelationshipSnapshotProvider>
              <FitnessProvider>
              <ConnectionProvider>
              <CompanionProvider>
              <DevotionalProvider>
              <InspirationProvider>
              <SavedInspirationsProvider>
              <UsScoreProvider>
              <PlannedDatesProvider>
              <FamilyNightProvider>
              <GameSessionProvider>
                  <StatusBar style="auto" />
                  <AppShell />
                  <PushTokenRegistrar />
              </GameSessionProvider>
              </FamilyNightProvider>
              </PlannedDatesProvider>
              </UsScoreProvider>
              </SavedInspirationsProvider>
              </InspirationProvider>
              </DevotionalProvider>
              </CompanionProvider>
              </ConnectionProvider>
              </FitnessProvider>
                  </RelationshipSnapshotProvider>
                  </NudgesProvider>
                  </PartnerNotesProvider>
                  </CheckInProvider>
                </NotificationsProvider>
              </StreakProvider>
              </ChallengesProvider>
              </WorkloadProvider>
              </SavedDatesProvider>
              </SavedMealsProvider>
              </GoalsProvider>
              </CalendarProvider>
              </TestPartnerProvider>
            </UserProvider>
          </WeeklyRulesProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

import React, { useState, useEffect, useRef } from "react";
import {
  View, Text, Pressable, TextInput, ScrollView, StyleSheet,
  Share, KeyboardAvoidingView, Platform, ActivityIndicator, Modal,
  Animated, Image, useWindowDimensions, Easing, Alert, Keyboard,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useUser, PartnerProfile } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useTestPartner } from "../context/TestPartnerContext";
import { PairingService } from "../lib/pairingService";
const { updateUserPriorities, uploadProfilePhoto, updateUserPhotoUrl, generateInviteCode, registerUser } = PairingService;

// Beta feature flag — set true to re-enable solo mode in a future release
const ENABLE_SOLO_MODE = false;

// ── Priority options (Areas We Want to Improve) ────────────────────────────────
const PRIORITY_OPTIONS = [
  { label: "Communication",        icon: "chatbubble-outline"       as const, color: "#F0427A" },
  { label: "Faith & Spirituality", icon: "book-outline"             as const, color: "#8B5CF6" },
  { label: "Date Nights",          icon: "heart-outline"            as const, color: "#EC4899" },
  { label: "Habits & Routines",    icon: "repeat-outline"           as const, color: "#06B6D4" },
  { label: "Accountability",       icon: "shield-checkmark-outline" as const, color: "#22C55E" },
  { label: "Finances",             icon: "wallet-outline"           as const, color: "#10B981" },
  { label: "Fitness Together",     icon: "barbell-outline"          as const, color: "#F97316" },
  { label: "Household Balance",    icon: "home-outline"             as const, color: "#F59E0B" },
  { label: "Parenting",            icon: "people-outline"           as const, color: "#3B82F6" },
  { label: "Mental Wellness",      icon: "leaf-outline"             as const, color: "#10B981" },
];

type Choice = "none" | "create" | "enter" | "waiting" | "celebration";

// Personalization checklist shown while real setup (Firestore writes, etc.)
// runs in the background — see PairingCelebration's timeline below.
const SETUP_CHECKLIST = [
  "Creating your shared relationship space",
  "Syncing both profiles",
  "Personalizing your daily experience",
  "Preparing your first challenges & conversations",
];
const CHECKLIST_ITEM_DURATION = 700; // ms each item stays "active" before its checkmark
const CHECKLIST_ITEM_GAP      = 120; // ms pause before the next item reveals
const READY_HOLD_MS           = 500; // ms to hold "Your relationship is ready." before navigating


// ── Full-screen pairing celebration ───────────────────────────────────────────
function PairingCelebration({
  partnerName,
  partnerPhoto,
  myName,
  myPhoto,
  onStartInit,
  onFinish,
}: {
  partnerName:   string;
  partnerPhoto?: string | null;
  myName?:       string | null;
  myPhoto?:      string | null;
  /** Kicks off the real completePairing() write and returns its promise —
   *  called immediately so real setup runs in parallel with the animation,
   *  not after it. */
  onStartInit: () => Promise<void>;
  /** Routing/cleanup side effects (clearIncomingPartnerCelebration, any
   *  explicit navigation) — called exactly once, after both the animation
   *  floor and onStartInit's promise have resolved. */
  onFinish: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const CONF_COUNT  = 30;
  const FLOAT_COUNT = 10;

  // ── Static particle data (random, computed once per mount) ─────────────────
  const confData = useRef(
    Array.from({ length: CONF_COUNT }, (_, i) => ({
      xFrac:  Math.random(),
      color:  ["#F0427A","#8B5CF6","#F59E0B","#22C55E","#06B6D4","#EC4899","#F97316","#3B82F6"][i % 8],
      w:      6 + Math.random() * 8,
      isRect: Math.random() > 0.5,
      driftX: (Math.random() - 0.5) * 90,
      endRot: (Math.random() - 0.5) * 720,
      delay:  Math.random() * 500,
      dur:    2000 + Math.random() * 1300,
    }))
  ).current;

  const floatData = useRef(
    Array.from({ length: FLOAT_COUNT }, (_, i) => ({
      xFrac:  0.1 + Math.random() * 0.8,
      yFrac:  0.25 + Math.random() * 0.4,
      driftX: (Math.random() - 0.5) * 70,
      size:   12 + Math.random() * 12,
      delay:  800 + i * 130,
      dur:    1800 + Math.random() * 800,
    }))
  ).current;

  // ── Animated values ─────────────────────────────────────────────────────────
  const screenOp  = useRef(new Animated.Value(1)).current; // for fade-out on exit
  const leftX     = useRef(new Animated.Value(-300)).current;
  const rightX    = useRef(new Animated.Value(300)).current;
  const heartOp   = useRef(new Animated.Value(0)).current;
  const heartSc   = useRef(new Animated.Value(0)).current;
  const heartPul  = useRef(new Animated.Value(1)).current;
  const titleOp   = useRef(new Animated.Value(0)).current;
  const titleY    = useRef(new Animated.Value(22)).current;
  const subOp     = useRef(new Animated.Value(0)).current;
  const subY      = useRef(new Animated.Value(16)).current;

  // Personalization progress — climbs to 92% across the checklist, then
  // finishes to 100% only once the real init promise has actually resolved
  // (so a slow network holds visibly at "almost ready" rather than lying).
  const progress       = useRef(new Animated.Value(0)).current;
  const progressWrapOp = useRef(new Animated.Value(0)).current;
  const itemOpacities  = useRef(SETUP_CHECKLIST.map(() => new Animated.Value(0))).current;
  const finalOpacity   = useRef(new Animated.Value(0)).current;
  const [stepIndex, setStepIndex] = useState(0); // how many checklist items are done
  const [ready, setReady]         = useState(false); // true once the final "ready" message should show

  const confAnims = useRef(
    Array.from({ length: CONF_COUNT }, () => new Animated.Value(0))
  ).current;

  const floatAnims = useRef(
    Array.from({ length: FLOAT_COUNT }, () => new Animated.Value(0))
  ).current;

  useEffect(() => {
    // Try haptic feedback (safe require in case expo-haptics isn't installed)
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Haptics = require("expo-haptics");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    // Confetti — parallel with per-particle random delays
    Animated.parallel(
      confAnims.map((a, i) =>
        Animated.sequence([
          Animated.delay(confData[i].delay),
          Animated.timing(a, { toValue: 1, duration: confData[i].dur, useNativeDriver: true }),
        ])
      )
    ).start();

    // Heart float particles
    Animated.parallel(
      floatAnims.map((a, i) =>
        Animated.sequence([
          Animated.delay(floatData[i].delay),
          Animated.timing(a, { toValue: 1, duration: floatData[i].dur, useNativeDriver: true }),
        ])
      )
    ).start();

    // Main reveal sequence
    Animated.sequence([
      // 1. Avatars fly in from off-screen
      Animated.parallel([
        Animated.spring(leftX,  { toValue: -81, friction: 7, tension: 80, useNativeDriver: true }),
        Animated.spring(rightX, { toValue:  81, friction: 7, tension: 80, useNativeDriver: true }),
      ]),
      // 2. Avatars close in slightly
      Animated.delay(150),
      Animated.parallel([
        Animated.spring(leftX,  { toValue: -69, friction: 9, tension: 120, useNativeDriver: true }),
        Animated.spring(rightX, { toValue:  69, friction: 9, tension: 120, useNativeDriver: true }),
      ]),
      // 3. Heart pops in between them
      Animated.delay(80),
      Animated.parallel([
        Animated.timing(heartOp, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.spring(heartSc, { toValue: 1, friction: 3, tension: 160, useNativeDriver: true }),
      ]),
      // 4. Title
      Animated.delay(280),
      Animated.parallel([
        Animated.timing(titleOp, { toValue: 1, duration: 380, useNativeDriver: true }),
        Animated.spring(titleY,  { toValue: 0, friction: 6, tension: 100, useNativeDriver: true }),
      ]),
      // 5. Subtitle
      Animated.delay(80),
      Animated.parallel([
        Animated.timing(subOp, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.spring(subY,  { toValue: 0, friction: 6, tension: 100, useNativeDriver: true }),
      ]),
      // 6. Progress bar + checklist container
      Animated.delay(100),
      Animated.timing(progressWrapOp, { toValue: 1, duration: 320, useNativeDriver: true }),
    ]).start(() => runSetupTimeline());

    // Heart pulse — loop starts after heart appears (~1.3s in)
    const pulseTimer = setTimeout(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(heartPul, { toValue: 1.20, duration: 750, useNativeDriver: true }),
          Animated.timing(heartPul, { toValue: 1.0,  duration: 750, useNativeDriver: true }),
        ])
      ).start();
    }, 1300);

    // ── Personalization timeline ──────────────────────────────────────────────
    // Real init (completePairing's Firestore writes) starts immediately, in
    // parallel with the checklist animation — it is NOT gated behind the
    // checklist finishing. The checklist below is the animation floor (each
    // item takes CHECKLIST_ITEM_DURATION+GAP, ~3.3s total for 4 items, well
    // within the requested 3-5s window); once it completes, we additionally
    // wait for the real init promise before showing "ready" and navigating —
    // so a slow network holds at "Almost ready…" instead of lying, while a
    // fast one never finishes before the floor has played out.
    let cancelled = false;
    const initPromise = onStartInit();

    const runSetupTimeline = async () => {
      const floorMs = (CHECKLIST_ITEM_DURATION + CHECKLIST_ITEM_GAP) * SETUP_CHECKLIST.length;
      Animated.timing(progress, {
        toValue: 0.92, duration: floorMs,
        easing: Easing.out(Easing.cubic), useNativeDriver: false,
      }).start();

      for (let i = 0; i < SETUP_CHECKLIST.length; i++) {
        if (cancelled) return;
        Animated.timing(itemOpacities[i], { toValue: 1, duration: 220, useNativeDriver: true }).start();
        await new Promise(r => setTimeout(r, CHECKLIST_ITEM_DURATION));
        if (cancelled) return;
        setStepIndex(i + 1);
        await new Promise(r => setTimeout(r, CHECKLIST_ITEM_GAP));
      }
      if (cancelled) return;

      Animated.timing(finalOpacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();

      // Holds here (bar parked at 92%, "Almost ready…" showing) for however
      // long real init actually takes if it's slower than the floor above.
      await initPromise;
      if (cancelled) return;

      Animated.timing(progress, { toValue: 1, duration: 300, easing: Easing.out(Easing.ease), useNativeDriver: false }).start();
      setReady(true);

      await new Promise(r => setTimeout(r, READY_HOLD_MS));
      if (cancelled) return;

      Animated.timing(screenOp, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => {
        if (!cancelled) onFinish();
      });
    };

    return () => { cancelled = true; clearTimeout(pulseTimer); };
  }, []);

  const myInitial  = myName?.charAt(0).toUpperCase()      ?? "Y";
  const prtInitial = partnerName.charAt(0).toUpperCase();

  return (
    <Animated.View style={{ flex: 1, backgroundColor: colors.background, opacity: screenOp }}>

      {/* ── Confetti ─────────────────────────────────────────────────────────── */}
      {confData.map((p, i) => (
        <Animated.View
          key={`cf${i}`}
          pointerEvents="none"
          style={{
            position: "absolute",
            left: p.xFrac * width,
            top: -20,
            width:  p.w,
            height: p.isRect ? p.w * 1.8 : p.w,
            backgroundColor: p.color,
            borderRadius: p.isRect ? 2 : p.w / 2,
            opacity: confAnims[i].interpolate({
              inputRange:  [0, 0.06, 0.75, 1],
              outputRange: [0, 0.85, 0.85, 0],
            }),
            transform: [
              { translateY: confAnims[i].interpolate({ inputRange: [0, 1], outputRange: [0, height + 60] }) },
              { translateX: confAnims[i].interpolate({ inputRange: [0, 1], outputRange: [0, p.driftX]    }) },
              { rotate:     confAnims[i].interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.endRot}deg`] }) },
            ],
          }}
        />
      ))}

      {/* ── Floating heart particles ──────────────────────────────────────────── */}
      {floatData.map((p, i) => (
        <Animated.Text
          key={`fl${i}`}
          pointerEvents="none"
          style={{
            position: "absolute",
            left: p.xFrac * width - p.size / 2,
            top:  p.yFrac * height,
            fontSize: p.size,
            opacity: floatAnims[i].interpolate({
              inputRange:  [0, 0.1, 0.65, 1],
              outputRange: [0, 0.35, 0.25, 0],
            }),
            transform: [
              { translateY: floatAnims[i].interpolate({ inputRange: [0, 1], outputRange: [0, -240] }) },
              { translateX: floatAnims[i].interpolate({ inputRange: [0, 1], outputRange: [0, p.driftX] }) },
            ],
          }}
        >
          ❤️
        </Animated.Text>
      ))}

      {/* ── Main content — vertically centered ──────────────────────────────── */}
      <View style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 32,
        paddingTop: insets.top,
        paddingBottom: insets.bottom + 24,
      }}>
        {/* Avatar row — photos sized up ~40% (84 -> 118) so the connected
            couple becomes the clear focal point; heart stays fixed at 40px
            with the same 10px overlap onto each photo's inner edge (see the
            leftX/rightX settle values above), just re-solved for the larger
            photo radius. */}
        <View style={{ width: "100%", height: 134, alignItems: "center", justifyContent: "center", marginBottom: 50 }}>

          {/* Left avatar (mine) */}
          <Animated.View style={{ position: "absolute", transform: [{ translateX: leftX }] }}>
            <View style={{
              width: 118, height: 118, borderRadius: 59,
              backgroundColor: colors.secondary ?? "#8B5CF6",
              alignItems: "center", justifyContent: "center",
              borderWidth: 3, borderColor: colors.background,
              shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 14,
              shadowOffset: { width: 0, height: 5 }, elevation: 8,
              overflow: "hidden",
            }}>
              {myPhoto
                ? <Image source={{ uri: myPhoto }} style={{ width: 118, height: 118 }} />
                : <Text style={{ fontSize: 44, fontWeight: "800", color: "#fff" }}>{myInitial}</Text>}
            </View>
          </Animated.View>

          {/* Heart — unchanged size, glow scaled up slightly to hold its own
              visually against the larger photos flanking it. */}
          <Animated.View style={{ opacity: heartOp, zIndex: 10 }}>
            <Animated.View style={{ transform: [{ scale: heartSc }] }}>
              <Animated.View style={{ transform: [{ scale: heartPul }] }}>
                <View style={{
                  width: 40, height: 40, borderRadius: 20,
                  backgroundColor: "#F0427A",
                  alignItems: "center", justifyContent: "center",
                  shadowColor: "#F0427A", shadowOpacity: 0.7,
                  shadowRadius: 20, shadowOffset: { width: 0, height: 0 },
                  elevation: 12,
                }}>
                  <Text style={{ fontSize: 20 }}>❤️</Text>
                </View>
              </Animated.View>
            </Animated.View>
          </Animated.View>

          {/* Right avatar (partner) */}
          <Animated.View style={{ position: "absolute", transform: [{ translateX: rightX }] }}>
            <View style={{
              width: 118, height: 118, borderRadius: 59,
              backgroundColor: colors.primary,
              alignItems: "center", justifyContent: "center",
              borderWidth: 3, borderColor: colors.background,
              shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 14,
              shadowOffset: { width: 0, height: 5 }, elevation: 8,
              overflow: "hidden",
            }}>
              {partnerPhoto
                ? <Image source={{ uri: partnerPhoto }} style={{ width: 118, height: 118 }} />
                : <Text style={{ fontSize: 44, fontWeight: "800", color: "#fff" }}>{prtInitial}</Text>}
            </View>
          </Animated.View>
        </View>

        {/* Title */}
        <Animated.View style={{ opacity: titleOp, transform: [{ translateY: titleY }], alignItems: "center", marginBottom: 14 }}>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{ fontSize: 30, fontWeight: "900", color: colors.foreground, textAlign: "center", letterSpacing: -0.6, paddingHorizontal: 8 }}
          >
            Building Your Us+ Experience
          </Text>
        </Animated.View>

        {/* Subtitle */}
        <Animated.View style={{ opacity: subOp, transform: [{ translateY: subY }], alignItems: "center" }}>
          <Text style={{ fontSize: 16, color: colors.mutedForeground, textAlign: "center" }}>
            Personalizing your relationship space…
          </Text>
        </Animated.View>

        {/* Progress bar + personalization checklist — replaces the old
            "Begin Your Journey" button entirely; navigation now happens
            automatically once setup is actually ready (see onFinish). */}
        <Animated.View style={{ opacity: progressWrapOp, width: "100%", marginTop: 28 }}>
          <View style={{ width: "100%", height: 6, borderRadius: 3, backgroundColor: colors.mutedForeground + "22", overflow: "hidden" }}>
            <Animated.View
              style={{
                height: 6, borderRadius: 3, backgroundColor: colors.primary,
                width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
              }}
            />
          </View>

          <View style={{ marginTop: 20, gap: 14 }}>
            {SETUP_CHECKLIST.map((label, i) => {
              if (i > stepIndex) return null; // not revealed yet — appears only once the prior item is done
              const done = i < stepIndex;
              return (
                <Animated.View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 10, opacity: itemOpacities[i] }}>
                  {done
                    ? <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
                    : <ActivityIndicator size="small" color={colors.primary} />}
                  <Text style={{ flex: 1, fontSize: 14, fontWeight: "600", color: done ? colors.mutedForeground : colors.foreground }}>
                    {label}
                  </Text>
                </Animated.View>
              );
            })}

            {stepIndex >= SETUP_CHECKLIST.length && (
              <Animated.View style={{ flexDirection: "row", alignItems: "center", gap: 10, opacity: finalOpacity }}>
                {ready
                  ? <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
                  : <ActivityIndicator size="small" color={colors.primary} />}
                <Text style={{ flex: 1, fontSize: 14, fontWeight: "700", color: colors.foreground }}>
                  {ready ? "Your relationship is ready." : "Almost ready…"}
                </Text>
              </Animated.View>
            )}
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

// ── Individual code boxes (Apple-style OTP) ────────────────────────────────────
// N visual boxes backed by a single hidden TextInput. Using one real input is
// what makes every requested behavior "just work" natively: auto-advance,
// backspace-to-previous, and full-code paste are all the native single-field
// behaviors — the boxes are only a visual overlay that tracks the value. The
// caller gets a clean `value` string and an `onComplete` callback.
function CodeBoxes({
  length, value, onChange, onComplete, colors, error, editable = true,
}: {
  length:      number;
  value:       string;
  onChange:    (v: string) => void;
  onComplete?: (v: string) => void;
  colors:      any;
  error?:      boolean;
  editable?:   boolean;
}) {
  const ref = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);

  // Auto-focus the first field as soon as the screen settles.
  useEffect(() => {
    const t = setTimeout(() => ref.current?.focus(), 350);
    return () => clearTimeout(t);
  }, []);

  const handleChange = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, length); // also handles a full-code paste
    onChange(digits);
    if (digits.length >= length) {
      Keyboard.dismiss();          // dismiss the keyboard once all digits are entered
      onComplete?.(digits);
    }
  };

  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ alignSelf: "stretch" }}>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 12 }}>
        {Array.from({ length }).map((_, i) => {
          const char     = value[i] ?? "";
          const isFilled = !!char;
          // The "active" box is the next empty one (or the last box when full).
          const isActive = focused && (i === value.length || (value.length >= length && i === length - 1));
          return (
            <View
              key={i}
              style={[
                pairStyles.codeBox,
                {
                  backgroundColor: colors.card,
                  borderColor: error
                    ? "#EF4444"
                    : isActive
                    ? colors.primary
                    : isFilled
                    ? colors.primary + "55"
                    : colors.border + "80",
                  borderWidth: isActive ? 2 : 1.5,
                },
              ]}
            >
              <Text style={[pairStyles.codeBoxText, { color: colors.foreground }]}>{char}</Text>
            </View>
          );
        })}
      </View>

      {/* The real (hidden) input — overlays the boxes, receives every keystroke
          and paste. caretHidden + transparent so only the boxes are visible. */}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={handleChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        maxLength={length}
        editable={editable}
        caretHidden
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0 }}
      />
    </Pressable>
  );
}

export default function PairingScreen() {
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const {
    user, partner, updateUser, completePairing, goBackToOnboarding,
    pairingComplete, pairWithPartner, incomingPartnerCelebration, clearIncomingPartnerCelebration,
    devEnterAsTestCouple, devResetTestCouple,
  } = useUser();
  const tp = useTestPartner();

  const [enteredCode,    setEnteredCode]    = useState("");
  const [pairingLoading, setPairingLoading] = useState(false);
  const [pairingError,   setPairingError]   = useState("");
  const [copied,         setCopied]         = useState(false);

  // Celebration hand-off state (unchanged flow — the AirPods-style "connected"
  // moment is preserved).
  const [choice,          setChoice]          = useState<Choice>("none");
  const [celebPartner,    setCelebPartner]    = useState<PartnerProfile | null>(null);
  const [celebPriorities, setCelebPriorities] = useState<string[]>([]);
  const [celebJoinMethod, setCelebJoinMethod] = useState<"createdCode" | "enteredCode" | "solo">("enteredCode");

  // Dev / Test-Partner actions
  const [devBusy, setDevBusy] = useState<null | "pair" | "reset">(null);

  // Self-healing / auto-generate: as soon as the screen opens for an unpaired
  // user with no invite code yet, generate one. There is no "Generate Code"
  // button — the code is always ready (or being prepared) on arrival.
  const [codeHealing, setCodeHealing] = useState(false);
  const codeHealRef = useRef(false);

  // A 4-digit format today; derived from the real code so a future 6-digit
  // format needs no further changes here (both the display and the entry boxes
  // follow it).
  const CODE_LEN = user?.inviteCode && user.inviteCode.length > 0 ? user.inviteCode.length : 4;

  useEffect(() => {
    if (!user || user.inviteCode || codeHealRef.current) return;
    codeHealRef.current = true;
    setCodeHealing(true);
    generateInviteCode()
      .then(async code => {
        await registerUser(code, user.name);
        updateUser({ inviteCode: code });
      })
      .catch(err => console.error("[CoupleCode] Self-heal failed to generate/save invite code:", err))
      .finally(() => setCodeHealing(false));
  }, [user]);

  // Guard against calling completePairing twice during re-renders.
  const completedRef = useRef(false);

  // Upload profile photo (base64 → Storage URL) + publish this user's focus
  // areas once the code exists, so the partner sees them the instant they join.
  useEffect(() => {
    if (!user?.inviteCode) return;
    if (user.profilePicture?.startsWith("data:image/")) {
      uploadProfilePhoto(user.inviteCode, null, user.profilePicture)
        .then(url => {
          updateUserPhotoUrl(user.inviteCode!, url).catch(() => {});
          updateUser({ profilePicture: url });
        })
        .catch(() => {});
    }
    if ((user.priorities?.length ?? 0) > 0) {
      updateUserPriorities(user.inviteCode, user.priorities!).catch(() => {});
    }
  }, [user?.inviteCode]);

  // Incoming celebration signal — the OTHER phone entered our code. Show the
  // "You're Connected!" celebration here too.
  useEffect(() => {
    if (!incomingPartnerCelebration || completedRef.current) return;
    completedRef.current = true;
    setCelebPartner(incomingPartnerCelebration);
    setCelebPriorities(user?.priorities ?? []);
    setCelebJoinMethod(user?.joinMethod ?? "createdCode");
    setChoice("celebration");
  }, [incomingPartnerCelebration]);

  // Already paired → skip this screen entirely and drop straight into the app.
  // (When reached during onboarding this screen is only mounted while unpaired,
  // so this only fires for the "opened while already connected" route case.)
  useEffect(() => {
    if (choice === "celebration" || incomingPartnerCelebration) return;
    if (partner && pairingComplete) {
      if ((router as any).canGoBack?.()) router.back();
      else router.replace("/(tabs)/" as any);
    }
  }, [partner, pairingComplete, choice, incomingPartnerCelebration]);

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const handleConnect = async (code: string) => {
    if (!user || pairingLoading) return;
    Keyboard.dismiss();
    setPairingLoading(true);
    setPairingError("");
    const result = await pairWithPartner(code.trim());
    setPairingLoading(false);
    if (!result.success) {
      setPairingError(result.error);
      return;
    }
    setCelebPartner(result.partner);
    setCelebPriorities(result.priorities);
    setCelebJoinMethod("enteredCode");
    setChoice("celebration");
  };

  const handleShare = () => {
    if (!user?.inviteCode) return;
    Share.share({ message: `Join me on Us+! Use my invite code ${user.inviteCode} to pair with me.` });
  };

  const handleCopy = async () => {
    if (!user?.inviteCode) return;
    try {
      const clipboard = require("expo-clipboard");
      await clipboard.setStringAsync(user.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      Share.share({ message: user.inviteCode });
    }
  };

  const handleBackPress = () => {
    if (pairingComplete) router.back();
    else goBackToOnboarding();
  };

  const runDev = async (kind: "pair" | "reset", fn: () => Promise<{ ok: boolean; message?: string; error?: string } | void>) => {
    if (devBusy) return;
    setDevBusy(kind);
    const res = await fn();
    setDevBusy(null);
    if (res && res.ok === false) Alert.alert("Test Partner", res.error ?? res.message ?? "Something went wrong.");
  };

  const S = makeStyles(colors);

  // ── Celebration screen (unchanged) ───────────────────────────────────────────
  if (choice === "celebration" && celebPartner) {
    const celebPhoto = celebPartner.profilePicture ?? undefined;
    return (
      <PairingCelebration
        partnerName={celebPartner.name}
        partnerPhoto={celebPhoto}
        myName={user?.name}
        myPhoto={user?.profilePicture}
        onStartInit={() => completePairing(celebPartner, celebPriorities, celebJoinMethod)}
        onFinish={() => {
          clearIncomingPartnerCelebration();
          if (pairingComplete && !incomingPartnerCelebration) {
            setTimeout(() => router.replace("/(tabs)/" as any), 80);
          }
        }}
      />
    );
  }

  // ── Developer / Test-Partner Mode ─────────────────────────────────────────────
  // When Test Partner Mode is on (dev builds only), the whole pairing flow is
  // replaced with two one-tap actions so developers never enter codes by hand.
  if (tp.available && tp.enabled) {
    return (
      <View style={[S.flex, { backgroundColor: colors.background, paddingHorizontal: 28, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
        <Pressable style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={handleBackPress} hitSlop={8}>
          <Ionicons name="arrow-back" size={20} color={colors.foreground} />
        </Pressable>

        <View style={{ flex: 1, justifyContent: "center", gap: 14 }}>
          <View style={{ alignItems: "center", marginBottom: 8 }}>
            <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: "#22C55E18", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
              <Ionicons name="flask" size={34} color="#22C55E" />
            </View>
            <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Developer Mode</Text>
            <Text style={[S.subtitle, { color: colors.mutedForeground, textAlign: "center", marginTop: 8 }]}>
              Test Partner Mode is on — pair a simulated partner to jump straight into the app.
            </Text>
          </View>

          <Pressable
            style={[S.primaryBtn, { marginTop: 8, opacity: devBusy ? 0.6 : 1 }]}
            disabled={!!devBusy}
            onPress={() => runDev("pair", devEnterAsTestCouple)}
          >
            <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primaryBtnGrad}>
              {devBusy === "pair"
                ? <ActivityIndicator size="small" color="#fff" />
                : <Ionicons name="people" size={18} color="#fff" />}
              <Text style={S.primaryBtnText}>Pair Test Partner</Text>
            </LinearGradient>
          </Pressable>

          <Pressable
            style={[S.secondaryBtn, { borderColor: "#EF444455", opacity: devBusy ? 0.6 : 1 }]}
            disabled={!!devBusy}
            onPress={() => runDev("reset", devResetTestCouple)}
          >
            {devBusy === "reset"
              ? <ActivityIndicator size="small" color="#EF4444" />
              : <Ionicons name="refresh" size={17} color="#EF4444" />}
            <Text style={[S.secondaryBtnText, { color: "#EF4444" }]}>Reset Test Partner</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Connect with Your Partner (single, no-scroll page) ────────────────────────
  const codeReady = !!user?.inviteCode;
  const complete  = enteredCode.length === CODE_LEN;

  return (
    <KeyboardAvoidingView style={[S.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pressable
        style={{ flex: 1, paddingHorizontal: 28, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 14 }}
        onPress={() => Keyboard.dismiss()}
        accessible={false}
      >
        {/* Back */}
        <Pressable style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={handleBackPress} hitSlop={8}>
          <Ionicons name="arrow-back" size={20} color={colors.foreground} />
        </Pressable>

        {/* Header */}
        <View style={{ marginTop: 22 }}>
          <Text style={[S.title, { color: colors.foreground }]}>Connect with Your Partner</Text>
          <Text style={[S.subtitle, { color: colors.mutedForeground, marginTop: 8 }]}>
            Generate your code or enter your partner's code.
          </Text>
        </View>

        {/* Body — vertically centered, generous whitespace, no scroll */}
        <View style={{ flex: 1, justifyContent: "center", gap: 30 }}>

          {/* YOUR CODE */}
          <View style={{ alignItems: "center", gap: 18 }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>YOUR CODE</Text>
            {codeReady ? (
              <Text style={[S.bigCode, { color: colors.foreground }]}>{user!.inviteCode}</Text>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, height: 58 }}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={{ fontSize: 15, fontWeight: "600", color: colors.mutedForeground }}>
                  {codeHealing ? "Creating your code…" : "Preparing your code…"}
                </Text>
              </View>
            )}

            <View style={{ flexDirection: "row", gap: 12, alignSelf: "stretch" }}>
              <Pressable
                style={[S.secondaryBtn, { flex: 1, borderColor: copied ? "#22C55E" : colors.border + "90", opacity: codeReady ? 1 : 0.5 }]}
                onPress={handleCopy}
                disabled={!codeReady}
              >
                <Ionicons name={copied ? "checkmark" : "copy-outline"} size={17} color={copied ? "#22C55E" : colors.foreground} />
                <Text style={[S.secondaryBtnText, { color: copied ? "#22C55E" : colors.foreground }]}>
                  {copied ? "Copied" : "Copy Code"}
                </Text>
              </Pressable>
              <Pressable
                style={[S.secondaryBtn, { flex: 1, borderColor: colors.border + "90", opacity: codeReady ? 1 : 0.5 }]}
                onPress={handleShare}
                disabled={!codeReady}
              >
                <Ionicons name="share-outline" size={17} color={colors.foreground} />
                <Text style={[S.secondaryBtnText, { color: colors.foreground }]}>Share Code</Text>
              </Pressable>
            </View>
          </View>

          {/* OR divider */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.border + "90" }} />
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.mutedForeground, letterSpacing: 1 }}>OR</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.border + "90" }} />
          </View>

          {/* ENTER PARTNER CODE */}
          <View style={{ gap: 18 }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground, textAlign: "center" }]}>ENTER PARTNER CODE</Text>

            <CodeBoxes
              length={CODE_LEN}
              value={enteredCode}
              onChange={t => { setEnteredCode(t); if (pairingError) setPairingError(""); }}
              colors={colors}
              error={!!pairingError}
              editable={!pairingLoading}
            />

            {!!pairingError && (
              <Text style={{ fontSize: 13, fontWeight: "600", color: "#EF4444", textAlign: "center" }}>
                {pairingError}
              </Text>
            )}

            <Pressable
              style={[S.primaryBtn, { opacity: complete && !pairingLoading ? 1 : 0.4 }]}
              disabled={!complete || pairingLoading}
              onPress={() => handleConnect(enteredCode)}
            >
              <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primaryBtnGrad}>
                {pairingLoading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={S.primaryBtnText}>Connect</Text>}
              </LinearGradient>
            </Pressable>
          </View>
        </View>

        {/* Bottom reassurance line */}
        <Text style={[S.footer, { color: colors.mutedForeground }]}>
          Once connected, your goals, tasks, memories, and progress stay perfectly in sync.
        </Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const makeStyles = (c: any) => StyleSheet.create({
  flex:           { flex: 1 },
  title:          { fontSize: 30, fontWeight: "800", letterSpacing: -0.6, lineHeight: 36 },
  subtitle:       { fontSize: 16, fontWeight: "500", lineHeight: 23 },
  sectionLabel:   { fontSize: 12, fontWeight: "800", letterSpacing: 1.4, textTransform: "uppercase" },
  bigCode:        { fontSize: 56, fontWeight: "900", letterSpacing: 12, lineHeight: 62 },

  // Primary (gradient) + secondary (outlined) buttons — Apple-style rounded.
  primaryBtn:     { borderRadius: 18, overflow: "hidden" },
  primaryBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 56 },
  primaryBtnText: { fontSize: 17, fontWeight: "700", color: "#fff" },
  secondaryBtn:   { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, height: 50, borderRadius: 16, borderWidth: 1.5 },
  secondaryBtnText:{ fontSize: 15, fontWeight: "700" },

  backBtn:        { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  footer:         { fontSize: 13, fontWeight: "500", lineHeight: 19, textAlign: "center", paddingHorizontal: 8 },
});

// Shared StyleSheet used by CodeBoxes (defined above PairingScreen).
const pairStyles = StyleSheet.create({
  codeBox:     { width: 62, height: 70, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  codeBoxText: { fontSize: 30, fontWeight: "800" },
});

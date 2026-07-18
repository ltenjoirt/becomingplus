import React, { useState, useEffect, useRef } from "react";
import {
  View, Text, Pressable, TextInput, ScrollView, StyleSheet,
  Share, KeyboardAvoidingView, Platform, ActivityIndicator, Modal,
  Animated, Image, useWindowDimensions, Easing,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useUser, PartnerProfile } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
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

export default function PairingScreen() {
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const { user, partner, updateUser, completePairing, goBackToOnboarding, pairingStartChoice, setPairingStartChoice, pairingComplete, pairWithPartner, incomingPartnerCelebration, clearIncomingPartnerCelebration } = useUser();

  const [choice,          setChoice]          = useState<Choice>("none");
  const [enteredCode,     setEnteredCode]     = useState("");
  const [pairingLoading,  setPairingLoading]  = useState(false);
  const [pairingError,    setPairingError]    = useState("");
  const [copied,          setCopied]          = useState(false);
  // Track whether user has opened the Create or Enter Code flow
  const [hasInteracted,   setHasInteracted]   = useState(false);
  const [showBackConfirm, setShowBackConfirm] = useState(false);
  // Celebration state — holds partner data until user taps "Begin Our Journey"
  const [celebPartner,    setCelebPartner]    = useState<PartnerProfile | null>(null);
  const [celebPriorities, setCelebPriorities] = useState<string[]>([]);
  const [celebJoinMethod, setCelebJoinMethod] = useState<"createdCode" | "enteredCode" | "solo">("enteredCode");
  // Self-healing: covers the case where this screen is reached with a user
  // profile that has no invite code yet (e.g. an interrupted onboarding).
  const [codeHealing, setCodeHealing] = useState(false);
  const codeHealRef = useRef(false);

  useEffect(() => {
    if (!user || user.inviteCode || codeHealRef.current) return;
    codeHealRef.current = true;
    setCodeHealing(true);
    console.log("[CoupleCode] No invite code on user profile — self-healing: generating one now.");
    generateInviteCode()
      .then(async code => {
        await registerUser(code, user.name);
        updateUser({ inviteCode: code });
        console.log("[CoupleCode] Self-heal complete — invite code saved:", code);
      })
      .catch(err => {
        console.error("[CoupleCode] Self-heal failed to generate/save invite code:", err);
      })
      .finally(() => setCodeHealing(false));
  }, [user]);

  // Consume pairingStartChoice from UserContext (set by onboarding step 12)
  useEffect(() => {
    if (pairingStartChoice) {
      setChoice(pairingStartChoice);
      if (pairingStartChoice === "create") setHasInteracted(true);
      if (pairingStartChoice === "enter")  setHasInteracted(true);
      setPairingStartChoice(null);
    }
  }, []);

  // Guard against calling completePairing twice during re-renders
  const completedRef = useRef(false);

  // Upload profile photo to Storage when screen first loads (converts base64 → URL).
  // Also writes to users/{userId} so PairingService can seed the partner record at pair time.
  useEffect(() => {
    if (!user?.inviteCode || !user.profilePicture) return;
    if (!user.profilePicture.startsWith("data:image/")) return;
    uploadProfilePhoto(user.inviteCode, null, user.profilePicture)
      .then(url => {
        updateUserPhotoUrl(user.inviteCode, url).catch(() => {});
        updateUser({ profilePicture: url });
      })
      .catch(() => {});
  }, [user?.inviteCode]);

  // ── Effect 1: Incoming celebration signal from Firestore ─────────────────────
  // Fired when the OTHER phone called pairByCodes and wrote to our user doc.
  // UserContext's listenToUser detects this, fetches the partner photo, and emits
  // incomingPartnerCelebration. We show "You're Connected!" here on BOTH phones.
  useEffect(() => {
    if (!incomingPartnerCelebration || completedRef.current) return;
    completedRef.current = true;
    console.log("[PairingScreen] incomingPartnerCelebration received — showing celebration", {
      partnerId:          incomingPartnerCelebration.inviteCode,
      partnerProfilePhotoUrl: incomingPartnerCelebration.profilePicture ?? null,
      didNavigateToConnectedSuccess: true,
    });
    setCelebPartner(incomingPartnerCelebration);
    // Use this user's own priorities for the celebration screen
    setCelebPriorities(user?.priorities ?? []);
    setCelebJoinMethod(user?.joinMethod ?? "createdCode");
    setChoice("celebration");
  }, [incomingPartnerCelebration]);

  // ── Effect 2: Restore waiting screen on mount for code-creators ──────────────
  // Only runs when joinMethod changes (initial mount or set by handleCreate).
  // If there's already an incoming celebration or we're already paired, skip.
  useEffect(() => {
    if (!user || completedRef.current || partner || incomingPartnerCelebration) return;
    if (user.joinMethod === "createdCode" && choice === "none" && !pairingComplete) {
      setChoice("waiting");
    }
  }, [user?.joinMethod]);

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const handleEnterCode = async (code: string) => {
    if (!user || pairingLoading) return;
    setPairingLoading(true);
    setPairingError("");
    // All pairing validation and Firestore writes go through UserContext →
    // PairingService. This screen never touches Firestore directly for pairing.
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

  // Persist joinMethod and move to waiting. Priorities come from onboarding (step 10).
  // completePairing is NOT called here — it fires when the partner joins.
  const handleCreate = () => {
    const prts = user?.priorities ?? [];
    if (user?.inviteCode && prts.length > 0) {
      updateUserPriorities(user.inviteCode, prts).catch(() => {});
    }
    updateUser({ joinMethod: "createdCode" });
    setChoice("waiting");
  };

  const handleShare = () => {
    if (!user?.inviteCode) {
      console.warn("[CoupleCode] Share tapped before invite code was ready — ignoring.");
      return;
    }
    console.log("[CoupleCode] Sharing invite code:", user.inviteCode);
    Share.share({ message: `Join me on Us+! Use my invite code ${user.inviteCode} to pair with me.` });
  };

  const handleCopy = async () => {
    if (!user?.inviteCode) {
      console.warn("[CoupleCode] Copy tapped before invite code was ready — ignoring.");
      return;
    }
    console.log("[CoupleCode] Copying invite code:", user.inviteCode);
    try {
      // expo-clipboard is a common Expo package — use require so missing package degrades gracefully
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const clipboard = require("expo-clipboard");
      await clipboard.setStringAsync(user.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Package not available — open share sheet so the user can copy manually
      Share.share({ message: user.inviteCode });
    }
  };

  // ENABLE_SOLO_MODE: kept for future re-enabling — not accessible during beta
  const handleSolo = () => {
    completePairing(null, [], "solo");
  };

  const handleBackPress = () => {
    if (hasInteracted) {
      setShowBackConfirm(true);
    } else if (pairingComplete) {
      // Post-onboarding re-pair: go back to the previous screen in the Stack
      router.back();
    } else {
      // First-time onboarding: step back through the wizard
      goBackToOnboarding();
    }
  };

  const S = makeStyles(colors);

  // ── Confirmation modal ──────────────────────────────────────────────────────
  const BackConfirmModal = () => (
    <Modal visible={showBackConfirm} transparent animationType="fade" onRequestClose={() => setShowBackConfirm(false)}>
      <View style={S.confirmOverlay}>
        <View style={[S.confirmSheet, { backgroundColor: colors.card }]}>
          <Text style={[S.confirmTitle, { color: colors.foreground }]}>Go back?</Text>
          <Text style={[S.confirmBody, { color: colors.mutedForeground }]}>
            Are you sure you want to go back?{"\n"}Your pairing progress will be saved.
          </Text>
          <Pressable
            style={[S.confirmStay, { backgroundColor: colors.primary }]}
            onPress={() => setShowBackConfirm(false)}
          >
            <Text style={S.confirmStayText}>Stay Here</Text>
          </Pressable>
          <Pressable
            style={[S.confirmGo, { borderColor: colors.border + "60" }]}
            onPress={() => {
              setShowBackConfirm(false);
              if (pairingComplete) router.back();
              else goBackToOnboarding();
            }}
          >
            <Text style={[S.confirmGoText, { color: colors.mutedForeground }]}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );

  // ── Choice screen ───────────────────────────────────────────────────────────
  if (choice === "none") {
    return (
      <KeyboardAvoidingView style={[S.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <BackConfirmModal />
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Back button */}
          <Pressable
            style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60", marginBottom: 24 }]}
            onPress={handleBackPress}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={18} color={colors.foreground} />
          </Pressable>

          <View style={{ alignItems: "center", marginBottom: 36 }}>
            <LinearGradient
              colors={["#F0427A20", "#8B5CF620"]}
              style={{ width: 80, height: 80, borderRadius: 24, alignItems: "center", justifyContent: "center", marginBottom: 20 }}
            >
              <Text style={{ fontSize: 40 }}>❤️</Text>
            </LinearGradient>
            <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Pair With Your Partner</Text>
            <Text style={[S.subtitle, { color: colors.mutedForeground, textAlign: "center", marginTop: 8 }]}>
              Connect to share goals, calendars, date nights, challenges, household balance, and relationship progress.
            </Text>
          </View>

          <View style={{ gap: 14 }}>
            {/* Create Couple Code */}
            <Pressable
              onPress={() => { setHasInteracted(true); setChoice("create"); }}
              style={[S.optionCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
            >
              <LinearGradient colors={["#F0427A", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.optionIcon}>
                <Ionicons name="heart" size={22} color="#fff" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={[S.optionTitle, { color: colors.foreground }]}>Create Couple Code</Text>
                <Text style={[S.optionDesc, { color: colors.mutedForeground }]}>Generate a code and share it with your partner</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </Pressable>

            {/* Enter Partner Code */}
            <Pressable
              onPress={() => { setHasInteracted(true); setChoice("enter"); }}
              style={[S.optionCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
            >
              <LinearGradient colors={["#06B6D4", "#3B82F6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.optionIcon}>
                <Ionicons name="keypad" size={22} color="#fff" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={[S.optionTitle, { color: colors.foreground }]}>Enter Partner Code</Text>
                <Text style={[S.optionDesc, { color: colors.mutedForeground }]}>Join your partner's couple account with their code</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </Pressable>

            {/* ENABLE_SOLO_MODE: "Continue Solo" card removed for beta.
                Re-add this block and set ENABLE_SOLO_MODE = true to restore solo access.
            {ENABLE_SOLO_MODE && (
              <Pressable onPress={() => setChoice("solo")} style={[S.optionCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                <View style={[S.optionIcon, { backgroundColor: colors.surface }]}>
                  <Ionicons name="person-outline" size={22} color={colors.mutedForeground} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.optionTitle, { color: colors.foreground }]}>Continue Solo</Text>
                  <Text style={[S.optionDesc, { color: colors.mutedForeground }]}>Use Us+ on your own — you can pair anytime from Profile</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              </Pressable>
            )} */}
          </View>

          <View style={{ marginTop: 28, padding: 16, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "40", gap: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.mutedForeground, textAlign: "center", textTransform: "uppercase", letterSpacing: 0.5 }}>Us+ Beta</Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 19 }}>
              Us+ is currently couples only. Both you and your partner must complete setup to access the app.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ── Screen 1: Your Couple Code ─────────────────────────────────────────────
  if (choice === "create") {
    return (
      <KeyboardAvoidingView style={[S.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 100 }}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[S.title, { color: colors.foreground, marginBottom: 4 }]}>Your Couple Code</Text>
          <Text style={[S.subtitle, { color: colors.mutedForeground, marginBottom: 20 }]}>
            Share this code with your partner so they can join your couple profile.
          </Text>

          {/* Code display */}
          <View style={[S.codeCard, { backgroundColor: colors.card, borderColor: colors.primary + "40", shadowColor: colors.primary }]}>
            <Text style={[S.codeLabel, { color: colors.mutedForeground }]}>Your Invite Code</Text>
            {user?.inviteCode ? (
              <Text style={[S.codeValue, { color: colors.primary }]}>{user.inviteCode}</Text>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 }}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>
                  {codeHealing ? "Creating your code…" : "Preparing your code…"}
                </Text>
              </View>
            )}

            <View style={{ flexDirection: "row", gap: 10, width: "100%" }}>
              <Pressable
                style={[S.shareBtn, { flex: 1, justifyContent: "center", backgroundColor: colors.primary + "15", borderColor: colors.primary + "30" }]}
                onPress={handleShare}
              >
                <Ionicons name="share-outline" size={16} color={colors.primary} />
                <Text style={[S.shareBtnText, { color: colors.primary }]}>Share Code</Text>
              </Pressable>

              <Pressable
                style={[S.shareBtn, { flex: 1, justifyContent: "center",
                  backgroundColor: copied ? "#22C55E15" : colors.card,
                  borderColor:     copied ? "#22C55E40" : colors.border + "50",
                }]}
                onPress={handleCopy}
              >
                <Ionicons name={copied ? "checkmark" : "copy-outline"} size={16} color={copied ? "#22C55E" : colors.mutedForeground} />
                <Text style={[S.shareBtnText, { color: copied ? "#22C55E" : colors.mutedForeground }]}>
                  {copied ? "Copied!" : "Copy Code"}
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>

        {/* Bottom CTA */}
        <View style={[S.bottomBar, { paddingBottom: insets.bottom + 24, backgroundColor: colors.background }]}>
          <View style={S.btnRow}>
            <Pressable style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => setChoice("none")}>
              <Ionicons name="arrow-back" size={18} color={colors.foreground} />
            </Pressable>
            <Pressable style={[S.primaryBtn, { flex: 1 }]} onPress={handleCreate}>
              <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primaryBtnGrad}>
                <Text style={S.primaryBtnText}>Continue</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ── Enter Partner Code ──────────────────────────────────────────────────────
  if (choice === "enter") {
    return (
      <KeyboardAvoidingView style={[S.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 40 }}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[S.title, { color: colors.foreground, marginBottom: 4 }]}>Enter Partner Code</Text>
          <Text style={[S.subtitle, { color: colors.mutedForeground, marginBottom: 24 }]}>
            Ask your partner for their 4-digit code and enter it below.
          </Text>

          <TextInput
            style={[S.codeInput, {
              backgroundColor: colors.card,
              color:           pairingLoading ? colors.mutedForeground : colors.foreground,
              borderColor:     pairingError ? "#EF444460" : colors.border + "60",
            }]}
            placeholder="0000"
            placeholderTextColor={colors.mutedForeground + "60"}
            value={enteredCode}
            onChangeText={t => {
              const digits = t.replace(/\D/g, "").slice(0, 4);
              setEnteredCode(digits);
              setPairingError("");
              if (digits.length === 4) handleEnterCode(digits);
            }}
            keyboardType="number-pad"
            maxLength={4}
            editable={!pairingLoading}
            autoFocus
          />

          {pairingLoading && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, justifyContent: "center", marginTop: 4 }}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={{ fontSize: 14, color: colors.mutedForeground }}>Connecting…</Text>
            </View>
          )}

          {!!pairingError && (
            <View style={{ flexDirection: "row", gap: 6, backgroundColor: "#EF444415", padding: 12, borderRadius: 12, marginTop: 4 }}>
              <Ionicons name="alert-circle-outline" size={14} color="#EF4444" />
              <Text style={{ fontSize: 13, color: "#EF4444", flex: 1 }}>{pairingError}</Text>
            </View>
          )}

          <View style={[S.btnRow, { marginTop: 24 }]}>
            <Pressable
              style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
              onPress={() => { setChoice("none"); setEnteredCode(""); setPairingError(""); }}
            >
              <Ionicons name="arrow-back" size={18} color={colors.foreground} />
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ── Waiting for Partner ─────────────────────────────────────────────────────
  if (choice === "waiting") {
    return (
      <KeyboardAvoidingView style={[S.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <BackConfirmModal />
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40, alignItems: "center" }}
          showsVerticalScrollIndicator={false}
        >
          {/* Back button */}
          <View style={{ width: "100%", marginBottom: 16 }}>
            <Pressable
              style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
              onPress={() => setShowBackConfirm(true)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="arrow-back" size={18} color={colors.foreground} />
            </Pressable>
          </View>

          {/* Waiting indicator */}
          <View style={{ width: 88, height: 88, borderRadius: 28, backgroundColor: colors.primary + "15", alignItems: "center", justifyContent: "center", marginBottom: 24 }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>

          <Text style={[S.title, { color: colors.foreground, textAlign: "center", marginBottom: 8 }]}>
            Waiting for your partner to join
          </Text>
          <Text style={[S.subtitle, { color: colors.mutedForeground, textAlign: "center", marginBottom: 32 }]}>
            Share your couple code below. Once your partner enters it in Us+, you'll both be taken to your shared dashboard automatically.
          </Text>

          {/* Code display */}
          <View style={[S.codeCard, { backgroundColor: colors.card, borderColor: colors.primary + "40", shadowColor: colors.primary, width: "100%" }]}>
            <Text style={[S.codeLabel, { color: colors.mutedForeground }]}>Your Couple Code</Text>
            {user?.inviteCode ? (
              <Text style={[S.codeValue, { color: colors.primary }]}>{user.inviteCode}</Text>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 }}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>
                  {codeHealing ? "Creating your code…" : "Preparing your code…"}
                </Text>
              </View>
            )}

            {/* Share + Copy buttons */}
            <View style={{ flexDirection: "row", gap: 10, width: "100%" }}>
              <Pressable
                style={[S.shareBtn, { flex: 1, justifyContent: "center", backgroundColor: colors.primary + "15", borderColor: colors.primary + "30" }]}
                onPress={handleShare}
              >
                <Ionicons name="share-outline" size={16} color={colors.primary} />
                <Text style={[S.shareBtnText, { color: colors.primary }]}>Share Code</Text>
              </Pressable>

              <Pressable
                style={[S.shareBtn, { flex: 1, justifyContent: "center",
                  backgroundColor: copied ? "#22C55E15" : colors.card,
                  borderColor:     copied ? "#22C55E40" : colors.border + "50",
                }]}
                onPress={handleCopy}
              >
                <Ionicons name={copied ? "checkmark" : "copy-outline"} size={16} color={copied ? "#22C55E" : colors.mutedForeground} />
                <Text style={[S.shareBtnText, { color: copied ? "#22C55E" : colors.mutedForeground }]}>
                  {copied ? "Copied!" : "Copy Code"}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Priority summary (collected during onboarding) */}
          {(user?.priorities?.length ?? 0) > 0 && (
            <View style={{ width: "100%", marginTop: 24, gap: 10 }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 }}>
                Your Focus Areas
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {(user?.priorities ?? []).map(p => (
                  <View key={p} style={[S.badge, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "40" }]}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>{p}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Info note */}
          <View style={{ width: "100%", marginTop: 24, flexDirection: "row", gap: 10, backgroundColor: colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border + "40" }}>
            <Ionicons name="information-circle-outline" size={18} color={colors.mutedForeground} style={{ marginTop: 1 }} />
            <Text style={{ flex: 1, fontSize: 13, color: colors.mutedForeground, lineHeight: 19 }}>
              This screen will update automatically when your partner joins. You can keep the app open or come back later.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ── Celebration screen ──────────────────────────────────────────────────────
  if (choice === "celebration" && celebPartner) {
    // Always use the freshly fetched photo from the celebration partner data,
    // never a cached/local previous image.
    const celebPhoto = celebPartner.profilePicture ?? undefined;
    return (
      <PairingCelebration
        partnerName={celebPartner.name}
        partnerPhoto={celebPhoto}
        myName={user?.name}
        myPhoto={user?.profilePicture}
        onStartInit={() => completePairing(celebPartner, celebPriorities, celebJoinMethod)}
        onFinish={() => {
          // Clear the incoming-celebration signal so AppShell stops gating on it.
          // For the INCOMING phone (Drew), AppShell will then switch from
          // PairingScreen → Stack (Home) automatically.
          clearIncomingPartnerCelebration();
          if (pairingComplete && !incomingPartnerCelebration) {
            // Re-pair as INITIATOR (Aly): AppShell is still showing Stack, so
            // we navigate explicitly to home within the stack.
            setTimeout(() => router.replace("/(tabs)/" as any), 80);
          }
          // For INCOMING phone (Drew) or first-time pairing:
          // AppShell handles routing — no explicit navigation needed.
        }}
      />
    );
  }

  // ENABLE_SOLO_MODE: Solo screen — kept for future use, unreachable during beta.
  // To restore: set ENABLE_SOLO_MODE = true and add the "solo" choice option back.
  if (ENABLE_SOLO_MODE) {
    return (
      <KeyboardAvoidingView style={[S.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 140 }}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[S.title, { color: colors.foreground, marginBottom: 4 }]}>Continue Solo</Text>
          <Text style={[S.subtitle, { color: colors.mutedForeground, marginBottom: 24 }]}>
            You can use Us+ on your own and connect with a partner whenever you're ready.
          </Text>

          <View style={{ gap: 14 }}>
            {[
              { icon: "flag-outline"     as const, color: "#22C55E", title: "Track Your Own Goals",  desc: "Set personal goals and track your daily progress."        },
              { icon: "trophy-outline"   as const, color: "#F59E0B", title: "Solo Challenges",        desc: "Challenge yourself and build winning habits."             },
              { icon: "calendar-outline" as const, color: "#06B6D4", title: "Plan Your Schedule",     desc: "Manage events, tasks and reminders in one place."         },
              { icon: "people-outline"   as const, color: "#F0427A", title: "Pair Anytime",           desc: "Add your partner from Profile whenever you're both ready." },
            ].map(f => (
              <View key={f.title} style={[S.featureRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                <View style={[S.featureIcon, { backgroundColor: f.color + "15" }]}>
                  <Ionicons name={f.icon} size={20} color={f.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.featureTitle, { color: colors.foreground }]}>{f.title}</Text>
                  <Text style={[S.featureDesc, { color: colors.mutedForeground }]}>{f.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>

        <View style={[S.bottomBar, { paddingBottom: insets.bottom + 24, backgroundColor: colors.background }]}>
          <View style={S.btnRow}>
            <Pressable style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => setChoice("none")}>
              <Ionicons name="arrow-back" size={18} color={colors.foreground} />
            </Pressable>
            <Pressable style={[S.primaryBtn, { flex: 1 }]} onPress={handleSolo}>
              <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primaryBtnGrad}>
                <Text style={S.primaryBtnText}>Start Solo</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return null;
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const makeStyles = (c: any) => StyleSheet.create({
  flex:           { flex: 1 },
  title:          { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle:       { fontSize: 15, fontWeight: "500", lineHeight: 22 },
  sectionTitle:   { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  sectionSub:     { fontSize: 13, fontWeight: "500", lineHeight: 19, marginTop: 2, marginBottom: 14 },
  optionCard:     { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, padding: 18, borderWidth: 1 },
  optionIcon:     { width: 50, height: 50, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  optionTitle:    { fontSize: 16, fontWeight: "700", marginBottom: 2 },
  optionDesc:     { fontSize: 12, lineHeight: 17 },
  codeCard:       { borderRadius: 22, padding: 28, alignItems: "center", gap: 12, borderWidth: 1.5, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 4 },
  codeLabel:      { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  codeValue:      { fontSize: 38, fontWeight: "900", letterSpacing: 8 },
  shareBtn:       { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 99, borderWidth: 1 },
  shareBtnText:   { fontSize: 13, fontWeight: "700" },
  chipGrid:       { flexDirection: "row", flexWrap: "wrap", gap: 9, marginBottom: 8 },
  chip:           { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5 },
  chipText:       { fontSize: 13 },
  badge:          { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, borderWidth: 1 },
  codeInput:      { borderRadius: 16, borderWidth: 1.5, paddingVertical: 18, fontSize: 32, fontWeight: "900", letterSpacing: 12, textAlign: "center" },
  successCard:    { backgroundColor: "#22C55E10", borderRadius: 20, padding: 28, alignItems: "center", gap: 10, borderWidth: 1 },
  successTitle:   { fontSize: 18, fontWeight: "800", color: "#22C55E", textAlign: "center" },
  successSub:     { fontSize: 13, textAlign: "center" },
  featureRow:     { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, padding: 14, borderWidth: 1 },
  featureIcon:    { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  featureTitle:   { fontSize: 14, fontWeight: "700", marginBottom: 2 },
  featureDesc:    { fontSize: 12, lineHeight: 17 },
  btnRow:         { flexDirection: "row", gap: 12 },
  backBtn:        { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  bottomBar:      { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 24, paddingTop: 16 },
  primaryBtn:     { borderRadius: 16, overflow: "hidden" },
  primaryBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, paddingHorizontal: 24 },
  primaryBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },

  // Back confirmation dialog
  confirmOverlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  confirmSheet:    { borderRadius: 24, padding: 28, marginHorizontal: 32, gap: 0, alignItems: "center", width: "88%" as any },
  confirmTitle:    { fontSize: 20, fontWeight: "800", textAlign: "center", marginBottom: 10 },
  confirmBody:     { fontSize: 14, textAlign: "center", lineHeight: 21, marginBottom: 24 },
  confirmStay:     { borderRadius: 14, paddingVertical: 14, paddingHorizontal: 40, width: "100%", alignItems: "center", marginBottom: 10 },
  confirmStayText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  confirmGo:       { borderRadius: 14, paddingVertical: 14, paddingHorizontal: 40, width: "100%", alignItems: "center", borderWidth: 1 },
  confirmGoText:   { fontSize: 15, fontWeight: "600" },
});

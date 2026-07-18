import React, { useRef, useState, useEffect } from "react";
import {
  Modal, View, Text, StyleSheet, Animated, Dimensions, Pressable, Vibration,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Avatar from "./Avatar";
import type { Challenge } from "../context/ChallengesContext";
import { useTheme } from "../context/ThemeContext";

const { width: SW } = Dimensions.get("window");
const AVATAR_SIZE = 80;
const SLIDE_DISTANCE = SW * 0.40;

// Phase flow:
//   "animating" — entrance sequence (avatars slide in, VS badge pops in, title appears)
//   "countdown"  — 3 → 2 → 1 auto-plays
//   "go"         — "GO!" text + CTA button; user must tap to proceed
type LocalPhase = "animating" | "countdown" | "go";

type Props = {
  visible:            boolean;
  challenge:          Challenge;
  myName:             string;
  myPhoto?:           string | null;
  partnerName:        string;
  partnerPhoto?:      string | null;
  currentUserId:      string;
  startAnimationAt?:  number | null; // epoch ms — syncs countdown start across both phones
  onMarkReady?:       () => Promise<void>; // kept for backward compat, no longer called
  onDismiss:          () => void;
};

export function ChallengeConfirmationScreen({
  visible, challenge,
  myName, myPhoto,
  partnerName, partnerPhoto,
  startAnimationAt,
  onDismiss,
}: Props) {
  const { colors } = useTheme();
  const [localPhase, setLocalPhase] = useState<LocalPhase>("animating");
  const [countNum,   setCountNum]   = useState<number>(3);
  const isExiting   = useRef(false);
  const pulseLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  // ── Animated values ──────────────────────────────────────────────────────────
  const myX        = useRef(new Animated.Value(-SLIDE_DISTANCE)).current;
  const partnerX   = useRef(new Animated.Value(SLIDE_DISTANCE)).current;
  const vsScale    = useRef(new Animated.Value(0)).current;
  const vsOp       = useRef(new Animated.Value(0)).current;
  const vsPulse    = useRef(new Animated.Value(1)).current;    // continuous badge pulse
  const titleScale = useRef(new Animated.Value(0.5)).current;
  const titleOp    = useRef(new Animated.Value(0)).current;
  const bgOp       = useRef(new Animated.Value(0)).current;
  const countScale = useRef(new Animated.Value(0)).current;
  const countOp    = useRef(new Animated.Value(0)).current;
  const goScale    = useRef(new Animated.Value(0.4)).current;
  const goOp       = useRef(new Animated.Value(0)).current;
  const btnScale   = useRef(new Animated.Value(0.7)).current;
  const btnOp      = useRef(new Animated.Value(0)).current;

  const timerRef = useRef<ReturnType<typeof setTimeout>  | null>(null);
  const tickRef  = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAll = () => {
    if (timerRef.current)  { clearTimeout(timerRef.current);  timerRef.current  = null; }
    if (tickRef.current)   { clearInterval(tickRef.current);  tickRef.current   = null; }
    if (pulseLoopRef.current) { pulseLoopRef.current.stop(); pulseLoopRef.current = null; }
  };

  const startVSPulse = () => {
    vsPulse.setValue(1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(vsPulse, { toValue: 1.08, duration: 750, useNativeDriver: true }),
        Animated.timing(vsPulse, { toValue: 1.0,  duration: 750, useNativeDriver: true }),
      ])
    );
    pulseLoopRef.current = loop;
    loop.start();
  };

  const animateDigit = () => {
    countScale.setValue(1.4);
    countOp.setValue(0);
    Animated.parallel([
      Animated.spring(countScale, { toValue: 1, speed: 22, bounciness: 8, useNativeDriver: true }),
      Animated.timing(countOp,   { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  };

  const startCountdown = (startAt: 3 | 2 | 1 = 3) => {
    setLocalPhase("countdown");
    setCountNum(startAt);
    animateDigit();

    let n = startAt;
    tickRef.current = setInterval(() => {
      n -= 1;
      if (n > 0) {
        setCountNum(n);
        animateDigit();
      } else {
        clearInterval(tickRef.current!);
        tickRef.current = null;

        // Show GO! — do NOT auto-dismiss
        setLocalPhase("go");
        goScale.setValue(0.4);
        goOp.setValue(0);
        btnScale.setValue(0.7);
        btnOp.setValue(0);

        Animated.parallel([
          Animated.spring(goScale, { toValue: 1, speed: 18, bounciness: 10, useNativeDriver: true }),
          Animated.timing(goOp,   { toValue: 1, duration: 120, useNativeDriver: true }),
        ]).start(() => {
          // CTA button springs in after GO! settles
          Animated.parallel([
            Animated.spring(btnScale, { toValue: 1, speed: 12, bounciness: 14, useNativeDriver: true }),
            Animated.timing(btnOp,   { toValue: 1, duration: 220, useNativeDriver: true }),
          ]).start();
        });
      }
    }, 800);
  };

  useEffect(() => {
    if (!visible) {
      clearAll();
      isExiting.current = false;
      vsPulse.setValue(1);
      setLocalPhase("animating");
      setCountNum(3);
      return;
    }

    isExiting.current = false;
    setLocalPhase("animating");
    setCountNum(3);
    myX.setValue(-SLIDE_DISTANCE);
    partnerX.setValue(SLIDE_DISTANCE);
    vsScale.setValue(0); vsOp.setValue(0); vsPulse.setValue(1);
    titleScale.setValue(0.5); titleOp.setValue(0);
    bgOp.setValue(0);
    btnScale.setValue(0.7); btnOp.setValue(0);

    Animated.sequence([
      Animated.timing(bgOp, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(myX,      { toValue: 0, speed: 18, bounciness: 6, useNativeDriver: true }),
        Animated.spring(partnerX, { toValue: 0, speed: 18, bounciness: 6, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(vsScale, { toValue: 1, speed: 22, bounciness: 14, useNativeDriver: true }),
        Animated.timing(vsOp,    { toValue: 1, duration: 180, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(titleScale, { toValue: 1, speed: 14, bounciness: 10, useNativeDriver: true }),
        Animated.timing(titleOp,    { toValue: 1, duration: 260, useNativeDriver: true }),
      ]),
    ]).start(() => {
      startVSPulse();
      // Use startAnimationAt (Firebase server time) if available so both phones
      // start the countdown at exactly the same moment.
      // If we're already past startAnimationAt (late phone), skip the countdown
      // delay and start immediately.
      const now = Date.now();
      const syncDelay = startAnimationAt
        ? Math.max(0, startAnimationAt - now)
        : 700;
      timerRef.current = setTimeout(() => {
        if (startAnimationAt && Date.now() - startAnimationAt > 3200) {
          // This phone arrived so late that the countdown would already be at GO!
          // Skip directly to the GO! phase.
          setLocalPhase("go");
          goScale.setValue(1); goOp.setValue(1);
          btnScale.setValue(1); btnOp.setValue(1);
        } else if (startAnimationAt && Date.now() - startAnimationAt > 800) {
          // Arrived during countdown — calculate which number to start at
          const elapsed = Date.now() - startAnimationAt;
          const skipNumbers = Math.floor(elapsed / 800);
          const startAt = Math.max(1, 3 - skipNumbers) as 3 | 2 | 1;
          startCountdown(startAt);
        } else {
          startCountdown();
        }
      }, syncDelay);
    });

    return clearAll;
  }, [visible]);

  const handleBeginChallenge = () => {
    if (isExiting.current) return;
    isExiting.current = true;

    // Stop pulse loop before collision
    if (pulseLoopRef.current) { pulseLoopRef.current.stop(); pulseLoopRef.current = null; }

    // Light haptic
    Vibration.vibrate(40);

    // Avatars rush inward toward the VS badge, then bounce back
    Animated.sequence([
      Animated.parallel([
        Animated.timing(myX,      { toValue:  22, duration: 120, useNativeDriver: true }),
        Animated.timing(partnerX, { toValue: -22, duration: 120, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(myX,      { toValue: 0, speed: 28, bounciness: 10, useNativeDriver: true }),
        Animated.spring(partnerX, { toValue: 0, speed: 28, bounciness: 10, useNativeDriver: true }),
      ]),
    ]).start(() => {
      Animated.timing(bgOp, { toValue: 0, duration: 380, useNativeDriver: true }).start(() => {
        onDismiss();
      });
    });
  };

  const isGT = challenge.mode === "grow_together";
  const vsGradient: readonly [string, string] = isGT
    ? [colors.purple, colors.primary]
    : [colors.primary, colors.purple];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={() => {}}
      statusBarTranslucent
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: bgOp }]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,4,14,0.93)" }]} />
        <LinearGradient
          colors={isGT ? [colors.purple + "1C", colors.primary + "14", "transparent"] : [colors.primary + "1C", colors.purple + "14", "transparent"]}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0.5 }} end={{ x: 0, y: 0 }}
        />

        <View style={S.root}>
          {/* ── Avatar row ─────────────────────────────────────────────────── */}
          <View style={S.arenaRow}>
            <Animated.View style={[S.playerSlot, { transform: [{ translateX: myX }] }]}>
              <View style={[S.avatarRing, { borderColor: colors.primary, backgroundColor: colors.primary + "18" }]}>
                <Avatar uri={myPhoto} name={myName} textSize={30} textColor="#fff" />
              </View>
              <Text style={S.playerName}>{myName}</Text>
            </Animated.View>

            {/* ── Premium VS badge ───────────────────────────────────────── */}
            <Animated.View style={[S.vsWrap, { transform: [{ scale: vsScale }], opacity: vsOp }]}>
              <Animated.View style={{ transform: [{ scale: vsPulse }] }}>
                <LinearGradient
                  colors={vsGradient}
                  style={[S.vsCircle, { shadowColor: colors.primary }]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                >
                  <Text style={S.vsText}>VS</Text>
                </LinearGradient>
              </Animated.View>
            </Animated.View>

            <Animated.View style={[S.playerSlot, { transform: [{ translateX: partnerX }] }]}>
              <View style={[S.avatarRing, { borderColor: colors.purple, backgroundColor: colors.purple + "18" }]}>
                <Avatar uri={partnerPhoto} name={partnerName} textSize={30} textColor="#fff" />
              </View>
              <Text style={S.playerName}>{partnerName}</Text>
            </Animated.View>
          </View>

          {/* ── Title ──────────────────────────────────────────────────────── */}
          <Animated.View style={[S.titleWrap, { transform: [{ scale: titleScale }], opacity: titleOp }]}>
            <Text style={S.acceptedTitle}>
              {isGT ? "Journey Begins!" : "Challenge Accepted!"}
            </Text>
            <Text style={S.challengeName} numberOfLines={2}>{challenge.title}</Text>
          </Animated.View>

          {/* ── Countdown ──────────────────────────────────────────────────── */}
          {localPhase === "countdown" && (
            <Animated.Text style={[S.countNumber, { textShadowColor: colors.primary, transform: [{ scale: countScale }], opacity: countOp }]}>
              {countNum}
            </Animated.Text>
          )}

          {/* ── GO! + CTA ──────────────────────────────────────────────────── */}
          {localPhase === "go" && (
            <View style={S.goSection}>
              <Animated.View style={{ transform: [{ scale: goScale }], opacity: goOp }}>
                <Text style={[S.goText, { textShadowColor: colors.primary }, isGT && { color: colors.purple }]}>
                  {isGT ? "LET'S GO! ❤️" : "GO! 🔥"}
                </Text>
              </Animated.View>

              <Animated.View style={[S.ctaWrap, { transform: [{ scale: btnScale }], opacity: btnOp }]}>
                <Pressable onPress={handleBeginChallenge} style={{ borderRadius: 20, overflow: "hidden" }}>
                  <LinearGradient
                    colors={vsGradient}
                    style={S.ctaBtn}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  >
                    <Text style={S.ctaBtnText}>Begin Challenge</Text>
                  </LinearGradient>
                </Pressable>
              </Animated.View>
            </View>
          )}
        </View>
      </Animated.View>
    </Modal>
  );
}

const S = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 32,
  },

  arenaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },

  playerSlot: {
    alignItems: "center",
    gap: 10,
    flex: 1,
  },

  avatarRing: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  playerName: {
    fontSize: 14,
    fontWeight: "800",
    color: "rgba(255,255,255,0.9)",
    textAlign: "center",
  },

  vsWrap: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  vsCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.7,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  vsText: {
    fontSize: 20,
    fontWeight: "900",
    color: "#fff",
    letterSpacing: 1.5,
  },

  titleWrap: { alignItems: "center", gap: 8 },
  acceptedTitle: {
    fontSize: 30, fontWeight: "900", color: "#fff",
    textAlign: "center", letterSpacing: -0.5,
  },
  challengeName: {
    fontSize: 16, fontWeight: "600",
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
  },

  countNumber: {
    fontSize: 100,
    fontWeight: "900",
    color: "#fff",
    textShadowRadius: 40,
    lineHeight: 110,
  },

  goSection: {
    alignItems: "center",
    gap: 28,
    width: "100%",
  },
  goText: {
    fontSize: 52, fontWeight: "900", color: "#fff",
    textShadowRadius: 30,
    letterSpacing: -1,
  },

  ctaWrap: { width: "100%" },
  ctaBtn: {
    paddingVertical: 20,
    paddingHorizontal: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  ctaBtnText: {
    fontSize: 20,
    fontWeight: "900",
    color: "#fff",
    letterSpacing: -0.3,
  },
});

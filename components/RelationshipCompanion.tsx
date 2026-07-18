import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Animated, StyleSheet } from "react-native";
import Svg, { Circle, Ellipse, Path, Defs, RadialGradient, Stop } from "react-native-svg";
import { COMPANION_SPECIES_DATA, CompanionSpecies, EvolutionStage } from "../context/CompanionContext";
import { CreatureSVG, SVGExpression } from "./CompanionSVG";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ── Types ──────────────────────────────────────────────────────────────────────

type CompanionSize = "small" | "float" | "medium" | "large";

// Animation state machine — add new states here as the companion grows
type AnimState =
  | "idle"
  | "wave"
  | "hop"
  | "spin"
  | "celebrate"
  | "level-up"   // bigger than celebrate: higher jump, scale burst, bright glow
  | "glow"
  | "sleep"
  | "drowsy"     // inactivity (24 h+): slow blink, half-closed
  | "tap";

export type CompanionReaction =
  | "check-in"
  | "both-check-in"
  | "devotional"
  | "challenge-log"
  | "challenge-win"
  | "date-night"
  | "milestone"
  | "prayer"
  | "workload"
  | "goal-complete"
  | "xp-gained"   // small bounce + eyes widen + sparkle
  | "level-up";   // full celebration: glow burst + high jump + confetti

type TimeOfDay = "morning" | "afternoon" | "evening" | "night";

// ── Constants ──────────────────────────────────────────────────────────────────

const SIZE_CONFIG: Record<CompanionSize, {
  orb: number; aura: number; eye: number;
  eyeSpan: number; eyeOffsetY: number; shine: number;
}> = {
  small:  { orb: 52,  aura: 74,  eye: 5,  eyeSpan: 16, eyeOffsetY: -3,  shine: 10 },
  float:  { orb: 72,  aura: 104, eye: 7,  eyeSpan: 22, eyeOffsetY: -5,  shine: 14 },
  medium: { orb: 100, aura: 140, eye: 9,  eyeSpan: 28, eyeOffsetY: -6,  shine: 20 },
  large:  { orb: 180, aura: 240, eye: 14, eyeSpan: 48, eyeOffsetY: -10, shine: 36 },
};

const LEVEL_COLORS: Record<number, { top: string; mid: string; glow: string }> = {
  1: { top: "#F0427A", mid: "#B03060", glow: "#F0427A" },
  2: { top: "#F4724A", mid: "#B04020", glow: "#F4724A" },
  3: { top: "#8B5CF6", mid: "#5B2CA6", glow: "#8B5CF6" },
  4: { top: "#06B6D4", mid: "#066094", glow: "#06B6D4" },
  5: { top: "#F59E0B", mid: "#A56008", glow: "#F59E0B" },
  6: { top: "#E8EAFF", mid: "#A0A8E0", glow: "#C0C8FF" },
};

const MOOD_EYE_STYLE: Record<string, "normal" | "happy" | "excited" | "sleepy" | "playful" | "proud" | "thinking"> = {
  happy:   "happy",
  excited: "excited",
  calm:    "normal",
  sleepy:  "sleepy",
  playful: "playful",
};

const TAP_MESSAGES = [
  "You two are doing amazing ❤️",
  "Love grows one day at a time.",
  "I'm cheering you both on! 🎉",
  "Today's a beautiful day to grow together.",
  "Every moment you share matters.",
  "You make the best team! 🌟",
  "Keep showing up for each other ✨",
  "Love is built in the small moments.",
  "You're stronger together! 💪",
  "So happy to be your companion! 🐾",
  "Adventures together are the best kind 🗺️",
  "One day at a time — you're growing! 🌱",
  "Your love story keeps getting better.",
  "Every check-in counts. You're doing it! ❤️",
  "Partnership is a superpower 🦸",
  "So happy you're both here.",
  "The best is yet to come together 🌅",
  "A little love every day adds up to everything.",
  "Ready for another adventure together?",
  "We're so happy you're back! 💕",
  "Your relationship is something special.",
  "Look how far you've come together ✨",
];

const REACTION_PARTICLES: Record<CompanionReaction, string[]> = {
  "check-in":       ["❤️", "💜", "✨"],
  "both-check-in":  ["❤️", "💕", "✨", "🎉", "⭐"],
  "devotional":     ["✨", "🙏", "💫"],
  "challenge-log":  ["💪", "⚡", "✨"],
  "challenge-win":  ["🏆", "🎉", "⭐", "✨", "🥇"],
  "date-night":     ["💕", "❤️", "🌹", "✨"],
  "milestone":      ["✨", "🎉", "💕", "⭐", "🎊"],
  "prayer":         ["🙏", "✨", "💫", "🌟"],
  "workload":       ["💪", "⚡", "✅", "✨"],
  "goal-complete":  ["⭐", "✨", "🎯", "💕"],
  "xp-gained":      ["✨", "⭐", "💫"],
  "level-up":       ["🎉", "⭐", "✨", "🌟", "🎊", "💥", "🏆"],
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function getTimeOfDay(): TimeOfDay {
  const h = new Date().getHours();
  if (h < 6)  return "night";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}

function pickRandom<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

// ── Particle system ────────────────────────────────────────────────────────────

type Particle = { id: number; emoji: string; x: number; y: Animated.Value; opacity: Animated.Value };

function useParticles(active: boolean, emojis: string[], count = 5) {
  const [particles, setParticles] = useState<Particle[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    if (!active) { setParticles([]); return; }
    const newParticles: Particle[] = Array.from({ length: count }, (_, i) => {
      const y       = new Animated.Value(0);
      const opacity = new Animated.Value(0);
      const delay   = i * 90;
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
          Animated.timing(y,       { toValue: -(40 + Math.random() * 50), duration: 900, useNativeDriver: true }),
        ]),
        Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start();
      return { id: idRef.current++, emoji: emojis[i % emojis.length], x: (i / count) * 100 - 20 + Math.random() * 30, y, opacity };
    });
    setParticles(newParticles);
    const timer = setTimeout(() => setParticles([]), 2000);
    return () => clearTimeout(timer);
  }, [active]);

  return particles;
}

// ── Pond background (otter only) ────────────────────────────────────────────────
// Replaces the plain backdrop circle with a small living pond: water gradient,
// a slow ripple, lily pads, a couple of drifting bubbles, and a reed at the edge.
// Kept minimal/elegant — future habitat unlocks (more pads, fish, fireflies,
// day/night themes) can layer on top of this without touching the otter itself.

function PondBackground({ size }: { size: number }) {
  const rippleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(rippleAnim, { toValue: 1, duration: 3400, useNativeDriver: false }),
        Animated.timing(rippleAnim, { toValue: 0, duration: 0,    useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const rippleR       = rippleAnim.interpolate({ inputRange: [0, 1], outputRange: [26, 44] });
  const rippleOpacity = rippleAnim.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
      <Defs>
        <RadialGradient id="pondWater" cx="50%" cy="40%" r="68%">
          <Stop offset="0%"   stopColor="#CFF1E8" stopOpacity={1} />
          <Stop offset="55%"  stopColor="#7FCBD4" stopOpacity={1} />
          <Stop offset="100%" stopColor="#4A93AE" stopOpacity={1} />
        </RadialGradient>
      </Defs>
      <Circle cx="50" cy="50" r="49" fill="url(#pondWater)" />

      {/* Soft surface highlight */}
      <Ellipse cx="40" cy="30" rx="22" ry="9" fill="#FFFFFF" opacity={0.16} />

      {/* Gentle ripple around the otter */}
      <AnimatedCircle cx="50" cy="58" r={rippleR as any} stroke="#FFFFFF" strokeWidth="1.1" fill="none" opacity={rippleOpacity as any} />

      {/* Lily pads */}
      <Path d="M13,72 Q9,64 17,62 Q25,64 21,72 Q17,76 13,72 Z" fill="#4F9E6B" opacity={0.85} />
      <Path d="M14,71 L19,66" stroke="#3D7E55" strokeWidth="0.7" />
      <Path d="M83,27 Q79,20 87,18 Q94,20 91,27 Q87,31 83,27 Z" fill="#4F9E6B" opacity={0.8} />
      <Path d="M84,26 L89,21" stroke="#3D7E55" strokeWidth="0.7" />

      {/* Drifting bubbles */}
      <Circle cx="78" cy="70" r="1.5" fill="#FFFFFF" opacity={0.45} />
      <Circle cx="83" cy="76" r="1"   fill="#FFFFFF" opacity={0.35} />
      <Circle cx="19" cy="40" r="1.2" fill="#FFFFFF" opacity={0.35} />

      {/* Reed at the edge */}
      <Path d="M7,93 C9,80 6,70 10,59" stroke="#3D7E55" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity={0.5} />
      <Path d="M13,95 C15,83 11,75 15,65" stroke="#4F9E6B" strokeWidth="1.3" fill="none" strokeLinecap="round" opacity={0.45} />
    </Svg>
  );
}

// ── Eyes component ─────────────────────────────────────────────────────────────

function Eyes({
  style, color, orb, eye, eyeSpan, eyeOffsetY, blinkAnim, lookX,
}: {
  style: string; color: string; orb: number; eye: number;
  eyeSpan: number; eyeOffsetY: number; blinkAnim: Animated.Value; lookX: Animated.Value;
}) {
  const top    = orb * 0.42 + eyeOffsetY;
  const leftX  = (orb - eyeSpan) / 2 - eye / 2;
  const rightX = (orb + eyeSpan) / 2 - eye / 2;

  if (style === "sleepy") {
    return (
      <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ translateX: lookX }] }}>
        <Animated.View style={{ position: "absolute", top, left: leftX,  width: eye, height: eye * 0.45, backgroundColor: color, borderRadius: 99, opacity: 0.85, transform: [{ scaleY: blinkAnim }] }} />
        <Animated.View style={{ position: "absolute", top, left: rightX, width: eye, height: eye * 0.45, backgroundColor: color, borderRadius: 99, opacity: 0.85, transform: [{ scaleY: blinkAnim }] }} />
      </Animated.View>
    );
  }
  if (style === "excited") {
    const big = eye * 1.3;
    return (
      <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ translateX: lookX }] }}>
        <Animated.View style={{ position: "absolute", top: top - (big - eye) / 2, left: leftX  - (big - eye) / 2, width: big, height: big, backgroundColor: color, borderRadius: 99, transform: [{ scaleY: blinkAnim }] }} />
        <Animated.View style={{ position: "absolute", top: top - (big - eye) / 2, left: rightX - (big - eye) / 2, width: big, height: big, backgroundColor: color, borderRadius: 99, transform: [{ scaleY: blinkAnim }] }} />
      </Animated.View>
    );
  }
  if (style === "playful") {
    return (
      <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ translateX: lookX }] }}>
        <Text style={{ position: "absolute", top: top - eye * 0.15, left: leftX  - eye * 0.4, fontSize: eye * 1.5, lineHeight: eye * 1.6 }}>♥</Text>
        <Text style={{ position: "absolute", top: top - eye * 0.15, left: rightX - eye * 0.4, fontSize: eye * 1.5, lineHeight: eye * 1.6 }}>♥</Text>
      </Animated.View>
    );
  }
  if (style === "proud") {
    return (
      <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ translateX: lookX }] }}>
        <Animated.View style={{ position: "absolute", top, left: leftX,  width: eye, height: eye, backgroundColor: color, borderRadius: 99, transform: [{ scaleY: blinkAnim }] }} />
        <Animated.View style={{ position: "absolute", top, left: rightX, width: eye, height: eye, backgroundColor: color, borderRadius: 99, transform: [{ scaleY: blinkAnim }] }} />
        {/* Star sparkle above right eye */}
        <Text style={{ position: "absolute", top: top - eye * 1.2, left: rightX - eye * 0.2, fontSize: eye * 1.0 }}>⭐</Text>
      </Animated.View>
    );
  }
  if (style === "thinking") {
    return (
      <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ translateX: lookX }] }}>
        <Animated.View style={{ position: "absolute", top, left: leftX,  width: eye, height: eye, backgroundColor: color, borderRadius: 99, transform: [{ scaleY: blinkAnim }] }} />
        <Animated.View style={{ position: "absolute", top: top + eye * 0.1, left: rightX, width: eye * 1.1, height: eye * 0.7, backgroundColor: color, borderRadius: 99, transform: [{ scaleY: blinkAnim }] }} />
        {/* Thought dot */}
        <Text style={{ position: "absolute", top: top - eye * 1.5, left: orb * 0.55, fontSize: eye * 1.2 }}>💭</Text>
      </Animated.View>
    );
  }
  // normal + happy
  return (
    <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ translateX: lookX }] }}>
      <Animated.View style={{ position: "absolute", top, left: leftX,  width: eye, height: eye, backgroundColor: color, borderRadius: 99, transform: [{ scaleY: blinkAnim }] }} />
      <Animated.View style={{ position: "absolute", top, left: rightX, width: eye, height: eye, backgroundColor: color, borderRadius: 99, transform: [{ scaleY: blinkAnim }] }} />
      {style === "happy" && (
        <View style={{
          position: "absolute",
          top: top + eye * 1.1,
          left: orb * 0.32,
          width: orb * 0.36,
          height: eye * 0.55,
          borderBottomLeftRadius: 999,
          borderBottomRightRadius: 999,
          backgroundColor: "rgba(255,255,255,0.45)",
        }} />
      )}
    </Animated.View>
  );
}

// ── Main companion component ───────────────────────────────────────────────────

type CompanionProps = {
  size:             CompanionSize;
  level:            number;
  mood:             string;
  accessory?:       string;
  onPress?:         () => void;
  showXPBadge?:     boolean;
  xpAmount?:        number;
  species?:         CompanionSpecies | null;
  evolutionStage?:  EvolutionStage;
  reaction?:        CompanionReaction;
  contextHint?:     string;
  companionColor?:  string | null;
  lastActivityTs?:  number; // epoch ms — triggers drowsy state after 24 h of no activity
};

export function RelationshipCompanion({
  size, level, mood, accessory = "none", onPress, showXPBadge, xpAmount,
  species, evolutionStage, reaction, contextHint, companionColor, lastActivityTs,
}: CompanionProps) {
  const dim        = SIZE_CONFIG[size];
  const colors     = LEVEL_COLORS[Math.min(level, 6)] ?? LEVEL_COLORS[1];
  const eyeStyle   = MOOD_EYE_STYLE[mood] ?? "normal";
  const speciesData = species ? COMPANION_SPECIES_DATA.find(s => s.key === species) ?? null : null;
  const stage      = evolutionStage ?? "adult";
  const isEgg      = stage === "egg";
  const timeOfDay  = getTimeOfDay();

  const [animState,   setAnimState]   = useState<AnimState>(timeOfDay === "night" ? "sleep" : "idle");
  const [tapMsgIdx,   setTapMsgIdx]   = useState(0);
  const [showTapMsg,  setShowTapMsg]  = useState(false);
  const [particlesOn, setParticlesOn] = useState(false);
  const [particleEmojis, setParticleEmojis] = useState<string[]>(["✨"]);
  const [currentEyeStyle, setCurrentEyeStyle] = useState(eyeStyle);

  // ── Animated values ──────────────────────────────────────────────────────────

  // Core idle
  const floatAnim    = useRef(new Animated.Value(0)).current;
  const pulseAnim    = useRef(new Animated.Value(1)).current;
  const glowOpacity  = useRef(new Animated.Value(0.2)).current;

  // Reaction transforms
  const rotateAnim   = useRef(new Animated.Value(0)).current;
  const reactionY    = useRef(new Animated.Value(0)).current;
  const reactionScale = useRef(new Animated.Value(1)).current;
  const squishX      = useRef(new Animated.Value(1)).current;
  const squishY      = useRef(new Animated.Value(1)).current;

  // Eyes
  const blinkAnim    = useRef(new Animated.Value(1)).current;
  const lookX        = useRef(new Animated.Value(0)).current;

  // XP badge
  const xpFade       = useRef(new Animated.Value(0)).current;
  const xpSlide      = useRef(new Animated.Value(0)).current;

  // Tap message
  const tapMsgOpacity = useRef(new Animated.Value(0)).current;

  // Zzz particles for sleep
  const zzzOpacity   = useRef(new Animated.Value(0)).current;
  const zzzY         = useRef(new Animated.Value(0)).current;

  const particles = useParticles(particlesOn, particleEmojis, 6);

  // ── Animation refs for cleanup ───────────────────────────────────────────────

  const idleAnimRef  = useRef<Animated.CompositeAnimation | null>(null);
  const blinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lookTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const yawnTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Idle animation loop ───────────────────────────────────────────────────────

  const startIdle = useCallback(() => {
    const isNight    = timeOfDay === "night";
    const isMorning  = timeOfDay === "morning";
    const floatDist  = isNight ? -3 : isMorning ? -12 : -8;
    const floatSpeed = isNight ? 3000 : isMorning ? 1800 : 2200;
    const pulseMax   = isNight ? 1.02 : isMorning ? 1.08 : 1.055;
    const pulseSpeed = isNight ? 4000 : isMorning ? 2000 : 3000;

    idleAnimRef.current?.stop();
    idleAnimRef.current = Animated.parallel([
      Animated.loop(Animated.sequence([
        Animated.timing(floatAnim,   { toValue: floatDist, duration: floatSpeed, useNativeDriver: true }),
        Animated.timing(floatAnim,   { toValue: 0,         duration: floatSpeed, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(pulseAnim,   { toValue: pulseMax,  duration: pulseSpeed, useNativeDriver: true }),
        Animated.timing(pulseAnim,   { toValue: 1.0,       duration: pulseSpeed, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(glowOpacity, { toValue: 0.55, duration: 1900, useNativeDriver: true }),
        Animated.timing(glowOpacity, { toValue: 0.15, duration: 1900, useNativeDriver: true }),
      ])),
    ]);
    idleAnimRef.current.start();
  }, [timeOfDay, floatAnim, pulseAnim, glowOpacity]);

  // ── Blink timer ───────────────────────────────────────────────────────────────

  const scheduleBlink = useCallback(() => {
    if (blinkTimerRef.current) clearTimeout(blinkTimerRef.current);
    const isNight = timeOfDay === "night";
    if (isNight) {
      blinkAnim.setValue(0.05);
      return;
    }
    const delay = 3000 + Math.random() * 4000;
    blinkTimerRef.current = setTimeout(() => {
      Animated.sequence([
        Animated.timing(blinkAnim, { toValue: 0.05, duration: 70, useNativeDriver: true }),
        Animated.timing(blinkAnim, { toValue: 1.0,  duration: 80, useNativeDriver: true }),
      ]).start();
      scheduleBlink();
    }, delay);
  }, [timeOfDay, blinkAnim]);

  // ── Look-around timer ─────────────────────────────────────────────────────────

  const scheduleLook = useCallback(() => {
    if (lookTimerRef.current) clearTimeout(lookTimerRef.current);
    if (timeOfDay === "night") return;
    const delay = 8000 + Math.random() * 8000;
    lookTimerRef.current = setTimeout(() => {
      const dir = (Math.random() > 0.5 ? 1 : -1) * (dim.eye * 1.5);
      Animated.sequence([
        Animated.timing(lookX, { toValue: dir, duration: 250, useNativeDriver: true }),
        Animated.delay(1000 + Math.random() * 1500),
        Animated.timing(lookX, { toValue: 0,   duration: 250, useNativeDriver: true }),
      ]).start();
      scheduleLook();
    }, delay);
  }, [timeOfDay, dim.eye, lookX]);

  // ── Evening yawn ──────────────────────────────────────────────────────────────

  const scheduleYawn = useCallback(() => {
    if (yawnTimerRef.current) clearTimeout(yawnTimerRef.current);
    if (timeOfDay !== "evening") return;
    yawnTimerRef.current = setTimeout(() => {
      Animated.sequence([
        Animated.timing(squishY, { toValue: 0.85, duration: 400, useNativeDriver: true }),
        Animated.timing(squishX, { toValue: 1.15, duration: 400, useNativeDriver: true }),
        Animated.delay(300),
        Animated.parallel([
          Animated.timing(squishY, { toValue: 1.0, duration: 300, useNativeDriver: true }),
          Animated.timing(squishX, { toValue: 1.0, duration: 300, useNativeDriver: true }),
        ]),
      ]).start();
      scheduleYawn();
    }, 20000 + Math.random() * 20000);
  }, [timeOfDay, squishX, squishY]);

  // ── Sleep Zzz ────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (timeOfDay !== "night") {
      zzzOpacity.setValue(0);
      return;
    }
    Animated.loop(Animated.sequence([
      Animated.timing(zzzOpacity, { toValue: 1,  duration: 800,  useNativeDriver: true }),
      Animated.timing(zzzY,       { toValue: -30, duration: 2000, useNativeDriver: true }),
      Animated.timing(zzzOpacity, { toValue: 0,  duration: 400,  useNativeDriver: true }),
      Animated.delay(600),
      Animated.timing(zzzY, { toValue: 0, duration: 0, useNativeDriver: true }),
    ])).start();
    return () => { zzzOpacity.setValue(0); };
  }, [timeOfDay]);

  // ── Idle + behavior timers startup ──────────────────────────────────────────

  useEffect(() => {
    startIdle();
    scheduleBlink();
    scheduleLook();
    scheduleYawn();
    return () => {
      idleAnimRef.current?.stop();
      if (blinkTimerRef.current) clearTimeout(blinkTimerRef.current);
      if (lookTimerRef.current)  clearTimeout(lookTimerRef.current);
      if (yawnTimerRef.current)  clearTimeout(yawnTimerRef.current);
    };
  }, [size, timeOfDay]);

  // ── Inactivity → drowsy after 24 h ─────────────────────────────────────────

  useEffect(() => {
    if (!lastActivityTs) return;
    const THRESHOLD = 24 * 60 * 60 * 1000;
    if (Date.now() - lastActivityTs > THRESHOLD && animState === "idle") {
      setAnimState("drowsy");
      setCurrentEyeStyle("sleepy");
      // Slow the float animation to a near-stop
      idleAnimRef.current?.stop();
      idleAnimRef.current = Animated.loop(Animated.sequence([
        Animated.timing(floatAnim,   { toValue: -3, duration: 4000, useNativeDriver: true }),
        Animated.timing(floatAnim,   { toValue: 0,  duration: 4000, useNativeDriver: true }),
      ]));
      idleAnimRef.current.start();
    }
  }, [lastActivityTs]);

  // Map animState → SVGExpression passed to species SVG
  const svgExpression: SVGExpression =
    animState === "celebrate" || animState === "level-up" || animState === "hop" || animState === "tap"
      ? "excited"
    : animState === "glow" || animState === "wave" || animState === "spin"
      ? "happy"
    : animState === "sleep" || animState === "drowsy"
      ? "sleepy"
    : "normal";

  // ── XP badge ─────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!showXPBadge || !xpAmount) return;
    xpSlide.setValue(0);
    xpFade.setValue(1);
    Animated.parallel([
      Animated.timing(xpSlide, { toValue: -(dim.orb * 0.6), duration: 1400, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(xpFade, { toValue: 0, duration: 700, useNativeDriver: true }),
      ]),
    ]).start();
  }, [showXPBadge, xpAmount]);

  // ── Reaction handler ──────────────────────────────────────────────────────────

  const triggerReaction = useCallback((r: CompanionReaction) => {
    const emojis = species === "otter" && r === "challenge-win"
      ? ["💦", "🎉", "⭐", "✨", "🥇"]
      : REACTION_PARTICLES[r];
    setParticleEmojis(emojis);
    setParticlesOn(false);

    switch (r) {
      case "check-in": {
        setAnimState("wave");
        setCurrentEyeStyle("happy");
        Animated.sequence([
          Animated.timing(rotateAnim, { toValue: 20,  duration: 200, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: -18, duration: 200, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: 15,  duration: 180, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: -12, duration: 180, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: 0,   duration: 200, useNativeDriver: true }),
        ]).start(() => {
          setAnimState("idle");
          setCurrentEyeStyle(eyeStyle);
        });
        setTimeout(() => setParticlesOn(true), 200);
        break;
      }
      // Challenge completed: one full spin, then a small celebration bounce + confetti
      case "challenge-win": {
        setAnimState("spin");
        setCurrentEyeStyle("happy");
        setParticlesOn(true);
        Animated.sequence([
          Animated.timing(rotateAnim, { toValue: 360, duration: 560, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: 0,   duration: 0,   useNativeDriver: true }),
          Animated.parallel([
            Animated.timing(reactionY, { toValue: -16,  duration: 200, useNativeDriver: true }),
            Animated.timing(squishY,   { toValue: 0.88, duration: 100, useNativeDriver: true }),
            Animated.timing(squishX,   { toValue: 1.12, duration: 100, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(reactionY, { toValue: 0,    duration: 240, useNativeDriver: true }),
            Animated.timing(squishY,   { toValue: 1.0,  duration: 180, useNativeDriver: true }),
            Animated.timing(squishX,   { toValue: 1.0,  duration: 180, useNativeDriver: true }),
          ]),
        ]).start(() => {
          setAnimState("idle");
          setCurrentEyeStyle(eyeStyle);
        });
        break;
      }
      case "both-check-in":
      case "milestone": {
        setAnimState("celebrate");
        setCurrentEyeStyle("excited");
        setParticlesOn(true);
        Animated.sequence([
          Animated.parallel([
            Animated.spring(reactionScale, { toValue: 1.25, useNativeDriver: true, tension: 200, friction: 5 }),
            Animated.timing(reactionY, { toValue: -28, duration: 300, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(reactionY, { toValue: 0, duration: 400, useNativeDriver: true }),
            Animated.spring(reactionScale, { toValue: 1.0, useNativeDriver: true, tension: 150, friction: 8 }),
          ]),
          Animated.delay(600),
          // Second hop
          Animated.parallel([
            Animated.timing(reactionY, { toValue: -18, duration: 220, useNativeDriver: true }),
            Animated.timing(squishY, { toValue: 0.85, duration: 100, useNativeDriver: true }),
            Animated.timing(squishX, { toValue: 1.15, duration: 100, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(reactionY, { toValue: 0, duration: 260, useNativeDriver: true }),
            Animated.timing(squishY, { toValue: 1.0, duration: 200, useNativeDriver: true }),
            Animated.timing(squishX, { toValue: 1.0, duration: 200, useNativeDriver: true }),
          ]),
        ]).start(() => {
          setAnimState("idle");
          setCurrentEyeStyle(eyeStyle);
        });
        break;
      }
      case "devotional": {
        setAnimState("glow");
        setCurrentEyeStyle("happy");
        setParticlesOn(true);
        Animated.sequence([
          Animated.timing(glowOpacity, { toValue: 0.9, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim,   { toValue: 1.12, duration: 400, useNativeDriver: true }),
          Animated.timing(pulseAnim,   { toValue: 1.0,  duration: 400, useNativeDriver: true }),
          Animated.timing(glowOpacity, { toValue: 0.2,  duration: 800, useNativeDriver: true }),
        ]).start(() => {
          setAnimState("idle");
          setCurrentEyeStyle(eyeStyle);
        });
        break;
      }
      case "challenge-log": {
        setAnimState("hop");
        setCurrentEyeStyle("excited");
        Animated.sequence([
          Animated.parallel([
            Animated.timing(reactionY, { toValue: -22, duration: 220, useNativeDriver: true }),
            Animated.timing(squishY,   { toValue: 0.85, duration: 100, useNativeDriver: true }),
            Animated.timing(squishX,   { toValue: 1.15, duration: 100, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(reactionY, { toValue: 0,   duration: 260, useNativeDriver: true }),
            Animated.timing(squishY,   { toValue: 1.0, duration: 200, useNativeDriver: true }),
            Animated.timing(squishX,   { toValue: 1.0, duration: 200, useNativeDriver: true }),
          ]),
        ]).start(() => {
          setAnimState("idle");
          setCurrentEyeStyle(eyeStyle);
        });
        setParticlesOn(true);
        break;
      }
      case "date-night": {
        setAnimState("spin");
        setCurrentEyeStyle("playful");
        setParticlesOn(true);
        Animated.sequence([
          Animated.timing(rotateAnim, { toValue: 360, duration: 600, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: 0,   duration: 0,   useNativeDriver: true }),
        ]).start(() => {
          setAnimState("idle");
          setCurrentEyeStyle(eyeStyle);
        });
        break;
      }
      case "prayer": {
        setAnimState("glow");
        setCurrentEyeStyle("calm" as any);
        setParticlesOn(true);
        Animated.sequence([
          Animated.timing(glowOpacity, { toValue: 1.0,  duration: 800,  useNativeDriver: true }),
          Animated.timing(pulseAnim,   { toValue: 1.08, duration: 600,  useNativeDriver: true }),
          Animated.timing(pulseAnim,   { toValue: 1.0,  duration: 600,  useNativeDriver: true }),
          Animated.timing(glowOpacity, { toValue: 0.2,  duration: 1200, useNativeDriver: true }),
        ]).start(() => { setAnimState("idle"); setCurrentEyeStyle(eyeStyle); });
        break;
      }
      case "workload":
      case "goal-complete": {
        setAnimState("hop");
        setCurrentEyeStyle("excited");
        setParticlesOn(true);
        Animated.sequence([
          Animated.parallel([
            Animated.timing(reactionY,    { toValue: -20,  duration: 200, useNativeDriver: true }),
            Animated.timing(squishY,      { toValue: 0.85, duration: 100, useNativeDriver: true }),
            Animated.timing(squishX,      { toValue: 1.15, duration: 100, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(reactionY,    { toValue: 0,    duration: 240, useNativeDriver: true }),
            Animated.timing(squishY,      { toValue: 1.0,  duration: 180, useNativeDriver: true }),
            Animated.timing(squishX,      { toValue: 1.0,  duration: 180, useNativeDriver: true }),
          ]),
          Animated.delay(200),
          Animated.parallel([
            Animated.timing(reactionY,    { toValue: -14,  duration: 180, useNativeDriver: true }),
            Animated.timing(squishY,      { toValue: 0.9,  duration: 90,  useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(reactionY,    { toValue: 0,    duration: 200, useNativeDriver: true }),
            Animated.timing(squishY,      { toValue: 1.0,  duration: 160, useNativeDriver: true }),
          ]),
        ]).start(() => { setAnimState("idle"); setCurrentEyeStyle(eyeStyle); });
        break;
      }

      // Small happy bounce + widen eyes + sparkle
      case "xp-gained": {
        setAnimState("hop");
        setCurrentEyeStyle("excited");
        setParticlesOn(true);
        Animated.sequence([
          Animated.parallel([
            Animated.spring(reactionScale, { toValue: 1.14, useNativeDriver: true, tension: 300, friction: 5 }),
            Animated.timing(reactionY,     { toValue: -18,  duration: 180, useNativeDriver: true }),
            Animated.timing(squishY,       { toValue: 0.88, duration: 90,  useNativeDriver: true }),
            Animated.timing(squishX,       { toValue: 1.12, duration: 90,  useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.spring(reactionScale, { toValue: 1.0,  useNativeDriver: true, tension: 200, friction: 8 }),
            Animated.timing(reactionY,     { toValue: 0,    duration: 220, useNativeDriver: true }),
            Animated.timing(squishY,       { toValue: 1.0,  duration: 180, useNativeDriver: true }),
            Animated.timing(squishX,       { toValue: 1.0,  duration: 180, useNativeDriver: true }),
          ]),
        ]).start(() => { setAnimState("idle"); setCurrentEyeStyle(eyeStyle); });
        break;
      }

      // Full level-up: glow burst + high jump + scale to 1.35 + big confetti
      case "level-up": {
        setAnimState("level-up");
        setCurrentEyeStyle("excited");
        setParticlesOn(true);
        Animated.sequence([
          // Scale up and glow surge
          Animated.parallel([
            Animated.spring(reactionScale, { toValue: 1.35, useNativeDriver: true, tension: 160, friction: 4 }),
            Animated.timing(glowOpacity,   { toValue: 1.0,  duration: 400, useNativeDriver: true }),
            Animated.timing(reactionY,     { toValue: -48,  duration: 400, useNativeDriver: true }),
            Animated.timing(squishY,       { toValue: 0.8,  duration: 200, useNativeDriver: true }),
            Animated.timing(squishX,       { toValue: 1.2,  duration: 200, useNativeDriver: true }),
          ]),
          // Land and bounce
          Animated.parallel([
            Animated.spring(reactionScale, { toValue: 1.0,  useNativeDriver: true, tension: 120, friction: 6 }),
            Animated.timing(reactionY,     { toValue: 0,    duration: 500, useNativeDriver: true }),
            Animated.timing(squishY,       { toValue: 1.0,  duration: 300, useNativeDriver: true }),
            Animated.timing(squishX,       { toValue: 1.0,  duration: 300, useNativeDriver: true }),
          ]),
          Animated.delay(400),
          // Second celebratory hop
          Animated.parallel([
            Animated.timing(reactionY,   { toValue: -28, duration: 260, useNativeDriver: true }),
            Animated.timing(squishY,     { toValue: 0.85, duration: 120, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(reactionY,   { toValue: 0,   duration: 320, useNativeDriver: true }),
            Animated.timing(squishY,     { toValue: 1.0, duration: 240, useNativeDriver: true }),
          ]),
          // Glow fade
          Animated.timing(glowOpacity, { toValue: 0.2, duration: 900, useNativeDriver: true }),
        ]).start(() => { setAnimState("idle"); setCurrentEyeStyle(eyeStyle); });
        // Fire a second particle wave mid-animation
        setTimeout(() => setParticlesOn(true), 800);
        break;
      }
    }
  }, [eyeStyle, rotateAnim, reactionY, reactionScale, squishX, squishY, pulseAnim, glowOpacity, species]);

  useEffect(() => {
    if (reaction) triggerReaction(reaction);
  }, [reaction]);

  // ── Tap handler ───────────────────────────────────────────────────────────────

  const handleTap = useCallback(() => {
    setShowTapMsg(true);
    setTapMsgIdx(i => (i + 1) % TAP_MESSAGES.length);
    tapMsgOpacity.setValue(1);

    Animated.parallel([
      Animated.spring(reactionScale, { toValue: 1.18, useNativeDriver: true, tension: 280, friction: 5 }),
    ]).start(() => {
      Animated.spring(reactionScale, { toValue: 1.0, useNativeDriver: true, tension: 200, friction: 8 }).start();
    });

    setTimeout(() => {
      Animated.timing(tapMsgOpacity, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => setShowTapMsg(false));
    }, 2200);

    onPress?.();
  }, [onPress, tapMsgOpacity, reactionScale]);

  // ── Rotate interpolation ─────────────────────────────────────────────────────

  const rotateDeg = rotateAnim.interpolate({ inputRange: [0, 360], outputRange: ["0deg", "360deg"] });
  const rotateDegWave = rotateAnim.interpolate({ inputRange: [-20, 0, 20], outputRange: ["-20deg", "0deg", "20deg"] });

  // ── Body ──────────────────────────────────────────────────────────────────────

  // Egg stage
  if (isEgg && speciesData) {
    const eggGlowColor = speciesData.eggGlow;
    const content = (
      <Animated.View style={{
        width: dim.aura, height: dim.aura, alignItems: "center", justifyContent: "center",
        transform: [{ translateY: floatAnim }, { translateY: reactionY }],
      }}>
        <Animated.View style={{
          position: "absolute", width: dim.aura, height: dim.aura,
          borderRadius: dim.aura / 2, backgroundColor: eggGlowColor + "22",
          opacity: glowOpacity,
        }} />
        <Animated.View style={{ transform: [{ scale: pulseAnim }, { rotate: rotateDegWave }] }}>
          <Text style={{ fontSize: dim.orb * 0.82, lineHeight: dim.orb }}>🥚</Text>
        </Animated.View>
        {/* Zzz night */}
        {timeOfDay === "night" && (
          <Animated.Text style={{ position: "absolute", top: 0, right: 4, fontSize: dim.eye * 2, opacity: zzzOpacity, transform: [{ translateY: zzzY }] }}>
            💤
          </Animated.Text>
        )}
        <XPBadge xpAmount={xpAmount} xpFade={xpFade} xpSlide={xpSlide} orb={dim.orb} />
      </Animated.View>
    );
    return onPress
      ? <Pressable onPress={handleTap} hitSlop={8}>{content}</Pressable>
      : content;
  }

  // Species SVG stage (baby+)
  if (speciesData && !isEgg) {
    const sc         = speciesData.colors;
    // Use ceremony-chosen color, fall back to species default
    const creatureColor = companionColor ?? sc.top;

    const content = (
      <View style={{ width: dim.aura, height: dim.aura, alignItems: "center", justifyContent: "center" }}>
        <Animated.View style={{
          alignItems: "center", justifyContent: "center",
          transform: [
            { translateY: floatAnim },
            { translateY: reactionY },
            { rotate: animState === "wave" || animState === "tap" ? rotateDegWave : animState === "spin" ? rotateDeg : "0deg" },
            { scale: reactionScale },
            { scaleX: squishX },
            { scaleY: squishY },
          ],
        }}>
          {species === "otter" ? (
            <View style={{ position: "absolute", width: dim.aura * 0.86, height: dim.aura * 0.86, borderRadius: dim.aura / 2, overflow: "hidden" }}>
              <PondBackground size={dim.aura * 0.86} />
              <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: creatureColor + "33", opacity: glowOpacity }} />
            </View>
          ) : (
            <Animated.View style={{ position: "absolute", width: dim.aura * 0.8, height: dim.aura * 0.8, borderRadius: dim.aura / 2, backgroundColor: (creatureColor) + "1A", opacity: glowOpacity }} />
          )}
          <Animated.View style={{
            transform: [{ scale: pulseAnim }],
            shadowColor: creatureColor, shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.45, shadowRadius: dim.orb * 0.18, elevation: 10,
          }}>
            <CreatureSVG
              species={species!}
              color={creatureColor}
              size={dim.orb}
              stage={stage}
              expression={svgExpression}
            />
          </Animated.View>
          {/* Accessory */}
          <AccessoryOverlay accessory={accessory} dim={dim} />
        </Animated.View>

        {/* Context hint (heroType-aware item) */}
        {contextHint && (
          <View style={{ position: "absolute", top: dim.aura * 0.05, left: dim.aura * 0.02 }}>
            <Text style={{ fontSize: dim.eye * 2.4 }}>{contextHint}</Text>
          </View>
        )}

        {/* Particles */}
        {particles.map(p => (
          <Animated.Text key={p.id} style={{
            position: "absolute",
            bottom: dim.aura * 0.3,
            left: dim.aura / 2 + p.x,
            fontSize: dim.eye * 2.2,
            opacity: p.opacity,
            transform: [{ translateY: p.y }],
          }}>
            {p.emoji}
          </Animated.Text>
        ))}

        {/* Night Zzz */}
        {timeOfDay === "night" && (
          <Animated.Text style={{
            position: "absolute", top: 0, right: 4,
            fontSize: dim.eye * 2, opacity: zzzOpacity, transform: [{ translateY: zzzY }],
          }}>
            💤
          </Animated.Text>
        )}

        {/* Tap message */}
        {showTapMsg && (
          <Animated.View style={{
            position: "absolute", bottom: dim.aura + 8, left: -60, right: -60,
            backgroundColor: "rgba(0,0,0,0.7)", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7,
            opacity: tapMsgOpacity, alignItems: "center",
          }}>
            <Text style={{ color: "#fff", fontSize: 11, textAlign: "center", fontWeight: "600" }}>
              {TAP_MESSAGES[tapMsgIdx]}
            </Text>
          </Animated.View>
        )}
        <XPBadge xpAmount={xpAmount} xpFade={xpFade} xpSlide={xpSlide} orb={dim.orb} />
      </View>
    );

    return onPress
      ? <Pressable onPress={handleTap} hitSlop={8}>{content}</Pressable>
      : content;
  }

  // ── Orb companion (no species) ────────────────────────────────────────────────

  const content = (
    <View style={{ width: dim.aura, height: dim.aura, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{
        alignItems: "center", justifyContent: "center",
        transform: [
          { translateY: floatAnim },
          { translateY: reactionY },
          { rotate: animState === "wave" ? rotateDegWave : animState === "spin" ? rotateDeg : "0deg" },
          { scale: reactionScale },
          { scaleX: squishX },
          { scaleY: squishY },
        ],
      }}>
        {/* Outer aura */}
        <Animated.View style={{
          position: "absolute",
          width: dim.aura, height: dim.aura, borderRadius: dim.aura / 2,
          backgroundColor: colors.glow + "28",
          opacity: glowOpacity,
        }} />

        {/* Accessory above */}
        <AccessoryOverlay accessory={accessory} dim={dim} />

        {/* Core orb */}
        <Animated.View style={{
          width: dim.orb, height: dim.orb, borderRadius: dim.orb / 2,
          transform: [{ scale: pulseAnim }],
          overflow: "hidden",
          shadowColor: colors.glow,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.55,
          shadowRadius: dim.orb * 0.2,
          elevation: 12,
        }}>
          <View style={{ position: "absolute", inset: 0, backgroundColor: colors.mid, borderRadius: dim.orb / 2 }} />
          <View style={{
            position: "absolute", top: 0, left: 0, right: 0, height: "55%",
            backgroundColor: colors.top,
            borderTopLeftRadius: dim.orb / 2, borderTopRightRadius: dim.orb / 2, opacity: 0.95,
          }} />
          <View style={{
            position: "absolute",
            top: dim.orb * 0.12, left: dim.orb * 0.15,
            width: dim.shine, height: dim.shine * 0.75,
            backgroundColor: "rgba(255,255,255,0.38)",
            borderRadius: 999,
          }} />
          {/* Eyes */}
          <Eyes
            style={currentEyeStyle}
            color="rgba(255,255,255,0.95)"
            orb={dim.orb}
            eye={dim.eye}
            eyeSpan={dim.eyeSpan}
            eyeOffsetY={dim.eyeOffsetY}
            blinkAnim={blinkAnim}
            lookX={lookX}
          />
          {/* Night overlay tint */}
          {timeOfDay === "night" && (
            <View style={{ position: "absolute", inset: 0, backgroundColor: "#1A2A4A60", borderRadius: dim.orb / 2 }} />
          )}
        </Animated.View>
      </Animated.View>

      {/* Context hint */}
      {contextHint && (
        <View style={{ position: "absolute", top: dim.aura * 0.05, left: dim.aura * 0.02 }}>
          <Text style={{ fontSize: dim.eye * 2.4 }}>{contextHint}</Text>
        </View>
      )}

      {/* Particles */}
      {particles.map(p => (
        <Animated.Text key={p.id} style={{
          position: "absolute",
          bottom: dim.aura * 0.35,
          left: dim.aura / 2 + p.x,
          fontSize: dim.eye * 2.2,
          opacity: p.opacity,
          transform: [{ translateY: p.y }],
        }}>
          {p.emoji}
        </Animated.Text>
      ))}

      {/* Night Zzz */}
      {timeOfDay === "night" && (
        <Animated.Text style={{
          position: "absolute", top: dim.aura * 0.05, right: dim.aura * 0.12,
          fontSize: dim.eye * 2.2, opacity: zzzOpacity,
          transform: [{ translateY: zzzY }],
        }}>
          💤
        </Animated.Text>
      )}

      {/* Tap message */}
      {showTapMsg && (
        <Animated.View style={{
          position: "absolute", bottom: dim.aura + 8, left: -60, right: -60,
          backgroundColor: "rgba(0,0,0,0.72)", borderRadius: 12,
          paddingHorizontal: 10, paddingVertical: 7,
          opacity: tapMsgOpacity, alignItems: "center",
        }}>
          <Text style={{ color: "#fff", fontSize: 11, textAlign: "center", fontWeight: "600" }}>
            {TAP_MESSAGES[tapMsgIdx]}
          </Text>
        </Animated.View>
      )}

      <XPBadge xpAmount={xpAmount} xpFade={xpFade} xpSlide={xpSlide} orb={dim.orb} />
    </View>
  );

  return onPress
    ? <Pressable onPress={handleTap} hitSlop={8}>{content}</Pressable>
    : content;
}

// ── Shared sub-components ──────────────────────────────────────────────────────

function AccessoryOverlay({ accessory, dim }: { accessory: string; dim: typeof SIZE_CONFIG["large"] }) {
  if (accessory === "halo") {
    return (
      <View style={{ position: "absolute", top: -(dim.orb * 0.24), alignItems: "center", zIndex: 10, width: dim.orb }}>
        <View style={{ width: dim.orb * 0.65, height: dim.orb * 0.13, borderRadius: 999, borderWidth: 2.5, borderColor: "#FFD700", opacity: 0.92 }} />
      </View>
    );
  }
  if (accessory === "crown") {
    return (
      <View style={{ position: "absolute", top: -(dim.orb * 0.30), alignItems: "center", zIndex: 10, width: dim.orb }}>
        <Text style={{ fontSize: dim.orb * 0.28 }}>👑</Text>
      </View>
    );
  }
  if (accessory === "sparkle") {
    return (
      <View style={{ position: "absolute", top: -(dim.orb * 0.08), right: -(dim.orb * 0.08), zIndex: 10 }}>
        <Text style={{ fontSize: dim.orb * 0.24 }}>✨</Text>
      </View>
    );
  }
  return null;
}

function XPBadge({
  xpAmount, xpFade, xpSlide, orb,
}: { xpAmount?: number; xpFade: Animated.Value; xpSlide: Animated.Value; orb: number }) {
  if (xpAmount == null) return null;
  return (
    <Animated.View style={{
      position: "absolute",
      top: -(orb * 0.5),
      alignSelf: "center",
      opacity: xpFade,
      transform: [{ translateY: xpSlide }],
    }}>
      <View style={{ backgroundColor: "#22C55E", borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3, shadowColor: "#22C55E", shadowOpacity: 0.5, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}>
        <Text style={{ fontSize: 11, fontWeight: "800", color: "#fff" }}>+{xpAmount} XP</Text>
      </View>
    </Animated.View>
  );
}

// ── Floating home-screen companion ────────────────────────────────────────────

type FloatingProps = {
  level:           number;
  mood:            string;
  accessory:       string;
  lastGain:        { amount: number } | null;
  species?:        CompanionSpecies | null;
  evolutionStage?: EvolutionStage;
  reaction?:       CompanionReaction;
  companionName?:  string;
  contextHint?:    string;
  dimmed?:         boolean;
  companionColor?: string | null;
  onPress:         () => void;
};

export function FloatingCompanion({
  level, mood, accessory, lastGain, species, evolutionStage,
  reaction, companionName, contextHint, dimmed, companionColor, onPress,
}: FloatingProps) {
  const dimOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(dimOpacity, {
      toValue: dimmed ? 0.38 : 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [dimmed]);

  return (
    <Animated.View style={[floatStyles.root, { opacity: dimOpacity }]} pointerEvents="box-none">
      <RelationshipCompanion
        size="float"
        level={level}
        mood={mood}
        accessory={accessory}
        onPress={onPress}
        showXPBadge={lastGain != null && lastGain.amount > 0}
        xpAmount={lastGain?.amount}
        species={species}
        evolutionStage={evolutionStage}
        reaction={reaction}
        contextHint={contextHint}
        companionColor={companionColor}
      />
      {/* Companion name label — shows as a soft pill below */}
      {!!companionName && (
        <View style={floatStyles.namePill}>
          <Text style={floatStyles.nameText}>{companionName}</Text>
        </View>
      )}
    </Animated.View>
  );
}

const floatStyles = StyleSheet.create({
  root: {
    position: "absolute",
    bottom: 100,
    right: 14,
    zIndex: 200,
    alignItems: "center",
  },
  namePill: {
    marginTop: 4,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  nameText: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});

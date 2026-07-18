import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, Modal, Pressable, TextInput,
  Animated, StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, Vibration,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useUser } from "../context/UserContext";
import {
  useCompanion,
  COMPANION_SPECIES_DATA,
  SPECIES_COLORS,
  PERSONALITY_DATA,
  CompanionPersonality,
} from "../context/CompanionContext";

// ── Types ─────────────────────────────────────────────────────────────────────

// Forward-only phase machine. After "hatching" starts, Firestore no longer drives phases.
type LocalPhase =
  | "intro"
  | "color" | "color-wait"
  | "personality" | "personality-wait"
  | "naming" | "naming-wait"
  | "hatching"   // one-shot: egg animation + companion appear + 2.8s celebration
  | "success"    // static "Meet Your Companion!" screen
  | "finished";  // after "Welcome Home" pressed — modal closing

const PHASE_ORDER: LocalPhase[] = [
  "intro",
  "color", "color-wait",
  "personality", "personality-wait",
  "naming", "naming-wait",
  "hatching",
  "success",
  "finished",
];
const phaseRank = (p: LocalPhase) => PHASE_ORDER.indexOf(p);

// ── Particle helper ───────────────────────────────────────────────────────────

function useParticleAnims(count: number) {
  return useRef(
    Array.from({ length: count }, () => ({
      y:       new Animated.Value(0),
      opacity: new Animated.Value(0),
      x:       (Math.random() - 0.5) * 140,
    }))
  ).current;
}

function burstParticles(anims: ReturnType<typeof useParticleAnims>, offsetY = 0) {
  anims.forEach((a, i) => {
    a.y.setValue(offsetY);
    a.opacity.setValue(0);
    Animated.sequence([
      Animated.delay(i * 55),
      Animated.parallel([
        Animated.timing(a.opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(a.y,       { toValue: offsetY - (70 + Math.random() * 90), duration: 1100, useNativeDriver: true }),
      ]),
      Animated.timing(a.opacity, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]).start();
  });
}

// ── Confirmation pills ────────────────────────────────────────────────────────

function ConfirmPills({
  myId, confirmedBy, myName, partnerName, accentColor,
}: {
  myId: string; confirmedBy: string[];
  myName: string; partnerName: string; accentColor: string;
}) {
  const iConfirmed       = confirmedBy.includes(myId);
  const partnerConfirmed = confirmedBy.some(id => id !== myId);
  return (
    <View style={{ flexDirection: "row", gap: 12, marginTop: 8, marginBottom: 4, flexWrap: "wrap", justifyContent: "center" }}>
      {[
        { label: myName,      done: iConfirmed },
        { label: partnerName, done: partnerConfirmed },
      ].map(({ label, done }) => (
        <View key={label} style={[S.confirmPill, {
          backgroundColor: done ? accentColor + "22" : "rgba(255,255,255,0.05)",
          borderColor:     done ? accentColor        : "rgba(255,255,255,0.15)",
        }]}>
          <Text style={{ color: done ? accentColor : "rgba(255,255,255,0.45)", fontSize: 13, fontWeight: "700" }}>
            {done ? "✅" : "⏳"} {label}{!done ? " — Waiting…" : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ── Companion name pool (220+ names) ─────────────────────────────────────────

const COMPANION_NAME_POOL = [
  "Mochi", "Nova", "Bean", "Clover", "Milo", "Maple", "Olive", "Pebble",
  "Finn", "Sunny", "Willow", "Noodle", "Biscuit", "Atlas", "Luna", "Echo",
  "River", "Ollie", "Poppy", "Comet", "Pixel", "Toast", "Sage", "Fern",
  "Ivy", "Ember", "Storm", "Frost", "Dew", "Acorn", "Bloom", "Breeze",
  "Hazel", "Cedar", "Aspen", "Petal", "Daisy", "Sandy", "Reed", "Brook",
  "Ginger", "Caramel", "Chai", "Cocoa", "Boba", "Brownie", "Taffy", "Fudge",
  "Waffle", "Pumpkin", "Mocha", "Custard", "Dumpling", "Pretzel", "Sprout",
  "Peach", "Plum", "Berry", "Kiwi", "Lychee", "Mango", "Tangerine", "Lemon",
  "Ziggy", "Remy", "Pip", "Boo", "Coco", "Kiki", "Lulu", "Momo",
  "Rolo", "Zuzu", "Dino", "Gizmo", "Toto", "Nana", "Pogo", "Dotty",
  "Yuki", "Hana", "Sora", "Kira", "Riku", "Chibi", "Nori", "Tofu",
  "Koi", "Ume", "Hoshi", "Tsuki", "Rin", "Miku", "Sota", "Yobi",
  "Scout", "Wren", "Felix", "Zoe", "Leo", "Max", "Iris", "Arlo",
  "Cleo", "Rex", "Ace", "Sky", "Bay", "Rue", "Lark", "Pax",
  "Zara", "Eli", "Kai", "Rio", "Ash", "Briar", "Chip", "Jax",
  "Wisp", "Fluff", "Puddle", "Bubble", "Twirl", "Shimmer", "Dazzle",
  "Gleam", "Twinkle", "Squish", "Bloop", "Swirl", "Bumble", "Wobble",
  "Waddle", "Wiggle", "Giggle", "Tickle", "Rumble", "Bonk",
  "Patches", "Buttons", "Freckle", "Doodle", "Scribble", "Nibble",
  "Snuggle", "Cuddle", "Tumble", "Smudge", "Splotch", "Stripe", "Dot",
  "Confetti", "Glitter", "Sparkle",
  "Zephyr", "Cinder", "Flare", "Gust", "Ripple", "Cascade", "Zenith",
  "Quasar", "Cosmo", "Nebula", "Lyra", "Vega", "Rigel", "Altair", "Soleil",
  "Cheerio", "Binky", "Snooze", "Mittens", "Whisker", "Pounce", "Scamper",
  "Chirp", "Peep", "Trill", "Finch", "Robin", "Sparrow", "Swallow",
  "Pearl", "Coral", "Reef", "Tide", "Crest", "Foam", "Opal", "Amber",
  "Archie", "Benny", "Charlie", "Dex", "Eddie", "Gracie", "Huxley",
  "Indie", "Jasper", "Koda", "Loki", "Murphy", "Nemo", "Ozzie",
  "Skippy", "Zippy", "Tippy", "Pudding", "Butterscotch", "Cinnamon",
  "Buttercup", "Honeybee", "Firefly", "Stardust", "Moonbeam", "Sundrop",
  "Raindrop", "Dewdrop", "Snowflake", "Puffin", "Duckling", "Foxling",
  "Breezy", "Drizzle", "Flurry", "Marlowe", "Bellamy", "Caspian",
  "Miso", "Matcha", "Latte", "Espresso", "Biscotti", "Cannoli", "Churro",
  "Madeleine", "Croissant", "Brioche", "Scone", "Cobbler", "Crumpet",
  "Clementine", "Papaya", "Guava", "Starfruit", "Jackfruit",
  "Juniper", "Thistle", "Goldenrod", "Larkspur", "Foxglove",
  "Heather", "Bryony", "Sorrel", "Yarrow", "Verbena",
];

function pickRandomNames(
  count: number,
  usedRef: React.MutableRefObject<Set<string>>,
  exclude: string[] = [],
): string[] {
  let available = COMPANION_NAME_POOL.filter(n => !usedRef.current.has(n) && !exclude.includes(n));
  if (available.length < count) {
    usedRef.current.clear();
    available = COMPANION_NAME_POOL.filter(n => !exclude.includes(n));
  }
  const result: string[] = [];
  while (result.length < count && available.length > 0) {
    const i = Math.floor(Math.random() * available.length);
    result.push(available[i]);
    usedRef.current.add(available[i]);
    available.splice(i, 1);
  }
  return result;
}

// ── AsyncStorage key for persistent one-shot guard ───────────────────────────

const hatchKey = (userId: string) => `usplus_hatch_started_${userId}`;

// ── Component ─────────────────────────────────────────────────────────────────

const PARTICLE_EMOJIS = ["❤️", "💕", "✨", "🎉", "⭐", "💫", "🌟", "💜", "❤️", "✨", "🎊", "💖"];
const CONFETTI_EMOJIS = ["❤️", "💕", "🌟", "✨", "🎉", "💫", "🎊", "💖", "⭐", "🌸", "🎈", "💛", "💜", "🎀", "❤️", "✨"];

export function HatchingCeremony({ visible }: { visible: boolean }) {
  const router = useRouter();
  const { user, partner } = useUser();

  const {
    species, pendingName,
    hatchConfirmedBy, pendingColor, pendingPersonality,
    colorConfirmedBy, personalityConfirmedBy,
    ceremonyPhase, hatched,
    setPendingName,
    setPendingColor, setPendingPersonality,
    confirmNaming, confirmColor, confirmPersonality,
    startCeremony,
    finishCelebration, markHatchingSeen,
  } = useCompanion();

  const speciesData  = species ? COMPANION_SPECIES_DATA.find(s => s.key === species) : null;
  const colorPalette = species ? SPECIES_COLORS[species] : [];
  const baseGlow     = speciesData?.eggGlow ?? "#8B5CF6";
  const activeGlow   = pendingColor ?? baseGlow;

  const myId        = user?.inviteCode ?? "";
  const myName      = user?.name      ?? "You";
  const partnerName = partner?.name   ?? "Partner";
  const myIdRef     = useRef(myId);
  useEffect(() => { myIdRef.current = myId; }, [myId]);

  // ── Name suggestions ──────────────────────────────────────────────────────

  const usedNamesRef = useRef(new Set<string>());
  const [suggestedNames, setSuggestedNames] = useState<string[]>(() => {
    const set: Set<string> = new Set();
    const result: string[] = [];
    const shuffled = [...COMPANION_NAME_POOL].sort(() => Math.random() - 0.5);
    for (const n of shuffled) { if (result.length >= 5) break; result.push(n); set.add(n); }
    usedNamesRef.current = set;
    return result;
  });
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const chipScales = useRef([0,1,2,3,4].map(() => new Animated.Value(1))).current;
  const chipFades  = useRef([0,1,2,3,4].map(() => new Animated.Value(1))).current;
  const chipSlides = useRef([0,1,2,3,4].map(() => new Animated.Value(0))).current;

  // ── Phase derivation (forward-only) ──────────────────────────────────────
  //
  // Once hatched=true the local animation takes over completely.
  // Firestore is only used to drive color → personality → naming → hatching.
  // After that, nothing in Firestore can push us backward.

  const derivedPhase = useMemo((): LocalPhase => {
    if (!visible) return "intro";
    if (hatched) return "hatching"; // local machine takes over from here
    if (ceremonyPhase === "coloring")
      return colorConfirmedBy.includes(myId) ? "color-wait" : "color";
    if (ceremonyPhase === "personality")
      return personalityConfirmedBy.includes(myId) ? "personality-wait" : "personality";
    if (ceremonyPhase === "naming")
      return hatchConfirmedBy.includes(myId) ? "naming-wait" : "naming";
    return "intro";
  }, [visible, hatched, ceremonyPhase, colorConfirmedBy, personalityConfirmedBy,
      hatchConfirmedBy, myId]);

  // ── Local phase state ─────────────────────────────────────────────────────

  const [localPhase, setLocalPhase] = useState<LocalPhase>("intro");
  const phaseRef    = useRef<LocalPhase>("intro");
  const finishedRef = useRef(false);

  // Hard one-shot guard — set true when hatch animation begins; survives re-renders
  const hasStartedHatch = useRef(false);

  useEffect(() => { phaseRef.current = localPhase; }, [localPhase]);

  const phaseFade = useRef(new Animated.Value(1)).current;

  const transitionTo = useCallback((next: LocalPhase) => {
    Animated.timing(phaseFade, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setLocalPhase(next);
      phaseRef.current = next; // keep ref in sync immediately
      Animated.timing(phaseFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    });
  }, [phaseFade]);

  // Forward-only sync: derivedPhase can only ADVANCE localPhase, never retreat.
  // Once hasStartedHatch=true the animation drives itself — ignore derivedPhase.
  useEffect(() => {
    if (finishedRef.current) return;
    if (hasStartedHatch.current) return;
    const derived  = phaseRank(derivedPhase);
    const current  = phaseRank(phaseRef.current);
    if (derived <= current && current > 0) return; // never go backward
    if (derived === current) return;
    transitionTo(derivedPhase);
  }, [derivedPhase, transitionTo]);

  // ── Timer / animation-loop management ────────────────────────────────────

  const timerRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const loopRefs  = useRef<Animated.CompositeAnimation[]>([]);

  const addTimer = (id: ReturnType<typeof setTimeout>) => timerRefs.current.push(id);
  const clearTimers = useCallback(() => {
    timerRefs.current.forEach(clearTimeout);
    timerRefs.current = [];
  }, []);
  const addLoop = (l: Animated.CompositeAnimation) => loopRefs.current.push(l);
  const stopLoops = useCallback(() => {
    loopRefs.current.forEach(l => l.stop());
    loopRefs.current = [];
  }, []);

  // ── Animated values ───────────────────────────────────────────────────────

  const eggRock        = useRef(new Animated.Value(0)).current;
  const eggGlowAnim    = useRef(new Animated.Value(0.3)).current;
  const eggScale       = useRef(new Animated.Value(1)).current;
  const eggShake       = useRef(new Animated.Value(0)).current;
  const eggOpacity     = useRef(new Animated.Value(1)).current;
  const flashOpacity   = useRef(new Animated.Value(0)).current;
  const speciesScale   = useRef(new Animated.Value(0)).current;
  const speciesOpacity = useRef(new Animated.Value(0)).current;
  const compJump       = useRef(new Animated.Value(0)).current;
  const compWave       = useRef(new Animated.Value(0)).current;
  const successFade    = useRef(new Animated.Value(0)).current;

  const particles = useParticleAnims(12);
  const confetti  = useParticleAnims(16);

  // ── Persistent guard: on mount check AsyncStorage ─────────────────────────

  useEffect(() => {
    if (!myId) return;
    AsyncStorage.getItem(hatchKey(myId)).then(val => {
      if (val !== "true") return;
      console.log("[HatchCeremony] SKIPPED HATCH - ALREADY COMPLETED");
      hasStartedHatch.current = true;
      if (visible && hatched) {
        setLocalPhase("success");
        phaseRef.current = "success";
        successFade.setValue(1);
      }
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId]);

  // ── Idle egg glow / rock (pre-hatch phases only) ──────────────────────────

  useEffect(() => {
    if (!visible) return;
    const idle = Animated.parallel([
      Animated.loop(Animated.sequence([
        Animated.timing(eggRock,     { toValue: 1,    duration: 700,  useNativeDriver: true }),
        Animated.timing(eggRock,     { toValue: -1,   duration: 700,  useNativeDriver: true }),
        Animated.timing(eggRock,     { toValue: 0,    duration: 350,  useNativeDriver: true }),
        Animated.delay(1600),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(eggGlowAnim, { toValue: 0.85, duration: 1800, useNativeDriver: true }),
        Animated.timing(eggGlowAnim, { toValue: 0.25, duration: 1800, useNativeDriver: true }),
      ])),
    ]);
    idle.start();
    return () => idle.stop();
  }, [visible]);

  // ── ONE-SHOT hatch animation ──────────────────────────────────────────────
  //
  // Fires when localPhase becomes "hatching".
  // hasStartedHatch.current prevents any re-entry — even if the component
  // remounts, the AsyncStorage check above sets it true before this runs.

  useEffect(() => {
    if (localPhase !== "hatching") return;

    if (hasStartedHatch.current) {
      console.log("[HatchCeremony] SKIPPED HATCH - ALREADY RUNNING");
      return;
    }

    hasStartedHatch.current = true;
    console.log("[HatchCeremony] HATCH STARTED");

    // Persist so a remount can skip straight to success
    AsyncStorage.setItem(hatchKey(myIdRef.current), "true").catch(() => {});

    // Reset animation values to known good state
    eggOpacity.setValue(1); eggScale.setValue(1); eggShake.setValue(0);
    speciesScale.setValue(0); speciesOpacity.setValue(0);
    flashOpacity.setValue(0);
    compJump.setValue(0); compWave.setValue(0);
    successFade.setValue(0);

    console.log("[HatchCeremony] STATE CHANGED: WIGGLE");

    // ── Full animation sequence ──────────────────────────────────────────
    const eggSeq = Animated.sequence([
      // WIGGLE — egg rocks back and forth
      Animated.loop(Animated.sequence([
        Animated.timing(eggRock, { toValue: 1.8,  duration: 260, useNativeDriver: true }),
        Animated.timing(eggRock, { toValue: -1.8, duration: 260, useNativeDriver: true }),
      ]), { iterations: 5 }),
      Animated.parallel([
        Animated.timing(eggGlowAnim, { toValue: 1.0,  duration: 400, useNativeDriver: true }),
        Animated.timing(eggScale,    { toValue: 1.14, duration: 400, useNativeDriver: true }),
      ]),
      // CRACK — intense shake
      Animated.loop(Animated.sequence([
        Animated.timing(eggShake, { toValue: 12,  duration: 70,  useNativeDriver: true }),
        Animated.timing(eggShake, { toValue: -12, duration: 70,  useNativeDriver: true }),
        Animated.timing(eggShake, { toValue: 7,   duration: 60,  useNativeDriver: true }),
        Animated.timing(eggShake, { toValue: -7,  duration: 60,  useNativeDriver: true }),
        Animated.timing(eggShake, { toValue: 0,   duration: 50,  useNativeDriver: true }),
      ]), { iterations: 4 }),
      // FLASH
      Animated.timing(flashOpacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      Animated.timing(flashOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      // HATCH — egg fades, companion springs in
      Animated.timing(eggOpacity, { toValue: 0, duration: 100, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(speciesScale,   { toValue: 1.0, useNativeDriver: true, tension: 120, friction: 5 }),
        Animated.timing(speciesOpacity, { toValue: 1,   duration: 300, useNativeDriver: true }),
      ]),
      Animated.delay(300),
    ]);

    eggSeq.start(() => {
      if (finishedRef.current) return;

      console.log("[HatchCeremony] STATE CHANGED: CELEBRATE");

      try { Vibration.vibrate([0, 80, 40, 80, 40, 180]); } catch {}

      // Burst confetti and particles
      burstParticles(confetti, -20);
      addTimer(setTimeout(() => burstParticles(particles, 0), 400));

      // Companion jumps 4×, then waves 3×
      const jumpSeq = Animated.loop(
        Animated.sequence([
          Animated.spring(compJump, { toValue: -48, useNativeDriver: true, tension: 250, friction: 6 }),
          Animated.spring(compJump, { toValue: 0,   useNativeDriver: true, tension: 180, friction: 8 }),
          Animated.delay(80),
        ]),
        { iterations: 4 },
      );
      const waveSeq = Animated.loop(
        Animated.sequence([
          Animated.timing(compWave, { toValue: 1,  duration: 200, useNativeDriver: true }),
          Animated.timing(compWave, { toValue: -1, duration: 200, useNativeDriver: true }),
          Animated.timing(compWave, { toValue: 0,  duration: 150, useNativeDriver: true }),
          Animated.delay(300),
        ]),
        { iterations: 3 },
      );
      addLoop(jumpSeq);
      addLoop(waveSeq);
      Animated.sequence([jumpSeq, waveSeq]).start();

      // After 2.8 s: stop celebration, show success screen
      addTimer(setTimeout(() => {
        if (finishedRef.current) return;
        stopLoops();
        console.log("[HatchCeremony] HATCH COMPLETE");
        console.log("[HatchCeremony] STATE CHANGED: SUCCESS");
        // Fade success overlay in rather than using transitionTo (avoids phaseFade conflict)
        setLocalPhase("success");
        phaseRef.current = "success";
        Animated.timing(successFade, { toValue: 1, duration: 500, useNativeDriver: true }).start();
      }, 2800));
    });

    return () => {
      clearTimers();
      stopLoops();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localPhase]); // stable dep — only "hatching" triggers this block

  // ── Cleanup on unmount ────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      clearTimers();
      stopLoops();
    };
  }, [clearTimers, stopLoops]);

  // ── Welcome Home handler ──────────────────────────────────────────────────

  const handleWelcomeHome = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    console.log("[HatchCeremony] NAVIGATING HOME");
    clearTimers();
    stopLoops();
    setLocalPhase("finished");
    phaseRef.current = "finished";
    // Paired: sets journeyStarted=true, ceremonyPhase=null, hatchingShownTo[myId]=true, XP+10
    finishCelebration();
    // Solo fallback
    markHatchingSeen();
    // Clear the persistent guard so dev tools can replay the ceremony
    AsyncStorage.removeItem(hatchKey(myIdRef.current)).catch(() => {});
    // Replace navigation stack so Back can't return to ceremony
    router.replace("/" as any);
  }, [clearTimers, stopLoops, finishCelebration, markHatchingSeen, router]);

  // ── Derived display values ────────────────────────────────────────────────

  const eggRotate  = eggRock.interpolate({ inputRange: [-2, 2], outputRange: ["-12deg", "12deg"] });
  const waveRotate = compWave.interpolate({ inputRange: [-1, 1], outputRange: ["-20deg", "20deg"] });
  const displayName = pendingName?.trim() || "your companion";

  // ── Egg display (used in pre-hatch ceremony steps) ────────────────────────

  const EggDisplay = ({ size = 160 }: { size?: number }) => (
    <View style={{ width: size + 48, height: size + 48, alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
      <Animated.View style={{
        position: "absolute",
        width: size + 48, height: size + 48, borderRadius: (size + 48) / 2,
        backgroundColor: activeGlow + "18", opacity: eggGlowAnim,
      }} />
      <Animated.View style={{
        position: "absolute",
        width: size + 20, height: size + 20, borderRadius: (size + 20) / 2,
        backgroundColor: activeGlow + "10", opacity: eggGlowAnim,
      }} />
      <Animated.View style={{ transform: [{ rotate: eggRotate }, { scale: eggScale }] }}>
        <Text style={{ fontSize: size * 0.55, lineHeight: size * 0.62 }}>🥚</Text>
      </Animated.View>
    </View>
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent>
      <LinearGradient colors={["#0A0518", "#12063A", "#1A0A2E"]} style={StyleSheet.absoluteFill} />

      {/* Stars */}
      {[...Array(32)].map((_, i) => (
        <View key={i} style={{
          position: "absolute",
          width: i % 5 === 0 ? 2.5 : 1.5, height: i % 5 === 0 ? 2.5 : 1.5,
          borderRadius: 2, backgroundColor: "#fff",
          opacity: 0.12 + (i % 4) * 0.08,
          top:  `${(i * 41 + 7)  % 100}%` as any,
          left: `${(i * 67 + 13) % 100}%` as any,
        }} />
      ))}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <Animated.View style={{ flex: 1, opacity: phaseFade }}>

          {/* ─────────── INTRO ─────────── */}
          {localPhase === "intro" && (
            <View style={S.centered}>
              <Text style={S.heartBig}>❤️</Text>
              <Text style={S.bigTitle}>Your Relationship{"\n"}Begins</Text>
              <Text style={S.sub}>
                Now that you're together, it's time to{"\n"}welcome your companion into the world.
              </Text>
              {speciesData && (
                <View style={[S.speciesPreview, { borderColor: baseGlow + "40" }]}>
                  <Text style={{ fontSize: 56 }}>{speciesData.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[S.speciesName, { color: baseGlow }]}>{speciesData.name}</Text>
                    <Text style={S.speciesPersonality}>{speciesData.personality}</Text>
                    <Text style={S.speciesDesc} numberOfLines={2}>{speciesData.description}</Text>
                  </View>
                </View>
              )}
              <Pressable
                style={[S.btn, { backgroundColor: baseGlow }]}
                onPress={() => { startCeremony(); transitionTo("color"); }}
              >
                <Text style={S.btnText}>Begin the Ceremony ✨</Text>
              </Pressable>
            </View>
          )}

          {/* ─────────── COLOR (Step 1) ─────────── */}
          {(localPhase === "color" || localPhase === "color-wait") && (
            <ScrollView contentContainerStyle={S.centered}>
              <Text style={S.stepLabel}>Step 1 of 3 — Color</Text>
              <EggDisplay />
              <Text style={S.bigTitle}>Choose Their Color</Text>
              <Text style={S.sub}>Pick a color that feels like you both.{"\n"}The egg preview updates live.</Text>

              <View style={S.colorGrid}>
                {colorPalette.map(c => {
                  const selected = pendingColor === c.hex;
                  return (
                    <Pressable key={c.id} disabled={localPhase === "color-wait"}
                      onPress={() => setPendingColor(c.hex)}
                      style={[S.colorSwatch, {
                        backgroundColor: c.hex,
                        borderWidth:  selected ? 3 : 1.5,
                        borderColor:  selected ? "#fff" : c.hex + "88",
                        transform:    [{ scale: selected ? 1.12 : 1 }],
                        shadowColor:  c.hex,
                        shadowOpacity: selected ? 0.8 : 0.2,
                        shadowRadius:  selected ? 12 : 4,
                        elevation:     selected ? 12 : 2,
                      }]}>
                      {selected && <Text style={{ fontSize: 18, color: "#fff" }}>✓</Text>}
                    </Pressable>
                  );
                })}
              </View>

              {pendingColor && (
                <Text style={[S.colorName, { color: pendingColor }]}>
                  {colorPalette.find(c => c.hex === pendingColor)?.name ?? ""}
                </Text>
              )}

              {localPhase === "color-wait" ? (
                <>
                  <Text style={[S.waitText, { color: activeGlow }]}>Waiting for {partnerName} to confirm…</Text>
                  <ConfirmPills myId={myId} confirmedBy={colorConfirmedBy} myName={myName} partnerName={partnerName} accentColor={activeGlow} />
                </>
              ) : (
                <Pressable
                  style={[S.btn, { backgroundColor: pendingColor ? activeGlow : "rgba(255,255,255,0.1)", marginTop: 24 }]}
                  onPress={() => { if (!pendingColor) return; confirmColor(); transitionTo("color-wait"); }}>
                  <Text style={S.btnText}>❤️ We Love This One</Text>
                </Pressable>
              )}
            </ScrollView>
          )}

          {/* ─────────── PERSONALITY (Step 2) ─────────── */}
          {(localPhase === "personality" || localPhase === "personality-wait") && (
            <ScrollView contentContainerStyle={S.centered}>
              <Text style={S.stepLabel}>Step 2 of 3 — Personality</Text>
              <View style={[S.miniPreview, { borderColor: activeGlow + "40", shadowColor: activeGlow }]}>
                <Text style={{ fontSize: 44 }}>{speciesData?.emoji ?? "🐾"}</Text>
              </View>
              <Text style={S.bigTitle}>Choose Their Personality</Text>
              <Text style={S.sub}>This shapes their animations and expressions.{"\n"}Both partners need to agree.</Text>

              <View style={S.personalityGrid}>
                {PERSONALITY_DATA.map(p => {
                  const selected = pendingPersonality === p.key;
                  return (
                    <Pressable key={p.key} disabled={localPhase === "personality-wait"}
                      onPress={() => setPendingPersonality(p.key)}
                      style={[S.personalityCard, {
                        borderColor:     selected ? activeGlow : "rgba(255,255,255,0.12)",
                        backgroundColor: selected ? activeGlow + "18" : "rgba(255,255,255,0.04)",
                        shadowColor:     selected ? activeGlow : "transparent",
                        shadowOpacity:   selected ? 0.5 : 0,
                        shadowRadius:    selected ? 10 : 0,
                        elevation:       selected ? 8 : 0,
                      }]}>
                      <Text style={{ fontSize: 26, marginBottom: 4 }}>{p.emoji}</Text>
                      <Text style={[S.personalityName, { color: selected ? activeGlow : "#fff" }]}>{p.name}</Text>
                      <Text style={S.personalityTagline}>{p.tagline}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {pendingPersonality && (
                <View style={[S.descBox, { borderColor: activeGlow + "30" }]}>
                  <Text style={[S.descText, { color: "rgba(255,255,255,0.75)" }]}>
                    {PERSONALITY_DATA.find(p => p.key === pendingPersonality)?.desc}
                  </Text>
                </View>
              )}

              {localPhase === "personality-wait" ? (
                <>
                  <Text style={[S.waitText, { color: activeGlow }]}>Waiting for {partnerName} to confirm…</Text>
                  <ConfirmPills myId={myId} confirmedBy={personalityConfirmedBy} myName={myName} partnerName={partnerName} accentColor={activeGlow} />
                </>
              ) : (
                <Pressable
                  style={[S.btn, { backgroundColor: pendingPersonality ? activeGlow : "rgba(255,255,255,0.1)", marginTop: 20, marginBottom: 16 }]}
                  onPress={() => { if (!pendingPersonality) return; confirmPersonality(); transitionTo("personality-wait"); }}>
                  <Text style={S.btnText}>✨ That's Our Companion</Text>
                </Pressable>
              )}
            </ScrollView>
          )}

          {/* ─────────── NAMING (Step 3) ─────────── */}
          {(localPhase === "naming" || localPhase === "naming-wait") && (
            <ScrollView contentContainerStyle={S.centered} keyboardShouldPersistTaps="handled">
              <Text style={S.stepLabel}>Step 3 of 3 — Name</Text>
              <EggDisplay />
              <Text style={S.bigTitle}>Name Your Companion</Text>
              <Text style={S.sub}>Both of you share this name.{"\n"}Either partner can type — it syncs live.</Text>

              <View style={S.inputWrap}>
                <TextInput
                  value={pendingName ?? ""}
                  onChangeText={v => { setPendingName(v); setSelectedChip(null); }}
                  placeholder="Give them a name…"
                  placeholderTextColor="rgba(255,255,255,0.28)"
                  style={[S.nameInput, { borderColor: activeGlow + "70" }]}
                  maxLength={20}
                  editable={localPhase === "naming"}
                  returnKeyType="done"
                />
                {partner && <Text style={S.liveHint}>{partner.name} sees this in real time ✨</Text>}
              </View>

              {localPhase === "naming" && (
                <View style={{ width: "100%", marginBottom: 16 }}>
                  <Text style={[S.liveHint, { marginBottom: 10, fontSize: 13 }]}>Need inspiration?</Text>
                  <View style={S.chipRow}>
                    {suggestedNames.map((name, idx) => {
                      const isSelected = selectedChip === name;
                      return (
                        <Animated.View
                          key={`${name}-${idx}`}
                          style={{
                            opacity:   chipFades[idx],
                            transform: [{ translateY: chipSlides[idx] }, { scale: chipScales[idx] }],
                          }}
                        >
                          <Pressable
                            style={[S.nameChip, {
                              borderColor:     isSelected ? activeGlow : "rgba(255,255,255,0.2)",
                              backgroundColor: isSelected ? activeGlow + "22" : "rgba(255,255,255,0.05)",
                            }]}
                            onPress={() => {
                              setSelectedChip(name);
                              setPendingName(name);
                              Animated.sequence([
                                Animated.spring(chipScales[idx], { toValue: 1.2, useNativeDriver: true, tension: 500, friction: 4 }),
                                Animated.spring(chipScales[idx], { toValue: 1,   useNativeDriver: true, tension: 300, friction: 8 }),
                              ]).start();
                              Animated.sequence([
                                Animated.spring(eggScale, { toValue: 1.14, useNativeDriver: true, tension: 400, friction: 5 }),
                                Animated.spring(eggScale, { toValue: 1.0,  useNativeDriver: true, tension: 200, friction: 8 }),
                              ]).start();
                              burstParticles(particles, -60);
                            }}
                          >
                            <Text style={[S.nameChipText, { color: isSelected ? activeGlow : "rgba(255,255,255,0.75)" }]}>{name}</Text>
                          </Pressable>
                        </Animated.View>
                      );
                    })}
                  </View>
                  <Pressable
                    style={S.shuffleBtn}
                    onPress={() => {
                      Animated.parallel([
                        ...chipFades.map(a  => Animated.timing(a, { toValue: 0, duration: 160, useNativeDriver: true })),
                        ...chipSlides.map(a => Animated.timing(a, { toValue: -8, duration: 160, useNativeDriver: true })),
                      ]).start(() => {
                        const next = pickRandomNames(5, usedNamesRef, suggestedNames);
                        setSuggestedNames(next);
                        chipFades.forEach(a  => a.setValue(0));
                        chipSlides.forEach(a => a.setValue(8));
                        Animated.parallel([
                          ...chipFades.map(a  => Animated.timing(a, { toValue: 1, duration: 200, useNativeDriver: true })),
                          ...chipSlides.map(a => Animated.timing(a, { toValue: 0, duration: 200, useNativeDriver: true })),
                        ]).start();
                      });
                    }}
                  >
                    <Text style={S.shuffleBtnText}>🎲 Shuffle Names</Text>
                  </Pressable>
                </View>
              )}

              {localPhase === "naming-wait" ? (
                <>
                  <Text style={[S.waitText, { color: activeGlow }]}>Waiting for {partnerName} to confirm…</Text>
                  <ConfirmPills myId={myId} confirmedBy={hatchConfirmedBy} myName={myName} partnerName={partnerName} accentColor={activeGlow} />
                </>
              ) : (
                <Pressable
                  style={[S.btn, {
                    backgroundColor: (pendingName?.trim().length ?? 0) > 0 ? activeGlow : "rgba(255,255,255,0.1)",
                    marginTop: 20,
                  }]}
                  onPress={() => { if (!pendingName?.trim()) return; confirmNaming(); transitionTo("naming-wait"); }}>
                  <Text style={S.btnText}>🐣 Hatch Our Companion!</Text>
                </Pressable>
              )}
            </ScrollView>
          )}

          {/* ─────────── HATCHING ANIMATION ─────────── */}
          {localPhase === "hatching" && (
            <View style={S.centered}>
              {/* Flash overlay */}
              <Animated.View
                style={[StyleSheet.absoluteFill, { backgroundColor: "#fff", opacity: flashOpacity, zIndex: 50 }]}
                pointerEvents="none"
              />

              {/* Confetti + particles (visible after celebration starts) */}
              {confetti.map((p, i) => (
                <Animated.Text key={`conf-${i}`} style={{
                  position: "absolute", top: "30%",
                  left: `${10 + ((i / confetti.length) * 80)}%` as any,
                  fontSize: 16, opacity: p.opacity, transform: [{ translateY: p.y }],
                }}>
                  {CONFETTI_EMOJIS[i % CONFETTI_EMOJIS.length]}
                </Animated.Text>
              ))}
              {particles.map((p, i) => (
                <Animated.Text key={`part-${i}`} style={{
                  position: "absolute", top: "45%",
                  left: `${50 + p.x / 4}%` as any,
                  fontSize: 18, opacity: p.opacity, transform: [{ translateY: p.y }],
                }}>
                  {PARTICLE_EMOJIS[i % PARTICLE_EMOJIS.length]}
                </Animated.Text>
              ))}

              {/* Egg (fades out during hatch) */}
              <Animated.View style={{ opacity: eggOpacity, alignItems: "center", justifyContent: "center" }}>
                <Animated.View style={{
                  position: "absolute", width: 220, height: 220, borderRadius: 110,
                  backgroundColor: activeGlow + "30", opacity: eggGlowAnim,
                  transform: [{ scale: eggScale }],
                }} />
                <Animated.View style={{ transform: [{ rotate: eggRotate }, { translateX: eggShake }, { scale: eggScale }] }}>
                  <Text style={{ fontSize: 100, lineHeight: 112 }}>🥚</Text>
                </Animated.View>
              </Animated.View>

              {/* Companion (springs in, then celebrates) */}
              <Animated.View style={{
                position: "absolute", alignItems: "center",
                transform: [{ scale: speciesScale }], opacity: speciesOpacity,
              }}>
                <View style={{
                  width: 180, height: 180, borderRadius: 90,
                  backgroundColor: activeGlow + "20", alignItems: "center", justifyContent: "center",
                  shadowColor: activeGlow, shadowOpacity: 0.9, shadowRadius: 44,
                  shadowOffset: { width: 0, height: 0 }, elevation: 20,
                }}>
                  <Animated.Text style={{
                    fontSize: 100, lineHeight: 112,
                    transform: [{ translateY: compJump }, { rotate: waveRotate }],
                  }}>
                    {speciesData?.emoji ?? "🐾"}
                  </Animated.Text>
                </View>
              </Animated.View>
            </View>
          )}

          {/* ─────────── SUCCESS SCREEN ─────────── */}
          {(localPhase === "success" || localPhase === "finished") && (
            <Animated.View style={[{ flex: 1 }, { opacity: successFade }]}>
              <ScrollView contentContainerStyle={S.centered}>
                <Text style={[S.bigTitle, { fontSize: 30, marginBottom: 4 }]}>
                  🎉 Meet {displayName}!
                </Text>
                <Text style={S.sub}>
                  Your companion has officially{"\n"}joined your relationship. ❤️
                </Text>

                {/* Companion orb */}
                <View style={[S.successOrb, { borderColor: activeGlow + "55", shadowColor: activeGlow }]}>
                  <Text style={{ fontSize: 80, lineHeight: 90 }}>{speciesData?.emoji ?? "🐾"}</Text>
                </View>

                {/* Stats pills */}
                <View style={{ flexDirection: "row", gap: 8, marginBottom: 20, flexWrap: "wrap", justifyContent: "center" }}>
                  <View style={[S.statPill, { backgroundColor: activeGlow + "22", borderColor: activeGlow + "55" }]}>
                    <Text style={{ color: activeGlow, fontSize: 12, fontWeight: "700" }}>Baby Stage 🐣</Text>
                  </View>
                  {pendingPersonality && (() => {
                    const pd = PERSONALITY_DATA.find(p => p.key === pendingPersonality);
                    return pd ? (
                      <View style={S.statPill}>
                        <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: "700" }}>
                          {pd.emoji} {pd.name}
                        </Text>
                      </View>
                    ) : null;
                  })()}
                  {pendingColor && (() => {
                    const c = colorPalette.find(c => c.hex === pendingColor);
                    return c ? (
                      <View style={[S.statPill, { backgroundColor: pendingColor + "22", borderColor: pendingColor + "55" }]}>
                        <Text style={{ color: pendingColor, fontSize: 12, fontWeight: "700" }}>{c.name}</Text>
                      </View>
                    ) : null;
                  })()}
                </View>

                <Text style={[S.sub, { color: activeGlow, fontWeight: "700", marginBottom: 28 }]}>
                  Welcome to the family, {displayName}! 🌟
                </Text>

                <Pressable
                  style={[S.btn, { backgroundColor: localPhase === "finished" ? "#666" : activeGlow }]}
                  disabled={localPhase === "finished"}
                  onPress={handleWelcomeHome}
                >
                  <Text style={S.btnText}>
                    {localPhase === "finished" ? "Heading home…" : `Welcome ${displayName} Home ❤️`}
                  </Text>
                </Pressable>
              </ScrollView>
            </Animated.View>
          )}

        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  centered: {
    flexGrow: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 28, paddingVertical: 40,
  },
  heartBig:  { fontSize: 60, marginBottom: 16 },
  stepLabel: {
    fontSize: 12, fontWeight: "700", letterSpacing: 1.5,
    color: "rgba(255,255,255,0.35)", textTransform: "uppercase", marginBottom: 20,
  },
  bigTitle: {
    fontSize: 28, fontWeight: "800", color: "#fff",
    textAlign: "center", lineHeight: 36, marginBottom: 10,
  },
  sub: {
    fontSize: 15, color: "rgba(255,255,255,0.52)",
    textAlign: "center", lineHeight: 22, marginBottom: 22,
  },
  speciesPreview: {
    flexDirection: "row", alignItems: "center", gap: 16,
    backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 20,
    padding: 18, marginBottom: 28, borderWidth: 1, width: "100%",
  },
  speciesName:        { fontSize: 18, fontWeight: "800", color: "#fff", marginBottom: 2 },
  speciesPersonality: { fontSize: 12, color: "rgba(255,255,255,0.5)", fontWeight: "600", marginBottom: 4 },
  speciesDesc:        { fontSize: 12, color: "rgba(255,255,255,0.4)", lineHeight: 17 },
  btn: {
    borderRadius: 16, paddingVertical: 16, paddingHorizontal: 24,
    alignItems: "center", width: "100%",
    shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  btnText:   { fontSize: 16, fontWeight: "800", color: "#fff" },
  inputWrap: { width: "100%", marginBottom: 16 },
  nameInput: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 2, borderRadius: 16,
    color: "#fff", fontSize: 22, fontWeight: "700",
    textAlign: "center", padding: 16, width: "100%",
  },
  liveHint:  { color: "rgba(255,255,255,0.32)", fontSize: 12, textAlign: "center", marginTop: 8 },
  waitText:  { fontSize: 14, fontWeight: "700", textAlign: "center", marginTop: 16, marginBottom: 4 },
  confirmPill: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5 },
  colorGrid:   { flexDirection: "row", flexWrap: "wrap", gap: 14, justifyContent: "center", marginBottom: 12 },
  colorSwatch: {
    width: 56, height: 56, borderRadius: 28,
    alignItems: "center", justifyContent: "center",
    shadowOffset: { width: 0, height: 0 },
  },
  colorName: { fontSize: 14, fontWeight: "700", marginBottom: 16, textAlign: "center" },
  miniPreview: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center", justifyContent: "center",
    borderWidth: 1.5, marginBottom: 20,
    shadowOpacity: 0.5, shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 }, elevation: 10,
  },
  personalityGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center", marginBottom: 12 },
  personalityCard: {
    width: "44%", borderRadius: 16, borderWidth: 1.5,
    paddingVertical: 14, paddingHorizontal: 10, alignItems: "center",
    shadowOffset: { width: 0, height: 0 },
  },
  personalityName:    { fontSize: 15, fontWeight: "800", marginBottom: 2 },
  personalityTagline: { fontSize: 11, color: "rgba(255,255,255,0.45)", textAlign: "center", fontWeight: "600" },
  descBox: {
    backgroundColor: "rgba(255,255,255,0.05)", borderRadius: 14, borderWidth: 1,
    paddingHorizontal: 18, paddingVertical: 12, marginBottom: 16, width: "100%",
  },
  descText:    { fontSize: 13, lineHeight: 19, textAlign: "center" },
  statPill:    {
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10,
    borderWidth: 1, borderColor: "rgba(255,255,255,0.15)",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  successOrb: {
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, marginBottom: 20,
    shadowOpacity: 0.7, shadowRadius: 36, shadowOffset: { width: 0, height: 0 }, elevation: 16,
  },
  // Name chips
  chipRow:        { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginBottom: 10 },
  nameChip:       { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5 },
  nameChipText:   { fontSize: 14, fontWeight: "700" },
  shuffleBtn:     {
    alignSelf: "center", paddingHorizontal: 18, paddingVertical: 8, borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.07)", borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)", marginTop: 2,
  },
  shuffleBtnText: { color: "rgba(255,255,255,0.65)", fontSize: 13, fontWeight: "700" },
});

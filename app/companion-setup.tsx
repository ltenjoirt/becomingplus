import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, ScrollView,
  Animated, ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useCompanion,
  COMPANION_SPECIES_DATA,
  CompanionSpecies,
} from "../context/CompanionContext";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";

// ── Floating particles ─────────────────────────────────────────────────────────

type Particle = { id: number; emoji: string; x: number; y: Animated.Value; opacity: Animated.Value };

let pid = 0;
function useBurst(active: boolean, emojis: string[]) {
  const [particles, setParticles] = useState<Particle[]>([]);
  useEffect(() => {
    if (!active) { setParticles([]); return; }
    const ps: Particle[] = Array.from({ length: 8 }, (_, i) => {
      const y = new Animated.Value(0);
      const op = new Animated.Value(0);
      Animated.sequence([
        Animated.delay(i * 80),
        Animated.parallel([
          Animated.timing(op, { toValue: 1, duration: 200, useNativeDriver: true }),
          Animated.timing(y, { toValue: -(60 + Math.random() * 60), duration: 900, useNativeDriver: true }),
        ]),
        Animated.timing(op, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start();
      return { id: pid++, emoji: emojis[i % emojis.length], x: (i / 8) * 120 - 40 + Math.random() * 20, y, opacity: op };
    });
    setParticles(ps);
    const t = setTimeout(() => setParticles([]), 2000);
    return () => clearTimeout(t);
  }, [active]);
  return particles;
}

// ── Egg animation ──────────────────────────────────────────────────────────────

function AnimatedEgg({ glowColor, size = 130 }: { glowColor: string; size?: number }) {
  const rock   = useRef(new Animated.Value(0)).current;
  const glow   = useRef(new Animated.Value(0.35)).current;
  const scale  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const a = Animated.parallel([
      Animated.loop(Animated.sequence([
        Animated.timing(rock,  { toValue: 1,    duration: 700,  useNativeDriver: true }),
        Animated.timing(rock,  { toValue: -1,   duration: 700,  useNativeDriver: true }),
        Animated.timing(rock,  { toValue: 0,    duration: 350,  useNativeDriver: true }),
        Animated.delay(1800),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(glow,  { toValue: 0.9,  duration: 1200, useNativeDriver: true }),
        Animated.timing(glow,  { toValue: 0.25, duration: 1200, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(scale, { toValue: 1.04, duration: 900,  useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.0,  duration: 900,  useNativeDriver: true }),
      ])),
    ]);
    a.start();
    return () => a.stop();
  }, []);

  const rotate = rock.interpolate({ inputRange: [-1, 1], outputRange: ["-10deg", "10deg"] });

  return (
    <View style={{ width: size + 60, height: size + 60, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{
        position: "absolute", width: size + 60, height: size + 60, borderRadius: (size + 60) / 2,
        backgroundColor: glowColor + "20", opacity: glow,
      }} />
      <Animated.View style={{
        position: "absolute", width: size + 28, height: size + 28, borderRadius: (size + 28) / 2,
        backgroundColor: glowColor + "12", opacity: glow,
      }} />
      <Animated.View style={{ transform: [{ rotate }, { scale }] }}>
        <Text style={{ fontSize: size * 0.72, lineHeight: size * 0.82 }}>🥚</Text>
      </Animated.View>
    </View>
  );
}

// ── Confirm pills ──────────────────────────────────────────────────────────────

function ConfirmPills({
  myId, confirmedBy, myName, partnerName, accentColor,
}: {
  myId: string; confirmedBy: string[]; myName: string; partnerName: string; accentColor: string;
}) {
  const iConfirmed      = confirmedBy.includes(myId);
  const partnerConfirmed = confirmedBy.some(id => id !== myId);
  return (
    <View style={{ flexDirection: "row", gap: 10, marginTop: 8, flexWrap: "wrap", justifyContent: "center" }}>
      {[
        { label: myName,      done: iConfirmed },
        { label: partnerName, done: partnerConfirmed },
      ].map(({ label, done }) => (
        <View key={label} style={{
          flexDirection: "row", alignItems: "center", gap: 6,
          backgroundColor: done ? accentColor + "18" : "rgba(255,255,255,0.05)",
          borderColor:     done ? accentColor        : "rgba(255,255,255,0.15)",
          borderWidth: 1, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 7,
        }}>
          <Text style={{ color: done ? accentColor : "rgba(255,255,255,0.4)", fontSize: 13, fontWeight: "700" }}>
            {done ? "✅" : "⏳"} {label}{!done ? " — Waiting…" : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function CompanionSetupScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const {
    species, setSpecies,
    speciesConfirmedBy, confirmSpecies,
    isLoaded,
  } = useCompanion();

  const myId        = user?.inviteCode ?? "";
  const myName      = user?.name      ?? "You";
  const partnerName = partner?.name   ?? "Your Partner";

  const iConfirmed       = speciesConfirmedBy.includes(myId);
  const partnerChoseSp   = species !== null && !iConfirmed;
  const partnerName4Log  = partner?.name ?? "none";

  // Log state on mount / changes
  useEffect(() => {
    console.log("[CompanionSetup] currentUserId:", myId);
    console.log("[CompanionSetup] partnerUserId:", partnerName4Log);
    console.log("[CompanionSetup] species:", species);
    console.log("[CompanionSetup] speciesConfirmedBy:", speciesConfirmedBy);
    console.log("[CompanionSetup] iConfirmed:", iConfirmed);
  }, [species, speciesConfirmedBy]);

  // Local selection (what this user is hovering on)
  const [localSpecies, setLocalSpecies] = useState<CompanionSpecies | null>(species);

  // Sync if partner updated Firestore
  useEffect(() => {
    if (species && !localSpecies) setLocalSpecies(species);
  }, [species]);

  const [bursting, setBursting] = useState(false);
  const particles = useBurst(bursting, ["❤️", "✨", "💕", "⭐", "🌟"]);

  const handleSelect = (s: CompanionSpecies) => {
    setLocalSpecies(s);
    setSpecies(s); // saves to Firestore immediately so partner sees it
    console.log("[CompanionSetup] selected species:", s);
  };

  const handleConfirm = () => {
    if (!localSpecies) return;
    if (localSpecies !== species) setSpecies(localSpecies);
    setBursting(false);
    setTimeout(() => setBursting(true), 50);
    confirmSpecies();
    console.log("[CompanionSetup] confirmed species:", localSpecies);
  };

  const activeSpecies = species ?? localSpecies;
  const speciesData   = activeSpecies ? COMPANION_SPECIES_DATA.find(s => s.key === activeSpecies) : null;
  const glowColor     = speciesData?.eggGlow ?? "#8B5CF6";

  if (!isLoaded) {
    return (
      <LinearGradient colors={["#0A0518", "#12063A", "#1A0A2E"]} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#8B5CF6" size="large" />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={["#0A0518", "#12063A", "#1A0A2E"]} style={{ flex: 1 }}>
      {/* Stars */}
      {[...Array(28)].map((_, i) => (
        <View key={i} style={{
          position: "absolute",
          width: i % 4 === 0 ? 2.5 : 1.5, height: i % 4 === 0 ? 2.5 : 1.5,
          borderRadius: 2, backgroundColor: "#fff",
          opacity: 0.1 + (i % 4) * 0.08,
          top:  `${(i * 43 + 9)  % 100}%` as any,
          left: `${(i * 71 + 17) % 100}%` as any,
        }} />
      ))}

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop:    insets.top + 24,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 24,
          alignItems: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Text style={S.heartBig}>❤️</Text>
        <Text style={S.bigTitle}>Choose Your{"\n"}Companion</Text>
        <Text style={S.sub}>
          You'll both share this companion.{"\n"}Choose the one that feels like you.
        </Text>

        {/* Partner notification */}
        {species && !iConfirmed && (
          <View style={[S.partnerBanner, { borderColor: glowColor + "40" }]}>
            <Text style={{ fontSize: 20 }}>{speciesData?.emoji ?? "🥚"}</Text>
            <Text style={[S.partnerBannerText, { color: glowColor }]}>
              {partnerName} chose {speciesData?.name ?? "a companion"}.{"\n"}Confirm to continue!
            </Text>
          </View>
        )}

        {/* Egg with glow */}
        <View style={{ marginVertical: 12, alignItems: "center", position: "relative" }}>
          <AnimatedEgg glowColor={glowColor} />
          {particles.map(p => (
            <Animated.Text key={p.id} style={{
              position: "absolute", bottom: 40,
              left: (130 + 60) / 2 + p.x,
              fontSize: 16, opacity: p.opacity,
              transform: [{ translateY: p.y }],
            }}>{p.emoji}</Animated.Text>
          ))}
        </View>

        {/* Species grid */}
        <View style={S.grid}>
          {COMPANION_SPECIES_DATA.map(s => {
            const selected = localSpecies === s.key;
            return (
              <Pressable
                key={s.key}
                onPress={() => handleSelect(s.key)}
                style={[S.card, selected && { borderColor: s.eggGlow, backgroundColor: s.eggGlow + "14" }]}
              >
                {selected && (
                  <LinearGradient
                    colors={[s.eggGlow + "18", "transparent"]}
                    style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
                  />
                )}
                <Text style={{ fontSize: 44, marginBottom: 4 }}>{s.emoji}</Text>
                <Text style={[S.cardName, { color: selected ? s.eggGlow : "rgba(255,255,255,0.9)" }]}>{s.name}</Text>
                <Text style={[S.cardPersonality, { color: s.eggGlow }]}>{s.personality}</Text>
                <Text style={S.cardDesc} numberOfLines={2}>{s.description}</Text>
                {selected && (
                  <View style={[S.checkBadge, { backgroundColor: s.eggGlow }]}>
                    <Ionicons name="checkmark" size={12} color="#fff" />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Confirm pills */}
        {localSpecies && (
          <View style={{ marginTop: 16, alignItems: "center", width: "100%" }}>
            <ConfirmPills
              myId={myId}
              confirmedBy={speciesConfirmedBy}
              myName={myName}
              partnerName={partnerName}
              accentColor={glowColor}
            />
          </View>
        )}

        {/* Confirm button */}
        <View style={[S.btnWrap, !localSpecies && { opacity: 0.4 }]}>
          <Pressable
            onPress={handleConfirm}
            disabled={!localSpecies || iConfirmed}
            style={{ width: "100%", borderRadius: 18, overflow: "hidden" }}
          >
            <LinearGradient
              colors={iConfirmed ? ["#22C55E", "#16A34A"] : [glowColor, glowColor + "CC"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={S.btn}
            >
              <Text style={S.btnText}>
                {iConfirmed ? "✅ Confirmed — Waiting for partner…" : `This Is The One! ✨`}
              </Text>
            </LinearGradient>
          </Pressable>
        </View>

        <Text style={S.footnote}>
          You can't change your companion after the ceremony — choose wisely!
        </Text>
      </ScrollView>
    </LinearGradient>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  heartBig:        { fontSize: 36, textAlign: "center", marginBottom: 8 },
  bigTitle:        { fontSize: 28, fontWeight: "800", color: "#fff", textAlign: "center", letterSpacing: -0.5, lineHeight: 34 },
  sub:             { fontSize: 14, color: "rgba(255,255,255,0.55)", textAlign: "center", lineHeight: 21, marginTop: 8, marginBottom: 4 },
  partnerBanner:   { flexDirection: "row", gap: 10, alignItems: "center", borderRadius: 16, borderWidth: 1, backgroundColor: "rgba(255,255,255,0.06)", padding: 14, marginVertical: 8, width: "100%" },
  partnerBannerText:{ fontSize: 13, fontWeight: "700", lineHeight: 19, flex: 1 },
  grid:            { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 4, width: "100%" },
  card:            { width: "47.5%", borderRadius: 20, padding: 16, alignItems: "center", gap: 4, borderWidth: 2, borderColor: "rgba(255,255,255,0.12)", backgroundColor: "rgba(255,255,255,0.05)", position: "relative", overflow: "hidden" },
  cardName:        { fontSize: 15, fontWeight: "800", textAlign: "center" },
  cardPersonality: { fontSize: 10, fontWeight: "700", textAlign: "center", textTransform: "uppercase", letterSpacing: 0.4 },
  cardDesc:        { fontSize: 10, color: "rgba(255,255,255,0.45)", textAlign: "center", lineHeight: 15, marginTop: 2 },
  checkBadge:      { position: "absolute", top: 10, right: 10, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  btnWrap:         { width: "100%", marginTop: 20 },
  btn:             { paddingVertical: 18, alignItems: "center", justifyContent: "center" },
  btnText:         { fontSize: 16, fontWeight: "800", color: "#fff" },
  footnote:        { fontSize: 11, color: "rgba(255,255,255,0.3)", textAlign: "center", marginTop: 14, lineHeight: 16 },
});

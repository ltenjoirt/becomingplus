import React, { useState } from "react";
import {
  View, Text, Pressable, ScrollView, StyleSheet, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { doc, deleteField, setDoc, updateDoc } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { db } from "../lib/firebase";
import {
  useCompanion,
  COMPANION_LEVELS,
  COMPANION_SPECIES_DATA,
  SPECIES_COLORS,
  PERSONALITY_DATA,
  XP_VALUES,
  type CompanionSpecies,
  type CompanionPersonality,
} from "../context/CompanionContext";
import { useUser } from "../context/UserContext";
import { useStreak } from "../context/StreakContext";

const ACC  = "#A07AFF";
const RED  = "#EF4444";
const GRN  = "#22C55E";
const YLW  = "#F59E0B";
const BLU  = "#38BDF8";
const DRK  = "#1A1A2E";
const CARD = "rgba(255,255,255,0.06)";

// ── Dev-only gate ────────────────────────────────────────────────────────────

export default function BetaToolsScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const onBack  = () => router.back();
  const { user }  = useUser();
  const { streak } = useStreak();
  const {
    previewUnlocked, activateBetaPreview, resetBetaPreview,
    devSetXP, devResetCompanion,
    xp, level, species, companionColor, companionPersonality,
    companionName, evolutionStage, ceremonyPhase, hatched, journeyStarted,
    mood, currentBackground, currentAccessory,
    speciesConfirmedBy, setupCompleted,
    addXP,
  } = useCompanion();

  const coupleId    = (user as any)?.sharedCoupleId ?? null;
  const myId        = user?.inviteCode ?? null;
  const partnerId   = (user as any)?.partnerInviteCode ?? null;
  const [feedback, setFeedback] = useState<string | null>(null);

  const flash = (msg: string, color = GRN) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2200);
  };

  // ── Today's reflection helpers ─────────────────────────────────────────────

  const todayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const markReflectionComplete = async () => {
    if (!coupleId || !myId) { flash("Need pairing for couple reflection", RED); return; }
    const today = todayStr();
    const ref = doc(db, "couples", coupleId, "dailyReflections", today);
    const entry = { date: today, mode: "couple", mood: "happy", answers: { q1: "Dev test", q2: "Dev test", q3: "Dev test" }, submittedAt: new Date().toISOString() };
    await setDoc(ref, { [`responses.${myId}`]: entry }, { merge: true }).catch(() => {});
    console.log("[BetaTools] marked reflection complete for", myId);
    flash("Reflection marked complete ✅");
  };

  const resetReflection = async () => {
    if (!coupleId || !myId) { flash("Need pairing", RED); return; }
    const today = todayStr();
    const ref = doc(db, "couples", coupleId, "dailyReflections", today);
    await updateDoc(ref, { [`responses.${myId}`]: deleteField() }).catch(async () => {
      // Doc might not exist yet — that's fine
    });
    console.log("[BetaTools] reset reflection for", myId);
    flash("Reflection reset 🔄");
  };

  const resetBothReflections = async () => {
    if (!coupleId) { flash("Need pairing", RED); return; }
    const today = todayStr();
    const ref = doc(db, "couples", coupleId, "dailyReflections", today);
    await setDoc(ref, { responses: {} }, { merge: false }).catch(() => {});
    console.log("[BetaTools] reset BOTH reflections");
    flash("Both reflections reset 🔄");
  };

  // ── XP helpers ─────────────────────────────────────────────────────────────

  const setLevel = (lvl: number) => {
    const info = COMPANION_LEVELS[lvl - 1];
    if (!info) return;
    devSetXP(info.minXP);
    console.log("[BetaTools] setLevel:", lvl, "xp:", info.minXP);
    flash(`Set to Level ${lvl} (${info.minXP.toLocaleString()} XP) ✅`);
  };

  const addDevXP = (amount: number) => {
    devSetXP(xp + amount);
    console.log("[BetaTools] addDevXP:", amount, "total:", xp + amount);
    flash(`+${amount} XP added`);
  };

  // ── Replay ceremony ────────────────────────────────────────────────────────

  const replayCeremony = async () => {
    if (!coupleId) { flash("Need pairing for ceremony", RED); return; }
    await updateDoc(doc(db, "couples", coupleId), {
      "companion.hatched":              false,
      "companion.ceremonyPhase":        null,
      "companion.journeyStarted":       false,
      "companion.hatchConfirmedBy":     [],
      "companion.colorConfirmedBy":     [],
      "companion.personalityConfirmedBy": [],
      "companion.welcomeConfirmedBy":   [],
      "companion.hatchingShownTo":      {},
      "companion.pendingName":          null,
      "companion.pendingColor":         null,
      "companion.pendingPersonality":   null,
    } as any).catch(() => {});
    console.log("[BetaTools] replayCeremony — reset hatching state");
    flash("Ceremony reset — will restart on next open 🥚");
  };

  // ── Clear AsyncStorage cache ───────────────────────────────────────────────

  const clearCache = async () => {
    const keys = await AsyncStorage.getAllKeys().catch(() => [] as string[]);
    const toRemove = keys.filter(k => k.startsWith("usplus_") || k.startsWith("companion_"));
    if (toRemove.length) await AsyncStorage.multiRemove(toRemove).catch(() => {});
    console.log("[BetaTools] cleared", toRemove.length, "cache keys:", toRemove);
    flash(`Cleared ${toRemove.length} cache entries 🗑️`);
  };

  // ── Sections ───────────────────────────────────────────────────────────────

  return (
    <View style={{ flex: 1, backgroundColor: DRK }}>
      {/* Stars bg */}
      {[...Array(20)].map((_, i) => (
        <View key={i} style={{
          position: "absolute", width: 1.5, height: 1.5, borderRadius: 1,
          backgroundColor: "#fff", opacity: 0.06 + (i % 3) * 0.04,
          top: `${(i * 47 + 11) % 100}%` as any,
          left: `${(i * 73 + 19) % 100}%` as any,
        }} />
      ))}

      {/* Flash feedback */}
      {feedback && (
        <View style={S.flash}>
          <Text style={S.flashText}>{feedback}</Text>
        </View>
      )}

      {/* Header */}
      <LinearGradient colors={["#1A0A2E", "#0A0518"]} style={[S.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={onBack} hitSlop={12} style={S.backBtn}>
          <Ionicons name="arrow-back" size={20} color="rgba(255,255,255,0.8)" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={S.headerTitle}>🧪 Beta Dev Tools</Text>
          <Text style={S.headerSub}>Internal testing only — not visible to users</Text>
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 60, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Companion Debug Panel ──────────────────────────────────────────── */}
        <Section title="Companion Debug" icon="bug-outline" color={BLU}>
          <DebugRow label="Species"       value={species ?? "none"} />
          <DebugRow label="Color"         value={companionColor ?? "none"} color={companionColor ?? undefined} />
          <DebugRow label="Personality"   value={companionPersonality ?? "none"} />
          <DebugRow label="Name"          value={companionName} />
          <DebugRow label="Level / XP"    value={`${level} / ${xp.toLocaleString()}`} />
          <DebugRow label="Stage"         value={evolutionStage} />
          <DebugRow label="Mood"          value={mood} />
          <DebugRow label="hatched"       value={String(hatched)} />
          <DebugRow label="journeyStarted" value={String(journeyStarted)} />
          <DebugRow label="ceremonyPhase" value={ceremonyPhase ?? "null"} />
          <DebugRow label="setupCompleted" value={String(setupCompleted)} />
          <DebugRow label="speciesConfirmedBy" value={JSON.stringify(speciesConfirmedBy)} />
          <DebugRow label="coupleId"      value={coupleId ?? "none (solo)"} />
          <DebugRow label="myId"          value={myId ?? "none"} />
          <DebugRow label="partnerId"     value={partnerId ?? "none"} />
          <DebugRow label="streak"        value={String(streak?.personal ?? 0)} />
          <DebugRow label="background"    value={currentBackground} />
          <DebugRow label="accessory"     value={currentAccessory} />
          <DebugRow label="previewUnlocked" value={String(previewUnlocked)} />
        </Section>

        {/* ── Companion Tools ────────────────────────────────────────────────── */}
        <Section title="Companion" icon="sparkles-outline" color={ACC}>

          <Text style={S.subsection}>Set Level</Text>
          <View style={S.row}>
            {[1, 2, 10, 25, 50, 75, 100].map(lvl => (
              <Chip
                key={lvl}
                label={`L${lvl}`}
                active={level === lvl}
                color={lvl === 100 ? YLW : ACC}
                onPress={() => setLevel(lvl)}
              />
            ))}
          </View>

          <Text style={S.subsection}>Add XP</Text>
          <View style={S.row}>
            {[10, 50, 100, 500, 1000].map(amt => (
              <Chip key={amt} label={`+${amt}`} color={GRN} onPress={() => addDevXP(amt)} />
            ))}
          </View>

          <DevBtn label="Max Level (100)" color={YLW} icon="trophy-outline"
            onPress={() => setLevel(100)} />

          <DevBtn label="Activate Beta Preview" color={ACC} icon="rocket-outline"
            onPress={() => { activateBetaPreview(); flash("Beta preview ON ✅"); }} />
          <DevBtn label="Reset Beta Preview" color={RED} icon="close-circle-outline"
            onPress={() => { resetBetaPreview(); flash("Beta preview OFF"); }} />

          <DevBtn label="Replay Hatching Ceremony" color={BLU} icon="egg-outline"
            onPress={replayCeremony} />

          <DevBtn label="Reset Companion (Full)" color={RED} icon="nuclear-outline"
            onPress={() => Alert.alert("Reset Companion?", "This clears ALL companion data including species, level, XP, and ceremony progress. Cannot be undone.", [
              { text: "Cancel", style: "cancel" },
              { text: "Reset", style: "destructive", onPress: () => { devResetCompanion(); flash("Companion reset 💥", RED); } },
            ])} />
        </Section>

        {/* ── Daily Reflection Testing ────────────────────────────────────────── */}
        <Section title="Daily Reflection" icon="checkmark-circle-outline" color={GRN}>
          <DebugRow label="Today" value={todayStr()} />

          <DevBtn label="Mark MY Reflection Complete" color={GRN} icon="checkmark-done-outline"
            onPress={markReflectionComplete} />
          <DevBtn label="Reset MY Reflection" color={YLW} icon="refresh-outline"
            onPress={resetReflection} />
          <DevBtn label="Reset BOTH Reflections" color={RED} icon="people-outline"
            onPress={resetBothReflections} />
        </Section>

        {/* ── Cache & Storage ────────────────────────────────────────────────── */}
        <Section title="Cache & Storage" icon="server-outline" color={YLW}>
          <DevBtn label="Clear App Cache (AsyncStorage)" color={YLW} icon="trash-outline"
            onPress={clearCache} />
        </Section>

        {/* ── XP Source Reference ────────────────────────────────────────────── */}
        <Section title="XP Values Reference" icon="flash-outline" color="#F97316">
          {Object.entries(XP_VALUES).map(([src, amt]) => (
            <DebugRow key={src} label={src} value={`+${amt} XP`} />
          ))}
        </Section>

        {/* ── Level Reference ───────────────────────────────────────────────── */}
        <Section title="Level Reference (first 20)" icon="list-outline" color="rgba(255,255,255,0.5)">
          {COMPANION_LEVELS.slice(0, 20).map(l => (
            <DebugRow key={l.level} label={`Level ${l.level} — ${l.name}`} value={`${l.minXP.toLocaleString()} XP`} />
          ))}
        </Section>

      </ScrollView>
    </View>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Section({ title, icon, color, children }: {
  title: string; icon: string; color: string; children: React.ReactNode;
}) {
  return (
    <View style={[S.section, { borderColor: color + "30" }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <Ionicons name={icon as any} size={16} color={color} />
        <Text style={[S.sectionTitle, { color }]}>{title}</Text>
      </View>
      <View style={{ gap: 8 }}>
        {children}
      </View>
    </View>
  );
}

function DebugRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={S.debugRow}>
      <Text style={S.debugKey}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {color && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />}
        <Text style={S.debugVal} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

function DevBtn({ label, color, icon, onPress }: {
  label: string; color: string; icon: string; onPress: () => void;
}) {
  return (
    <Pressable style={[S.devBtn, { borderColor: color + "40" }]} onPress={onPress}>
      <Ionicons name={icon as any} size={15} color={color} />
      <Text style={[S.devBtnText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function Chip({ label, color, active, onPress }: {
  label: string; color: string; active?: boolean; onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[S.chip, active && { backgroundColor: color + "25", borderColor: color }]}
    >
      <Text style={[S.chipText, { color: active ? color : "rgba(255,255,255,0.5)" }]}>{label}</Text>
    </Pressable>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  header:        { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" },
  backBtn:       { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center" },
  headerTitle:   { fontSize: 17, fontWeight: "800", color: "#fff", letterSpacing: 0.2 },
  headerSub:     { fontSize: 10, color: "rgba(255,255,255,0.35)", marginTop: 2 },

  flash:         { position: "absolute", top: 60, left: 20, right: 20, zIndex: 999, backgroundColor: "#1A2A1A", borderRadius: 12, padding: 12, alignItems: "center", borderWidth: 1, borderColor: GRN + "40" },
  flashText:     { color: GRN, fontSize: 13, fontWeight: "700", textAlign: "center" },

  section:       { backgroundColor: CARD, borderRadius: 16, padding: 14, borderWidth: 1 },
  sectionTitle:  { fontSize: 13, fontWeight: "800", letterSpacing: 0.3, textTransform: "uppercase" },

  debugRow:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.05)" },
  debugKey:      { fontSize: 11, color: "rgba(255,255,255,0.45)", fontWeight: "600", flex: 1 },
  debugVal:      { fontSize: 11, color: "rgba(255,255,255,0.85)", fontWeight: "700", maxWidth: "55%", textAlign: "right" },

  subsection:    { fontSize: 11, color: "rgba(255,255,255,0.4)", fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4, marginTop: 4 },
  row:           { flexDirection: "row", flexWrap: "wrap", gap: 8 },

  chip:          { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", backgroundColor: "rgba(255,255,255,0.04)" },
  chipText:      { fontSize: 12, fontWeight: "700" },

  devBtn:        { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, backgroundColor: "rgba(255,255,255,0.03)" },
  devBtnText:    { fontSize: 13, fontWeight: "700", flex: 1 },
});

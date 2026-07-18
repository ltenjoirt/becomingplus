import React, { useState, useRef, useEffect } from "react";
import {
  View, Text, Pressable, ScrollView, StyleSheet, TextInput,
  Animated, Modal, KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useStreak } from "../context/StreakContext";
import { useGoals } from "../context/GoalsContext";
import { useChallenges } from "../context/ChallengesContext";
import { useRelationshipSnapshot } from "../context/RelationshipSnapshotContext";
import { parseRelationshipDate } from "../components/TimeTogether";
import {
  useCompanion,
  COMPANION_BACKGROUNDS,
  COMPANION_ACCESSORIES,
  COMPANION_LEVELS,
  getLevelForXP,
  COMPANION_SPECIES_DATA,
  EVOLUTION_STAGES,
  WORLD_UNLOCKABLES,
  PERSONALITY_DATA,
  SPECIES_COLORS,
} from "../context/CompanionContext";
import { RelationshipCompanion } from "../components/RelationshipCompanion";

export default function CompanionScreen() {
  const insets   = useSafeAreaInsets();
  const router   = useRouter();
  const { colors } = useTheme();
  const { user }   = useUser();
  const { streak } = useStreak();
  const { goals }  = useGoals();
  const { activeChallenges } = useChallenges();
  const { snapshot: relSnapshot } = useRelationshipSnapshot();

  const {
    xp, level, levelInfo, companionName, mood,
    currentBackground, setBackground,
    currentAccessory, setAccessory,
    setCompanionName, totalActivities,
    species, pronouns, evolutionStage,
    lastExternalChange, clearExternalChange,
    companionColor, companionPersonality, journeyStarted,
    previewUnlocked, resetBetaPreview,
    lastGain, clearLastGain,
  } = useCompanion();

  const [editingName, setEditingName] = useState(false);
  const [nameInput,   setNameInput]   = useState(companionName);

  // Reaction state for the companion hero
  const [heroReaction, setHeroReaction] = useState<import("../components/RelationshipCompanion").CompanionReaction | undefined>(undefined);
  const prevLevelRef = useRef(level);

  // Detect level-up
  useEffect(() => {
    if (prevLevelRef.current !== 0 && level > prevLevelRef.current) {
      setHeroReaction("level-up");
      setTimeout(() => setHeroReaction(undefined), 3500);
    }
    prevLevelRef.current = level;
  }, [level]);

  // Detect XP gain (not level-up)
  useEffect(() => {
    if (!lastGain || lastGain.leveled) return;
    setHeroReaction("xp-gained");
    const t = setTimeout(() => { setHeroReaction(undefined); clearLastGain(); }, 2000);
    return () => clearTimeout(t);
  }, [lastGain]);

  // When beta preview is active, override level/stage for display purposes only
  const effectiveLevel    = previewUnlocked ? 100 : level;
  const effectiveLevelInfo = previewUnlocked
    ? (COMPANION_LEVELS[COMPANION_LEVELS.length - 1] ?? levelInfo)
    : levelInfo;
  const effectiveStage    = previewUnlocked ? "adult" as const : evolutionStage;

  const bg      = COMPANION_BACKGROUNDS.find(b => b.id === currentBackground) ?? COMPANION_BACKGROUNDS[0];
  const nextLvl = previewUnlocked ? null : COMPANION_LEVELS.find(l => l.level === level + 1);
  const xpInLevel = xp - levelInfo.minXP;
  const xpForLevel = levelInfo.maxXP - levelInfo.minXP;
  const xpPct = Math.min(1, xpInLevel / Math.max(1, xpForLevel));

  const daysTogther = (() => {
    const dateStr = relSnapshot?.startDate ?? user?.relationshipStartDate;
    if (!dateStr) return null;
    try {
      const parsed = parseRelationshipDate(dateStr);
      if (!parsed) return null;
      const d = Math.floor((Date.now() - parsed.getTime()) / 86400000);
      return d >= 0 ? d : null;
    } catch { return null; }
  })();

  const completedGoals    = goals.filter(g => g.progress === 100).length;
  const challengesWon     = activeChallenges.filter(c => c.winner != null).length;

  // XP bar animation
  const xpBarAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(xpBarAnim, { toValue: xpPct, duration: 900, useNativeDriver: false }).start();
  }, [xpPct]);

  const handleSaveName = () => {
    setCompanionName(nameInput);
    setEditingName(false);
  };

  return (
    <View style={{ flex: 1 }}>
      {/* World background */}
      <LinearGradient colors={bg.colors} style={StyleSheet.absoluteFill} />

      {/* Stars overlay for cosmic */}
      {currentBackground === "cosmic" && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {[...Array(40)].map((_, i) => (
            <View key={i} style={{
              position: "absolute",
              width: i % 5 === 0 ? 3 : 1.5,
              height: i % 5 === 0 ? 3 : 1.5,
              borderRadius: 2,
              backgroundColor: "#fff",
              opacity: 0.25 + (i % 4) * 0.12,
              top: `${(i * 37 + 11) % 100}%` as any,
              left: `${(i * 53 + 7) % 100}%` as any,
            }} />
          ))}
        </View>
      )}

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
            <Ionicons name="chevron-back" size={22} color="rgba(255,255,255,0.9)" />
          </Pressable>
          <Text style={styles.headerTitle}>Our Companion</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Partner change banner */}
        {lastExternalChange && (
          <Pressable
            onPress={clearExternalChange}
            style={{ marginHorizontal: 20, marginBottom: 8, backgroundColor: "#A07AFF22", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#A07AFF40", flexDirection: "row", alignItems: "center", gap: 10 }}
          >
            <Text style={{ fontSize: 16 }}>
              {lastExternalChange.type === "rename" ? "✏️"
                : lastExternalChange.type === "species" ? "🐾"
                : lastExternalChange.type === "accessory" ? "🎀"
                : "🎨"}
            </Text>
            <Text style={{ flex: 1, fontSize: 13, color: "rgba(255,255,255,0.85)", lineHeight: 18 }}>
              {lastExternalChange.type === "rename"
                ? `${lastExternalChange.byName} renamed your companion to ${companionName}.`
                : lastExternalChange.type === "species"
                ? `${lastExternalChange.byName} chose a new companion species.`
                : lastExternalChange.type === "accessory"
                ? `${lastExternalChange.byName} changed the companion's accessory.`
                : `${lastExternalChange.byName} updated your companion.`}
            </Text>
            <Ionicons name="close" size={16} color="rgba(255,255,255,0.4)" />
          </Pressable>
        )}

        {/* Beta Preview Mode banner */}
        {previewUnlocked && (
          <View style={{ marginHorizontal: 20, marginBottom: 10, backgroundColor: "#A07AFF22", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#A07AFF50", flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ fontSize: 18 }}>🧪</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: "800", color: "#A07AFF" }}>Beta Preview Mode Active</Text>
              <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginTop: 1, lineHeight: 16 }}>
                All companion features unlocked for testing. No real progression is affected.
              </Text>
            </View>
            <Pressable onPress={resetBetaPreview} hitSlop={8}>
              <View style={{ backgroundColor: "#A07AFF30", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ fontSize: 10, color: "#A07AFF", fontWeight: "700" }}>Reset</Text>
              </View>
            </Pressable>
          </View>
        )}

        {/* Companion hero */}
        <View style={styles.companionHero}>
          <RelationshipCompanion
            size="large"
            level={effectiveLevel}
            mood={mood}
            accessory={currentAccessory}
            species={species}
            evolutionStage={effectiveStage}
            companionColor={companionColor}
            reaction={heroReaction}
            lastActivityTs={lastGain ? Date.now() : undefined}
          />
        </View>

        {/* Name + level */}
        <View style={styles.nameRow}>
          {editingName ? (
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <TextInput
                  value={nameInput}
                  onChangeText={setNameInput}
                  style={styles.nameInput}
                  autoFocus
                  maxLength={20}
                  returnKeyType="done"
                  onSubmitEditing={handleSaveName}
                  onBlur={handleSaveName}
                />
                <Pressable onPress={handleSaveName} hitSlop={8}>
                  <Ionicons name="checkmark-circle" size={26} color={bg.accent} />
                </Pressable>
              </View>
            </KeyboardAvoidingView>
          ) : (
            <Pressable style={{ flexDirection: "row", alignItems: "center", gap: 8 }} onPress={() => { setNameInput(companionName); setEditingName(true); }}>
              <Text style={styles.companionName}>{companionName}</Text>
              <Ionicons name="pencil-outline" size={16} color="rgba(255,255,255,0.55)" />
            </Pressable>
          )}
          {pronouns && (
            <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", fontWeight: "600" }}>({pronouns})</Text>
          )}
          <View style={[styles.levelBadge, { backgroundColor: bg.accent + "30", borderColor: bg.accent + "50" }]}>
            <Text style={[styles.levelBadgeText, { color: bg.accent }]}>Level {effectiveLevel} · {effectiveLevelInfo.name}</Text>
          </View>
        </View>

        {/* Evolution stage */}
        {(() => {
          const stageInfo = EVOLUTION_STAGES.find(s => s.stage === effectiveStage);
          const nextStage = previewUnlocked ? null : EVOLUTION_STAGES.find(s => s.levelMin === level + 1);
          if (!stageInfo) return null;
          return (
            <View style={{ alignItems: "center", gap: 4, marginTop: 8, paddingHorizontal: 24 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, backgroundColor: "rgba(0,0,0,0.25)", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }}>
                <Text style={{ fontSize: 24 }}>{stageInfo.emoji}</Text>
                <View>
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>{stageInfo.name} Stage</Text>
                  <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.5)" }}>{stageInfo.desc}</Text>
                </View>
              </View>
              {nextStage && (
                <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", fontWeight: "500" }}>
                  Next: {nextStage.emoji} {nextStage.name} at Level {nextStage.levelMin}
                </Text>
              )}
            </View>
          );
        })()}

        {/* XP bar */}
        <View style={styles.xpSection}>
          <View style={styles.xpRow}>
            <Text style={styles.xpLabel}>{xp.toLocaleString()} XP</Text>
            {nextLvl && <Text style={styles.xpNext}>{nextLvl.minXP.toLocaleString()} XP to Level {level + 1}</Text>}
          {previewUnlocked && <Text style={{ fontSize: 11, color: "#A07AFF", fontWeight: "700" }}>Beta Preview — Max Level</Text>}
          </View>
          <View style={styles.xpTrack}>
            <Animated.View style={[styles.xpFill, { width: xpBarAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }), backgroundColor: bg.accent }]} />
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          {[
            { label: "Activities", value: totalActivities.toString(), icon: "flash-outline" as const, color: bg.accent },
            { label: streak.personal > 0 ? "Day Streak" : "Streak", value: `${streak.personal}`, icon: "flame" as const, color: "#F59E0B" },
            daysTogther !== null
              ? { label: "Days Together", value: daysTogther.toLocaleString(), icon: "heart" as const, color: "#F0427A" }
              : { label: "Goals Done", value: completedGoals.toString(), icon: "flag-outline" as const, color: "#22C55E" },
          ].map((stat, i) => (
            <View key={i} style={[styles.statCard, { backgroundColor: "rgba(0,0,0,0.28)", borderColor: "rgba(255,255,255,0.10)" }]}>
              <View style={[styles.statIcon, { backgroundColor: stat.color + "22" }]}>
                <Ionicons name={stat.icon} size={18} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Sections */}
        <View style={styles.sectionsWrap}>

          {/* Species info */}
          {species && (() => {
            const sd = COMPANION_SPECIES_DATA.find(s => s.key === species);
            if (!sd) return null;
            return (
              <View style={styles.sectionCard}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Text style={{ fontSize: 44 }}>{sd.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sectionTitle}>{sd.name}</Text>
                    <Text style={{ fontSize: 12, color: sd.eggGlow, fontWeight: "700", marginBottom: 4 }}>{sd.personality}</Text>
                    <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", lineHeight: 18 }}>{sd.description}</Text>
                  </View>
                </View>
              </View>
            );
          })()}

          {/* Color + Personality (shown after ceremony) */}
          {(companionColor || companionPersonality) && (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Identity</Text>
              <Text style={styles.sectionSub}>Chosen during your hatching ceremony</Text>
              <View style={{ flexDirection: "row", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
                {companionColor && species && (() => {
                  const colorEntry = SPECIES_COLORS[species]?.find(c => c.hex === companionColor);
                  return (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 12, padding: 10, flex: 1 }}>
                      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: companionColor, shadowColor: companionColor, shadowOpacity: 0.7, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } }} />
                      <View>
                        <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", fontWeight: "600" }}>Color</Text>
                        <Text style={{ fontSize: 14, color: "#fff", fontWeight: "700" }}>{colorEntry?.name ?? "Custom"}</Text>
                      </View>
                    </View>
                  );
                })()}
                {companionPersonality && (() => {
                  const pd = PERSONALITY_DATA.find(p => p.key === companionPersonality);
                  if (!pd) return null;
                  return (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 12, padding: 10, flex: 1 }}>
                      <Text style={{ fontSize: 22 }}>{pd.emoji}</Text>
                      <View>
                        <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", fontWeight: "600" }}>Personality</Text>
                        <Text style={{ fontSize: 14, color: "#fff", fontWeight: "700" }}>{pd.name}</Text>
                      </View>
                    </View>
                  );
                })()}
              </View>
              {companionPersonality && (() => {
                const pd = PERSONALITY_DATA.find(p => p.key === companionPersonality);
                return pd ? (
                  <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", lineHeight: 18, marginTop: 6 }}>{pd.desc}</Text>
                ) : null;
              })()}
            </View>
          )}

          {/* Achievements */}
          {journeyStarted && (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Achievements</Text>
              <Text style={styles.sectionSub}>Milestones earned on your journey together</Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 14, padding: 12 }}>
                  <Text style={{ fontSize: 28 }}>❤️</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>Our Journey Begins</Text>
                    <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", marginTop: 2 }}>
                      {companionName !== "Us" ? companionName : "Your companion"} hatched and officially joined your relationship.
                    </Text>
                  </View>
                  <Text style={{ fontSize: 18 }}>✅</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: 0.4, backgroundColor: "rgba(255,255,255,0.03)", borderRadius: 14, padding: 12 }}>
                  <Text style={{ fontSize: 28 }}>🌟</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>7-Day Streak</Text>
                    <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", marginTop: 2 }}>Complete activities together for 7 days in a row.</Text>
                  </View>
                  <Ionicons name="lock-closed" size={16} color="rgba(255,255,255,0.3)" />
                </View>
              </View>
            </View>
          )}

          {/* Background selector */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>World</Text>
            <Text style={styles.sectionSub}>Choose where your companion lives together</Text>
            <View style={styles.optionRow}>
              {COMPANION_BACKGROUNDS.map(b => {
                const unlocked = previewUnlocked || level >= b.unlockLevel;
                const active   = currentBackground === b.id;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => unlocked && setBackground(b.id)}
                    style={[styles.worldOption, active && styles.worldOptionActive, !unlocked && styles.worldOptionLocked, { borderColor: active ? b.accent : "rgba(255,255,255,0.12)" }]}
                  >
                    <LinearGradient colors={b.colors} style={styles.worldGrad} />
                    {!unlocked && (
                      <View style={styles.lockOverlay}>
                        <Ionicons name="lock-closed" size={14} color="rgba(255,255,255,0.7)" />
                        <Text style={styles.lockLabel}>Lvl {b.unlockLevel}</Text>
                      </View>
                    )}
                    <Text style={[styles.worldName, { color: active ? b.accent : "rgba(255,255,255,0.6)" }]}>{b.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Accessory selector */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Accessories</Text>
            <Text style={styles.sectionSub}>Customize your shared companion's look</Text>
            <View style={styles.optionRow}>
              {COMPANION_ACCESSORIES.map(a => {
                const unlocked = previewUnlocked || level >= a.unlockLevel;
                const active   = currentAccessory === a.id;
                return (
                  <Pressable
                    key={a.id}
                    onPress={() => unlocked && setAccessory(a.id)}
                    style={[styles.accOption, active && { borderColor: bg.accent + "80", backgroundColor: bg.accent + "18" }, !unlocked && styles.worldOptionLocked]}
                  >
                    {!unlocked ? (
                      <View style={{ alignItems: "center", gap: 2 }}>
                        <Ionicons name="lock-closed" size={14} color="rgba(255,255,255,0.5)" />
                        <Text style={styles.lockLabel}>Lvl {a.unlockLevel}</Text>
                      </View>
                    ) : a.emoji ? (
                      <Text style={{ fontSize: 22 }}>{a.emoji}</Text>
                    ) : (
                      <Ionicons name="close-outline" size={20} color="rgba(255,255,255,0.6)" />
                    )}
                    <Text style={[styles.accName, active && { color: bg.accent }]}>{a.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Level roadmap */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Journey</Text>
            <Text style={styles.sectionSub}>Every activity you do together earns shared XP</Text>
            <View style={{ gap: 10, marginTop: 4 }}>
              {COMPANION_LEVELS.map(lvl => {
                const reached  = previewUnlocked || xp >= lvl.minXP;
                const current  = previewUnlocked ? lvl.level === 100 : lvl.level === level;
                return (
                  <View key={lvl.level} style={[styles.journeyRow, current && { backgroundColor: bg.accent + "18" }]}>
                    <View style={[styles.journeyDot, { backgroundColor: reached ? bg.accent : "rgba(255,255,255,0.15)" }]}>
                      {reached ? <Ionicons name="checkmark" size={10} color="#fff" /> : <Text style={{ fontSize: 9, color: "rgba(255,255,255,0.5)", fontWeight: "700" }}>{lvl.level}</Text>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.journeyName, { color: reached ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.4)" }]}>
                        Level {lvl.level} — {lvl.name}
                      </Text>
                      <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", fontWeight: "500", marginTop: 1 }}>
                        {lvl.minXP === 0 ? "Starting point" : `${lvl.minXP.toLocaleString()} XP`}
                      </Text>
                    </View>
                    {current && (
                      <View style={[styles.currentBadge, { borderColor: bg.accent + "60" }]}>
                        <Text style={[styles.currentBadgeText, { color: bg.accent }]}>You are here</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* How to earn XP */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Earn Shared XP</Text>
            <Text style={styles.sectionSub}>Every activity either of you completes grows your companion</Text>
            <View style={{ gap: 8, marginTop: 4 }}>
              {[
                { icon: "checkmark-circle-outline" as const, label: "Daily Check-In",           xp: 20  },
                { icon: "book-outline"             as const, label: "Devotional Section",       xp: 5   },
                { icon: "heart-outline"            as const, label: "Both Complete Devotional", xp: 30  },
                { icon: "barbell-outline"          as const, label: "Log Challenge Progress",   xp: 15  },
                { icon: "trophy-outline"           as const, label: "Win a Challenge",          xp: 50  },
                { icon: "wine-outline"             as const, label: "Plan a Date Night",        xp: 40  },
                { icon: "flag-outline"             as const, label: "Goal Progress",            xp: 10  },
                { icon: "flame"                    as const, label: "Streak Milestone",         xp: 25  },
              ].map(row => (
                <View key={row.label} style={styles.xpRow2}>
                  <View style={[styles.xpRowIcon, { backgroundColor: bg.accent + "20" }]}>
                    <Ionicons name={row.icon} size={16} color={bg.accent} />
                  </View>
                  <Text style={styles.xpRowLabel}>{row.label}</Text>
                  <View style={[styles.xpBadge, { backgroundColor: "#22C55E20" }]}>
                    <Text style={styles.xpBadgeText}>+{row.xp} XP</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* World Unlockables */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Your World</Text>
            <Text style={styles.sectionSub}>Unlockables earned through your relationship journey</Text>
            <View style={{ gap: 8, marginTop: 4 }}>
              {WORLD_UNLOCKABLES.map(item => {
                const unlocked = previewUnlocked || level >= item.unlockLevel;
                return (
                  <View
                    key={item.id}
                    style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 12, backgroundColor: unlocked ? "rgba(255,255,255,0.06)" : "transparent", opacity: unlocked ? 1 : 0.45 }}
                  >
                    <Text style={{ fontSize: 24, width: 32, textAlign: "center" }}>{item.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: "700", color: unlocked ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.35)" }}>{item.name}</Text>
                      <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginTop: 1 }}>{item.desc}</Text>
                    </View>
                    {unlocked
                      ? <Ionicons name="checkmark-circle" size={18} color={bg.accent} />
                      : <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                          <Ionicons name="lock-closed" size={12} color="rgba(255,255,255,0.3)" />
                          <Text style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", fontWeight: "700" }}>Lvl {item.unlockLevel}</Text>
                        </View>
                    }
                  </View>
                );
              })}
            </View>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header:         { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 8, justifyContent: "space-between" },
  backBtn:        { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.25)", alignItems: "center", justifyContent: "center" },
  headerTitle:    { fontSize: 16, fontWeight: "800", color: "rgba(255,255,255,0.90)", letterSpacing: 0.3 },

  companionHero:  { alignItems: "center", marginTop: 8, marginBottom: 4 },

  nameRow:        { alignItems: "center", gap: 8, paddingHorizontal: 24 },
  companionName:  { fontSize: 26, fontWeight: "900", color: "#ffffff", letterSpacing: -0.5, textAlign: "center" },
  nameInput:      { fontSize: 24, fontWeight: "800", color: "#fff", borderBottomWidth: 2, borderBottomColor: "rgba(255,255,255,0.5)", minWidth: 120, textAlign: "center", paddingBottom: 2 },
  levelBadge:     { borderRadius: 99, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1 },
  levelBadgeText: { fontSize: 12, fontWeight: "700" },

  xpSection:      { paddingHorizontal: 24, marginTop: 14, gap: 6 },
  xpRow:          { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  xpLabel:        { fontSize: 13, fontWeight: "700", color: "rgba(255,255,255,0.75)" },
  xpNext:         { fontSize: 11, fontWeight: "500", color: "rgba(255,255,255,0.45)" },
  xpTrack:        { height: 8, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 4, overflow: "hidden" },
  xpFill:         { height: 8, borderRadius: 4 },

  statsRow:       { flexDirection: "row", gap: 12, paddingHorizontal: 24, marginTop: 20 },
  statCard:       { flex: 1, borderRadius: 16, padding: 14, alignItems: "center", gap: 6, borderWidth: 1 },
  statIcon:       { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  statValue:      { fontSize: 18, fontWeight: "800", color: "#fff", letterSpacing: -0.4 },
  statLabel:      { fontSize: 10, fontWeight: "600", color: "rgba(255,255,255,0.55)", textAlign: "center" },

  sectionsWrap:   { paddingHorizontal: 20, gap: 14, marginTop: 20 },
  sectionCard:    { backgroundColor: "rgba(0,0,0,0.30)", borderRadius: 20, padding: 18, gap: 6, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  sectionTitle:   { fontSize: 16, fontWeight: "800", color: "rgba(255,255,255,0.90)" },
  sectionSub:     { fontSize: 12, fontWeight: "500", color: "rgba(255,255,255,0.45)", marginBottom: 8 },

  optionRow:      { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  worldOption:    { width: "46%", borderRadius: 14, overflow: "hidden", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.12)", height: 70 },
  worldOptionActive: { borderWidth: 2 },
  worldOptionLocked: { opacity: 0.45 },
  worldGrad:      { ...StyleSheet.absoluteFillObject },
  lockOverlay:    { ...StyleSheet.absoluteFillObject as any, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", gap: 2 },
  lockLabel:      { fontSize: 10, fontWeight: "700", color: "rgba(255,255,255,0.6)" },
  worldName:      { position: "absolute", bottom: 8, left: 0, right: 0, textAlign: "center", fontSize: 11, fontWeight: "700" },

  accOption:      { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.12)", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.05)" },
  accName:        { fontSize: 11, fontWeight: "600", color: "rgba(255,255,255,0.6)" },

  journeyRow:     { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 12 },
  journeyDot:     { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  journeyName:    { fontSize: 13, fontWeight: "700" },
  currentBadge:   { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  currentBadgeText:{ fontSize: 10, fontWeight: "700" },

  xpRow2:         { flexDirection: "row", alignItems: "center", gap: 12 },
  xpRowIcon:      { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  xpRowLabel:     { flex: 1, fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.75)" },
  xpBadge:        { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  xpBadgeText:    { fontSize: 11, fontWeight: "700", color: "#22C55E" },
});

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { FamilyActivity } from "../lib/familyNightActivities";
import { generateMovieSuggestions, MovieSuggestion } from "../lib/claudeService";

// The redesigned "Family Activity card" — a premium, Airbnb-Experiences-style
// detail view opened by tapping a card in the swipe deck (or a row in Saved
// Family Nights). The compact swipe card stays quick/glanceable for fast
// browsing; this is where a family actually decides to do the activity.
//
// No real photo pipeline exists in this app (confirmed across every other
// content-library feature this session — Date Wheel ideas, Home Project,
// the swipe deck itself all use gradient+icon "hero" treatments), so the
// hero here is a richer, warmer, layered version of that same language
// rather than genuine lifestyle photography.

const STREAMING_SERVICES = ["Netflix", "Disney+", "Hulu", "Prime Video", "Max", "Apple TV+", "Peacock", "Paramount+"];

interface Props {
  visible:       boolean;
  activity:      FamilyActivity | null;
  colors:        FullThemeColors;
  liked:         boolean;
  onClose:       () => void;
  onSave:        () => void;
  onAnotherIdea: () => void;
  onSchedule:    () => void;
}

export function FamilyActivityDetailSheet({ visible, activity, colors, liked, onClose, onSave, onAnotherIdea, onSchedule }: Props) {
  const insets = useSafeAreaInsets();
  const S = makeStyles(colors);

  const [showAiForm, setShowAiForm] = useState(false);
  const [kidsAges, setKidsAges]     = useState("");
  const [services, setServices]     = useState<string[]>([]);
  const [aiLoading, setAiLoading]   = useState(false);
  const [aiError, setAiError]       = useState(false);
  const [suggestions, setSuggestions] = useState<MovieSuggestion[] | null>(null);

  useEffect(() => {
    if (visible) { setShowAiForm(false); setKidsAges(""); setServices([]); setAiLoading(false); setAiError(false); setSuggestions(null); }
  }, [visible, activity?.id]);

  if (!activity) return null;
  const a = activity;

  const toggleService = (s: string) => setServices(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const runAi = async () => {
    setAiLoading(true); setAiError(false);
    try {
      const result = await generateMovieSuggestions({ kidsAges, streamingServices: services });
      if (result.length === 0) throw new Error("empty");
      setSuggestions(result);
    } catch {
      setAiError(true);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <ScrollView showsVerticalScrollIndicator={false} bounces>
          {/* ── HERO ── */}
          <LinearGradient colors={a.gradient} style={S.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <View style={S.heroGlowBig} pointerEvents="none" />
            <View style={S.heroGlowSmall} pointerEvents="none" />
            <View style={S.heroLights} pointerEvents="none">
              {Array.from({ length: 9 }).map((_, i) => (
                <View key={i} style={[S.heroLightDot, { opacity: 0.5 + (i % 3) * 0.18 }]} />
              ))}
            </View>
            <Pressable onPress={onClose} hitSlop={14} style={[S.closeBtn, { top: insets.top + 10 }]}>
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
            <Text style={S.heroEmoji}>{a.emoji}</Text>
            <Ionicons name={a.icon as any} size={72} color="rgba(255,255,255,0.92)" />
          </LinearGradient>

          <View style={S.content}>
            {/* ── TITLE ── */}
            <Text style={[S.title, { color: colors.foreground }]}>{a.emoji} {a.title}</Text>
            <Text style={[S.desc, { color: colors.mutedForeground }]}>{a.description}</Text>

            {/* ── QUICK INFO CHIPS ── */}
            <View style={S.chipRow}>
              <Chip icon="time-outline" label={a.durationLabel} colors={colors} />
              <Chip icon="people-outline" label={a.ages.includes("all_ages") ? "All Ages" : a.ages.map(g => g.replace("_", " ")).join(", ")} colors={colors} />
              <Chip icon={a.indoor ? "home-outline" : "sunny-outline"} label={a.indoor ? "Indoor" : "Outdoor"} colors={colors} />
              <Chip icon="wallet-outline" label={a.costLabel} colors={colors} />
            </View>

            {/* ── WHAT YOU'LL NEED ── */}
            <Section title="What You'll Need" colors={colors}>
              <View style={S.needGrid}>
                {a.whatYouNeed.map(item => (
                  <View key={item} style={[S.needChip, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                    <Ionicons name="checkmark-circle-outline" size={15} color={colors.primary} />
                    <Text style={[S.needChipText, { color: colors.foreground }]}>{item}</Text>
                  </View>
                ))}
              </View>
            </Section>

            {/* ── MAKE IT SPECIAL ── */}
            <Section title="Make It Special" colors={colors}>
              <View style={{ gap: 10 }}>
                {a.makeItSpecial.map(tip => (
                  <View key={tip} style={S.listRow}>
                    <Text style={S.listBullet}>⭐</Text>
                    <Text style={[S.listText, { color: colors.foreground }]}>{tip}</Text>
                  </View>
                ))}
              </View>
            </Section>

            {/* ── CONVERSATION STARTERS ── */}
            <Section title="Conversation Starters" colors={colors}>
              <View style={{ gap: 10 }}>
                {a.conversationStarters.map(q => (
                  <View key={q} style={S.listRow}>
                    <Text style={S.listBullet}>💬</Text>
                    <Text style={[S.listText, { color: colors.foreground }]}>{q}</Text>
                  </View>
                ))}
              </View>
            </Section>

            {/* ── AI ENHANCEMENT ── */}
            {a.aiFeature && (
              <Section title="AI Enhancement" colors={colors}>
                {!showAiForm && !suggestions && (
                  <Pressable onPress={() => setShowAiForm(true)} style={[S.aiBtn, { borderColor: colors.primary + "50" }]}>
                    <Ionicons name="sparkles" size={16} color={colors.primary} />
                    <Text style={[S.aiBtnText, { color: colors.primary }]}>{a.aiFeature.label}</Text>
                  </Pressable>
                )}

                {showAiForm && !suggestions && (
                  <View style={{ gap: 14 }}>
                    <View>
                      <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>KIDS' AGES</Text>
                      <TextInput
                        style={[S.input, { backgroundColor: colors.card, borderColor: colors.border + "50", color: colors.foreground }]}
                        placeholder="e.g. 6 and 9"
                        placeholderTextColor={colors.mutedForeground}
                        value={kidsAges}
                        onChangeText={setKidsAges}
                      />
                    </View>
                    <View>
                      <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>STREAMING SERVICES</Text>
                      <View style={S.needGrid}>
                        {STREAMING_SERVICES.map(s => {
                          const on = services.includes(s);
                          return (
                            <Pressable
                              key={s}
                              onPress={() => toggleService(s)}
                              style={[S.needChip, { backgroundColor: on ? colors.primary + "14" : colors.card, borderColor: on ? colors.primary : colors.border + "40" }]}
                            >
                              <Text style={[S.needChipText, { color: on ? colors.primary : colors.foreground }]}>{s}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                    <Pressable disabled={aiLoading} onPress={runAi} style={[S.aiBtn, { borderColor: colors.primary + "50", backgroundColor: colors.primary + "10" }]}>
                      {aiLoading ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="sparkles" size={16} color={colors.primary} />}
                      <Text style={[S.aiBtnText, { color: colors.primary }]}>{aiLoading ? "Thinking…" : "Get Suggestions"}</Text>
                    </Pressable>
                    {aiError && (
                      <Text style={{ fontSize: 12.5, color: colors.mutedForeground, textAlign: "center" }}>Couldn't reach the AI — try again in a moment.</Text>
                    )}
                  </View>
                )}

                {suggestions && (
                  <View style={{ gap: 10 }}>
                    {suggestions.map(m => (
                      <View key={m.title} style={[S.movieCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                        <Text style={[S.movieTitle, { color: colors.foreground }]}>{m.title}</Text>
                        {!!m.reason && <Text style={[S.movieReason, { color: colors.mutedForeground }]}>{m.reason}</Text>}
                      </View>
                    ))}
                    <Pressable onPress={() => { setSuggestions(null); setShowAiForm(true); }} style={{ alignSelf: "center", marginTop: 4 }}>
                      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary }}>Try different picks</Text>
                    </Pressable>
                  </View>
                )}
              </Section>
            )}

            <View style={{ height: 8 }} />
          </View>
        </ScrollView>

        {/* ── PRIMARY CTA + SECONDARY ACTIONS (pinned) ── */}
        <View style={[S.footer, { paddingBottom: insets.bottom + 16, borderTopColor: colors.border + "30" }]}>
          <Pressable style={S.primaryBtn} onPress={onSchedule}>
            <LinearGradient colors={[colors.primary, colors.purple]} style={S.primaryBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={S.primaryBtnText}>{a.emoji} Start Family Night</Text>
            </LinearGradient>
          </Pressable>

          <View style={S.secondaryRow}>
            <Pressable style={S.secondaryBtn} onPress={onSave}>
              <Ionicons name={liked ? "heart" : "heart-outline"} size={18} color={liked ? colors.primary : colors.mutedForeground} />
              <Text style={[S.secondaryBtnText, liked && { color: colors.primary, fontWeight: "700" }]}>{liked ? "Saved" : "Save"}</Text>
            </Pressable>
            <Pressable style={S.secondaryBtn} onPress={onSchedule}>
              <Ionicons name="calendar-outline" size={18} color={colors.mutedForeground} />
              <Text style={S.secondaryBtnText}>Schedule</Text>
            </Pressable>
            <Pressable style={S.secondaryBtn} onPress={onAnotherIdea}>
              <Ionicons name="refresh-outline" size={18} color={colors.mutedForeground} />
              <Text style={S.secondaryBtnText}>Another Idea</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Section({ title, colors, children }: { title: string; colors: FullThemeColors; children: React.ReactNode }) {
  const S = makeStyles(colors);
  return (
    <View style={S.section}>
      <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

function Chip({ icon, label, colors }: { icon: string; label: string; colors: FullThemeColors }) {
  const S = makeStyles(colors);
  return (
    <View style={[S.chip, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
      <Ionicons name={icon as any} size={14} color={colors.primary} />
      <Text style={[S.chipText, { color: colors.foreground }]}>{label}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },

  hero: { height: 260, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  heroGlowBig:   { position: "absolute", width: 340, height: 340, borderRadius: 170, top: -100, backgroundColor: "rgba(255,255,255,0.14)" },
  heroGlowSmall: { position: "absolute", width: 180, height: 180, borderRadius: 90, bottom: -60, right: -30, backgroundColor: "rgba(255,255,255,0.10)" },
  heroLights: { position: "absolute", top: 22, flexDirection: "row", gap: 16 },
  heroLightDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#FDE68A" },
  heroEmoji: { fontSize: 46, marginBottom: 4 },
  closeBtn: {
    position: "absolute", right: 16, width: 34, height: 34, borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.28)", alignItems: "center", justifyContent: "center",
  },

  content: { padding: 22, gap: 4 },
  title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  desc:  { fontSize: 14.5, lineHeight: 21, fontWeight: "500", marginTop: 6 },

  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontSize: 12.5, fontWeight: "700" },

  section: { marginTop: 26, gap: 12 },
  sectionLabel: { fontSize: 11.5, fontWeight: "800", letterSpacing: 0.8 },

  needGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  needChip: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  needChipText: { fontSize: 13, fontWeight: "600" },

  listRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  listBullet: { fontSize: 15, marginTop: 1 },
  listText: { flex: 1, fontSize: 14.5, lineHeight: 20, fontWeight: "500" },

  fieldLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.6, marginBottom: 8 },
  input: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14.5, fontWeight: "600" },

  aiBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1.5, borderRadius: 14, paddingVertical: 14 },
  aiBtnText: { fontSize: 14.5, fontWeight: "800" },

  movieCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 3 },
  movieTitle: { fontSize: 15, fontWeight: "800" },
  movieReason: { fontSize: 13, lineHeight: 18, fontWeight: "500" },

  footer: { paddingHorizontal: 20, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  primaryBtn: { borderRadius: 18, overflow: "hidden" },
  primaryBtnGrad: { paddingVertical: 17, alignItems: "center" },
  primaryBtnText: { fontSize: 16.5, fontWeight: "800", color: "#fff" },

  secondaryRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 14 },
  secondaryBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 10 },
  secondaryBtnText: { fontSize: 12.5, fontWeight: "600", color: c.mutedForeground },
});

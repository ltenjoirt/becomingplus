import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import { PhotoSubmission, parsePhotoSubmission } from "../lib/creativeGame";
import { ZoomableImageViewer } from "./ZoomableImageViewer";

// ── PhotoPromptReveal (Phase 4E) ──────────────────────────────────────────────
// The payoff once both partners submitted: both photos shown together with an
// elegant Apple-style entrance (no confetti / countdown / spinners), the
// original shared prompt, lightweight per-photo reactions (reusing the engine's
// responseReactions), rotating conversation starters, and a full-screen
// pinch/pan/double-tap viewer. Records that this partner opened the reveal; once
// BOTH have (markRevealViewed → true), it finalizes via the passed onFinalize
// (useCreativeGameFlow.finalize). No editing, scoring, captions, or sharing.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#EC4899", ACCENT2 = "#F977B6";

const REACTIONS = [
  { id: "love",  label: "Love it",       emoji: "❤️" },
  { id: "laugh", label: "Made me laugh", emoji: "😂" },
  { id: "sweet", label: "So sweet",      emoji: "🥹" },
  { id: "shot",  label: "Nice shot",     emoji: "👏" },
];

const CONVO = [
  "What made you choose this?",
  "Tell the story behind this photo.",
  "What were you thinking when you took it?",
  "What almost made the cut?",
  "What do you love most about theirs?",
];

function hashStr(s: string): number { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

interface Props {
  session:     GameSession;
  myCode:      string;
  partnerName: string;
  promptId:    string;
  promptText:  string;
  onFinalize:  () => void;
  onPlayAgain: () => void;
  onClose:     () => void;
}

export function PhotoPromptReveal(props: Props) {
  const { session, myCode, partnerName, promptId, promptText, onFinalize, onPlayAgain } = props;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { getAnswers, setResponseReaction, markRevealViewed } = useGameSessionActions();

  const otherCode = session.participantIds.find(id => id !== myCode);

  // Load both submissions (URL + dims). Reuses the answers subcollection.
  const [mySub, setMySub] = useState<PhotoSubmission | null>(null);
  const [partnerSub, setPartnerSub] = useState<PhotoSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    Promise.all([getAnswers(session.id, myCode), otherCode ? getAnswers(session.id, otherCode) : Promise.resolve({})])
      .then(([mine, theirs]) => {
        if (cancelled) return;
        setMySub(parsePhotoSubmission(mine[promptId]));
        setPartnerSub(parsePhotoSubmission((theirs as any)[promptId]));
        setLoading(false);
      })
      .catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, myCode, otherCode]);

  const cardsReady = !loading && !!mySub && (!otherCode || !!partnerSub);

  // Record this partner as having viewed; finalize once BOTH have viewed.
  const viewedRef = useRef(false);
  useEffect(() => {
    if (viewedRef.current) return; viewedRef.current = true;
    markRevealViewed(session.id, myCode).then(both => { if (both) onFinalize(); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Your photos are ready." → ~500ms → elegant staggered entrance.
  const [revealed, setRevealed] = useState(false);
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!cardsReady) return;
    const t = setTimeout(() => {
      setRevealed(true);
      Animated.stagger(140, [
        Animated.timing(a1, { toValue: 1, duration: 480, useNativeDriver: true }),
        Animated.timing(a2, { toValue: 1, duration: 480, useNativeDriver: true }),
      ]).start();
    }, 500);
    return () => clearTimeout(t);
  }, [cardsReady, a1, a2]);

  const starters = useMemo(() => {
    const seed = hashStr(session.id);
    return [0, 1, 2].map(i => CONVO[(seed + i) % CONVO.length]);
  }, [session.id]);

  const [zoom, setZoom] = useState<{ uri: string; label: string } | null>(null);

  const anim = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] });

  const PhotoCard = ({ sub, label, author, av }: { sub: PhotoSubmission; label: string; author: string; av: Animated.Value }) => {
    const ar = sub.width > 0 && sub.height > 0 ? sub.width / sub.height : 1;
    const myReact = session.responseReactions?.[`${promptId}::${author}::${myCode}`];
    const theirReact = otherCode ? session.responseReactions?.[`${promptId}::${author}::${otherCode}`] : undefined;
    return (
      <Animated.View style={[{ marginBottom: 20 }, anim(av)]}>
        <Text style={[S.cardLabel, { color: colors.foreground }]}>{label}</Text>
        <Pressable
          onPress={() => sub.downloadURL && setZoom({ uri: sub.downloadURL, label: `${label}'s photo` })}
          accessibilityRole="imagebutton" accessibilityLabel={`${label}'s photo, tap to view full screen`}
          style={[S.imageCard, { aspectRatio: ar }]}
        >
          {sub.downloadURL
            ? <Image source={{ uri: sub.downloadURL }} style={StyleSheet.absoluteFill} resizeMode="contain" />
            : <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}><Ionicons name="image-outline" size={40} color="#B0B0B0" /></View>}
          <View style={S.expandHint}><Ionicons name="expand-outline" size={14} color="#1E1E1E" /></View>
        </Pressable>
        <View style={S.reactRow}>
          {REACTIONS.map(r => {
            const on = myReact === r.id;
            return (
              <Pressable key={r.id} onPress={() => setResponseReaction(session.id, `${promptId}::${author}::${myCode}`, on ? null : r.id)}
                accessibilityRole="button" accessibilityLabel={r.label} accessibilityState={{ selected: on }}
                style={[S.reactChip, { borderColor: on ? ACCENT : colors.border + "60", backgroundColor: on ? ACCENT + "1A" : "transparent" }]}>
                <Text style={{ fontSize: 13 }}>{r.emoji}</Text>
                <Text style={[S.reactText, { color: on ? ACCENT : colors.mutedForeground }]}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {theirReact && <Text style={[S.partnerReact, { color: colors.mutedForeground }]}>{partnerName} reacted: {REACTIONS.find(r => r.id === theirReact)?.emoji ?? ""} {REACTIONS.find(r => r.id === theirReact)?.label ?? theirReact}</Text>}
      </Animated.View>
    );
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <View style={{ width: 40 }} />
        <Text style={[S.navTitle, { color: colors.foreground }]}>Photo Prompt</Text>
        <View style={{ width: 40 }} />
      </View>

      {!revealed ? (
        <View style={S.center}>
          <Text style={{ fontSize: 56 }}>📸</Text>
          <Text style={[S.bigTitle, { color: colors.foreground, textAlign: "center" }]}>Your photos are ready.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
          <View style={[S.promptCard, { backgroundColor: ACCENT + "12", borderColor: ACCENT + "2A" }]}>
            <Text style={[S.promptLabel, { color: ACCENT }]}>PROMPT</Text>
            <Text style={[S.promptText, { color: colors.foreground }]}>{promptText}</Text>
          </View>

          {mySub && <PhotoCard sub={mySub} label="You" author={myCode} av={a1} />}
          {partnerSub && otherCode && <PhotoCard sub={partnerSub} label={partnerName} author={otherCode} av={a2} />}

          <View style={[S.startersCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 8 }}>
              <Ionicons name="chatbubbles-outline" size={16} color={ACCENT} />
              <Text style={[S.startersTitle, { color: ACCENT }]}>Talk about it</Text>
            </View>
            {starters.map((s, i) => <Text key={i} style={[S.starterText, { color: colors.foreground }]}>{`•  ${s}`}</Text>)}
          </View>

          <Pressable style={S.primaryWrap} onPress={onPlayAgain} accessibilityRole="button" accessibilityLabel="Play again">
            <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Play Again</Text></LinearGradient>
          </Pressable>
          <Pressable style={[S.secondary, { borderColor: colors.border + "80", marginTop: 10 }]} onPress={() => router.replace("/play-together" as any)} accessibilityRole="button" accessibilityLabel="Back to Play Together"><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Back to Play Together</Text></Pressable>
          <Pressable style={S.doneBtn} onPress={() => router.replace("/(tabs)" as any)} accessibilityRole="button" accessibilityLabel="Return home"><Text style={[S.doneTxt, { color: colors.mutedForeground }]}>Return Home</Text></Pressable>
        </ScrollView>
      )}

      <ZoomableImageViewer uri={zoom?.uri ?? null} label={zoom?.label} onClose={() => setZoom(null)} />
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 28 },
  bigTitle: { fontSize: 24, fontWeight: "900", letterSpacing: -0.4 },

  promptCard: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 18, gap: 4 },
  promptLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.6 },
  promptText: { fontSize: 17, fontWeight: "800", lineHeight: 23 },

  cardLabel: { fontSize: 15, fontWeight: "800", marginBottom: 8 },
  imageCard: { width: "100%", borderRadius: 16, overflow: "hidden", backgroundColor: "#F6F6F7", borderWidth: 1, borderColor: "#00000018" },
  expandHint: { position: "absolute", right: 8, bottom: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center" },
  reactRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 10 },
  reactChip: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 },
  reactText: { fontSize: 11.5, fontWeight: "700" },
  partnerReact: { fontSize: 11.5, fontWeight: "600", marginTop: 6, fontStyle: "italic" },

  startersCard: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 4, marginBottom: 8, gap: 6 },
  startersTitle: { fontSize: 13, fontWeight: "800" },
  starterText: { fontSize: 14, lineHeight: 21 },

  primaryWrap: { borderRadius: 16, overflow: "hidden", marginTop: 16, width: "100%" },
  primary: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondary: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 15, alignItems: "center" },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  doneBtn: { marginTop: 12, paddingVertical: 10, alignItems: "center" },
  doneTxt: { fontSize: 14, fontWeight: "700" },
});

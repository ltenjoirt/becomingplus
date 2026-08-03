import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import { buildSessionQuestionIds, PLAY_GAME_META } from "../lib/playTogetherGames";
import { haptic } from "../lib/playTogetherHaptics";
import { useReducedMotion } from "../lib/useReducedMotion";
import { GameRulesButton } from "./GameRulesButton";
import { GAME_RULES } from "../constants/gameRules";
import { deriveCaptionView, CAPTION_REACTIONS, CaptionReactionId } from "../lib/captionThis/model";
import {
  chooseCaptionCategory, pickCaption, reactCaption, toggleCaptionFavorite,
  nextCaptionRound, finalizeCaptionThis,
} from "../lib/captionThis/service";
import { CAPTION_CATEGORIES } from "../lib/playTogetherContent/captionThis";
import { CaptionRoundImage } from "../lib/captionThis/model";
import { useResolvedCaptionImage, prefetchCaptionImage } from "../lib/captionThis/imageService";

// ── Caption This — couples laughter game ──────────────────────────────────────
// Host picks a category → each round a funny image fills the screen and both
// partners secretly pick the funniest caption from the SAME cards → both picks
// reveal together → both react (no scores) → next image → a warm shared-laughs
// summary with saved favorites. What Do You Meme meets a date-night bonding game.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#8B5CF6", ACCENT2 = "#B98BF8";

interface Props {
  visible: boolean; session: GameSession | null; myCode: string; myName: string;
  partnerName: string; hasPartner: boolean; onClose: () => void;
  onPlayAgain?: () => void; onGameCompleted?: () => void;
}

export function CaptionThisGameScreen(props: Props) {
  const { colors } = useTheme();
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="fullScreen">
      {props.session ? <Content {...props} session={props.session} /> : (
        <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      )}
    </Modal>
  );
}

// A subtle shimmering skeleton shown ONLY while a remote image loads. Never text —
// the game never displays a written description in place of the picture.
function ImageSkeleton({ colors, reduceMotion }: { colors: FullThemeColors; reduceMotion: boolean }) {
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (reduceMotion) { pulse.setValue(0.7); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: pulse, alignItems: "center", justifyContent: "center" }]}>
      <LinearGradient colors={[ACCENT + "26", ACCENT2 + "14"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <ActivityIndicator size="small" color={ACCENT} />
    </Animated.View>
  );
}

// The funny image centerpiece — ALWAYS a real picture (bundled offline data URI or
// a downloaded/cached remote image, with a bundled fallback on any failure). While a
// remote image loads, a subtle skeleton fills the frame; the round is gated on
// `ready` so an empty box is never shown. The accessibility description is exposed to
// screen readers only (accessibilityLabel) — it never appears visually.
function CaptionImage({ image, colors, S, style, reduceMotion }: {
  image: CaptionRoundImage | null; colors: FullThemeColors; S: any; style?: any; reduceMotion: boolean;
}) {
  const { source, description, ready } = useResolvedCaptionImage(image);
  return (
    <View style={[S.imageCard, { borderColor: colors.border + "40" }, style]}>
      {source ? (
        <Image source={source} style={StyleSheet.absoluteFill} resizeMode="cover" accessible accessibilityLabel={description || "Caption This image"} />
      ) : null}
      {(!ready || !source) && <ImageSkeleton colors={colors} reduceMotion={reduceMotion} />}
    </View>
  );
}

// One large rounded caption card that springs when selected (smooth selection).
function CaptionCard({ text, selected, dimmed, disabled, onPress, colors, S, reduceMotion }: {
  text: string; selected: boolean; dimmed: boolean; disabled: boolean; onPress: () => void;
  colors: FullThemeColors; S: any; reduceMotion: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) { scale.setValue(selected ? 1.02 : 1); return; }
    Animated.spring(scale, { toValue: selected ? 1.03 : 1, friction: 6, tension: 90, useNativeDriver: true }).start();
  }, [selected, reduceMotion, scale]);
  return (
    <Animated.View style={{ transform: [{ scale }], opacity: dimmed ? 0.45 : 1 }}>
      <Pressable
        onPress={onPress} disabled={disabled}
        accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={text}
        style={[S.card, { backgroundColor: selected ? ACCENT + (colors.background === "#000000" ? "26" : "16") : colors.card, borderColor: selected ? ACCENT : colors.border + "55" }]}
      >
        <Text style={[S.cardText, { color: colors.foreground }]}>{text}</Text>
        {selected && <View style={[S.cardCheck, { backgroundColor: ACCENT }]}><Ionicons name="checkmark" size={14} color="#fff" /></View>}
      </Pressable>
    </Animated.View>
  );
}

function Content({ session, myCode, myName, partnerName, onClose, onGameCompleted }: Props & { session: GameSession }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = React.useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { startSession } = useGameSessionActions();

  const st = session.captionThis ?? null;
  const view = deriveCaptionView(st, myCode);
  const round = view.roundNumber;

  // Reveal entrance animation, re-run each round the pair is revealed.
  const revealAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (view.phase !== "reveal") return;
    if (reduceMotion) { revealAnim.setValue(1); return; }
    revealAnim.setValue(0);
    Animated.spring(revealAnim, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }).start();
  }, [view.phase, round, reduceMotion, revealAnim]);

  // One-shot advance lock per round (Next button; reset when the round changes).
  const advancedRef = useRef(false);
  useEffect(() => { advancedRef.current = false; }, [round]);

  // Preload the NEXT round's image (download + cache) so it's ready before this
  // round ends — seamless, no waiting. Best-effort; bundled images are no-ops.
  useEffect(() => {
    const next = st?.rounds?.[round]?.image;   // round is 1-based → index `round` is the next round
    if (next) prefetchCaptionImage(next);
  }, [st?.rounds, round]);
  const goNext = () => {
    if (advancedRef.current) return;
    advancedRef.current = true;                    // disable immediately
    haptic("light");
    nextCaptionRound(session.id, round, "next-button").catch(() => {});
  };

  // Finalize once when the summary is reached (deterministic history + stats claim).
  const finalizedRef = useRef(false);
  useEffect(() => {
    if (view.phase !== "summary" || finalizedRef.current) return;
    finalizedRef.current = true;
    const p1Name = myCode === session.createdBy ? myName : partnerName;
    const p2Name = myCode === session.createdBy ? partnerName : myName;
    finalizeCaptionThis(session, { p1Name, p2Name }).then(() => onGameCompleted?.()).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.phase]);

  const playAgain = async () => {
    const id = await startSession("caption_this", PLAY_GAME_META.caption_this.label, "separate", buildSessionQuestionIds("caption_this"));
    if (id) router.replace({ pathname: "/play-game-session", params: { sessionId: id } } as any);
  };

  const header = (title: string, sub?: string) => (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
        <Ionicons name="close" size={24} color={colors.foreground} />
      </Pressable>
      <View style={{ flex: 1, alignItems: "center" }}>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
        {!!sub && <Text style={[S.navSub, { color: colors.mutedForeground }]}>{sub}</Text>}
      </View>
      <GameRulesButton rules={GAME_RULES.caption_this} title="Caption This" color={ACCENT} />
    </View>
  );

  // ── LOADING ──
  if (!st || view.phase === "loading") {
    return <View style={[S.root, { backgroundColor: colors.background }]}>{header("Caption This")}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  }

  // ── CATEGORY SELECT (host) ──
  if (view.phase === "category_select") {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        {header("Caption This")}
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
          <Text style={[S.h1, { color: colors.foreground }]}>Pick a category</Text>
          <Text style={[S.sub, { color: colors.mutedForeground, marginBottom: 18 }]}>Choose what you'll laugh at together. {partnerName} is waiting for you.</Text>
          <View style={S.catGrid}>
            {CAPTION_CATEGORIES.map(c => (
              <Pressable
                key={c.id} onPress={() => { haptic("medium"); chooseCaptionCategory(session.id, myCode, c.id); }}
                accessibilityRole="button" accessibilityLabel={c.name}
                style={[S.catCard, { backgroundColor: colors.card, borderColor: colors.border + "55" }]}
              >
                <Text style={[S.catText, { color: colors.foreground }]}>{c.name}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    );
  }

  // ── PARTNER WAITING (host is choosing) ──
  if (view.phase === "waiting_host") {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        {header("Caption This")}
        <View style={S.center}>
          <ActivityIndicator size="large" color={ACCENT} />
          <Text style={[S.h1, { color: colors.foreground, textAlign: "center", marginTop: 14 }]}>{partnerName} is picking a category</Text>
          <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center" }]}>Get ready to laugh — the first image is coming up.</Text>
        </View>
      </View>
    );
  }

  // ── SUMMARY ──
  if (view.phase === "summary") {
    const favScenes = st.favorites
      .map(k => ({ k, round: parseInt(k, 10) }))
      .sort((a, b) => a.round - b.round)
      .map(({ k, round }) => {
        const r = st.rounds[round - 1];
        const mine = st.picks[k]?.[myCode];
        return { round, alt: r?.image?.description ?? "", caption: mine != null && r ? r.options[mine] : "" };
      });
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        {header("Caption This")}
        <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: insets.bottom + 24, alignItems: "center" }} showsVerticalScrollIndicator={false}>
          <Text style={{ fontSize: 52 }}>🎉</Text>
          <Text style={[S.h1, { color: colors.foreground, textAlign: "center", marginTop: 6 }]}>Tonight you shared {view.laughCount} laughs together.</Text>
          <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center", marginTop: 6 }]}>You discovered a little more of each other's sense of humor.</Text>

          {favScenes.length > 0 ? (
            <View style={{ width: "100%", marginTop: 22 }}>
              <Text style={[S.h2, { color: colors.foreground }]}>Your saved favorites</Text>
              {favScenes.map(f => (
                <View key={f.round} style={[S.favRow, { backgroundColor: colors.card, borderColor: colors.border + "45" }]}>
                  <Ionicons name="heart" size={16} color={ACCENT} />
                  <View style={{ flex: 1 }}>
                    <Text style={[S.favCaption, { color: colors.foreground }]} numberOfLines={2}>“{f.caption}”</Text>
                    <Text style={[S.favAlt, { color: colors.mutedForeground }]} numberOfLines={1}>{f.alt}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[S.sub, { color: colors.mutedForeground, textAlign: "center", marginTop: 18 }]}>Tip: tap the heart on a round to save your favorite moments.</Text>
          )}

          <View style={{ width: "100%", gap: 10, marginTop: 26 }}>
            <Pressable style={S.primaryWrap} onPress={playAgain} accessibilityRole="button" accessibilityLabel="Play again">
              <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}><Text style={S.primaryTxt}>Play Again</Text></LinearGradient>
            </Pressable>
            <Pressable style={S.ghostBtn} onPress={() => router.replace("/play-together" as any)} accessibilityRole="button" accessibilityLabel="Back to Play Together">
              <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Back to Play Together</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ── PLAYING: SELECTING or REVEAL ──
  const image = view.image;
  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {header("Caption This", `Image ${round} of ${view.totalRounds}${view.categoryName ? ` · ${view.categoryName}` : ""}`)}

      {view.phase === "selecting" ? (
        <View style={{ flex: 1 }}>
          {/* Image = the centerpiece (~65% of the play area) */}
          <View style={{ flex: 0.66, paddingHorizontal: 16, paddingTop: 6 }}>
            <CaptionImage image={image} colors={colors} S={S} style={{ flex: 1 }} reduceMotion={reduceMotion} />
          </View>
          <View style={{ flex: 0.34 }}>
            <Text style={[S.prompt, { color: colors.foreground }]}>
              {view.iPicked ? `Locked in! Waiting for ${partnerName}…` : "Pick the funniest caption"}
            </Text>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 16, gap: 10 }} showsVerticalScrollIndicator={false}>
              {view.options.map((text, i) => (
                <CaptionCard
                  key={i} text={text}
                  selected={view.myPick === i}
                  dimmed={view.iPicked && view.myPick !== i}
                  disabled={view.iPicked}
                  onPress={() => { haptic("light"); pickCaption(session.id, myCode, round, i).catch(() => {}); }}
                  colors={colors} S={S} reduceMotion={reduceMotion}
                />
              ))}
            </ScrollView>
          </View>
        </View>
      ) : (
        // REVEAL
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 16 }} showsVerticalScrollIndicator={false}>
          <CaptionImage image={image} colors={colors} S={S} style={{ height: 220, marginTop: 6 }} reduceMotion={reduceMotion} />

          <Animated.View style={{
            opacity: revealAnim,
            transform: [{ translateY: revealAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
            marginTop: 14, gap: 10,
          }}>
            <Text style={[S.revealPrompt, { color: colors.foreground }]}>Which one made you laugh more?</Text>
            {[
              { label: "You", idx: view.myPick, fav: false },
              { label: partnerName, idx: view.partnerPick, fav: false },
            ].map((c, k) => (
              <View key={k} style={[S.revealCard, { backgroundColor: colors.card, borderColor: ACCENT + "40" }]}>
                <Text style={[S.revealWho, { color: ACCENT }]}>{c.label}</Text>
                <Text style={[S.revealText, { color: colors.foreground }]}>
                  {c.idx != null && view.options[c.idx] ? `“${view.options[c.idx]}”` : "…"}
                </Text>
              </View>
            ))}

            {/* Reactions — cooperative, no scoring */}
            <View style={S.reactRow}>
              {CAPTION_REACTIONS.map(r => {
                const on = view.myReaction === r.id;
                return (
                  <Pressable
                    key={r.id} onPress={() => { haptic("light"); reactCaption(session.id, myCode, round, r.id as CaptionReactionId).catch(() => {}); }}
                    accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={r.label}
                    style={[S.reactChip, { backgroundColor: on ? ACCENT + "1A" : colors.card, borderColor: on ? ACCENT : colors.border + "55" }]}
                  >
                    <Text style={{ fontSize: 20 }}>{r.emoji}</Text>
                    <Text style={[S.reactLabel, { color: on ? ACCENT : colors.mutedForeground }]} numberOfLines={1}>{r.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {!!view.partnerReaction && (
              <Text style={[S.partnerReact, { color: colors.mutedForeground }]}>
                {partnerName} reacted {CAPTION_REACTIONS.find(r => r.id === view.partnerReaction)?.emoji}
              </Text>
            )}

            <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
              <Pressable onPress={() => { haptic("light"); toggleCaptionFavorite(session.id, round).catch(() => {}); }} style={[S.favBtn, { borderColor: view.isFavorite ? ACCENT : colors.border + "70" }]} accessibilityRole="button" accessibilityLabel={view.isFavorite ? "Remove favorite" : "Save favorite"}>
                <Ionicons name={view.isFavorite ? "heart" : "heart-outline"} size={18} color={ACCENT} />
                <Text style={[S.favBtnTxt, { color: view.isFavorite ? ACCENT : colors.foreground }]}>{view.isFavorite ? "Saved" : "Save"}</Text>
              </Pressable>
              <Pressable onPress={goNext} style={[S.primaryWrap, { flex: 1 }]} accessibilityRole="button" accessibilityLabel={round >= view.totalRounds ? "See summary" : "Next image"}>
                <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                  <Text style={S.primaryTxt}>{round >= view.totalRounds ? "See Summary" : "Next Image"}</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" />
                </LinearGradient>
              </Pressable>
            </View>
          </Animated.View>
        </ScrollView>
      )}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.border + "26" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  navSub: { fontSize: 11.5, fontWeight: "700", marginTop: 1 },

  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 8 },
  h1: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5 },
  h2: { fontSize: 16, fontWeight: "800", marginBottom: 10 },
  sub: { fontSize: 14.5, fontWeight: "500", lineHeight: 21 },

  // image centerpiece
  imageCard: { borderRadius: 26, borderWidth: 1, overflow: "hidden", backgroundColor: c.card },
  imageIconTile: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  imageAlt: { fontSize: 17, fontWeight: "700", textAlign: "center", lineHeight: 24 },

  // caption cards
  prompt: { fontSize: 14.5, fontWeight: "800", textAlign: "center", paddingHorizontal: 16, paddingVertical: 10 },
  card: { borderRadius: 18, borderWidth: 1.5, paddingVertical: 16, paddingHorizontal: 18, minHeight: 58, justifyContent: "center" },
  cardText: { fontSize: 15.5, fontWeight: "700", lineHeight: 21 },
  cardCheck: { position: "absolute", top: 10, right: 10, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },

  // category
  catGrid: { gap: 10 },
  catCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 16, borderWidth: 1.5, paddingVertical: 17, paddingHorizontal: 18 },
  catText: { fontSize: 16, fontWeight: "800" },

  // reveal
  revealPrompt: { fontSize: 18, fontWeight: "900", textAlign: "center", letterSpacing: -0.3 },
  revealCard: { borderRadius: 18, borderWidth: 1.5, padding: 16, gap: 4 },
  revealWho: { fontSize: 12, fontWeight: "900", letterSpacing: 0.4, textTransform: "uppercase" },
  revealText: { fontSize: 16.5, fontWeight: "700", lineHeight: 23 },
  reactRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  reactChip: { flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 999, borderWidth: 1.5, paddingVertical: 9, paddingHorizontal: 13 },
  reactLabel: { fontSize: 13, fontWeight: "800" },
  partnerReact: { fontSize: 13, fontWeight: "700", textAlign: "center" },

  favBtn: { flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 16, justifyContent: "center" },
  favBtnTxt: { fontSize: 15, fontWeight: "800" },
  favRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 10 },
  favCaption: { fontSize: 15, fontWeight: "700", lineHeight: 20 },
  favAlt: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },

  primaryWrap: { borderRadius: 16, overflow: "hidden" },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  ghostBtn: { paddingVertical: 12, alignItems: "center" },
  ghostTxt: { fontSize: 14.5, fontWeight: "700" },
});

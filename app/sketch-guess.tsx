import React, { useEffect, useRef, useState } from "react";
import { Animated, View, Text, Pressable, StyleSheet, ActivityIndicator, Easing, TextInput, Keyboard, KeyboardAvoidingView, Platform, ScrollView, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import {
  useSketchGuessMatch, createSketchGuessMatch, findActiveSketchGuessMatch,
  beginSketchGuessMatch, SketchGuessMatch, SKETCH_GUESS_COLLECTION,
  useSketchSecret, chooseSketchPrompt,
  updateSketchStrokes, streamLiveStroke, SGStroke, SG_ROUND_SECONDS,
  submitSketchGuess, isGuessCorrect, solveSketchRound, timeoutSketchRound, advanceSketchRound, rematchSketchGuess, SGRoundResult,
  saveSketchGallery, useSketchGallery, setSketchReady, remindSketchPartner,
  setSketchCategories, startSketchRounds,
} from "../lib/sketchGuess";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { GuessFeed } from "../components/sketch/GuessFeed";
import { Confetti } from "../components/multiplayer/Confetti";
import { pickRandomPrompt, SKETCH_CATEGORY_META, categoryName, categoriesSummary, RANDOM_CATEGORY_ID, SketchCategoryMeta } from "../constants/sketchPrompts";
import { useMatchPresence, isPresent } from "../lib/matchPresence";
import { PlayerConnectionRow } from "../components/multiplayer/PlayerConnectionRow";
import { ReadyCountdown } from "../components/multiplayer/ReadyCountdown";
import { RoleReveal } from "../components/multiplayer/RoleReveal";
import { GameTimer } from "../components/multiplayer/GameTimer";
import { SketchCanvas, SketchTool } from "../components/sketch/SketchCanvas";
import { SketchToolbar, SKETCH_COLORS, SKETCH_SIZES } from "../components/sketch/SketchToolbar";

// ── Sketch & Guess (Phase 2) — matchmaking, lobby, roles ──────────────────────
// A live lobby (avatars + connection status), a ready countdown once both are
// connected, race-safe match begin (random first Artist, roles alternate), and
// an animated role reveal. Reconnects are handled by the shared match-presence
// heartbeat. Its own screen/collection — Draw Together is untouched.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#8B5CF6", ACCENT2 = "#B98BF8";

// Fixed drawing aspect (width : height) shared by the Artist AND the Guesser so
// normalized 0..1 stroke coordinates render identically on every device — the
// artwork is never stretched, cropped, or re-scaled differently between phones.
const CANVAS_ASPECT = 3 / 4;

// Largest CANVAS_ASPECT box that fits (contains) inside a measured w×h area. Both
// faces size their canvas from this against their live, measured region — so the
// drawing shrinks to fit (never crops) when the keyboard reduces the region.
function fitBox(w: number, h: number): { w: number; h: number } {
  if (w <= 0 || h <= 0) return { w: 0, h: 0 };
  let bw = w, bh = w / CANVAS_ASPECT;          // width-limited
  if (bh > h) { bh = h; bw = h * CANVAS_ASPECT; } // else height-limited
  return { w: Math.round(bw), h: Math.round(bh) };
}

export default function SketchGuessScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const S = makeStyles(colors);
  const { user, partner, coupleId } = useUser();
  const { matchId: paramMatchId } = useLocalSearchParams<{ matchId?: string }>();

  const myCode = user?.inviteCode ?? null;
  const partnerCode = partner?.inviteCode ?? null;
  const partnerName = partner?.name ?? "Partner";

  const [matchId, setMatchId] = useState<string | null>(paramMatchId ?? null);
  const [resumeMatchId, setResumeMatchId] = useState<string | null>(null);
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const [startingOver, setStartingOver] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showGallery, setShowGallery] = useState(false);
  const { match, loading } = useSketchGuessMatch(matchId);

  // Heartbeat my presence into this match while I'm on the screen (reconnect-safe).
  useMatchPresence(SKETCH_GUESS_COLLECTION, matchId, myCode);

  // On open WITHOUT a deep-linked match, look for the couple's unfinished game and
  // offer Continue / Start Over (instead of silently resuming). Deep links
  // (paramMatchId, e.g. a "join" push) skip the prompt and continue directly.
  useEffect(() => {
    if (matchId || resumeMatchId || !coupleId) return;
    let alive = true;
    findActiveSketchGuessMatch(coupleId).then(m => { if (alive && m) setResumeMatchId(m.id); });
    return () => { alive = false; };
  }, [coupleId, matchId, resumeMatchId]);

  // Notify the partner who gets carried into a Start-Over reset (a game that had
  // progressed is suddenly a fresh lobby) — but never the player who triggered it.
  const prevRoundRef = useRef<number | null>(null);
  const iStartedOverRef = useRef(false);
  const [resetNotice, setResetNotice] = useState(false);
  useEffect(() => {
    if (!match) { prevRoundRef.current = null; return; }
    const prev = prevRoundRef.current;
    prevRoundRef.current = match.round;
    if (prev == null || !(prev > 0 && match.round === 0 && match.status === "lobby")) return;
    if (iStartedOverRef.current) { iStartedOverRef.current = false; return; } // I started it
    setResetNotice(true);
    const t = setTimeout(() => setResetNotice(false), 3600);
    return () => clearTimeout(t);
  }, [match?.round, match?.status]);

  const continueGame = () => { const id = resumeMatchId; setResumeMatchId(null); setMatchId(id); };
  const startOver = async () => {
    if (!resumeMatchId || startingOver) return;
    setStartingOver(true);
    iStartedOverRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    // Reset the SAME match doc to a fresh lobby — this discards every round,
    // drawing, guess, timer, score and pending state in one atomic write, with
    // no new doc and no orphaned data. A partner still inside sees the reset live
    // and is carried into the fresh lobby; an away partner is nudged to rejoin.
    await rematchSketchGuess(resumeMatchId).catch(() => {});
    if (myCode) remindSketchPartner(resumeMatchId, myCode).catch(() => {});
    const id = resumeMatchId;
    setConfirmStartOver(false);
    setResumeMatchId(null);
    setStartingOver(false);
    setMatchId(id);
  };

  // Screen entrance.
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [fade]);

  const startMatch = async () => {
    if (starting) return;
    if (!coupleId || !myCode || !partnerCode) { setError("You need to be paired to play."); return; }
    setStarting(true); setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      const existing = await findActiveSketchGuessMatch(coupleId);
      // A brand-new match fires the sketchGuessLobbyInvite Cloud Function, which
      // immediately pushes Player 2 to join (server-side, deep-links to lobby).
      setMatchId(existing?.id ?? await createSketchGuessMatch(coupleId, [myCode, partnerCode], myCode));
    } catch (e: any) {
      setError(e?.message ?? "Couldn't start the match.");
    } finally {
      setStarting(false);
    }
  };

  const Header = () => (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]}>Sketch & Guess</Text>
      <View style={{ width: 40 }} />
    </View>
  );

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <Header />
      {resetNotice && (
        <View style={[S.resetBanner, { backgroundColor: ACCENT }]} pointerEvents="none">
          <Ionicons name="sparkles" size={15} color="#fff" />
          <Text style={S.resetBannerText}>Your partner started a new game</Text>
        </View>
      )}
      {showGallery ? (
        <SketchGallery coupleId={coupleId} colors={colors} S={S} insetsBottom={insets.bottom} onBack={() => setShowGallery(false)} />
      ) : match && match.status === "completed" ? (
        <SketchResults match={match} colors={colors} S={S} insetsBottom={insets.bottom} onPlayAgain={() => rematchSketchGuess(match.id)} onExit={() => router.replace("/play-together" as any)} />
      ) : match && match.status === "round_result" ? (
        <RevealResult match={match} myCode={myCode} partnerName={partnerName} colors={colors} S={S} />
      ) : match && match.status === "category_select" ? (
        <CategorySelect match={match} colors={colors} darkMode={darkMode} S={S} insetsBottom={insets.bottom} />
      ) : match && match.status === "drawing" ? (
        // Drawing — full-bleed layout. Artist draws; Guesser watches live + guesses.
        match.artistCode === myCode
          ? <ArtistCanvas match={match} partnerName={partnerName} colors={colors} S={S} insetsBottom={insets.bottom} />
          : <GuesserWatch match={match} myCode={myCode} partnerName={partnerName} colors={colors} S={S} insetsBottom={insets.bottom} />
      ) : (
        <Animated.View style={[S.center, { opacity: fade }]}>
          {matchId && loading ? (
            <ActivityIndicator color={ACCENT} />
          ) : match ? (
            match.status === "lobby"
              ? <Lobby match={match} myCode={myCode} partnerCode={partnerCode} partnerName={partnerName} me={user} partner={partner} colors={colors} S={S} onBegin={() => beginSketchGuessMatch(match.id)} />
              : <Round match={match} myCode={myCode} partnerName={partnerName} colors={colors} S={S} />
          ) : (
            <Intro colors={colors} S={S} starting={starting} error={error} onStart={startMatch} onViewGallery={() => setShowGallery(true)} />
          )}
        </Animated.View>
      )}

      {/* Continue your game? — shown when an unfinished match exists on open. */}
      <Modal visible={!!resumeMatchId && !matchId} transparent animationType="fade" onRequestClose={() => { setResumeMatchId(null); router.back(); }}>
        <View style={S.resumeOverlay}>
          <View style={[S.resumeCard, { backgroundColor: colors.card }]}>
            <Text style={[S.resumeTitle, { color: colors.foreground }]}>Continue your game?</Text>
            <Text style={[S.resumeSub, { color: colors.mutedForeground }]}>You have an unfinished Sketch &amp; Guess game.</Text>
            <Pressable style={S.resumePrimary} onPress={continueGame} accessibilityRole="button" accessibilityLabel="Continue game">
              <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.resumePrimaryInner}>
                <Text style={S.resumePrimaryText}>Continue Game</Text>
              </LinearGradient>
            </Pressable>
            <Pressable style={[S.resumeSecondary, { borderColor: colors.border + "80" }]} onPress={() => setConfirmStartOver(true)} accessibilityRole="button" accessibilityLabel="Start over">
              <Text style={[S.resumeSecondaryText, { color: colors.foreground }]}>Start Over</Text>
            </Pressable>
            <Pressable style={{ alignSelf: "center", paddingVertical: 8, marginTop: 2 }} onPress={() => { setResumeMatchId(null); router.back(); }} accessibilityRole="button" accessibilityLabel="Cancel">
              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Start a new game? — permanent confirmation. */}
      <Modal visible={confirmStartOver} transparent animationType="fade" onRequestClose={() => setConfirmStartOver(false)}>
        <View style={S.resumeOverlay}>
          <View style={[S.resumeCard, { backgroundColor: colors.card }]}>
            <Text style={[S.resumeTitle, { color: colors.foreground }]}>Start a new game?</Text>
            <Text style={[S.resumeSub, { color: colors.mutedForeground }]}>This will permanently end the current Sketch &amp; Guess game for both players and cannot be undone.</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Pressable style={[S.resumeSecondary, { flex: 1, borderColor: colors.border + "80" }]} onPress={() => setConfirmStartOver(false)} accessibilityRole="button" accessibilityLabel="Keep current game">
                <Text style={[S.resumeSecondaryText, { color: colors.foreground }]}>Keep Current Game</Text>
              </Pressable>
              <Pressable style={[S.resumePrimary, { flex: 1 }, startingOver && { opacity: 0.6 }]} disabled={startingOver} onPress={startOver} accessibilityRole="button" accessibilityLabel="Start new game">
                <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.resumePrimaryInner}>
                  {startingOver ? <ActivityIndicator color="#fff" /> : <Text style={S.resumePrimaryText}>Start New Game</Text>}
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Intro (no match yet) ──────────────────────────────────────────────────────
function Intro({ colors, S, starting, error, onStart, onViewGallery }: { colors: FullThemeColors; S: any; starting: boolean; error: string | null; onStart: () => void; onViewGallery: () => void }) {
  return (
    <>
      <View style={[S.badge, { backgroundColor: ACCENT + "18" }]}><Ionicons name="color-wand" size={40} color={ACCENT} /></View>
      <Text style={[S.title, { color: colors.foreground }]}>Sketch & Guess</Text>
      <Text style={[S.tagline, { color: colors.mutedForeground }]}>Draw it. Guess it. Laugh together.</Text>
      <Text style={[S.body, { color: colors.mutedForeground }]}>Take turns drawing secret prompts while your partner races to guess. Six rounds, three drawings each, one shared score.</Text>
      {error && <Text style={S.err}>{error}</Text>}
      <Pressable style={[S.primaryWrap, starting && { opacity: 0.6 }]} disabled={starting} onPress={onStart} accessibilityRole="button" accessibilityLabel="Start game">
        <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          {starting ? <ActivityIndicator color="#fff" /> : <><Ionicons name="play" size={18} color="#fff" /><Text style={S.primaryTxt}>Start Game</Text></>}
        </LinearGradient>
      </Pressable>
      <Pressable onPress={onViewGallery} style={{ marginTop: 14, flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8 }} accessibilityRole="button" accessibilityLabel="View gallery">
        <Ionicons name="images-outline" size={16} color={colors.mutedForeground} />
        <Text style={{ fontSize: 14.5, fontWeight: "800", color: colors.mutedForeground }}>View Gallery</Text>
      </Pressable>
    </>
  );
}

// ── SketchGallery — revisit every past drawing (Phase 12) ─────────────────────
function SketchGallery({ coupleId, colors, S, insetsBottom, onBack }: {
  coupleId: string | null; colors: FullThemeColors; S: any; insetsBottom: number; onBack: () => void;
}) {
  const { entries, loading } = useSketchGallery(coupleId);
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insetsBottom + 30 }} showsVerticalScrollIndicator={false}>
      <Pressable onPress={onBack} hitSlop={12} style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 10 }} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={20} color={colors.foreground} />
        <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }}>Back</Text>
      </Pressable>
      <Text style={[S.title, { color: colors.foreground }]}>Your Gallery</Text>
      <Text style={[S.tagline, { color: colors.mutedForeground, marginBottom: 16 }]}>Every drawing you've made together.</Text>
      {loading ? (
        <ActivityIndicator color={ACCENT} style={{ marginTop: 30 }} />
      ) : entries.length === 0 ? (
        <Text style={[S.devNote, { color: colors.mutedForeground, marginTop: 30 }]}>No drawings yet — play a round to start your collection.</Text>
      ) : (
        <View style={S.galleryWrap}>
          {entries.map(e => (
            <View key={e.id} style={[S.thumb, { borderColor: colors.border + "50" }]}>
              <View style={S.thumbCanvas}>
                <SketchCanvas strokes={e.strokes ?? []} remoteLive={null} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
              </View>
              <View style={S.thumbFoot}>
                <Text style={[S.thumbPrompt, { color: colors.foreground }]} numberOfLines={1}>{e.prompt}</Text>
                <View style={[S.thumbBadge, { backgroundColor: (e.solved ? ACCENT : colors.mutedForeground) + "1A" }]}>
                  <Text style={[S.thumbBadgeText, { color: e.solved ? ACCENT : colors.mutedForeground }]}>{e.solved ? `+${e.points}` : "—"}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

// ── Lobby — invite, join, both-ready handshake, synced countdown ──────────────
function Lobby({ match, myCode, partnerCode, partnerName, me, partner, colors, S, onBegin }: {
  match: SketchGuessMatch; myCode: string | null; partnerCode: string | null; partnerName: string; me: any; partner: any; colors: FullThemeColors; S: any; onBegin: () => void;
}) {
  const partnerOnline = isPresent(match.presence, partnerCode);
  const bothOnline   = !!partnerCode && partnerOnline;   // I'm here (heartbeating), so I'm online
  const iAmReady     = !!(myCode && match.ready?.[myCode]);
  const partnerReady = !!(partnerCode && match.ready?.[partnerCode]);
  const bothReady    = iAmReady && partnerReady;

  // "Remind Again": becomes available after a wait, and re-arms (shorter) after
  // each reminder — but only while the partner still hasn't joined.
  const [remindArmed, setRemindArmed] = useState(false);
  const [remindCount, setRemindCount] = useState(0);
  useEffect(() => {
    if (partnerOnline) { setRemindArmed(false); return; }
    setRemindArmed(false);
    const delay = remindCount === 0 ? 30000 : 20000;    // first at 30s, then every 20s
    const t = setTimeout(() => setRemindArmed(true), delay);
    return () => clearTimeout(t);
  }, [partnerOnline, remindCount, match.id]);

  const remind = () => {
    if (!myCode) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    remindSketchPartner(match.id, myCode);   // → sketchGuessLobbyRemind Cloud Function
    setRemindArmed(false);
    setRemindCount(c => c + 1);
  };

  const toggleReady = () => {
    if (!myCode) return;
    Haptics.impactAsync(iAmReady ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setSketchReady(match.id, myCode, !iAmReady);
  };

  return (
    <>
      <Text style={[S.title, { color: colors.foreground, marginBottom: 2 }]}>Get Ready</Text>
      <Text style={[S.tagline, { color: colors.mutedForeground, marginBottom: 22 }]}>{match.totalRounds} rounds · one shared score</Text>

      <PlayerConnectionRow
        accent={ACCENT}
        me={{ name: me?.name ?? "You", photo: me?.profilePicture, online: true, ready: iAmReady, isYou: true }}
        partner={{ name: partnerName, photo: partner?.profilePicture, online: partnerOnline, ready: partnerReady }}
      />

      {bothReady ? (
        // Both tapped ready → synchronized countdown, then begin (race-safe).
        <ReadyCountdown active={bothOnline} accent={ACCENT} goLabel="Start!" onComplete={onBegin} />
      ) : bothOnline ? (
        // Partner has joined — collect the "I'm Ready" handshake from both.
        <View style={S.lobbyBlock}>
          <View style={S.joinedRow}>
            <Ionicons name="checkmark-circle" size={18} color="#34C759" />
            <Text style={[S.joinedText, { color: colors.foreground }]}>{partnerName} joined!</Text>
          </View>
          <Pressable onPress={toggleReady} accessibilityRole="button" accessibilityLabel={iAmReady ? "Cancel ready" : "I'm ready"} style={[S.readyWrap, iAmReady && { opacity: 0.92 }]}>
            {iAmReady ? (
              <View style={[S.readyDone, { borderColor: ACCENT, backgroundColor: ACCENT + "1A" }]}>
                <Ionicons name="checkmark" size={18} color={ACCENT} />
                <Text style={[S.readyDoneTxt, { color: ACCENT }]}>You're Ready</Text>
              </View>
            ) : (
              <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="hand-right" size={18} color="#fff" />
                <Text style={S.primaryTxt}>I'm Ready</Text>
              </LinearGradient>
            )}
          </Pressable>
          <Text style={[S.waitText, { color: colors.mutedForeground }]}>
            {iAmReady && !partnerReady ? `Waiting for ${partnerName} to get ready…`
              : !iAmReady && partnerReady ? `${partnerName} is ready — tap when you are!`
              : "Tap “I'm Ready” to begin together."}
          </Text>
        </View>
      ) : (
        // Waiting for the partner to open the game.
        <View style={S.lobbyBlock}>
          <View style={S.waitWrap}>
            <ActivityIndicator color={ACCENT} />
            <Text style={[S.waitText, { color: colors.mutedForeground }]}>Waiting for {partnerName} to join…</Text>
          </View>
          {remindArmed && (
            <Pressable onPress={remind} accessibilityRole="button" accessibilityLabel="Remind again" style={[S.remindBtn, { borderColor: ACCENT + "55" }]}>
              <Ionicons name="notifications-outline" size={16} color={ACCENT} />
              <Text style={[S.remindTxt, { color: ACCENT }]}>Remind Again</Text>
            </Pressable>
          )}
          {!remindArmed && remindCount > 0 && (
            <Text style={[S.devNote, { color: colors.mutedForeground }]}>Reminder sent ✓</Text>
          )}
        </View>
      )}
    </>
  );
}

// ── Round "choosing" — the artist's device auto-assigns a prompt from the
// game's selected categories, then drawing begins. No manual prompt picking; the
// prompt stays secret (artist-only) while the CATEGORY is shown publicly. ──────
function Round({ match, myCode, partnerName, colors, S }: {
  match: SketchGuessMatch; myCode: string | null; partnerName: string; colors: FullThemeColors; S: any;
}) {
  const isArtist = match.artistCode === myCode;
  const roundLabel = `Round ${Math.max(1, match.round)} of ${match.totalRounds}`;
  const { secret } = useSketchSecret(match.id, match.round, isArtist);
  const assignedForRound = useRef<number | null>(null);

  // The artist auto-picks a random prompt ONLY from the selected categories,
  // writes it to the artist-only secret doc + the public category, and starts
  // drawing. Guarded to fire once per round; the guesser never runs this.
  useEffect(() => {
    if (match.status !== "choosing" || !isArtist) return;
    if (!secret || secret.prompt) return;               // wait for load / already assigned
    if (assignedForRound.current === match.round) return;
    assignedForRound.current = match.round;
    const p = pickRandomPrompt(match.categories ?? []);
    chooseSketchPrompt(match.id, match.round, p).catch(() => { assignedForRound.current = null; });
  }, [match.status, isArtist, secret, match.categories, match.id, match.round]);

  if (match.status === "choosing") {
    return (
      <RoleReveal
        accent={ACCENT} roundLabel={roundLabel}
        icon={isArtist ? "brush-outline" : "eye-outline"}
        title={isArtist ? "Get ready to draw!" : "You're guessing!"}
        subtitle={isArtist ? "Picking your prompt…" : `${partnerName} is getting ready…`}
      />
    );
  }

  // status === "drawing", Guesser — the live canvas + guess box arrive in Phase 5/6.
  return <RoleReveal accent={ACCENT} roundLabel={roundLabel} icon="pencil" title={`${partnerName} is drawing…`} subtitle="Watch the canvas and start guessing!" />;
}

// ── CategorySelect — pick which categories to play (game-level, synced) ────────
function CategorySelect({ match, colors, darkMode, S, insetsBottom }: {
  match: SketchGuessMatch; colors: FullThemeColors; darkMode: boolean; S: any; insetsBottom: number;
}) {
  const selected = match.categories ?? [];
  const [starting, setStarting] = useState(false);
  const [lastCats, setLastCats] = useState<string[]>([]);

  useEffect(() => {
    if (!match.coupleId) return;
    AsyncStorage.getItem(`sketch:lastCats:${match.coupleId}`).then(v => {
      if (!v) return;
      try { const arr = JSON.parse(v); if (Array.isArray(arr)) setLastCats(arr); } catch {}
    });
  }, [match.coupleId]);

  const toggle = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    let next: string[];
    if (id === RANDOM_CATEGORY_ID) {
      next = selected.includes(RANDOM_CATEGORY_ID) ? [] : [RANDOM_CATEGORY_ID];
    } else {
      const base = selected.filter(c => c !== RANDOM_CATEGORY_ID);
      next = base.includes(id) ? base.filter(c => c !== id) : [...base, id];
    }
    setSketchCategories(match.id, next);
  };

  const start = async () => {
    if (starting) return;
    setStarting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const final = selected.length ? selected : [RANDOM_CATEGORY_ID]; // none → Random
    if (match.coupleId) AsyncStorage.setItem(`sketch:lastCats:${match.coupleId}`, JSON.stringify(final)).catch(() => {});
    await startSketchRounds(match.id, final).catch(() => setStarting(false));
  };

  const showPlayAgain = lastCats.length > 0 && JSON.stringify([...lastCats].sort()) !== JSON.stringify([...selected].sort());
  const diffColor = (d: string) => d === "Easy" ? "#34C759" : d === "Medium" ? "#E0A24A" : d === "Hard" ? "#EF4444" : ACCENT;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: insetsBottom + 96 }} showsVerticalScrollIndicator={false}>
        <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Choose Categories</Text>
        <Text style={[S.tagline, { color: colors.mutedForeground, textAlign: "center", marginBottom: 14 }]}>
          Pick any you like — prompts come only from these. Both of you can choose.
        </Text>

        {showPlayAgain && (
          <Pressable onPress={() => setSketchCategories(match.id, lastCats)} style={[S.playAgainChip, { backgroundColor: ACCENT + (darkMode ? "22" : "16"), borderColor: ACCENT + "40" }]} accessibilityRole="button" accessibilityLabel="Play again with last categories">
            <Ionicons name="refresh" size={16} color={ACCENT} />
            <Text style={[S.playAgainText, { color: ACCENT }]} numberOfLines={1}>Play Again · {categoriesSummary(lastCats)}</Text>
          </Pressable>
        )}

        <View style={S.catGrid}>
          {SKETCH_CATEGORY_META.map((cat: SketchCategoryMeta) => {
            const on = selected.includes(cat.id);
            return (
              <Pressable
                key={cat.id} onPress={() => toggle(cat.id)}
                accessibilityRole="button" accessibilityLabel={cat.name} accessibilityState={{ selected: on }}
                style={[S.catCard, { backgroundColor: on ? ACCENT + (darkMode ? "22" : "14") : colors.card, borderColor: on ? ACCENT : colors.border + (darkMode ? "50" : "70") }]}
              >
                {on && <View style={[S.catCheck, { backgroundColor: ACCENT }]}><Ionicons name="checkmark" size={13} color="#fff" /></View>}
                <View style={[S.catIconTile, { backgroundColor: ACCENT + (on ? "26" : "16") }]}>
                  <Ionicons name={cat.icon as any} size={20} color={ACCENT} />
                </View>
                <Text style={[S.catName, { color: colors.foreground }]} numberOfLines={1}>{cat.name}</Text>
                <Text style={[S.catDesc, { color: colors.mutedForeground }]} numberOfLines={2}>{cat.description}</Text>
                <View style={[S.catDiff, { backgroundColor: diffColor(cat.difficulty) + "1A" }]}>
                  <Text style={[S.catDiffText, { color: diffColor(cat.difficulty) }]}>{cat.difficulty}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Fixed Start bar */}
      <View style={[S.startBar, { paddingBottom: insetsBottom + 12, backgroundColor: colors.background, borderTopColor: colors.border + "40" }]}>
        <View style={{ flex: 1 }}>
          <Text style={[S.startBarLabel, { color: colors.mutedForeground }]}>PLAYING</Text>
          <Text style={[S.startBarValue, { color: colors.foreground }]} numberOfLines={1}>{categoriesSummary(selected)}</Text>
        </View>
        <Pressable onPress={start} disabled={starting} style={[S.startBtn, starting && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="Start game">
          <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.startBtnInner}>
            {starting ? <ActivityIndicator color="#fff" /> : <><Text style={S.startBtnText}>Start Game</Text><Ionicons name="arrow-forward" size={18} color="#fff" /></>}
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

// ── ArtistCanvas — the Artist's full drawing surface (Phase 4) ────────────────
function ArtistCanvas({ match, partnerName, colors, S, insetsBottom }: {
  match: SketchGuessMatch; partnerName: string; colors: FullThemeColors; S: any; insetsBottom: number;
}) {
  const { secret } = useSketchSecret(match.id, match.round, true);
  const [artArea, setArtArea] = useState({ w: 0, h: 0 });
  const aBox = fitBox(artArea.w, artArea.h); // contained 3:4, sized to available space
  const [strokes, setStrokes] = useState<SGStroke[]>(match.strokes ?? []);
  const [color, setColor] = useState(SKETCH_COLORS[0]);
  const [size, setSize] = useState(SKETCH_SIZES[1]);
  const [tool, setTool] = useState<SketchTool>("pen");
  const [locked, setLocked] = useState(false);

  const apply = (next: SGStroke[]) => { setStrokes(next); updateSketchStrokes(match.id, next).catch(() => {}); };

  // The Artist's device holds the secret answer, so it evaluates incoming
  // guesses. On the first correct one it ends the round (reveal + score).
  useEffect(() => {
    if (!secret?.prompt || match.status !== "drawing") return;
    const hit = (match.guesses ?? []).find(g => !g.correct && isGuessCorrect(g.text, secret.prompt!));
    if (hit) solveSketchRound(match.id, hit.at, secret.prompt, secret.category ?? undefined).catch(() => {});
  }, [match.guesses, match.status, secret?.prompt, secret?.category, match.id]);

  // Timer expired with no correct guess → reveal, 0 points (Artist ends it).
  const onExpire = () => {
    setLocked(true);
    if (secret?.prompt) timeoutSketchRound(match.id, secret.prompt, secret.category ?? undefined).catch(() => {});
  };

  // Throttled live streaming (~10/sec) of the in-progress stroke → the Guesser
  // renders it growing in near-real-time. Idle = no writes.
  const lastStreamRef = useRef(0);
  const onLive = (stroke: SGStroke | null) => {
    if (!stroke) return;                      // release → apply() commits + clears live
    const now = Date.now();
    if (now - lastStreamRef.current < 90) return;
    lastStreamRef.current = now;
    streamLiveStroke(match.id, stroke).catch(() => {});
  };

  return (
    <View style={S.drawWrap}>
      <View style={{ alignItems: "center", gap: 6 }}>
        <View style={[S.promptChip, { backgroundColor: ACCENT + "14", borderColor: ACCENT + "33" }]}>
          <Ionicons name="eye-off-outline" size={14} color={ACCENT} />
          <Text style={[S.promptLabel, { color: colors.mutedForeground }]}>Draw</Text>
          <Text style={[S.promptWord, { color: colors.foreground }]} numberOfLines={1}>{secret?.prompt ?? "…"}</Text>
        </View>
        {!!match.category && <Text style={[S.catHint, { color: colors.mutedForeground }]}>Category: <Text style={{ color: ACCENT, fontWeight: "900" }}>{categoryName(match.category)}</Text></Text>}
      </View>

      <GameTimer startedAt={match.roundStartedAt} durationSec={SG_ROUND_SECONDS} accent={ACCENT} onExpire={onExpire} />

      <View
        style={{ flex: 1, width: "100%", alignItems: "center", justifyContent: "center" }}
        onLayout={e => setArtArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {aBox.w > 0 && (
          <View style={[S.canvasFixed, { width: aBox.w, height: aBox.h, borderColor: colors.border + "60" }]}>
            <SketchCanvas strokes={strokes} onChange={apply} onLiveStroke={onLive} color={color} size={size} tool={tool} disabled={locked} />
            {locked && (
              <View style={S.lockOverlay} pointerEvents="none">
                <Text style={S.lockText}>Time's up!</Text>
              </View>
            )}
          </View>
        )}
      </View>

      {(match.guesses?.length ?? 0) > 0 && (
        <GuessFeed guesses={match.guesses ?? []} accent={ACCENT} maxHeight={64} />
      )}

      <View style={{ paddingBottom: insetsBottom + 6 }}>
        {!locked && (
          <SketchToolbar
            color={color} setColor={setColor} size={size} setSize={setSize} tool={tool} setTool={setTool}
            onUndo={() => apply(strokes.slice(0, -1))} onClear={() => apply([])} canUndo={strokes.length > 0} accent={ACCENT} />
        )}
      </View>
    </View>
  );
}

// ── GuesserWatch — watch the drawing live + guess (Phase 5/6) ─────────────────
function GuesserWatch({ match, myCode, partnerName, colors, S, insetsBottom }: {
  match: SketchGuessMatch; myCode: string | null; partnerName: string; colors: FullThemeColors; S: any; insetsBottom: number;
}) {
  const insets = useSafeAreaInsets();
  // The canvas is contain-scaled to fit whatever height its region MEASURES —
  // so it shrinks proportionally (never crops) when the keyboard reduces the
  // region, and always shows the full artwork at the artist's 3:4 aspect.
  const [region, setRegion] = useState({ w: 0, h: 0 });
  const box = fitBox(region.w, region.h);
  const [text, setText] = useState("");
  const [kbOpen, setKbOpen] = useState(false);

  const submit = () => {
    const t = text.trim();
    if (!t || !myCode) return;
    setText("");
    submitSketchGuess(match.id, myCode, t).catch(() => {});
  };

  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const s = Keyboard.addListener(showEvt, () => setKbOpen(true));
    const h = Keyboard.addListener(hideEvt, () => setKbOpen(false));
    return () => { s.remove(); h.remove(); };
  }, []);

  const guesses = match.guesses ?? [];
  const latest = guesses[guesses.length - 1];
  const recent = guesses.slice(-3).reverse(); // newest first, ≤3

  // Fixed regions in a keyboard-aware flex column: header/timer → canvas (flex) →
  // history → input. `behavior: padding` makes the keyboard shrink ONLY the space
  // below, so the flex canvas region shrinks and nothing overlaps the artwork.
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={insets.top + 60}   // the nav header sits above this view
    >
      {/* Top — category hint + countdown (fixed height) */}
      <View style={{ alignItems: "center", paddingTop: 8, paddingHorizontal: 14, gap: 8 }}>
        <View style={[S.promptChip, { backgroundColor: ACCENT + "14", borderColor: ACCENT + "33" }]}>
          <Ionicons name="pencil" size={14} color={ACCENT} />
          {match.category
            ? <Text style={[S.promptWord, { color: colors.foreground, fontSize: 15 }]} numberOfLines={1}>Category: <Text style={{ color: ACCENT }}>{categoryName(match.category)}</Text></Text>
            : <Text style={[S.promptWord, { color: colors.foreground, fontSize: 15 }]} numberOfLines={1}>{partnerName} is drawing…</Text>}
        </View>
        <GameTimer startedAt={match.roundStartedAt} durationSec={SG_ROUND_SECONDS} accent={ACCENT} />
      </View>

      {/* Middle — dedicated canvas region. Flexes to fill; the drawing is
          contained + centered inside it, so the full artwork is always visible
          and never overlapped by anything. Tap to dismiss the keyboard. */}
      <Pressable
        style={S.canvasRegion}
        onPress={() => Keyboard.dismiss()}
        onLayout={e => setRegion({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        accessibilityLabel="Dismiss keyboard"
      >
        {box.w > 0 && (
          <View style={[S.canvasFixed, { width: box.w, height: box.h, borderColor: colors.border + "60" }]}>
            <SketchCanvas strokes={match.strokes ?? []} remoteLive={match.liveStroke ?? null} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
          </View>
        )}
      </Pressable>

      {/* History — compact chips when the keyboard is CLOSED; a single one-line
          status when it's OPEN, so it never steals canvas space. */}
      {kbOpen ? (
        latest ? (
          <View style={S.latestRow}>
            {latest.correct && <Ionicons name="checkmark-circle" size={13} color={ACCENT} />}
            <Text numberOfLines={1} style={[S.latestText, { color: latest.correct ? ACCENT : colors.mutedForeground }]}>Latest: {latest.text}</Text>
          </View>
        ) : null
      ) : recent.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={S.chipsRow} style={{ maxWidth: "100%", flexGrow: 0 }}>
          {recent.map((g, i) => (
            <View key={g.at + i} style={[S.chip, { backgroundColor: g.correct ? ACCENT + "1A" : colors.card, borderColor: g.correct ? ACCENT : colors.border + "50" }]}>
              {g.correct && <Ionicons name="checkmark-circle" size={13} color={ACCENT} />}
              <Text numberOfLines={1} style={[S.chipText, { color: g.correct ? ACCENT : colors.foreground }]}>{g.text}</Text>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {/* Bottom — compact input row in NORMAL FLOW, directly beneath the canvas
          (no absolute positioning). The keyboard sits right below this. */}
      <View style={[S.inputRow, { paddingBottom: kbOpen ? 8 : insetsBottom + 8, backgroundColor: colors.background, borderTopColor: colors.border + "40" }]}>
        <TextInput
          value={text} onChangeText={setText} onSubmitEditing={submit} returnKeyType="send" blurOnSubmit={false}
          placeholder="Type your guess…" placeholderTextColor={colors.mutedForeground} autoCorrect autoCapitalize="none"
          style={[S.guessInput, { backgroundColor: colors.card, borderColor: colors.border + "60", color: colors.foreground }]}
          accessibilityLabel="Guess input"
        />
        <Pressable onPress={submit} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel="Submit guess" style={[S.guessSend, { backgroundColor: ACCENT, opacity: text.trim() ? 1 : 0.5 }]}>
          <Ionicons name="arrow-up" size={22} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

// ── RevealResult — round over: reveal, score, celebrate, advance (Phase 7/8) ──
function RevealResult({ match, myCode, partnerName, colors, S }: {
  match: SketchGuessMatch; myCode: string | null; partnerName: string; colors: FullThemeColors; S: any;
}) {
  const isArtist = match.artistCode === myCode;
  const last = match.results[match.results.length - 1];
  const solved = last?.solved ?? (match.guesses ?? []).some(g => g.correct);
  const points = last?.points ?? 0;
  const answer = match.prompt ?? last?.prompt ?? "";
  const isFinal = match.round >= match.totalRounds;
  const [advancing, setAdvancing] = useState(false);

  // Persist this round's finished drawing to the durable shared gallery so it
  // survives Play Again and can be revisited later. Idempotent (deterministic id).
  useEffect(() => { if (match.coupleId) saveSketchGallery(match.coupleId, match).catch(() => {}); }, [match.id, match.round]);

  const scale = useRef(new Animated.Value(0.6)).current;
  const sparkle = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, speed: 11, bounciness: 12, useNativeDriver: true }),
      Animated.timing(sparkle, { toValue: 1, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [scale, sparkle]);

  const advance = async () => { if (advancing) return; setAdvancing(true); await advanceSketchRound(match.id).catch(() => {}); setAdvancing(false); };

  return (
    <View style={S.center}>
      {solved && <Confetti />}
      {solved && <Animated.Text style={{ fontSize: 46, opacity: sparkle, transform: [{ scale }] }}>🎉</Animated.Text>}
      <Text style={[S.title, { color: colors.foreground, marginTop: 6 }]}>
        {solved ? (isArtist ? `${partnerName} guessed it!` : "You guessed it!") : "Time's Up!"}
      </Text>
      <Text style={[S.tagline, { color: colors.mutedForeground }]}>The answer was</Text>
      <Animated.Text style={[S.answer, { color: ACCENT, transform: [{ scale }] }]}>{answer}</Animated.Text>

      <View style={[S.pointsChip, { backgroundColor: (solved ? ACCENT : colors.mutedForeground) + "1A" }]}>
        <Ionicons name={solved ? "star" : "time-outline"} size={15} color={solved ? ACCENT : colors.mutedForeground} />
        <Text style={[S.pointsText, { color: solved ? ACCENT : colors.mutedForeground }]}>
          {solved ? `+${points} ${points === 1 ? "point" : "points"}` : "No points"}
        </Text>
      </View>
      <Text style={[S.tagline, { color: colors.mutedForeground, marginTop: 4 }]}>Shared score · {match.scoreTotal}</Text>

      <Pressable style={[S.primaryWrap, { marginTop: 22 }, advancing && { opacity: 0.6 }]} disabled={advancing} onPress={advance} accessibilityRole="button" accessibilityLabel={isFinal ? "See results" : "Next round"}>
        <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          {advancing ? <ActivityIndicator color="#fff" /> : <><Text style={S.primaryTxt}>{isFinal ? "See Results" : "Next Round"}</Text><Ionicons name="arrow-forward" size={18} color="#fff" /></>}
        </LinearGradient>
      </Pressable>
    </View>
  );
}

// ── SketchResults — full end screen: stats + drawing gallery (Phase 9) ────────
function SketchResults({ match, colors, S, insetsBottom, onPlayAgain, onExit }: {
  match: SketchGuessMatch; colors: FullThemeColors; S: any; insetsBottom: number; onPlayAgain: () => void; onExit: () => void;
}) {
  const results = match.results ?? [];
  const solved = results.filter(r => r.solved);
  const fastest = solved.reduce<SGRoundResult | null>((m, r) => (r.timeMs != null && (m == null || r.timeMs < (m.timeMs ?? Infinity)) ? r : m), null);
  const best = results.reduce<SGRoundResult | null>((b, r) =>
    (b == null || r.points > b.points || (r.points === b.points && (r.timeMs ?? Infinity) < (b.timeMs ?? Infinity)) ? r : b), null);

  const Stat = ({ icon, label, value, sub }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; sub?: string }) => (
    <View style={[S.statCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
      <Ionicons name={icon} size={18} color={ACCENT} />
      <Text style={[S.statVal, { color: colors.foreground }]} numberOfLines={1}>{value}</Text>
      <Text style={[S.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {!!sub && <Text style={[S.statSub, { color: colors.mutedForeground }]} numberOfLines={1}>{sub}</Text>}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insetsBottom + 30, alignItems: "center" }} showsVerticalScrollIndicator={false}>
      <Confetti />
      <View style={[S.badge, { backgroundColor: ACCENT + "18" }]}><Ionicons name="trophy" size={38} color={ACCENT} /></View>
      <Text style={[S.title, { color: colors.foreground }]}>Great game!</Text>
      <Text style={[S.tagline, { color: colors.mutedForeground }]}>Shared score</Text>
      <Text style={[S.answer, { color: ACCENT }]}>{match.scoreTotal}</Text>

      <View style={S.statGrid}>
        <Stat icon="star" label="Shared score" value={`${match.scoreTotal}`} />
        <Stat icon="checkmark-circle" label="Correct guesses" value={`${solved.length}/${match.totalRounds}`} />
        <Stat icon="flash" label="Fastest guess" value={fastest?.timeMs != null ? `${(fastest.timeMs / 1000).toFixed(1)}s` : "—"} sub={fastest?.prompt} />
        <Stat icon="ribbon" label="Best round" value={best ? `${best.points} pt${best.points === 1 ? "" : "s"}` : "—"} sub={best?.prompt} />
      </View>

      <Text style={[S.sectionTitle, { color: colors.foreground }]}>Your gallery</Text>
      <View style={S.galleryWrap}>
        {results.map((r, i) => (
          <View key={`${r.round}_${i}`} style={[S.thumb, { borderColor: colors.border + "50" }]}>
            <View style={S.thumbCanvas}>
              <SketchCanvas strokes={r.strokes ?? []} remoteLive={null} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
            </View>
            <View style={S.thumbFoot}>
              <Text style={[S.thumbPrompt, { color: colors.foreground }]} numberOfLines={1}>{r.prompt}</Text>
              <View style={[S.thumbBadge, { backgroundColor: (r.solved ? ACCENT : colors.mutedForeground) + "1A" }]}>
                <Text style={[S.thumbBadgeText, { color: r.solved ? ACCENT : colors.mutedForeground }]}>{r.solved ? `+${r.points}` : "—"}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      <Pressable style={[S.primaryWrap, { marginTop: 24, maxWidth: 340 }]} onPress={onPlayAgain} accessibilityRole="button" accessibilityLabel="Play again">
        <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Ionicons name="refresh" size={18} color="#fff" /><Text style={S.primaryTxt}>Play Again</Text></LinearGradient>
      </Pressable>
      <Pressable style={{ marginTop: 14, paddingVertical: 10 }} onPress={onExit} accessibilityRole="button" accessibilityLabel="Return to games">
        <Text style={{ fontSize: 15, fontWeight: "800", color: colors.mutedForeground }}>Return to Games</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border + "40" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "800", textAlign: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 30, gap: 10 },
  badge: { width: 84, height: 84, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  title: { fontSize: 26, fontWeight: "900", letterSpacing: -0.5 },
  tagline: { fontSize: 15, fontWeight: "600" },
  body: { fontSize: 14.5, fontWeight: "500", lineHeight: 21, textAlign: "center", marginTop: 8 },
  err: { fontSize: 13.5, fontWeight: "700", color: "#E1607E", textAlign: "center", marginTop: 6 },
  primaryWrap: { borderRadius: 16, overflow: "hidden", width: "100%", marginTop: 18 },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  waitWrap: { alignItems: "center", gap: 10, marginTop: 24 },
  waitText: { fontSize: 14, fontWeight: "700", textAlign: "center" },
  lobbyBlock: { width: "100%", alignItems: "center", gap: 14, marginTop: 26 },
  joinedRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  joinedText: { fontSize: 16.5, fontWeight: "900", letterSpacing: -0.2 },
  readyWrap: { width: "100%", borderRadius: 16, overflow: "hidden" },
  readyDone: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 15, borderRadius: 16, borderWidth: 1.5 },
  readyDoneTxt: { fontSize: 16, fontWeight: "900" },
  remindBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, paddingVertical: 11, borderRadius: 24, borderWidth: 1.5 },
  remindTxt: { fontSize: 14.5, fontWeight: "800" },
  round: { fontSize: 13, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase" },
  choice: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 18, paddingVertical: 17 },
  choiceText: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  choiceCat: { fontSize: 11.5, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase", marginTop: 2 },
  catHint: { fontSize: 13, fontWeight: "700" },
  // Category Selection screen
  playAgainChip: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "center", borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, marginBottom: 14, maxWidth: "100%" },
  playAgainText: { fontSize: 14, fontWeight: "800", flexShrink: 1 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12 },
  catCard: { width: "47%", borderRadius: 18, borderWidth: 1.5, padding: 14, gap: 6 },
  catCheck: { position: "absolute", top: 10, right: 10, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", zIndex: 2 },
  catIconTile: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  catName: { fontSize: 15.5, fontWeight: "900", letterSpacing: -0.3, marginTop: 2 },
  catDesc: { fontSize: 12, fontWeight: "500", lineHeight: 16, minHeight: 32 },
  catDiff: { alignSelf: "flex-start", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginTop: 2 },
  catDiffText: { fontSize: 10.5, fontWeight: "900", letterSpacing: 0.4, textTransform: "uppercase" },
  startBar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  startBarLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  startBarValue: { fontSize: 15.5, fontWeight: "900", letterSpacing: -0.3, marginTop: 1 },
  startBtn: { borderRadius: 16, overflow: "hidden" },
  startBtnInner: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 22, paddingVertical: 15 },
  startBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },
  // Continue / Start Over modals
  resumeOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  resumeCard: { width: "100%", borderRadius: 24, padding: 22, gap: 12 },
  resumeTitle: { fontSize: 19, fontWeight: "800" },
  resumeSub: { fontSize: 14, lineHeight: 20 },
  resumePrimary: { borderRadius: 16, overflow: "hidden" },
  resumePrimaryInner: { paddingVertical: 15, alignItems: "center" },
  resumePrimaryText: { fontSize: 15, fontWeight: "800", color: "#fff" },
  resumeSecondary: { borderRadius: 16, borderWidth: 1.5, paddingVertical: 14, alignItems: "center" },
  resumeSecondaryText: { fontSize: 15, fontWeight: "800" },
  resetBanner: { position: "absolute", top: 92, alignSelf: "center", zIndex: 20, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  resetBannerText: { fontSize: 13.5, fontWeight: "800", color: "#fff" },
  devNote: { fontSize: 12, fontWeight: "600", textAlign: "center", marginTop: 10, fontStyle: "italic" },

  drawWrap: { flex: 1, paddingHorizontal: 14, paddingTop: 10, gap: 12 },
  promptChip: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "center", borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  promptLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.5, textTransform: "uppercase" },
  promptWord: { fontSize: 18, fontWeight: "900", letterSpacing: -0.3 },
  canvasFrame: { flex: 1, borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  // Fixed-aspect drawing surface (size set inline from fitBox); contained +
  // centered so the full artwork always fits without cropping or stretching.
  canvasFixed: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  lockOverlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.28)" },
  lockText: { fontSize: 28, fontWeight: "900", color: "#fff" },
  guessRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 4 },
  guessInput: { flex: 1, height: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, fontSize: 16, fontWeight: "600" },
  guessSend: { width: 50, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  // Guesser: compact recent-guess chips + a floating keyboard-aware input bar.
  // Guesser: dedicated flexing canvas region + compact chips/status + in-flow input.
  canvasRegion: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8 },
  chipsRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 2 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, maxWidth: 210 },
  chipText: { fontSize: 13.5, fontWeight: "700" },
  latestRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 3 },
  latestText: { fontSize: 13, fontWeight: "700", maxWidth: "86%" },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  answer: { fontSize: 38, fontWeight: "900", letterSpacing: -0.6, marginTop: 2, marginBottom: 8 },
  pointsChip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, marginTop: 4 },
  pointsText: { fontSize: 14, fontWeight: "800" },

  statGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", width: "100%", gap: 10, marginTop: 18 },
  statCard: { width: "47%", flexGrow: 1, borderRadius: 16, borderWidth: 1, padding: 14, gap: 3, alignItems: "flex-start" },
  statVal: { fontSize: 20, fontWeight: "900", letterSpacing: -0.4, marginTop: 4 },
  statLabel: { fontSize: 12, fontWeight: "700" },
  statSub: { fontSize: 11.5, fontWeight: "600" },
  sectionTitle: { fontSize: 16, fontWeight: "800", alignSelf: "flex-start", marginTop: 24, marginBottom: 12 },
  galleryWrap: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", width: "100%", gap: 12 },
  thumb: { width: "47%", flexGrow: 1, borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  thumbCanvas: { aspectRatio: 1, backgroundColor: "#FFFFFF" },
  thumbFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, paddingHorizontal: 10, paddingVertical: 8 },
  thumbPrompt: { flex: 1, fontSize: 13, fontWeight: "800" },
  thumbBadge: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  thumbBadgeText: { fontSize: 11.5, fontWeight: "900" },
});

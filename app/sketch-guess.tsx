import React, { useEffect, useRef, useState } from "react";
import { Animated, View, Text, Pressable, StyleSheet, ActivityIndicator, Easing, TextInput, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import {
  useSketchGuessMatch, createSketchGuessMatch, findActiveSketchGuessMatch,
  beginSketchGuessMatch, SketchGuessMatch, SKETCH_GUESS_COLLECTION,
  useSketchSecret, prepareSketchChoices, chooseSketchPrompt, SketchSecretChoice,
  updateSketchStrokes, streamLiveStroke, SGStroke, SG_ROUND_SECONDS,
  submitSketchGuess, isGuessCorrect, solveSketchRound, timeoutSketchRound, advanceSketchRound, rematchSketchGuess, SGRoundResult,
  saveSketchGallery, useSketchGallery,
} from "../lib/sketchGuess";
import { GuessFeed } from "../components/sketch/GuessFeed";
import { Confetti } from "../components/multiplayer/Confetti";
import { pickPromptChoices } from "../constants/sketchPrompts";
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

export default function SketchGuessScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = makeStyles(colors);
  const { user, partner, coupleId } = useUser();
  const { matchId: paramMatchId } = useLocalSearchParams<{ matchId?: string }>();

  const myCode = user?.inviteCode ?? null;
  const partnerCode = partner?.inviteCode ?? null;
  const partnerName = partner?.name ?? "Partner";

  const [matchId, setMatchId] = useState<string | null>(paramMatchId ?? null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showGallery, setShowGallery] = useState(false);
  const { match, loading } = useSketchGuessMatch(matchId);

  // Heartbeat my presence into this match while I'm on the screen (reconnect-safe).
  useMatchPresence(SKETCH_GUESS_COLLECTION, matchId, myCode);

  // Resume the couple's active match on open (implicit join — both partners land
  // in the same match doc).
  useEffect(() => {
    if (matchId || !coupleId) return;
    let alive = true;
    findActiveSketchGuessMatch(coupleId).then(m => { if (alive && m) setMatchId(m.id); });
    return () => { alive = false; };
  }, [coupleId, matchId]);

  // Screen entrance.
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [fade]);

  const startMatch = async () => {
    if (starting) return;
    if (!coupleId || !myCode || !partnerCode) { setError("You need to be paired to play."); return; }
    setStarting(true); setError(null);
    try {
      const existing = await findActiveSketchGuessMatch(coupleId);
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
      {showGallery ? (
        <SketchGallery coupleId={coupleId} colors={colors} S={S} insetsBottom={insets.bottom} onBack={() => setShowGallery(false)} />
      ) : match && match.status === "completed" ? (
        <SketchResults match={match} colors={colors} S={S} insetsBottom={insets.bottom} onPlayAgain={() => rematchSketchGuess(match.id)} onExit={() => router.replace("/play-together" as any)} />
      ) : match && match.status === "round_result" ? (
        <RevealResult match={match} myCode={myCode} partnerName={partnerName} colors={colors} S={S} />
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
              ? <Lobby match={match} myCode={myCode} partnerName={partnerName} me={user} partner={partner} colors={colors} S={S} onBegin={() => beginSketchGuessMatch(match.id)} />
              : <Round match={match} myCode={myCode} partnerName={partnerName} colors={colors} S={S} />
          ) : (
            <Intro colors={colors} S={S} starting={starting} error={error} onStart={startMatch} onViewGallery={() => setShowGallery(true)} />
          )}
        </Animated.View>
      )}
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

// ── Lobby (both joining; countdown when both connected) ───────────────────────
function Lobby({ match, myCode, partnerName, me, partner, colors, S, onBegin }: {
  match: SketchGuessMatch; myCode: string | null; partnerName: string; me: any; partner: any; colors: FullThemeColors; S: any; onBegin: () => void;
}) {
  const partnerCode = match.participants.find(p => p !== myCode) ?? null;
  const partnerOnline = isPresent(match.presence, partnerCode);
  const bothOnline = !!partnerCode && partnerOnline; // I'm here (heartbeating), so I'm online

  return (
    <>
      <Text style={[S.title, { color: colors.foreground, marginBottom: 2 }]}>Get Ready</Text>
      <Text style={[S.tagline, { color: colors.mutedForeground, marginBottom: 22 }]}>{match.totalRounds} rounds · one shared score</Text>

      <PlayerConnectionRow
        accent={ACCENT}
        me={{ name: me?.name ?? "You", photo: me?.profilePicture, online: true, isYou: true }}
        partner={{ name: partnerName, photo: partner?.profilePicture, online: partnerOnline }}
      />

      {bothOnline
        ? <ReadyCountdown active={bothOnline} accent={ACCENT} onComplete={onBegin} />
        : <View style={S.waitWrap}>
            <ActivityIndicator color={ACCENT} />
            <Text style={[S.waitText, { color: colors.mutedForeground }]}>Waiting for {partnerName} to join…</Text>
          </View>}
    </>
  );
}

// ── Round — prompt selection (Artist picks; Guesser waits, never sees it) ─────
function Round({ match, myCode, partnerName, colors, S }: {
  match: SketchGuessMatch; myCode: string | null; partnerName: string; colors: FullThemeColors; S: any;
}) {
  const isArtist = match.artistCode === myCode;
  const roundLabel = `Round ${Math.max(1, match.round)} of ${match.totalRounds}`;
  const { secret } = useSketchSecret(match.id, match.round, isArtist);
  const [picking, setPicking] = useState(false);

  // The Artist offers themselves three prompts once (only they can read/write
  // the secret doc, so this never runs — or leaks — on the Guesser's device).
  useEffect(() => {
    if (match.status === "choosing" && isArtist && secret && secret.choices.length === 0 && !secret.prompt) {
      prepareSketchChoices(match.id, match.round, pickPromptChoices(3)).catch(() => {});
    }
  }, [match.status, isArtist, secret?.choices.length, secret?.prompt, match.id, match.round]);

  const choose = async (c: SketchSecretChoice) => { if (picking) return; setPicking(true); await chooseSketchPrompt(match.id, match.round, c).catch(() => {}); setPicking(false); };

  if (match.status === "choosing") {
    if (!isArtist) {
      return <RoleReveal accent={ACCENT} roundLabel={roundLabel} icon="eye-outline" title="You're guessing!" subtitle={`${partnerName} is choosing something to draw…`} />;
    }
    const choices = secret?.choices ?? [];
    return (
      <View style={{ alignItems: "center", width: "100%", gap: 6 }}>
        <Text style={[S.round, { color: colors.mutedForeground }]}>{roundLabel}</Text>
        <View style={[S.badge, { backgroundColor: ACCENT + "18", marginTop: 4 }]}><Ionicons name="brush" size={34} color={ACCENT} /></View>
        <Text style={[S.title, { color: colors.foreground }]}>Choose your prompt</Text>
        <Text style={[S.tagline, { color: colors.mutedForeground, marginBottom: 14 }]}>Only you can see this. Draw it for {partnerName}.</Text>
        {choices.length === 0 ? (
          <ActivityIndicator color={ACCENT} style={{ marginTop: 14 }} />
        ) : (
          <View style={{ width: "100%", gap: 12 }}>
            {choices.map((c, i) => (
              <Pressable key={c.text + i} disabled={picking} onPress={() => choose(c)} accessibilityRole="button" accessibilityLabel={`Draw ${c.text}`}
                style={[S.choice, { backgroundColor: colors.card, borderColor: ACCENT + "33" }, picking && { opacity: 0.5 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[S.choiceText, { color: colors.foreground }]}>{c.text}</Text>
                  <Text style={[S.choiceCat, { color: ACCENT }]}>{c.category}</Text>
                </View>
                <Ionicons name="brush-outline" size={20} color={ACCENT} />
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  }

  // status === "drawing", Guesser — the live canvas + guess box arrive in Phase 5/6.
  return <RoleReveal accent={ACCENT} roundLabel={roundLabel} icon="pencil" title={`${partnerName} is drawing…`} subtitle="Watch the canvas and start guessing!" />;
}

// ── ArtistCanvas — the Artist's full drawing surface (Phase 4) ────────────────
function ArtistCanvas({ match, partnerName, colors, S, insetsBottom }: {
  match: SketchGuessMatch; partnerName: string; colors: FullThemeColors; S: any; insetsBottom: number;
}) {
  const { secret } = useSketchSecret(match.id, match.round, true);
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
      <View style={[S.promptChip, { backgroundColor: ACCENT + "14", borderColor: ACCENT + "33" }]}>
        <Ionicons name="eye-off-outline" size={14} color={ACCENT} />
        <Text style={[S.promptLabel, { color: colors.mutedForeground }]}>Draw</Text>
        <Text style={[S.promptWord, { color: colors.foreground }]} numberOfLines={1}>{secret?.prompt ?? "…"}</Text>
      </View>

      <GameTimer startedAt={match.roundStartedAt} durationSec={SG_ROUND_SECONDS} accent={ACCENT} onExpire={onExpire} />

      <View style={[S.canvasFrame, { borderColor: colors.border + "60" }]}>
        <SketchCanvas strokes={strokes} onChange={apply} onLiveStroke={onLive} color={color} size={size} tool={tool} disabled={locked} />
        {locked && (
          <View style={S.lockOverlay} pointerEvents="none">
            <Text style={S.lockText}>Time's up!</Text>
          </View>
        )}
      </View>

      {(match.guesses?.length ?? 0) > 0 && (
        <GuessFeed guesses={match.guesses ?? []} accent={ACCENT} maxHeight={78} />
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
  const [text, setText] = useState("");
  const submit = () => {
    const t = text.trim();
    if (!t || !myCode) return;
    setText("");
    submitSketchGuess(match.id, myCode, t).catch(() => {});
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={S.drawWrap}>
        <View style={[S.promptChip, { backgroundColor: ACCENT + "14", borderColor: ACCENT + "33" }]}>
          <Ionicons name="pencil" size={14} color={ACCENT} />
          <Text style={[S.promptWord, { color: colors.foreground, fontSize: 15 }]} numberOfLines={1}>{partnerName} is drawing…</Text>
        </View>

        <GameTimer startedAt={match.roundStartedAt} durationSec={SG_ROUND_SECONDS} accent={ACCENT} />

        <View style={[S.canvasFrame, { borderColor: colors.border + "60" }]}>
          {/* Read-only: committed strokes + the streamed live stroke. */}
          <SketchCanvas strokes={match.strokes ?? []} remoteLive={match.liveStroke ?? null} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
        </View>

        <GuessFeed guesses={match.guesses ?? []} accent={ACCENT} maxHeight={120} />

        <View style={[S.guessRow, { paddingBottom: insetsBottom + 6 }]}>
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
  waitText: { fontSize: 14, fontWeight: "700" },
  round: { fontSize: 13, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase" },
  choice: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 18, paddingVertical: 17 },
  choiceText: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  choiceCat: { fontSize: 11.5, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase", marginTop: 2 },
  devNote: { fontSize: 12, fontWeight: "600", textAlign: "center", marginTop: 10, fontStyle: "italic" },

  drawWrap: { flex: 1, paddingHorizontal: 14, paddingTop: 10, gap: 12 },
  promptChip: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "center", borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  promptLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.5, textTransform: "uppercase" },
  promptWord: { fontSize: 18, fontWeight: "900", letterSpacing: -0.3 },
  canvasFrame: { flex: 1, borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  lockOverlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.28)" },
  lockText: { fontSize: 28, fontWeight: "900", color: "#fff" },
  guessRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 4 },
  guessInput: { flex: 1, height: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, fontSize: 16, fontWeight: "600" },
  guessSend: { width: 50, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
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

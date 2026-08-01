import React from "react";
import Svg, { G, Rect, Circle, Line, Path, Ellipse, Text as SvgText } from "react-native-svg";
import type { GameCategory } from "../../constants/playGames";

// ─────────────────────────────────────────────────────────────────────────────
// gameArt — premium, code-drawn vector scenes for each Play Together game.
//
// One <Svg viewBox="0 0 100 100"> scene per game id, composed from the game's
// accent (which already encodes its category color: pink / coral / purple —
// strictly the Us+ Classic palette, no new theme). Purely decorative — the
// containers mark it non-accessible so screen readers read titles/descriptions.
// Vector only (no PNG libraries, no repeated downloads). Falls back to a
// category scene, then to a generic token, so a new game always renders cleanly.
// ─────────────────────────────────────────────────────────────────────────────

export type Tones = {
  accent: string; soft: string; mid: string; faint: string;
  paper: string; paperEdge: string; ink: string; shadow: string; light: string;
};

export function makeTones(accent: string, dark?: boolean): Tones {
  return {
    accent,
    soft: accent + "AA",
    mid: accent + "70",
    faint: accent + "2E",
    paper: dark ? "#34343D" : "#FFFFFF",
    paperEdge: accent + "55",
    ink: dark ? "#ECEBF2" : "#3A3542",
    shadow: dark ? "#00000033" : "#0000001A",
    light: "#FFFFFF",
  };
}

const shadow = (t: Tones, cx = 50, cy = 82, rx = 30, ry = 6) => <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={t.shadow} />;

// A rounded speech bubble path with a tail (lower-left).
const BUBBLE = "M28 26 h44 a11 11 0 0 1 11 11 v20 a11 11 0 0 1 -11 11 h-28 l-11 11 v-11 h-5 a11 11 0 0 1 -11 -11 v-20 a11 11 0 0 1 11 -11 z";

function tile(x: number, letter: string, t: Tones) {
  const filled = letter !== "";
  return (
    <G key={x}>
      <Rect x={x} y={40} width={16} height={20} rx={4} fill={filled ? t.accent : t.paper} stroke={filled ? t.accent : t.mid} strokeWidth={1.5} />
      {filled
        ? <SvgText x={x + 8} y={54.5} fontSize={11} fontWeight="900" fill={t.light} textAnchor="middle">{letter}</SvgText>
        : <Rect x={x + 3} y={55} width={10} height={2.5} rx={1.25} fill={t.mid} />}
    </G>
  );
}

// ── Per-game scenes ───────────────────────────────────────────────────────────
const SCENES: Record<string, (t: Tones) => React.ReactNode> = {
  "this-or-that": t => (<>
    {shadow(t)}
    <G rotation={-9} origin="38, 52">
      <Rect x={20} y={30} width={30} height={42} rx={7} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
      <Rect x={26} y={39} width={18} height={3.5} rx={1.75} fill={t.faint} />
      <Rect x={26} y={47} width={12} height={3.5} rx={1.75} fill={t.faint} />
    </G>
    <G rotation={9} origin="62, 52">
      <Rect x={50} y={28} width={30} height={42} rx={7} fill={t.accent} opacity={0.92} />
      <Rect x={56} y={37} width={18} height={3.5} rx={1.75} fill={t.light} opacity={0.75} />
      <Rect x={56} y={45} width={12} height={3.5} rx={1.75} fill={t.light} opacity={0.5} />
    </G>
    <Circle cx={50} cy={52} r={9.5} fill={t.paper} stroke={t.accent} strokeWidth={2.2} />
    <SvgText x={50} y={55.5} fontSize={8} fontWeight="900" fill={t.accent} textAnchor="middle">VS</SvgText>
  </>),

  // Generic "conversation" scene — the Conversation-category + universal
  // fallback art (a speech bubble). Not tied to any specific game.
  "conversation-fallback": t => (<>
    {shadow(t, 48, 80, 26, 5)}
    <Path d={BUBBLE} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
    <Circle cx={38} cy={49} r={4} fill={t.accent} />
    <Circle cx={50} cy={49} r={4} fill={t.soft} />
    <Circle cx={62} cy={49} r={4} fill={t.faint} />
  </>),

  "two-truths-a-lie": t => (<>
    {shadow(t)}
    <G rotation={-12} origin="50, 54"><Rect x={31} y={34} width={38} height={44} rx={8} fill={t.faint} /></G>
    <G rotation={0} origin="50, 54"><Rect x={31} y={30} width={38} height={44} rx={8} fill={t.paper} stroke={t.mid} strokeWidth={1.5} /></G>
    <G rotation={12} origin="50, 54">
      <Rect x={31} y={34} width={38} height={44} rx={8} fill={t.accent} opacity={0.92} />
      <Path d="M43 57 l5 5 l11 -13" stroke={t.light} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </G>
  </>),

  "finish-sentence": t => (<>
    {shadow(t, 50, 80, 28, 5)}
    <Rect x={22} y={27} width={56} height={46} rx={10} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
    <Rect x={30} y={39} width={40} height={4} rx={2} fill={t.faint} />
    <Rect x={30} y={49} width={30} height={4} rx={2} fill={t.faint} />
    <Rect x={30} y={59} width={16} height={4} rx={2} fill={t.accent} />
    <Rect x={49} y={59.5} width={20} height={3} rx={1.5} fill={t.mid} opacity={0.6} />
  </>),

  "twenty-questions": t => (<>
    {shadow(t, 48, 80, 24, 5)}
    <Path d={BUBBLE} fill={t.accent} opacity={0.95} />
    <SvgText x={50} y={60} fontSize={34} fontWeight="900" fill={t.light} textAnchor="middle">?</SvgText>
  </>),

  "tic-tac-toe": t => (<>
    {shadow(t)}
    <Circle cx={36} cy={48} r={15} fill="none" stroke={t.paper} strokeWidth={8} />
    <Circle cx={36} cy={48} r={15} fill="none" stroke={t.mid} strokeWidth={2} />
    <Line x1={56} y1={36} x2={78} y2={60} stroke={t.accent} strokeWidth={8.5} strokeLinecap="round" />
    <Line x1={78} y1={36} x2={56} y2={60} stroke={t.accent} strokeWidth={8.5} strokeLinecap="round" />
    <Line x1={58} y1={38} x2={72} y2={53} stroke={t.light} strokeWidth={2} strokeLinecap="round" opacity={0.5} />
  </>),

  "connect-four": t => (<>
    <Circle cx={62} cy={15} r={7} fill={t.accent} opacity={0.45} />
    <Rect x={26} y={24} width={48} height={54} rx={11} fill={t.faint} stroke={t.mid} strokeWidth={1.5} />
    <Circle cx={40} cy={39} r={7} fill={t.accent} />
    <Circle cx={60} cy={39} r={7} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
    <Circle cx={40} cy={55} r={7} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
    <Circle cx={60} cy={55} r={7} fill={t.accent} />
    <Circle cx={40} cy={71} r={7} fill={t.accent} />
    <Circle cx={60} cy={71} r={7} fill={t.soft} />
  </>),

  "dots-and-boxes": t => (<>
    <Rect x={30} y={30} width={20} height={20} rx={4} fill={t.accent} opacity={0.85} />
    <Line x1={30} y1={30} x2={50} y2={30} stroke={t.accent} strokeWidth={3} strokeLinecap="round" />
    <Line x1={30} y1={50} x2={50} y2={50} stroke={t.accent} strokeWidth={3} strokeLinecap="round" />
    <Line x1={30} y1={30} x2={30} y2={50} stroke={t.accent} strokeWidth={3} strokeLinecap="round" />
    <Line x1={50} y1={30} x2={50} y2={50} stroke={t.accent} strokeWidth={3} strokeLinecap="round" />
    <Line x1={50} y1={70} x2={70} y2={70} stroke={t.mid} strokeWidth={3} strokeLinecap="round" />
    {[30, 50, 70].map(y => [30, 50, 70].map(x => <Circle key={`${x}-${y}`} cx={x} cy={y} r={3.4} fill={t.ink} />))}
  </>),

  "hangman": t => (<>
    {shadow(t)}
    {tile(14, "L", t)}
    {tile(33, "O", t)}
    {tile(52, "", t)}
    {tile(71, "E", t)}
  </>),

  "rock-paper-scissors": t => (<>
    {shadow(t)}
    <Circle cx={30} cy={54} r={13} fill={t.accent} />
    <Circle cx={26} cy={50} r={3.5} fill={t.light} opacity={0.4} />
    <Rect x={43} y={38} width={22} height={30} rx={5} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
    <Rect x={48} y={45} width={12} height={2.6} rx={1.3} fill={t.faint} />
    <Rect x={48} y={51} width={9} height={2.6} rx={1.3} fill={t.faint} />
    <Line x1={72} y1={40} x2={86} y2={64} stroke={t.soft} strokeWidth={5} strokeLinecap="round" />
    <Line x1={86} y1={40} x2={72} y2={64} stroke={t.soft} strokeWidth={5} strokeLinecap="round" />
    <Circle cx={75} cy={62} r={4} fill="none" stroke={t.soft} strokeWidth={3} />
    <Circle cx={83} cy={62} r={4} fill="none" stroke={t.soft} strokeWidth={3} />
  </>),

  "draw-together": t => (<>
    <Path d="M18 66 q14 -20 31 -9 q17 11 33 -12" stroke={t.accent} strokeWidth={7} fill="none" strokeLinecap="round" />
    <G rotation={42} origin="66, 40">
      <Rect x={60} y={16} width={12} height={40} rx={3} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
      <Rect x={60} y={16} width={12} height={9} rx={3} fill={t.accent} />
      <Path d="M60 56 l6 10 l6 -10 z" fill={t.ink} />
    </G>
  </>),

  "photo-prompt": t => (<>
    {shadow(t)}
    <G rotation={-8} origin="50, 52"><Rect x={28} y={30} width={44} height={48} rx={6} fill={t.faint} stroke={t.mid} strokeWidth={1.5} /></G>
    <G rotation={7} origin="50, 52">
      <Rect x={30} y={28} width={40} height={47} rx={6} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
      <Rect x={34} y={32} width={32} height={28} rx={3} fill={t.accent} opacity={0.9} />
      <Circle cx={44} cy={43} r={4} fill={t.light} opacity={0.85} />
      <Path d="M34 60 l9 -11 l6 6 l7 -9 l10 14 z" fill={t.light} opacity={0.55} />
    </G>
  </>),

  "caption-this": t => (<>
    {shadow(t)}
    <Rect x={22} y={26} width={44} height={40} rx={6} fill={t.paper} stroke={t.mid} strokeWidth={1.5} />
    <Rect x={26} y={30} width={36} height={24} rx={3} fill={t.accent} opacity={0.9} />
    <Circle cx={35} cy={40} r={3.5} fill={t.light} opacity={0.85} />
    <Path d="M26 54 l8 -10 l6 6 l6 -8 l10 12 z" fill={t.light} opacity={0.55} />
    <G>
      <Path d="M56 52 h20 a7 7 0 0 1 7 7 v10 a7 7 0 0 1 -7 7 h-9 l-7 7 v-7 h-4 a7 7 0 0 1 -7 -7 v-10 a7 7 0 0 1 7 -7 z" fill={t.accent} />
      <Rect x={57} y={60} width={16} height={2.6} rx={1.3} fill={t.light} opacity={0.85} />
      <Rect x={57} y={66} width={11} height={2.6} rx={1.3} fill={t.light} opacity={0.6} />
    </G>
  </>),

  // How Well Do You Know Your Partner? — a heart with brain "gyri" inside,
  // plus a small spark. Reads as head + heart: knowing your partner.
  "know-your-partner": t => (<>
    {shadow(t, 50, 80, 26, 5)}
    <Path d="M50 72 C 24 55 20 40 32 32 C 41 26 49 31 50 40 C 51 31 59 26 68 32 C 80 40 76 55 50 72 Z" fill={t.accent} opacity={0.95} />
    {/* brain gyri — soft light curves suggesting thought inside the heart */}
    <G stroke={t.light} strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.82}>
      <Path d="M50 40 C 50 47 50 54 49 61" />
      <Path d="M43 41 C 38 45 42 49 39 53" />
      <Path d="M57 41 C 62 45 58 49 61 53" />
      <Path d="M45 49 C 47 51 49 51 50 50" />
      <Path d="M55 49 C 53 51 51 51 50 50" />
    </G>
    {/* spark of insight */}
    <G stroke={t.light} strokeWidth={2} strokeLinecap="round" opacity={0.9}>
      <Line x1={70} y1={30} x2={70} y2={24} />
      <Line x1={67} y1={27} x2={73} y2={27} />
    </G>
    <Circle cx={32} cy={30} r={2} fill={t.light} opacity={0.7} />
  </>),
};

const CATEGORY_SCENE: Record<GameCategory, (t: Tones) => React.ReactNode> = {
  Conversation: SCENES["conversation-fallback"],
  Competition: SCENES["tic-tac-toe"],
  Creative: SCENES["draw-together"],
};

export function GameScene({ gameId, category, tones }: { gameId?: string; category?: GameCategory; tones: Tones }) {
  const scene = (gameId && SCENES[gameId]) || (category && CATEGORY_SCENE[category]) || SCENES["conversation-fallback"];
  return <>{scene(tones)}</>;
}

export function GameSceneSvg({ gameId, category, tones, size }: { gameId?: string; category?: GameCategory; tones: Tones; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <GameScene gameId={gameId} category={category} tones={tones} />
    </Svg>
  );
}

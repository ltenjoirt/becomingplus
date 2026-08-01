import React from "react";
import { View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, RadialGradient, Stop } from "react-native-svg";
import { CARD_SCENES, SceneName, SceneIds, sceneTones, pickScene } from "../constants/cardScenes";

// ─────────────────────────────────────────────────────────────────────────────
// CardScene — the premium bottom artwork for Mission / Devotional / Growth cards.
//
// Renders one scene from the Us+ illustration collection (constants/cardScenes)
// as a full-width band in the LOWER portion of a card. The scene is anchored to
// the bottom and stretches edge-to-edge, then its crest is FADED into the card's
// own background colour (top-of-band → surface, opaque → transparent) so the art
// dissolves into the card instead of being cropped at a hard edge. A whisper of
// a dark scrim keeps any nearby text perfectly legible.
//
// The parent card is expected to clip (`overflow: "hidden"` + a borderRadius),
// so the band automatically respects the card's rounded corners. Purely
// decorative + non-interactive. Gradient ids are made unique per instance so
// multiple cards on screen never collide.
// ─────────────────────────────────────────────────────────────────────────────

type Props = {
  darkMode: boolean;
  surface: string;              // the card's background colour — the art fades into this
  scene?: SceneName;            // pin a scene; omit to pick deterministically from `seed`
  seed?: string | number | null;// stable-but-varying selector (verse ref, card id, date…)
  height?: number | string;     // band height — keep within the bottom ~25–35% of the card
  style?: any;
};

function CardSceneBase({ darkMode, surface, scene, seed, height = 120, style }: Props) {
  const t = React.useMemo(() => sceneTones(darkMode), [darkMode]);
  const rawId = React.useId();
  const uid = React.useMemo(() => "cs" + rawId.replace(/[^a-zA-Z0-9]/g, ""), [rawId]);
  const ids: SceneIds = { glow: `${uid}g`, haze: `${uid}h` };

  const name: SceneName = scene ?? pickScene(seed);
  const node = React.useMemo(() => CARD_SCENES[name](t, ids), [name, t, ids.glow, ids.haze]);

  // Transparent version of the card surface (for the fade). Falls back to a
  // plain transparent black if the colour isn't a 6-digit hex.
  const isHex6 = typeof surface === "string" && surface[0] === "#" && surface.length === 7;
  const surfaceOpaque = isHex6 ? surface : "#000000";
  const surfaceClear = isHex6 ? surface + "00" : "#00000000";

  return (
    <View pointerEvents="none" style={[styles.band, { height: height as any }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 200 70" preserveAspectRatio="xMidYMax slice">
        <Defs>
          {/* Warm ambient glow around the brightest part of the scene. */}
          <RadialGradient id={ids.glow} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={t.glowCore} stopOpacity="1" />
            <Stop offset="0.4" stopColor={t.glow} stopOpacity="0.5" />
            <Stop offset="1" stopColor={t.glowEdge} stopOpacity="0" />
          </RadialGradient>
          {/* Atmospheric warm haze along the horizon. */}
          <RadialGradient id={ids.haze} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={t.haze} stopOpacity="0.5" />
            <Stop offset="1" stopColor={t.haze} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        {node}
      </Svg>

      {/* Fade the top of the band into the card so the crest dissolves in —
          nothing ever looks clipped. */}
      <LinearGradient
        colors={[surfaceOpaque, surfaceClear]}
        locations={[0, 0.5]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {/* Whisper of a dark scrim for guaranteed text readability above the art. */}
      <LinearGradient
        colors={["#00000024", "#00000000"]}
        locations={[0, 0.5]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" },
});

export const CardScene = React.memo(CardSceneBase);
export default CardScene;

import React from "react";
import { View, StyleSheet } from "react-native";
import Svg, { Rect, Text as SvgText } from "react-native-svg";
import {
  CARD_SIZE, CARD_COLORS, CARD_BRAND, layoutCard, layoutRows,
  type ShareCardSpec,
} from "../lib/shareCard";

/**
 * Any shareable Becoming+ card, drawn as SVG so it can be exported as a PNG.
 *
 * One renderer for every kind — affirmation, verse, finished day — because the
 * alternative is each screen inventing its own graphic, and three cards that
 * drift apart is worse than one that is slightly general.
 *
 * ── Why SVG rather than a screenshot of the card on screen ──────────────────
 *
 * A view capture returns what is actually on the display: that device's pixel
 * density, its width, its safe-area padding, and anything overlapping. What has
 * to be shared is a clean 1080x1080 square with nothing on it but the content,
 * identical on every phone. Drawing it gives exactly that — and needs no new
 * native module, since react-native-svg is already part of the app.
 *
 * ── It is never on screen ───────────────────────────────────────────────────
 *
 * Mounted off-screen at zero opacity with pointerEvents="none", purely so a ref
 * exists to export from. The cards the user reads are untouched.
 */
export type ShareCardHandle = {
  /** The PNG, base64-encoded, or null if the export failed. */
  toPng: () => Promise<string | null>;
};

export const ShareCardImage = React.forwardRef<ShareCardHandle, { spec: ShareCardSpec }>(
  function ShareCardImage({ spec }, ref) {
    const svg = React.useRef<Svg>(null);

    React.useImperativeHandle(ref, () => ({
      toPng: () =>
        new Promise<string | null>((resolve) => {
          const node = svg.current as unknown as {
            toDataURL?: (cb: (b64: string) => void, o?: object) => void;
          } | null;
          if (!node?.toDataURL) { resolve(null); return; }
          // toDataURL never rejects — it may simply not call back — so the
          // promise is also settled by a timeout and the caller falls back
          // rather than leaving the Share button hanging.
          let settled = false;
          const done = (v: string | null) => { if (!settled) { settled = true; resolve(v); } };
          const timer = setTimeout(() => done(null), 4000);
          try {
            node.toDataURL((base64) => { clearTimeout(timer); done(base64 ?? null); },
                           { width: CARD_SIZE, height: CARD_SIZE });
          } catch { clearTimeout(timer); done(null); }
        }),
    }), []);

    return (
      <View style={S.offscreen} pointerEvents="none" accessibilityElementsHidden>
        <Svg ref={svg} width={CARD_SIZE} height={CARD_SIZE}
             viewBox={`0 0 ${CARD_SIZE} ${CARD_SIZE}`}>
          <Rect x={0} y={0} width={CARD_SIZE} height={CARD_SIZE} fill={CARD_COLORS.background} />
          {spec.rows ? <Rows spec={spec} /> : <Statement spec={spec} />}
        </Svg>
      </View>
    );
  },
);

/** One large centred statement — an affirmation, or a verse and its citation. */
function Statement({ spec }: { spec: ShareCardSpec }) {
  const layout = layoutCard(spec.body ?? "");
  return (
    <>
      <Heading text={spec.heading} y={layout.headingY} />
      {layout.lines.map((line, i) => (
        <SvgText
          key={`${i}-${line}`}
          x={CARD_SIZE / 2} y={layout.lineY[i]}
          fill={CARD_COLORS.affirmation}
          fontSize={layout.fontSize} fontWeight="700"
          letterSpacing={-0.5} textAnchor="middle"
        >
          {line}
        </SvgText>
      ))}
      {!!spec.attribution && (
        <SvgText
          x={CARD_SIZE / 2}
          y={layout.lineY[layout.lineY.length - 1] + Math.round(layout.lineHeight * 0.95)}
          fill={CARD_COLORS.heading} fontSize={30} fontWeight="600"
          letterSpacing={0.5} textAnchor="middle"
        >
          {spec.attribution}
        </SvgText>
      )}
      <Brand y={layout.brandY} />
    </>
  );
}

/** A summary card: small label, larger value, repeated. */
function Rows({ spec }: { spec: ShareCardSpec }) {
  const layout = layoutRows(spec.rows ?? []);
  return (
    <>
      <Heading text={spec.heading} y={layout.headingY} />
      {layout.rows.map((r) => (
        <React.Fragment key={r.label}>
          <SvgText
            x={CARD_SIZE / 2} y={r.labelY}
            fill={CARD_COLORS.heading} fontSize={22} fontWeight="800"
            letterSpacing={3} textAnchor="middle"
          >
            {r.label}
          </SvgText>
          <SvgText
            x={CARD_SIZE / 2} y={r.valueY}
            fill={CARD_COLORS.affirmation} fontSize={r.fontSize} fontWeight="700"
            letterSpacing={-0.3} textAnchor="middle"
          >
            {r.value}
          </SvgText>
        </React.Fragment>
      ))}
      <Brand y={layout.brandY} />
    </>
  );
}

const Heading = ({ text, y }: { text: string; y: number }) => (
  <SvgText x={CARD_SIZE / 2} y={y} fill={CARD_COLORS.heading}
           fontSize={26} fontWeight="800" letterSpacing={6} textAnchor="middle">
    {text}
  </SvgText>
);

const Brand = ({ y }: { y: number }) => (
  <SvgText x={CARD_SIZE / 2} y={y} fill={CARD_COLORS.brand}
           fontSize={26} fontWeight="600" letterSpacing={1} textAnchor="middle">
    {CARD_BRAND}
  </SvgText>
);

const S = StyleSheet.create({
  // Off-screen rather than hidden: a display:none tree is not rendered, and
  // there would be nothing to export.
  offscreen: { position: "absolute", left: -9999, top: -9999, opacity: 0 },
});

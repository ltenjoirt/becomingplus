import React, { useEffect, useRef, useState } from "react";
import { Animated, View } from "react-native";
import Svg, { Circle, Ellipse, Path, G, Line } from "react-native-svg";
import type { CompanionSpecies, EvolutionStage } from "../context/CompanionContext";

// ── Animated SVG components ──────────────────────────────────────────────────

const AnimatedG       = Animated.createAnimatedComponent(G);
const AnimatedCircle  = Animated.createAnimatedComponent(Circle);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedPath    = Animated.createAnimatedComponent(Path);

// ── Expression type ───────────────────────────────────────────────────────────

export type SVGExpression = "normal" | "happy" | "excited" | "sleepy";

// ── Color utilities ──────────────────────────────────────────────────────────

function hexRGB(hex: string): [number, number, number] {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return [160, 100, 200];
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}
function mixColor(hex: string, to: [number, number, number], t: number): string {
  const [r, g, b] = hexRGB(hex);
  const c = (a: number, b: number) => Math.round(a + (b - a) * Math.max(0, Math.min(1, t)));
  return `rgb(${c(r, to[0])},${c(g, to[1])},${c(b, to[2])})`;
}
const ltn = (h: string, t: number) => mixColor(h, [255, 255, 255], t);
const drk = (h: string, t: number) => mixColor(h, [0, 0, 0], t);

// ── Idle behavior hooks ───────────────────────────────────────────────────────

function useBlink(enabled: boolean): boolean {
  const [blinking, setBlinking] = useState(false);
  const ref = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    const schedule = () => {
      ref.current = setTimeout(() => {
        setBlinking(true);
        ref.current = setTimeout(() => { setBlinking(false); schedule(); }, 120);
      }, 3000 + Math.random() * 5000);
    };
    schedule();
    return () => clearTimeout(ref.current);
  }, [enabled]);
  return blinking;
}

// Pupils look left/right — returns -1 to 1 Animated.Value (useNativeDriver:false for SVG)
function usePupilLook(enabled: boolean): Animated.Value {
  const anim    = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) { anim.setValue(0); return; }
    const schedule = () => {
      timerRef.current = setTimeout(() => {
        const dir = Math.random() > 0.5 ? 1 : -1;
        Animated.sequence([
          Animated.timing(anim, { toValue: dir, duration: 220, useNativeDriver: false }),
          Animated.delay(900 + Math.random() * 1400),
          Animated.timing(anim, { toValue: 0,   duration: 200, useNativeDriver: false }),
        ]).start(() => schedule());
      }, 6000 + Math.random() * 8000);
    };
    schedule();
    return () => clearTimeout(timerRef.current);
  }, [enabled]);
  return anim;
}

// Ear twitch — each ear gets an independent Y-offset animated value
function useSmoothEarTwitch(enabled: boolean): { leftY: Animated.Value; rightY: Animated.Value } {
  const leftY   = useRef(new Animated.Value(0)).current;
  const rightY  = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) { leftY.setValue(0); rightY.setValue(0); return; }
    const schedule = () => {
      timerRef.current = setTimeout(() => {
        const target = Math.random() > 0.5 ? leftY : rightY;
        Animated.sequence([
          Animated.timing(target, { toValue: -5, duration: 80,  useNativeDriver: false }),
          Animated.timing(target, { toValue:  1, duration: 60,  useNativeDriver: false }),
          Animated.timing(target, { toValue: -3, duration: 70,  useNativeDriver: false }),
          Animated.timing(target, { toValue:  0, duration: 110, useNativeDriver: false }),
        ]).start(() => schedule());
      }, 15000 + Math.random() * 15000);
    };
    schedule();
    return () => clearTimeout(timerRef.current);
  }, [enabled]);
  return { leftY, rightY };
}

// Smile fades in/out at random idle moments; forceOn overrides for happy/excited expressions
function useSmileAnim(enabled: boolean, forceOn: boolean): Animated.Value {
  const anim    = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(timerRef.current);
    if (forceOn) {
      Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
      return;
    }
    if (!enabled) {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
      return;
    }
    const schedule = () => {
      timerRef.current = setTimeout(() => {
        Animated.timing(anim, { toValue: 1, duration: 320, useNativeDriver: false }).start();
        setTimeout(() => {
          Animated.timing(anim, { toValue: 0, duration: 450, useNativeDriver: false }).start(() => schedule());
        }, 1800 + Math.random() * 2200);
      }, 22000 + Math.random() * 20000);
    };
    schedule();
    return () => clearTimeout(timerRef.current);
  }, [enabled, forceOn]);
  return anim;
}

// Tail wag (for fox / otter / dragon)
function useSmoothWag(enabled: boolean): Animated.Value {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!enabled) { anim.setValue(0); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(3000 + Math.random() * 2000),
        Animated.timing(anim, { toValue: 1,  duration: 380, useNativeDriver: false }),
        Animated.timing(anim, { toValue: -1, duration: 380, useNativeDriver: false }),
        Animated.timing(anim, { toValue: 1,  duration: 320, useNativeDriver: false }),
        Animated.timing(anim, { toValue: -1, duration: 320, useNativeDriver: false }),
        Animated.timing(anim, { toValue: 0,  duration: 240, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [enabled]);
  return anim;
}

// ── Otter-only idle behaviors ─────────────────────────────────────────────────
// The otter floats on its back, so it gets extra idle "business" the other
// species don't: wiggling feet, scratching its belly, stretching, playing
// with a tiny shell, and blowing the occasional bubble.

function useFeetWiggle(enabled: boolean): Animated.Value {
  const anim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) { anim.setValue(0); return; }
    const schedule = () => {
      timerRef.current = setTimeout(() => {
        Animated.sequence([
          Animated.timing(anim, { toValue: 1,  duration: 160, useNativeDriver: false }),
          Animated.timing(anim, { toValue: -1, duration: 160, useNativeDriver: false }),
          Animated.timing(anim, { toValue: 1,  duration: 140, useNativeDriver: false }),
          Animated.timing(anim, { toValue: 0,  duration: 160, useNativeDriver: false }),
        ]).start(() => schedule());
      }, 10000 + Math.random() * 10000);
    };
    schedule();
    return () => clearTimeout(timerRef.current);
  }, [enabled]);
  return anim;
}

function useBellyScratch(enabled: boolean): Animated.Value {
  const anim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) { anim.setValue(0); return; }
    const schedule = () => {
      timerRef.current = setTimeout(() => {
        Animated.sequence([
          Animated.timing(anim, { toValue: 1,  duration: 220, useNativeDriver: false }),
          Animated.timing(anim, { toValue: -1, duration: 260, useNativeDriver: false }),
          Animated.timing(anim, { toValue: 1,  duration: 240, useNativeDriver: false }),
          Animated.timing(anim, { toValue: -1, duration: 240, useNativeDriver: false }),
          Animated.timing(anim, { toValue: 0,  duration: 200, useNativeDriver: false }),
        ]).start(() => schedule());
      }, 20000 + Math.random() * 20000);
    };
    schedule();
    return () => clearTimeout(timerRef.current);
  }, [enabled]);
  return anim;
}

function useStretch(enabled: boolean): Animated.Value {
  const anim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) { anim.setValue(0); return; }
    const schedule = () => {
      timerRef.current = setTimeout(() => {
        Animated.sequence([
          Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: false }),
          Animated.delay(500),
          Animated.timing(anim, { toValue: 0, duration: 600, useNativeDriver: false }),
        ]).start(() => schedule());
      }, 90000 + Math.random() * 90000); // every few minutes
    };
    schedule();
    return () => clearTimeout(timerRef.current);
  }, [enabled]);
  return anim;
}

function useShellWiggle(enabled: boolean): Animated.Value {
  const anim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) { anim.setValue(0); return; }
    const schedule = () => {
      timerRef.current = setTimeout(() => {
        Animated.sequence([
          Animated.timing(anim, { toValue: 1,  duration: 260, useNativeDriver: false }),
          Animated.timing(anim, { toValue: -1, duration: 320, useNativeDriver: false }),
          Animated.timing(anim, { toValue: 0,  duration: 240, useNativeDriver: false }),
        ]).start(() => schedule());
      }, 8000 + Math.random() * 10000);
    };
    schedule();
    return () => clearTimeout(timerRef.current);
  }, [enabled]);
  return anim;
}

// Tiny bubbles blown from the nose — three staggered, drifting up + fading
function useMouthBubbles(enabled: boolean): { opacity: Animated.Value; y: Animated.Value }[] {
  const bubbles = useRef([
    { opacity: new Animated.Value(0), y: new Animated.Value(0) },
    { opacity: new Animated.Value(0), y: new Animated.Value(0) },
    { opacity: new Animated.Value(0), y: new Animated.Value(0) },
  ]).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    const schedule = () => {
      timerRef.current = setTimeout(() => {
        bubbles.forEach((b, i) => {
          b.opacity.setValue(0);
          b.y.setValue(0);
          Animated.sequence([
            Animated.delay(i * 220),
            Animated.parallel([
              Animated.timing(b.opacity, { toValue: 1, duration: 200, useNativeDriver: false }),
              Animated.timing(b.y,       { toValue: -(14 + i * 6), duration: 1100, useNativeDriver: false }),
            ]),
            Animated.timing(b.opacity, { toValue: 0, duration: 300, useNativeDriver: false }),
          ]).start();
        });
        schedule();
      }, 15000 + Math.random() * 15000);
    };
    schedule();
    return () => clearTimeout(timerRef.current);
  }, [enabled]);
  return bubbles;
}

// Penguin waddle (3-frame state for body tilt)
function useWag(enabled: boolean): number {
  const [wag, setWag] = useState(0);
  const ref = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    const schedule = () => {
      ref.current = setTimeout(() => {
        setWag(1);
        setTimeout(() => setWag(-1), 250);
        setTimeout(() => setWag(1), 500);
        setTimeout(() => setWag(-1), 750);
        setTimeout(() => { setWag(0); schedule(); }, 1100);
      }, 3500 + Math.random() * 3500);
    };
    schedule();
    return () => clearTimeout(ref.current);
  }, [enabled]);
  return wag;
}

// ── Shared eye component ──────────────────────────────────────────────────────
// Uses AnimatedCircle so pupils can translate with lookAnim

function Eyes({ blinking, lx, rx, ey, er, dark, lookAnim, expression }: {
  blinking: boolean; lx: number; rx: number; ey: number; er: number; dark: string;
  lookAnim: Animated.Value; expression: SVGExpression;
}) {
  const radius  = expression === "excited" ? er * 1.18 : er;
  const shift   = radius * 0.45;
  const shineR  = radius * 0.38;

  // Interpolated pupil X positions
  const lxI  = lookAnim.interpolate({ inputRange: [-1, 1], outputRange: [lx - shift, lx + shift] });
  const rxI  = lookAnim.interpolate({ inputRange: [-1, 1], outputRange: [rx - shift, rx + shift] });
  const lsxI = lookAnim.interpolate({ inputRange: [-1, 1], outputRange: [lx + shineR - shift, lx + shineR + shift] });
  const rsxI = lookAnim.interpolate({ inputRange: [-1, 1], outputRange: [rx + shineR - shift, rx + shineR + shift] });

  if (blinking || expression === "sleepy") {
    const eyeY = expression === "sleepy" ? ey + radius * 0.2 : ey;
    return (
      <>
        <Path d={`M${lx - radius},${eyeY} Q${lx},${eyeY + 5} ${lx + radius},${eyeY}`}
          stroke={dark} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Path d={`M${rx - radius},${eyeY} Q${rx},${eyeY + 5} ${rx + radius},${eyeY}`}
          stroke={dark} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </>
    );
  }

  return (
    <>
      <AnimatedCircle cx={lxI as any} cy={ey} r={radius}  fill={dark}    />
      <AnimatedCircle cx={rxI as any} cy={ey} r={radius}  fill={dark}    />
      <AnimatedCircle cx={lsxI as any} cy={ey - radius * 0.48} r={shineR} fill="white" />
      <AnimatedCircle cx={rsxI as any} cy={ey - radius * 0.48} r={shineR} fill="white" />
    </>
  );
}

// ── Shared props for all species SVGs ────────────────────────────────────────

type SpeciesProps = {
  color:      string;
  stage:      EvolutionStage;
  blinking:   boolean;
  lookAnim:   Animated.Value;
  smileAnim:  Animated.Value;
  earLeft:    Animated.Value;
  earRight:   Animated.Value;
  expression: SVGExpression;
};

// ── FOX ──────────────────────────────────────────────────────────────────────

function FoxSVG({ color, stage, blinking, lookAnim, smileAnim, earLeft, earRight, expression }: SpeciesProps) {
  const body = color;
  const bly  = ltn(color, 0.62);
  const dk   = drk(color, 0.68);
  const baby = stage === "baby";
  const tailAnim = useSmoothWag(!baby);
  const tailRot  = tailAnim.interpolate({ inputRange: [-1, 1], outputRange: ["-14deg", "14deg"] });

  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      {/* Tail */}
      {!baby && (
        <AnimatedG rotation={tailRot as any} originX={62} originY={64}>
          <Path d="M62,64 C88,46 93,72 80,87 C74,95 67,93 64,88"
            stroke={body} strokeWidth="9" fill="none" strokeLinecap="round" />
          <Circle cx="64" cy="88" r="7.5" fill="white" />
        </AnimatedG>
      )}

      {/* Body */}
      {baby ? (
        <>
          <Ellipse cx="50" cy="72" rx="21" ry="17" fill={body} />
          <Ellipse cx="50" cy="74" rx="14" ry="12" fill={bly} />
        </>
      ) : (
        <>
          <Ellipse cx="50" cy="70" rx="22" ry="19" fill={body} />
          <Ellipse cx="50" cy="72" rx="15" ry="13" fill={bly} />
          <Circle cx="29" cy="76" r="5.5" fill={body} />
          <Circle cx="71" cy="76" r="5.5" fill={body} />
          <Circle cx="29" cy="78" r="3.5" fill={bly} />
          <Circle cx="71" cy="78" r="3.5" fill={bly} />
        </>
      )}

      {/* Head */}
      {baby
        ? <Circle cx="50" cy="43" r="24" fill={body} />
        : <Circle cx="50" cy="37" r="20" fill={body} />
      }

      {/* Ears with twitch animation */}
      {baby ? (
        <>
          <AnimatedG translateY={earLeft as any}>
            <Path d="M30,30 L19,5  L41,21 Z" fill={body} />
            <Path d="M30,28 L23,8  L39,21 Z" fill="#E8A4A4" />
          </AnimatedG>
          <AnimatedG translateY={earRight as any}>
            <Path d="M70,30 L81,5  L59,21 Z" fill={body} />
            <Path d="M70,28 L77,8  L61,21 Z" fill="#E8A4A4" />
          </AnimatedG>
        </>
      ) : (
        <>
          <AnimatedG translateY={earLeft as any}>
            <Path d="M31,26 L21,2  L42,18 Z" fill={body} />
            <Path d="M31,24 L25,6  L40,19 Z" fill="#E8A4A4" />
          </AnimatedG>
          <AnimatedG translateY={earRight as any}>
            <Path d="M69,26 L79,2  L58,18 Z" fill={body} />
            <Path d="M69,24 L75,6  L60,19 Z" fill="#E8A4A4" />
          </AnimatedG>
        </>
      )}

      {/* Muzzle */}
      {baby
        ? <Ellipse cx="50" cy="52" rx="12" ry="9" fill={bly} />
        : <Ellipse cx="50" cy="46" rx="11" ry="8" fill={bly} />
      }

      {/* Eyes */}
      {baby
        ? <Eyes blinking={blinking} lx={42} rx={58} ey={39} er={5.5} dark={dk} lookAnim={lookAnim} expression={expression} />
        : <Eyes blinking={blinking} lx={43} rx={57} ey={33} er={4.0} dark={dk} lookAnim={lookAnim} expression={expression} />
      }

      {/* Nose */}
      {baby
        ? <Ellipse cx="50" cy="53" rx="3.5" ry="2.5" fill={dk} />
        : <Ellipse cx="50" cy="47" rx="3"   ry="2"   fill={dk} />
      }

      {/* Smile — animated opacity */}
      {!baby && (
        <AnimatedPath
          d="M46,51 Q50,55 54,51"
          stroke={dk} strokeWidth="1.8" fill="none" strokeLinecap="round"
          opacity={smileAnim as any}
        />
      )}
    </Svg>
  );
}

// ── PENGUIN ──────────────────────────────────────────────────────────────────

function PenguinSVG({ color, stage, blinking, lookAnim, smileAnim, earLeft, earRight, expression }: SpeciesProps) {
  const body  = color;
  const dk    = drk(color, 0.45);
  const beak  = "#F97316";
  const baby  = stage === "baby";
  const wag   = useWag(!baby);
  const tilt  = wag * 6;

  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      {/* Body with waddle tilt */}
      <G transform={`rotate(${tilt}, 50, 74)`}>
        {baby ? (
          <>
            <Ellipse cx="50" cy="72" rx="21" ry="24" fill={body} />
            <Ellipse cx="50" cy="70" rx="14" ry="18" fill="white" />
          </>
        ) : (
          <>
            <Ellipse cx="50" cy="68" rx="24" ry="27" fill={body} />
            <Ellipse cx="50" cy="65" rx="15" ry="21" fill="white" />
            <Ellipse cx="24" cy="64" rx="8" ry="17" fill={dk} transform="rotate(-15, 24, 64)" />
            <Ellipse cx="76" cy="64" rx="8" ry="17" fill={dk} transform="rotate(15, 76, 64)" />
            <Ellipse cx="42" cy="91" rx="9"  ry="4.5" fill={beak} />
            <Ellipse cx="58" cy="91" rx="9"  ry="4.5" fill={beak} />
          </>
        )}
      </G>

      {/* Head */}
      {baby
        ? <Circle cx="50" cy="42" r="24" fill={body} />
        : <Circle cx="50" cy="34" r="22" fill={body} />
      }

      {/* Face white patch */}
      {baby
        ? <Ellipse cx="50" cy="48" rx="17" ry="13" fill="white" />
        : <Ellipse cx="50" cy="40" rx="16" ry="13" fill="white" />
      }

      {/* Eyes */}
      {baby ? (
        <>
          <Circle cx="42" cy="40" r="5.5" fill="white" />
          <Circle cx="58" cy="40" r="5.5" fill="white" />
          {blinking || expression === "sleepy" ? (
            <>
              <Path d="M38,40 Q42,44 46,40" stroke={dk} strokeWidth="2.5" fill="none" strokeLinecap="round" />
              <Path d="M54,40 Q58,44 62,40" stroke={dk} strokeWidth="2.5" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <AnimatedCircle
                cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [40,44] }) as any}
                cy="40" r={expression === "excited" ? 4.8 : 4} fill={dk} />
              <AnimatedCircle
                cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [56,60] }) as any}
                cy="40" r={expression === "excited" ? 4.8 : 4} fill={dk} />
              <AnimatedCircle cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [42.6,45.4] }) as any} cy="38.5" r="1.6" fill="white" />
              <AnimatedCircle cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [58.6,61.4] }) as any} cy="38.5" r="1.6" fill="white" />
            </>
          )}
        </>
      ) : (
        <>
          <Circle cx="42" cy="33" r="4.5" fill="white" />
          <Circle cx="58" cy="33" r="4.5" fill="white" />
          {blinking || expression === "sleepy" ? (
            <>
              <Path d="M38,33 Q42,37 46,33" stroke={dk} strokeWidth="2.5" fill="none" strokeLinecap="round" />
              <Path d="M54,33 Q58,37 62,33" stroke={dk} strokeWidth="2.5" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <AnimatedCircle
                cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [40,44] }) as any}
                cy="33" r={expression === "excited" ? 4.1 : 3.5} fill={dk} />
              <AnimatedCircle
                cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [56,60] }) as any}
                cy="33" r={expression === "excited" ? 4.1 : 3.5} fill={dk} />
              <AnimatedCircle cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [42.6,44.4] }) as any} cy="31.5" r="1.4" fill="white" />
              <AnimatedCircle cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [58.6,60.4] }) as any} cy="31.5" r="1.4" fill="white" />
            </>
          )}
        </>
      )}

      {/* Beak */}
      {baby
        ? <Path d="M46,48 L50,55 L54,48 Z" fill={beak} />
        : <Path d="M46,41 L50,48 L54,41 Z" fill={beak} />
      }

      {/* Smile under beak */}
      {baby
        ? <AnimatedPath d="M44,57 Q50,61 56,57" stroke={dk} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity={smileAnim as any} />
        : <AnimatedPath d="M44,50 Q50,54 56,50" stroke={dk} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity={smileAnim as any} />
      }
    </Svg>
  );
}

// ── OTTER ────────────────────────────────────────────────────────────────────
// Floats on its back rather than standing upright — head turned toward the
// viewer with an elongated muzzle, torso reclining at a slight tilt, tail
// curling out beside the body, and paws resting on the belly with a tiny shell.

function OtterSVG({ color, stage, blinking, lookAnim, smileAnim, earLeft, earRight, expression }: SpeciesProps) {
  const body  = color;
  const cream = ltn(color, 0.78);
  const belly = ltn(color, 0.68);
  const earIn = ltn(color, 0.30);
  const dk    = drk(color, 0.70);
  const wsk   = drk(color, 0.35);
  const cheek = ltn(color, 0.35);
  const shell = "#F7C6DC";
  const baby   = stage === "baby";
  const sleepy = expression === "sleepy";
  const idle   = !baby && !sleepy;

  const tailAnim     = useSmoothWag(idle);
  const tailRot      = tailAnim.interpolate({ inputRange: [-1, 1], outputRange: ["-8deg", "8deg"] });
  const feetAnim     = useFeetWiggle(idle);
  const feetRot      = feetAnim.interpolate({ inputRange: [-1, 1], outputRange: ["-9deg", "9deg"] });
  const scratchAnim  = useBellyScratch(idle);
  const scratchX     = scratchAnim.interpolate({ inputRange: [-1, 1], outputRange: [-3, 3] });
  const stretchAnim  = useStretch(idle);
  const stretchY     = stretchAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const shellAnim    = useShellWiggle(idle);
  const shellRot     = shellAnim.interpolate({ inputRange: [-1, 1], outputRange: ["-12deg", "12deg"] });
  const bubbles      = useMouthBubbles(idle);

  const hx = baby ? 31 : 28; // head center x
  const hy = baby ? 45 : 44; // head center y
  const pawL = sleepy ? 39 : 36;
  const pawR = sleepy ? 55 : 58;

  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      {/* Reclining torso group — slight tilt reads as floating on the back */}
      <AnimatedG rotation={-9} originX={52} originY={66} translateY={stretchY as any}>
        {/* Tail, curling beside the body */}
        <AnimatedG rotation={tailRot as any} originX={71} originY={60}>
          <Path
            d={sleepy
              ? "M71,60 C82,58 84,47 76,42 C73,39 68,42 69,48"
              : "M71,60 C89,55 94,38 82,27 C77,22 68,27 69,35"}
            stroke={body} strokeWidth="12" fill="none" strokeLinecap="round" />
          <Path
            d={sleepy
              ? "M72,56 C80,53 82,46 76,43"
              : "M72,54 C85,49 88,39 79,31"}
            stroke={cream} strokeWidth="4" fill="none" strokeLinecap="round" opacity={0.5} />
        </AnimatedG>

        {/* Torso + belly */}
        <Ellipse cx="50" cy="64" rx="27" ry="18" fill={body} />
        <Ellipse cx="49" cy="68" rx="19" ry="12" fill={belly} />

        {/* Webbed feet near the tail base */}
        <AnimatedG rotation={feetRot as any} originX={75} originY={71}>
          <Ellipse cx="75" cy="71" rx="7.5" ry="4.5" fill={body} />
          <Line x1="71" y1="71" x2="71" y2="74.5" stroke={dk} strokeWidth="1" strokeLinecap="round" />
          <Line x1="75" y1="72" x2="75" y2="75.5" stroke={dk} strokeWidth="1" strokeLinecap="round" />
          <Line x1="79" y1="71" x2="79" y2="74.5" stroke={dk} strokeWidth="1" strokeLinecap="round" />
        </AnimatedG>

        {/* Paws on the belly — one scratches, both cradle a tiny shell */}
        <AnimatedG translateX={scratchX as any}>
          <Ellipse cx={pawL} cy="59" rx="6.5" ry="5" fill={body} />
        </AnimatedG>
        <Ellipse cx={pawR} cy="59" rx="6.5" ry="5" fill={body} />

        {!sleepy && (
          <AnimatedG rotation={shellRot as any} originX={47} originY={57}>
            <Path d="M47,61 L41,54 Q47,49 53,54 Z" fill={shell} stroke={drk(shell, 0.25)} strokeWidth="0.8" />
            <Path d="M47,61 L47,54 M44,57 L43,53 M50,57 L51,53" stroke={drk(shell, 0.35)} strokeWidth="0.7" strokeLinecap="round" />
          </AnimatedG>
        )}
      </AnimatedG>

      {/* Head, turned toward the viewer with an elongated muzzle */}
      <Ellipse cx={hx}      cy={hy}                     rx={baby ? 18 : 16.5} ry={baby ? 16 : 14.5} fill={body} />
      <Ellipse cx={hx - 15} cy={hy + (baby ? 7 : 6)}     rx={baby ? 10 : 9.5}  ry={baby ? 7.5 : 7}    fill={body} />
      <Ellipse cx={hx - 16} cy={hy + (baby ? 8 : 7)}     rx={baby ? 7.5 : 7}   ry={baby ? 5.5 : 5}    fill={cream} />

      {/* Rounded cheeks */}
      <Circle cx={hx - 6} cy={hy + 8} r={4.2} fill={cheek} opacity={0.5} />
      <Circle cx={hx + 9} cy={hy + 6} r={3.6} fill={cheek} opacity={0.35} />

      {/* Ears — small, positioned lower on the head */}
      <AnimatedG translateY={earLeft as any}>
        <Circle cx={hx + 11} cy={hy - 2} r={baby ? 5.5 : 5}   fill={body} />
        <Circle cx={hx + 11} cy={hy - 2} r={baby ? 3.2 : 3}   fill={earIn} />
      </AnimatedG>
      <AnimatedG translateY={earRight as any}>
        <Circle cx={hx + 2}  cy={hy - 12} r={baby ? 5 : 4.5}   fill={body} />
        <Circle cx={hx + 2}  cy={hy - 12} r={baby ? 2.8 : 2.6} fill={earIn} />
      </AnimatedG>

      {/* Long whiskers */}
      <Line x1={hx - 21} y1={hy + 5}  x2={hx - 35} y2={hy + 1}  stroke={wsk} strokeWidth="1.1" />
      <Line x1={hx - 21} y1={hy + 9}  x2={hx - 36} y2={hy + 9}  stroke={wsk} strokeWidth="1.1" />
      <Line x1={hx - 20} y1={hy + 13} x2={hx - 34} y2={hy + 17} stroke={wsk} strokeWidth="1.1" />

      {/* Big expressive eyes */}
      <Eyes
        blinking={blinking}
        lx={hx - 4} rx={hx + 7}
        ey={hy - 4} er={baby ? 6 : 5.2}
        dark={dk} lookAnim={lookAnim} expression={expression}
      />

      {/* Large rounded black nose at the muzzle tip */}
      <Circle cx={hx - 24} cy={hy + 6} r={baby ? 4.2 : 3.8} fill={dk} />

      {/* Friendly smile */}
      <AnimatedPath
        d={`M${hx - 27},${hy + 11} Q${hx - 21},${hy + 15} ${hx - 15},${hy + 11}`}
        stroke={dk} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity={smileAnim as any} />

      {/* Bubbles blown from the nose */}
      {bubbles.map((b, i) => (
        <AnimatedG key={i} translateY={b.y as any}>
          <AnimatedCircle cx={hx - 27 - i * 2} cy={hy + 4} r={2 - i * 0.4} fill="#BEE3F8" opacity={b.opacity as any} />
        </AnimatedG>
      ))}
    </Svg>
  );
}

// ── BABY DRAGON ──────────────────────────────────────────────────────────────

function DragonSVG({ color, stage, blinking, lookAnim, smileAnim, earLeft, earRight, expression }: SpeciesProps) {
  const body  = color;
  const bly   = ltn(color, 0.55);
  const dk    = drk(color, 0.62);
  const wing  = ltn(color, 0.38);
  const spike = drk(color, 0.20);
  const baby  = stage === "baby";
  const tailAnim = useSmoothWag(!baby);
  const tailRot  = tailAnim.interpolate({ inputRange: [-1, 1], outputRange: ["-18deg", "18deg"] });

  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      {/* Wings */}
      {!baby && (
        <>
          <Path d="M38,58 L12,36 L24,60 Z" fill={wing} opacity="0.85" />
          <Path d="M62,58 L88,36 L76,60 Z" fill={wing} opacity="0.85" />
        </>
      )}

      {/* Tail */}
      {!baby && (
        <AnimatedG rotation={tailRot as any} originX={62} originY={70}>
          <Path d="M62,70 C80,68 86,80 76,88 C71,92 65,90 64,85"
            stroke={body} strokeWidth="8" fill="none" strokeLinecap="round" />
          <Path d="M65,85 L70,78 L61,82 Z" fill={dk} />
        </AnimatedG>
      )}

      {/* Body */}
      {baby ? (
        <>
          <Ellipse cx="50" cy="72" rx="22" ry="18" fill={body} />
          <Ellipse cx="50" cy="74" rx="15" ry="13" fill={bly} />
        </>
      ) : (
        <>
          <Ellipse cx="50" cy="70" rx="22" ry="19" fill={body} />
          <Ellipse cx="50" cy="72" rx="14" ry="13" fill={bly} />
          <Path d="M44,53 L47,44 L50,53" fill={spike} />
          <Path d="M50,52 L53,42 L56,52" fill={spike} />
        </>
      )}

      {/* Head */}
      {baby
        ? <Circle cx="50" cy="44" r="25" fill={body} />
        : <Circle cx="50" cy="37" r="22" fill={body} />
      }

      {/* Horns with twitch */}
      {baby ? (
        <>
          <AnimatedG translateY={earLeft as any}>
            <Path d="M33,26 L31,8  L41,23 Z" fill={dk} />
          </AnimatedG>
          <AnimatedG translateY={earRight as any}>
            <Path d="M67,26 L69,8  L59,23 Z" fill={dk} />
          </AnimatedG>
        </>
      ) : (
        <>
          <AnimatedG translateY={earLeft as any}>
            <Path d="M32,23 L29,5  L40,21 Z" fill={dk} />
          </AnimatedG>
          <AnimatedG translateY={earRight as any}>
            <Path d="M68,23 L71,5  L60,21 Z" fill={dk} />
          </AnimatedG>
        </>
      )}

      {/* Snout */}
      {baby
        ? <Ellipse cx="50" cy="55" rx="14" ry="11" fill={bly} />
        : <Ellipse cx="50" cy="47" rx="13" ry="10" fill={bly} />
      }

      {/* Dragon eyes (slit pupils) — animated for look direction */}
      {baby ? (
        blinking || expression === "sleepy" ? (
          <>
            <Path d="M38,40 Q44,44 50,40" stroke={dk} strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <Path d="M50,40 Q56,44 62,40" stroke={dk} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <Circle cx="43" cy="39" r={expression === "excited" ? 7 : 6}   fill={dk} />
            <Circle cx="57" cy="39" r={expression === "excited" ? 7 : 6}   fill={dk} />
            <AnimatedEllipse
              cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [41,45] }) as any}
              cy="39" rx="2" ry="4.5" fill="black" />
            <AnimatedEllipse
              cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [55,59] }) as any}
              cy="39" rx="2" ry="4.5" fill="black" />
            <AnimatedCircle cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [43.5,46.5] }) as any} cy="36.5" r="2" fill="white" />
            <AnimatedCircle cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [57.5,60.5] }) as any} cy="36.5" r="2" fill="white" />
          </>
        )
      ) : (
        blinking || expression === "sleepy" ? (
          <>
            <Path d="M36,32 Q42,36 48,32" stroke={dk} strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <Path d="M52,32 Q58,36 64,32" stroke={dk} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <Circle cx="42" cy="32" r={expression === "excited" ? 6.2 : 5.5} fill={dk} />
            <Circle cx="58" cy="32" r={expression === "excited" ? 6.2 : 5.5} fill={dk} />
            <AnimatedEllipse
              cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [40,44] }) as any}
              cy="32" rx="2" ry="4" fill="black" />
            <AnimatedEllipse
              cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [56,60] }) as any}
              cy="32" rx="2" ry="4" fill="black" />
            <AnimatedCircle cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [43,45] }) as any} cy="29.5" r="2" fill="white" />
            <AnimatedCircle cx={lookAnim.interpolate({ inputRange: [-1,1], outputRange: [59,61] }) as any} cy="29.5" r="2" fill="white" />
          </>
        )
      )}

      {/* Nostrils */}
      {baby ? (
        <>
          <Circle cx="46" cy="56" r="2.2" fill={dk} />
          <Circle cx="54" cy="56" r="2.2" fill={dk} />
        </>
      ) : (
        <>
          <Circle cx="46" cy="48" r="2" fill={dk} />
          <Circle cx="54" cy="48" r="2" fill={dk} />
        </>
      )}

      {/* Fire puffs (adult) */}
      {!baby && (
        <>
          <Circle cx="41" cy="52" r="3.5" fill="#F97316" opacity="0.7" />
          <Circle cx="59" cy="52" r="3.5" fill="#F97316" opacity="0.7" />
          <Circle cx="41" cy="52" r="1.8" fill="#FBBF24" opacity="0.9" />
          <Circle cx="59" cy="52" r="1.8" fill="#FBBF24" opacity="0.9" />
        </>
      )}

      {/* Smile */}
      {baby
        ? <AnimatedPath d="M44,60 Q50,64 56,60" stroke={dk} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity={smileAnim as any} />
        : <AnimatedPath d="M44,52 Q50,56 56,52" stroke={dk} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity={smileAnim as any} />
      }
    </Svg>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export function CreatureSVG({
  species, color, size, stage, expression = "normal",
}: {
  species:     CompanionSpecies;
  color:       string;
  size:        number;
  stage:       EvolutionStage;
  expression?: SVGExpression;
}) {
  const enabled   = stage !== "egg";
  const blinking  = useBlink(enabled);
  const lookAnim  = usePupilLook(enabled);
  const { leftY, rightY } = useSmoothEarTwitch(enabled);
  const forceSmile = expression === "happy" || expression === "excited";
  const smileAnim = useSmileAnim(enabled, forceSmile);

  if (stage === "egg") return null;

  const props: SpeciesProps = {
    color, stage, blinking, lookAnim, smileAnim,
    earLeft: leftY, earRight: rightY, expression,
  };

  const creature = (() => {
    switch (species) {
      case "fox":     return <FoxSVG     {...props} />;
      case "penguin": return <PenguinSVG {...props} />;
      case "otter":   return <OtterSVG   {...props} />;
      case "dragon":  return <DragonSVG  {...props} />;
    }
  })();

  return (
    <View style={{ width: size, height: size }}>
      {creature}
    </View>
  );
}

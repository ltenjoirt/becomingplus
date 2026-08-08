import React, { useEffect, useRef, useState } from "react";
import {
  Animated, Dimensions, Easing, Modal, Pressable,
  ScrollView, StyleSheet, Text, View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Challenge, CelebrationExtras } from "../context/ChallengesContext";
import { ThemeColors } from "../constants/Themes";
import { D, STATUS_COLORS } from "../constants/Design";
import Avatar from "./Avatar";

const { width: SW } = Dimensions.get("window");
type IconName = React.ComponentProps<typeof Ionicons>["name"];

// ── Constants ─────────────────────────────────────────────────────────────────

const LUCKY_MOMENT_CHANCE = 0.15;

const REWARD_WHEEL_ITEMS = [
  "Movie Night Pick",  "Breakfast in Bed",   "Back Massage",
  "Control the TV Remote", "DJ for the Next Drive", "Sleep In Tomorrow",
  "Winner Chooses Dessert", "Passenger Princess/King", "Choose the Next Adventure",
];

const CONSEQUENCE_WHEEL_ITEMS = [
  "Do All the Dishes", "Cook Dinner Tonight", "Fold the Laundry",
  "Take Out the Trash", "Buy Your Partner Coffee", "Buy Dessert",
  "Wear the Goofy Hat", "Compliment the Winner 10x", "Give a 5-Minute Massage",
];

const DON_WHEEL_ITEMS = ["Jackpot", "Super Reward", "Keep Reward", "Mystery Bonus", "No Reward", "Ultimate Prize"];

const ITEM_H       = 96;
const REEL_VISIBLE = 3;
const BASE_ITEMS   = 8;

function applyDoubleOrNothing(orig: string, don: string): string {
  if (don.includes("Jackpot"))        return "JACKPOT — Premium Reward";
  if (don.includes("Super Reward"))   return orig + " × DOUBLE";
  if (don.includes("Keep Reward"))    return orig;
  if (don.includes("Mystery Bonus"))  return "Mystery Bonus Reward";
  if (don.includes("No Reward"))      return "No Reward";
  if (don.includes("Ultimate Prize")) return "LEGENDARY PRIZE";
  return orig;
}

// ── Icon + label mapping ──────────────────────────────────────────────────────
// Reward/consequence text is freeform user input (see AddTaskWizard-style forms in
// challenges.tsx), not structured categories, so icons are inferred by keyword —
// same approach as getEffort() in app/(tabs)/workload.tsx.

const KEYWORD_ICON_MAP: [string, IconName][] = [
  ["date night",      "heart-outline"],
  ["date",            "heart-outline"],
  ["movie",           "film-outline"],
  ["film",            "film-outline"],
  ["massage",         "hand-left-outline"],
  ["breakfast",       "cafe-outline"],
  ["sleep",           "moon-outline"],
  ["chore-free",      "sparkles-outline"],
  ["chore",           "sparkles-outline"],
  ["dessert",         "ice-cream-outline"],
  ["ice cream",       "ice-cream-outline"],
  ["surprise gift",   "gift-outline"],
  ["gift",            "gift-outline"],
  ["passenger",       "car-sport-outline"],
  ["remote",          "tv-outline"],
  ["tv",              "tv-outline"],
  ["dj",              "musical-notes-outline"],
  ["adventure",       "compass-outline"],
  ["choose your reward",     "sparkles-outline"],
  ["chooses the consequence", "trophy-outline"],
  ["goofy",           "happy-outline"],
  ["hat",             "happy-outline"],
  ["lunch",           "fast-food-outline"],
  ["drink",           "wine-outline"],
  ["pay",             "card-outline"],
  ["bedtime",         "moon-outline"],
  ["side of the bed", "bed-outline"],
  ["bed",             "bed-outline"],
  ["playlist",        "musical-notes-outline"],
  ["music",           "musical-notes-outline"],
  ["hug",             "heart-outline"],
  ["appreciation",    "mail-outline"],
  ["note",            "mail-outline"],
  ["compliment",      "chatbubbles-outline"],
  ["pray",            "book-outline"],
  ["devotional",      "bookmark-outline"],
  ["snack",           "fast-food-outline"],
  ["coffee",          "cafe-outline"],
  ["vacuum",          "home-outline"],
  ["meal prep",       "nutrition-outline"],
  ["kids",            "bed-outline"],
  ["hobby",           "game-controller-outline"],
  ["challenge",       "trophy-outline"],
  ["device",          "moon-outline"],
  ["grocery",         "cart-outline"],
  ["groceries",       "cart-outline"],
  ["dish",            "restaurant-outline"],
  ["kitchen",         "restaurant-outline"],
  ["cook",            "restaurant-outline"],
  ["dinner",          "restaurant-outline"],
  ["laundry",         "shirt-outline"],
  ["fold",            "shirt-outline"],
  ["clean",           "sparkles-outline"],
  ["scrub",           "water-outline"],
  ["bathroom",        "water-outline"],
  ["post",            "megaphone-outline"],
  ["karaoke",         "mic-outline"],
  ["sing",            "mic-outline"],
  ["car",             "car-outline"],
  ["yard",            "leaf-outline"],
  ["mow",             "leaf-outline"],
  ["budget",          "wallet-outline"],
  ["jackpot",         "star-outline"],
  ["super reward",    "sparkles-outline"],
  ["keep reward",     "checkmark-circle-outline"],
  ["mystery bonus",   "help-circle-outline"],
  ["no reward",       "close-circle-outline"],
  ["ultimate prize",  "flame-outline"],
  ["legendary",       "flame-outline"],
];

function getOutcomeIcon(rawLabel: string, kind: "reward" | "consequence" = "reward"): IconName {
  const lower = rawLabel.toLowerCase();
  for (const [kw, icon] of KEYWORD_ICON_MAP) {
    if (lower.includes(kw)) return icon;
  }
  return kind === "reward" ? "gift-outline" : "flash-outline";
}

// Strips a leading emoji/symbol token (legacy data may still include one) without
// eating the first real word of plain freeform text.
function cleanOutcomeLabel(raw: string): string {
  const trimmed = raw.trim();
  const firstSpace = trimmed.indexOf(" ");
  if (firstSpace === -1) return trimmed;
  const firstToken = trimmed.slice(0, firstSpace);
  if (!/[\p{L}\p{N}]/u.test(firstToken)) return trimmed.slice(firstSpace + 1).trim();
  return trimmed;
}

function formatCompletedAt(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${date} · ${time}`;
}

function haptic(type: "light" | "medium" | "success") {
  try {
    if (type === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (type === "medium") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

// ── Confetti (subdued, theme-colored) ─────────────────────────────────────────

function ConfettiOverlay({ active, palette }: { active: boolean; palette: string[] }) {
  const { width } = Dimensions.get("window");
  const particles = useRef(Array.from({ length: 16 }, () => ({
    x: new Animated.Value(Math.random() * width),
    y: new Animated.Value(-30),
    opacity: new Animated.Value(0),
    color: palette[Math.floor(Math.random() * palette.length)],
    size: 5 + Math.random() * 6,
    drift: (Math.random() - 0.5) * 90,
  }))).current;

  useEffect(() => {
    if (!active) return;
    particles.forEach(p => { p.y.setValue(-30); p.opacity.setValue(0); });
    Animated.parallel(particles.map((p, i) =>
      Animated.sequence([
        Animated.delay(i * 90),
        Animated.parallel([
          Animated.timing(p.y,       { toValue: 820, duration: 3400 + Math.random() * 1600, useNativeDriver: true }),
          Animated.timing(p.x,       { toValue: (p.x as any)._value + p.drift, duration: 3400 + Math.random() * 1600, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(p.opacity, { toValue: 0.85, duration: 220, useNativeDriver: true }),
            Animated.timing(p.opacity, { toValue: 0,    duration: 1200, delay: 1800, useNativeDriver: true }),
          ]),
        ]),
      ])
    )).start();
  }, [active]);

  if (!active) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p, i) => (
        <Animated.View key={i} style={{
          position: "absolute", width: p.size, height: p.size,
          borderRadius: p.size / 2, backgroundColor: p.color,
          transform: [{ translateX: p.x }, { translateY: p.y }], opacity: p.opacity,
        }} />
      ))}
    </View>
  );
}

// ── Small building blocks ──────────────────────────────────────────────────────

function IconBadge({ icon, color, size = 44 }: { icon: IconName; color: string; size?: number }) {
  return (
    <View style={{
      width: size, height: size, borderRadius: size * 0.32,
      backgroundColor: color + "1E", alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: color + "40",
    }}>
      <Ionicons name={icon} size={size * 0.46} color={color} />
    </View>
  );
}

function SlimProgressBar({ color }: { color: string }) {
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(x, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, []);
  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [-90, 190] });
  return (
    <View style={{ width: 160, height: 5, borderRadius: 3, backgroundColor: color + "18", overflow: "hidden" }}>
      <Animated.View style={{ width: 70, height: 5, borderRadius: 3, backgroundColor: color, transform: [{ translateX }] }} />
    </View>
  );
}

// ── Outcome status card (waiting for partner) ─────────────────────────────────

function OutcomeStatusCard({
  kind, name, photo, spinning = false, locked = false, colors,
}: {
  kind: "reward" | "consequence";
  name: string;
  photo?: string;
  spinning?: boolean;
  locked?: boolean;
  colors: ThemeColors;
}) {
  const isReward = kind === "reward";
  const accent   = isReward ? STATUS_COLORS.complete.text : STATUS_COLORS.warning.text;
  const icon: IconName = isReward ? "gift-outline" : "flash-outline";
  const label = isReward ? "Reward" : "Consequence";
  const statusLine = locked
    ? `Locked until ${name} reveals`
    : spinning
      ? `${name} is revealing...`
      : `Waiting for ${name}...`;

  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (locked) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1600, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 0, duration: 1600, useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [locked]);

  const borderColor = pulse.interpolate({ inputRange: [0, 1], outputRange: [colors.border + "40", accent + "55"] });

  return (
    <Animated.View style={[osc.card, { backgroundColor: colors.card, borderColor, opacity: locked ? 0.55 : 1 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, overflow: "hidden", borderWidth: 1.5, borderColor: accent + "40" }}>
          <Avatar uri={photo} name={name} textSize={17} textColor={accent} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
            <Ionicons name={icon} size={13} color={accent} />
            <Text style={[osc.label, { color: accent }]}>{label}</Text>
          </View>
          <Text style={[osc.statusLine, { color: colors.foreground }]}>{statusLine}</Text>
        </View>
      </View>
      {!locked && (
        <View style={osc.footer}>
          <SlimProgressBar color={accent} />
        </View>
      )}
    </Animated.View>
  );
}

const osc = StyleSheet.create({
  card:      { borderRadius: D.radius.xl, borderWidth: 1.5, padding: 16, width: "100%", gap: 4 },
  label:     { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8 },
  statusLine:{ fontSize: 14, fontWeight: "700" },
  footer:    { alignItems: "center", marginTop: 12 },
});

// ── Outcome locked card (brief reveal-confirmation beat) ──────────────────────

function OutcomeLockedCard({
  kind, label, name, colors,
}: { kind: "reward" | "consequence"; label: string; name: string; colors: ThemeColors }) {
  const isReward = kind === "reward";
  const accent   = isReward ? STATUS_COLORS.complete.text : STATUS_COLORS.warning.text;
  const icon     = getOutcomeIcon(label, kind);
  const scale    = useRef(new Animated.Value(0.9)).current;
  const op       = useRef(new Animated.Value(0)).current;
  const shimmer  = useRef(new Animated.Value(-SW)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, damping: 13, stiffness: 200 }),
      Animated.timing(op,    { toValue: 1, duration: 320, useNativeDriver: true }),
    ]).start(() => {
      Animated.loop(
        Animated.timing(shimmer, { toValue: SW, duration: 2000, delay: 500, easing: Easing.linear, useNativeDriver: true })
      ).start();
    });
  }, []);

  return (
    <Animated.View style={{ opacity: op, transform: [{ scale }], width: "100%" }}>
      <LinearGradient colors={[accent + "1E", accent + "08"]} style={[olc.card, { borderColor: accent + "40" }]}>
        <Animated.View style={[olc.shimmer, { transform: [{ translateX: shimmer }] }]} pointerEvents="none">
          <LinearGradient
            colors={["transparent", colors.foreground + "0D", "transparent"]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={{ width: 80, height: "100%" }}
          />
        </Animated.View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconBadge icon={icon} color={accent} size={46} />
          <View style={{ flex: 1 }}>
            <Text style={[olc.label, { color: accent }]}>{isReward ? "Reward Locked In" : "Consequence Locked"}</Text>
            <Text style={[olc.value, { color: colors.foreground }]} numberOfLines={2}>{cleanOutcomeLabel(label)}</Text>
            <Text style={[olc.nameTag, { color: colors.mutedForeground }]}>{name}'s {isReward ? "reward" : "consequence"}</Text>
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

const olc = StyleSheet.create({
  card:    { borderRadius: D.radius.xl, borderWidth: 1.5, padding: 16, overflow: "hidden" },
  shimmer: { position: "absolute", top: 0, bottom: 0, left: 0 },
  label:   { fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1 },
  value:   { fontSize: 17, fontWeight: "900", marginTop: 5, letterSpacing: -0.2 },
  nameTag: { fontSize: 11, marginTop: 4 },
});

// ── OutcomeReel — premium vertical picker reveal ──────────────────────────────

function OutcomeReel({
  items, onResult, forceItem, accentColor, kind, colors, autoSpin,
}: {
  items: string[]; onResult: (item: string) => void;
  forceItem?: string; accentColor: string; kind: "reward" | "consequence"; colors: ThemeColors;
  autoSpin?: boolean;
}) {
  const scrollY = useRef(new Animated.Value(0)).current;
  const [spinning, setSpinning] = useState(false);
  const [landed,   setLanded]   = useState(false);
  const [landedItem, setLandedItem] = useState<string | null>(null);

  const wheelItems = React.useMemo(() => {
    const base = forceItem
      ? [forceItem, ...items.filter(x => x !== forceItem).slice(0, BASE_ITEMS - 1)]
      : items.slice(0, BASE_ITEMS);
    return [...Array(10)].flatMap(() => base);
  }, [items, forceItem]);

  // The list shown DURING a spin is frozen at spin-start. `wheelItems` is
  // memoized on `items`, but the parent rebuilds `items` as a fresh array every
  // render — so without freezing, any Firestore echo mid-spin (a phase write, the
  // partner's device, verseUpdatedAt…) would recompute the reel and re-order the
  // slices under the moving highlight, making the wheel appear to land on one
  // option and then change to another. Freezing the snapshot ties the animation
  // target, the item under the highlight at rest, the reported result, and the
  // persisted value to the exact SAME single selection.
  const [frozenItems, setFrozenItems] = useState<string[] | null>(null);
  const renderItems = frozenItems ?? wheelItems;

  const handleReveal = () => {
    if (spinning || landed) return;              // rapid-tap / double-spin guard
    // Resolve the winner EXACTLY ONCE, before the animation starts, from a frozen
    // snapshot of the reel — never re-select after this point.
    const snapshot   = wheelItems;
    const snapBase   = snapshot.slice(0, BASE_ITEMS);
    const winnerIdx  = forceItem ? 0 : Math.floor(Math.random() * BASE_ITEMS);
    const winnerItem = snapBase[winnerIdx];
    setFrozenItems(snapshot);                    // lock what's on screen for the whole spin
    setSpinning(true); haptic("light");
    const CYCLES = 6;
    const settleY  = -((CYCLES * BASE_ITEMS + winnerIdx) * ITEM_H - ITEM_H);
    const overshootY = settleY - ITEM_H * 0.35;
    scrollY.setValue(0);
    Animated.sequence([
      Animated.timing(scrollY, { toValue: overshootY, duration: 2100, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(scrollY, { toValue: settleY, useNativeDriver: true, tension: 180, friction: 8 }),
    ]).start(({ finished }) => {
      if (!finished) return;
      // Report the SAME item chosen before the animation — no second selection.
      haptic("success"); setSpinning(false); setLanded(true);
      setLandedItem(winnerItem); onResult(winnerItem);
    });
  };

  // Free re-spin: kick off the identical reveal animation automatically (no
  // extra tap) when the parent mounts this reel for a second, final spin.
  const autoSpunRef = useRef(false);
  useEffect(() => {
    if (!autoSpin || autoSpunRef.current) return;
    autoSpunRef.current = true;
    const t = setTimeout(() => handleReveal(), 420);
    return () => clearTimeout(t);
  }, [autoSpin]);

  if (landed && landedItem) {
    return (
      <View style={{ alignItems: "center", gap: 18 }}>
        <View style={[reel.landedBox, { borderColor: accentColor + "55", backgroundColor: accentColor + "12" }]}>
          <IconBadge icon={getOutcomeIcon(landedItem, kind)} color={accentColor} size={56} />
          <Text style={[reel.landedText, { color: colors.foreground }]}>{cleanOutcomeLabel(landedItem)}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name="checkmark-circle" size={16} color={STATUS_COLORS.complete.text} />
          <Text style={[reel.landedBadgeText, { color: STATUS_COLORS.complete.text }]}>Revealed</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ alignItems: "center", gap: 20 }}>
      <View style={[reel.window, { borderColor: accentColor + "35", backgroundColor: colors.card }]}>
        <LinearGradient colors={[colors.card, colors.card + "00"]} style={[StyleSheet.absoluteFill, { bottom: ITEM_H * 2, zIndex: 2 }]} pointerEvents="none" />
        <LinearGradient colors={[colors.card + "00", colors.card]} style={[StyleSheet.absoluteFill, { top: ITEM_H, zIndex: 2 }]} pointerEvents="none" />
        <View style={[reel.highlight, { borderColor: accentColor + "70", backgroundColor: accentColor + "10" }]} />
        <Animated.View style={{ transform: [{ translateY: scrollY }] }}>
          {renderItems.map((item, i) => (
            <View key={i} style={reel.item}>
              <IconBadge icon={getOutcomeIcon(item, kind)} color={colors.mutedForeground} size={34} />
              <Text style={[reel.itemText, { color: colors.foreground }]} numberOfLines={1}>{cleanOutcomeLabel(item)}</Text>
            </View>
          ))}
        </Animated.View>
      </View>
      <Pressable onPress={handleReveal} disabled={spinning} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1, borderRadius: D.radius.xl, overflow: "hidden" })}>
        <LinearGradient colors={[accentColor, accentColor + "CC"]} style={reel.revealBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <Ionicons name="sparkles" size={19} color="#fff" />
          <Text style={reel.revealBtnText}>{spinning ? "Revealing..." : "Discover My Outcome"}</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const reel = StyleSheet.create({
  window: { width: 300, height: ITEM_H * REEL_VISIBLE, borderRadius: D.radius.xl, overflow: "hidden", borderWidth: 2 },
  highlight: { position: "absolute", left: 8, right: 8, top: ITEM_H, height: ITEM_H, borderRadius: D.radius.lg, borderWidth: 1.5, zIndex: 1 },
  item: { height: ITEM_H, alignItems: "center", justifyContent: "center", gap: 6 },
  itemText: { fontSize: 13, fontWeight: "700", textAlign: "center", paddingHorizontal: 16 },
  landedBox: { borderRadius: D.radius.xl, padding: 26, alignItems: "center", gap: 14, borderWidth: 2, width: 280 },
  landedText: { fontSize: 18, fontWeight: "900", textAlign: "center" },
  landedBadgeText: { fontSize: 13, fontWeight: "700" },
  revealBtn: { paddingHorizontal: 30, paddingVertical: 18, alignItems: "center", flexDirection: "row", gap: 10 },
  revealBtnText: { fontSize: 16, fontWeight: "800", color: "#fff", letterSpacing: -0.2 },
});

// ── Animated score row ─────────────────────────────────────────────────────────

function useCountUp(target: number, active: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    const anim = new Animated.Value(0);
    const id = anim.addListener(({ value: v }) => setValue(Math.round(v)));
    Animated.timing(anim, { toValue: target, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => anim.removeListener(id);
  }, [target, active]);
  return value;
}

function ScoreRow({ myName, partnerName, myProg, partnerProg, total, colors, active }: {
  myName: string; partnerName: string; myProg: number; partnerProg: number;
  total: number; colors: ThemeColors; active: boolean;
}) {
  const myCount = useCountUp(myProg, active);
  const partnerCount = useCountUp(partnerProg, active);
  return (
    <View style={[sr.row, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
      <View style={sr.side}>
        <Text style={[sr.num, { color: colors.primary }]}>{myCount}</Text>
        <Text style={[sr.name, { color: colors.mutedForeground }]}>{myName}</Text>
      </View>
      <View style={sr.mid}>
        <Text style={[sr.vs, { color: colors.mutedForeground }]}>vs</Text>
        <Text style={[sr.total, { color: colors.mutedForeground }]}>/{total}</Text>
      </View>
      <View style={sr.side}>
        <Text style={[sr.num, { color: colors.purple }]}>{partnerCount}</Text>
        <Text style={[sr.name, { color: colors.mutedForeground }]}>{partnerName}</Text>
      </View>
    </View>
  );
}

const sr = StyleSheet.create({
  row:   { flexDirection: "row", alignItems: "center", justifyContent: "space-around", borderRadius: D.radius.xl, paddingVertical: 16, paddingHorizontal: 20, borderWidth: 1, width: "100%" },
  side:  { alignItems: "center", gap: 4 },
  num:   { fontSize: 38, fontWeight: "900", lineHeight: 42 },
  name:  { fontSize: 11, fontWeight: "600" },
  mid:   { alignItems: "center", gap: 2 },
  vs:    { fontSize: 13, fontWeight: "700" },
  total: { fontSize: 9, fontWeight: "600" },
});

// ── Outcome result card (Reward Screen / Consequence Screen / Summary rows) ───

function OutcomeResultCard({
  kind, label, assignedName, streak, colors, showChips = true,
}: {
  kind: "reward" | "consequence"; label: string; assignedName: string;
  streak?: number; colors: ThemeColors; showChips?: boolean;
}) {
  const isReward = kind === "reward";
  const accent   = isReward ? STATUS_COLORS.complete.text : STATUS_COLORS.warning.text;
  const icon     = getOutcomeIcon(label, kind);
  return (
    <LinearGradient colors={[accent + "1E", accent + "08"]} style={[orc.card, { borderColor: accent + "35" }]}>
      <View style={orc.header}>
        <IconBadge icon={icon} color={accent} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={[orc.eyebrow, { color: accent }]}>{isReward ? "Reward" : "Consequence"}</Text>
          <Text style={[orc.title, { color: colors.foreground }]} numberOfLines={2}>{cleanOutcomeLabel(label)}</Text>
        </View>
      </View>
      <Text style={[orc.desc, { color: colors.mutedForeground }]}>{assignedName}'s {isReward ? "reward" : "consequence"}</Text>
      {showChips && streak !== undefined && (
        <View style={orc.chipRow}>
          {streak !== undefined && (
            <View style={[orc.chip, { backgroundColor: colors.gold + "18" }]}>
              <Ionicons name="flame" size={12} color={colors.gold} />
              <Text style={[orc.chipText, { color: colors.gold }]}>{streak} day streak</Text>
            </View>
          )}
        </View>
      )}
    </LinearGradient>
  );
}

const orc = StyleSheet.create({
  card:    { borderRadius: D.radius.xl, borderWidth: 1.5, padding: 20, gap: 12, width: "100%" },
  header:  { flexDirection: "row", alignItems: "center", gap: 14 },
  eyebrow: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.9 },
  title:   { fontSize: 19, fontWeight: "900", marginTop: 3, letterSpacing: -0.3 },
  desc:    { fontSize: 13, fontWeight: "500" },
  chipRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip:    { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: D.radius.full, paddingHorizontal: 11, paddingVertical: 6 },
  chipText:{ fontSize: 12, fontWeight: "800" },
});

// ── OutcomeFlow ────────────────────────────────────────────────────────────────

type LocalStep =
  | "complete"
  | "reward_reveal"
  | "lucky_moment"
  | "double_or_nothing"
  | "reward_result"
  | "waiting"
  | "consequence_intro"
  | "consequence_reveal"
  | "summary";

type Props = {
  visible:       boolean;
  challenge:     Challenge;
  myName:        string;
  partnerName:   string;
  myPhoto?:      string;
  partnerPhoto?: string;
  currentUserId: string;
  colors:        ThemeColors;
  coupleStreak?: number;
  onUpdatePhase: (phase: Challenge["celebrationPhase"], reward?: string, consequence?: string, extras?: CelebrationExtras) => Promise<void>;
  onClose:       (winnersChoice?: string) => void;
  // Draw a fresh reward/consequence for a free re-spin — same odds as the first
  // spin, and never the current value (see challenges.tsx wiring). Optional so
  // callers that don't support re-spins simply never show the button.
  onReSpinReward?:      () => Promise<string>;
  onReSpinConsequence?: () => Promise<string>;
  // Enabled reward/consequence names from Challenge Settings (couple-shared).
  // When provided, the visible wheel slices are drawn from these — so the wheel
  // shows only what the couple has enabled. Falls back to the built-in flavor
  // lists when omitted.
  rewardPool?:      string[];
  consequencePool?: string[];
};

export function OutcomeFlow({
  visible, challenge, myName, partnerName, myPhoto, partnerPhoto, currentUserId, colors, coupleStreak, onUpdatePhase, onClose, onReSpinReward, onReSpinConsequence, rewardPool, consequencePool,
}: Props) {
  const insets = useSafeAreaInsets();

  const badgeScale = useRef(new Animated.Value(0)).current;
  const celebFade  = useRef(new Animated.Value(0)).current;
  const stepFade   = useRef(new Animated.Value(1)).current;
  const luckyScale = useRef(new Animated.Value(0)).current;
  const luckyFade  = useRef(new Animated.Value(0)).current;

  const summaryAnims = useRef([0, 1, 2, 3].map(() => ({
    y:  new Animated.Value(28),
    op: new Animated.Value(0),
  }))).current;

  const [localStep,    setLocalStep]    = useState<LocalStep>("complete");
  const [showConfetti, setShowConfetti] = useState(false);
  const [showLuckyBurst, setShowLuckyBurst] = useState(false);

  const [spunReward,  setSpunReward]  = useState<string | null>(null);
  const [finalReward, setFinalReward] = useState<string | null>(null);
  const [spunConsequence, setSpunConsequence] = useState<string | null>(null);
  // True once the consequence wheel has finished landing — flips the SAME
  // consequence_reveal screen from "spin" to "result" (Accept / Re-Spin) in place,
  // instead of navigating to a separate "Consequence Locked In" screen.
  const [consequenceLanded, setConsequenceLanded] = useState(false);

  // ── One-time free re-spin ──────────────────────────────────────────────────
  // When set, the reveal reel auto-spins onto this freshly-drawn value. Local
  // "used" flags hide the button instantly (before the Firestore echo returns);
  // challenge.rewardReSpun / consequenceReSpun keep it consumed across restarts.
  const [reSpinForcedReward,      setReSpinForcedReward]      = useState<string | null>(null);
  const [reSpinForcedConsequence, setReSpinForcedConsequence] = useState<string | null>(null);
  const [localRewardReSpun,       setLocalRewardReSpun]       = useState(false);
  const [localConsequenceReSpun,  setLocalConsequenceReSpun]  = useState(false);
  const [reSpinBusy,              setReSpinBusy]              = useState(false);
  const isRewardReSpinRef      = useRef(false);
  const rewardReSpun      = challenge.rewardReSpun      || localRewardReSpun;
  const consequenceReSpun = challenge.consequenceReSpun || localConsequenceReSpun;

  const prevPhaseRef = useRef<string | null | undefined>(undefined);
  // Serializes the shared celebrationPhase writes so a rapid double-tap can't
  // issue two writes / two results for the same spin.
  const phaseWriteRef = useRef(false);

  // ── Identity resolution ───────────────────────────────────────────────────
  const amICreator = !!currentUserId && challenge.createdBy === currentUserId;
  const isTie      = challenge.winner === "tie";
  const hasId      = !!currentUserId;
  const byWinnerId = hasId && challenge.winnerId != null && challenge.winnerId !== ""
    ? challenge.winnerId === currentUserId : null;
  const byRole     = amICreator ? challenge.winner === "p1" : challenge.winner === "p2";
  const isWinner   = !isTie && (byWinnerId !== null ? byWinnerId : byRole);
  const isLoser    = !isTie && !isWinner;

  const myProgress      = amICreator ? challenge.p1Progress : challenge.p2Progress;
  const partnerProgress = amICreator ? challenge.p2Progress : challenge.p1Progress;

  const winnerName = isTie ? null : (
    challenge.winnerId === currentUserId ? myName :
    challenge.winnerId != null ? partnerName :
    (amICreator && challenge.winner === "p1") || (!amICreator && challenge.winner === "p2")
      ? myName : partnerName
  );
  const loserName  = isTie ? null : (winnerName === myName ? partnerName : myName);
  const winnerPhoto = winnerName === myName ? myPhoto : partnerPhoto;
  const loserPhoto  = loserName  === myName ? myPhoto : partnerPhoto;

  const isMystery           = challenge.revealMode === "mystery" || !challenge.revealMode;
  const currentReward       = challenge.celebrationReward      ?? challenge.reward;
  const currentConsequence  = challenge.celebrationConsequence ?? challenge.consequence;

  // ── Drive localStep from Firestore phase ──────────────────────────────────
  useEffect(() => {
    const phase = challenge.celebrationPhase;
    const prev  = prevPhaseRef.current;

    if (phase === "complete") {
      setLocalStep("summary");
      setShowConfetti(true);
    } else if (phase === "loser_spin") {
      if (isLoser) {
        if (prev === "winner_spin" || prev === null || prev === undefined) {
          setLocalStep("consequence_intro");
        } else if (localStep !== "consequence_reveal") {
          setLocalStep("consequence_reveal");
        }
      } else if (isWinner) {
        setLocalStep("waiting");
      }
    } else if (phase === "winner_spin") {
      if (!isWinner) setLocalStep("waiting");
    }

    prevPhaseRef.current = phase;
  }, [challenge.celebrationPhase]);

  // Auto-advance from consequence_intro → consequence_reveal
  useEffect(() => {
    if (localStep !== "consequence_intro") return;
    const t = setTimeout(() => transitionTo("consequence_reveal"), 2200);
    return () => clearTimeout(t);
  }, [localStep]);

  // Summary card stagger
  useEffect(() => {
    if (localStep !== "summary") return;
    summaryAnims.forEach(a => { a.y.setValue(28); a.op.setValue(0); });
    Animated.stagger(140, summaryAnims.map(a =>
      Animated.parallel([
        Animated.spring(a.y,  { toValue: 0, useNativeDriver: true, damping: 14, stiffness: 180 }),
        Animated.timing(a.op, { toValue: 1, duration: 340, useNativeDriver: true }),
      ])
    )).start();
  }, [localStep]);

  // Entrance
  useEffect(() => {
    if (!visible) { setShowConfetti(false); setShowLuckyBurst(false); return; }
    const phase = challenge.celebrationPhase;
    if (phase === "complete") { setLocalStep("summary"); setShowConfetti(true); }
    else if (phase === "loser_spin") setLocalStep(isLoser ? "consequence_reveal" : "waiting");
    else if (phase === "winner_spin") setLocalStep(isWinner ? "reward_reveal" : "waiting");
    else { setLocalStep("complete"); setShowConfetti(true); }

    badgeScale.setValue(0); celebFade.setValue(0);
    Animated.parallel([
      Animated.spring(badgeScale, { toValue: 1, tension: 120, friction: 8, useNativeDriver: true }),
      Animated.timing(celebFade,  { toValue: 1, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [visible]);

  const transitionTo = (next: LocalStep) => {
    Animated.timing(stepFade, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setLocalStep(next);
      Animated.timing(stepFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    });
  };

  const triggerLuckyAnimation = () => {
    luckyScale.setValue(0); luckyFade.setValue(0); setShowLuckyBurst(true); haptic("medium");
    Animated.parallel([
      Animated.spring(luckyScale, { toValue: 1, tension: 100, friction: 7, useNativeDriver: true }),
      Animated.timing(luckyFade,  { toValue: 1, duration: 500, useNativeDriver: true }),
    ]).start();
    setTimeout(() => haptic("success"), 400);
  };

  const handleStartReveal = async () => {
    if (!isWinner) return;                       // authorization: only the winner spins the reward
    if (phaseWriteRef.current) return;
    phaseWriteRef.current = true;
    try {
      // Don't re-write / overwrite if the shared phase has already advanced.
      if (challenge.celebrationPhase == null) await onUpdatePhase("winner_spin");
    } finally { phaseWriteRef.current = false; }
    transitionTo("reward_reveal");
  };

  const handleRewardLanded = (reward: string) => {
    setSpunReward(reward);
    // A free re-spin is final — never chain into another Lucky Moment / Double
    // or Nothing off the second spin.
    if (isRewardReSpinRef.current || rewardReSpun) {
      setTimeout(() => { setFinalReward(reward); transitionTo("reward_result"); }, 700);
      return;
    }
    const lucky = Math.random() < LUCKY_MOMENT_CHANCE;
    if (lucky) { setTimeout(() => { triggerLuckyAnimation(); transitionTo("lucky_moment"); }, 700); }
    else        { setTimeout(() => { setFinalReward(reward); transitionTo("reward_result"); }, 700); }
  };

  // ── Free re-spin: winner re-rolls their reward one time ────────────────────
  const handleReSpinReward = async () => {
    if (!isWinner || reSpinBusy || rewardReSpun || !onReSpinReward) return;
    if (phaseWriteRef.current) return;
    setReSpinBusy(true);
    phaseWriteRef.current = true;
    try {
      const next = await onReSpinReward();               // fair re-draw, never the current value
      // Consume + commit immediately so it survives a close/reconnect and can't
      // be re-rolled again; phase stays "winner_spin" (the loser keeps waiting).
      await onUpdatePhase("winner_spin", next, undefined, { rewardReSpun: true });
      isRewardReSpinRef.current = true;
      setLocalRewardReSpun(true);
      setSpunReward(next);
      setFinalReward(next);
      setReSpinForcedReward(next);
      haptic("light");
      transitionTo("reward_reveal");                     // reel auto-spins onto `next`
    } catch {
      // Draw/write failed — leave the button available so they can try again.
    } finally {
      phaseWriteRef.current = false;
      setReSpinBusy(false);
    }
  };

  const handleClaimRevealedReward = () => {
    const reward = challenge.reward;
    setSpunReward(reward);
    const lucky = Math.random() < LUCKY_MOMENT_CHANCE;
    if (lucky) { triggerLuckyAnimation(); transitionTo("lucky_moment"); }
    else        { setFinalReward(reward); transitionTo("reward_result"); }
  };

  const handleKeepReward = () => { setShowLuckyBurst(false); setFinalReward(spunReward); transitionTo("reward_result"); };
  const handleAcceptDoN  = () => { setShowLuckyBurst(false); transitionTo("double_or_nothing"); };

  const handleDonLanded = (result: string) => {
    const upgraded = applyDoubleOrNothing(spunReward!, result);
    setTimeout(() => { setFinalReward(upgraded); transitionTo("reward_result"); }, 700);
  };

  // Reward Screen "Continue" — this is when the Firestore phase actually flips,
  // unblocking the loser's device.
  const handleContinueFromReward = async (hadLucky: boolean, donRes: string | null) => {
    if (!isWinner) return;                       // authorization: only the winner writes the reward result
    if (phaseWriteRef.current) return;
    phaseWriteRef.current = true;
    try {
      // Only advance from the winner_spin stage — never overwrite a reward that
      // has already been committed to the shared doc.
      if (challenge.celebrationPhase == null || challenge.celebrationPhase === "winner_spin") {
        await onUpdatePhase("loser_spin", finalReward ?? challenge.reward, undefined, {
          luckyMomentTriggered: hadLucky,
          luckyMomentRarity:    hadLucky ? "lucky" : undefined,
          doubleOrNothingResult: donRes ?? undefined,
        });
      }
    } finally { phaseWriteRef.current = false; }
    transitionTo("waiting");
  };

  const handleConsequenceLanded = (consequence: string) => {
    // The wheel finished — reveal the result actions on the SAME screen. This is
    // the ONE selected value used for display, save, and any re-spin replacement.
    setSpunConsequence(consequence);
    setConsequenceLanded(true);
  };

  // ── Free re-spin: loser re-rolls their consequence one time ────────────────
  const handleReSpinConsequence = async () => {
    if (!isLoser || reSpinBusy || consequenceReSpun || !onReSpinConsequence) return;
    if (phaseWriteRef.current) return;
    setReSpinBusy(true);
    phaseWriteRef.current = true;
    try {
      const next = await onReSpinConsequence();          // fair re-draw, never the current value
      // Consume + commit immediately (phase stays "loser_spin"); the winner sees
      // the final consequence once this partner accepts and the phase completes.
      await onUpdatePhase("loser_spin", undefined, next, { consequenceReSpun: true });
      setLocalConsequenceReSpun(true);
      setConsequenceLanded(false);                       // hide result actions while the reel re-spins
      setSpunConsequence(next);
      setReSpinForcedConsequence(next);
      haptic("light");
      transitionTo("consequence_reveal");                // reel auto-spins onto `next`, lands → actions reappear
    } catch {
      // Draw/write failed — leave the button available so they can try again.
    } finally {
      phaseWriteRef.current = false;
      setReSpinBusy(false);
    }
  };

  // Non-mystery "Discover My Outcome" — reveal the fixed consequence in place.
  const handleAcceptConsequence = () => {
    setSpunConsequence(challenge.consequence);
    setConsequenceLanded(true);
  };

  const handleContinueFromConsequence = async () => {
    if (!isLoser) return;                        // authorization: only the loser writes the consequence result
    if (phaseWriteRef.current) return;
    phaseWriteRef.current = true;
    try {
      // Reject additional spins once the shared result is finalized.
      if (challenge.celebrationPhase !== "complete") {
        await onUpdatePhase("complete", undefined, spunConsequence ?? challenge.consequence);
      }
    } finally { phaseWriteRef.current = false; }
    transitionTo("summary");
  };

  // Visible wheel slices: the couple's enabled options when provided, else the
  // built-in flavor lists. De-duped so no option shows twice on the wheel.
  const rewardSlices      = rewardPool && rewardPool.length      ? Array.from(new Set(rewardPool))      : REWARD_WHEEL_ITEMS;
  const consequenceSlices = consequencePool && consequencePool.length ? Array.from(new Set(consequencePool)) : CONSEQUENCE_WHEEL_ITEMS;

  const rewardItems = isMystery
    ? (challenge.reward ? [challenge.reward, ...rewardSlices.filter(r => r !== challenge.reward).slice(0, 7)] : rewardSlices)
    : rewardSlices;

  const consequenceItems = isMystery
    ? (challenge.consequence ? [challenge.consequence, ...consequenceSlices.filter(c => c !== challenge.consequence).slice(0, 7)] : consequenceSlices)
    : consequenceSlices;

  const isRewardPhase      = challenge.celebrationPhase === "winner_spin";
  const isConsequencePhase = challenge.celebrationPhase === "loser_spin";
  const confettiPalette    = [colors.primary, colors.accent, colors.purple, colors.gold];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => onClose()}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>

        {localStep === "complete"            && showConfetti && <ConfettiOverlay active palette={confettiPalette} />}
        {localStep === "summary"                              && <ConfettiOverlay active palette={confettiPalette} />}
        {localStep === "consequence_intro"                    && <ConfettiOverlay active palette={[STATUS_COLORS.complete.text, colors.gold]} />}
        {localStep === "lucky_moment"                         && <ConfettiOverlay active palette={[colors.gold, colors.primary]} />}

        {/* Close */}
        <View style={{ position: "absolute", top: insets.top + 14, right: 20, zIndex: 10 }}>
          <Pressable onPress={() => onClose()} style={[styles.closeBtn, { backgroundColor: colors.card }]}>
            <Ionicons name="close" size={18} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <Animated.View style={{ flex: 1, opacity: stepFade }}>

          {/* ── Challenge Complete Screen ────────────────────────────────────── */}
          {localStep === "complete" && (
            <ScrollView
              contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 32 }]}
              showsVerticalScrollIndicator={false}
            >
              <Animated.View style={{ transform: [{ scale: badgeScale }] }}>
                {!isTie && winnerName ? (
                  // Outer view carries the glow (shadow is clipped by overflow:
                  // hidden, so it can't live on the same view that crops the
                  // avatar to a circle) — inner view does the actual clipping.
                  <View style={{
                    borderRadius: 42,
                    shadowColor: colors.gold, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.7, shadowRadius: 16, elevation: 12,
                  }}>
                    <View style={{ width: 84, height: 84, borderRadius: 42, overflow: "hidden", borderWidth: 2, borderColor: colors.gold + "60" }}>
                      <Avatar uri={winnerPhoto} name={winnerName} textSize={30} textColor="#fff" />
                    </View>
                  </View>
                ) : (
                  <LinearGradient colors={[colors.primary, colors.purple]} style={styles.tieBadge}>
                    <Ionicons name="people" size={34} color="#fff" />
                  </LinearGradient>
                )}
              </Animated.View>

              <Animated.View style={{ opacity: celebFade, alignItems: "center", gap: 8 }}>
                <Text style={[styles.championTitle, { color: colors.foreground }]}>{isTie ? "Challenge Tied!" : "Challenge Complete!"}</Text>
                <Text style={[styles.challengeSubtitle, { color: colors.mutedForeground }]}>{challenge.title}</Text>
                {!isTie && winnerName && (
                  <View style={[styles.winnerPill, { backgroundColor: colors.gold + "18" }]}>
                    <Ionicons name="trophy" size={13} color={colors.gold} />
                    <Text style={[styles.winnerPillText, { color: colors.gold }]}>{winnerName} wins</Text>
                  </View>
                )}
              </Animated.View>

              <Animated.View style={{ opacity: celebFade, width: "100%" }}>
                <ScoreRow
                  myName={myName} partnerName={partnerName}
                  myProg={myProgress} partnerProg={partnerProgress}
                  total={challenge.total}
                  colors={colors} active={celebFade === celebFade}
                />
              </Animated.View>

              <Animated.View style={{ opacity: celebFade, width: "100%", flexDirection: "row", gap: 8 }}>
                {coupleStreak !== undefined && (
                  <View style={[styles.metaChip, { backgroundColor: colors.gold + "18" }]}>
                    <Ionicons name="flame" size={12} color={colors.gold} />
                    <Text style={[styles.metaChipText, { color: colors.gold }]}>{coupleStreak} day streak</Text>
                  </View>
                )}
              </Animated.View>

              {isMystery && !isTie && (
                <Animated.View style={{ opacity: celebFade, width: "100%" }}>
                  <View style={[styles.mysteryTeaser, { backgroundColor: colors.purple + "0F", borderColor: colors.purple + "30" }]}>
                    <Ionicons name="help-circle-outline" size={17} color={colors.purple} />
                    <Text style={[styles.mysteryTeaserText, { color: colors.mutedForeground }]}>
                      The reward and consequence stay a mystery until both outcomes are revealed.
                    </Text>
                  </View>
                </Animated.View>
              )}

              <Animated.View style={{ opacity: celebFade, width: "100%", gap: 12 }}>
                {isTie ? (
                  <Pressable style={{ borderRadius: D.radius.xl, overflow: "hidden" }} onPress={() => { haptic("light"); onClose("Celebrated Together"); }}>
                    <LinearGradient colors={[colors.primary, colors.accent]} style={styles.ctaGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                      <Text style={styles.ctaText}>Celebrate Together</Text>
                    </LinearGradient>
                  </Pressable>
                ) : isWinner ? (
                  <Pressable style={{ borderRadius: D.radius.xl, overflow: "hidden" }} onPress={() => { haptic("light"); handleStartReveal(); }}>
                    <LinearGradient colors={[colors.primary, colors.purple]} style={[styles.ctaGrad, { gap: 6 }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                      <Text style={styles.ctaText}>Discover My Outcome</Text>
                      <Text style={[styles.ctaSub, { color: "rgba(255,255,255,0.75)" }]}>{winnerName} reveals first</Text>
                    </LinearGradient>
                  </Pressable>
                ) : (
                  <>
                    <OutcomeStatusCard kind="reward"      name={winnerName ?? partnerName} photo={winnerPhoto} spinning={false} colors={colors} />
                    <OutcomeStatusCard kind="consequence" name={loserName  ?? myName}      photo={loserPhoto}  spinning={false} locked colors={colors} />
                  </>
                )}
              </Animated.View>
            </ScrollView>
          )}

          {/* ── Outcome Reveal: Reward ───────────────────────────────────────── */}
          {localStep === "reward_reveal" && (
            <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
              <IconBadge icon="gift-outline" color={STATUS_COLORS.complete.text} size={60} />
              <View style={{ alignItems: "center", gap: 6 }}>
                <Text style={[styles.stepTitle, { color: colors.foreground }]}>Your Reward</Text>
                <Text style={[styles.stepSub, { color: colors.mutedForeground }]}>
                  {isMystery ? "Reveal to see what you've earned" : "Here's your reward"}
                </Text>
              </View>

              {isMystery ? (
                <OutcomeReel items={rewardItems} forceItem={(reSpinForcedReward ?? currentReward) || undefined} autoSpin={reSpinForcedReward != null} onResult={handleRewardLanded} accentColor={STATUS_COLORS.complete.text} kind="reward" colors={colors} />
              ) : (
                <View style={{ alignItems: "center", gap: 20 }}>
                  <View style={[reel.landedBox, { borderColor: STATUS_COLORS.complete.text + "55", backgroundColor: STATUS_COLORS.complete.text + "12" }]}>
                    <IconBadge icon={getOutcomeIcon(challenge.reward, "reward")} color={STATUS_COLORS.complete.text} size={56} />
                    <Text style={[reel.landedText, { color: colors.foreground }]}>{cleanOutcomeLabel(challenge.reward)}</Text>
                  </View>
                  <Pressable style={{ borderRadius: D.radius.xl, overflow: "hidden" }} onPress={() => { haptic("light"); handleClaimRevealedReward(); }}>
                    <LinearGradient colors={[STATUS_COLORS.complete.text, "#16A34A"]} style={reel.revealBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                      <Ionicons name="sparkles" size={19} color="#fff" />
                      <Text style={reel.revealBtnText}>Discover My Outcome</Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              )}
            </ScrollView>
          )}

          {/* ── Lucky Moment ─────────────────────────────────────────────────── */}
          {localStep === "lucky_moment" && (
            <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 50, paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
              <Animated.View style={{ transform: [{ scale: luckyScale }], opacity: luckyFade }}>
                <IconBadge icon="star" color={colors.gold} size={84} />
              </Animated.View>
              <Animated.View style={{ opacity: luckyFade, alignItems: "center", gap: 10 }}>
                <View style={[styles.luckyBadge, { backgroundColor: colors.gold + "18", borderColor: colors.gold + "55" }]}>
                  <Text style={[styles.luckyBadgeText, { color: colors.gold }]}>LUCKY MOMENT</Text>
                </View>
                <Text style={[styles.luckyTitle, { color: colors.foreground }]}>Today luck is{"\n"}on your side!</Text>
                <Text style={[styles.luckySub, { color: colors.mutedForeground }]}>You unlocked a{"\n"}Double or Nothing opportunity.</Text>
              </Animated.View>
              <Animated.View style={{ opacity: luckyFade, width: "100%", gap: 12 }}>
                <Pressable style={{ borderRadius: D.radius.xl, overflow: "hidden" }} onPress={() => { haptic("light"); handleAcceptDoN(); }}>
                  <LinearGradient colors={[colors.purple, colors.secondary]} style={[styles.ctaGrad, { gap: 5 }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    <Text style={styles.ctaText}>Double or Nothing</Text>
                    <Text style={[styles.ctaSub, { color: "rgba(255,255,255,0.75)" }]}>Risk it for something even better</Text>
                  </LinearGradient>
                </Pressable>
                <Pressable style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.card }]} onPress={() => { haptic("light"); handleKeepReward(); }}>
                  <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>Keep My Reward</Text>
                  <Text style={[styles.secondaryBtnSub, { color: colors.mutedForeground }]}>{cleanOutcomeLabel(spunReward ?? challenge.reward)}</Text>
                </Pressable>
              </Animated.View>
            </ScrollView>
          )}

          {/* ── Double or Nothing ────────────────────────────────────────────── */}
          {localStep === "double_or_nothing" && (
            <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
              <IconBadge icon="dice-outline" color={colors.purple} size={60} />
              <View style={{ alignItems: "center", gap: 6 }}>
                <Text style={[styles.stepTitle, { color: colors.foreground }]}>Double or Nothing</Text>
                <Text style={[styles.stepSub, { color: colors.mutedForeground }]}>Feeling lucky? Risk your reward for something even better.</Text>
              </View>
              <View style={[styles.donInfoBox, { backgroundColor: colors.purple + "0F", borderColor: colors.purple + "35" }]}>
                <Text style={[styles.donInfoLabel, { color: colors.purple }]}>Current Reward at Stake</Text>
                <Text style={[styles.donInfoValue, { color: colors.foreground }]}>{cleanOutcomeLabel(spunReward ?? challenge.reward)}</Text>
              </View>
              <OutcomeReel items={DON_WHEEL_ITEMS} onResult={handleDonLanded} accentColor={colors.purple} kind="reward" colors={colors} />
              <Text style={[styles.footnote, { color: colors.mutedForeground }]}>The loser is never affected by this spin.</Text>
            </ScrollView>
          )}

          {/* ── Reward Screen ────────────────────────────────────────────────── */}
          {localStep === "reward_result" && (
            <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
              <Text style={[styles.stepTitle, { color: colors.foreground }]}>Reward Locked In</Text>
              <OutcomeResultCard
                kind="reward"
                label={finalReward ?? challenge.reward}
                assignedName={winnerName ?? myName}
                streak={coupleStreak}
                colors={colors}
              />
              <View style={{ width: "100%", gap: 12 }}>
                <Pressable
                  style={{ borderRadius: D.radius.xl, overflow: "hidden", width: "100%" }}
                  onPress={() => { haptic("light"); handleContinueFromReward(challenge.luckyMomentTriggered ?? false, challenge.doubleOrNothingResult ?? null); }}
                >
                  <LinearGradient colors={[colors.primary, colors.accent]} style={styles.ctaGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    <Text style={styles.ctaText}>Accept Result</Text>
                  </LinearGradient>
                </Pressable>

                {isMystery && isWinner && !!onReSpinReward && !rewardReSpun && (
                  <Pressable
                    style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.card, opacity: reSpinBusy ? 0.6 : 1 }]}
                    onPress={() => { haptic("light"); handleReSpinReward(); }}
                    disabled={reSpinBusy}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Ionicons name="refresh" size={16} color={colors.foreground} />
                      <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>Use Free Re-Spin</Text>
                    </View>
                    <Text style={[styles.secondaryBtnSub, { color: colors.mutedForeground }]}>One free second chance</Text>
                  </Pressable>
                )}

                {isMystery && isWinner && rewardReSpun && (
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                    <Ionicons name="lock-closed" size={12} color={colors.mutedForeground} />
                    <Text style={[styles.footnote, { color: colors.mutedForeground }]}>Final spin — no more re-spins available.</Text>
                  </View>
                )}
              </View>
            </ScrollView>
          )}

          {/* ── Waiting ──────────────────────────────────────────────────────── */}
          {localStep === "waiting" && (
            <ScrollView
              contentContainerStyle={[styles.waitingScroll, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 32 }]}
              showsVerticalScrollIndicator={false}
            >
              <View style={{ alignItems: "center", gap: 10 }}>
                <View style={{ width: 72, height: 72, borderRadius: 36, overflow: "hidden", borderWidth: 2, borderColor: colors.border }}>
                  <Avatar uri={isWinner ? loserPhoto : winnerPhoto} name={(isWinner ? loserName : winnerName) ?? partnerName} textSize={26} textColor="#fff" />
                </View>
                <Text style={[styles.waitingHeader, { color: colors.foreground }]}>
                  {isWinner ? `${loserName} is revealing the outcome...` : `${winnerName} is revealing the outcome...`}
                </Text>
                <Text style={[styles.waitingHeaderSub, { color: colors.mutedForeground }]}>{challenge.title}</Text>
                <SlimProgressBar color={colors.primary} />
              </View>

              <ScoreRow
                myName={myName} partnerName={partnerName}
                myProg={myProgress} partnerProg={partnerProgress}
                total={challenge.total}
                colors={colors} active
              />

              <View style={[styles.sectionDivider, { backgroundColor: colors.border }]} />

              {isWinner && isConsequencePhase && (
                <OutcomeLockedCard kind="reward" label={finalReward || currentReward || "Reward"} name={winnerName ?? myName} colors={colors} />
              )}
              {isLoser && isRewardPhase && (
                <OutcomeStatusCard kind="reward" name={winnerName ?? partnerName} photo={winnerPhoto} spinning colors={colors} />
              )}

              <Text style={[styles.sealedNote, { color: colors.mutedForeground }]}>
                Results reveal on both phones once every outcome is in.
              </Text>
            </ScrollView>
          )}

          {/* ── Consequence intro (brief transition beat) ────────────────────── */}
          {localStep === "consequence_intro" && (
            <View style={[styles.scrollContent, { flex: 1, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 32 }]}>
              <IconBadge icon="checkmark-circle-outline" color={STATUS_COLORS.complete.text} size={60} />
              <View style={{ alignItems: "center", gap: 6 }}>
                <Text style={[styles.stepTitle, { color: colors.foreground }]}>Reward Locked In!</Text>
                <Text style={[styles.stepSub, { color: colors.mutedForeground }]}>Now it's your turn...</Text>
              </View>
              <OutcomeLockedCard kind="reward" label={currentReward || "Reward"} name={winnerName ?? partnerName} colors={colors} />
              <SlimProgressBar color={STATUS_COLORS.warning.text} />
            </View>
          )}

          {/* ── Outcome Reveal: Consequence ───────────────────────────────────── */}
          {localStep === "consequence_reveal" && (
            <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
              {currentReward && (
                <View style={[styles.miniLockedBanner, { backgroundColor: STATUS_COLORS.complete.text + "12", borderColor: STATUS_COLORS.complete.text + "35" }]}>
                  <Ionicons name="checkmark-circle" size={14} color={STATUS_COLORS.complete.text} />
                  <Text style={[styles.miniLockedText, { color: colors.foreground }]}>{winnerName}'s reward: {cleanOutcomeLabel(currentReward)}</Text>
                </View>
              )}

              <IconBadge icon="flash-outline" color={STATUS_COLORS.warning.text} size={60} />
              <View style={{ alignItems: "center", gap: 6 }}>
                <Text style={[styles.stepTitle, { color: colors.foreground }]}>Your Consequence</Text>
                <Text style={[styles.stepSub, { color: colors.mutedForeground }]}>
                  {isLoser
                    ? (isMystery ? "Reveal to see what's next" : "Here's your consequence")
                    : `Waiting for ${loserName} to reveal...`}
                </Text>
              </View>

              {isLoser ? (
                <View style={{ width: "100%", alignItems: "center", gap: 20 }}>
                  {isMystery ? (
                    <OutcomeReel items={consequenceItems} forceItem={(reSpinForcedConsequence ?? currentConsequence) || undefined} autoSpin={reSpinForcedConsequence != null} onResult={handleConsequenceLanded} accentColor={STATUS_COLORS.warning.text} kind="consequence" colors={colors} />
                  ) : (
                    <View style={[reel.landedBox, { borderColor: STATUS_COLORS.warning.text + "55", backgroundColor: STATUS_COLORS.warning.text + "12" }]}>
                      <IconBadge icon={getOutcomeIcon(challenge.consequence, "consequence")} color={STATUS_COLORS.warning.text} size={56} />
                      <Text style={[reel.landedText, { color: colors.foreground }]}>{cleanOutcomeLabel(challenge.consequence)}</Text>
                    </View>
                  )}

                  {/* Non-mystery reveal — only until the outcome is shown. */}
                  {!isMystery && !consequenceLanded && (
                    <Pressable style={{ borderRadius: D.radius.xl, overflow: "hidden" }} onPress={() => { haptic("light"); handleAcceptConsequence(); }}>
                      <LinearGradient colors={[STATUS_COLORS.warning.text, "#DC2626"]} style={reel.revealBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                        <Ionicons name="sparkles" size={19} color="#fff" />
                        <Text style={reel.revealBtnText}>Discover My Outcome</Text>
                      </LinearGradient>
                    </Pressable>
                  )}

                  {/* ── Result actions ── appear on THIS SAME screen once the wheel
                      lands (no separate "Consequence Locked In" page). ── */}
                  {consequenceLanded && (
                    <View style={{ width: "100%", gap: 12 }}>
                      <Text style={[styles.stepSub, { color: colors.mutedForeground, textAlign: "center" }]}>{`${loserName ?? myName}'s consequence`}</Text>
                      <Pressable style={{ borderRadius: D.radius.xl, overflow: "hidden", width: "100%", opacity: reSpinBusy ? 0.6 : 1 }} onPress={() => { haptic("light"); handleContinueFromConsequence(); }} disabled={reSpinBusy}>
                        <LinearGradient colors={[colors.primary, colors.accent]} style={styles.ctaGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                          <Text style={styles.ctaText}>Accept Result</Text>
                        </LinearGradient>
                      </Pressable>

                      {isMystery && !!onReSpinConsequence && !consequenceReSpun && (
                        <Pressable
                          style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.card, opacity: reSpinBusy ? 0.6 : 1 }]}
                          onPress={() => { haptic("light"); handleReSpinConsequence(); }}
                          disabled={reSpinBusy}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <Ionicons name="refresh" size={16} color={colors.foreground} />
                            <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>Use Free Re-Spin</Text>
                          </View>
                          <Text style={[styles.secondaryBtnSub, { color: colors.mutedForeground }]}>One free second chance</Text>
                        </Pressable>
                      )}

                      {isMystery && consequenceReSpun && (
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                          <Ionicons name="lock-closed" size={12} color={colors.mutedForeground} />
                          <Text style={[styles.footnote, { color: colors.mutedForeground }]}>Final spin — no more re-spins available.</Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              ) : (
                <OutcomeStatusCard kind="consequence" name={loserName ?? partnerName} photo={loserPhoto} spinning colors={colors} />
              )}
            </ScrollView>
          )}

          {/* ── Final Summary ────────────────────────────────────────────────── */}
          {localStep === "summary" && (
            <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 50, paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
              <View style={{ alignItems: "center", gap: 8 }}>
                <Text style={[styles.summaryTitle, { color: colors.foreground }]}>Challenge Summary</Text>
                <Text style={[styles.challengeSubtitle, { color: colors.mutedForeground }]}>{challenge.title}</Text>
              </View>

              <Animated.View style={{ width: "100%", opacity: summaryAnims[0].op, transform: [{ translateY: summaryAnims[0].y }] }}>
                <View style={[styles.summaryWinnerRow, { backgroundColor: colors.gold + "14", borderColor: colors.gold + "35" }]}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, overflow: "hidden" }}>
                    <Avatar uri={winnerPhoto} name={winnerName ?? "?"} textSize={16} textColor="#fff" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.summaryWinnerLabel, { color: colors.gold }]}>Winner</Text>
                    <Text style={[styles.summaryWinnerName, { color: colors.foreground }]}>{winnerName ?? "It's a tie"}</Text>
                  </View>
                  <Text style={[styles.summaryScore, { color: colors.foreground }]}>{myProgress}–{partnerProgress}</Text>
                </View>
              </Animated.View>

              <Animated.View style={{ width: "100%", opacity: summaryAnims[1].op, transform: [{ translateY: summaryAnims[1].y }] }}>
                <OutcomeResultCard kind="reward" label={currentReward} assignedName={winnerName ?? myName} streak={coupleStreak} colors={colors} />
              </Animated.View>

              {loserName && (
                <Animated.View style={{ width: "100%", opacity: summaryAnims[2].op, transform: [{ translateY: summaryAnims[2].y }] }}>
                  <OutcomeResultCard kind="consequence" label={currentConsequence} assignedName={loserName} colors={colors} showChips={false} />
                </Animated.View>
              )}

              <Animated.View style={{ width: "100%", opacity: summaryAnims[3].op, transform: [{ translateY: summaryAnims[3].y }] }}>
                <Text style={[styles.completedAt, { color: colors.mutedForeground }]}>
                  {challenge.doubleOrNothingResult ? `Double or Nothing: ${challenge.doubleOrNothingResult} · ` : ""}
                  Completed {formatCompletedAt(challenge.completedAt)}
                </Text>
              </Animated.View>

              <Animated.View style={{ width: "100%", opacity: summaryAnims[3].op }}>
                <Pressable style={{ borderRadius: D.radius.xl, overflow: "hidden" }} onPress={() => { haptic("light"); onClose(winnerName ? `${winnerName} won — ${currentReward}` : "Completed together"); }}>
                  <LinearGradient colors={[colors.primary, colors.accent]} style={[styles.ctaGrad, { gap: 5 }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    <Text style={styles.ctaText}>Done</Text>
                  </LinearGradient>
                </Pressable>
              </Animated.View>
            </ScrollView>
          )}

        </Animated.View>
      </View>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },

  scrollContent: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 18 },
  waitingScroll: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 16 },

  tieBadge:          { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center" },
  championTitle:     { fontSize: 30, fontWeight: "900", textAlign: "center", letterSpacing: -0.6 },
  challengeSubtitle: { fontSize: 13, textAlign: "center", letterSpacing: 0.1 },
  winnerPill:        { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: D.radius.full, paddingHorizontal: 12, paddingVertical: 6 },
  winnerPillText:    { fontSize: 13, fontWeight: "800" },
  metaChip:          { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: D.radius.full, paddingHorizontal: 12, paddingVertical: 7 },
  metaChipText:      { fontSize: 12, fontWeight: "800" },
  mysteryTeaser:     { borderRadius: D.radius.lg, padding: 16, borderWidth: 1, width: "100%", flexDirection: "row", alignItems: "flex-start", gap: 10 },
  mysteryTeaserText: { flex: 1, fontSize: 13, lineHeight: 20 },

  waitingHeader:    { fontSize: 19, fontWeight: "900", textAlign: "center", letterSpacing: -0.4 },
  waitingHeaderSub: { fontSize: 12, textAlign: "center" },
  sectionDivider:   { width: "100%", height: 1, opacity: 0.4 },
  sealedNote:       { fontSize: 11, textAlign: "center", lineHeight: 17, marginTop: 4 },

  miniLockedBanner: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 7, borderRadius: D.radius.full, borderWidth: 1 },
  miniLockedText:   { fontSize: 12, fontWeight: "600", flex: 1 },

  ctaGrad: { paddingVertical: 19, alignItems: "center" },
  ctaText: { fontSize: 17, fontWeight: "900", color: "#fff" },
  ctaSub:  { fontSize: 12, fontWeight: "600" },

  stepTitle: { fontSize: 24, fontWeight: "900", textAlign: "center", letterSpacing: -0.4 },
  stepSub:   { fontSize: 14, textAlign: "center", lineHeight: 21 },

  donInfoBox:   { borderRadius: D.radius.lg, padding: 16, borderWidth: 1, width: "100%", alignItems: "center", gap: 4 },
  donInfoLabel: { fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 4 },
  donInfoValue: { fontSize: 16, fontWeight: "800", textAlign: "center" },
  footnote:     { fontSize: 11, textAlign: "center" },

  luckyBadge:       { paddingHorizontal: 18, paddingVertical: 8, borderRadius: D.radius.full, borderWidth: 1.5 },
  luckyBadgeText:   { fontSize: 12, fontWeight: "900", letterSpacing: 1.4, textTransform: "uppercase" },
  luckyTitle:       { fontSize: 28, fontWeight: "900", textAlign: "center", letterSpacing: -0.5, lineHeight: 34 },
  luckySub:         { fontSize: 15, textAlign: "center", lineHeight: 22 },
  secondaryBtn:     { width: "100%", alignItems: "center", paddingVertical: 16, borderRadius: D.radius.xl, borderWidth: 1.5 },
  secondaryBtnText: { fontSize: 16, fontWeight: "700" },
  secondaryBtnSub:  { fontSize: 11, marginTop: 2 },

  summaryTitle:      { fontSize: 28, fontWeight: "900", textAlign: "center", letterSpacing: -0.7 },
  summaryWinnerRow:  { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: D.radius.lg, padding: 14, borderWidth: 1, width: "100%" },
  summaryWinnerLabel:{ fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.9 },
  summaryWinnerName: { fontSize: 17, fontWeight: "900", marginTop: 2 },
  summaryScore:      { fontSize: 15, fontWeight: "800" },
  completedAt:       { fontSize: 11, textAlign: "center" },
});

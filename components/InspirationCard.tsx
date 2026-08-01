import React, { useEffect, useRef, useState } from "react";
import {
  Animated, Pressable, Text, View, StyleSheet, Modal,
  ScrollView, TouchableOpacity, Share,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTheme }       from "../context/ThemeContext";
import { useInspiration } from "../context/InspirationContext";
import { useSavedInspirations } from "../context/SavedInspirationsContext";
import { DailyRefreshCountdown } from "./DailyRefreshCountdown";
import { InspirationItem } from "../constants/InspirationContent";
import { getCategoryTheme, CATEGORY_CONFIG } from "../constants/inspirationCategories";
import { InspirationBackdrop } from "./InspirationBackdrop";
import { useReducedMotion } from "../lib/useReducedMotion";

const triggerHaptic = () => {
  try {
    const H = require("expo-haptics");
    H.impactAsync(H.ImpactFeedbackStyle.Light).catch(() => {});
  } catch {}
};

// The card height is now DYNAMIC: it measures both flip faces and grows to fit
// the FULL text (never truncated). MIN_CARD_H keeps very short inspirations from
// looking cramped; CARD_HEIGHT is only the loading-skeleton placeholder size.
const MIN_CARD_H  = 208;
const CARD_HEIGHT = 240;

// Safety net (Requirement #3): the curated library is short, but if unusually
// long content ever arrives, keep the card from becoming excessively tall by
// trimming to whole sentences within a word budget — WITHOUT ever adding an
// ellipsis or cutting mid-word.
function capWords(text: string, maxWords = 180): string {
  if (!text) return text;
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text;
  const clipped = words.slice(0, maxWords).join(" ");
  const lastStop = Math.max(clipped.lastIndexOf("."), clipped.lastIndexOf("!"), clipped.lastIndexOf("?"));
  return lastStop > 40 ? clipped.slice(0, lastStop + 1) : clipped;
}

// The card surface is theme-aware (see the homeCard* tokens in
// constants/semanticTokens.ts):
//   • DARK  — the fixed premium charcoal card the app has always used
//     (#1B1D22 + white / soft-gray text), unchanged.
//   • LIGHT — a warm pale-neutral elevated surface with charcoal text, a
//     thin low-contrast border and a soft diffused shadow, so it reads as a
//     lifted card on the cream page instead of a heavy black block.
// Either way the category never recolors the whole card — it only colors the
// small accents (chip, icon, quote marks, refresh button). The primary /
// secondary / muted text colors are pulled from the theme in the component
// below via useTheme() so both themes stay accessible.
const GLASS_SHEEN      = "rgba(255,255,255,0.14)"; // top-edge highlight faking a glass sheen on the chip/button

// Occupies the exact same footprint as the real card (fixed height, same
// radius/margins) so nothing jumps into place once content is ready — just
// a soft pulse standing in for the chip/quote/reference lines.
function InspirationCardSkeleton() {
  const { colors, darkMode } = useTheme();
  const pulse = useRef(new Animated.Value(0.4)).current;

  // Pulse blocks + border read against whichever surface the real card will
  // use — white-on-charcoal in dark, charcoal-on-light in light — so the
  // skeleton never flashes a dark placeholder before a light card loads.
  const cardBg  = colors.homeCardNeutralBg;
  const border  = darkMode ? "rgba(255,255,255,0.08)" : colors.homeCardBorderSoft;
  const block   = (a: number) => darkMode ? `rgba(255,255,255,${a})` : colors.foreground + Math.round(a * 255).toString(16).padStart(2, "0");

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[styles.homeSectionHeading, { color: colors.mutedForeground }]} accessibilityRole="header">
        TODAY'S INSPIRATION
      </Text>
      <View style={[styles.side, { position: "relative", height: CARD_HEIGHT, backgroundColor: cardBg, borderColor: border }]}>
        <View style={{ flex: 1, padding: 18, justifyContent: "space-between" }}>
          <View>
            <Animated.View style={{ opacity: pulse, width: 92, height: 20, borderRadius: 20, backgroundColor: block(0.12), marginBottom: 16 }} />
            <Animated.View style={{ opacity: pulse, width: "70%", height: 10, borderRadius: 5, backgroundColor: block(0.08), marginBottom: 12 }} />
            <Animated.View style={{ opacity: pulse, width: "90%", height: 14, borderRadius: 6, backgroundColor: block(0.1), marginBottom: 8 }} />
            <Animated.View style={{ opacity: pulse, width: "60%", height: 14, borderRadius: 6, backgroundColor: block(0.1) }} />
          </View>
          <Animated.View style={{ opacity: pulse, width: 110, height: 10, borderRadius: 5, backgroundColor: block(0.08) }} />
        </View>
      </View>
    </View>
  );
}

export default function InspirationCard() {
  const { colors, darkMode } = useTheme();
  const reducedMotion = useReducedMotion();

  // Fixed Us+ brand accent for the front-face accents (quote mark, refresh) — the
  // card no longer takes a per-category color, so accents stay on-brand pink.
  const BRAND_ACCENT = colors.accent;

  // Theme-aware card palette (see homeCard* tokens in semanticTokens.ts).
  // Dark reproduces the previous fixed charcoal card exactly; light gives an
  // elevated pale-neutral surface with charcoal text.
  const CARD_BG        = colors.homeCardNeutralBg;
  const TEXT_PRIMARY   = colors.homeCardText;          // main quote / question
  const TEXT_SECONDARY = colors.homeCardTextSecondary; // category label, attribution, timer
  const TEXT_MUTED     = colors.homeCardTextMuted;     // lowest-priority hint text

  const {
    item, loading,
    save, shareWithPartner, markAsRead,
    canManualRefresh, manualRefresh,
  } = useInspiration();
  const { saveItem, isAlreadySaved } = useSavedInspirations();

  // ── Flip animation ────────────────────────────────────────────────────────
  const flipAnim  = useRef(new Animated.Value(0)).current;
  const [flipped, setFlipped] = useState(false);

  // Dynamic card height — measured from each flip face's natural content height,
  // so the card grows to show the FULL inspiration with no truncation. Both faces
  // share the taller height so the flip stays clean.
  const [frontH, setFrontH] = useState(0);
  const [backH, setBackH]   = useState(0);
  const cardH = Math.max(frontH, backH, MIN_CARD_H);

  const frontRotate = flipAnim.interpolate({
    inputRange:  [0, 180],
    outputRange: ["0deg", "180deg"],
  });
  const backRotate = flipAnim.interpolate({
    inputRange:  [0, 180],
    outputRange: ["180deg", "360deg"],
  });

  const toggleFlip = () => {
    triggerHaptic();
    const toValue = flipped ? 0 : 180;
    Animated.timing(flipAnim, {
      toValue,
      duration: 320,
      useNativeDriver: true,
    }).start(() => setFlipped(f => !f));
    if (!flipped) markAsRead();
  };

  // ── Content transition: old content fades out, then the new content fades
  // + slides in with a subtle haptic — mirrors what happens when today's
  // content first loads, when it rotates at midnight, and when the user taps
  // manual refresh. `renderItem` intentionally lags one step behind `item`
  // (the context's live value) so the fade-out phase still shows the OLD
  // content even though the context has already moved on to the new one.
  // The card's own surface no longer changes color between categories, so
  // there's nothing to crossfade there — only the content and its accents.
  const [renderItem, setRenderItem] = useState<InspirationItem | null>(null);
  const contentFade  = useRef(new Animated.Value(0)).current;
  const contentSlide = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    if (loading || !item) return;

    if (!renderItem) {
      // First paint — nothing to fade out, just ease the card in.
      setRenderItem(item);
      contentSlide.setValue(0);
      Animated.timing(contentFade, { toValue: 1, duration: 400, delay: 60, useNativeDriver: true }).start();
      return;
    }

    if (item.content === renderItem.content) return; // unrelated update (reaction/read/save) — no transition

    triggerHaptic();

    Animated.timing(contentFade, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setRenderItem(item);
      contentSlide.setValue(6);
      Animated.parallel([
        Animated.timing(contentFade,  { toValue: 1, duration: 280, useNativeDriver: true }),
        Animated.timing(contentSlide, { toValue: 0, duration: 280, useNativeDriver: true }),
      ]).start();
    });
  }, [loading, item?.content]);

  // ── Bottom sheet (long-press) ──────────────────────────────────────────────
  const [sheetVisible, setSheetVisible]   = useState(false);
  const [passageVisible, setPassageVisible] = useState(false);
  const sheetSlide = useRef(new Animated.Value(300)).current;

  // ── Save / refresh toast ───────────────────────────────────────────────────
  const [toastType,    setToastType]    = useState<"saved" | "already" | "refreshed" | "refresh_used">("saved");
  const [toastVisible, setToastVisible] = useState(false);
  const toastAnim = useRef(new Animated.Value(0)).current;

  const showToast = (type: "saved" | "already" | "refreshed" | "refresh_used") => {
    setToastType(type);
    setToastVisible(true);
    Animated.sequence([
      Animated.timing(toastAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.delay(2400),
      Animated.timing(toastAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(() => setToastVisible(false));
  };

  // ── Manual refresh (top-right button) — rotates today's category once per
  // day when allowed; otherwise leaves content untouched and just informs
  // the user, rather than silently doing nothing. ─────────────────────────
  const [refreshing, setRefreshing] = useState(false);
  const refreshSpin = useRef(new Animated.Value(0)).current;

  const handleRefresh = async () => {
    if (refreshing) return;                 // ignore repeated taps while a refresh is in flight
    triggerHaptic();
    if (!canManualRefresh) {
      showToast("refresh_used");
      return;
    }
    setRefreshing(true);
    refreshSpin.setValue(0);
    Animated.timing(refreshSpin, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    const ok = await manualRefresh();
    setRefreshing(false);
    showToast(ok ? "refreshed" : "refresh_used");
  };

  const refreshRotate = refreshSpin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  const openSheet = () => {
    triggerHaptic();
    setSheetVisible(true);
    Animated.spring(sheetSlide, {
      toValue: 0, friction: 9, tension: 70, useNativeDriver: true,
    }).start();
  };

  const closeSheet = () => {
    Animated.timing(sheetSlide, {
      toValue: 300, duration: 220, useNativeDriver: true,
    }).start(() => setSheetVisible(false));
  };

  const handleCopy = () => {
    closeSheet();
    if (!item) return;
    const text = `"${item.content}"\n${item.reference}`;
    Share.share({ message: text }).catch(() => {});
  };

  const handleShare = () => {
    closeSheet();
    shareWithPartner();
  };

  const handleSave = async () => {
    closeSheet();
    if (!item) return;
    const result = await saveItem(item);
    save();
    showToast(result === "already_saved" ? "already" : "saved");
  };

  const handlePassage = () => {
    closeSheet();
    setTimeout(() => setPassageVisible(true), 250);
  };

  if (loading || !renderItem) {
    return <InspirationCardSkeleton />;
  }

  const item_ = renderItem; // display copy — intentionally may lag `item` by one transition
  const config = getCategoryTheme(item_.type);

  // Only actual quotations (Bible verses, relationship quotes) get quote-mark +
  // italic + attribution styling. Every other category — Conversation Starter,
  // Daily Challenge, Marriage Tip, Fun Fact, etc. — renders as a clean
  // statement/prompt so the card reads as a dynamic content hub, not a quote
  // generator.
  const isQuoteLike = item_.type === "verse" || item_.type === "quote";

  const backConfig = CATEGORY_CONFIG.quote; // back side keeps one stable (non-rotating) accent identity

  return (
    <View style={{ marginBottom: 12 }}>
      {/* Section heading — now OUTSIDE the card, styled/aligned like every other
          Home section (the in-card duplicate label was removed). */}
      <Text style={[styles.homeSectionHeading, { color: colors.mutedForeground }]} accessibilityRole="header">
        TODAY'S INSPIRATION
      </Text>
      {/*
       * Fixed-height container: both sides are absolutely positioned within it.
       * This prevents the feed from jumping as content length varies.
       */}
      <View style={[styles.perspectiveContainer, { height: cardH }]}>

        {/* ── FRONT SIDE ── the card's surface is always this one fixed,
            premium dark charcoal — category no longer recolors the whole
            card, only the chip/icon/quote-marks/refresh-button accents. */}
        <Animated.View
          pointerEvents={flipped ? "none" : "auto"}
          style={[
            styles.side,
            {
              backgroundColor: CARD_BG,
              borderColor: darkMode ? config.homeCardBorder : colors.homeCardBorderSoft,
              transform: [{ perspective: 1200 }, { rotateY: frontRotate }],
              backfaceVisibility: "hidden",
            },
          ]}
        >
          {/* Abstract, editorial brand backdrop (no illustrations) — oversized
              blurred pink/purple/magenta glows, a thin gradient arc, and a glass
              blob at 3–8% opacity, with very subtle ambient motion. Clipped to the
              rounded card by styles.side's overflow: hidden. The text stays the
              hero; this only adds soft depth and personality. */}
          <InspirationBackdrop darkMode={darkMode} reducedMotion={reducedMotion} />

          <Animated.View style={{ flex: 1, opacity: contentFade, transform: [{ translateY: contentSlide }] }}>
            <Pressable
              onPress={toggleFlip}
              onLongPress={openSheet}
              delayLongPress={400}
              style={styles.cardContent}
              onLayout={e => setFrontH(e.nativeEvent.layout.height)}
              accessibilityRole="button"
              accessibilityLabel={`${config.label}. ${item_.content}${isQuoteLike && item_.reference ? `. ${item_.reference}` : ""}`}
              accessibilityHint="Shows a question to talk about together"
            >
              {/* Top group: header + message + reference */}
              <View>
                <View style={styles.headerRow}>
                  {/* Just the quote glyph, top-left — a subtle brand accent. The
                      per-category label was removed: the card already sits under
                      the "TODAY'S INSPIRATION" section header, so an in-card
                      label was redundant noise. The inspiration text is now the
                      focus and rises to fill the space. */}
                  <View style={styles.motif}>
                    <Text style={[styles.quoteGlyph, { color: BRAND_ACCENT }]} accessibilityElementsHidden importantForAccessibility="no">
                      {"“"}
                    </Text>
                  </View>
                  {/* Floating circular refresh — same behavior, cleaner styling. */}
                  <Pressable
                    onPress={handleRefresh}
                    hitSlop={8}
                    disabled={refreshing}
                    style={[
                      styles.refreshFloatBtn,
                      {
                        backgroundColor: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.05)",
                        borderColor:     darkMode ? "rgba(255,255,255,0.14)" : colors.homeCardBorderSoft,
                        opacity: canManualRefresh ? 1 : 0.45,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Refresh today's inspiration"
                    accessibilityState={{ busy: refreshing, disabled: !canManualRefresh }}
                  >
                    <Animated.View style={{ transform: [{ rotate: refreshRotate }] }}>
                      <Ionicons name="refresh-outline" size={15} color={BRAND_ACCENT} />
                    </Animated.View>
                  </Pressable>
                </View>

                {/* Main content — the strongest element. Quote-like categories keep
                    the italic + accent-quote-mark treatment; everything else renders
                    as a clean bold statement/prompt. Capped lines (a touch higher now
                    the in-card label is gone); ellipsis signals long-press for more. */}
                {isQuoteLike ? (
                  <Text style={[styles.contentText, { color: TEXT_PRIMARY }]}>
                    {capWords(item_.content)}
                  </Text>
                ) : (
                  <Text style={[styles.statementText, { color: TEXT_PRIMARY }]}>
                    {capWords(item_.content)}
                  </Text>
                )}

                {/* Attribution only for real quotes/verses — a "— Author" line
                    on a Daily Challenge is exactly what made this feel like a
                    quote generator. */}
                {isQuoteLike && !!item_.reference && (
                  <Text style={[styles.referenceText, { color: TEXT_SECONDARY }]}>
                    {item_.reference}
                  </Text>
                )}
              </View>

              {/* Bottom group: just the refresh countdown — no "waiting for
                  partner" status (reading today's inspiration doesn't require
                  the other partner to do anything first, so there's nothing to
                  wait on) and no long-press hint (the gesture is still there,
                  just not labeled, to keep the card quiet and uncluttered). */}
              <View>
                <DailyRefreshCountdown colors={colors} textColor={TEXT_MUTED} />
              </View>
            </Pressable>
          </Animated.View>
        </Animated.View>

        {/* ── BACK SIDE ── always the discussion prompt, so it intentionally
            keeps one stable (non-category) accent rather than rotating —
            same fixed dark-card treatment as the front. */}
        <Animated.View
          pointerEvents={flipped ? "auto" : "none"}
          style={[
            styles.side,
            {
              backgroundColor: CARD_BG,
              borderColor: darkMode ? backConfig.homeCardBorder : colors.homeCardBorderSoft,
              transform: [{ perspective: 1200 }, { rotateY: backRotate }],
              backfaceVisibility: "hidden",
            },
          ]}
        >
          <Pressable
            onPress={toggleFlip}
            onLongPress={openSheet}
            delayLongPress={400}
            style={styles.backCardContent}
            onLayout={e => setBackH(e.nativeEvent.layout.height)}
          >
            {/* Header */}
            <View style={styles.header}>
              <View
                style={[
                  styles.categoryBadge,
                  {
                    backgroundColor: backConfig.homeChipFill,
                    borderColor: backConfig.homeChipBorder,
                    borderTopColor: GLASS_SHEEN,
                    shadowColor: backConfig.homeAccent,
                  },
                ]}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={11} color={backConfig.homeAccent} />
                <Text style={[styles.categoryText, { color: backConfig.homeAccent }]}>TALK ABOUT THIS</Text>
              </View>
              <Pressable
                onPress={handleRefresh}
                hitSlop={8}
                disabled={refreshing}
                style={[
                  styles.flipIconBtn,
                  { backgroundColor: backConfig.homeChipFill, borderColor: backConfig.homeChipBorder, opacity: canManualRefresh ? 1 : 0.45 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Refresh today's inspiration"
                accessibilityState={{ busy: refreshing, disabled: !canManualRefresh }}
              >
                <Animated.View style={{ transform: [{ rotate: refreshRotate }] }}>
                  <Ionicons name="refresh-outline" size={14} color={backConfig.homeAccent} />
                </Animated.View>
              </Pressable>
            </View>

            {/* Discussion prompt — full text, never truncated. */}
            <View style={styles.backCenter}>
              <Text style={[styles.questionText, { color: TEXT_PRIMARY }]}>
                {item_.question}
              </Text>
              <Text style={[styles.questionHint, { color: TEXT_SECONDARY }]}>
                Share your honest answer together.
              </Text>
            </View>

            <DailyRefreshCountdown colors={colors} textColor={TEXT_MUTED} style={{ alignItems: "center" }} />
          </Pressable>
        </Animated.View>
      </View>

      {/* ── Bottom Sheet (long-press actions) ── */}
      <Modal
        visible={sheetVisible}
        transparent
        animationType="none"
        onRequestClose={closeSheet}
      >
        <Pressable style={styles.sheetOverlay} onPress={closeSheet}>
          <Animated.View
            style={[
              styles.sheetContainer,
              { backgroundColor: colors.card, transform: [{ translateY: sheetSlide }] },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border + "80" }]} />

            <View style={[styles.sheetPreview, { backgroundColor: config.backgroundTint, borderColor: config.borderColor }]}>
              <Text style={[styles.sheetPreviewText, { color: colors.foreground }]} numberOfLines={2}>
                "{item_.content}"
              </Text>
            </View>

            <TouchableOpacity style={[styles.sheetAction, { borderBottomColor: colors.border + "40" }]} onPress={handleSave}>
              {(() => {
                const alreadySaved = isAlreadySaved(item_.content);
                return (
                  <>
                    <View style={[styles.sheetActionIcon, { backgroundColor: alreadySaved ? config.badgeColor : colors.background }]}>
                      <Ionicons name={alreadySaved ? "heart" : "heart-outline"} size={20} color={alreadySaved ? config.accentColor : colors.foreground} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sheetActionLabel, { color: colors.foreground }]}>
                        {alreadySaved ? "Saved ✓" : "Save Inspiration"}
                      </Text>
                      <Text style={[styles.sheetActionSub, { color: colors.mutedForeground }]}>
                        {alreadySaved ? "View in Shared Inspirations" : "Keep this for later"}
                      </Text>
                    </View>
                  </>
                );
              })()}
            </TouchableOpacity>

            <TouchableOpacity style={[styles.sheetAction, { borderBottomColor: colors.border + "40" }]} onPress={handleShare}>
              <View style={[styles.sheetActionIcon, { backgroundColor: colors.background }]}>
                <Ionicons name="share-social-outline" size={20} color={colors.foreground} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetActionLabel, { color: colors.foreground }]}>Share With Partner</Text>
                <Text style={[styles.sheetActionSub, { color: colors.mutedForeground }]}>Send today's inspiration</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sheetAction, { borderBottomColor: item_.type === "verse" && item_.fullPassage ? colors.border + "40" : "transparent" }]}
              onPress={handleCopy}
            >
              <View style={[styles.sheetActionIcon, { backgroundColor: colors.background }]}>
                <Ionicons name="copy-outline" size={20} color={colors.foreground} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetActionLabel, { color: colors.foreground }]}>Copy Text</Text>
                <Text style={[styles.sheetActionSub, { color: colors.mutedForeground }]}>Share via any app</Text>
              </View>
            </TouchableOpacity>

            {item_.type === "verse" && item_.fullPassage && (
              <TouchableOpacity style={[styles.sheetAction, { borderBottomColor: "transparent" }]} onPress={handlePassage}>
                <View style={[styles.sheetActionIcon, { backgroundColor: config.backgroundTint }]}>
                  <Ionicons name="book-outline" size={20} color={config.accentColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetActionLabel, { color: colors.foreground }]}>Read Full Passage</Text>
                  <Text style={[styles.sheetActionSub, { color: colors.mutedForeground }]}>View complete scripture</Text>
                </View>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.sheetCancelBtn, { backgroundColor: colors.background }]}
              onPress={closeSheet}
            >
              <Text style={[styles.sheetCancelText, { color: colors.mutedForeground }]}>Cancel</Text>
            </TouchableOpacity>
          </Animated.View>
        </Pressable>
      </Modal>

      {/* ── Toast (save + refresh feedback) ── */}
      {toastVisible && (
        <Modal visible={toastVisible} transparent animationType="none" statusBarTranslucent>
          <View style={styles.toastRoot} pointerEvents="box-none">
            <Animated.View
              style={[
                styles.toastPill,
                { backgroundColor: toastType === "saved" ? "#22C55E" : colors.primary,
                  opacity: toastAnim,
                  transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
                },
              ]}
              pointerEvents="auto"
            >
              <TouchableOpacity
                style={styles.toastInner}
                activeOpacity={0.85}
                onPress={() => {
                  setToastVisible(false);
                  if (toastType === "saved" || toastType === "already") {
                    router.push("/saved-inspirations" as any);
                  }
                }}
              >
                <Text style={styles.toastText}>
                  {toastType === "saved"          ? "Saved to Shared Inspirations"
                   : toastType === "already"      ? "Already saved in Shared Inspirations"
                   : toastType === "refreshed"    ? "Fresh inspiration!"
                   :                                "Come back tomorrow for a new one"}
                </Text>
                {(toastType === "saved" || toastType === "already") && (
                <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.85)" />
                )}
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* ── Full Passage Modal ── */}
      {item_.type === "verse" && item_.fullPassage && (
        <Modal
          visible={passageVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setPassageVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalSheet, { backgroundColor: colors.card }]}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border + "80", alignSelf: "center", marginBottom: 16 }]} />
              <View style={[styles.categoryBadge, { backgroundColor: config.badgeColor, borderColor: config.badgeBorder, alignSelf: "flex-start" }]}>
                <Text style={[styles.categoryText, { color: config.accentColor, fontSize: 11 }]}>FULL PASSAGE</Text>
              </View>
              <Text style={[styles.modalRef, { color: config.accentColor }]}>{item_.reference}</Text>
              <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                <Text style={[styles.modalPassage, { color: colors.foreground }]}>
                  {item_.fullPassage}
                </Text>
                <View style={{ height: 20 }} />
              </ScrollView>
              <TouchableOpacity
                style={[styles.modalClose, { backgroundColor: config.accentColor }]}
                onPress={() => setPassageVisible(false)}
              >
                <Text style={styles.modalCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Section heading — matches the other Home sections (e.g. "TODAY'S PRIORITIES"):
  // page-aligned, uppercase, muted, above the card. Color applied inline from the
  // page theme (colors.mutedForeground) so it reads on the Home background.
  homeSectionHeading: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  // Dynamic-height container (height set inline from the measured faces) so both
  // sides always occupy the same vertical space and the full text is never clipped.
  perspectiveContainer: {
    position: "relative",
  },
  // Both sides are absolutely positioned — they fill the container identically
  side: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: 30,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 5,
  },
  // Front content: natural flow (no fixed height) — the card grows to fit the
  // full text; the countdown sits just beneath the message.
  cardContent: {
    padding: 22,
    paddingBottom: 18,
    gap: 18,
  },
  // Back content: natural flow — header, full question, hint, then countdown.
  backCardContent: {
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 14,
  },
  backCenter: {
    alignItems: "center",
    paddingHorizontal: 4,
    gap: 6,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  // Redesigned front header: quote-motif + category label on the left, floating
  // circular refresh on the right.
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  motif: {
    flexShrink: 1,
    paddingRight: 12,
  },
  quoteGlyph: {
    fontSize: 46,
    fontWeight: "800",
    lineHeight: 40,
    height: 32,          // clip the glyph's empty descender space so the content sits high and tight
  },
  refreshFloatBtn: {
    width: 36, height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    // Elevated glass-chip feel — a soft, category-tinted shadow (shadowColor
    // set per-instance) rather than a plain flat chip.
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 3,
  },
  categoryText: {
    fontSize: 9,
    fontWeight: "600",
    letterSpacing: 0.6,
  },
  flipIconBtn: {
    width: 28, height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  // Primary focus — larger, generously spaced. paddingRight keeps every line
  // clear of the right-side artwork so text never overlaps it.
  contentText: {
    fontSize: 19,
    fontWeight: "600",
    lineHeight: 30,
    fontStyle: "italic",
    letterSpacing: -0.2,
    paddingRight: 6,
    marginBottom: 10,
  },
  // Non-quote categories: a clean, upright statement/prompt (no quote marks,
  // no italic) so a challenge or conversation starter reads as itself.
  statementText: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 31,
    letterSpacing: -0.3,
    paddingRight: 6,
    marginBottom: 10,
  },
  referenceText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  questionText: {
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 29,
    textAlign: "center",
    marginBottom: 4,
  },
  questionHint: {
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },
  // Bottom sheet
  sheetOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheetContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 36,
    gap: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 20,
  },
  sheetHandle: {
    width: 36, height: 4, borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  sheetPreview: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  sheetPreviewText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 18,
    fontStyle: "italic",
  },
  sheetAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  sheetActionIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetActionLabel: {
    fontSize: 15,
    fontWeight: "700",
  },
  sheetActionSub: {
    fontSize: 12,
    marginTop: 1,
  },
  sheetCancelBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  sheetCancelText: {
    fontSize: 15,
    fontWeight: "600",
  },
  // Toast
  toastRoot: {
    flex: 1, justifyContent: "flex-end",
    alignItems: "center", paddingBottom: 100,
  },
  toastPill: {
    borderRadius: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 10,
  },
  toastInner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 20, paddingVertical: 13,
  },
  toastText: {
    color: "#fff", fontSize: 13, fontWeight: "700",
  },
  // Full passage modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "80%",
    gap: 12,
  },
  modalRef: {
    fontSize: 15,
    fontWeight: "700",
  },
  modalPassage: {
    fontSize: 15,
    lineHeight: 26,
    fontStyle: "italic",
  },
  modalClose: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalCloseText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
});

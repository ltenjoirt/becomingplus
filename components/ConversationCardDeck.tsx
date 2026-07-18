import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Animated, Dimensions, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ConversationQuestion } from "../lib/deepConversationsContent";
import { ConversationCategoryTheme } from "../constants/conversationCategories";
import { themes } from "../constants/Themes";

// Deep Conversations question card — rebuilt from scratch as a single,
// static, button-driven card. No swipe gestures, no card stack, no
// second/next card rendered underneath, no drag physics. One question is
// on screen at a time; Skip and Mark Complete are the only way to advance,
// and both play the exact same short exit → advance → enter transition,
// just in opposite horizontal directions.
//
// Deliberately simple architecture, matching a plain "index + one
// transition lock + three animated values" model:
//   - currentIndex (React state) — which question is showing.
//   - isTransitioningRef (ref, not state) — the only guard against a
//     double tap/double advance. Not mirrored into React state, since
//     nothing about it needs to trigger a re-render or disable a button —
//     Skip/Mark Complete stay pressable at all times; a tap that lands
//     mid-transition is just a no-op.
//   - translateX / opacity / scale (Animated.Value) — the entire visual
//     transition. No rotation, no dragging, no second set of animated
//     values for a "next" card, because there is no next card to animate.
const DARK = themes.usplus.dark;

const SCREEN_HEIGHT = Dimensions.get("window").height;

// Transition timing/motion — short, subtle, never leaves the screen.
const EXIT_DURATION  = 180; // ms (spec range 160–200)
const ENTER_DURATION = 200; // ms (spec range 180–220)
const EXIT_OFFSET    = 40;  // px horizontal nudge on exit (spec range 30–50)
const ENTER_OFFSET   = 40;  // px the incoming card starts displaced by, then settles to 0
const EXIT_SCALE     = 0.98;
const ENTER_START_SCALE = 0.98;

const CORNER_RADIUS = 30;
const CARD_BG = "#202126";
// A generous default height so short questions still read as a premium,
// substantial card — but this is a *minimum*, not a fixed height, so a
// long question is free to grow the card taller rather than being clipped.
const CARD_MIN_HEIGHT = SCREEN_HEIGHT * 0.4;

const TEXT_PRIMARY = DARK.foreground;
const TEXT_MUTED    = DARK.mutedForeground;

function haptic(style: "light" | "medium" | "success") {
  try {
    if (style === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(style === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

export type ConversationCardDeckHandle = {
  skipTop:     () => void;
  completeTop: () => void;
};

interface Props {
  questions:        ConversationQuestion[];
  theme:            ConversationCategoryTheme;
  categoryLabel:    string;
  categoryIcon:     React.ComponentProps<typeof Ionicons>["name"];
  isFavorited:      (q: ConversationQuestion) => boolean;
  onToggleFavorite: (q: ConversationQuestion) => void;
  onEmpty:          () => void;
  // Fires whenever currentIndex changes, so the parent screen's own
  // progress bar/"Question X of Y" header (which lives outside this
  // component) can stay in sync. Content and progress always change in the
  // same state update, so the two are never mismatched.
  onProgressChange?: (index: number, total: number) => void;
}

export const ConversationCardDeck = forwardRef<ConversationCardDeckHandle, Props>(function ConversationCardDeck(
  { questions, theme, categoryLabel, categoryIcon, isFavorited, onToggleFavorite, onEmpty, onProgressChange }, ref,
) {
  const [currentIndex, setCurrentIndex] = useState(0);

  // The one and only transition guard. A ref, not state — Skip/Mark
  // Complete are never disabled via React state/re-render; a tap that
  // lands while a transition is already running is simply swallowed here.
  const isTransitioningRef = useRef(false);

  const translateX = useRef(new Animated.Value(0)).current;
  const opacity     = useRef(new Animated.Value(1)).current;
  const scale       = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    onProgressChange?.(Math.min(currentIndex, questions.length), questions.length);
  }, [currentIndex, questions.length]);

  const unlockTransition = () => {
    isTransitioningRef.current = false;
    if (__DEV__) console.log("[ConversationCardDeck] isTransitioning -> false");
  };

  // Only used if the exit animation is interrupted (e.g. the app
  // backgrounds mid-transition) — snaps everything back to a clean resting
  // state rather than leaving the card faded/displaced with the lock stuck
  // on.
  const resetTransition = () => {
    translateX.setValue(0);
    opacity.setValue(1);
    scale.setValue(1);
    unlockTransition();
  };

  // Swaps in the next question, then plays the entrance. Called only from
  // inside the exit animation's completion callback — by this point the
  // card is fully faded out (opacity 0), so swapping `currentIndex` here
  // is invisible; there is nothing on screen to flash or go blank.
  const showNextQuestion = (direction: "left" | "right") => {
    setCurrentIndex(previous => Math.min(previous + 1, questions.length - 1));

    // Start the incoming card from the opposite side it'll settle from —
    // continues the motion in the same overall direction rather than
    // popping in from a dead stop.
    translateX.setValue(direction === "left" ? ENTER_OFFSET : -ENTER_OFFSET);
    scale.setValue(ENTER_START_SCALE);

    // One frame's delay so the state update above has committed (the new
    // question's content is already what's about to fade in) before
    // starting the enter animation.
    requestAnimationFrame(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1, duration: ENTER_DURATION, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
        Animated.timing(translateX, {
          toValue: 0, duration: ENTER_DURATION, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1, duration: ENTER_DURATION, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
      ]).start(() => unlockTransition());
    });
  };

  // The single function both Skip and Mark Complete call — the only
  // difference between them is `direction`, which determines which way the
  // card nudges and which haptic plays. Neither button does anything else.
  const transitionToNextQuestion = (direction: "left" | "right") => {
    if (__DEV__) {
      console.log("[ConversationCardDeck] transitionToNextQuestion", {
        direction, isTransitioning: isTransitioningRef.current, currentIndex, total: questions.length,
      });
    }
    if (isTransitioningRef.current) return;

    // On the last question there is no next question to preload or
    // transition to — hand off to the parent's completion flow immediately
    // rather than trying to animate toward questions[currentIndex + 1].
    // Both Skip and Mark Complete resolve the same way here, so neither
    // one can ever leave the user stranded on a dead-end screen.
    if (currentIndex >= questions.length - 1) {
      if (__DEV__) console.log("[ConversationCardDeck] last question reached — completing");
      onEmpty();
      return;
    }

    isTransitioningRef.current = true;
    if (__DEV__) console.log("[ConversationCardDeck] isTransitioning -> true");
    haptic(direction === "right" ? "success" : "light");

    const exitX = direction === "left" ? -EXIT_OFFSET : EXIT_OFFSET;

    Animated.parallel([
      Animated.timing(translateX, {
        toValue: exitX, duration: EXIT_DURATION, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: EXIT_SCALE, duration: EXIT_DURATION, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0, duration: EXIT_DURATION, easing: Easing.out(Easing.quad), useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (__DEV__) console.log("[ConversationCardDeck] exit animation complete", { finished });
      if (!finished) {
        resetTransition();
        return;
      }
      showNextQuestion(direction);
    });
  };

  useImperativeHandle(ref, () => ({
    skipTop:     () => transitionToNextQuestion("left"),
    completeTop: () => transitionToNextQuestion("right"),
  }));

  const currentQuestion = questions[currentIndex];

  // Never renders an empty card: if there's genuinely no question to show
  // (an empty deck, or an out-of-range index that should be impossible
  // given the clamp above), this renders nothing rather than a blank card
  // shell — the parent screen's own loading/empty states own that case.
  if (!currentQuestion) return null;

  return (
    <View style={styles.stage}>
      <Animated.View
        style={[
          styles.card,
          { opacity, transform: [{ translateX }, { scale }] },
        ]}
      >
        <CardFace
          question={currentQuestion}
          theme={theme}
          categoryLabel={categoryLabel}
          categoryIcon={categoryIcon}
          favorited={isFavorited(currentQuestion)}
          onToggleFavorite={() => onToggleFavorite(currentQuestion)}
        />
      </Animated.View>
    </View>
  );
});

const CardFace = React.memo(function CardFace({
  question, theme, categoryLabel, categoryIcon, favorited, onToggleFavorite,
}: {
  question:         ConversationQuestion;
  theme:            ConversationCategoryTheme;
  categoryLabel:    string;
  categoryIcon:     React.ComponentProps<typeof Ionicons>["name"];
  favorited:        boolean;
  onToggleFavorite: () => void;
}) {
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const followUpAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setFollowUpOpen(false);
    followUpAnim.setValue(0);
  }, [question.id]);

  const revealFollowUp = () => {
    setFollowUpOpen(true);
    Animated.timing(followUpAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  };

  return (
    <View style={styles.face}>
      {/* Header — category pill (top-left) and favorite button (top-right,
          inside a subtle circular touch target). */}
      <View style={styles.cardTop}>
        <View style={[styles.badge, { backgroundColor: theme.iconTileTint }]}>
          <Ionicons name={categoryIcon} size={12} color={theme.accentColor} />
          <Text style={[styles.badgeText, { color: theme.accentColor }]}>{categoryLabel.toUpperCase()}</Text>
        </View>
        <Pressable onPress={onToggleFavorite} hitSlop={10} style={styles.favoriteBtn}>
          <Ionicons name={favorited ? "heart" : "heart-outline"} size={17} color={favorited ? theme.accentColor : TEXT_MUTED} />
        </Pressable>
      </View>

      {/* The question is the hero — centered vertically within the card,
          large bold type, a small muted caption beneath it. No maxWidth
          cap on the question text — letting it use the full card width
          keeps line count (and therefore card height) down for longer
          questions rather than forcing extra wraps. */}
      <View style={styles.promptWrap}>
        <Text style={styles.promptText}>{question.text}</Text>
        <Text style={styles.helperCaption}>Take turns answering honestly.</Text>

        {!!question.followUp && !followUpOpen && (
          <Pressable onPress={revealFollowUp} style={[styles.followUpBtn, { borderColor: theme.accentColor + "60" }]}>
            <Text style={[styles.followUpBtnText, { color: theme.accentColor }]}>Reveal Follow-up</Text>
          </Pressable>
        )}
        {!!question.followUp && followUpOpen && (
          <Animated.Text style={[styles.followUpText, { opacity: followUpAnim }]}>
            {question.followUp}
          </Animated.Text>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  card: {
    width: "100%", maxWidth: 480, minHeight: CARD_MIN_HEIGHT,
    borderRadius: CORNER_RADIUS, backgroundColor: CARD_BG, overflow: "hidden",
    shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 34, shadowOffset: { width: 0, height: 20 }, elevation: 18,
  },
  face: { flex: 1, padding: 32 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  badge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  badgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  favoriteBtn: {
    width: 30, height: 30, borderRadius: 15,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
  },

  promptWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingVertical: 24 },
  promptText: { fontSize: 30, fontWeight: "800", color: TEXT_PRIMARY, textAlign: "center", lineHeight: 44, letterSpacing: -0.4 },
  helperCaption: { fontSize: 13, fontWeight: "500", color: TEXT_MUTED, textAlign: "center", letterSpacing: 0.1 },

  followUpBtn: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9 },
  followUpBtnText: { fontSize: 13, fontWeight: "700" },
  followUpText: { fontSize: 15, fontWeight: "500", color: "rgba(255,255,255,0.8)", textAlign: "center", lineHeight: 21 },
});

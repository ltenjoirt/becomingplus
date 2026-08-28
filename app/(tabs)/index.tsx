import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, Animated, Share, ScrollView,
  useWindowDimensions, NativeSyntheticEvent, NativeScrollEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useToday } from "../../context/TodayContext";
import { useLocalDateKey } from "../../lib/dailyCycle";
import { summariseStreak } from "../../lib/identityStreak";
import { isDayComplete } from "../../lib/todayFlow";
import { haptic } from "../../lib/haptics";
import { carryFeedFor, carryShareText, type CarryCard } from "../../lib/carryFeed";
import { useSavedCarry } from "../../lib/carrySaved";
import { useStartupResolved } from "../../lib/dailyStartup";
import { IdentityLibrary } from "../../components/IdentityLibrary";
import { CARRY_COPY } from "../../constants/carryContent";

// ─────────────────────────────────────────────────────────────────────────────
// CARRY IT WITH YOU.
//
// One prompt. One screen. Swipe up for the next.
//
//   ┌───────────────────────────┐
//   │  ‹        PATIENT         │
//   │                           │
//   │                           │
//   │   "The pause before you   │
//   │    answer is where        │
//   │    patience happens."     │
//   │                           │
//   │         THOUGHT           │
//   │                           │
//   │   ♡      Swipe up ⌃     ⤴ │
//   └───────────────────────────┘
//
// ── This is the home experience ──────────────────────────────────────────────
//
// The app opens here. Not a dashboard describing the product, and not a pushed
// screen over one — the route "/" IS today's identity content, which is why no
// launch-time rule is needed to send anyone to it.
//
// The morning flow lives at /today and finishes at GO LIVE IT, which lands
// back here. After that this is somewhere to RETURN to — at 11am, in a queue at
// 4pm — built to be opened for fifteen seconds and closed again. Nothing here
// is completed, no step is advanced, and leaving after one prompt is using it
// correctly. The only thing it writes is a saved prompt, on request.
//
// ── The one control that leaves ──────────────────────────────────────────────
//
// A small four-square button in the bottom-left corner, and it has exactly ONE
// purpose: it opens TODAY'S FOUNDATION. It is not a menu, not a drawer, and
// not a list of app sections. Four squares → the Foundation, every time.
//
// A vertical column of thoughts was the previous attempt and it read as an
// article. One thought with the whole screen to itself is a different act: it
// is looked at rather than read, which is what a person actually needs when
// they have lost the thread of the day.
//
// ── Everything here belongs to today's identity ──────────────────────────────
//
// `state.identity` is the only content input. Patient gives patience, Kind
// gives kindness; there is no path to a general pool (see lib/carryFeed). The
// word sits at the top of every screen so the user always knows WHY they are
// being shown this — it is the answer to a question they asked this morning,
// not a quote of the day.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * How far the four-square button sits above the bottom.
 *
 * Level with the swipe indicator, which starts at the same `insets.bottom + 14`
 * — so the bottom edge of the screen reads as one line: the button in the
 * corner, the indicator centred. They never collide: the button is at left 20
 * and the indicator is centred and `pointerEvents="none"`.
 *
 * Added to `insets.bottom`, so it clears the home indicator by the full safe
 * area on a notched device and still has a margin on a bezelled one.
 */
const FOUNDATION_LIFT = 14;

/**
 * How far the save/share pair sits above the bottom.
 *
 * Clears the utility row underneath it with an even gap above it. Added to
 * `insets.bottom` rather than hardcoded, so the spacing is identical on a
 * device with a home indicator and one with a bezel.
 */
const ACTIONS_LIFT = 132;

/** The even gap between share and heart. */
const ACTIONS_GAP = 24;

export default function CarryScreen() {
  const insets   = useSafeAreaInsets();
  const router   = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const dateKey = useLocalDateKey();          // re-renders at local midnight
  const { today, days, loading } = useToday();
  const { saved, toggle } = useSavedCarry();
  // Whether this launch has decided where it is going (see lib/dailyStartup).
  const startupResolved = useStartupResolved();

  // ── Two identities, deliberately ──────────────────────────────────────────
  //
  //   committed  what the user chose this morning. Lives on the day record,
  //              drives Today's Foundation, the widget and the streak.
  //   viewing    what is on screen right now. Lives here, and nowhere else.
  //
  // Tapping a word in the Identity Library moves `viewing` and nothing else, so
  // browsing Courageous while committed to Patient leaves today's Patient. The
  // override is local state — never written to the day record, never persisted
  // — so it cannot outlive the session or leak into anything that reads the
  // day.
  const committed = today.identity?.trim() ?? "";
  const [browsing, setBrowsing] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  // Today's choice wins whenever it changes — a new day, or a changed mind in
  // the morning flow, resets what is being viewed to what was actually chosen.
  useEffect(() => { setBrowsing(null); }, [committed, dateKey]);

  const identity = browsing ?? committed;

  // Today's prompts, fixed for the whole day. Reopening at teatime finds the
  // same running order — a re-roll on every visit would make this a slot
  // machine rather than something to come back to.
  const cards = useMemo(
    () => carryFeedFor({
      identity,
      dateKey,
      excludePassageId: today.scriptureId,
    }),
    [identity, today.scriptureId, dateKey],
  );

  // ── The pager ─────────────────────────────────────────────────────────────
  //
  // A paging ScrollView rather than a gesture: vertical paging is exactly what
  // it does natively, including the rubber-band at both ends and the momentum
  // that makes a flick feel like a flick. Nothing here needs to interrupt it.
  const { height: WINDOW_H } = useWindowDimensions();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [index, setIndex] = useState(0);
  const pager = useRef<ScrollView>(null);

  // A page is exactly as tall as the pager's own viewport, MEASURED rather than
  // computed. Subtracting a header height and two safe-area insets by hand is
  // how paging ends up a few points out on one device and fine on another; the
  // window height is only the value used for the first frame.
  const [viewportH, setViewportH] = useState(0);
  const pageH = Math.max(1, viewportH || WINDOW_H - insets.top - insets.bottom);

  // ── A new identity starts at the beginning ────────────────────────────────
  //
  // Two things carried over when the viewed identity changed: `index`, which
  // the counter and the heart/share both read, and the scroll offset itself.
  // Resetting only the first would be worse than neither — the counter would
  // read 1 / 9 while the pager sat on the ninth card, and the heart would act
  // on a card the user could not see.
  //
  // Keyed on `identity`, so it fires when — and only when — the word actually
  // changes: opening the library and closing it again, or reselecting the word
  // already being viewed, leaves the position alone. A change to today's
  // committed identity resets it too, which is right for the same reason.
  useEffect(() => {
    setIndex(0);
    scrollY.setValue(0);
    // No animation: this is not the user moving through the feed, it is a
    // different feed arriving.
    pager.current?.scrollTo({ y: 0, animated: false });
  }, [identity]);   // eslint-disable-line react-hooks/exhaustive-deps

  const onPaged = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.y / pageH);
    if (next === index) return;
    // The same light tap the formation pager uses when a page settles.
    haptic("light");
    setIndex(next);
  };

  /**
   * The four-square button's only destination.
   *
   * `resumeAt` inside the flow decides WHERE in it the user lands: a finished
   * day opens on Today's Foundation itself, an unfinished one picks up where it
   * was left. This screen does not decide that and must not — it opens the
   * flow and lets the flow place them.
   */
  const openFoundation = () => { haptic("light"); router.push("/today" as never); };
  const openStreak     = () => { haptic("light"); router.push("/streak" as never); };

  // Derived, never stored — see lib/identityStreak. A day counts only once its
  // whole flow reached "complete", and the records are keyed by local date, so
  // reopening the day cannot count it twice.
  const streak = useMemo(
    () => summariseStreak(days.filter(isDayComplete).map(d => d.date), dateKey),
    [days, dateKey],
  );

  /**
   * The one way into account controls.
   *
   * Becoming+ has no tab bar, so without this there is no route to Settings,
   * Sign Out or account deletion from the running app at all.
   */
  const openSettings = () => { haptic("light"); router.push("/settings" as never); };

  // ── Before anything is known ──────────────────────────────────────────────
  //
  // Two moments where this screen must draw NOTHING rather than draw the empty
  // state below:
  //
  //   • today's record is still loading — there may well be an identity
  //   • it has loaded with no identity, and the launch has not yet decided
  //     whether the Foundation is opening over this screen
  //
  // In both, "Nothing to carry yet." would be a wrong answer shown to someone
  // who has not yet been asked the question. So the screen holds the painted
  // background — the same ground the splash fades into, which is what makes the
  // handover read as one continuous load rather than a flash.
  //
  // Once the launch HAS decided and there is still no identity — the user
  // dismissed the Foundation without choosing — the empty state below is the
  // right answer, and it shows.
  if (loading || (!identity && !startupResolved)) {
    return <View style={S.screen} />;
  }

  // Nothing to carry until BECOME has been answered. The button that opens this
  // screen is only shown once there is an identity, so this is the direct-link
  // and cleared-day case — it explains itself rather than showing a blank pager.
  if (!identity || cards.length === 0) {
    return (
      <View style={[S.screen, { paddingTop: insets.top }]}>
        <Header colors={colors} S={S} onSettings={openSettings} />
        <View style={S.empty}>
          <Text style={S.emptyTitle}>Nothing to carry yet.</Text>
          <Text style={S.emptyBody}>
            Choose who you're becoming today, and this fills with prompts for it.
          </Text>
          <Pressable
            onPress={() => router.push("/today?step=become" as never)}
            style={S.emptyCta}
            accessibilityRole="button"
            accessibilityLabel="Build today's Foundation"
          >
            <Text style={[S.emptyCtaText, { color: colors.purple }]}>
              BUILD TODAY'S FOUNDATION
            </Text>
          </Pressable>
        </View>

      {/* ── Today's Foundation ─────────────────────────────────────────────
          One button, one destination. Bottom-left, below the centred save and
          share row and clear of the prompt in the middle of the screen.

          It is NOT a menu. Four squares open the Foundation and nothing
          else — the day's structured grounding, which the user can come back
          to whenever they want without leaving whichever prompt they were on
          for good. */}
      <Pressable
        onPress={openFoundation}
        hitSlop={10}
        style={[S.foundationBtn, { bottom: insets.bottom + FOUNDATION_LIFT }]}
        accessibilityRole="button"
        accessibilityLabel={
          identity
            ? `Today's Foundation. You're becoming ${identity}.`
            : "Today's Foundation"
        }
      >
        <Ionicons name="grid-outline" size={19} color={colors.foreground} />
      </Pressable>

      {/* ── The streak ───────────────────────────────────────────────────
          Beside the four-square button, same size, same card background, same
          hairline border, same lift — one line along the bottom edge rather
          than a second control competing for the corner.

          It sits at left 76 (20 + 44 + 12), clearing the Foundation button by
          the same gap that button has from the screen edge. The swipe-up
          indicator is centred and pointerEvents="none", so neither button can
          intercept the gesture. */}
      <Pressable
        onPress={openStreak}
        hitSlop={10}
        style={[S.streakBtn, { bottom: insets.bottom + FOUNDATION_LIFT }]}
        accessibilityRole="button"
        accessibilityLabel={
          streak.current > 0
            ? `Your streak. ${streak.current} ${streak.current === 1 ? "day" : "days"} in a row.`
            : "Your streak"
        }
      >
        <Ionicons
          name="flame"
          size={19}
          color={streak.current > 0 ? colors.primary : colors.mutedForeground}
        />
      </Pressable>
      </View>
    );
  }

  // The prompt the controls act on. Clamped, because a rotation mid-scroll can
  // briefly round to a page that no longer exists.
  const current = cards[Math.min(index, cards.length - 1)];
  const isSaved = !!saved[current.id];

  const onSave = () => {
    haptic(isSaved ? "light" : "success");
    toggle(current, identity);
  };

  const onShare = () => {
    haptic("light");
    Share.share({ message: carryShareText(current, identity) }).catch(() => {});
  };

  return (
    <View style={[S.screen, { paddingTop: insets.top }]}>
      {/* ── The identity, and the way into the library ────────────────────
          Above every prompt and never moving: the content travels, the reason
          it is being shown stays put.

          The word looks exactly as it did — same size, weight, colour and
          tracking. It simply became tappable, with a hairline chevron beside
          it and the press opacity a Pressable gives for free. It is not a
          button, and is deliberately not styled as one. */}
      <Header colors={colors} S={S} onSettings={openSettings}>
        <Pressable
          onPress={() => { haptic("light"); setLibraryOpen(true); }}
          hitSlop={12}
          style={({ pressed }) => [S.headerTap, pressed && { opacity: 0.55 }]}
          accessibilityRole="button"
          accessibilityLabel={`${identity}. Browse the identity library.`}
        >
          <Text style={S.headerIdentity}>{identity.toUpperCase()}</Text>
          <Ionicons name="chevron-down" size={11} color={colors.mutedForeground} />
        </Pressable>
      </Header>

      <Animated.ScrollView
        ref={pager as never}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        onLayout={e => setViewportH(e.nativeEvent.layout.height)}
        onMomentumScrollEnd={onPaged}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}
        style={{ flex: 1 }}
      >
        {cards.map(card => (
          <CarryPage key={card.id} card={card} height={pageH} colors={colors} S={S} />
        ))}
      </Animated.ScrollView>


      {/* ── Today's Foundation ─────────────────────────────────────────────
          One button, one destination. Bottom-left, below the centred save and
          share row and clear of the prompt in the middle of the screen.

          It is NOT a menu. Four squares open the Foundation and nothing
          else — the day's structured grounding, which the user can come back
          to whenever they want without leaving whichever prompt they were on
          for good. */}
      <Pressable
        onPress={openFoundation}
        hitSlop={10}
        style={[S.foundationBtn, { bottom: insets.bottom + FOUNDATION_LIFT }]}
        accessibilityRole="button"
        accessibilityLabel={
          identity
            ? `Today's Foundation. You're becoming ${identity}.`
            : "Today's Foundation"
        }
      >
        <Ionicons name="grid-outline" size={19} color={colors.foreground} />
      </Pressable>

      {/* ── The streak ───────────────────────────────────────────────────
          Beside the four-square button, same size, background, border and
          lift — one line along the bottom edge.

          It is rendered in BOTH branches of this screen. The first version of
          this button existed only in the empty state, so on any day with a
          feed to show — which is nearly every day — it simply was not there.
          A single shared control would be better; until then, the test in
          identityStreak.test.ts asserts the two render counts match. */}
      <Pressable
        onPress={openStreak}
        hitSlop={10}
        style={[S.streakBtn, { bottom: insets.bottom + FOUNDATION_LIFT }]}
        accessibilityRole="button"
        accessibilityLabel={
          streak.current > 0
            ? `Your streak. ${streak.current} ${streak.current === 1 ? "day" : "days"} in a row.`
            : "Your streak"
        }
      >
        <Ionicons
          name="flame"
          size={19}
          color={streak.current > 0 ? colors.primary : colors.mutedForeground}
        />
      </Pressable>

      {/* ── Save and share ───────────────────────────────────────────────
          Together, centred, and directly under the words they act on — share
          on the left, heart on the right. They belong to the card, so they sit
          with it rather than in the corners of the screen with the controls
          that leave it.

          Placed off `insets.bottom` like everything else here, so the gap above
          the utility row is the same on every iPhone. */}
      <View style={[S.actions, { bottom: insets.bottom + ACTIONS_LIFT }]}>
        <Pressable onPress={onShare} hitSlop={14} style={S.actionBtn}
          accessibilityRole="button" accessibilityLabel="Share this prompt">
          <Ionicons name="share-outline" size={22} color={colors.mutedForeground} />
        </Pressable>

        <Pressable onPress={onSave} hitSlop={14} style={S.actionBtn}
          accessibilityRole="button"
          accessibilityState={{ selected: isSaved }}
          accessibilityLabel={isSaved ? "Saved. Tap to remove." : "Save this prompt"}>
          <Ionicons
            name={isSaved ? "heart" : "heart-outline"}
            size={22}
            color={isSaved ? colors.purple : colors.mutedForeground}
          />
        </Pressable>
      </View>

      {/* The one instruction, while it is still needed. A permanent arrow is
          a permanent unfinished instruction, so it becomes the position. */}
      {/* Browsing only: `setBrowsing` moves what is on screen and never
          touches the day record. */}
      <IdentityLibrary
        visible={libraryOpen}
        current={identity}
        onSelect={word => { setBrowsing(word); setLibraryOpen(false); }}
        onClose={() => setLibraryOpen(false)}
      />

      <View style={[S.bar, { paddingBottom: insets.bottom + 14 }]} pointerEvents="none">
        <View style={S.barMiddle}>
          {index === 0 ? (
            <>
              <Text style={S.hintText}>{CARRY_COPY.swipe}</Text>
              <Ionicons name="chevron-up" size={15} color={colors.mutedForeground} />
            </>
          ) : (
            <Text style={S.hintText}>{index + 1} / {cards.length}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * The screen's own header — the identity, and nothing else.
 *
 * No back arrow: this is where the app opens, so there is nothing behind it.
 */
function Header({ children, colors, S, onSettings }: {
  children?: React.ReactNode;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
  /** Opens Settings. Rendered on every state of this screen, including empty. */
  onSettings?: () => void;
}) {
  return (
    <View style={S.header}>
      <View style={S.headerMiddle}>{children}</View>

      {/* ── The way to Settings ────────────────────────────────────────────
          The app has no tab bar, so account controls need a permanent door.
          This is it: one small gear, top-right.

          ABSOLUTE on purpose. Laid out in the row it would take width from
          `headerMiddle` and push the identity off centre — the identity is the
          anchor of this screen and must stay centred whether or not this
          button is here. Absolute also keeps it clear of the four-square
          button (bottom-left), the save/share pair (bottom-centre) and the
          pager, so it interferes with nothing. */}
      {!!onSettings && (
        <Pressable
          onPress={onSettings}
          hitSlop={12}
          style={({ pressed }) => [S.settingsBtn, pressed && { opacity: 0.5 }]}
          accessibilityRole="button"
          accessibilityLabel="Settings"
        >
          <Ionicons name="settings-outline" size={19} color={colors.mutedForeground} />
        </Pressable>
      )}
    </View>
  );
}

/**
 * One card, centred, with the whole screen to itself.
 *
 * The kind sits ABOVE the words, as a small heading: it says what the reader is
 * about to read — a thought, something to do, something to say — so they arrive
 * at the sentence already knowing how to take it.
 *
 * It stays small, uppercase and letter-spaced in the Scripture blue, well under
 * the weight of the text beneath it. The words are still the thing on the
 * screen; the label is a signpost to them.
 */
function CarryPage({ card, height, colors, S }: {
  card: CarryCard; height: number;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={[S.page, { height }]}
      // Read in the order it is drawn, so the heading introduces the words to
      // a screen reader exactly as it does to a reader.
      accessible accessibilityLabel={`${card.label}. ${card.text}`}>
      <Text style={[S.kind, { color: colors.purple }]}>{card.label}</Text>

      <Text style={[
        S.prompt,
        // A long card steps down a size rather than running past the fold.
        card.text.length > 88 && S.promptLong,
      ]}>
        {card.text}
      </Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background },

  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingBottom: 4, height: 52,
  },
  backBtn:      { width: 40, height: 40, justifyContent: "center" },
  headerMiddle: { flex: 1, alignItems: "center" },
  // Subtle on purpose: it is the reason for the screen, not the content of it.
  // The tap target. Lays the word and its chevron out in a row and adds
  // nothing else — no padding, no background, no border.
  headerTap: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerIdentity: {
    fontSize: 12, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 2.4, textAlign: "center",
  },

  // ── A page ────────────────────────────────────────────────────────────────
  // Centred both ways, with generous side margins. The margins are the design:
  // a shorter line is read more slowly, which is the point of the screen.
  page: {
    justifyContent: "center", alignItems: "center",
    paddingHorizontal: 38, paddingBottom: 56,
  },

  prompt: {
    fontSize: 27, lineHeight: 39, fontWeight: "700", color: c.foreground,
    letterSpacing: -0.5, textAlign: "center",
  },
  promptLong: { fontSize: 23, lineHeight: 34 },

  // Above the words now, so the gap belongs underneath it. Small enough that
  // it introduces the sentence rather than competing with it.
  kind: {
    fontSize: 10, fontWeight: "800", letterSpacing: 2, marginBottom: 28,
  },

  // ── Today's Foundation ────────────────────────────────────────────────────
  // The app's own surface language — card, hairline border, soft lift — rather
  // than a translucent overlay: Becoming+ is a white app, and glass would be a
  // second design system arriving for one control.
  // Identical to foundationBtn in every respect but `left`, so the two read as
  // a pair. Any change to one belongs in both.
  streakBtn: {
    position: "absolute", left: 76,
    width: 44, height: 44, borderRadius: 22,
    alignItems: "center", justifyContent: "center",
    backgroundColor: c.card,
    borderWidth: StyleSheet.hairlineWidth, borderColor: c.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08, shadowRadius: 10, elevation: 3,
  },
  foundationBtn: {
    position: "absolute", left: 20,
    width: 44, height: 44, borderRadius: 22,
    alignItems: "center", justifyContent: "center",
    backgroundColor: c.card,
    borderWidth: StyleSheet.hairlineWidth, borderColor: c.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08, shadowRadius: 10, elevation: 3,
  },

  // Top-right, mirroring the four-square button's corner treatment but quieter:
  // no surface at all, because it sits on the header rather than over content.
  settingsBtn: {
    position: "absolute", right: 12, top: 4,
    width: 44, height: 44, alignItems: "center", justifyContent: "center",
  },

  // ── Save and share ────────────────────────────────────────────────────────
  // Centred as a pair under the card. Share first, heart second.
  actions: {
    position: "absolute", left: 0, right: 0,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: ACTIONS_GAP,
  },
  actionBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },

  // ── The swipe indicator ───────────────────────────────────────────────────
  bar: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingHorizontal: 26, paddingTop: 10,
  },
  // Holds the row at the height the two buttons used to give it, so taking
  // them out of it does not move the indicator down.
  barMiddle: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 5, height: 44,
  },
  hintText:  { fontSize: 11, fontWeight: "700", color: c.mutedForeground, letterSpacing: 1.2 },

  // ── No identity yet ───────────────────────────────────────────────────────
  empty: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 38, gap: 12,
  },
  emptyTitle: {
    fontSize: 24, lineHeight: 32, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.5, textAlign: "center",
  },
  emptyBody: {
    fontSize: 15.5, lineHeight: 24, color: c.mutedForeground, textAlign: "center",
  },
  emptyCta:     { paddingVertical: 14, marginTop: 10 },
  emptyCtaText: { fontSize: 13, fontWeight: "800", letterSpacing: 1.1 },
});

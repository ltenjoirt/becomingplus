import React, { useMemo, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, Image, ScrollView,
  type NativeSyntheticEvent, type NativeScrollEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useToday } from "../../context/TodayContext";
import { useLocalDateKey } from "../../lib/dailyCycle";
import { summariseStreak } from "../../lib/identityStreak";
import { isFlowComplete } from "../../lib/todayFlow";
import { reflectionAvailability, minutesOfDay } from "../../lib/reflection";
import { ShareCardImage, type ShareCardHandle } from "../../components/ShareCardImage";
import { shareCardImage } from "../../lib/shareImage";
import { quoteCard } from "../../lib/shareCard";
import { useUser } from "../../context/UserContext";
import { haptic } from "../../lib/haptics";
import { useSavedCarry } from "../../lib/carrySaved";
import { useStartupResolved } from "../../lib/dailyStartup";
import {
  wordsToCarryStack, quoteSaveCard, quoteShareText, STACK_SIZE,
} from "../../lib/wordsToCarry";
import { WORDS_TO_CARRY_COPY, type ChristianQuote } from "../../constants/christianQuotes";
import { myLifeEnabled } from "../../constants/myLifeFlag";
import { MY_LIFE_COPY } from "../../constants/myLifeContent";

// ─────────────────────────────────────────────────────────────────────────────
// WORDS TO CARRY.
//
// One quote. One screen. One day.
//
//   ┌───────────────────────────┐
//   │  🔖  ⚙                    │
//   │         PATIENT           │
//   │                           │
//   │      WORDS TO CARRY       │
//   │                           │
//   │   "By perseverance the    │
//   │    snail reached the      │
//   │    ark."                  │
//   │                           │
//   │    — Charles Spurgeon     │
//   │                           │
//   │        ⤴      🔖          │
//   │  ▦  🔥                 ☾  │
//   └───────────────────────────┘
//
// ── What this replaced, and why ──────────────────────────────────────────────
//
// A vertical feed of nine cards rotating THOUGHT / TIP / SPEAK LIFE, all drawn
// from the day's identity. It read as a second devotional: the Foundation had
// already given Scripture, teaching and something practical for that same word
// an hour earlier, so the feed's job was to say the same things again in a
// different order.
//
// So the three kinds moved or went. SPEAK LIFE became a STEP of the Foundation,
// where an affirmation for the identity belongs — read what the verse means,
// then say it. THOUGHT and TIP are gone from this screen entirely; what is left
// is one quote from someone whose words outlived them, which is the one thing
// this screen could offer that the Foundation could not.
//
// ── It is not identity content ───────────────────────────────────────────────
//
// Deliberately. Everything else in Becoming+ is anchored to the word the user
// chose this morning, and this is the exception: a quote is worth carrying
// because of who said it and what they had lived through, not because it
// matches today's answer. The identity still sits at the top — it is why the
// user is here — but it does not select the quote.
//
// ── Fixed for the whole day ──────────────────────────────────────────────────
//
// A pure function of the local date key (see lib/wordsToCarry). Closing the app
// and reopening it at teatime finds the same words, because it is the same day
// — not because anything was written down.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * How far the four-square button sits above the bottom.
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

/**
 * Where "1 of 5" sits.
 *
 * Directly above the save and share row, close enough to read as part of the
 * same quiet cluster under the words and far enough not to crowd it.
 */
const COUNTER_LIFT = ACTIONS_LIFT + 44;

/** The even gap between share and heart. */
const ACTIONS_GAP = 24;

/** A long quote steps down a size rather than running past the fold. */
const LONG_QUOTE = 96;
/** Longer still — a paragraph rather than a sentence. */
const VERY_LONG_QUOTE = 190;

export default function CarryScreen() {
  const insets   = useSafeAreaInsets();
  const router   = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const dateKey = useLocalDateKey();          // re-renders at local midnight
  const { today, days, loading } = useToday();
  const { user } = useUser();
  const { saved, toggle } = useSavedCarry();
  // Whether this launch has decided where it is going (see lib/dailyStartup).
  const startupResolved = useStartupResolved();

  /**
   * The word the user chose this morning, shown and nothing more.
   *
   * It used to be tappable, opening the identity library so a different word's
   * feed could be browsed. The word is not decoration: it selects the quote
   * pool below it. What it no longer does is offer a preview of somebody
   * else's day — changing today's word happens in the Foundation, which is
   * where it means something.
   */
  const identity = today?.identity?.trim() ?? "";

  /**
   * Today's quote, from the pool tagged for the identity this day was built on.
   *
   * The same quote all day, on every launch — and a different pool the moment
   * the identity changes, because a quote is drawn from what somebody tagged
   * for that word rather than from the library at large (see lib/wordsToCarry).
   */
  const stack = useMemo(
    () => wordsToCarryStack(dateKey, identity, STACK_SIZE), [dateKey, identity]);

  // ── Which of the five is being read ───────────────────────────────────────
  //
  // The pager owns the scroll; this owns the counter and, more importantly,
  // which quote Save and Share act on. They must be the SAME quote the reader
  // is looking at — saving the first of five while reading the fourth is the
  // one bug this screen could have that the reader would not forgive.
  const pager = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const [viewportH, setViewportH] = useState(0);
  const pageH = viewportH || 1;

  // A new day or a new word is a different stack. Both the counter and the
  // scroll offset reset — resetting only one would leave "3 of 5" above the
  // first quote. Not animated: this is different content arriving, not the
  // reader moving through what they were already reading.
  const stackKey = `${dateKey}|${identity}`;
  const lastStackKey = useRef(stackKey);
  React.useEffect(() => {
    if (lastStackKey.current === stackKey) return;
    lastStackKey.current = stackKey;
    setIndex(0);
    pager.current?.scrollTo({ y: 0, animated: false });
  }, [stackKey]);

  const onPaged = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.y / pageH);
    if (next === index) return;
    haptic("light");          // the same light tap every other pager here uses
    setIndex(next);
  };

  // Clamped rather than trusted: a stack that shrinks (a shorter pool after an
  // identity change) must not leave the index pointing past the end.
  const current = Math.min(index, Math.max(0, stack.length - 1));
  const quote: ChristianQuote | null = stack[current] ?? null;

  const saveCard = useMemo(() => (quote ? quoteSaveCard(quote) : null), [quote]);
  const isSaved  = !!(saveCard && saved[saveCard.id]);

  // ── Share, declared here and not beside the handler that uses it ──────────
  //
  // Every hook in this component has to run on every render, and the early
  // return for the loading state is below. These two were originally written
  // next to `onShare`, which put them after that return — so a first render
  // (loading, hooks stop early) and the next one (loaded, two more hooks)
  // disagreed about the hook count, and React crashed with "Rendered more hooks
  // than during the previous render".
  const cardRef = React.useRef<ShareCardHandle>(null);
  const sharing = React.useRef(false);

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
  /** My Life — its own door, separate from the Foundation. Behind myLifeEnabled. */
  const openMyLife     = () => { haptic("light"); router.push("/my-life" as never); };

  /**
   * The one way into account controls.
   *
   * Becoming+ has no tab bar, so without this there is no route to Settings,
   * Sign Out or account deletion from the running app at all.
   */
  const openSettings = () => { haptic("light"); router.push("/settings" as never); };
  /** Where the bookmarks go — affirmations from the Foundation, and quotes. */
  const openSaved    = () => { haptic("light"); router.push("/saved" as never); };

  // Derived, never stored — see lib/identityStreak. A day counts only once its
  // whole flow reached "complete", and the records are keyed by local date, so
  // reopening the day cannot count it twice.
  const streak = useMemo(
    () => summariseStreak(days.filter(isFlowComplete).map(d => d.date), dateKey),
    [days, dateKey],
  );

  // Reflection is a separate end-of-day experience: available once the morning
  // flow is finished, live from the hour chosen in Settings. It never feeds the
  // streak — see lib/todayFlow's isFlowComplete.
  const reflect = useMemo(
    () => reflectionAvailability({
      state: today ?? null,
      reflectionTime: user?.reflectionTime,
      minutesNow: minutesOfDay(new Date()),
    }),
    [today, user?.reflectionTime],
  );

  const onSave = () => {
    if (!saveCard) return;
    haptic(isSaved ? "light" : "success");
    // No identity: a quote is not carried FOR a word, and storing today's
    // identity beside it would make the Saved page claim a connection that was
    // never there.
    toggle(saveCard, null);
  };

  const onShare = async () => {
    // A ref, not state: the share sheet takes a moment to appear and a second
    // tap in that window would write and open a second one.
    if (!quote || sharing.current) return;
    sharing.current = true;
    haptic("light");
    try {
      await shareCardImage({
        toPng: async () => (await cardRef.current?.toPng()) ?? null,
        // WORDS TO CARRY, the quote and the speaker — the card the user is
        // looking at, without the buttons around it.
        spec: quoteCard(quote.text, quote.speaker),
        // Only if the image cannot be produced at all. It still carries the
        // attribution: words without their speaker is the one thing a quote
        // must never be shared as.
        fallbackText: quoteShareText(quote),
      });
    } finally {
      sharing.current = false;
    }
  };

  // ── Before anything is known ──────────────────────────────────────────────
  //
  // Two moments where this screen must draw NOTHING rather than draw its
  // content:
  //
  //   • today's record is still loading
  //   • it has loaded with no identity, and the launch has not yet decided
  //     whether the Foundation is opening over this screen
  //
  // In both, the screen holds the painted background — the same ground the
  // splash fades into, which is what makes the handover read as one continuous
  // load rather than a flash of a card that is about to be covered.
  if (loading || (!identity && !startupResolved)) {
    return <View style={S.screen} />;
  }

  return (
    <View style={[S.screen, { paddingTop: insets.top }]}>
      {/* ── The identity ──────────────────────────────────────────────────
          Above the quote and never moving: it is why the user is here. It does
          not select the quote and is not presented as though it does — no
          chevron, no press state, because there is nothing behind it now. */}
      <Header colors={colors} S={S} onSettings={openSettings} onSaved={openSaved}>
        {!!identity && (
          <Text style={S.headerIdentity}>{identity.toUpperCase()}</Text>
        )}
      </Header>

      {stack.length > 0 ? (
        <>
          {/* ── The day's quotes, one screen each ────────────────────────
              A paging ScrollView, exactly as the Foundation feed uses: vertical
              paging is what it does natively, including the rubber-band at both
              ends and the momentum that makes a flick feel like a flick. Each
              page is the measured viewport height, so a swipe always lands
              square on one quote and never leaves the next one peeking. */}
          <ScrollView
            ref={pager}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            decelerationRate="fast"
            onLayout={e => setViewportH(e.nativeEvent.layout.height)}
            onMomentumScrollEnd={onPaged}
            scrollEventThrottle={16}
            style={{ flex: 1 }}
          >
            {stack.map((q, i) => (
              <View key={q.id} style={{ height: pageH }}>
                <QuoteCard
                  quote={q}
                  position={i + 1}
                  total={stack.length}
                  colors={colors}
                  S={S}
                />
              </View>
            ))}
          </ScrollView>

          {/* ── 1 of 5 ───────────────────────────────────────────────────
              Above the save and share row, in the same quiet grey as the
              speaker. A single stack of one — an identity with one eligible
              quote — has nothing to count, so it is not drawn. */}
          {stack.length > 1 && (
            <View style={[S.counter, { bottom: insets.bottom + COUNTER_LIFT }]} pointerEvents="none">
              <Text style={S.counterText}>{`${current + 1} of ${stack.length}`}</Text>
            </View>
          )}
        </>
      ) : (
        <View style={S.empty}>
          <Text style={S.emptyTitle}>{WORDS_TO_CARRY_COPY.empty}</Text>
        </View>
      )}

      {/* ── Today's Foundation ─────────────────────────────────────────────
          One button, one destination. Bottom-left, below the centred save and
          share row and clear of the quote in the middle of the screen.

          It is NOT a menu. Four squares open the Foundation and nothing
          else — the day's structured grounding, which the user can come back
          to whenever they want. */}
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

      {/* Drawn off-screen purely so Share has something to export. It is
          never visible and never part of the layout — the card the user reads
          is the one above, which is unchanged. */}
      {!!quote && (
        <ShareCardImage ref={cardRef} spec={quoteCard(quote.text, quote.speaker)} />
      )}

      {/* ── Reflect on today ──────────────────────────────────────────────
          The evening half of the day, offered once the morning flow is done.
          Before the reflection time chosen in Settings it is deliberately inert
          — the point of choosing an hour is that the app waits until it. After
          that hour it is live, and once written it says so and reopens for
          editing. */}
      {reflect.state !== "not-yet" && (
        <Pressable
          onPress={() => { if (reflect.state !== "waiting") router.push("/reflect" as never); }}
          disabled={reflect.state === "waiting"}
          hitSlop={10}
          style={[
            S.reflectBtn,
            { bottom: insets.bottom + FOUNDATION_LIFT },
            reflect.state === "waiting" && { opacity: 0.55 },
          ]}
          accessibilityRole="button"
          accessibilityState={{ disabled: reflect.state === "waiting" }}
          // The words the pill used to show. Still said, just not drawn.
          accessibilityLabel={reflect.label}
        >
          <Ionicons
            name={reflect.state === "done" ? "checkmark-circle" : "moon-outline"}
            size={19}
            color={reflect.state === "ready" ? colors.primary : colors.mutedForeground}
          />
        </Pressable>
      )}

      {/* ── The streak ───────────────────────────────────────────────────
          Beside the four-square button, same size, background, border and
          lift — one line along the bottom edge. */}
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

      {/* ── My Life ──────────────────────────────────────────────────────
          The streak's mirror on the right — same circle, fill, hairline and
          lift — so the bottom row stays one set of controls. A separate door:
          the four squares still open the Foundation and nothing else.
          Development builds only until MY_LIFE_RELEASED (constants/myLifeFlag). */}
      {myLifeEnabled() && (
        <Pressable
          onPress={openMyLife}
          hitSlop={10}
          style={[S.myLifeBtn, { bottom: insets.bottom + FOUNDATION_LIFT }]}
          accessibilityRole="button"
          accessibilityLabel={MY_LIFE_COPY.buttonLabel}
        >
          <Ionicons name="leaf-outline" size={19} color={colors.foreground} />
        </Pressable>
      )}

      {/* ── Save and share ───────────────────────────────────────────────
          Together, centred, and directly under the words they act on — share
          on the left, heart on the right. They belong to the card, so they
          sit with it rather than in the corners of the screen with the
          controls that leave it. */}
      {!!quote && (
        <View style={[S.actions, { bottom: insets.bottom + ACTIONS_LIFT }]}>
          <Pressable onPress={onShare} hitSlop={14} style={S.actionBtn}
            accessibilityRole="button" accessibilityLabel="Share this quote">
            <Ionicons name="share-outline" size={22} color={colors.mutedForeground} />
          </Pressable>

          <Pressable onPress={onSave} hitSlop={14} style={S.actionBtn}
            accessibilityRole="button"
            accessibilityState={{ selected: isSaved }}
            accessibilityLabel={isSaved ? "Saved. Tap to remove." : "Save this quote"}>
            {/* A HEART, not a bookmark — and deliberately a different mark from
                the bookmark in the header. That one is a door to the Saved
                collection; this one is the act of saving THIS quote. Same size
                and position as before, so the pair is unchanged. Filled in the
                brand blue once saved, outlined until then. */}
            <Ionicons
              name={isSaved ? "heart" : "heart-outline"}
              size={22}
              color={isSaved ? colors.primary : colors.mutedForeground}
            />
          </Pressable>
        </View>
      )}
    </View>
  );
}

/**
 * The screen's own header — the identity, and the two doors.
 *
 * No back arrow: this is where the app opens, so there is nothing behind it.
 */
function Header({ children, colors, S, onSettings, onSaved }: {
  children?: React.ReactNode;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
  /** Opens Settings. Rendered on every state of this screen. */
  onSettings?: () => void;
  /** Opens Saved. Beside Settings, for the same reason: there is no tab bar. */
  onSaved?: () => void;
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
          button is here. */}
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

      {/* ── The way to Saved ───────────────────────────────────────────────
          Where the bookmarks go — this screen's quotes, and the Foundation's
          affirmations. Sits to the LEFT of the gear on the same top-right
          corner, absolute for the same reason: the identity underneath must
          stay centred whatever else is in the header. */}
      {!!onSaved && (
        <Pressable
          onPress={onSaved}
          hitSlop={12}
          style={({ pressed }) => [S.savedBtn, pressed && { opacity: 0.5 }]}
          accessibilityRole="button"
          accessibilityLabel="Saved"
        >
          <Ionicons name="bookmark-outline" size={19} color={colors.mutedForeground} />
        </Pressable>
      )}
    </View>
  );
}

/**
 * The quote, centred, with the whole screen to itself.
 *
 * WORDS TO CARRY sits above it as a small heading — it says what the reader is
 * about to read — and the speaker sits beneath, because a quote without its
 * attribution is just a sentence someone typed.
 *
 * The portrait is drawn only when a properly licensed local asset ships with
 * the quote. Nothing is fetched: a remote portrait would put a network request
 * and a stranger's copyright into the middle of the calmest screen in the app.
 */
function QuoteCard({ quote, position, total, colors, S }: {
  quote: ChristianQuote;
  /** Which of the day's quotes this is, 1-based. Spoken, not drawn. */
  position: number;
  total: number;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={S.page}
      // Read in the order it is drawn, so a screen reader hears the heading,
      // the quote and then who said it — exactly as a reader does.
      accessible accessibilityLabel={
        // The position is spoken so a screen-reader user knows there are more
        // below — the visual counter is the sighted half of the same fact.
        `${WORDS_TO_CARRY_COPY.label}. ${position} of ${total}. ${quote.text} ${quote.speaker}.`
      }>
      <Text style={[S.kind, { color: colors.primaryText }]}>
        {WORDS_TO_CARRY_COPY.label}
      </Text>

      <Text style={[
        S.prompt,
        quote.text.length > LONG_QUOTE && S.promptLong,
        quote.text.length > VERY_LONG_QUOTE && S.promptVeryLong,
      ]}>
        {`“${quote.text}”`}
      </Text>

      <View style={S.speaker}>
        {!!quote.image && (
          <Image source={quote.image} style={S.speakerImage} accessibilityIgnoresInvertColors />
        )}
        <Text style={S.speakerName}>{`— ${quote.speaker}`}</Text>
      </View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background },

  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingBottom: 4, height: 52,
  },
  headerMiddle: { flex: 1, alignItems: "center" },
  // Subtle on purpose: it is the reason for the screen, not the content of it.
  headerIdentity: {
    fontSize: 12, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 2.4, textAlign: "center",
  },

  // ── The card ──────────────────────────────────────────────────────────────
  // Centred both ways, with generous side margins. The margins are the design:
  // a shorter line is read more slowly, which is the point of the screen.
  page: {
    flex: 1,
    justifyContent: "center", alignItems: "center",
    paddingHorizontal: 38, paddingBottom: 56,
  },

  prompt: {
    fontSize: 27, lineHeight: 39, fontWeight: "700", color: c.foreground,
    letterSpacing: -0.5, textAlign: "center",
  },
  promptLong:     { fontSize: 23, lineHeight: 34 },
  promptVeryLong: { fontSize: 20, lineHeight: 30 },

  // Above the words, so the gap belongs underneath it. Small enough that it
  // introduces the sentence rather than competing with it.
  kind: {
    fontSize: 10, fontWeight: "800", letterSpacing: 2, marginBottom: 28,
  },

  // ── 1 of 5 ────────────────────────────────────────────────────────────────
  // Centred, quiet, and the same grey as the speaker: it is a position, not a
  // piece of the writing. Full width so it stays centred whatever it reads.
  counter: {
    position: "absolute", left: 0, right: 0,
    alignItems: "center",
  },
  counterText: {
    fontSize: 12, fontWeight: "600", letterSpacing: 0.6,
    color: c.mutedForeground, opacity: 0.75,
  },

  /* Beneath the quote, quiet, and never mistaken for part of it. */
  speaker: {
    flexDirection: "row", alignItems: "center", gap: 10, marginTop: 26,
  },
  /* Only drawn when a licensed local portrait ships with the quote. */
  speakerImage: { width: 28, height: 28, borderRadius: 14 },
  speakerName: {
    fontSize: 14, fontWeight: "600", color: c.mutedForeground, letterSpacing: 0.2,
  },

  // ── The bottom row ────────────────────────────────────────────────────────
  // The app's own surface language — card, hairline border, soft lift.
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
  /* The evening entry point. Identical to the two on the left — same 44pt
     circle, same card fill, same hairline, same lift — mirrored to the right
     edge, so the bottom row reads as one set of controls. */
  reflectBtn: {
    position: "absolute", right: 20,
    width: 44, height: 44, borderRadius: 22,
    alignItems: "center", justifyContent: "center",
    backgroundColor: c.card,
    borderWidth: StyleSheet.hairlineWidth, borderColor: c.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08, shadowRadius: 10, elevation: 3,
  },

  /* My Life: the streak button mirrored to the right, one lane in from the
     moon — identical in every respect but its position. */
  myLifeBtn: {
    position: "absolute", right: 76,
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
  /* Beside the gear, one button-width to its left, same size and hit area. */
  savedBtn: {
    position: "absolute", right: 56, top: 4,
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

  // ── Nothing to show ───────────────────────────────────────────────────────
  // Not reachable with content shipped; drawn rather than crashed.
  empty: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 38, gap: 12,
  },
  emptyTitle: {
    fontSize: 24, lineHeight: 32, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.5, textAlign: "center",
  },
});

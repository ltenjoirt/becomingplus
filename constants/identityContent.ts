import type { CarryKind } from "./carryContent";
import type { IdentityWord } from "./todayContent";

// ─────────────────────────────────────────────────────────────────────────────
// The identity content library — one identity, four groups.
//
//   foundationScriptures   Today's Foundation ONLY. Never the feed.
//   quotes                 → THOUGHT cards
//   affirmations           → SPEAK LIFE cards
//   tips                   → TIP cards
//
// This is the shape every Becoming+ identity will be written into, one at a
// time. Patient is first. An identity that is not here yet still works — see
// "Adding an identity" below — so the library can be filled in over weeks
// without a half-migrated app in the meantime.
//
// ── Scripture is structurally separated, not merely by convention ────────────
//
// `foundationScriptures` is the only place an identity's Scripture lives, and
// the scrolling feed cannot read it. That is enforced three ways:
//
//   1. `feedContentFor()` returns a type — `FeedContent` — that does not have
//      the field on it. There is nothing to reach.
//   2. `lib/carryFeed` imports `feedContentFor` and nothing else from here, so
//      the field is not in scope in the module that builds the feed.
//   3. A test asserts the feed module never names `foundationScriptures`, and
//      that no card the feed produces came from it.
//
// A rule that only exists in a comment gets broken by the next person in a
// hurry. This one is a type, an import boundary and a test.
//
// ── Scripture is referenced, never written ───────────────────────────────────
//
// `foundationScriptures` holds PASSAGE IDS (constants/proverbs, or the
// broader-Bible pool in constants/identityScripture), never verse text. The app
// has one proofread copy of every verse and this file does not become a second.
// Resolve an id with `anyScriptureById` from lib/identityScripture.
//
// ── Adding an identity ───────────────────────────────────────────────────────
//
// Add one entry to IDENTITY_CONTENT. Nothing else changes:
//
//   Kind: {
//     foundationScriptures: ["p031", "ver_34"],
//     quotes:       ["…", "…"],
//     affirmations: ["…", "…"],
//     tips:         ["…", "…"],
//   },
//
// Identities with no entry fall back to the legacy table in
// constants/carryContent, so the feed keeps working for all forty from the
// first day of the migration to the last.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The standard every identity's content is held to.
 *
 * Patient is the reference implementation and these are the rules it was
 * audited against. `__tests__/identityContent.test.ts` runs them over EVERY
 * entry in IDENTITY_CONTENT, so the next identity written cannot quietly fall
 * below the bar the first one set.
 */
export const CONTENT_STANDARD = {
  /** Minimum entries in each of the four pools. */
  min: 8,
  /**
   * TIP shares THOUGHT's higher floor — see minThoughts below.
   */
  minTips: 10,
  /** SPEAK LIFE shares the same floor. */
  minAffirmations: 10,
  /**
   * THOUGHT has its own, higher floor.
   *
   * It is the pool the Carry feed leans on hardest and the one the user reads
   * as "a short piece of wisdom to carry", so it was raised to ten while the
   * other three stayed at eight. Kept as a separate number rather than lifting
   * `min`, so raising the bar for one pool does not silently demand new
   * Scripture, Tips and Speak Life lines for all fifty-three identities.
   */
  minThoughts: 10,
  /**
   * The longest a card may be.
   *
   * A card gets a whole screen and about three seconds. Patient's longest is
   * 73; this is the ceiling, not the target.
   */
  maxLength: 96,
  /**
   * Above this, two entries are saying the same thing (see `carrySimilarity`).
   * Held across an identity's own pools AND the theme pools it draws on.
   */
  maxSimilarity: 0.45,
} as const;

/** A passage id in constants/proverbs, or in the broader-Bible pool. */
export type ScriptureId = string;

/**
 * The three groups the scrolling feed draws from.
 *
 * Deliberately its own type: `feedContentFor` returns THIS, so a caller
 * building the feed has no field for Scripture to reach for.
 */
export type FeedContent = {
  /** Short statements to hold. Shown as THOUGHT. */
  quotes: readonly string[];
  /** First-person lines to say. Shown as SPEAK LIFE. */
  affirmations: readonly string[];
  /** Small concrete ways to live the word today. Shown as TIP. */
  tips: readonly string[];
};

/**
 * ── The official Becoming+ identity-content model ───────────────────────────
 *
 *   IDENTITY
 *     → Foundation Scripture pool   passage ids, Today's Foundation only
 *     → Thought pool                `quotes`,       shown as THOUGHT
 *     → Speak Life pool             `affirmations`, shown as SPEAK LIFE
 *     → Tip pool                    `tips`,         shown as TIP
 *
 * Every identity gets its OWN curated content in all four. What each pool is
 * for, as settled by the Patient audit:
 *
 *   THOUGHT      A statement about becoming this word. Understandable with no
 *                context, useful in a real day, never a question, and never
 *                generic motivation. Original and unattributed — attribute only
 *                a source that is known and reliable, and never invent one. An
 *                unattributed original beats a falsely attributed quote.
 *   SPEAK LIFE   First person, present tense, natural to say out loud. It must
 *                sound like something a person would actually say over
 *                themselves, not a slogan.
 *   TIP          Something to DO today. A concrete behaviour with a moment
 *                attached — not advice, not a principle, not a task to tick.
 *
 * ── An identity is not selectable until its pools are full ──────────────────
 *
 * Being in the Identity Library means it can be BROWSED. Appearing in the daily
 * picker (constants/todayContent) additionally requires its own LIVE actions
 * and Speak Life line, so a committed identity never borrows another's
 * practice. Content first, then the picker entry.
 */
export type IdentityContent = FeedContent & {
  /**
   * Today's Foundation only.
   *
   * An empty list means "no curated Scripture for this identity yet" — the
   * Foundation keeps using the theme matcher it already uses
   * (lib/identityScripture), which every identity has always relied on.
   */
  foundationScriptures: readonly ScriptureId[];
};

/**
 * Which card kind each feed group is shown as.
 *
 * The GROUP is what the content is; the KIND is what the card says above it.
 * Keeping them as two names with one mapping means a label can be renamed
 * without touching a single line of content — which is exactly what happened
 * when PRACTICE became TIP.
 */
export const FEED_GROUP_KIND: Record<keyof FeedContent, CarryKind> = {
  quotes:       "thought",
  affirmations: "speak_life",
  tips:         "tip",
};

/** The order groups are read in when the feed is built. */
export const FEED_GROUPS = ["quotes", "tips", "affirmations"] as const;

/**
 * The library. One entry per identity, added one identity at a time.
 *
 * `Partial` on purpose: an identity that has not been written yet is ABSENT,
 * not empty. Absent falls back to the legacy table; empty would mean "this
 * identity genuinely has nothing", which is never true and would show an empty
 * feed to whoever chose it.
 */
export const IDENTITY_CONTENT: Partial<Record<IdentityWord, IdentityContent>> = {
  // ── PATIENT ───────────────────────────────────────────────────────────────
  //
  // The first identity written into this structure. Eight of each feed group,
  // so a day draws nine cards from twenty-four and the same person choosing
  // Patient twice in a week does not read the same words twice.
  Patient: {
    // ── Today's Foundation ────────────────────────────────────────────────
    //
    // Passage IDS, never verse text — resolve with `anyScriptureById`. Every
    // one of these is tagged `patience` in the library it comes from, so the
    // list agrees with the theme matcher rather than overriding it with a
    // different idea of what patience is about.
    //
    // Ordered by how squarely each speaks to patience itself: slow to anger,
    // overlooking an offence, being still, not giving up. Nothing here is a
    // verse about waiting that is really about money or work.
    foundationScriptures: [
      "p011",     // Proverbs 14:29 — slow to anger has great understanding
      "p012",     // Proverbs 19:11 — discretion, overlooking an offence
      "p004",     // Proverbs 16:32 — better than the mighty
      "ver_04",   // James 1:19 — swift to hear, slow to speak, slow to anger
      "ver_11",   // Psalm 46:10 — be still
      "ver_33",   // 1 Corinthians 13:4 — love is patient
      "ver_05",   // Galatians 6:9 — do not grow weary
      "ver_35",   // Ecclesiastes 3:1 — a season for everything
    ],

    // ── The feed ──────────────────────────────────────────────────────────
    //
    // Statements to hold. First person or plain assertion, never a question,
    // and short enough to take in at a glance.
    quotes: [
      "The pause before I answer is where patience actually happens.",
      "Nothing urgent gets better because I rushed it.",
      "Patience is not doing nothing. It is choosing when to move.",
      "Most of what feels urgent is just loud.",
      "Waiting well is a skill, not a personality.",
      "Hurry turns small problems into emergencies.",
      "The delay is not the problem. My hurry is.",
      "Rushing a person is a way of telling them they do not matter.",
      "Not everything needs your immediate reaction.",
      "You can be frustrated without becoming reactive.",
      "Waiting well is part of becoming patient.",
    ],

    // Small and concrete — a way to be patient for ten seconds, not an
    // assignment. Nothing counts these and nothing checks them off.
    tips: [
      "The next time you want to reply fast today, count to ten first.",
      "Let someone finish a sentence you could have finished for them.",
      "Pick the longer queue on purpose and see how it feels.",
      "Wait a full breath after someone stops speaking before you answer.",
      "Leave one message unanswered until this evening.",
      "When something takes longer than it should today, say nothing about it.",
      "If a message makes you angry, wait an hour before you reply.",
      "When you hit traffic or a queue today, put your phone away and just wait.",
      "Let the person behind you go first at least once today.",
      "When you feel rushed, slow your breathing before you respond.",
      "Give people a little more time than you think they should need.",
    ],

    // First person, present tense, short enough to say out loud or think.
    affirmations: [
      "I am becoming more patient.",
      "I do not have to react immediately.",
      "I can hold my tongue and still be heard.",
      "I can control my response even when I cannot control the situation.",
      "I choose peace over urgency.",
      "I can let this take the time it needs.",
      "I am not in a hurry with people.",
      "I can wait without resenting the wait.",
      "I will listen before I respond.",
      "I am becoming someone people do not feel rushed by.",
      "I am learning to give people the time I would want myself.",
    ],
  },
  // ── FAITHFUL ──────────────────────────────────────────────────────────────
  //
  // Consistency, reliability, keeping commitments, perseverance. The identity
  // of the unremarkable ninetieth day — deliberately NOT about surrender
  // (Trusting) or about acting on conviction (Obedient).
  Faithful: {
    foundationScriptures: [
      "ver_29",   // Luke 16:10 — faithful in little, faithful in much
      "p024",     // Proverbs 24:16 — falls seven times and rises again
      "p038",     // Proverbs 13:4 — the soul of the diligent
      "ver_47",   // Proverbs 20:4 — the sluggard does not plough
      "ver_16",   // Proverbs 21:5 — the plans of the diligent
      "ver_12",   // Colossians 3:23 — work heartily, as for the Lord
      "p047",     // Proverbs 20:11 — a child is known by his doings
      "p039",     // Proverbs 14:23 — in all labour there is profit
    ],
    quotes: [
      "Consistency matters most when nobody is watching.",
      "Faithful is what discipline looks like on a boring day.",
      "Most of what matters is repeated, not achieved.",
      "A promise kept quietly is still a promise kept.",
      "Nobody sees the ninetieth time. It still counts.",
      "Being trusted is built one unremarkable day at a time.",
      "Finishing is a habit, not a mood.",
      "The work nobody claps for is most of the work.",
      "Faithfulness is what nobody applauds and everybody depends on.",
      "Staying is its own kind of strength.",
      "The days that feel pointless are the ones that build it.",
    ],
    tips: [
      "Finish one small responsibility today that you have been putting off.",
      "Do the unremarkable thing you would do if someone were watching.",
      "Repeat one thing today that you managed yesterday.",
      "Send the update you promised someone, before they have to ask.",
      "If you skipped something yesterday, do that one first today.",
      "Show up to the thing you said yes to, even though you would rather not.",
      "Leave one task finished properly rather than three of them started.",
      "Put one recurring commitment in your calendar before the day ends.",
      "When you cannot see what God is doing, be faithful with what is already in front of you.",
      "When results are slow, measure the week by what you kept doing.",
      "Before quitting something good, wait for a day when you are not tired.",
    ],
    affirmations: [
      "I will keep showing up even when I do not feel like it.",
      "I am faithful in the small things.",
      "I keep going when it is quiet.",
      "I do not quit because it got boring.",
      "I can be counted on today.",
      "I will do this again tomorrow.",
      "I keep my word when it costs me.",
      "I would rather be steady than fast.",
      "I am learning to trust God even when I cannot see the outcome.",
      "I can be faithful with what God has placed in front of me today.",
      "I am learning that quiet faithfulness still counts.",
    ],
  },

  // ── TRUSTING ──────────────────────────────────────────────────────────────
  //
  // Surrendering control, relying on God, moving without every answer. Where
  // Faithful is about what I keep doing, this is about what I stop holding.
  Trusting: {
    foundationScriptures: [
      "ver_01",   // Proverbs 3:5 — trust with all your heart, lean not on your own understanding
      "p201",     // Proverbs 2:6 — the Lord gives wisdom
      "ver_23",   // Matthew 6:34 — do not be anxious for tomorrow
      "p3001",    // Proverbs 30:5 — a shield to those who take refuge in him
      "ver_50",   // Psalm 37:7 — rest in the Lord, wait patiently
      "ver_38",   // 1 Peter 5:6 — humble yourselves under his mighty hand
      "p044",     // Proverbs 16:3 — commit your works to the Lord
      "ver_39",   // Isaiah 40:31 — those who wait on the Lord renew their strength
    ],
    quotes: [
      "I do not need to see the whole road to take the next step.",
      "Control was never mine to lose.",
      "Some things are only carried well with open hands.",
      "Worry is planning for a day that has not asked for me yet.",
      "Not knowing is not the same as not being held.",
      "The next step is the only one I have been given.",
      "Faith is what happens after the plan runs out.",
      "I was never the one holding this together.",
      "Trust is what is left when you stop arranging the outcome.",
      "Some things were never yours to hold together.",
      "Anxiety is the tax you pay for trying to control tomorrow.",
    ],
    tips: [
      "Name one thing you are trying to control today, and deliberately leave it alone.",
      "Make one decision today with the information you already have.",
      "When you catch yourself rehearsing a worry, say the next step out loud instead.",
      "Ask God for the next step today rather than for the whole plan.",
      "Delay one contingency plan by a day and see whether you needed it.",
      "Put down the thing you keep checking, for one full hour.",
      "Tell someone one thing you are uncertain about instead of pretending you are not.",
      "Write the outcome you fear, then write what you will do either way.",
      "When worry starts looping, name the part that is yours and leave the rest.",
      "Before trying to fix an outcome, ask whether it was ever yours to arrange.",
      "When plans fall through, give it a day before deciding what it means.",
    ],
    affirmations: [
      "I can move forward without knowing every answer.",
      "I do not need to be in charge for this to be alright.",
      "I will take the next step and leave the rest.",
      "I do not have to solve tomorrow today.",
      "I am held even when I cannot see it.",
      "I can rest and still be responsible.",
      "I trust God with the part I cannot fix.",
      "I would rather be led than in charge.",
      "I am learning to loosen my grip on what I cannot hold.",
      "I can rest without having the whole answer.",
      "I do not have to control this in order to be safe.",
    ],
  },

  // ── OBEDIENT ──────────────────────────────────────────────────────────────
  //
  // Acting on what God asks, doing right when it is inconvenient. Trusting is
  // about releasing; this is about moving — the cost is the distinguishing mark.
  Obedient: {
    foundationScriptures: [
      "ver_27",   // James 2:17 — faith without works is dead
      "ver_03",   // Micah 6:8 — do justly, love mercy, walk humbly
      "ver_25",   // Psalm 119:105 — your word is a lamp to my feet
      "p101",     // Proverbs 1:7 — the fear of the Lord is the beginning of knowledge
      "p014",     // Proverbs 28:13 — whoever confesses and forsakes finds mercy
      "p040",     // Proverbs 21:2 — the Lord weighs the hearts
      "ver_48",   // 1 Corinthians 10:31 — whatever you do, do all to the glory of God
      "p020",     // Proverbs 12:22 — those who deal truly are his delight
    ],
    quotes: [
      "Obedience is what I do with the thing I already know.",
      "Delayed obedience is a decision too.",
      "The right thing rarely arrives at a convenient hour.",
      "What I obey when it is inconvenient is what I actually believe.",
      "Small obedience is still obedience.",
      "A conviction I have not acted on is just an opinion.",
      "The cost is usually the point.",
      "I do not need a better reason than that it is right.",
      "Obedience is rarely a mystery. It is usually a delay.",
      "Delayed obedience keeps a settled decision open.",
      "Doing it before you understand it is still doing it.",
    ],
    tips: [
      "Do the one thing today you already know you are supposed to do.",
      "Act on the conviction you have been postponing this week.",
      "Say yes to the inconvenient right thing once today.",
      "Return, repay or repair one thing you have been avoiding.",
      "When you notice a small compromise today, stop it in the moment.",
      "Do the right thing before working out whether it is fair.",
      "Tell the truth today in the one place you have been managing it.",
      "Act on the first prompting today instead of negotiating with it.",
      "When you already know the right thing, act before the reasons to delay arrive.",
      "Before asking for more clarity, check whether you are avoiding the clarity you have.",
      "When obedience feels costly, look at the next step rather than the whole road.",
    ],
    affirmations: [
      "I will do what is right even when it costs me something.",
      "I will act on what I already know.",
      "I do not need to feel like it to do it.",
      "I will not wait for a more convenient time.",
      "I choose obedience over comfort today.",
      "I will follow through on what God has already shown me.",
      "I would rather be right with God than easy with myself.",
      "I can obey before I understand.",
      "I am learning that trust often looks like doing it anyway.",
      "I am becoming someone who does not need to be told twice.",
      "I can say yes before it becomes convenient.",
    ],
  },

  // ── PRAYERFUL ─────────────────────────────────────────────────────────────
  //
  // Bringing things to God, listening, gratitude, dependence. The others are
  // about what I do; this is about who I talk to first.
  Prayerful: {
    foundationScriptures: [
      "ver_44",   // Philippians 4:6 — in everything, by prayer with thanksgiving
      "p901",     // Proverbs 9:10 — the knowledge of the Holy One is understanding
      "p041",     // Proverbs 15:33 — the fear of the Lord is the instruction of wisdom
      "p016",     // Proverbs 15:22 — in a multitude of counsellors they are established
      "p010",     // Proverbs 12:15 — the wise listens to counsel
      "p003",     // Proverbs 18:13 — he who answers before he hears
      "ver_07",   // Matthew 6:21 — where your treasure is, there your heart is
      "p046",     // Proverbs 17:28 — even a fool, when he keeps silent, is counted wise
    ],
    quotes: [
      "Prayer is where I stop carrying it alone.",
      "I talk to everyone about it except the One who can move it.",
      "Gratitude is prayer with the volume down.",
      "Dependence is not weakness. It is accuracy.",
      "The first conversation shapes every one after it.",
      "Silence is part of listening, not the absence of it.",
      "A prayed-about decision is a lighter one.",
      "What I bring to God I stop rehearsing alone.",
      "Prayer is where the day gets ordered before it starts.",
      "Talking to God first changes who you talk to next.",
      "A prayed-about worry weighs less than a rehearsed one.",
    ],
    tips: [
      "Before checking your phone after waking up, spend one minute talking to God.",
      "Pray for one person by name today, about something specific.",
      "Before the hard conversation today, stop and pray for thirty seconds.",
      "Write down three things you are thankful for before you ask for anything.",
      "Sit in silence for two minutes today without asking for anything.",
      "When worry arrives today, turn the sentence into a prayer.",
      "Pray about the decision you were about to make on your own.",
      "End today by naming one thing God did that you nearly missed.",
      "Do not wait for the perfect words. Talk to God honestly about what is in front of you.",
      "When you are waiting somewhere, use the gap to pray instead of scrolling.",
      "Before you open your phone in the morning, give the first minute to God.",
    ],
    affirmations: [
      "I will bring this to God before I carry it by myself.",
      "I do not have to figure this out alone.",
      "I will thank God before I ask him for anything.",
      "I can be still long enough to listen.",
      "I will pray about it before I talk about it.",
      "I depend on God, and that is not weakness.",
      "I will ask before I act today.",
      "I bring the whole day to God, not only the hard part.",
      "I am becoming someone who brings things to God before carrying them alone.",
      "I can talk to God honestly, even without the right words.",
      "I am learning to make prayer my first response.",
    ],
  },

  // ── COURAGEOUS ────────────────────────────────────────────────────────────
  //
  // Acting rightly despite fear, discomfort or opposition. Obedient is about
  // cost; this is about fear — the thing in the way is nerve, not convenience.
  Courageous: {
    foundationScriptures: [
      "ver_45",   // 2 Timothy 1:7 — not a spirit of fear, but of power
      "ver_42",   // Matthew 5:16 — let your light shine before men
      "p019",     // Proverbs 22:1 — a good name is more desirable than riches
      "ver_30",   // Proverbs 28:13 — confesses and forsakes them shall obtain mercy
      "ver_10",   // Romans 12:2 — do not be conformed to this world
      "p201",     // Proverbs 2:6 — the Lord gives wisdom
      "p047",     // Proverbs 20:11 — known by his doings
      "p040",     // Proverbs 21:2 — the Lord weighs the hearts
    ],
    quotes: [
      "Courage does not remove fear. It decides fear does not get the final vote.",
      "Courage is usually quieter than I expect it to be.",
      "The small choice is the whole thing.",
      "Waiting to feel ready is how the decision gets made for me.",
      "Most of what I am avoiding is smaller than the avoiding.",
      "Being the only one saying it is not proof of being wrong.",
      "The hard conversation gets more expensive the longer I hold it.",
      "Brave is something I do, not something I am.",
      "Courage is rarely loud. It is usually just going anyway.",
      "The fear does not have to leave before you move.",
      "Brave is what you look like from outside while still afraid.",
    ],
    tips: [
      "Do one thing today you have been avoiding because you fear the outcome.",
      "Send the message you have been drafting in your head all week.",
      "Say the thing you have been softening, kindly and plainly, today.",
      "Ask the question you have been afraid to ask.",
      "Make the phone call you keep turning into an email.",
      "Put your name to the opinion you have been hedging.",
      "Volunteer for the thing nobody in the room wants to do.",
      "Admit one mistake today before anybody else finds it.",
      "When you catch yourself rehearsing reasons to wait, treat that as the signal to move.",
      "Before a hard conversation, decide your first sentence and let the rest follow.",
      "When fear shows up, name what you are actually afraid of, not the whole situation.",
    ],
    affirmations: [
      "I can be afraid and still take the right step.",
      "I can do the thing that scares me.",
      "I move while the fear is still there.",
      "I will say the true thing even if my voice shakes.",
      "I do not need to feel ready to begin.",
      "I would rather be uncomfortable than dishonest.",
      "I can stand alone on this if I have to.",
      "I will not let fear make this decision.",
      "I can be afraid and still move forward.",
      "I do not need perfect confidence before I take the next step.",
      "I am becoming someone who does hard things while still afraid.",
    ],
  },

  // ── HOPEFUL ───────────────────────────────────────────────────────────────
  //
  // Expecting God to keep working, refusing despair, looking past the current
  // circumstance. Trusting releases the outcome; this one expects a good one.
  Hopeful: {
    foundationScriptures: [
      "ver_18",   // Hebrews 12:11 — afterward it yields peaceable fruit
      "ver_41",   // Galatians 5:22 — the fruit of the Spirit
      "p025",     // Proverbs 13:11 — he who gathers by labour increases
      "p006",     // Proverbs 21:5 — the plans of the diligent lead to abundance
      "p050",     // Proverbs 24:27 — prepare your work, then build your house
      "p032",     // Proverbs 19:2 — he who hurries with his feet misses the way
      "ver_23",   // Matthew 6:34 — each day has enough trouble of its own
      "p024",     // Proverbs 24:16 — rises again
    ],
    quotes: [
      "Today is not the whole story.",
      "Despair is a conclusion drawn early.",
      "The season I am in is not the season I will be in.",
      "Hope is not pretending. It is refusing to stop looking.",
      "God has not finished with this.",
      "What is hard now is not automatically permanent.",
      "I have been wrong about how a story ends before.",
      "Discouragement is loud and rarely accurate.",
      "Hope is not optimism. It is refusing to close the story early.",
      "Discouragement is a poor forecaster.",
      "Hope looks past what is currently true.",
    ],
    tips: [
      "Write down one thing you are still believing for, where you will see it.",
      "Encourage someone who is further into the same hard thing you are.",
      "List three things that improved this year that you had given up on.",
      "When the discouraging thought arrives today, name one thing that is still true.",
      "Do one small thing today that only makes sense if this works out.",
      "Thank someone today for something that took a long time to arrive.",
      "Put a date in the calendar for the thing you are hoping toward.",
      "Reread something you wrote while discouraged, and see where it went.",
      "When today's evidence looks bad, remember you are reading a chapter, not an ending.",
      "Before deciding something is hopeless, check whether you are tired rather than certain.",
      "When you catch yourself forecasting, notice you are guessing, not knowing.",
    ],
    affirmations: [
      "I will not let today's difficulty decide what I believe about tomorrow.",
      "I believe God is still working where I cannot see.",
      "I know this is not how the story ends.",
      "I can be discouraged and still keep going.",
      "I choose hope over the evidence in front of me.",
      "I will look up before I look around.",
      "I refuse to read my circumstances as my conclusion.",
      "I expect good, and I can wait for it.",
      "I am learning to hold hope on the days that offer no evidence.",
      "I can wait without giving up.",
      "I do not have to see the ending to keep going.",
    ],
  },

  // ── KIND ─────────────────────────────────────────────────────────────────
  //
  // Compassion expressed through everyday actions, words and consideration.
  // Kind is what I DO toward someone; Gentle is HOW I say and handle things.
  Kind: {
    foundationScriptures: ["ver_34", "p043", "ver_31", "p002", "ver_36", "ver_15", "p048", "p031"],
    quotes: [
      "Kindness costs almost nothing and lands for days.",
      "The warmer option is nearly always available.",
      "Kindness is not agreement. You can be warm and still say no.",
      "Nobody has ever regretted being the kinder one.",
      "Small courtesies are what people actually remember.",
      "Being right is a poor substitute for being kind.",
      "The person who was hardest to be kind to needed it most.",
      "Kindness given to someone who cannot repay it is the real thing.",
      "Kindness is what you do when there is nothing in it for you.",
      "Warmth costs nothing and is remembered for years.",
      "Most people are one kind sentence away from a better day.",
    ],
    tips: [
      "Say the kind thing you thought and didn't say.",
      "Give someone the benefit of the doubt today, out loud.",
      "Do one small thing for a stranger today.",
      "Pay someone a specific compliment rather than a general one.",
      "Do the small favour before anybody thinks to ask.",
      "Text the person you have been meaning to check on.",
      "Be warm to the person serving you today, by name.",
      "Let someone go ahead of you when it costs you time.",
      "When someone is difficult, assume there is something going on you cannot see.",
      "Before correcting someone, decide whether it helps them or just relieves you.",
      "When you have a warm thought about someone, say it out loud.",
    ],
    affirmations: [
      "I choose the warmer option.",
      "I will let my kindness cost me a little.",
      "I can be kind and still be honest.",
      "I can make today easier for one person.",
      "I will give someone my full attention today.",
      "I would rather be kind than be right.",
      "I can be good to someone at no real cost.",
      "I will be warm to whoever is in front of me.",
      "I am learning that warmth costs me nothing worth keeping.",
      "I am learning to be warm where there is nothing in it for me.",
      "I choose kindness even when it is not returned.",
    ],
  },

  // ── HUMBLE ───────────────────────────────────────────────────────────────
  //
  // Putting pride aside, being teachable, giving credit, not needing recognition.
  Humble: {
    foundationScriptures: ["p009", "p023", "p026", "p041", "ver_15", "ver_03", "p010", "ver_38"],
    quotes: [
      "I can be corrected without being crushed.",
      "Pride costs more than it ever protects.",
      "Being teachable is cheaper than being right.",
      "The credit I give away is never really lost.",
      "Nobody in this room needs me to be the cleverest.",
      "Explaining myself is usually how I avoid changing.",
      "Nobody learns anything while they are explaining.",
      "Wanting the credit costs more than the credit is worth.",
      "Humility does not need the room to know it was right.",
      "You can hold a view without needing to win with it.",
      "Being unimpressive is not the same as being unimportant.",
    ],
    tips: [
      "Ask someone what you're missing, and don't defend the answer.",
      "Say \"you're right\" out loud once today.",
      "Give someone else the credit in front of other people.",
      "Ask the person who disagrees with you to say more.",
      "Receive one piece of feedback with nothing but thank you.",
      "Let one achievement of yours go unmentioned today.",
      "Go last once today when you could have gone first.",
      "Apologise for one thing without explaining why you did it.",
      "When you are certain, ask one question before you make your case.",
      "Before defending yourself, repeat back what the other person actually said.",
      "When you are praised, accept it simply rather than deflecting it.",
    ],
    affirmations: [
      "I can be wrong and still be worth hearing.",
      "I have more to learn.",
      "I do not need the credit for this.",
      "I can take correction without defending myself.",
      "I am here to learn, not to win.",
      "I am glad when someone else is better at this.",
      "I can let someone else be right.",
      "I can be the least important person here.",
      "I am learning to hear a correction without arguing back.",
      "I am learning that being unimpressive costs me nothing real.",
      "I am learning to listen before I defend.",
    ],
  },

  // ── HONEST ───────────────────────────────────────────────────────────────
  //
  // Truthfulness, integrity, admitting mistakes, refusing deception.
  Honest: {
    foundationScriptures: ["p020", "p019", "p014", "ver_29", "p040", "p027", "p501", "ver_12"],
    quotes: [
      "The truth is worth the discomfort it costs.",
      "What I do quietly is the honest version of me.",
      "Honest and kind is one sentence, not two options.",
      "A half-truth is a lie that has been dressed up.",
      "Concealing something quietly becomes a full-time job.",
      "Nobody has ever been trusted for what they hid well.",
      "Softening the truth is a slower way of not telling it.",
      "If it needs a careful wording, it probably needs a confession.",
      "The truth told late costs more than the truth told now.",
      "Honesty is what you say when it would be easier not to.",
      "A small lie is a loan you keep paying.",
    ],
    tips: [
      "Tell someone the thing you have been rehearsing how to avoid.",
      "Correct one small thing you let slide: a number, a story, an excuse.",
      "Correct the record on something you have let people believe.",
      "Answer one question directly that you would normally deflect.",
      "Tell someone the real reason instead of the polite one.",
      "Take back one exaggeration you made this week.",
      "Say \"I don't know\" once today instead of guessing convincingly.",
      "Own your part of something out loud, with no explanation attached.",
      "When tempted to soften the truth, change the tone rather than the facts.",
      "Before leaving something out, ask how it would look if they found it later.",
      "When you get something wrong, say so before anyone has to point it out.",
    ],
    affirmations: [
      "I can tell the truth and still be kind.",
      "I have nothing to hide today.",
      "I would rather be believed than admired.",
      "I will say the real reason.",
      "I can admit it before anyone finds it.",
      "I mean exactly what I say.",
      "I do not need to manage how this sounds.",
      "I will be the same person in private.",
      "I am becoming someone whose word can be trusted.",
      "I am learning that honesty and gentleness are not in competition.",
      "I do not have to hide behind a smaller version of the truth.",
    ],
  },

  // ── DISCIPLINED ──────────────────────────────────────────────────────────
  //
  // Doing what needs doing, consistently, regardless of mood.
  // Disciplined is FOLLOW-THROUGH. Self-Controlled is RESTRAINT. Wise decides
  // what the right action is; this one does it anyway.
  Disciplined: {
    foundationScriptures: ["p038", "p039", "p018", "p022", "p024", "ver_18", "p049", "p006"],
    quotes: [
      "Feelings are information, not instructions.",
      "The standard doesn't move because I'm tired.",
      "Starting is the hard part, and it takes about a minute.",
      "Motivation turns up after the work, not before it.",
      "What I do on the days I don't want to is the whole of it.",
      "Nobody drifts into anything worth having.",
      "The plan only counts on the day it is inconvenient.",
      "Doing it badly today beats doing it perfectly next week.",
      "Your feelings do not have to agree with a decision you already made.",
      "Discipline is what carries you once motivation has gone.",
      "The standard does not move because today was hard.",
    ],
    tips: [
      "Start the thing you have been putting off. Fifteen minutes, then decide.",
      "Do the first thing on your list before you open anything else.",
      "Begin with the task you are dreading, not the quick wins.",
      "Set a timer for twenty minutes and work until it goes.",
      "Put tomorrow's first task on paper before you stop tonight.",
      "Do the thing at the time you said you would, not when you feel ready.",
      "Return to the job you called finished and close the gap.",
      "Get up the first time your alarm goes tomorrow.",
      "Make the important decision before your mood gets a vote.",
      "Reduce the number of choices between you and the habit you are building.",
      "When motivation drops, shrink the task rather than skipping it.",
    ],
    affirmations: [
      "I follow through on what I committed to.",
      "I see things through to the end.",
      "I start first and let the wanting catch up.",
      "I keep going after the interesting part ends.",
      "I show up whether or not the mood arrives.",
      "I can do this now rather than later.",
      "I hold my standard on a tired day.",
      "I am the person who follows through.",
      "I am becoming someone my own promises can rely on.",
      "I can do what matters even when I do not feel motivated.",
      "I am learning to choose consistency over convenience.",
    ],
  },

  // ── SELF-CONTROLLED ──────────────────────────────────────────────────────
  //
  // Controlling impulses, reactions, appetites, words and immediate desires.
  // The gap between the impulse and the action. Disciplined is about what I DO;
  // this is about what I DON'T.
  "Self-Controlled": {
    foundationScriptures: ["p013", "p004", "p011", "p046", "p028", "p021", "p030", "p022"],
    quotes: [
      "The gap between wanting it and taking it is where I live.",
      "An impulse obeyed once is easier to obey twice.",
      "I can want something and still not have it.",
      "Nothing I say in the first five seconds improves the situation.",
      "Appetite is a poor advisor and a worse master.",
      "What I refuse today gets easier to refuse tomorrow.",
      "My first reaction is not my decision.",
      "Restraint is a strength that never announces itself.",
      "Self-control is choosing what you will still respect tomorrow.",
      "The impulse passes whether or not you obey it.",
      "Wanting it and taking it are two different decisions.",
    ],
    tips: [
      "When you want to reply instantly today, wait sixty seconds.",
      "Turn down one thing today that was yours for the taking.",
      "Put the second helping back before you start eating.",
      "Leave one thing in the basket you had already decided to buy.",
      "Close the app the first time you notice you opened it out of habit.",
      "Hold back the comment you were about to make in the meeting.",
      "When you feel the urge to check your phone, finish the sentence first.",
      "Leave the room before you answer the thing that provoked you.",
      "When the impulse arrives, wait it out rather than arguing with it.",
      "Before you indulge, put a small delay between wanting and having.",
      "When you are tired, assume your judgement is worse than usual.",
    ],
    affirmations: [
      "I can notice the want and let it pass.",
      "I can feel the pull and not follow it.",
      "I do not have to act on every impulse.",
      "I decide what happens after the impulse.",
      "I am not obliged to act on this feeling.",
      "I choose what I do next.",
      "I am not run by my appetites.",
      "I can wait for what I want.",
      "I am learning that the urge always passes on its own.",
      "I am becoming someone whose appetite does not decide.",
      "I am learning that restraint gets easier with use.",
    ],
  },

  // ── GENTLE ───────────────────────────────────────────────────────────────
  //
  // Strength expressed with restraint, tenderness, calmness and care.
  // Gentle is HOW. Kind is WHAT.
  Gentle: {
    foundationScriptures: ["p002", "p048", "ver_31", "p046", "ver_04", "p030", "p021", "p012"],
    quotes: [
      "A gentle answer changes more than a loud one.",
      "How I say it is most of what gets heard.",
      "Gentle is not weak. It's strength with the edges filed off.",
      "The loudest version of the truth is rarely the clearest.",
      "People remember the tone long after the words.",
      "Force ends a conversation. It does not win one.",
      "Handling someone carefully is not the same as handling them dishonestly.",
      "Being right loudly is still being loud.",
      "Gentleness is strength that has learned restraint.",
      "Gentleness disarms what force only hardens.",
      "A soft answer is not a weak one.",
    ],
    tips: [
      "Say the hard thing today in the softest true words you can find.",
      "Lower your voice once when you would normally raise it.",
      "Take the edge out of one message before you send it.",
      "Slow your speech down in the conversation that gets tense today.",
      "Deliver one piece of criticism starting with what is working.",
      "Sit down rather than stand when you say the difficult thing.",
      "Let your face be soft before you begin the conversation.",
      "Ask instead of telling, once today.",
      "When the conversation heats up, lower your volume rather than raising your point.",
      "Before giving hard feedback, choose the softest true way to say it.",
      "When you turn out to be right, be careful how much you enjoy it.",
    ],
    affirmations: [
      "I can be strong and gentle at once.",
      "I soften how I say it.",
      "I do not need volume to be heard.",
      "I will handle this person carefully.",
      "I can be firm without being harsh.",
      "I choose my tone.",
      "I will lower my voice rather than raise it.",
      "I can say hard things in a kind way.",
      "I am becoming someone whose strength is safe to be near.",
      "I can say the hard thing softly.",
      "I am learning that my tone carries further than my point.",
    ],
  },

  // ── FORGIVING ────────────────────────────────────────────────────────────
  //
  // Releasing resentment, refusing revenge, extending grace.
  // Forgiving releases a PERSON. Peaceful handles CONFLICT.

  // ── GRATEFUL ─────────────────────────────────────────────────────────────
  //
  // Recognising and appreciating what God and others have given.
  // Grateful APPRECIATES what came. Content does not NEED more.
  Grateful: {
    foundationScriptures: ["ver_44", "p041", "ver_07", "ver_03", "p101", "ver_48", "p3001", "ver_10"],
    quotes: [
      "I already have most of what I keep asking for.",
      "Gratitude is noticing, not pretending.",
      "Saying it out loud is what turns noticing into gratitude.",
      "Everything ordinary in my day was once something I hoped for.",
      "The things I stopped seeing are still gifts.",
      "Thankfulness is the fastest way to change how a day feels.",
      "Someone paid for what I take for granted.",
      "A day counted is a different day from a day endured.",
      "Gratitude notices what was always there.",
      "The ordinary day is the one you will miss.",
      "Nothing you have was guaranteed.",
    ],
    tips: [
      "Write down three ordinary things that went right today.",
      "Tell one person specifically what you're glad about in them.",
      "Thank someone who is never usually thanked.",
      "Name one thing you have that you once prayed for.",
      "Say thank you out loud for something small before you eat today.",
      "Send a message to someone who helped you a long time ago.",
      "Notice one thing on your commute you have stopped seeing.",
      "End today by naming the best three minutes of it.",
      "When you catch yourself listing what is missing, name something present instead.",
      "Before asking for the next thing, sit with the last thing you were given.",
      "When someone helps you, thank them for the specific thing they did.",
    ],
    affirmations: [
      "I already have so much.",
      "I notice what is good today.",
      "I will thank someone properly today.",
      "I have been given more than I remember.",
      "I can be thankful before anything changes.",
      "I will name something good in today.",
      "I will count what is here rather than what is missing.",
      "I am grateful for the ordinary things.",
      "I am becoming someone who notices what is already good.",
      "I can be grateful without pretending everything is fine.",
      "I am learning to name what I have before naming what I lack.",
    ],
  },

  // ── CONTENT ──────────────────────────────────────────────────────────────
  //
  // At peace with what you have instead of constantly needing more.
  Content: {
    foundationScriptures: ["p007", "p049", "ver_07", "p025", "ver_23", "p3001", "p801", "ver_50"],
    quotes: [
      "Enough is a decision, not an amount.",
      "What I have today was once what I was hoping for.",
      "Comparison is where contentment usually goes to die.",
      "More has never once been the thing that settled me.",
      "The next thing will feel exactly like the last thing did.",
      "Wanting less is cheaper than earning more.",
      "I can be at peace before anything improves.",
      "The life I have is the one I asked for.",
      "Contentment is wanting what is already in your hands.",
      "Contentment arrives by subtraction, never by addition.",
      "Comparison is what turns enough into not enough.",
    ],
    tips: [
      "Don't buy the thing today. Wait a week and see if you still want it.",
      "Name one thing you already have that you'd be sad to lose.",
      "Unfollow one account today that makes you want things.",
      "Use something you own instead of replacing it.",
      "Sit with the urge to upgrade for one full day.",
      "Cancel one subscription you no longer actually use.",
      "Skip one purchase today and put the money somewhere useful.",
      "Spend an hour today without wanting anything.",
      "When you want something new, wait a week and see whether you still want it.",
      "Before comparing your life to someone else's, remember you are seeing their outside.",
      "When you feel behind, measure against where you were, not where they are.",
    ],
    affirmations: [
      "I am not short of anything today.",
      "I am not waiting to be glad.",
      "I do not need more to be at peace.",
      "I already have a lot.",
      "I can stop wanting for today.",
      "I do not need the next thing to be at peace.",
      "I am not behind anyone.",
      "I have what today requires.",
      "I am becoming someone the next thing cannot unsettle.",
      "I am becoming someone who stops adding to the list.",
      "I do not have to compare my life in order to live it.",
    ],
  },

  // ── GENEROUS ─────────────────────────────────────────────────────────────
  //
  // Giving time, attention, resources, encouragement or help unselfishly.
  Generous: {
    foundationScriptures: ["p043", "p031", "ver_34", "ver_07", "p007", "p036", "ver_09", "ver_46"],
    quotes: [
      "What is in my hands today is for someone else too.",
      "Open hands hold more than clenched ones.",
      "Generosity is a habit, not a surplus.",
      "Selfless does not mean neglected. Serve from full, not from empty.",
      "Giving quietly is what keeps it a gift.",
      "Someone else winning is not a thing taken from you.",
      "Waiting until I can afford it is how nobody ever gives.",
      "What I hold too tightly ends up holding me.",
      "Nobody drifts into generosity.",
      "What you give away was never really holding you up.",
      "Giving is a habit long before it is an amount.",
    ],
    tips: [
      "Give something today you could have kept — time, credit, money, help.",
      "Do one good thing for someone who cannot return it.",
      "Give an hour of your time to someone this week and book it now.",
      "Pay for something small for somebody today.",
      "Give away one thing you own and have not used this year.",
      "Name the exact help you are offering rather than leaving it open.",
      "Share the information or contact you have been sitting on.",
      "Leave a bigger tip than the situation requires.",
      "When you notice a need you could meet, act before the impulse cools.",
      "Before deciding you cannot afford to give, look at what you spend without thinking.",
      "When you give something, give it without narrating it.",
    ],
    affirmations: [
      "I have more than I need today.",
      "I give without keeping score.",
      "I can be generous before I feel wealthy.",
      "I hold what I have for other people too.",
      "I can give without anyone knowing.",
      "I can spend my time on someone else today.",
      "I would rather be open-handed.",
      "I can give this away and still be fine.",
      "I am becoming someone who gives before being asked.",
      "I am becoming someone whose hands stay open.",
      "I am learning that having enough and giving are not opposites.",
    ],
  },

  // ── WISE ─────────────────────────────────────────────────────────────────
  //
  // Thinking before acting, seeking understanding, weighing consequences.
  // Wise decides WHAT is right. Disciplined DOES it consistently.
  Wise: {
    foundationScriptures: ["p901", "p201", "p016", "p029", "p032", "ver_25", "p033", "ver_17"],
    quotes: [
      "Today's choice becomes tomorrow's normal.",
      "I can see what's coming if I'm honest about it.",
      "Wisdom is knowledge you actually used.",
      "Speed, isolation and tiredness are where poor choices come from.",
      "The question is never what I want now, but what I will want then.",
      "Asking someone first costs an hour and saves a year.",
      "Knowing the right thing is the easy half.",
      "A decision made while tired is worth remaking in the morning.",
      "Wisdom is knowledge that survived contact with a real decision.",
      "Good judgement is mostly slowing down.",
      "The wise person is the one still asking.",
    ],
    tips: [
      "Before one decision today, ask what it looks like in a year.",
      "Ask someone further along than you for their read on something.",
      "Postpone today's biggest decision until tomorrow morning.",
      "Write down the two options and what each one costs.",
      "Find out one fact today instead of assuming it.",
      "Ask what you are missing before you commit to it.",
      "Say you will come back to it rather than deciding on the spot.",
      "Read something today from someone who disagrees with you.",
      "When a decision feels urgent, check whether it is urgent or only loud.",
      "Before deciding, ask what you would advise someone else in the same position.",
      "When you do not know, say so early rather than late.",
    ],
    affirmations: [
      "I think past today.",
      "I use what I have already learned.",
      "I can wait before I decide.",
      "I will ask before I assume.",
      "I would rather be corrected than confident.",
      "I can see the cost of this.",
      "I do not decide important things in a hurry.",
      "I look for understanding before I look for agreement.",
      "I am becoming someone who thinks before deciding.",
      "I can admit when I do not know.",
      "I am learning that slowing down is not the same as stalling.",
    ],
  },

  // ── PEACEFUL ─────────────────────────────────────────────────────────────
  //
  // Reducing unnecessary conflict, responding calmly, refusing to feed chaos.
  // Peaceful is about CONFLICT. Forgiving is about a PERSON who wronged me.
  Peaceful: {
    foundationScriptures: ["p002", "p015", "ver_20", "ver_36", "p027", "p035", "p012", "p030"],
    quotes: [
      "I don't have to win every point.",
      "The relationship outlasts the argument.",
      "Peace is not avoidance. It's refusing to add fuel.",
      "Most arguments are about the last sentence, not the subject.",
      "Somebody has to stop first, and it may as well be me.",
      "A fire needs feeding. So does a fight.",
      "Being provoked is not the same as being obliged to respond.",
      "Quiet is an answer too.",
      "Peace is deciding the fight was not worth what it cost.",
      "You can be at peace and still be right.",
      "A quiet response ends more than a clever one.",
    ],
    tips: [
      "Let one thing go today that you could easily have argued.",
      "End a tense exchange first, before it needs ending.",
      "Stop the exchange one message earlier than you want to.",
      "Do not forward, repeat or reply to the thing that would start something.",
      "Ask a question in the disagreement today instead of restating your case.",
      "Take the tense conversation off text and onto a call.",
      "Step out of the room for two minutes before it escalates.",
      "Say \"you may be right\" once today and mean it.",
      "When an argument is winnable, ask whether it is worth what winning costs.",
      "Before replying to something provocative, wait until you no longer need to win.",
      "When tension rises, be the one who lowers it rather than matching it.",
    ],
    affirmations: [
      "I refuse to escalate.",
      "I do not have to win this.",
      "I can leave this where it is.",
      "I will not add fuel to it.",
      "I can stop this here.",
      "I choose calm over being proven right.",
      "I do not need the last word.",
      "I bring peace into the room.",
      "I can be the one who cools things down.",
      "I am learning that being proved right is rarely worth the price.",
      "I would rather have peace than the last word.",
    ],
  },

  // ── JOYFUL ───────────────────────────────────────────────────────────────
  //
  // Choosing gratitude, delight and a God-centred perspective anyway.
  Joyful: {
    foundationScriptures: ["ver_41", "ver_42", "p052", "ver_10", "ver_34", "p043", "p3102", "ver_45"],
    quotes: [
      "Joy is a decision I make before the day has earned it.",
      "I can bring the mood instead of waiting for it.",
      "Joy isn't denial. You can be glad and tired in the same hour.",
      "Happiness waits for circumstances. Joy does not.",
      "Someone in every room is deciding what it feels like.",
      "There is always something worth enjoying, and it is usually small.",
      "Heaviness is a habit as much as it is a season.",
      "Delight is a thing I can practise.",
      "Joy is not the absence of a hard day.",
      "Joy is something you carry in, not something you find there.",
      "Delight is a discipline more than a mood.",
    ],
    tips: [
      "Be the first person to lift the room today.",
      "Do one thing today purely because it's good.",
      "Play the song that always works, before you start the hard task.",
      "Laugh at something with someone today rather than alone.",
      "Name the good part of today while it is still happening.",
      "Do something you loved at ten years old, for ten minutes.",
      "Give a genuine compliment to the first person you see today.",
      "Take the long way home today and notice something.",
      "When the day is heavy, look for something small that is genuinely good.",
      "Before you complain, notice whether you have said anything appreciative today.",
      "When you feel joy, let it show rather than managing it.",
    ],
    affirmations: [
      "I can set the tone of this room.",
      "I will find the joy in today.",
      "I can be glad and tired at the same time.",
      "I choose delight today.",
      "I can be glad even if this does not go well.",
      "I will enjoy something small on purpose.",
      "I can lift the room I walk into.",
      "I am looking for what is good here.",
      "I can bring gladness with me rather than wait to find it.",
      "I can find something good in an ordinary day.",
      "I am becoming someone gladness does not have to be earned by.",
    ],
  },

  // ══ THE RELATIONSHIPS CATEGORY ═════════════════════════════════════════════
  //
  // Thirteen identities named for a ROLE rather than a trait — who I am TO
  // someone. Built on the Character template exactly: eight per pool, Scripture
  // in `foundationScriptures` only, and every line its own.
  //
  // Scripture leans on `constants/relationshipScripture`, a third passage pool
  // added for this category because neither Proverbs nor the broader-Bible pool
  // contains a passage about marriage, parenting, honouring a parent or a
  // sibling. Overlap between these identities is intentional and frequent —
  // Ephesians 5:25 grounds a husband and Colossians 3:21 grounds both parents —
  // but no two identities share a line of feed content.

  // ── BETTER HUSBAND ────────────────────────────────────────────
  "Better Husband": {
    foundationScriptures: ["rel_01", "rel_02", "rel_03", "rel_04", "rel_05", "rel_06", "ver_34", "ver_19"],
    quotes: [
      "Leadership at home often looks more like serving than speaking.",
      "She can tell the difference between being lived with and being studied.",
      "Bitterness is quieter than anger and does far more damage to a marriage.",
      "The way you speak about her when she is absent is what you truly think.",
      "Providing is not finished when the money arrives.",
      "Most of what she needs from you costs attention, not money.",
      "A wife rarely asks for the thing she most wants you to notice.",
      "You set the temperature of the house more than you think you do.",
      "A good husband is built in ordinary evenings.",
      "She notices the effort long before she mentions it.",
      "Leading at home means going first with the unglamorous thing.",
    ],
    affirmations: [
      "I will love my wife through my actions today.",
      "I can serve her before she has to ask me.",
      "I choose to notice what she carries.",
      "I can put down my phone and be here.",
      "I will speak well of her today.",
      "I can lead our home by going first.",
      "I refuse to let bitterness sit in me.",
      "I can learn my wife on purpose.",
      "I am becoming the kind of husband my wife can rely on.",
      "I am becoming a husband who serves before he is asked.",
      "I am learning that love shows up in ordinary evenings.",
    ],
    tips: [
      "Ask your wife how you can make her day easier, then do it.",
      "Do one job she normally does, and say nothing about having done it.",
      "Leave your phone in another room for the first ten minutes you are home.",
      "Thank her out loud for one specific thing she did this week.",
      "Say something admiring about her in front of somebody else today.",
      "Ask how she is really doing, then offer no solution at all.",
      "Plan one thing for the two of you and handle every detail yourself.",
      "Take the hardest task off her list tonight before she gets to it.",
      "When she tells you about her day, listen for what she is carrying, not what to fix.",
      "Before relaxing in the evening, find the thing she has been dreading and do it.",
      "When you disagree, remember you are on the same side of the problem.",
    ],
  },

  // ── BETTER WIFE ───────────────────────────────────────────────
  "Better Wife": {
    foundationScriptures: ["rel_07", "rel_08", "rel_04", "rel_06", "rel_30", "rel_34", "ver_31", "p3102"],
    quotes: [
      "A home takes its tone from whoever decides what gets said out loud.",
      "Respect is heard most clearly when it is spoken in front of other people.",
      "Not every accurate observation needs to be delivered today.",
      "He is usually more discouraged than he lets on.",
      "What you say about your husband becomes how he sees himself.",
      "Building and tearing down both take work; only one leaves a house standing.",
      "Warmth at the door does more than a perfect evening.",
      "A man rarely asks to be believed in, and rarely stops needing it.",
      "A home takes its temperature from how you speak inside it.",
      "He hears what you say about him more than you think.",
      "Building him up is not flattery. It is telling him what is true.",
    ],
    affirmations: [
      "I will build my husband up with the words I choose today.",
      "I can speak well of him where he can hear me.",
      "I can hold back the comment that would not help.",
      "I choose warmth before efficiency today.",
      "I can tell him what I respect about him.",
      "I am building this home with what I say.",
      "I can pray for what he is carrying.",
      "I will make our door a warm place to come through.",
      "I am becoming the kind of wife who builds rather than chips away.",
      "I can speak life over my husband today.",
      "I am learning that my words shape the home we live in.",
    ],
    tips: [
      "Tell your husband one thing you respect about how he handled something.",
      "Speak well of him in front of other people today.",
      "Let one small criticism go unsaid before bedtime.",
      "Make the first ten minutes he is home the warmest part of his day.",
      "Ask what is weighing on him and let the answer be short.",
      "Pray for one specific pressure he is carrying right now.",
      "Do one thing he has been putting off and hand it back finished.",
      "Write down three things you admire about him and read them to him.",
      "When he goes quiet, give him room before you ask again.",
      "Before pointing out what is wrong, name one thing he has done well.",
      "When you speak about him to others, say what you would want repeated back.",
    ],
  },

  // ── BETTER FATHER ─────────────────────────────────────────────
  "Better Father": {
    foundationScriptures: ["rel_09", "rel_10", "rel_11", "rel_12", "rel_13", "rel_14", "rel_15", "rel_16"],
    quotes: [
      "Your children will remember your volume long after they forget the rule.",
      "Being reachable matters more than being right.",
      "A father who apologises teaches more in a minute than a lecture does in an hour.",
      "They are watching what you do when you think the day is over.",
      "Discouragement does more damage to a child than strictness ever will.",
      "The real conversation is almost always the second question.",
      "Children are entrusted, not owned.",
      "What you are privately still reaches them somehow.",
      "Your children will copy what you do with your anger.",
      "Being available beats being impressive.",
      "Fathering happens in the ten minutes you nearly did not give.",
    ],
    affirmations: [
      "I can be someone my children find easy to come to.",
      "I can be the calmest person in the room tonight.",
      "I can say sorry to my child without adding an excuse.",
      "I choose to be present at bedtime tonight.",
      "I am raising them by who I am, not what I say.",
      "I can play at their pace today.",
      "I will teach them something with my hands.",
      "I can be the safest man in their world.",
      "I am becoming a father who repairs things the same day.",
      "I can apologise to my children without losing anything.",
      "I am learning that being available matters more than being impressive.",
    ],
    tips: [
      "Get down to your child's eye level for one conversation today.",
      "Play the game they choose, at their pace, without checking the time.",
      "Apologise for something specific and add no reason afterwards.",
      "When your voice starts to rise today, lower it instead.",
      "Ask one question about their day that cannot be answered with fine.",
      "Teach them one small practical thing you know how to do.",
      "Stay at bedtime long enough for the second question.",
      "Put your work away while they are still awake tonight.",
      "When your child interrupts, ask whether the task is truly more urgent than they are.",
      "Before correcting them, get close enough that it does not sound like a broadcast.",
      "When you lose your temper with them, repair it the same day.",
    ],
  },

  // ── BETTER MOTHER ─────────────────────────────────────────────
  "Better Mother": {
    foundationScriptures: ["rel_10", "rel_11", "rel_13", "rel_07", "rel_08", "rel_12", "rel_35", "ver_33"],
    quotes: [
      "The first thing you say to them sets whether today is safe.",
      "Effort praised is effort repeated.",
      "Nobody is tested by the first interruption.",
      "A rested mother is more available than a productive one.",
      "The rambling stories are the rehearsal for the important ones.",
      "Children believe what they hear said over them.",
      "Warmth is worth more to them than a tidy house.",
      "Being wanted is what they are checking for when they interrupt you.",
      "They will remember how you were, not how tidy it was.",
      "A calm mother is worth more to them than a finished list.",
      "A mother's ordinary attention is a child's whole security.",
    ],
    affirmations: [
      "I can be warm with my children before I am efficient.",
      "I choose gentleness on the third interruption.",
      "I can stop and give them ten real minutes.",
      "I am allowed to leave something undone today.",
      "I can praise what they tried, not only what worked.",
      "I speak good things over my children.",
      "I can listen to the whole long story.",
      "I am the safe place in their day.",
      "I am becoming a mother whose warmth my children will remember.",
      "I can be tender even when I am tired.",
      "I am learning that presence matters more than a tidy house.",
    ],
    tips: [
      "Greet your child warmly before you mention anything that needs doing.",
      "Stop what you are doing and give one child ten uninterrupted minutes.",
      "Name one thing you noticed them try, not just what they achieved.",
      "Answer the third interruption today as gently as you answered the first.",
      "Let them tell the whole long story without speeding it up.",
      "Leave one task undone today so you are not depleted with them.",
      "Tell your child one good thing you see God doing in them.",
      "Sit on the floor where they are playing for five minutes.",
      "When the day is chaotic, protect one small warm moment rather than the whole schedule.",
      "Before answering a hard question, breathe so your face answers kindly first.",
      "When you feel stretched, lower the standard on the house before the one on them.",
    ],
  },

  // ── BETTER SON ────────────────────────────────────────────────
  "Better Son": {
    foundationScriptures: ["rel_17", "rel_18", "rel_19", "rel_20", "rel_21", "rel_15", "ver_37", "p051"],
    quotes: [
      "A call that asks for nothing is the one that gets remembered.",
      "They were a whole person before you existed, and rarely get asked about it.",
      "Honour shows up as labour more often than as words.",
      "Your parents usually assume none of it registered.",
      "Being consulted is how a parent knows they still count.",
      "The story is not the point of the telling.",
      "Growing up does not mean outgrowing what they taught you.",
      "There is a season when the roles quietly reverse.",
      "Your parents will not always be there to call.",
      "Honouring them is something you do now, not later.",
      "Being a good son is showing up before you are needed.",
    ],
    affirmations: [
      "I can honour my parents in the way I show up this week.",
      "I am not too busy for the people who raised me.",
      "I can ask instead of assuming I know them.",
      "I choose patience with the same story.",
      "I can thank them for something specific.",
      "I am still able to learn from them.",
      "I will carry the load they can no longer carry.",
      "I will make the time before the season closes.",
      "I am becoming the kind of son who honours his parents.",
      "I can honour my parents in how I speak about them.",
      "I am learning that honour is something I choose to give.",
    ],
    tips: [
      "Call a parent today when you do not need anything from them.",
      "Ask a parent about something from their life before you existed.",
      "Do one practical job a parent has stopped finding easy.",
      "Thank a parent for one specific thing they did for you years ago.",
      "Ask a parent's opinion on something real and genuinely weigh it.",
      "Let a parent repeat a story without saying they told you already.",
      "Put a visit in the calendar before you leave the conversation.",
      "Write down one thing they taught you and send it to them.",
      "When you call, ask about them before you talk about yourself.",
      "Before assuming they are fine, ask a second question.",
      "When they repeat a story, let it land as though it were the first time.",
    ],
  },

  // ── BETTER DAUGHTER ───────────────────────────────────────────
  "Better Daughter": {
    foundationScriptures: ["rel_17", "rel_18", "rel_19", "rel_20", "rel_21", "ver_38", "ver_21", "ver_33"],
    quotes: [
      "People change after you leave home, and mostly go unnoticed.",
      "Some things are truer than they are useful to say.",
      "Dignity is preserved by help offered before it is requested.",
      "The full answer is where the worry actually lives.",
      "Being included in the ordinary is what they miss most.",
      "They rarely find out which parts of their parenting landed.",
      "Loving them as they are now is different from loving who they were.",
      "An old grievance repeated is a choice, not a memory.",
      "They are people, not only parents.",
      "The relationship you have now is the one you will remember.",
      "Being a good daughter is choosing them again as an adult.",
    ],
    affirmations: [
      "I can love my parents as they are now, not as they were.",
      "I will ring for no reason at all.",
      "I can leave the old grievance unmentioned.",
      "I choose to hear the whole answer.",
      "I can help before they have to ask.",
      "I will include them in my ordinary day.",
      "I can name what they got right.",
      "I am able to be gentle with them.",
      "I am becoming the kind of daughter who chooses her parents again.",
      "I am becoming a daughter who chooses grace over old scripts.",
      "I am learning that grace can travel in both directions.",
    ],
    tips: [
      "Ring a parent for no reason other than to hear how they are.",
      "Talk to a parent about who they are now, not who they used to be.",
      "Handle one errand or form a parent finds harder than they admit.",
      "Name one thing a parent taught you that you still use.",
      "Skip the topic that always turns into the same argument.",
      "Ask about their health and stay for the full answer.",
      "Send a parent a photo of something ordinary from your day.",
      "Book the next visit before you hang up.",
      "When you visit, notice what has become hard for them without making a point of it.",
      "Before reacting to an old pattern, remember they are older than the version you argue with.",
      "When they offer advice you did not ask for, take the care underneath it.",
    ],
  },

  // ── BETTER BROTHER ────────────────────────────────────────────
  "Better Brother": {
    foundationScriptures: ["rel_22", "rel_23", "rel_24", "rel_25", "ver_32", "p035", "p036", "ver_20"],
    quotes: [
      "Someone has to go first, and it is rarely the one who is owed.",
      "The people closest to us build the highest walls.",
      "Loyalty happens where they cannot hear it.",
      "Old ledgers between siblings are the heaviest ones to carry.",
      "Attendance says what words about support cannot.",
      "Vague offers get declined; specific ones get accepted.",
      "Siblings often update each other in headlines only.",
      "Shared humour is the fastest route back to closeness.",
      "Being a better brother sometimes means reaching out first.",
      "Family drifts apart unless somebody keeps rowing.",
      "Your sibling remembers who showed up.",
    ],
    affirmations: [
      "I can be the one who closes the distance first.",
      "I will show up where it matters to him.",
      "I can defend my sibling when they are not in the room.",
      "I choose to stop keeping score.",
      "I am able to ask past the headline.",
      "I can offer help that is specific.",
      "I will go first without being owed it.",
      "I can make my brother laugh today.",
      "I am becoming the kind of brother who shows up.",
      "I can listen without needing to have the answer.",
      "I choose to give my sibling patience, not just familiarity.",
    ],
    tips: [
      "Message the sibling you have drifted from, first and without a reason.",
      "Show up to something that matters to them and not to you.",
      "Speak up for your sibling in a conversation they are not part of.",
      "Ask how their work or family is actually going, then keep quiet.",
      "Let go of one thing you have kept score on since childhood.",
      "Offer specific help with something you know they are carrying.",
      "Send them something that will make them laugh today.",
      "Call your brother on the drive home instead of the radio.",
      "Listen to understand your sibling instead of immediately trying to fix the problem.",
      "Do not let familiarity mean your sibling gets less patience than a friend would.",
      "When there has been distance, reach out without making the gap the subject.",
    ],
  },

  // ── BETTER SISTER ─────────────────────────────────────────────
  "Better Sister": {
    foundationScriptures: ["rel_22", "rel_24", "rel_25", "rel_34", "ver_09", "ver_46", "rel_35", "ver_32"],
    quotes: [
      "Turn-taking quietly ends more sibling relationships than conflict does.",
      "Remembering the detail proves you were actually listening.",
      "Being asked is not the same as being wanted there.",
      "Comparison is the tax siblings pay for growing up together.",
      "Family is where admiration is most felt and least spoken.",
      "Time given is the most expensive thing you own.",
      "Family often reports only the good news by default.",
      "Nobody keeps a count of who reached out last except the one keeping it.",
      "Sisters stay close on purpose, not by accident.",
      "The gap between you grows quietly until someone crosses it.",
      "Being a good sister is remembering what matters to her.",
    ],
    affirmations: [
      "I can show up for my family before anyone asks me to.",
      "I am willing to go first every time if I have to.",
      "I can remember what she told me last time.",
      "I choose to stop comparing our lives.",
      "I am able to say what I admire in her.",
      "I can give my time, not just my sympathy.",
      "I will ask what is actually hard right now.",
      "I can be the one who keeps us close.",
      "I am becoming the kind of sister who stays close on purpose.",
      "I am becoming a sister who does not keep a tally.",
      "I am learning that closeness is built rather than inherited.",
    ],
    tips: [
      "Reach out to a sibling today without waiting for your turn.",
      "Text her about the thing she was worried about last month.",
      "Turn up for something of theirs without being asked to.",
      "Tell your sibling one thing you admire about how they live.",
      "Notice one comparison you make with your sibling and drop it.",
      "Give them a few hours of practical help with something hard.",
      "Ask what they are finding difficult right now, and just listen.",
      "Start the group message nobody else has started this month.",
      "When she shares good news, celebrate it before you relate it to your own.",
      "Before assuming she knows how you feel about her, say it plainly.",
      "When life gets busy, keep small contact going rather than waiting for a proper catch-up.",
    ],
  },

  // ── BETTER FRIEND ─────────────────────────────────────────────
  "Better Friend": {
    foundationScriptures: ["rel_26", "rel_27", "rel_28", "p035", "ver_32", "ver_02", "ver_46", "p036"],
    quotes: [
      "Friendships end from nobody initiating far more often than from falling out.",
      "A friend who only ever agrees is providing something, but not friendship.",
      "Following up is how someone learns you were really there.",
      "Unenvious celebration is rarer than sympathy.",
      "Reliability is the whole substance of friendship.",
      "People withdraw exactly when they most need someone to notice.",
      "Repeating a matter is what separates people, more than the matter itself.",
      "Most of loving a friend is laying down time.",
      "Friendship survives on whoever is willing to go first.",
      "The friend who checks in is the one people keep.",
      "Being a good friend is mostly being reachable.",
    ],
    affirmations: [
      "I can be someone whose friendship is easy to count on.",
      "I do not wait to be invited into my own friendships.",
      "I love my friends enough to risk their disappointment.",
      "I choose to celebrate without envy.",
      "I am able to notice who has gone quiet.",
      "I show up when I said I would.",
      "I can carry some of their weight.",
      "I keep what my friends tell me.",
      "I am becoming the kind of friend people can count on.",
      "I can send the message instead of hoping they do.",
      "I am learning that showing up matters more than meaning to.",
    ],
    tips: [
      "Follow up on something a friend told you last time you spoke.",
      "Be the one who makes the plan this time instead of waiting.",
      "Tell a friend a kind, true thing they may not want to hear.",
      "Congratulate a friend properly on something good that happened to them.",
      "Go to the thing you said you would go to.",
      "Check on the friend who has gone quiet lately.",
      "Take one practical burden off a friend this week.",
      "Put a standing date in the calendar with one friend.",
      "When a friend goes quiet, check on them rather than waiting for your turn.",
      "Before weighing in, find out whether they are deciding or just thinking aloud.",
      "When you say you will be somewhere, treat it as fixed rather than provisional.",
    ],
  },

  // ── BETTER LISTENER ───────────────────────────────────────────
  "Better Listener": {
    foundationScriptures: ["ver_04", "ver_21", "rel_18", "rel_19", "p902", "p001", "p051", "ver_37"],
    quotes: [
      "Interrupting tells someone their thought was worth less than yours.",
      "Most people are looking for a witness, not a consultant.",
      "People say the truest things after the pause you did not fill.",
      "Your story ends their turn, however relevant it feels.",
      "Divided attention is heard as low priority.",
      "Being understood and being answered are different experiences.",
      "Answering before you have heard is how most arguments start.",
      "The second question is where the conversation actually begins.",
      "Listening is not waiting for your turn.",
      "People say the important thing second.",
      "Being heard is rarer than being answered.",
    ],
    affirmations: [
      "I can let people finish before I decide what I think.",
      "I am not in a race to reply.",
      "I can listen without fixing anything.",
      "I can be curious instead of ready.",
      "I am able to sit in the silence.",
      "I can put the screen down and look up.",
      "I will hear the whole thing first.",
      "I make people feel heard, not handled.",
      "I am learning that hearing someone is different from answering them.",
      "I can listen without preparing my reply.",
      "I am learning to hold my answer until they have finished.",
    ],
    tips: [
      "Let every person finish their sentence today before you speak.",
      "Notice the urge to jump in today, and let it pass unused.",
      "Say back what you heard before you say what you think.",
      "Listen to one problem today without offering a single solution.",
      "Ask a second question instead of telling your related story.",
      "Have one conversation with the screen face down and out of reach.",
      "Let one silence last longer than is comfortable.",
      "Repeat the last thing they said back to them in their own words.",
      "When there is a pause, let it sit rather than filling it.",
      "Before you reply, say back the part you think mattered most.",
      "When you notice you are preparing your answer, return your attention to their words.",
    ],
  },

  // ── BETTER COMMUNICATOR ───────────────────────────────────────
  "Better Communicator": {
    foundationScriptures: ["rel_30", "p048", "rel_32", "rel_33", "ver_31", "ver_26", "ver_06", "p046"],
    quotes: [
      "Hinting protects you and costs them.",
      "The same words land differently three hours later.",
      "A soft answer is a decision, not a temperament.",
      "But deletes everything in front of it.",
      "Repetition sounds like distrust of the listener.",
      "Meaning what you said is not the same as being understood.",
      "The second draft is almost always kinder and clearer.",
      "Timing is half of what makes something worth saying.",
      "Clarity is a kindness.",
      "What you meant matters less than what they heard.",
      "Most conflict is a sentence nobody said properly.",
    ],
    affirmations: [
      "I can say the real thing clearly and kindly.",
      "I will choose a better moment for this.",
      "I can answer sharpness with gentleness.",
      "I am able to say I was wrong.",
      "I choose to make one point and stop.",
      "I can check that it landed.",
      "I will send the shorter version.",
      "I owe people clarity, not hints.",
      "I am learning to stop hinting and start saying.",
      "I am learning that plain speech is not the same as harsh speech.",
      "I am learning that clarity is a form of care.",
    ],
    tips: [
      "Say the actual thing today instead of hoping it is understood.",
      "Wait for a better moment to raise the thing you need to raise.",
      "Answer the sharpest message you get today in the gentlest terms available.",
      "Make one point today and stop, instead of making it three ways.",
      "Say I was wrong about that today without adding but.",
      "Draft the difficult message, wait an hour, then send the shorter version.",
      "Ask whether what you said landed the way you meant it.",
      "Replace one hint today with a direct sentence.",
      "When something matters, say it plainly rather than hinting and hoping.",
      "Before sending a difficult message, read it as though you were receiving it.",
      "When you sense you have been misunderstood, ask rather than assume.",
    ],
  },

  // ── MORE FORGIVING ────────────────────────────────────────────
  "More Forgiving": {
    // Normalised to the category's 8/8/8/8 after `Forgiving` was merged in.
    // Curated, not truncated: each pool keeps the strongest line from every
    // near-duplicate pair the merge created ("Speak first to the person you
    // have been cool toward" / "Greet the person you have been avoiding"), and
    // the Scripture pool drops p012, which is Proverbs 19:11 — the same verse
    // as ver_24, which the merge had put in one pool twice.
    foundationScriptures: ["rel_36", "rel_37", "rel_38", "ver_36", "ver_49", "p035", "ver_24", "p015"],
    quotes: [
      "Carrying it costs me more than it costs them.",
      "Rehearsal keeps a wound at exactly the temperature it started.",
      "Forgiving isn't pretending. It's refusing to keep charging interest.",
      "Grace is not lowering the standard. It is carrying someone toward it.",
      "The retelling does more damage than the original offence did.",
      "Forgiveness is a decision first and a feeling much later.",
      "Most people are doing worse than they look.",
      "Most reconciliations are shorter than the dread that precedes them.",
      "Forgiveness is releasing a debt you will never be paid.",
      "You can forgive someone who never apologised.",
      "Bitterness keeps the wound open on purpose.",
    ],
    affirmations: [
      "I can let this go.",
      "I am not required to relive it.",
      "I release what I am owed.",
      "I can forgive before I feel like it.",
      "I will not carry their debt into today.",
      "I choose grace over being owed.",
      "I can pray for them by name.",
      "I am released when I release them.",
      "I am becoming someone who does not keep score.",
      "I can stop carrying what they did.",
      "I am becoming someone who lets the ledger close.",
    ],
    tips: [
      "Notice when you start rehearsing what they did, and stop the replay.",
      "Make the first move toward someone even though you were the one wronged.",
      "Get through today without repeating their offence to a third person.",
      "Pray for the person you are still angry at, by name.",
      "Do one ordinary kindness for someone who wronged you.",
      "Have the short conversation you have been avoiding, and keep it short.",
      "Write what you are owed, then decide not to collect it.",
      "Assume the best about one person you would normally read badly.",
      "When the memory replays, notice it and put it down rather than following it.",
      "Before demanding an apology, decide whether you would accept one.",
      "When you see them next, greet them as though the ledger were closed.",
    ],
  },

  // ── MORE ENCOURAGING ──────────────────────────────────────────
  "More Encouraging": {
    foundationScriptures: ["rel_34", "rel_35", "rel_30", "ver_46", "ver_31", "ver_19", "p031", "p048"],
    quotes: [
      "Unspecific praise is heard as politeness, not encouragement.",
      "Effort is the part they can repeat tomorrow.",
      "Overheard praise is believed more than praise said to your face.",
      "The most capable people are encouraged least often.",
      "Routine work becomes invisible unless somebody names it.",
      "People move toward the version of themselves you describe.",
      "A message that asks for nothing is remembered for weeks.",
      "A kind word costs almost nothing and is rarely the first thing we reach for.",
      "Encouragement is specific or it is only politeness.",
      "People rise toward what you name in them.",
      "The word you almost said is the one they needed.",
    ],
    affirmations: [
      "I can say out loud the good I see in people.",
      "I will praise the effort, not only the result.",
      "I can send something that asks for nothing.",
      "I choose to notice the unnoticed work.",
      "I am able to name what someone could become.",
      "I can encourage the person who seems fine.",
      "I do not save the good things for later.",
      "I can be specific about what I admire.",
      "I am becoming someone who builds people up out loud.",
      "I can name the good I see in somebody.",
      "I am learning that encouragement costs me nothing.",
    ],
    tips: [
      "Tell one person exactly what you see them doing well.",
      "Praise the effort, not the result, in one conversation today.",
      "Send one message today purely to build someone up.",
      "Say something good about someone while they can hear you.",
      "Encourage the person nobody thinks needs it.",
      "Thank someone for something they do routinely and unnoticed.",
      "Tell someone what you believe they could become.",
      "Leave a note where somebody will find it after you have gone.",
      "When you notice someone doing well, tell them specifically what you saw.",
      "Before you critique, make sure they have heard something good from you recently.",
      "When someone is struggling, name the effort rather than the outcome.",
    ],
  },

  // ══ THE WORK & PURPOSE CATEGORY ════════════════════════════════════════════
  //
  // Who I am in what I am responsible for. Deliberately NOT job-specific: every
  // Thought, Tip and Speak Life line here reads the same for school, a business,
  // a household, a calling or unpaid work. No card assumes an office, a manager,
  // a salary or a commute.
  //
  // Scripture leans on `constants/purposeScripture`, a fourth pool added for
  // this category — stewardship, calling, craftsmanship and serving leadership
  // appear nowhere in the first three. Overlap between these identities is
  // intentional (Ecclesiastes 9:10 grounds both Hardworking and Productive) but
  // no two identities share a line of feed content.

  // ── HARDWORKING ───────────────────────────────────────────────
  "Hardworking": {
    foundationScriptures: ["wp_13", "wp_14", "wp_18", "wp_20", "wp_25", "wp_26", "wp_05", "ver_47"],
    quotes: [
      "Small work done consistently becomes something significant.",
      "The hand is what decides it, not the intention behind it.",
      "Doing it badly and undoing it are closer than they feel.",
      "Nobody is coming to do the unglamorous part for you.",
      "Effort you only give when watched is not effort, it is performance.",
      "The ordinary field in front of you beats the exciting one elsewhere.",
      "Most of what looks like talent up close is just hours.",
      "Consistency survives bad days by getting smaller, not by stopping.",
      "Hard work is unglamorous by definition.",
      "The hours are the only part nobody can shortcut.",
      "Effort compounds quietly, and then all at once.",
    ],
    affirmations: [
      "I work faithfully even when nobody is watching.",
      "I can put the hours in today.",
      "I can start while I still feel tired.",
      "I am willing to do the boring part.",
      "I can give this my full effort.",
      "I would rather be worn out than idle.",
      "I show up on the days that do not feel special.",
      "I am building something with today.",
      "I can do the boring middle without needing applause.",
      "I am becoming someone the dull hours do not defeat.",
      "I am learning that effort compounds even when it feels slow.",
    ],
    tips: [
      "Clear the oldest job on your list before you add a new one.",
      "Do the least appealing task on your list first today.",
      "Work for one uninterrupted hour with nothing else open.",
      "Stay ten minutes past the point where you wanted to stop.",
      "Redo the one thing you know you rushed.",
      "Pick up the job everyone has been walking past.",
      "Do the part of today's work that nobody will ever see.",
      "Do not miss twice — restart whatever you dropped this week.",
      "When you do not feel like starting, commit to the first ten minutes only.",
      "Before checking anything else, do the hardest thing while you are fresh.",
      "When the work is dull, remember dull is most of what builds anything.",
    ],
  },

  // ── FOCUSED ───────────────────────────────────────────────────
  "Focused": {
    foundationScriptures: ["wp_24", "wp_15", "wp_09", "ver_16", "p044", "p022", "ver_17", "p032"],
    quotes: [
      "Attention is the scarcest thing you own.",
      "You cannot do the important thing and the easy thing at once.",
      "Every switch costs more than the minute it takes.",
      "Nehemiah did not argue with the distraction; he named the work.",
      "Half-attention gives you half the result and all of the time.",
      "The thing you keep almost starting is the thing to start.",
      "A day with one finished thing beats a day with nine opened ones.",
      "Busy and focused are not the same condition.",
      "Focus is what you say no to.",
      "Focus is finite, and everything you open spends it.",
      "Depth is what shallow days never produce.",
    ],
    affirmations: [
      "I can give this one thing my whole attention.",
      "I do not have to answer that right now.",
      "I can finish before I begin again.",
      "I can protect this hour.",
      "I am not available to every interruption.",
      "I can come back to it later.",
      "I know what matters most today.",
      "I can stay on the wall.",
      "I can stay on one thing until it is done.",
      "I am becoming someone who protects the hour that matters.",
      "I am learning that saying no protects what matters.",
    ],
    tips: [
      "Put your phone in another room for the next forty-five minutes.",
      "Close every tab except the one you are actually working in.",
      "Name the one thing that must get done today, before you open anything.",
      "Turn off notifications until lunch.",
      "Work in one sitting until the task is finished, not until you are bored.",
      "Say no to one request today so the main thing survives.",
      "Clear your desk of everything that belongs to a different job.",
      "Set a timer and do not move until it goes off.",
      "When you sit down to work, decide the one thing that must be finished.",
      "Before opening something new, close what you already have open.",
      "When you get interrupted, note where you were so returning is cheap.",
    ],
  },

  // ── RESPONSIBLE ───────────────────────────────────────────────
  "Responsible": {
    foundationScriptures: ["wp_03", "wp_16", "ver_29", "p047", "p050", "p3101", "p501", "ver_27"],
    quotes: [
      "Owning your part is faster than explaining it.",
      "The small things reveal what you would do with large ones.",
      "Blame changes nothing that ownership would not change better.",
      "Nobody is checking, and it still belongs to you.",
      "An excuse costs less today and more every day after.",
      "What you agreed to is a debt until it is done.",
      "Reliable people are just people who stopped negotiating with themselves.",
      "The job is not over when the interesting part ends.",
      "Responsibility is what you carry without being reminded.",
      "The excuse costs more the second time you use it.",
      "Being trusted with small things is how large things arrive.",
    ],
    affirmations: [
      "I own my part without an excuse attached.",
      "I can be trusted with what is mine.",
      "I will do what I said I would do.",
      "I do not need to be reminded.",
      "I can carry this without complaining about it.",
      "I am answerable for how this turns out.",
      "I finish what belongs to me.",
      "I do not wait to be asked twice.",
      "I can say it was mine without an excuse attached.",
      "I am learning that carrying it beats explaining it.",
      "I am learning that ownership is faster than explanation.",
    ],
    tips: [
      "Own one mistake today out loud, with no reason attached.",
      "Do the thing you agreed to before anyone has to chase you for it.",
      "Take back one task you quietly hoped someone else would pick up.",
      "Check the thing you assumed was handled.",
      "Reply to the message you have been leaving unanswered.",
      "Finish the paperwork you have been avoiding.",
      "Tell someone the truth about a deadline you are going to miss.",
      "Write down every commitment you made this week and check them off.",
      "When something is yours, say so before anyone has to ask.",
      "Before promising, check your calendar rather than your optimism.",
      "When you drop something, tell the person affected before they discover it.",
    ],
  },

  // ── RELIABLE ──────────────────────────────────────────────────
  "Reliable": {
    foundationScriptures: ["wp_01", "ver_29", "p019", "p047", "wp_03", "ver_27", "p024", "p501"],
    quotes: [
      "Being trusted is built from small kept promises, not large ones.",
      "People remember whether you turned up, long after they forget why.",
      "The one who is faithful with a few things gets handed more.",
      "Consistency is a kindness you do to everyone around you.",
      "A promise you might keep is worse than one you did not make.",
      "Trust takes years to build and one no-show to dent.",
      "Being on time is a way of saying their time counts.",
      "The person who always shows up changes what a group can attempt.",
      "Reliability is boring and irreplaceable.",
      "People plan their lives around who they can count on.",
      "Turning up is the whole reputation.",
    ],
    affirmations: [
      "I am becoming someone others can depend on.",
      "I am predictable in the way that helps people.",
      "I am worth planning around.",
      "I can be trusted with the small thing.",
      "I am on time because their hours matter.",
      "I do not overpromise.",
      "I am steady whether or not I feel steady.",
      "I am someone people can plan around.",
      "I am learning that being predictable is a gift to people.",
      "I am becoming someone whose small yes still means yes.",
      "I am learning that trust is built one small thing at a time.",
    ],
    tips: [
      "Turn up five minutes early to the next thing you committed to.",
      "Say no today to something you would probably not deliver.",
      "Confirm you are coming before they wonder whether you are.",
      "Keep the small promise you made that nobody would notice you breaking.",
      "Put every commitment you made today into your calendar before bed.",
      "Tell someone now if you are going to be late, not when you already are.",
      "Do the thing you promised last week, today.",
      "Follow through on the offer you made in passing.",
      "When you agree to something, put it somewhere you will actually see it.",
      "Before saying yes, imagine the day it lands on.",
      "When you are going to be late, say so while it is still useful information.",
    ],
  },

  // ── PRODUCTIVE ────────────────────────────────────────────────
  "Productive": {
    foundationScriptures: ["wp_21", "wp_26", "wp_12", "ver_16", "p039", "p044", "wp_05", "p038"],
    quotes: [
      "Motion and progress are different things.",
      "A finished small thing outranks an unfinished large one.",
      "Planning can become the most comfortable way to avoid the work.",
      "You will not out-organise a task you keep not starting.",
      "The goal is output, not the feeling of being busy.",
      "Chasing fantasies costs the same hours as tilling the field.",
      "Done is a real state; nearly done is not.",
      "What gets finished is what gets counted.",
      "Output is what closes, not what opens.",
      "Being busy is easier than being useful.",
      "A short list finished beats a long list admired.",
    ],
    affirmations: [
      "I can finish what I started today.",
      "I would rather complete one thing than open three.",
      "I can start before I feel ready.",
      "I am making real progress today.",
      "I can turn this plan into a first step.",
      "I do not confuse busy with useful.",
      "I can ship it as it is.",
      "I am moving something forward today.",
      "I am learning that done beats nearly done.",
      "I am learning that a shipped thing beats a perfect plan.",
      "I am learning that busy and useful are not the same thing.",
    ],
    tips: [
      "Finish the task that is closest to done before opening a new one.",
      "Write tomorrow's three priorities before you close today.",
      "Break the thing you are avoiding into a step that takes ten minutes.",
      "Delete or delegate one item from your list instead of carrying it again.",
      "Ship the version that is good enough and stop polishing it.",
      "Do the two-minute jobs now instead of listing them.",
      "Start the hardest task first, before your energy goes.",
      "Set an end time for today's work and stop when you reach it.",
      "When your list is long, do the item that unblocks the others.",
      "Before adding a task, ask whether anything can come off.",
      "When you finish something, close it properly rather than drifting on.",
    ],
  },

  // ── PREPARED ──────────────────────────────────────────────────
  "Prepared": {
    foundationScriptures: ["wp_09", "wp_08", "p017", "p042", "p050", "ver_16", "p029", "p037"],
    quotes: [
      "Counting the cost is ordinary sense, not pessimism.",
      "Most panics are just decisions that were left too late.",
      "Ready is a thing you become in advance or not at all.",
      "The work you do the night before buys back the morning.",
      "You cannot improvise your way through something you never learned.",
      "Preparation is invisible until the moment it is the only thing that matters.",
      "Deciding in advance is how you avoid deciding while tired.",
      "Knowing what you have is the first part of managing it.",
      "Panic is usually a decision that got postponed.",
      "Being ready is a decision made well in advance.",
      "Most emergencies were once a small task.",
    ],
    affirmations: [
      "I can get ready before I need to be.",
      "I do not have to be caught out by this.",
      "I can think it through now instead of later.",
      "I know what is coming this week.",
      "I can do the groundwork today.",
      "I am ready for the part I can see.",
      "I would rather prepare than react.",
      "I can decide this before the moment arrives.",
      "I can do tonight what tomorrow will need.",
      "I am becoming someone tomorrow will thank.",
      "I am learning that preparation is a kindness to my future self.",
    ],
    tips: [
      "Lay out everything you need for tomorrow morning before you sleep.",
      "Read the agenda before the meeting, not during it.",
      "Write down the three questions you expect to be asked.",
      "Look at the whole week today and find where it will go wrong.",
      "Do the first ten minutes of tomorrow's hardest job tonight.",
      "Check what you actually have before you commit to it.",
      "Decide now what you will do when the thing you are dreading happens.",
      "Pack the bag, print the form, or charge the thing tonight.",
      "When you know something is coming, do the first small piece early.",
      "Before you finish for the day, set up tomorrow's first task.",
      "When you make a plan, decide in advance what you will do if it fails.",
    ],
  },

  // ── TEACHABLE ─────────────────────────────────────────────────
  "Teachable": {
    foundationScriptures: ["p003", "ver_37", "p051", "p902", "p001", "p010", "p037", "p016"],
    quotes: [
      "Being corrected today is cheaper than being wrong for a year.",
      "The fastest learners are the ones least invested in being right.",
      "You cannot learn something you are busy defending.",
      "Feedback is information before it is judgement.",
      "The expert who stopped asking questions stopped a while ago.",
      "Someone in the room knows the thing you are missing.",
      "Defending yourself is how you stay exactly the same.",
      "Being new at something is the price of ever being good at it.",
      "Being teachable is worth more than being experienced.",
      "The moment you stop asking is the moment you stop growing.",
      "Correction is cheaper than consequence.",
    ],
    affirmations: [
      "I can take a correction and use it.",
      "I do not have to be the most experienced person here.",
      "I can say that I am stuck.",
      "I am willing to be a beginner.",
      "I am here to get better, not to look capable.",
      "I would rather learn than look capable.",
      "I can change my mind with new information.",
      "I would rather improve than defend.",
      "I am becoming someone who stays a learner.",
      "I can be new at something without shame.",
      "I am learning that being right matters less than getting better.",
    ],
    tips: [
      "Ask one person what you are getting wrong, and do not defend the answer.",
      "Ask for the explanation you have been pretending to follow.",
      "Take notes in a conversation where you would normally just nod.",
      "Ask someone junior to you how they would do it.",
      "Read or watch something about the part of your work you avoid.",
      "Sit with a piece of criticism for a day before responding to it.",
      "Ask a follow-up question instead of moving to your own point.",
      "Try the method you were sceptical about, properly, once.",
      "When you get feedback, ask a question before you explain yourself.",
      "Before dismissing an approach, try it properly once.",
      "When someone knows more than you, let them talk longer than feels comfortable.",
    ],
  },

  // ── EXCELLENT ─────────────────────────────────────────────────
  "Excellent": {
    foundationScriptures: ["wp_06", "wp_07", "wp_19", "wp_23", "wp_22", "ver_12", "ver_48", "p047"],
    quotes: [
      "Excellence is a habit long before it is a reputation.",
      "Skill opens doors that ambition only knocks on.",
      "Good enough is a decision, so make it deliberately.",
      "The last ten percent is what people actually remember.",
      "Craft is what you do when the deadline already passed.",
      "Nobody notices the care until they see work without it.",
      "Rushed and finished are not the same as done well.",
      "Doing it properly is a form of respect for whoever receives it.",
      "Excellence is the last ten percent.",
      "Care shows in the parts nobody inspects.",
      "Quality is a habit you cannot fake on a deadline.",
    ],
    affirmations: [
      "I can do today's work with excellence.",
      "I will not hand over something I am embarrassed by.",
      "I am not in a hurry to be finished.",
      "I care how this is made, not just that it is.",
      "I can do this properly.",
      "I am not finished when it merely works.",
      "I put my name on this.",
      "I can raise the standard here.",
      "I can take the extra pass before calling it done.",
      "I am becoming someone who signs their own work.",
      "I am learning that quality is a habit rather than an event.",
    ],
    tips: [
      "Check the thing you were about to send, once more, properly.",
      "Fix the small flaw you were hoping nobody would notice.",
      "Take the extra ten minutes on the part people will see first.",
      "Ask someone whose standard is higher than yours to look at it.",
      "Do the finishing touches you normally skip when you are tired.",
      "Redo the piece you know you rushed last week.",
      "Tidy the work you are handing to someone else before you hand it over.",
      "Name one thing about today's work you would do better, and do it.",
      "When you think you are finished, check the part people will see first.",
      "Before you call it done, look at it once more with fresh eyes.",
      "When you are rushing, decide in advance what you will not compromise on.",
    ],
  },

  // ── GOOD STEWARD ──────────────────────────────────────────────
  "Good Steward": {
    foundationScriptures: ["wp_02", "wp_17", "wp_08", "wp_03", "ver_29", "p007", "p025", "ver_07"],
    quotes: [
      "What you were given is not the same as what you own.",
      "How you handle small money predicts how you handle everything.",
      "Most things are lost to inattention rather than disaster.",
      "A gift you never use was still entrusted to you.",
      "Looking after it well is quieter work than acquiring more.",
      "Time is the resource you cannot get a second allocation of.",
      "Managing what you have beats wishing for what you do not.",
      "Care shows up in maintenance, not in acquisition.",
      "Take care of what you have before asking for more.",
      "Stewardship is looking after what was never yours.",
      "What you neglect, you eventually lose.",
    ],
    affirmations: [
      "I can take good care of what I have been given.",
      "I am managing this, not owning it.",
      "I can look after what is in front of me.",
      "I know what I actually have.",
      "I can use my gifts rather than store them.",
      "I am trustworthy with small amounts.",
      "I can make what I have go further.",
      "I will leave this better than I found it.",
      "I am becoming someone who tends things rather than replaces them.",
      "I can be intentional with my time and attention.",
      "I do not need more in order to become more responsible.",
    ],
    tips: [
      "Check the state of one thing you have been neglecting.",
      "Look at exactly what you spent this week, without flinching.",
      "Maintain something today instead of replacing it.",
      "Use one skill you have been leaving unused.",
      "Cancel or repair one thing that has been quietly costing you.",
      "Give away something useful that you are not using.",
      "Track where your hours actually went today.",
      "Put something aside today, however small the amount.",
      "Take inventory of what you already have before deciding you need something new.",
      "Treat your time like a resource, not what is left after everything else.",
      "When something breaks, ask whether it can be repaired before replacing it.",
    ],
  },

  // ── SERVANT LEADER ────────────────────────────────────────────
  "Servant Leader": {
    foundationScriptures: ["wp_04", "wp_22", "wp_16", "wp_02", "ver_15", "p026", "ver_34", "p3101"],
    quotes: [
      "The route to the front runs through serving the people already there.",
      "People copy what you do long before they weigh what you said.",
      "Authority is lent by the people who agree to follow.",
      "The leader who does the unseen part changes what a team believes is normal.",
      "Taking the blame and sharing the credit is the whole job.",
      "Nobody follows someone who has never carried anything heavy.",
      "Going first is more persuasive than being right.",
      "A title tells people where you sit, not whether to trust you.",
      "Leadership is measured by who grows around you.",
      "The best leaders carry the heaviest end.",
      "Serving is not beneath leading. It is leading.",
    ],
    affirmations: [
      "I can lead by doing the part nobody sees.",
      "I can go first.",
      "I take the blame and pass on the credit.",
      "I am here to make them better at this.",
      "I can serve the people I am responsible for.",
      "I would rather they get the recognition.",
      "I can do the job I would ask of anyone.",
      "I lead by what I am willing to carry.",
      "I am becoming someone who serves without needing recognition.",
      "I can put somebody else at the front of the queue.",
      "I am learning that leading means going first with the hard part.",
    ],
    tips: [
      "Do the least glamorous job on your team today, without announcing it.",
      "Give the credit for something to the person who actually did it.",
      "Take the blame publicly for something that went wrong on your watch.",
      "Ask someone you lead what would make their week easier, then do it.",
      "Clear an obstacle for someone instead of asking them to work around it.",
      "Stay behind and finish the part nobody wants to do.",
      "Let someone else make the decision and back them in it.",
      "Do the task you would never ask anyone else to do.",
      "When something unglamorous needs doing, do it without making it visible.",
      "Before giving direction, ask what is getting in their way.",
      "When the team gets credit, let it stay with them.",
    ],
  },

  // ── PURPOSEFUL ────────────────────────────────────────────────
  "Purposeful": {
    foundationScriptures: ["wp_10", "wp_11", "wp_15", "wp_12", "p044", "ver_17", "p022", "p3001"],
    quotes: [
      "Knowing why makes the boring parts survivable.",
      "The work was prepared before you were.",
      "Drifting is a decision that gets made by not making one.",
      "A goal you are moving toward is different from one you are hoping for.",
      "Planning your course and trusting the outcome are not opposites.",
      "Most days do not feel meaningful and still are.",
      "Your labour counts whether or not today felt like it counted.",
      "What you give your years to is what you will have given them to.",
      "Purpose turns ordinary work into something worth doing.",
      "Direction matters more than speed.",
      "A life goes wherever the days go.",
    ],
    affirmations: [
      "I know why I am doing this.",
      "I am not drifting today.",
      "I can choose what this day is for.",
      "I was made for good work.",
      "I can press on toward something.",
      "I am not wasting these years.",
      "I can plan and still hold it loosely.",
      "I am spending today on purpose.",
      "I am becoming someone who spends my days on purpose.",
      "I am learning to spend my years the way I spend today.",
      "I am becoming someone whose years point somewhere.",
    ],
    tips: [
      "Write one sentence on why today's main task matters, then do it.",
      "Cut one thing from this week that is not taking you anywhere.",
      "Name what you want to be true in a year, and do one thing toward it.",
      "Ask whether the thing you are about to start is worth the hours.",
      "Spend fifteen minutes on the long-term thing before the urgent one.",
      "Say out loud who today's work is actually for.",
      "Choose the harder task that matters over the easy one that does not.",
      "Look at your calendar and find the hour that serves nothing.",
      "When you are busy, check whether the work is taking you anywhere.",
      "Before saying yes, ask whether it serves what you actually care about.",
      "When the day fragments, protect the hour that matters most.",
    ],
  },

  // ══ CLEANUP: the uncategorised thirteen ════════════════════════════════════
  //
  // Thirteen identities were selectable but belonged to no library category —
  // choosable in the morning flow, invisible when browsing, and still drawing on
  // the shared theme pools. Nine were merged into an identity a user would
  // reasonably expect the same content from; these five survived, were given a
  // category, and are migrated here to the four-pool standard.
  //
  // Each carries the strongest UNIQUE lines from the identity it absorbed, so
  // the merge preserved content rather than discarding it:
  //
  //   Present       absorbs Attentive     Calm      absorbs Steady
  //   Confident     absorbs Bold          Helpful   absorbs Supportive
  //   Compassionate absorbs Empathetic and Thoughtful

  // ── PRESENT ───────────────────────────────────────────────────
  "Present": {
    foundationScriptures: ["ver_11", "ver_04", "ver_21", "ver_35", "p001", "p051", "ver_50", "rel_35"],
    quotes: [
      "Being half-here is the same as being somewhere else.",
      "Half-here is a decision, even when it does not feel like one.",
      "People can feel the difference between being heard and being waited out.",
      "Most people are not asking to be fixed. They are asking to be noticed.",
      "The room can tell where your mind actually is.",
      "Presence is the one gift that cannot be sent.",
      "Nobody remembers the evening you were technically there.",
      "What you are half-doing, you are mostly not doing.",
      "The person in front of you deserves more than the screen in your hand.",
      "Being here is a decision you make repeatedly.",
      "Attention is the clearest way to say someone matters.",
    ],
    affirmations: [
      "I am here, and here is enough.",
      "I can be all the way here for this.",
      "I notice what people need.",
      "I am paying attention today.",
      "I can stop scanning the room.",
      "I do not have to be anywhere else right now.",
      "I can arrive before I speak.",
      "I am with them, not just near them.",
      "I am becoming more present with the people in front of me.",
      "I do not have to give every distraction my attention.",
      "I am learning to notice the moment I am actually in.",
    ],
    tips: [
      "Close the laptop when someone comes into the room.",
      "Before your next meeting or meal, take one breath and arrive.",
      "Look up from what you are doing when someone starts talking.",
      "Notice one thing someone needs and handle it without being asked.",
      "Eat one meal today with no screen anywhere in reach.",
      "Say the name of the person you are talking to, once.",
      "Leave your phone in the car for one errand today.",
      "Finish the sentence you are reading, then stop reading.",
      "When someone is talking to you, put your phone out of reach.",
      "Notice when your mind jumps ahead and bring your attention back to the conversation.",
      "When you walk in the door, arrive properly before you start doing anything.",
    ],
  },

  // ── CALM ──────────────────────────────────────────────────────
  "Calm": {
    foundationScriptures: ["p004", "p021", "ver_40", "ver_22", "ver_24", "ver_50", "ver_45", "ver_06"],
    quotes: [
      "Nobody can take the pause away from you.",
      "Calm is contagious. So is the other thing.",
      "Steady is a speed you choose, not a mood you wait for.",
      "The people around you borrow your steadiness.",
      "Volume has never once settled a room.",
      "The first reaction is rarely the one you would defend later.",
      "You can feel it fully and still not act on it.",
      "A calm room is usually one person's decision.",
      "Calm is a decision made before the moment needs it.",
      "You can be the thermostat instead of the thermometer.",
      "Reacting fast is not the same as responding well.",
    ],
    affirmations: [
      "I lower the temperature.",
      "I stay level when the day does not.",
      "I can let it pass through me.",
      "I choose my response.",
      "I can take a breath before I answer.",
      "I do not have to match their volume.",
      "I am not in a hurry to react.",
      "I can be the steady one here.",
      "I can bring the temperature down instead of up.",
      "I can slow myself down on purpose.",
      "I am learning that calm is a choice I practise.",
    ],
    tips: [
      "When it heats up today, slow your voice instead of raising it.",
      "Take two minutes outside before you answer the hard message.",
      "When something goes sideways today, name it and breathe once before acting.",
      "Keep one normal routine even if the rest of the day falls apart.",
      "Wait sixty seconds before replying to the message that annoyed you.",
      "Unclench your jaw and drop your shoulders next time you notice them.",
      "Leave the room rather than say the thing you will regret.",
      "Speak at half your usual speed for one difficult conversation.",
      "When the room gets tense, slow your speech rather than raising it.",
      "Before reacting, put your feet flat on the floor and take one breath.",
      "When everything feels urgent, deal with one thing completely.",
    ],
  },

  // ── CONFIDENT ─────────────────────────────────────────────────
  "Confident": {
    foundationScriptures: ["ver_45", "p3101", "p019", "p047", "wp_15", "rel_32", "p040", "ver_42"],
    quotes: [
      "Confidence is quiet. It does not need the room to agree.",
      "Confidence is not certainty. It is willingness to be seen deciding.",
      "The worst answer is usually just no.",
      "Asking is cheaper than wondering.",
      "Volume is not the same as conviction.",
      "Softening it into a question invites someone to answer it for you.",
      "You do not need permission to hold an opinion.",
      "Apologising for taking up space teaches people that you should not.",
      "Confidence is being willing to be wrong in public.",
      "Certainty is not a requirement for acting.",
      "Quiet self-belief outlasts loud self-promotion.",
    ],
    affirmations: [
      "I can say it without shrinking.",
      "I belong in this room.",
      "I put my hand up first.",
      "I ask for what I want.",
      "I can be seen deciding.",
      "I do not need everyone to agree with me.",
      "I can state it plainly.",
      "I am allowed to take up room here.",
      "I can stand behind what I think without flinching.",
      "I can speak without apologising for speaking.",
      "I am learning that quiet confidence outlasts noise.",
    ],
    tips: [
      "Say your idea today without softening it into a question.",
      "Ask for the thing you have already decided you want.",
      "Name the number, the date or the answer you actually want.",
      "Start it today at its smallest possible size.",
      "Speak first in one meeting or conversation today.",
      "Remove the word just from one message before you send it.",
      "Say what you think before you hear what everyone else thinks.",
      "Put your name forward for the thing you keep watching.",
      "When you speak, remove the qualifiers you added to soften it.",
      "Before apologising, check whether you have actually done anything wrong.",
      "When you want something, ask for it directly rather than hinting.",
    ],
  },

  // ── HELPFUL ───────────────────────────────────────────────────
  "Helpful": {
    foundationScriptures: ["p031", "ver_34", "ver_19", "rel_25", "ver_46", "wp_02", "ver_09", "p036"],
    quotes: [
      "The unasked thing is the one people remember.",
      "Helpful means their load is lighter, not that you looked busy.",
      "Turning up is most of what support actually is.",
      "A promise to be there means more once it is in the calendar.",
      "Offering to help and helping are different acts.",
      "Most people will not ask twice.",
      "Somebody always ends up doing it. It may as well be you.",
      "Useful beats sympathetic on almost every hard day.",
      "Helpfulness is noticing before being asked.",
      "The small practical thing usually beats the sympathetic word.",
      "Being useful is a form of love.",
    ],
    affirmations: [
      "I do the unasked thing.",
      "I make someone's load lighter.",
      "I am easy to lean on.",
      "I am someone others can lean on.",
      "I spot it and handle it.",
      "I can carry part of this for them.",
      "I see the gap and I fill it.",
      "I finish it rather than mention it.",
      "I am learning to spot the gap before it is pointed out.",
      "I am becoming someone whose help arrives unannounced.",
      "I choose usefulness over good intentions.",
    ],
    tips: [
      "Do one thing today that nobody asked you to do.",
      "Take a task off someone's plate without announcing it.",
      "Go to, watch, or ask about someone else's thing today.",
      "Offer specific help instead of telling them to let you know.",
      "Put the thing you said you would attend into your calendar now.",
      "Do the washing up, the form or the lift before anyone mentions it.",
      "Reply to the person waiting on you before you start anything new.",
      "Find the job nobody has claimed and claim it.",
      "When you spot something that needs doing, do it rather than mentioning it.",
      "Before offering help, make the offer specific enough to accept.",
      "When someone declines your help, leave the door open without pressing.",
    ],
  },

  // ── COMPASSIONATE ─────────────────────────────────────────────
  "Compassionate": {
    foundationScriptures: ["ver_49", "ver_15", "ver_33", "rel_24", "ver_21", "rel_35", "p035", "ver_46"],
    quotes: [
      "It makes sense from where they are standing.",
      "You do not have to agree with someone to understand them.",
      "Understanding first costs nothing.",
      "The small thing remembered outweighs the big thing announced.",
      "Timing matters as much as the gesture. Sooner reads as truer.",
      "Most people are carrying something they have not mentioned.",
      "Pity looks down. Compassion sits beside.",
      "Noticing is where kindness starts, and where it usually stops.",
      "Compassion is what happens when noticing turns into moving.",
      "Everyone is fighting something you cannot see.",
      "Kindness aimed at someone struggling beats advice.",
    ],
    affirmations: [
      "I feel it from their side.",
      "I can understand without agreeing.",
      "I think of them before myself.",
      "I notice, and I act on it.",
      "I can sit with someone in a hard thing.",
      "I do not need to fix this to help.",
      "I can be gentle with what I do not know.",
      "I can imagine their day before I judge it.",
      "I am learning to assume there is more going on than I can see.",
      "I can sit with someone without fixing them.",
      "I am learning to be gentle with people I do not fully understand.",
    ],
    tips: [
      "Ask how something felt, not just what happened.",
      "Do one small thing for someone based on something they told you before.",
      "Send a message that starts with their day, not yours.",
      "Assume there is a reason before you decide there is not.",
      "Ask about the thing they mentioned once and never raised again.",
      "Stay ten minutes longer with the person having a bad day.",
      "Learn one thing about what someone is going through before you advise.",
      "Check on the person who said they were fine.",
      "When someone shares something hard, resist comparing it to your own.",
      "Before offering advice, ask whether they want help or company.",
      "When someone is struggling, stay a little longer than is comfortable.",
    ],
  },

  // ══ THE LAST TWO LEGACY IDENTITIES ═════════════════════════════════════════
  //
  // Respectful and Slow to Anger were the only selectable identities still
  // reading from the legacy carry table. Migrating them makes the library
  // uniform: every identity a user can choose now has its own four pools.
  //
  // Categories are UNCHANGED — both stay in RELATIONSHIPS. Slow to Anger reads
  // as a Character trait and shares three themes with Patient and Calm, but
  // moving it is a separate decision, and Self-Controlled is deliberately being
  // left alone until the Mindset category is built.

  // ── RESPECTFUL ────────────────────────────────────────────────
  "Respectful": {
    foundationScriptures: ["ver_15", "ver_34", "rel_24", "ver_31", "p041", "p026", "rel_32", "p046"],
    quotes: [
      "How you treat people who can do nothing for you is who you are.",
      "Respect is not something people earn by rank.",
      "Being busy is not a reason to be curt.",
      "The person serving you is not a function.",
      "Courtesy costs nothing and is noticed by everyone who receives it.",
      "You can disagree with someone without diminishing them.",
      "Titles tell you where someone sits, not what they are worth.",
      "Everyone is somebody's whole world.",
      "Respect is the same whether or not it is returned.",
      "Everyone deserves the version of you that you give important people.",
      "Dignity is not something you hand out selectively.",
    ],
    affirmations: [
      "I treat everyone as someone.",
      "I meet nobody today who does not matter.",
      "I can disagree without belittling.",
      "I speak to people, not past them.",
      "I am not too busy to be decent.",
      "I give people the courtesy I would want.",
      "I honour people I will never see again.",
      "I can be respectful when I am not respected.",
      "I am becoming someone who treats every person as someone.",
      "I am becoming someone who separates the argument from the person.",
      "I am learning that courtesy is not something people earn.",
    ],
    tips: [
      "Look up and make eye contact with someone easy to overlook.",
      "Use someone's name, and thank them properly.",
      "Disagree with the idea today without a word about the person.",
      "Greet the person everyone else walks past.",
      "Say please and thank you to someone paid to help you.",
      "Reply to the message you were going to ignore.",
      "Ask the opinion of someone who does not usually get asked.",
      "Hold the door, and wait for them to reach it.",
      "When you disagree, argue with the idea and leave the person alone.",
      "Before interrupting, decide whether what you have is worth what it costs them.",
      "When you speak to someone serving you, use the tone you would use with your boss.",
    ],
  },

  // ── SLOW TO ANGER ─────────────────────────────────────────────
  "Slow to Anger": {
    foundationScriptures: ["ver_04", "ver_40", "p004", "p021", "p030", "ver_24", "ver_06", "ver_41"],
    quotes: [
      "The second reaction is the one you get to choose.",
      "Slow to anger is not never angry. It is never first-angry.",
      "The delay is the whole discipline.",
      "Anger arrives fast and leaves slowly. Answer it in that order.",
      "The ten seconds you did not take are the ones you will remember.",
      "Being right early is worth less than being right calmly.",
      "Heat makes small things look like betrayals.",
      "You will almost never regret the sentence you did not send.",
      "Anger is quick, and almost nothing good is.",
      "What you do in the first ten seconds is rarely what you would choose.",
      "Being slow to anger is not being slow to care.",
    ],
    affirmations: [
      "I let the first reaction pass.",
      "I stay slow when it would be easy to be fast.",
      "I can be angry and still be quiet.",
      "I do not answer while I am hot.",
      "I can wait this out.",
      "I own what comes after the first feeling.",
      "I am not required to respond right now.",
      "I can name it instead of firing it.",
      "I am becoming slower to anger and quicker to listen.",
      "I can feel angry without acting on it.",
      "I am learning that my first reaction is not my only option.",
    ],
    tips: [
      "When something lands badly today, wait ten seconds before you answer.",
      "Decide nothing important while you are still hot.",
      "Draft the angry reply, then leave it unsent until tomorrow.",
      "Put the phone down before you answer the message that stung.",
      "Say you need a minute instead of saying the next thing.",
      "Walk to the end of the road before you continue the conversation.",
      "Count the cost of the sentence before you say it.",
      "Let the first version of your answer go unsaid today.",
      "Before responding when you are frustrated, pause for five seconds and lower your voice.",
      "When a message annoys you, draft the reply and send it tomorrow.",
      "When heat rises, describe what you are feeling rather than acting on it.",
    ],
  },

  // ══ THE MINDSET CATEGORY ═══════════════════════════════════════════════════
  //
  // How I meet what the day does to me — as distinct from what I do (WORK &
  // PURPOSE), who I am to people (RELATIONSHIPS) or what I am like
  // (CHARACTER). Six identities: Confident, Calm and Self-Controlled moved here
  // from CHARACTER with their approved content untouched, and these three built
  // new.
  //
  // Scripture leans on constants/mindsetScripture, a fifth pool added because
  // recovering from a setback, seeing yourself honestly and holding a plan
  // loosely barely appear in the first four.

  // ── RESILIENT ─────────────────────────────────────────────────
  "Resilient": {
    foundationScriptures: ["mnd_01", "mnd_02", "mnd_03", "mnd_04", "mnd_05", "p024", "ver_05", "ver_39"],
    quotes: [
      "The question is never whether you fall. It is how long you stay down.",
      "Pressed on every side is not the same as crushed.",
      "Trouble does not build your strength so much as report on it.",
      "Starting again is a skill, and it improves with use.",
      "Most people who got there simply outlasted the version of themselves that quit.",
      "A setback is information, not a verdict.",
      "You have already survived every worst day so far.",
      "Nobody is measured by the day it went wrong.",
      "The comeback is quieter than the setback.",
      "Hard days end, and you are still here.",
      "Strength is what is left after the thing you thought would finish you.",
    ],
    affirmations: [
      "I can begin again today.",
      "I have been through worse than this.",
      "I get back up.",
      "I can treat this as a setback, not an ending.",
      "I am still standing.",
      "I can carry this until it passes.",
      "I do not quit on a bad day.",
      "I will still be here tomorrow.",
      "I am becoming someone who gets back up.",
      "I can begin again with whatever is left.",
      "I am learning that a hard day is not a verdict.",
    ],
    tips: [
      "Pick the thing that went wrong last week and try it once more.",
      "Write down one hard thing you have already survived.",
      "Do the smallest possible version of what you gave up on.",
      "Tell one person about the setback instead of hiding it.",
      "Name what actually went wrong, rather than what it says about you.",
      "Get up at your normal time tomorrow, whatever today was.",
      "Do one thing well today so the day counts for something.",
      "Go back to the thing you failed at, on purpose.",
      "When something goes wrong, separate what happened from what it says about you.",
      "Before deciding you are done, sleep on it once.",
      "When you have been knocked back, restart smaller rather than waiting to feel ready.",
    ],
  },

  // ── SELF-AWARE ────────────────────────────────────────────────
  "Self-Aware": {
    foundationScriptures: ["mnd_06", "mnd_07", "mnd_08", "mnd_09", "mnd_10", "p040", "p033", "p022"],
    quotes: [
      "The errors hardest to see are your own, and everyone else can see them.",
      "You cannot fix a pattern you have never named.",
      "Comparison is not assessment, however much it feels like it.",
      "Most people know exactly what sets them off and act surprised every time.",
      "What you do under pressure is the honest version.",
      "Looking honestly is only useful if something changes afterwards.",
      "Your reasons and your motives are not always the same thing.",
      "You are the one person you can never get an outside view of.",
      "You cannot change what you refuse to notice.",
      "Self-awareness is the difference between a pattern and a habit.",
      "Knowing your triggers is half of not being run by them.",
    ],
    affirmations: [
      "I can see myself honestly today.",
      "I know what sets me off.",
      "I can name what I am actually feeling.",
      "I am willing to look at this.",
      "I can tell my reasons from my motives.",
      "I notice my own patterns.",
      "I can be examined without falling apart.",
      "I am honest with myself first.",
      "I am learning to look at myself without flinching.",
      "I can notice my patterns without hating myself for them.",
      "I am learning what sets me off before it runs me.",
    ],
    tips: [
      "Name the feeling you are having before you act on it.",
      "Write down what set you off today, and what it usually is.",
      "Notice the moment your mood changed today, and what caused it.",
      "Say out loud why you actually want the thing you want.",
      "Work out which time of day you are least reasonable.",
      "Re-read the message you sent while you were annoyed.",
      "Notice one thing you did today that you would criticise in someone else.",
      "Spend five minutes tonight asking how the day actually went.",
      "When you react strongly, ask what it reminded you of.",
      "Before blaming the situation, check whether this has happened before.",
      "When you notice a pattern, name it plainly rather than excusing it.",
    ],
  },

  // ── ADAPTABLE ─────────────────────────────────────────────────
  "Adaptable": {
    foundationScriptures: ["mnd_11", "mnd_12", "mnd_13", "wp_11", "ver_35", "p017", "p032", "p029"],
    quotes: [
      "A plan is a starting position, not a promise.",
      "You are working with less information than you think.",
      "A way through the wilderness is still a way. It is just not the road you expected.",
      "Holding a plan loosely is not the same as having no plan.",
      "The people who cope best are rarely the ones who predicted it.",
      "Adapting early costs less than adapting late.",
      "Knowing how to have little and how to have plenty are two different skills.",
      "Rigidity looks like strength right up until it snaps.",
      "Adaptable is not indecisive. It is awake.",
      "The plan was always a guess.",
      "What worked last time is not automatically what works now.",
    ],
    affirmations: [
      "I can change my approach without changing my aim.",
      "I am not married to how I pictured this.",
      "I can work with what actually happened.",
      "I do not need it to go my way to keep going.",
      "I can start from here.",
      "I am able to adjust.",
      "I do not owe anything to the plan I pictured.",
      "I can be flexible without being aimless.",
      "I am becoming someone who bends without breaking.",
      "I can work with the day I actually got.",
      "I am learning that a detour is not a defeat.",
    ],
    tips: [
      "Change one plan today that has stopped fitting the facts.",
      "Ask what you would do if your first option disappeared.",
      "Say the plan has changed out loud, instead of quietly hoping.",
      "Try the approach you dismissed the first time.",
      "Rewrite today's list after the thing that went wrong.",
      "Give up one detail you are attached to so the whole thing can move.",
      "Decide which single part you would keep if you could only keep one.",
      "Do it the way that works today rather than the way you planned.",
      "When the plan breaks, ask what is still possible rather than what is lost.",
      "Before insisting on your approach, check whether the conditions have changed.",
      "When you are stuck, change one variable rather than starting again.",
    ],
  },
};

/** Case- and space-tolerant lookup, matching how identities are compared elsewhere. */
function entryFor(identity?: string | null): IdentityContent | undefined {
  const want = (identity ?? "").trim().toLowerCase();
  if (!want) return undefined;
  const key = (Object.keys(IDENTITY_CONTENT) as IdentityWord[])
    .find(w => w.toLowerCase() === want);
  return key ? IDENTITY_CONTENT[key] : undefined;
}

/** Has this identity been written into the new library yet? */
export function hasIdentityContent(identity?: string | null): boolean {
  return !!entryFor(identity);
}

/**
 * The three feed groups for an identity, or null if it has not been written yet.
 *
 * The return type is `FeedContent`, so `foundationScriptures` is not on the
 * value a feed builder receives. This is the seam that keeps Scripture out of
 * the scroll.
 */
export function feedContentFor(identity?: string | null): FeedContent | null {
  const entry = entryFor(identity);
  if (!entry) return null;
  const { quotes, affirmations, tips } = entry;
  return { quotes, affirmations, tips };
}

/**
 * The curated Foundation Scripture ids for an identity.
 *
 * Empty means "none written yet" — Today's Foundation then selects by theme
 * exactly as it does now. ONLY the Foundation may call this.
 */
export function foundationScripturesFor(identity?: string | null): readonly ScriptureId[] {
  return entryFor(identity)?.foundationScriptures ?? [];
}

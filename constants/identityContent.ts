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
    ],
  },

  // ── GENEROUS ─────────────────────────────────────────────────────────────
  //
  // Giving time, attention, resources, encouragement or help unselfishly.
  Generous: {
    foundationScriptures: ["p043", "p031", "ver_34", "ver_19", "p007", "p036", "ver_09", "ver_46"],
    quotes: [
      "What is in my hands today is for someone else too.",
      "Open hands hold more than clenched ones.",
      "Generosity is a habit, not a surplus.",
      "I underestimate what I could spare.",
      "Giving quietly is what keeps it a gift.",
      "The best thing I can give most people is my attention.",
      "Waiting until I can afford it is how nobody ever gives.",
      "What I hold too tightly ends up holding me.",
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
      "Waiting to be owed correctly can cost you years.",
      "The retelling does more damage than the original offence did.",
      "Forgiveness is a decision first and a feeling much later.",
      "Holding it does not make them sorrier.",
      "Most reconciliations are shorter than the dread that precedes them.",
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
    ],
    tips: [
      "Notice when you start rehearsing what they did, and stop the replay.",
      "Make the first move toward someone even though you were the one wronged.",
      "Get through today without repeating their offence to a third person.",
      "Pray for the person you are still angry at, by name.",
      "Do one ordinary kindness for someone who wronged you.",
      "Have the short conversation you have been avoiding, and keep it short.",
      "Write what you are owed, then decide not to collect it.",
      "Delete the message you have been keeping as evidence.",
    ],
  },

  // ── MORE ENCOURAGING ──────────────────────────────────────────
  "More Encouraging": {
    foundationScriptures: ["rel_34", "rel_35", "rel_30", "ver_46", "ver_31", "ver_19", "p031", "ver_34"],
    quotes: [
      "Unspecific praise is heard as politeness, not encouragement.",
      "Effort is the part they can repeat tomorrow.",
      "Overheard praise is believed more than praise said to your face.",
      "The most capable people are encouraged least often.",
      "Routine work becomes invisible unless somebody names it.",
      "People move toward the version of themselves you describe.",
      "A message that asks for nothing is remembered for weeks.",
      "A kind word costs almost nothing and is rarely the first thing we reach for.",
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

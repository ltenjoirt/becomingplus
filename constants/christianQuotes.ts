// ─────────────────────────────────────────────────────────────────────────────
// WORDS TO CARRY — the daily quote.
//
// One quote a day from a Christian whose words have outlived them. It is the
// featured content on the main screen, and it replaced a rotation of THOUGHT /
// TIP / SPEAK LIFE that said the same kind of thing the Foundation had already
// said an hour earlier.
//
// ── The bar for inclusion ────────────────────────────────────────────────────
//
// A quote goes in this file ONLY if the wording and the attribution can both be
// traced to a published work. That rules out most of what circulates as
// Christian quotation online, and deliberately so — a card that says a person
// said something they did not is the one failure this feature cannot recover
// from, and the internet's supply of confident misattribution is endless.
//
// Rejected on those grounds, and named here so nobody re-adds them:
//
//   "Preach the gospel at all times; when necessary, use words."
//       — not Francis of Assisi. Appears nowhere in his writings.
//   "Humility is not thinking less of yourself, but thinking of yourself less."
//       — not C.S. Lewis. Rick Warren, The Purpose Driven Life.
//   "Do all the good you can, by all the means you can..."
//       — attributed to John Wesley for a century, found in none of his works.
//   "Faith is taking the first step even when you don't see the whole
//    staircase." — attributed to Martin Luther King Jr.; unsourced.
//   "Worry does not empty tomorrow of its sorrow..."
//       — attributed to both Corrie ten Boom and Spurgeon; settled for neither.
//   "God is too good to be unkind, too wise to be mistaken..."
//       — attributed to Spurgeon; the wording is John Ryland's hymn.
//   "Silence in the face of evil is itself evil... Not to act is to act."
//       — attributed to Bonhoeffer everywhere; found in none of his writings.
//   "Christ has no body now but yours."
//       — attributed to Teresa of Avila; a nineteenth-century composition.
//   "Hardships often prepare ordinary people for an extraordinary destiny."
//       — attributed to C.S. Lewis; unsourced.
//   "You have not lived today until you have done something for someone who
//    can never repay you." — attributed to John Bunyan; unsourced.
//
// ── Attribution is to whoever actually said it ───────────────────────────────
//
// `speaker` is the person whose words these are, not the person who made them
// famous. The line about the pit is Betsie ten Boom's; Corrie recorded it. It
// is filed under Betsie, with the source naming Corrie's book, because that is
// what is true.
//
// ── Images ──────────────────────────────────────────────────────────────────
//
// `image` is null for every entry. A portrait ships only when a properly
// licensed local asset exists for it — no hotlinking, no scraped press photos,
// no "probably public domain". The card is designed to read correctly without
// one, so an empty field costs nothing.
// ─────────────────────────────────────────────────────────────────────────────

import type { ImageSourcePropType } from "react-native";

export type ChristianQuote = {
  /**
   * Stable and permanent.
   *
   * A saved quote is stored under this id, so it must never be reused for
   * different words. Editing a quote's text is a new id — the words are the
   * thing that was saved.
   */
  id: string;
  /** Exactly as published. Never trimmed for the card, never modernised. */
  text: string;
  speaker: string;
  /** Where it is actually from. Shown nowhere; kept so the claim is checkable. */
  source: string;
  /**
   * The Becoming+ identities this quote was reviewed and tagged for.
   *
   * Hand-curated, one quote at a time. There is no keyword matcher and no
   * runtime similarity scoring: a quote reaches a person because someone
   * decided it belonged to the word they chose, which is the only way the
   * connection can be trusted.
   */
  identities: readonly string[];
  /**
   * Reviewed and found fitting for ANY identity.
   *
   * These are the quotes about God, grace and the ordinary Christian life that
   * do not narrow to one virtue. They are still a tagging decision rather than
   * a fallback: a quote is only universal because it was read against the
   * question "would this be right for someone becoming Patient, and for someone
   * becoming a Better Father, and for someone becoming Disciplined?" and the
   * answer was yes.
   *
   * They exist so that an identity with few specific quotes is never shown
   * something unrelated — see lib/wordsToCarry.
   */
  universal?: boolean;
  /** A properly licensed LOCAL asset, or null. Never a remote URL. */
  image?: ImageSourcePropType | null;
};

/**
 * The quotes, ordered so that neighbours are by different people.
 *
 * `lib/wordsToCarry` walks this list by a fixed stride, so the ORDER affects
 * which quote lands on which day but never whether one repeats. Adding to the
 * middle is safe; the ids are what saving depends on.
 */
export const CHRISTIAN_QUOTES: ChristianQuote[] = [
  {
    id: "lewis_ordinary_people",
    text: "There are no ordinary people. You have never talked to a mere mortal.",
    speaker: "C.S. Lewis",
    source: "The Weight of Glory (1941)",
    identities: ["Respectful", "Compassionate", "Kind", "Present", "Better Listener", "Servant Leader", "Helpful"],
    image: null,
  },
  {
    id: "spurgeon_snail_ark",
    text: "By perseverance the snail reached the ark.",
    speaker: "Charles Spurgeon",
    source: "John Ploughman's Talk (1868)",
    identities: ["Patient", "Disciplined", "Resilient", "Faithful", "Hopeful", "Hardworking", "Productive"],
    image: null,
  },
  {
    id: "augustine_restless_heart",
    text: "You have made us for yourself, and our heart is restless until it rests in you.",
    speaker: "Augustine of Hippo",
    source: "Confessions, Book I (c. 400)",
    identities: [],
    universal: true,
    image: null,
  },
  {
    id: "bonhoeffer_come_and_die",
    text: "When Christ calls a man, he bids him come and die.",
    speaker: "Dietrich Bonhoeffer",
    source: "The Cost of Discipleship (1937)",
    identities: ["Obedient", "Courageous", "Faithful", "Servant Leader", "Purposeful"],
    image: null,
  },
  {
    id: "tozer_what_comes_to_mind",
    text: "What comes into our minds when we think about God is the most important thing about us.",
    speaker: "A.W. Tozer",
    source: "The Knowledge of the Holy (1961)",
    identities: ["Prayerful", "Wise", "Self-Aware", "Teachable", "Trusting"],
    image: null,
  },
  {
    id: "king_darkness_light",
    text: "Darkness cannot drive out darkness; only light can do that. Hate cannot drive out hate; only love can do that.",
    speaker: "Martin Luther King Jr.",
    source: "Strength to Love (1963)",
    identities: ["More Forgiving", "Peaceful", "Kind", "Compassionate", "Gentle", "Slow to Anger"],
    image: null,
  },
  {
    id: "keller_fully_known",
    text: "To be loved but not known is comforting but superficial. To be known and not loved is our greatest fear. But to be fully known and truly loved is a lot like being loved by God.",
    speaker: "Timothy Keller",
    source: "The Meaning of Marriage (2011)",
    identities: ["Better Husband", "Better Wife", "Better Friend", "Compassionate", "Honest", "Confident"],
    image: null,
  },
  {
    id: "elliot_j_no_fool",
    text: "He is no fool who gives what he cannot keep to gain what he cannot lose.",
    speaker: "Jim Elliot",
    source: "Journal, 28 October 1949; published in Shadow of the Almighty (1958)",
    identities: ["Generous", "Good Steward", "Content", "Courageous", "Purposeful"],
    image: null,
  },
  {
    id: "teresa_let_nothing_disturb",
    text: "Let nothing disturb you. Let nothing frighten you. All things are passing. God never changes. Whoever has God lacks nothing. God alone suffices.",
    speaker: "Teresa of Ávila",
    source: "Bookmark of Teresa of Ávila (c. 1577)",
    identities: ["Calm", "Peaceful", "Content", "Trusting", "Patient", "Resilient"],
    image: null,
  },
  {
    id: "lewis_aim_at_heaven",
    text: "Aim at Heaven and you will get earth thrown in. Aim at earth and you will get neither.",
    speaker: "C.S. Lewis",
    source: "Mere Christianity, Book III (1952)",
    identities: ["Purposeful", "Focused", "Content", "Hopeful", "Wise"],
    image: null,
  },
  {
    id: "newton_great_sinner",
    text: "I am a great sinner, and Christ is a great Saviour.",
    speaker: "John Newton",
    source: "Recorded near the end of his life in Richard Cecil, Memoirs of the Rev. John Newton (1808)",
    identities: [],
    universal: true,
    image: null,
  },
  {
    id: "kempis_man_proposes",
    text: "Man proposes, but God disposes.",
    speaker: "Thomas à Kempis",
    source: "The Imitation of Christ, Book I (c. 1418)",
    identities: ["Adaptable", "Trusting", "Humble", "Prepared", "Purposeful"],
    image: null,
  },
  {
    id: "chambers_deliberate_confidence",
    text: "Faith is deliberate confidence in the character of God whose ways you may not understand at the time.",
    speaker: "Oswald Chambers",
    source: "My Utmost for His Highest (1927)",
    identities: ["Trusting", "Faithful", "Resilient", "Hopeful", "Patient"],
    image: null,
  },
  {
    id: "tenboom_b_no_pit",
    text: "There is no pit so deep that He is not deeper still.",
    speaker: "Betsie ten Boom",
    source: "Recorded by Corrie ten Boom in The Hiding Place (1971)",
    identities: ["Resilient", "Hopeful", "Trusting", "Compassionate"],
    image: null,
  },
  {
    id: "keller_more_sinful",
    text: "We are more sinful and flawed in ourselves than we ever dared believe, yet at the very same time we are more loved and accepted in Jesus Christ than we ever dared hope.",
    speaker: "Timothy Keller",
    source: "The Meaning of Marriage (2011)",
    identities: [],
    universal: true,
    image: null,
  },
  {
    id: "brother_lawrence_business_prayer",
    text: "The time of business does not with me differ from the time of prayer.",
    speaker: "Brother Lawrence",
    source: "The Practice of the Presence of God (1692)",
    identities: ["Prayerful", "Present", "Focused", "Hardworking", "Productive"],
    image: null,
  },
  {
    id: "elliot_e_different_woman",
    text: "The fact that I am a woman does not make me a different kind of Christian, but the fact that I am a Christian makes me a different kind of woman.",
    speaker: "Elisabeth Elliot",
    source: "Let Me Be a Woman (1976)",
    identities: ["Better Wife", "Better Mother", "Better Daughter", "Better Sister", "Confident", "Purposeful"],
    image: null,
  },
  {
    id: "pascal_heart_reasons",
    text: "The heart has its reasons, which reason does not know.",
    speaker: "Blaise Pascal",
    source: "Pensées (1670)",
    identities: ["Wise", "Self-Aware", "Compassionate", "Better Communicator"],
    image: null,
  },
  {
    id: "spurgeon_hold_of_christ",
    text: "It is not thy hold of Christ that saves thee — it is Christ; it is not thy joy in Christ that saves thee — it is Christ.",
    speaker: "Charles Spurgeon",
    source: "All of Grace (1886)",
    identities: [],
    universal: true,
    image: null,
  },
  {
    id: "wesley_world_my_parish",
    text: "I look upon all the world as my parish.",
    speaker: "John Wesley",
    source: "Journal, 11 June 1739",
    identities: ["Generous", "Helpful", "Servant Leader", "Kind", "Compassionate", "Purposeful"],
    image: null,
  },
  {
    id: "bonhoeffer_cheap_grace",
    text: "Cheap grace is grace without discipleship, grace without the cross, grace without Jesus Christ, living and incarnate.",
    speaker: "Dietrich Bonhoeffer",
    source: "The Cost of Discipleship (1937)",
    identities: ["Obedient", "Disciplined", "Honest", "Faithful", "Responsible"],
    image: null,
  },
  {
    id: "augustine_love_and_do",
    text: "Love, and do what you will.",
    speaker: "Augustine of Hippo",
    source: "Homilies on the First Epistle of John, Homily 7 (c. 407)",
    identities: ["Kind", "Compassionate", "Gentle", "Better Husband", "Better Wife", "Wise"],
    image: null,
  },
  {
    id: "chesterton_found_difficult",
    text: "Christianity has not been tried and found wanting; it has been found difficult and not tried.",
    speaker: "G.K. Chesterton",
    source: "What's Wrong with the World, Part I (1910)",
    identities: ["Obedient", "Disciplined", "Honest", "Courageous", "Responsible"],
    image: null,
  },
  {
    id: "king_ultimate_measure",
    text: "The ultimate measure of a man is not where he stands in moments of comfort and convenience, but where he stands at times of challenge and controversy.",
    speaker: "Martin Luther King Jr.",
    source: "Strength to Love (1963)",
    identities: ["Courageous", "Resilient", "Reliable", "Responsible", "Faithful", "Confident"],
    image: null,
  },
  {
    id: "lewis_testing_point",
    text: "Courage is not simply one of the virtues, but the form of every virtue at the testing point.",
    speaker: "C.S. Lewis",
    source: "The Screwtape Letters (1942)",
    identities: ["Courageous", "Honest", "Faithful", "Resilient", "Obedient", "Responsible"],
    image: null,
  },
  {
    id: "bonhoeffer_first_service_listening",
    text: "The first service one owes to others in the fellowship consists in listening to them.",
    speaker: "Dietrich Bonhoeffer",
    source: "Life Together (1939)",
    identities: ["Better Listener", "Present", "Servant Leader", "Better Communicator", "Helpful", "Respectful", "Better Friend"],
    image: null,
  },
  {
    id: "kempis_what_we_have_done",
    text: "At the day of judgement we shall not be asked what we have read, but what we have done.",
    speaker: "Thomas à Kempis",
    source: "The Imitation of Christ, Book I (c. 1418)",
    identities: ["Obedient", "Responsible", "Productive", "Reliable", "Hardworking", "Disciplined"],
    image: null,
  },
  {
    id: "tozer_god_treasure",
    text: "The man who has God for his treasure has all things in one.",
    speaker: "A.W. Tozer",
    source: "The Pursuit of God (1948)",
    identities: ["Content", "Grateful", "Good Steward", "Generous", "Joyful"],
    image: null,
  },
  {
    id: "brother_lawrence_little_things",
    text: "We ought not to be weary of doing little things for the love of God, who regards not the greatness of the work, but the love with which it is performed.",
    speaker: "Brother Lawrence",
    source: "The Practice of the Presence of God (1692)",
    identities: ["Faithful", "Excellent", "Hardworking", "Better Mother", "Better Father", "Helpful", "Productive"],
    image: null,
  },
  {
    id: "bonhoeffer_interrupted",
    text: "We must be ready to allow ourselves to be interrupted by God.",
    speaker: "Dietrich Bonhoeffer",
    source: "Life Together (1939)",
    identities: ["Adaptable", "Present", "Helpful", "Patient", "Prayerful", "Focused"],
    image: null,
  },
  {
    id: "king_what_are_you_doing",
    text: "Life's most persistent and urgent question is: what are you doing for others?",
    speaker: "Martin Luther King Jr.",
    source: "Sermon, \"Conquering Self-Centredness\" (1957)",
    identities: ["Helpful", "Generous", "Servant Leader", "Kind", "Compassionate", "Purposeful"],
    image: null,
  },
  {
    id: "king_time_is_always_right",
    text: "The time is always right to do what is right.",
    speaker: "Martin Luther King Jr.",
    source: "Address at Oberlin College (1964)",
    identities: ["Courageous", "Honest", "Obedient", "Responsible", "Disciplined", "Reliable"],
    image: null,
  },
  {
    id: "wesley_think_alike",
    text: "Though we cannot think alike, may we not love alike?",
    speaker: "John Wesley",
    source: "Sermon 39, \"Catholic Spirit\" (1750)",
    identities: ["Peaceful", "More Forgiving", "Respectful", "Kind", "Better Brother", "Better Sister", "Gentle", "Humble"],
    image: null,
  },
  {
    id: "newton_not_what_i_ought",
    text: "I am not what I ought to be, I am not what I wish to be, I am not what I hope to be; but by the grace of God I am not what I once was.",
    speaker: "John Newton",
    source: "Letters, published in his Works (1808)",
    identities: [],
    universal: true,
    image: null,
  },
  {
    id: "pascal_sit_quietly",
    text: "All of humanity's problems stem from man's inability to sit quietly in a room alone.",
    speaker: "Blaise Pascal",
    source: "Pensées (1670)",
    identities: ["Present", "Calm", "Focused", "Self-Aware", "Patient", "Content", "Self-Controlled"],
    image: null,
  },
  {
    id: "chesterton_may_be_lost",
    text: "The way to love anything is to realise that it may be lost.",
    speaker: "G.K. Chesterton",
    source: "Tremendous Trifles (1909)",
    identities: ["Grateful", "Present", "Better Husband", "Better Wife", "Better Son", "Better Daughter", "Better Father", "Better Mother"],
    image: null,
  },
  {
    id: "augustine_faith_to_see",
    text: "Faith is to believe what you do not see; the reward of this faith is to see what you believe.",
    speaker: "Augustine of Hippo",
    source: "Sermon 43 (c. 400)",
    identities: ["Trusting", "Hopeful", "Faithful", "Prayerful", "Resilient"],
    image: null,
  },
  {
    id: "augustine_foundation_humility",
    text: "Do you wish to rise? Begin by descending. You plan a tower that will pierce the clouds? Lay first the foundation of humility.",
    speaker: "Augustine of Hippo",
    source: "Sermon 69 (c. 400)",
    identities: ["Humble", "Servant Leader", "Teachable", "Self-Aware", "Confident", "Purposeful"],
    image: null,
  },
  {
    id: "taylor_gods_supply",
    text: "God's work done in God's way will never lack God's supply.",
    speaker: "Hudson Taylor",
    source: "Quoted in Howard Taylor, Hudson Taylor's Spiritual Secret (1932)",
    identities: ["Trusting", "Purposeful", "Prayerful", "Good Steward", "Content", "Prepared"],
    image: null,
  },
  {
    id: "elliot_j_be_all_there",
    text: "Wherever you are, be all there.",
    speaker: "Jim Elliot",
    source: "Journal; published in Shadow of the Almighty (1958)",
    identities: ["Present", "Focused", "Better Father", "Better Mother", "Better Husband", "Better Wife", "Better Listener", "Better Friend"],
    image: null,
  },
  {
    id: "merton_not_for_ourselves",
    text: "We do not exist for ourselves alone, and it is only when we are fully convinced of this fact that we begin to love ourselves properly.",
    speaker: "Thomas Merton",
    source: "No Man Is an Island (1955)",
    identities: ["Servant Leader", "Helpful", "Compassionate", "Generous", "Humble", "Better Brother", "Better Sister"],
    image: null,
  },
  {
    id: "lewis_vulnerable",
    text: "To love at all is to be vulnerable.",
    speaker: "C.S. Lewis",
    source: "The Four Loves (1960)",
    identities: ["Compassionate", "Better Husband", "Better Wife", "Better Friend", "Courageous", "Honest", "Gentle"],
    image: null,
  },
  {
    id: "lewis_friendship_born",
    text: "Friendship is born at that moment when one person says to another, \"What! You too? I thought I was the only one.\"",
    speaker: "C.S. Lewis",
    source: "The Four Loves (1960)",
    identities: ["Better Friend", "Better Brother", "Better Sister", "More Encouraging", "Compassionate", "Honest"],
    image: null,
  },
  {
    id: "lewis_given_away",
    text: "Nothing that you have not given away will ever be really yours.",
    speaker: "C.S. Lewis",
    source: "Mere Christianity (1952)",
    identities: ["Generous", "Good Steward", "Content", "Helpful", "Servant Leader"],
    image: null,
  },
  {
    id: "chambers_sacred_secular",
    text: "It is not what a man does that determines whether his work is sacred or secular, it is why he does it.",
    speaker: "Oswald Chambers",
    source: "My Utmost for His Highest (1927)",
    identities: ["Excellent", "Hardworking", "Productive", "Purposeful", "Responsible", "Good Steward", "Reliable"],
    image: null,
  },
  {
    id: "kempis_peace_within",
    text: "First keep the peace within yourself, then you can also bring peace to others.",
    speaker: "Thomas à Kempis",
    source: "The Imitation of Christ, Book II (c. 1418)",
    identities: ["Peaceful", "Calm", "Slow to Anger", "Self-Controlled", "Gentle", "Better Communicator"],
    image: null,
  },
  {
    id: "keller_prodigal_attracted",
    text: "Jesus's teaching consistently attracted the irreligious while offending the Bible-believing, religious people of his day.",
    speaker: "Timothy Keller",
    source: "The Prodigal God (2008)",
    identities: ["Humble", "Teachable", "Compassionate", "Kind", "Self-Aware", "More Forgiving"],
    image: null,
  },
  {
    id: "spurgeon_two_evils",
    text: "Of two evils, choose neither.",
    speaker: "Charles Spurgeon",
    source: "John Ploughman's Talk (1868)",
    identities: ["Wise", "Prepared", "Self-Controlled", "Honest", "Adaptable", "Disciplined", "Focused"],
    image: null,
  },
  {
    id: "tozer_refuse_average",
    text: "Refuse to be average. Let your heart soar as high as it will.",
    speaker: "A.W. Tozer",
    source: "The Pursuit of God (1948)",
    identities: ["Excellent", "Confident", "Hopeful", "Purposeful", "Hardworking", "Joyful"],
    image: null,
  },
  {
    id: "lewis_megaphone",
    text: "God whispers to us in our pleasures, speaks in our conscience, but shouts in our pains: it is His megaphone to rouse a deaf world.",
    speaker: "C.S. Lewis",
    source: "The Problem of Pain (1940)",
    identities: ["Resilient", "Trusting", "Self-Aware", "Hopeful", "Teachable"],
    image: null,
  },
];

/** The heading on the card, the shared image, and the Saved row. One string. */
export const WORDS_TO_CARRY_LABEL = "WORDS TO CARRY";

export const WORDS_TO_CARRY_COPY = {
  label: WORDS_TO_CARRY_LABEL,
  /** Shown when the library is somehow empty. Not reachable with content shipped. */
  empty: "No words to carry today.",
} as const;

export const quoteById = (id: string): ChristianQuote | null =>
  CHRISTIAN_QUOTES.find(q => q.id === id) ?? null;

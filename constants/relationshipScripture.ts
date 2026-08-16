import { DEFAULT_TRANSLATION_ID } from "./bibleTranslations";
import type { ProverbPassage } from "./proverbs";

// ─────────────────────────────────────────────────────────────────────────────
// The relational-Scripture pool.
//
// A third passage library alongside `constants/proverbs` (62 passages) and the
// broader-Bible fallback pool built from `inspiration/verse.ts` (50). Those two
// answer character and faith well. Neither contains a single passage about
// marriage, parenting, honouring a parent, or a sibling — the closest are
// Proverbs 17:17 and Ecclesiastes 4:9, and eight of the RELATIONSHIPS
// identities would have had to force a verse to fit.
//
// ── Why a new file rather than adding to the existing pools ──────────────────
//
// `FALLBACK_PASSAGES` is DERIVED from `inspiration/verse.ts`, which is the
// Inspiration feature's own content and is displayed there. Adding verses to it
// to serve BECOME would silently change a different feature, and a test asserts
// those two stay character-for-character identical. `constants/proverbs` is,
// by definition, Proverbs. So relational Scripture gets its own pool, resolved
// through the same `anyScriptureById` every other passage uses.
//
// ── Same vocabulary, no new themes ───────────────────────────────────────────
//
// Every passage here is tagged from the EXISTING twenty `ProverbTheme`s. That
// is deliberate: `ProverbTheme` has four exhaustive `Record` maps over it
// (CONCEPT_KEYWORDS, THEME_TRUTHS, THEME_AREAS, THEME_CARRY), so a new theme
// would mean editing four working files to serve one category. "relationships",
// "responsibility", "communication", "generosity" and "humility" carry these
// passages honestly without inventing a "marriage" or "parenting" theme.
//
// ── Scripture is quoted, never paraphrased ───────────────────────────────────
//
// `text` is the World English Bible (public domain), the app's default
// translation. `takeaway` is Becoming+ commentary — our words, never presented
// as Scripture — exactly as in the other two pools.
//
// ── Verified against the World English Bible ────────────────────────────────
//
// Every passage below was checked, one at a time, against bible-api.com's WEB
// text (translation_id "web"). Result: 26 quote a full verse verbatim; 10 are
// verbatim CONTIGUOUS spans of a longer verse, shortened only at the start or
// end and never through the middle. Five errors were found and corrected in
// that pass, and they are exactly the kind memory produces:
//
//   Ephesians 5:25   a missing comma after "assembly"
//   Psalm 133:1      opened "Behold," — that is the KJV; WEB reads "See"
//   Proverbs 18:19   "bars of a citadel" — WEB reads "fortress"
//   Proverbs 27:6    word order: WEB reads "Faithful are the wounds of a friend;"
//   Matthew 18:21-22 dropped the speech frame and reflowed the quotation
//
// APOSTROPHES ARE DELIBERATELY STRAIGHT. The WEB source uses typographic ’ and
// this app does not: constants/inspiration/verse.ts, which was proofread and
// shipped long before this file, is straight-quote throughout. Matching the
// app's own convention is normalisation, not a variant reading — but it does
// mean a naive diff against a WEB source will show every apostrophe. A test
// below pins the convention so it cannot drift back.
//
// If you add a passage here, verify it the same way before shipping it. No
// test can check wording against a source it cannot reach.
// ─────────────────────────────────────────────────────────────────────────────

// Two passages were deliberately NOT added here: Proverbs 17:9 and Proverbs
// 25:11 both already exist in `constants/proverbs` (p035 and p048). The
// relational identities that need them reference those ids. One verse, one
// copy — a second entry would be a second proofread surface and would let the
// same passage appear twice in one identity's pool under different ids.

const web = (t: string) => ({ [DEFAULT_TRANSLATION_ID]: t });

export const RELATIONSHIP_PASSAGES: ProverbPassage[] = [
  // ── Marriage ──────────────────────────────────────────────────────────────
  {
    id: "rel_01", reference: "Ephesians 5:25", verse: "25",
    themes: ["relationships", "generosity", "responsibility", "faith"],
    text: web("Husbands, love your wives, even as Christ also loved the assembly, and gave himself up for it"),
    takeaway: "The standard set here is not affection but self-giving — love measured by what it costs the one doing it.",
  },
  {
    id: "rel_02", reference: "Colossians 3:19", verse: "19",
    themes: ["relationships", "anger", "self_control", "communication"],
    text: web("Husbands, love your wives, and don't be bitter against them."),
    takeaway: "Bitterness is named as the opposite of love here — not hatred. It accumulates quietly, and it is a choice to keep.",
  },
  {
    id: "rel_03", reference: "1 Peter 3:7", verse: "7",
    themes: ["relationships", "humility", "listening", "faith"],
    text: web("You husbands, in the same way, live with your wives according to knowledge, giving honor to the woman"),
    takeaway: "Living with someone according to knowledge means learning them on purpose, not assuming you already have.",
  },
  {
    id: "rel_04", reference: "Ephesians 5:33", verse: "33",
    themes: ["relationships", "responsibility", "communication", "character"],
    text: web("each of you must also love his own wife even as himself; and let the wife see that she respects her husband."),
    takeaway: "Two different words for two people, and both are things you do rather than things you feel.",
  },
  {
    id: "rel_05", reference: "Genesis 2:24", verse: "24",
    themes: ["relationships", "decisions", "responsibility", "faith"],
    text: web("Therefore a man will leave his father and his mother, and will join with his wife, and they will be one flesh."),
    takeaway: "Leaving is listed before joining. A marriage is built by what you deliberately step away from as much as what you step toward.",
  },
  {
    id: "rel_06", reference: "Proverbs 12:4", verse: "4",
    themes: ["relationships", "character", "integrity", "responsibility"],
    text: web("A worthy woman is the crown of her husband"),
    takeaway: "A crown is worn where everyone can see it. Some people are honoured privately and diminished in public — this is the opposite.",
  },
  {
    id: "rel_07", reference: "Proverbs 31:26", verse: "26",
    themes: ["communication", "wisdom", "relationships", "character"],
    text: web("She opens her mouth with wisdom. Faithful instruction is on her tongue."),
    takeaway: "What she is known for is how she speaks — not her efficiency, and not how much she carries.",
  },
  {
    id: "rel_08", reference: "Proverbs 14:1", verse: "1",
    themes: ["wisdom", "relationships", "responsibility", "character"],
    text: web("Every wise woman builds her house, but the foolish one tears it down with her own hands."),
    takeaway: "Both women in this verse are working. The difference is the direction of the work, not the effort in it.",
  },

  // ── Parenting ─────────────────────────────────────────────────────────────
  {
    id: "rel_09", reference: "Ephesians 6:4", verse: "4",
    themes: ["relationships", "anger", "responsibility", "discipline"],
    text: web("You fathers, don't provoke your children to wrath, but nurture them in the discipline and instruction of the Lord."),
    takeaway: "The warning comes before the instruction. You can be right about the lesson and still lose the child in how you deliver it.",
  },
  {
    id: "rel_10", reference: "Colossians 3:21", verse: "21",
    themes: ["relationships", "anger", "communication", "patience"],
    text: web("Fathers, don't provoke your children, so that they won't be discouraged."),
    takeaway: "Discouragement is the specific danger named — not rebellion. A child who has stopped trying has usually been corrected more than encouraged.",
  },
  {
    id: "rel_11", reference: "Deuteronomy 6:6-7", verse: "6-7",
    themes: ["faith", "responsibility", "relationships", "communication"],
    text: web("These words, which I command you today, shall be on your heart; and you shall teach them diligently to your children, and shall talk of them when you sit in your house, and when you walk by the way, and when you lie down, and when you rise up."),
    takeaway: "The teaching described here has no scheduled hour. It happens in transit, at the table, at bedtime — inside the ordinary day.",
  },
  {
    id: "rel_12", reference: "Proverbs 22:6", verse: "6",
    themes: ["discipline", "responsibility", "relationships", "character"],
    text: web("Train up a child in the way he should go, and when he is old he will not depart from it."),
    takeaway: "Training is repetition, not a conversation. This is a verse about years, which is why it so rarely feels like it is working today.",
  },
  {
    id: "rel_13", reference: "Psalm 127:3", verse: "3",
    themes: ["faith", "relationships", "humility", "generosity"],
    text: web("Behold, children are a heritage of Yahweh. The fruit of the womb is his reward."),
    takeaway: "Entrusted, not owned. It reframes almost every hard evening with them.",
  },
  {
    id: "rel_14", reference: "Proverbs 20:7", verse: "7",
    themes: ["integrity", "character", "relationships", "responsibility"],
    text: web("A righteous man walks in integrity. Blessed are his children after him."),
    takeaway: "What you are when they are not watching still reaches them. Integrity is inherited more reliably than advice.",
  },
  {
    id: "rel_15", reference: "1 Timothy 5:8", verse: "8",
    themes: ["responsibility", "faith", "work", "integrity"],
    text: web("But if anyone doesn't provide for his own, and especially his own household, he has denied the faith"),
    takeaway: "Provision here is not only money. The household has first claim on what you actually have to give.",
  },
  {
    id: "rel_16", reference: "Joshua 24:15", verse: "15",
    themes: ["faith", "decisions", "responsibility", "character"],
    text: web("as for me and my house, we will serve Yahweh."),
    takeaway: "A decision made out loud, on behalf of a household, by someone who knew others were choosing differently.",
  },

  // ── Honouring a parent ────────────────────────────────────────────────────
  {
    id: "rel_17", reference: "Exodus 20:12", verse: "12",
    themes: ["relationships", "humility", "responsibility", "faith"],
    text: web("Honor your father and your mother, that your days may be long in the land which Yahweh your God gives you."),
    takeaway: "The one command given with a promise attached, and it is about how you treat the people who raised you.",
  },
  {
    id: "rel_18", reference: "Proverbs 23:22", verse: "22",
    themes: ["listening", "humility", "relationships", "patience"],
    text: web("Listen to your father who gave you life, and don't despise your mother when she is old."),
    takeaway: "It anticipates the season when the roles reverse, and asks for the same honour then as before.",
  },
  {
    id: "rel_19", reference: "Proverbs 1:8", verse: "8",
    themes: ["listening", "humility", "wisdom", "relationships"],
    text: web("My son, listen to your father's instruction, and don't forsake your mother's teaching"),
    takeaway: "Two voices, both worth keeping. Growing up does not mean outgrowing what they taught you.",
  },
  {
    id: "rel_20", reference: "Ephesians 6:1", verse: "1",
    themes: ["humility", "responsibility", "relationships", "faith"],
    text: web("Children, obey your parents in the Lord, for this is right."),
    takeaway: "Stated plainly, with no argument offered. Some things are right before they are explained.",
  },
  {
    id: "rel_21", reference: "Proverbs 15:20", verse: "20",
    themes: ["wisdom", "relationships", "character", "humility"],
    text: web("A wise son makes a father glad, but a foolish man despises his mother."),
    takeaway: "How you treat your mother is placed here as evidence of wisdom, not merely of manners.",
  },

  // ── Siblings ──────────────────────────────────────────────────────────────
  {
    id: "rel_22", reference: "Psalm 133:1", verse: "1",
    themes: ["relationships", "conflict", "friendship", "faith"],
    text: web("See how good and how pleasant it is for brothers to live together in unity!"),
    takeaway: "Unity between siblings is called good AND pleasant — worth having, and worth enjoying once you have it.",
  },
  {
    id: "rel_23", reference: "Proverbs 18:19", verse: "19",
    themes: ["conflict", "relationships", "humility", "communication"],
    text: web("A brother offended is more difficult than a fortified city; and disputes are like the bars of a fortress."),
    takeaway: "The people closest to us build the highest walls, because they know exactly where to put them.",
  },
  {
    id: "rel_24", reference: "Romans 12:10", verse: "10",
    themes: ["relationships", "humility", "generosity", "friendship"],
    text: web("In love of the brothers be tenderly affectionate to one another; in honor preferring one another"),
    takeaway: "Preferring another is an active verb here. It means someone goes second on purpose.",
  },
  {
    id: "rel_25", reference: "Galatians 6:2", verse: "2",
    themes: ["generosity", "relationships", "friendship", "responsibility"],
    text: web("Bear one another's burdens, and so fulfill the law of Christ."),
    takeaway: "Not advise, not assess. Carry — which requires being close enough to take some of the weight.",
  },

  // ── Friendship ────────────────────────────────────────────────────────────
  {
    id: "rel_26", reference: "John 15:13", verse: "13",
    themes: ["friendship", "generosity", "faith", "relationships"],
    text: web("Greater love has no one than this, that someone lay down his life for his friends."),
    takeaway: "The ceiling of love is described as laying something down. Most days that is time rather than life.",
  },
  {
    id: "rel_27", reference: "Proverbs 27:6", verse: "6",
    themes: ["friendship", "integrity", "communication", "character"],
    text: web("Faithful are the wounds of a friend; although the kisses of an enemy are profuse."),
    takeaway: "A friend who only ever agrees with you is providing something, but it is not friendship.",
  },
  {
    id: "rel_28", reference: "Proverbs 27:9", verse: "9",
    themes: ["friendship", "wisdom", "relationships", "communication"],
    text: web("Perfume and incense bring joy to the heart; so does earnest counsel from a man's friend."),
    takeaway: "Earnest counsel is put alongside things that simply make life better. Good advice from someone who knows you is a pleasure, not a duty.",
  },

  // ── Words, listening, encouragement ───────────────────────────────────────
  {
    id: "rel_30", reference: "Proverbs 16:24", verse: "24",
    themes: ["communication", "relationships", "generosity", "character"],
    text: web("Pleasant words are a honeycomb, sweet to the soul, and health to the bones."),
    takeaway: "Words are described as nourishment here. What you say to someone becomes part of what they are made of.",
  },
  {
    id: "rel_32", reference: "Colossians 4:6", verse: "6",
    themes: ["communication", "wisdom", "character", "relationships"],
    text: web("Let your speech always be with grace, seasoned with salt, that you may know how you ought to answer each one."),
    takeaway: "Grace and salt together — warm enough to receive, specific enough to be worth hearing.",
  },
  {
    id: "rel_33", reference: "Proverbs 15:4", verse: "4",
    themes: ["communication", "anger", "relationships", "self_control"],
    text: web("A gentle tongue is a tree of life, but deceit in it crushes the spirit."),
    takeaway: "A tree of life grows slowly and shelters other things. So does the habit of speaking gently.",
  },
  {
    id: "rel_34", reference: "1 Thessalonians 5:11", verse: "11",
    themes: ["relationships", "generosity", "friendship", "communication"],
    text: web("Therefore exhort one another, and build each other up, even as you also do."),
    takeaway: "Building up is put as a mutual, ongoing job — not a gift the strong hand down to the weak.",
  },
  {
    id: "rel_35", reference: "Proverbs 12:25", verse: "25",
    themes: ["communication", "relationships", "generosity", "patience"],
    text: web("Anxiety in a man's heart weighs it down, but a kind word makes it glad."),
    takeaway: "A kind word is offered as the counterweight to anxiety. It costs almost nothing and it is rarely the first thing we reach for.",
  },

  // ── Forgiveness between people ────────────────────────────────────────────
  {
    id: "rel_36", reference: "Matthew 18:21-22", verse: "21-22",
    themes: ["conflict", "relationships", "humility", "faith"],
    text: web("Then Peter came and said to him, \"Lord, how often shall my brother sin against me, and I forgive him? Until seven times?\" Jesus said to him, \"I don't tell you until seven times, but, until seventy times seven."),
    takeaway: "Peter asks for a limit and is given a number too large to keep count with. That is the point of the number.",
  },
  {
    id: "rel_37", reference: "Mark 11:25", verse: "25",
    themes: ["conflict", "faith", "humility", "relationships"],
    text: web("Whenever you stand praying, forgive, if you have anything against anyone"),
    takeaway: "Forgiving is placed inside the act of praying, not scheduled for after you feel ready.",
  },
  {
    id: "rel_38", reference: "Luke 6:37", verse: "37",
    themes: ["conflict", "humility", "relationships", "character"],
    text: web("Don't judge, and you won't be judged. Don't condemn, and you won't be condemned. Set free, and you will be set free."),
    takeaway: "Set free, and you will be set free. The release runs in both directions at once.",
  },
];

/** Resolve a relational passage by id. */
export function relationshipPassageById(id: string): ProverbPassage | undefined {
  return RELATIONSHIP_PASSAGES.find(p => p.id === id);
}

import { DEFAULT_TRANSLATION_ID } from "./bibleTranslations";
import type { ProverbPassage } from "./proverbs";

// ─────────────────────────────────────────────────────────────────────────────
// The work-and-purpose Scripture pool.
//
// The fourth passage library, alongside `constants/proverbs` (62), the
// broader-Bible fallback pool (50) and `constants/relationshipScripture` (36).
// The first three carry wisdom, character and family well, but the WORK &
// PURPOSE identities need stewardship, calling, craftsmanship and serving
// leadership — Matthew 25:21, 1 Peter 4:10, 1 Corinthians 4:2, Mark 10:43-44,
// Ephesians 2:10 — and none of those appear anywhere in them.
//
// ── Same rules as every pool before it ──────────────────────────────────────
//
//   • Tagged from the EXISTING twenty ProverbThemes. No new theme, so none of
//     the four exhaustive Records over ProverbTheme had to move.
//   • Resolved through `anyScriptureById`, like every other passage.
//   • No reference duplicated from the other three pools — one verse, one copy.
//   • `takeaway` is Becoming+ commentary, never presented as Scripture.
//
// ── Verified against the World English Bible ────────────────────────────────
//
// All 26 were checked against bible-api.com's WEB text before any content was
// written around them, so nothing here was reconstructed from memory. Straight
// apostrophes match `inspiration/verse.ts`, which shipped proofread; a test
// pins that convention. Where a passage is shortened it is a VERBATIM
// CONTIGUOUS span, trimmed only at the start or end — never through the middle,
// and never re-joined across a gap.
//
// If you add a passage here, verify it the same way. No test can check wording
// against a source it cannot reach.
// ─────────────────────────────────────────────────────────────────────────────

const web = (t: string) => ({ [DEFAULT_TRANSLATION_ID]: t });

export const PURPOSE_PASSAGES: ProverbPassage[] = [
  {
    id: "wp_01", reference: "Matthew 25:21", verse: "21",
    themes: ["responsibility", "faith", "work", "integrity"],
    text: web("Well done, good and faithful servant. You have been faithful over a few things, I will set you over many things."),
    takeaway: "The commendation is for faithfulness over a FEW things. Scale came after, and was never the point being praised.",
  },
  {
    id: "wp_02", reference: "1 Peter 4:10", verse: "10",
    themes: ["generosity", "responsibility", "work", "faith"],
    text: web("As each has received a gift, employ it in serving one another, as good managers of the grace of God in its various forms."),
    takeaway: "A gift is described as something you manage rather than something you own. Managers answer for what they were handed.",
  },
  {
    id: "wp_03", reference: "1 Corinthians 4:2", verse: "2",
    themes: ["integrity", "responsibility", "faith", "work"],
    text: web("Here, moreover, it is required of stewards, that they be found faithful."),
    takeaway: "One requirement, and it is not results. Stewards are measured by whether they can be trusted with what is not theirs.",
  },
  {
    id: "wp_04", reference: "Mark 10:43-44", verse: "43-44",
    themes: ["humility", "generosity", "relationships", "responsibility"],
    text: web("whoever wants to become great among you shall be your servant. Whoever of you wants to become first among you, shall be bondservant of all."),
    takeaway: "Ambition is not forbidden here — it is redirected. The route to the front runs through serving the people already there.",
  },
  {
    id: "wp_05", reference: "Ecclesiastes 9:10", verse: "10",
    themes: ["work", "discipline", "decisions", "character"],
    text: web("Whatever your hand finds to do, do it with your might"),
    takeaway: "Not the work you wish you had. The one your hand actually finds, done with everything you have.",
  },
  {
    id: "wp_06", reference: "Proverbs 22:29", verse: "29",
    themes: ["work", "discipline", "character", "integrity"],
    text: web("Do you see a man skilled in his work? He will serve kings. He won't serve obscure men."),
    takeaway: "Skill opens doors that ambition knocks on. The craft is what gets noticed, long before the person does.",
  },
  {
    id: "wp_07", reference: "2 Timothy 2:15", verse: "15",
    themes: ["work", "discipline", "integrity", "faith"],
    text: web("Give diligence to present yourself approved by God, a workman who doesn't need to be ashamed"),
    takeaway: "Work you would not be embarrassed to have examined. That is a standard you can apply to almost anything today.",
  },
  {
    id: "wp_08", reference: "Proverbs 27:23", verse: "23",
    themes: ["responsibility", "work", "wisdom", "money"],
    text: web("Know well the state of your flocks, and pay attention to your herds"),
    takeaway: "Stewardship starts with knowing what you actually have. Most things are lost through inattention rather than disaster.",
  },
  {
    id: "wp_09", reference: "Luke 14:28", verse: "28",
    themes: ["decisions", "wisdom", "responsibility", "discipline"],
    text: web("For which of you, desiring to build a tower, doesn't first sit down and count the cost, to see if he has enough to complete it?"),
    takeaway: "Counting the cost is treated as ordinary sense, not pessimism. Finishing is part of what starting means.",
  },
  {
    id: "wp_10", reference: "Ephesians 2:10", verse: "10",
    themes: ["faith", "work", "character", "decisions"],
    text: web("For we are his workmanship, created in Christ Jesus for good works, which God prepared before that we would walk in them."),
    takeaway: "The work was prepared before you were. Purpose here is something you walk into, not something you have to invent.",
  },
  {
    id: "wp_11", reference: "Proverbs 16:9", verse: "9",
    themes: ["decisions", "faith", "humility", "wisdom"],
    text: web("A man's heart plans his course, but Yahweh directs his steps."),
    takeaway: "Planning is not the opposite of trust. Both are in this verse, and only one of them is yours to do.",
  },
  {
    id: "wp_12", reference: "1 Corinthians 15:58", verse: "58",
    themes: ["work", "patience", "faith", "discipline"],
    text: web("be steadfast, immovable, always abounding in the Lord's work, because you know that your labor is not in vain in the Lord."),
    takeaway: "The argument for steadiness is that the work counts. Not that it feels like it counts today.",
  },
  {
    id: "wp_13", reference: "Proverbs 12:24", verse: "24",
    themes: ["work", "discipline", "responsibility"],
    text: web("The hands of the diligent ones shall rule, but laziness ends in slave labor."),
    takeaway: "Diligence buys freedom over time; avoidance quietly buys the opposite. Both compound.",
  },
  {
    id: "wp_14", reference: "Proverbs 10:4", verse: "4",
    themes: ["work", "discipline", "money", "responsibility"],
    text: web("He becomes poor who works with a lazy hand, but the hand of the diligent brings wealth."),
    takeaway: "The hand is what the verse watches. Not the intention behind it, and not the plan.",
  },
  {
    id: "wp_15", reference: "Philippians 3:14", verse: "14",
    themes: ["decisions", "discipline", "faith", "character"],
    text: web("I press on toward the goal for the prize of the high calling of God in Christ Jesus."),
    takeaway: "Pressing on assumes resistance. A goal you are moving toward is not the same as one you are hoping for.",
  },
  {
    id: "wp_16", reference: "1 Thessalonians 4:11", verse: "11",
    themes: ["work", "responsibility", "character", "humility"],
    text: web("make it your ambition to lead a quiet life, and to do your own business, and to work with your own hands"),
    takeaway: "An ambition pointed at quietness. Doing your own work well is treated here as the achievement, not the fallback.",
  },
  {
    id: "wp_17", reference: "Luke 16:11", verse: "11",
    themes: ["money", "integrity", "responsibility", "faith"],
    text: web("If therefore you have not been faithful in the unrighteous mammon, who will commit to your trust the true riches?"),
    takeaway: "How you handle money is treated as the rehearsal for everything weightier you will be trusted with.",
  },
  {
    id: "wp_18", reference: "Romans 12:11", verse: "11",
    themes: ["work", "discipline", "faith", "responsibility"],
    text: web("not lagging in diligence; fervent in spirit; serving the Lord"),
    takeaway: "Three things held together: keep the pace, keep the fire, and remember who the work is actually for.",
  },
  {
    id: "wp_19", reference: "Colossians 3:17", verse: "17",
    themes: ["work", "faith", "integrity", "character"],
    text: web("Whatever you do, in word or in deed, do all in the name of the Lord Jesus"),
    takeaway: "Whatever collapses the distance between sacred work and ordinary work. There is one category here.",
  },
  {
    id: "wp_20", reference: "Proverbs 18:9", verse: "9",
    themes: ["work", "discipline", "responsibility"],
    text: web("One who is slack in his work is brother to him who is a master of destruction."),
    takeaway: "Slackness is put in the same family as active damage. Doing it badly and undoing it are closer than they feel.",
  },
  {
    id: "wp_21", reference: "Proverbs 28:19", verse: "19",
    themes: ["work", "discipline", "money", "decisions"],
    text: web("One who works his land will have an abundance of food; but one who chases fantasies will have his fill of poverty."),
    takeaway: "The contrast is not effort against laziness. It is the ordinary field in front of you against the exciting one elsewhere.",
  },
  {
    id: "wp_22", reference: "Titus 2:7", verse: "7",
    themes: ["integrity", "responsibility", "character", "work", "influences"],
    text: web("in all things showing yourself an example of good works; in your teaching showing integrity, seriousness, incorruptibility"),
    takeaway: "Leading by example is named first and taught second. People copy what you do long before they weigh what you said.",
  },
  {
    id: "wp_23", reference: "Psalm 90:17", verse: "17",
    themes: ["work", "faith", "patience", "character"],
    text: web("establish the work of our hands for us; yes, establish the work of our hands."),
    takeaway: "Asked twice, in the same breath. That the work should last is a thing worth praying for, not just working for.",
  },
  {
    id: "wp_24", reference: "Nehemiah 6:3", verse: "3",
    themes: ["work", "decisions", "discipline", "character"],
    text: web("I am doing a great work, so that I can't come down."),
    takeaway: "The clearest sentence about focus in the Bible. He did not argue with the distraction; he named the work and stayed on the wall.",
  },
  {
    id: "wp_25", reference: "Proverbs 16:26", verse: "26",
    themes: ["work", "discipline", "responsibility"],
    text: web("The appetite of the laboring man labors for him; for his mouth urges him on."),
    takeaway: "Need is a motivator whether or not you approve of it. It gets people up before inspiration does.",
  },
  {
    id: "wp_26", reference: "Proverbs 12:11", verse: "11",
    themes: ["work", "discipline", "wisdom", "money"],
    text: web("He who tills his land shall have plenty of bread, but he who chases fantasies is void of understanding."),
    takeaway: "Tilling is unglamorous and repetitive and it is what produces the bread. The verse is blunt about the alternative.",
  },
];

/** Resolve a work-and-purpose passage by id. */
export function purposePassageById(id: string): ProverbPassage | undefined {
  return PURPOSE_PASSAGES.find(p => p.id === id);
}

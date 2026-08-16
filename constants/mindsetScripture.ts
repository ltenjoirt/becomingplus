import { DEFAULT_TRANSLATION_ID } from "./bibleTranslations";
import type { ProverbPassage } from "./proverbs";

// ─────────────────────────────────────────────────────────────────────────────
// The mindset Scripture pool.
//
// The fifth passage library, alongside constants/proverbs (62), the
// broader-Bible fallback pool (50), constants/relationshipScripture (36) and
// constants/purposeScripture (26). The MINDSET identities need three things the
// first four barely touch: recovering from a setback (Micah 7:8, 2 Corinthians
// 4:8-9, Romans 5:3-4), seeing yourself honestly (Psalm 139:23-24, Psalm 19:12,
// James 1:23-24) and holding a plan loosely (Philippians 4:11-12, James
// 4:13-14). Proverbs is strong on wisdom and effort and says little about any
// of them.
//
// ── Same rules as every pool before it ──────────────────────────────────────
//
//   • Tagged from the EXISTING twenty ProverbThemes — no new theme, so none of
//     the four exhaustive Records over ProverbTheme had to move.
//   • Resolved through `anyScriptureById`, like every other passage.
//   • No reference duplicated from the other four pools.
//   • `takeaway` is Becoming+ commentary, never presented as Scripture.
//
// ── Verified against the World English Bible ────────────────────────────────
//
// All 13 were checked against bible-api.com's WEB text BEFORE any content was
// written around them, so nothing here was reconstructed from memory. Straight
// apostrophes match inspiration/verse.ts, which shipped proofread; a test pins
// that. Shortened passages are VERBATIM CONTIGUOUS spans, trimmed only at the
// start or end — never through the middle, and never re-joined across a gap.
//
// If you add a passage here, verify it the same way. No test can check wording
// against a source it cannot reach.
// ─────────────────────────────────────────────────────────────────────────────

const web = (t: string) => ({ [DEFAULT_TRANSLATION_ID]: t });

export const MINDSET_PASSAGES: ProverbPassage[] = [
  {
    id: "mnd_01", reference: "2 Corinthians 4:8-9", verse: "8-9",
    themes: ["character", "patience", "faith", "integrity"],
    text: web("We are pressed on every side, yet not crushed; perplexed, yet not to despair; pursued, yet not forsaken; struck down, yet not destroyed;"),
    takeaway: "Four pairs, and the second half of each is the point. The pressure is admitted, not denied — what is denied is that it finished anyone.",
  },
  {
    id: "mnd_02", reference: "Romans 5:3-4", verse: "3-4",
    themes: ["patience", "character", "faith", "discipline"],
    text: web("we also rejoice in our sufferings, knowing that suffering produces perseverance; and perseverance, proven character; and proven character, hope"),
    takeaway: "A chain with an order to it. Hope arrives last here, and it arrives through the part nobody would choose.",
  },
  {
    id: "mnd_03", reference: "Micah 7:8", verse: "8",
    themes: ["faith", "character", "patience", "humility"],
    text: web("When I fall, I will arise. When I sit in darkness, Yahweh will be a light to me."),
    takeaway: "Not if I fall. When. The sentence assumes the fall and keeps going anyway.",
  },
  {
    id: "mnd_04", reference: "James 1:12", verse: "12",
    themes: ["patience", "character", "faith", "self_control"],
    text: web("Blessed is the man who endures temptation, for when he has been approved, he will receive the crown of life"),
    takeaway: "Endurance is what gets named, not escape. The thing being tested is whether you are still there afterwards.",
  },
  {
    id: "mnd_05", reference: "Proverbs 24:10", verse: "10",
    themes: ["character", "discipline", "patience", "work"],
    text: web("If you falter in the time of trouble, your strength is small."),
    takeaway: "Blunt, and useful. Trouble does not build your strength so much as report on it.",
  },
  {
    id: "mnd_06", reference: "Psalm 139:23-24", verse: "23-24",
    themes: ["humility", "character", "integrity", "faith"],
    text: web("Search me, God, and know my heart. Try me, and know my thoughts. See if there is any wicked way in me"),
    takeaway: "A request to be examined, made by someone who suspects they cannot see themselves clearly. That suspicion is the beginning of self-knowledge.",
  },
  {
    id: "mnd_07", reference: "Psalm 19:12", verse: "12",
    themes: ["humility", "integrity", "character", "wisdom"],
    text: web("Who can discern his errors? Forgive me from hidden errors."),
    takeaway: "The errors it worries about are the hidden ones — hidden from HIM, not from everyone else. Those are usually the ones other people can see.",
  },
  {
    id: "mnd_08", reference: "Galatians 6:4", verse: "4",
    themes: ["integrity", "character", "humility", "work"],
    text: web("let each man examine his own work, and then he will have reason to boast in himself, and not in someone else."),
    takeaway: "Examine your own work. Comparison is not assessment, however much it feels like it.",
  },
  {
    id: "mnd_09", reference: "Lamentations 3:40", verse: "40",
    themes: ["humility", "character", "integrity", "decisions"],
    text: web("Let us search and try our ways, and turn again to Yahweh."),
    takeaway: "Searching and turning, in that order. Looking honestly is only useful if something changes after it.",
  },
  {
    id: "mnd_10", reference: "James 1:23-24", verse: "23-24",
    themes: ["character", "integrity", "wisdom", "discipline"],
    text: web("he is like a man looking at his natural face in a mirror; for he sees himself, and goes away, and immediately forgets what kind of man he was."),
    takeaway: "The failure is not the looking. It is how fast what you saw stops mattering once you walk away.",
  },
  {
    id: "mnd_11", reference: "Philippians 4:11-12", verse: "11-12",
    themes: ["patience", "humility", "decisions", "faith"],
    text: web("I have learned in whatever state I am, to be content in it. I know how to be humbled, and I know also how to abound."),
    takeaway: "Learned, twice. Adapting to plenty and to little are two different skills, and neither arrives on its own.",
  },
  {
    id: "mnd_12", reference: "James 4:13-14", verse: "13-14",
    themes: ["decisions", "humility", "wisdom", "patience"],
    text: web("you don't know what your life will be like tomorrow. For what is your life? For you are a vapor, that appears for a little time, and then vanishes away."),
    takeaway: "Not an argument against planning — an argument against holding the plan too tightly. You are working with less information than you think.",
  },
  {
    id: "mnd_13", reference: "Isaiah 43:19", verse: "19",
    themes: ["faith", "decisions", "patience", "character"],
    text: web("Behold, I will do a new thing. It springs out now. Don't you know it? I will even make a way in the wilderness"),
    takeaway: "A way in the wilderness is still a way. It just does not look like the road you were expecting.",
  },
];

/** Resolve a mindset passage by id. */
export function mindsetPassageById(id: string): ProverbPassage | undefined {
  return MINDSET_PASSAGES.find(p => p.id === id);
}

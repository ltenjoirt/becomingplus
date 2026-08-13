// ─────────────────────────────────────────────────────────────────────────────
// Proverb of the Day — the 31-chapter Proverbs journey.
//
// ── THE RULE ─────────────────────────────────────────────────────────────────
// The chapter is the user's LOCAL day of the month. The 9th → Proverbs 9, the
// 22nd → Proverbs 22, always. It is never chosen at random and never drifts.
// Only WHICH curated passage within that chapter is shown may vary, and even
// that is fixed for the whole local day.
//
// Every chapter 1-31 must therefore carry at least one passage, or a date would
// have nothing to show. A test enforces that.
//
// ── SCRIPTURE ACCURACY ───────────────────────────────────────────────────────
// `text` holds SCRIPTURE ONLY, keyed by translation id, never mixed with
// Before+'s words. `takeaway` (and the optional reflectionPrompt /
// practicalAction) are Before+ commentary and are never presented as scripture.
//
// The shipped text is the World English Bible — public domain, so it can be
// embedded without a licence. WEB renders the divine name as "Yahweh"; that is
// correct WEB wording, not a typo.
//
// ⚠️ EVERY `text` VALUE NEEDS A PROOFREAD PASS against an authoritative WEB
// source (ebible.org / worldenglish.bible) before release. They were
// transcribed rather than machine-imported, and a misquoted verse is a worse
// defect than a missing one. `PROVERBS_TEXT_VERIFIED` gates that: flip it to
// true only once the pass is done.
//
// ── GROWING THE LIBRARY ──────────────────────────────────────────────────────
// Add passages to a chapter's `passages` array. Ids are stable — never renumber
// an existing one. A chapter with several passages rotates them by month, so a
// user reading on the 9th sees a different passage from Proverbs 9 in September
// than in August, while it stays fixed all day.
// ─────────────────────────────────────────────────────────────────────────────

import { DEFAULT_TRANSLATION_ID } from "./bibleTranslations";
// Type-only: the area vocabulary, with no runtime dependency on that module.
import type { BecomingAreaId } from "./becomingAreas";

/** Flip to true only after every `text` value has been proofread. */
export const PROVERBS_TEXT_VERIFIED = false;

/** Proverbs has exactly 31 chapters — the reason this system works at all. */
export const PROVERBS_CHAPTER_COUNT = 31;

export type ProverbTheme =
  | "wisdom" | "character" | "discipline" | "communication" | "listening"
  | "anger" | "conflict" | "money" | "work" | "integrity" | "humility"
  | "self_control" | "friendship" | "relationships" | "decisions"
  | "patience" | "generosity" | "responsibility" | "influences" | "faith";

export type ProverbPassage = {
  /** Stable id. Never renumber. */
  id:        string;
  /** Full citation, e.g. "Proverbs 9:10". Must match its chapter. */
  reference: string;
  /** Verse or range within the chapter, e.g. "10" or "5-6". */
  verse:     string;
  themes:    ProverbTheme[];

  /**
   * SCRIPTURE ONLY, keyed by translation id. A translation we may not embed is
   * simply absent — the UI falls back to the reference alone rather than
   * substituting another translation's wording.
   */
  text: Record<string, string>;

  /** BEFORE+ COMMENTARY. Never scripture. One or two sentences. */
  takeaway: string;

  /**
   * Truths CHOOSE may offer for THIS passage specifically. Optional.
   *
   * Also Before+ commentary, and also never scripture — but written in the
   * user's voice, because CHOOSE is where they pick what to carry. When absent,
   * `lib/carryTruths` builds the options from the passage's themes, so every
   * passage has good options without all 62 needing hand-written ones. Authoring
   * some here later overrides the themed set for that passage alone.
   */
  truths?: string[];

  // ── Optional, for the faith-content phase. Rendered only where supported. ──
  reflectionPrompt?: string;
  practicalAction?:  string;
};

export type ProverbChapter = {
  chapter:  number;          // 1-31
  passages: ProverbPassage[];
};

const W = DEFAULT_TRANSLATION_ID;   // "web"

export const PROVERB_CHAPTERS: ProverbChapter[] = [
  { chapter: 1, passages: [
    { id: "p101", reference: "Proverbs 1:7", verse: "7", themes: ["wisdom", "humility", "faith"],
      text: { [W]: "The fear of Yahweh is the beginning of knowledge; but the foolish despise wisdom and instruction." },
      takeaway: "Wisdom starts with admitting you're not the final authority on everything. That admission is the doorway, not the obstacle.",
      practicalAction: "Ask one person today what they think you're getting wrong — and don't defend yourself when they answer." },
  ]},

  { chapter: 2, passages: [
    { id: "p201", reference: "Proverbs 2:6", verse: "6", themes: ["wisdom", "faith", "decisions"],
      text: { [W]: "For Yahweh gives wisdom. Out of his mouth comes knowledge and understanding." },
      takeaway: "Wisdom is received more often than invented. Ask for it before you need it under pressure.",
      practicalAction: "Before the biggest decision on your plate today, stop and ask for wisdom rather than reassurance." },
  ]},

  { chapter: 3, passages: [
    { id: "p045", reference: "Proverbs 3:5-6", verse: "5-6", themes: ["wisdom", "humility", "decisions"],
      text: { [W]: "Trust in Yahweh with all your heart, and don't lean on your own understanding. In all your ways acknowledge him, and he will make your paths straight." },
      takeaway: "Your own understanding is limited in ways you can't see from inside it. That's the point of trusting something larger.",
      practicalAction: "Name one thing today you're certain about, and hold it a little more loosely." },
    { id: "p031", reference: "Proverbs 3:27", verse: "27", themes: ["generosity", "responsibility", "character"],
      text: { [W]: "Don't withhold good from those to whom it is due, when it is in the power of your hand to do it." },
      takeaway: "Delayed good is often withheld good. If you can do it now, now is the right time.",
      practicalAction: "Do the good thing you've been meaning to do, today, while it's still in your power." },
  ]},

  { chapter: 4, passages: [
    { id: "p022", reference: "Proverbs 4:23", verse: "23", themes: ["character", "discipline", "self_control"],
      text: { [W]: "Keep your heart with all diligence, for out of it is the wellspring of life." },
      takeaway: "What you let in shapes what comes out. Pay attention to what you're feeding yourself.",
      practicalAction: "Notice what you consume today — feeds, conversations, media — and cut one thing that's shaping you badly." },
  ]},

  { chapter: 5, passages: [
    { id: "p501", reference: "Proverbs 5:21", verse: "21", themes: ["integrity", "character", "responsibility"],
      text: { [W]: "For the ways of man are before Yahweh's eyes. He examines all his paths." },
      takeaway: "Private choices are still choices. Nothing you do in the dark is separate from who you're becoming.",
      practicalAction: "Do one thing today exactly as you would if someone you respect were watching." },
  ]},

  { chapter: 6, passages: [
    { id: "p018", reference: "Proverbs 6:6", verse: "6", themes: ["work", "discipline", "responsibility"],
      text: { [W]: "Go to the ant, you sluggard. Consider her ways, and be wise" },
      takeaway: "Nobody supervises the ant. Doing the work without being watched is the whole point.",
      practicalAction: "Complete one task today that nobody asked you to do and nobody will check." },
  ]},

  { chapter: 7, passages: [
    { id: "p701", reference: "Proverbs 7:2", verse: "2", themes: ["discipline", "integrity", "character"],
      text: { [W]: "Keep my commandments and live! Guard my teaching as the apple of your eye." },
      takeaway: "The standards you set in advance are what hold when your judgement is compromised. Decide before the moment arrives.",
      practicalAction: "Decide now what you'll do in a situation you know is coming, before you're in it." },
  ]},

  { chapter: 8, passages: [
    { id: "p801", reference: "Proverbs 8:11", verse: "11", themes: ["wisdom", "decisions", "money"],
      text: { [W]: "For wisdom is better than rubies. All the things that may be desired can't be compared to it." },
      takeaway: "Most people chase what wisdom would have told them not to want. The order matters.",
      practicalAction: "Turn down one thing you want today in favour of something you'd be wiser to have." },
  ]},

  { chapter: 9, passages: [
    { id: "p901", reference: "Proverbs 9:10", verse: "10", themes: ["wisdom", "humility", "faith"],
      text: { [W]: "The fear of Yahweh is the beginning of wisdom. The knowledge of the Holy One is understanding." },
      takeaway: "Reverence comes before insight. Knowing where you stand is what makes the rest make sense.",
      practicalAction: "Start today by admitting one thing you don't know, out loud or on paper." },
    { id: "p902", reference: "Proverbs 9:9", verse: "9", themes: ["listening", "humility", "wisdom"],
      text: { [W]: "Instruct a wise man, and he will be still wiser. Teach a righteous man, and he will increase in learning." },
      takeaway: "The people who grow fastest are the ones still willing to be taught. Teachability compounds.",
      practicalAction: "Ask someone for feedback today, and write down what they say without arguing with it." },
  ]},

  { chapter: 10, passages: [
    { id: "p001", reference: "Proverbs 10:8", verse: "8", themes: ["wisdom", "listening", "humility"],
      text: { [W]: "The wise in heart accept commandments, but a chattering fool will fall." },
      takeaway: "Wisdom isn't only knowing what's right. It's being humble enough to receive correction and actually apply it.",
      practicalAction: "When someone corrects you today, say thank you before you say anything else." },
    { id: "p028", reference: "Proverbs 10:19", verse: "19", themes: ["communication", "self_control", "wisdom"],
      text: { [W]: "In the multitude of words there is no lack of disobedience, but he who restrains his lips does wisely." },
      takeaway: "The more you say, the more you'll wish you hadn't. Brevity protects you.",
      practicalAction: "Say noticeably less in one conversation today, and see what you hear instead." },
  ]},

  { chapter: 11, passages: [
    { id: "p009", reference: "Proverbs 11:2", verse: "2", themes: ["humility", "wisdom", "character"],
      text: { [W]: "When pride comes, then comes shame, but with humility comes wisdom." },
      takeaway: "Pride blocks the exact information you need to get better. Humility is what keeps you teachable.",
      practicalAction: "Admit one thing you've been pretending to understand." },
    { id: "p037", reference: "Proverbs 11:14", verse: "14", themes: ["decisions", "humility", "wisdom"],
      text: { [W]: "Where there is no wise guidance, the nation falls, but in the multitude of counselors there is victory." },
      takeaway: "Seeking advice isn't indecision. It's how good decisions get stress-tested before they cost you.",
      practicalAction: "Run one decision past someone whose judgement you trust before you act on it." },
    { id: "p043", reference: "Proverbs 11:25", verse: "25", themes: ["generosity", "character"],
      text: { [W]: "The liberal soul shall be made fat. He who waters shall be watered also himself." },
      takeaway: "Generosity is rarely a loss in the long run. What you give away tends to come back differently.",
      practicalAction: "Give something away today — time, money, or credit — without mentioning it." },
  ]},

  { chapter: 12, passages: [
    { id: "p034", reference: "Proverbs 12:1", verse: "1", themes: ["humility", "listening", "discipline"],
      text: { [W]: "Whoever loves correction loves knowledge, but he who hates reproof is stupid." },
      takeaway: "How you react to being corrected predicts how fast you'll grow. Notice your first reaction.",
      practicalAction: "When you're corrected today, ask a follow-up question instead of explaining yourself." },
    { id: "p010", reference: "Proverbs 12:15", verse: "15", themes: ["humility", "listening", "decisions"],
      text: { [W]: "The way of a fool is right in his own eyes, but he who is wise listens to counsel." },
      takeaway: "Certainty isn't evidence. If you never seek advice, you'll never find out what you're wrong about.",
      practicalAction: "Pick something you're sure about and go looking for the strongest argument against it." },
    { id: "p020", reference: "Proverbs 12:22", verse: "22", themes: ["integrity", "communication", "character"],
      text: { [W]: "Lying lips are an abomination to Yahweh, but those who do the truth are his delight." },
      takeaway: "Small dishonesty is where large dishonesty learns to walk. Guard the little ones.",
      practicalAction: "Tell the truth today in the one place where a smaller version would be easier." },
  ]},

  { chapter: 13, passages: [
    { id: "p038", reference: "Proverbs 13:4", verse: "4", themes: ["work", "discipline", "responsibility"],
      text: { [W]: "The soul of the sluggard desires, and has nothing, but the desire of the diligent shall be fully satisfied." },
      takeaway: "Wanting something and working for it feel similar from the inside. Only one of them changes anything.",
      practicalAction: "Do the thing you've been wanting to have done, for ten minutes, right now." },
    { id: "p025", reference: "Proverbs 13:11", verse: "11", themes: ["money", "discipline", "patience"],
      text: { [W]: "Wealth gained dishonestly dwindles away, but he who gathers by hand makes it grow." },
      takeaway: "Money that arrives fast tends to leave fast. What you build slowly, you know how to keep.",
      practicalAction: "Move a small amount into savings today rather than waiting for a better month." },
    { id: "p005", reference: "Proverbs 13:20", verse: "20", themes: ["influences", "friendship", "character"],
      text: { [W]: "One who walks with wise men grows wise, but a companion of fools suffers harm." },
      takeaway: "You drift toward the standards of the people around you. Choosing your circle is choosing your future.",
      practicalAction: "Look at who you spend the most time with, and ask honestly where they're taking you." },
  ]},

  { chapter: 14, passages: [
    { id: "p029", reference: "Proverbs 14:15", verse: "15", themes: ["decisions", "wisdom", "influences"],
      text: { [W]: "A simple man believes everything, but the prudent man carefully considers his ways." },
      takeaway: "Believing quickly feels generous. It mostly means you haven't checked.",
      practicalAction: "Check one thing today that you'd normally just accept as true." },
    { id: "p039", reference: "Proverbs 14:23", verse: "23", themes: ["work", "discipline"],
      text: { [W]: "In all hard work there is profit, but the talk of the lips leads only to poverty." },
      takeaway: "Planning out loud can feel like progress. At some point the work has to start.",
      practicalAction: "Stop planning one thing today and start it instead." },
    { id: "p011", reference: "Proverbs 14:29", verse: "29", themes: ["anger", "patience", "self_control"],
      text: { [W]: "He who is slow to anger has great understanding, but he who has a quick temper displays folly." },
      takeaway: "The pause between feeling something and acting on it is where most of your character lives.",
      practicalAction: "The next time you're irritated today, wait five seconds before you speak." },
    { id: "p052", reference: "Proverbs 14:30", verse: "30", themes: ["character", "self_control", "relationships"],
      text: { [W]: "The life of the body is a heart at peace, but envy rots the bones." },
      takeaway: "Envy quietly costs you your own life while you're watching someone else's.",
      practicalAction: "Notice one person you envy today, and name what you actually want underneath it." },
  ]},

  { chapter: 15, passages: [
    { id: "p002", reference: "Proverbs 15:1", verse: "1", themes: ["anger", "conflict", "communication"],
      text: { [W]: "A gentle answer turns away wrath, but a harsh word stirs up anger." },
      takeaway: "Your tone sets the temperature of a disagreement before your argument is even heard. Choose it deliberately.",
      practicalAction: "Answer one difficult message today more gently than it deserves." },
    { id: "p016", reference: "Proverbs 15:22", verse: "22", themes: ["decisions", "wisdom", "humility"],
      text: { [W]: "Where there is no counsel, plans fail; but in a multitude of counselors they are established." },
      takeaway: "Big decisions made alone tend to be made badly. Ask before you commit, not after.",
      practicalAction: "Ask for input on something you were going to decide alone." },
    { id: "p051", reference: "Proverbs 15:31", verse: "31", themes: ["listening", "humility", "discipline"],
      text: { [W]: "The ear that listens to reproof lives, and will be at home among the wise." },
      takeaway: "The people who can hear hard feedback end up surrounded by people worth listening to.",
      practicalAction: "Sit with one piece of criticism you've been dismissing and ask what's true in it." },
    { id: "p041", reference: "Proverbs 15:33", verse: "33", themes: ["humility", "wisdom", "character"],
      text: { [W]: "The fear of Yahweh teaches wisdom. Before honor is humility." },
      takeaway: "Humility comes first, not as a reward afterwards. It's the entry cost.",
      practicalAction: "Do one thing today that gets you no credit at all." },
  ]},

  { chapter: 16, passages: [
    { id: "p044", reference: "Proverbs 16:3", verse: "3", themes: ["decisions", "work", "patience"],
      text: { [W]: "Commit your deeds to Yahweh, and your plans shall succeed." },
      takeaway: "Holding your plans loosely makes them easier to correct when they need it.",
      practicalAction: "Write down your plan for something, then hold it loosely enough to change it." },
    { id: "p023", reference: "Proverbs 16:18", verse: "18", themes: ["humility", "character"],
      text: { [W]: "Pride goes before destruction, and an arrogant spirit before a fall." },
      takeaway: "The moment you're sure you can't fail is usually the moment you stop checking.",
      practicalAction: "Find the area where you're most confident and check it for blind spots." },
    { id: "p004", reference: "Proverbs 16:32", verse: "32", themes: ["anger", "self_control", "character"],
      text: { [W]: "One who is slow to anger is better than the mighty; one who rules his spirit, than he who takes a city." },
      takeaway: "Self-control is not a lesser strength than force. It's the harder one, and it holds up longer.",
      practicalAction: "When something provokes you today, choose your response instead of your reflex." },
  ]},

  { chapter: 17, passages: [
    { id: "p035", reference: "Proverbs 17:9", verse: "9", themes: ["relationships", "conflict", "friendship"],
      text: { [W]: "He who covers an offense promotes love; but he who repeats a matter separates best friends." },
      takeaway: "Bringing something up repeatedly rarely resolves it. At some point, letting it rest is the repair.",
      practicalAction: "Let one old grievance rest today instead of bringing it up again." },
    { id: "p046", reference: "Proverbs 17:28", verse: "28", themes: ["communication", "self_control", "humility"],
      text: { [W]: "Even a fool, when he keeps silent, is counted wise. When he shuts his lips, he is thought to be discerning." },
      takeaway: "Silence is underrated. You are never obliged to have an opinion ready.",
      practicalAction: "Stay quiet once today when you'd normally offer an opinion." },
  ]},

  { chapter: 18, passages: [
    { id: "p003", reference: "Proverbs 18:13", verse: "13", themes: ["listening", "communication", "humility"],
      text: { [W]: "He who answers before he hears, that is folly and shame to him." },
      takeaway: "Answering early feels efficient and usually isn't. Hear the whole thing before you decide what it means.",
      practicalAction: "Let someone finish completely before you respond, at least once today." },
    { id: "p036", reference: "Proverbs 18:24", verse: "24", themes: ["friendship", "relationships"],
      text: { [W]: "A man of many companions may be ruined, but there is a friend who sticks closer than a brother." },
      takeaway: "A wide circle isn't the same as a deep one. Invest in the few who'd show up at 3am.",
      practicalAction: "Reach out to one person who'd show up for you, for no particular reason." },
  ]},

  { chapter: 19, passages: [
    { id: "p032", reference: "Proverbs 19:2", verse: "2", themes: ["decisions", "patience", "wisdom"],
      text: { [W]: "It isn't good to have zeal without knowledge, nor being hasty with one's feet and missing the way." },
      takeaway: "Enthusiasm without understanding just gets you somewhere wrong, faster.",
      practicalAction: "Slow down one thing you're rushing today and check you're going the right way." },
    { id: "p012", reference: "Proverbs 19:11", verse: "11", themes: ["patience", "conflict", "character"],
      text: { [W]: "The discretion of a man makes him slow to anger. It is his glory to overlook an offense." },
      takeaway: "Not every slight needs addressing. Deciding what to let go is a skill, not a weakness.",
      practicalAction: "Let one small slight go today without addressing it." },
  ]},

  { chapter: 20, passages: [
    { id: "p015", reference: "Proverbs 20:3", verse: "3", themes: ["conflict", "humility", "character"],
      text: { [W]: "It is an honor for a man to keep aloof from strife, but every fool will be quarreling." },
      takeaway: "Walking away from an argument you could win is a strength most people never develop.",
      practicalAction: "Walk away from one argument today that you could win." },
    { id: "p047", reference: "Proverbs 20:11", verse: "11", themes: ["character", "integrity", "responsibility"],
      text: { [W]: "Even a child makes himself known by his doings, whether his work is pure, and whether it is right." },
      takeaway: "People read you by what you do repeatedly, not by what you say about yourself.",
      practicalAction: "Look at what you did repeatedly this week — that's what people actually see." },
  ]},

  { chapter: 21, passages: [
    { id: "p040", reference: "Proverbs 21:2", verse: "2", themes: ["integrity", "character", "humility"],
      text: { [W]: "Every way of a man is right in his own eyes, but Yahweh weighs the hearts." },
      takeaway: "Everyone can justify themselves. Your motives are the part worth examining honestly.",
      practicalAction: "Question one of your own motives today rather than your circumstances." },
    { id: "p006", reference: "Proverbs 21:5", verse: "5", themes: ["discipline", "money", "work", "patience"],
      text: { [W]: "The plans of the diligent surely lead to profit; and everyone who is hasty surely rushes to poverty." },
      takeaway: "Steady beats sudden. Most things worth having are built at a boring pace.",
      practicalAction: "Do one boring, steady thing today toward something that matters." },
    { id: "p030", reference: "Proverbs 21:23", verse: "23", themes: ["communication", "self_control", "conflict"],
      text: { [W]: "Whoever guards his mouth and his tongue keeps his soul from troubles." },
      takeaway: "A large share of your future problems can be prevented by one sentence you don't say.",
      practicalAction: "Leave one sentence unsaid today that you'd probably regret." },
  ]},

  { chapter: 22, passages: [
    { id: "p019", reference: "Proverbs 22:1", verse: "1", themes: ["integrity", "character"],
      text: { [W]: "A good name is more desirable than great riches, and loving favor is better than silver and gold." },
      takeaway: "Reputation is slow to build and fast to lose. It's worth protecting in the small moments.",
      practicalAction: "Protect your word today in a small matter nobody would notice." },
    { id: "p017", reference: "Proverbs 22:3", verse: "3", themes: ["decisions", "responsibility", "wisdom"],
      text: { [W]: "A prudent man sees danger, and hides himself; but the simple pass on, and suffer for it." },
      takeaway: "Foresight is unglamorous and saves you enormous amounts of pain. Notice what's coming.",
      practicalAction: "Act on one warning sign you've been quietly ignoring." },
    { id: "p007", reference: "Proverbs 22:7", verse: "7", themes: ["money", "responsibility"],
      text: { [W]: "The rich rule over the poor. The borrower is servant to the lender." },
      takeaway: "Debt costs more than money — it costs options. Every payment you owe is a choice you can't make freely.",
      practicalAction: "Look at what you owe and what it's costing you in choices, not just interest." },
  ]},

  { chapter: 23, passages: [
    { id: "p049", reference: "Proverbs 23:4", verse: "4", themes: ["money", "work", "discipline"],
      text: { [W]: "Don't weary yourself to be rich. In your wisdom, show restraint." },
      takeaway: "There's a point where earning more costs more than it returns. Know where yours is.",
      practicalAction: "Notice where earning more is costing you more than it returns." },
  ]},

  { chapter: 24, passages: [
    { id: "p024", reference: "Proverbs 24:16", verse: "16", themes: ["discipline", "responsibility", "patience"],
      text: { [W]: "for a righteous man falls seven times, and rises up again; but the wicked are overthrown by calamity." },
      takeaway: "Falling isn't what disqualifies you. Staying down is. Getting up again is the actual skill.",
      practicalAction: "Pick up one thing you gave up on and take a single step with it." },
    { id: "p050", reference: "Proverbs 24:27", verse: "27", themes: ["responsibility", "work", "decisions"],
      text: { [W]: "Prepare your work outside, and get your fields ready. Afterwards, build your house." },
      takeaway: "Get the foundation in before the visible part. Doing it the other way round is how things collapse later.",
      practicalAction: "Do the unglamorous groundwork today before the visible part." },
  ]},

  { chapter: 25, passages: [
    { id: "p048", reference: "Proverbs 25:11", verse: "11", themes: ["communication", "patience", "wisdom"],
      text: { [W]: "A word fitly spoken is like apples of gold in settings of silver." },
      takeaway: "The right thing said at the wrong moment lands badly. Timing is part of the message.",
      practicalAction: "Wait for the right moment to say the true thing, rather than saying it now." },
    { id: "p013", reference: "Proverbs 25:28", verse: "28", themes: ["self_control", "discipline", "character"],
      text: { [W]: "Like a city that is broken down and without walls is a man whose spirit is without restraint." },
      takeaway: "Without self-restraint, everything gets in. Boundaries start on the inside.",
      practicalAction: "Name one area where you have no restraint, and put one limit on it today." },
  ]},

  { chapter: 26, passages: [
    { id: "p027", reference: "Proverbs 26:20", verse: "20", themes: ["communication", "conflict", "integrity"],
      text: { [W]: "For lack of wood a fire goes out. Without gossip, a quarrel dies down." },
      takeaway: "Conflicts survive on retelling. Declining to pass something along often ends it.",
      practicalAction: "Decline to pass along one piece of news about someone today." },
  ]},

  { chapter: 27, passages: [
    { id: "p026", reference: "Proverbs 27:2", verse: "2", themes: ["humility", "character"],
      text: { [W]: "Let another man praise you, and not your own mouth; a stranger, and not your own lips." },
      takeaway: "If it's true, someone else will say it. Announcing your own virtues undercuts them.",
      practicalAction: "Let something you did well go unmentioned today." },
    { id: "p042", reference: "Proverbs 27:12", verse: "12", themes: ["decisions", "responsibility"],
      text: { [W]: "A prudent man sees danger and takes refuge; but the simple pass on, and suffer for it." },
      takeaway: "Ignoring a warning sign doesn't remove it. Acting early is almost always cheaper.",
      practicalAction: "Take one precaution today you've been telling yourself you don't need." },
    { id: "p008", reference: "Proverbs 27:17", verse: "17", themes: ["friendship", "character", "influences"],
      text: { [W]: "Iron sharpens iron; so a man sharpens his friend's countenance." },
      takeaway: "The friends who improve you are rarely the most comfortable ones. Sharpening involves friction.",
      practicalAction: "Ask a friend to tell you something you don't want to hear." },
  ]},

  { chapter: 28, passages: [
    { id: "p014", reference: "Proverbs 28:13", verse: "13", themes: ["integrity", "character", "responsibility"],
      text: { [W]: "He who conceals his sins doesn't prosper, but whoever confesses and renounces them finds mercy." },
      takeaway: "Hiding something costs more energy than fixing it. Confession is the cheaper path, eventually.",
      practicalAction: "Say the thing you've been hiding, to the person who should hear it." },
    { id: "p033", reference: "Proverbs 28:26", verse: "26", themes: ["humility", "decisions", "wisdom"],
      text: { [W]: "One who trusts in himself is a fool; but one who walks in wisdom is kept safe." },
      takeaway: "Your own judgement is a tool, not an oracle. Check it against something outside yourself.",
      practicalAction: "Check one of your own conclusions against someone outside your head." },
  ]},

  { chapter: 29, passages: [
    { id: "p021", reference: "Proverbs 29:11", verse: "11", themes: ["anger", "self_control", "communication"],
      text: { [W]: "A fool vents all of his anger, but a wise man brings himself under control." },
      takeaway: "Saying everything you feel isn't honesty. It's just an absence of restraint.",
      practicalAction: "Feel the whole of your frustration today, and act on none of it." },
  ]},

  { chapter: 30, passages: [
    { id: "p3001", reference: "Proverbs 30:5", verse: "5", themes: ["faith", "integrity", "wisdom"],
      text: { [W]: "Every word of God is flawless. He is a shield to those who take refuge in him." },
      takeaway: "Having something outside yourself to measure against is what keeps self-justification in check.",
      practicalAction: "Measure one decision today against something outside your own preference." },
  ]},

  { chapter: 31, passages: [
    { id: "p3101", reference: "Proverbs 31:8-9", verse: "8-9", themes: ["character", "responsibility", "integrity"],
      text: { [W]: "Open your mouth for the mute, in the cause of all who are left desolate. Open your mouth, judge righteously, and serve justice to the poor and needy." },
      takeaway: "Character shows in whether you speak up for people who can't do anything for you.",
      practicalAction: "Speak up today for someone who can do nothing for you in return." },
    { id: "p3102", reference: "Proverbs 31:30", verse: "30", themes: ["character", "relationships", "faith"],
      text: { [W]: "Charm is deceitful, and beauty is vain; but a woman who fears Yahweh, she shall be praised." },
      takeaway: "The qualities that impress early and the ones that last are rarely the same. Learn to tell them apart — in others and in yourself.",
      practicalAction: "Notice what impresses you about someone, and ask whether it's what lasts." },
  ]},
];

/** Flat view — convenient for auditing and counting. */
export const ALL_PASSAGES: ProverbPassage[] = PROVERB_CHAPTERS.flatMap(c => c.passages);

/** Every distinct theme present in the library. */
export const PROVERB_THEMES: ProverbTheme[] =
  Array.from(new Set(ALL_PASSAGES.flatMap(p => p.themes)));

export function chapterOf(n: number): ProverbChapter | undefined {
  return PROVERB_CHAPTERS.find(c => c.chapter === n);
}

export function passageById(id: string): ProverbPassage | undefined {
  return ALL_PASSAGES.find(p => p.id === id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Growth-area tagging
//
// The passages are ALREADY tagged, by theme. This maps those themes onto the
// twelve Becoming+ areas rather than re-tagging 62 passages by hand and letting
// the two labellings drift apart: the theme stays the property of the passage,
// and the area is derived from it.
//
// ── Why this map is many-to-many ─────────────────────────────────────────────
//
// The tag maps in constants/becomingAreas are deliberately one-to-one, because
// they answer "which area OWNS this piece of content" for attribution. This one
// answers a different question — "is this passage RELEVANT to the area someone
// chose" — and the honest answer is often several. A proverb about diligence
// speaks to Work and to Discipline; forcing it to one would make the other
// area's rotation thinner than the library really is.
//
// Nothing here edits, rewrites, or reinterprets Scripture. It only decides which
// verses a user is more likely to be shown first.
// ─────────────────────────────────────────────────────────────────────────────

export const THEME_AREAS: Record<ProverbTheme, BecomingAreaId[]> = {
  wisdom:         ["faith", "character", "purpose", "learning"],
  character:      ["character", "faith"],
  discipline:     ["discipline", "health", "work"],
  communication:  ["relationships", "family", "friendship"],
  listening:      ["relationships", "family", "friendship"],
  anger:          ["character", "relationships", "family"],
  conflict:       ["relationships", "family", "friendship"],
  money:          ["finances", "work"],
  work:           ["work", "purpose", "discipline"],
  integrity:      ["character", "work", "faith", "future_marriage"],
  humility:       ["character", "faith", "relationships"],
  self_control:   ["discipline", "health", "character"],
  friendship:     ["friendship", "relationships"],
  relationships:  ["relationships", "family", "friendship", "future_marriage"],
  decisions:      ["purpose", "character", "discipline"],
  patience:       ["character", "family", "relationships", "future_marriage"],
  generosity:     ["finances", "purpose", "friendship"],
  responsibility: ["work", "discipline", "family", "character"],
  influences:     ["friendship", "character", "discipline"],
  faith:          ["faith", "purpose"],
};

/** Every area a passage speaks to, derived from its own themes. */
export function areasForPassage(p: ProverbPassage): BecomingAreaId[] {
  const out: BecomingAreaId[] = [];
  for (const theme of p.themes) {
    for (const area of THEME_AREAS[theme] ?? []) {
      if (!out.includes(area)) out.push(area);
    }
  }
  return out;
}

/** True when a passage speaks to any of the areas the user chose. */
export function passageMatchesAreas(
  p: ProverbPassage,
  areas: readonly BecomingAreaId[],
): boolean {
  if (areas.length === 0) return false;
  return areasForPassage(p).some(a => areas.includes(a));
}

/** Every passage relevant to one area. A test asserts none of the twelve is empty. */
export function passagesForArea(area: BecomingAreaId): ProverbPassage[] {
  return ALL_PASSAGES.filter(p => areasForPassage(p).includes(area));
}

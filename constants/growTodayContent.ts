// ─────────────────────────────────────────────────────────────────────────────
// Grow Today — the Home card's content library.
//
// Replaces the Us+ "Today's Inspiration" corpus, which was written for two
// people ("Ask your partner…", couple facts, date-night ideas, marriage wisdom).
// Everything here addresses ONE person and is written to teach: a fact worth
// knowing, a principle worth applying, a question worth sitting with, or an
// action worth doing today.
//
// Three rules held while writing this:
//   1. No motivational filler. "You've got this" teaches nothing. Every item
//      should land as "I didn't know that", "I can use that", or "I need to
//      think about that".
//   2. Not everything is about marriage. Before+ helps someone become a
//      healthier person first; the connection to a future marriage is made
//      occasionally and deliberately, not in every item.
//   3. No copyrighted quotations. Attributed items are public domain, scripture,
//      or written for Before+.
//
// Adding more: append to GROW_TODAY_ITEMS. Ids are stable and are used for the
// "don't repeat" history, so never renumber an existing item.
// ─────────────────────────────────────────────────────────────────────────────

import type { CoreAreaId } from "./coreAreas";

export type GrowTodayType =
  | "fact"        // DID YOU KNOW? — something true and non-obvious
  | "tip"         // a practical technique
  | "reflection"  // THINK ABOUT IT — a question to sit with
  | "action"      // TRY THIS TODAY — a concrete thing to do
  | "wisdom"      // a short attributed line
  | "faith";      // scripture / faith framing — gated on faithPreference

export type GrowTodayCategory =
  | "self_awareness" | "communication" | "emotional_intelligence" | "conflict"
  | "money" | "discipline" | "habits" | "boundaries" | "character"
  | "future" | "family_patterns" | "relationships" | "faith" | "life_skills";

export type GrowTodayItem = {
  /** Stable. Used by the no-repeat history — never renumber. */
  id:        string;
  category:  GrowTodayCategory;
  type:      GrowTodayType;
  /** The main body. Kept short enough that the card never becomes a wall. */
  content:   string;
  /** Optional one-line practical follow-up, shown under "TRY IT TODAY". */
  action?:   string;
  /** Attribution, where there is one. Public domain, scripture, or absent. */
  source?:   string;
  /** True for items that should only appear when faith content is enabled. */
  faithContent?: boolean;
};

/** Display label for each category — shown small, above the content. */
export const CATEGORY_LABEL: Record<GrowTodayCategory, string> = {
  self_awareness:         "SELF-AWARENESS",
  communication:          "COMMUNICATION",
  emotional_intelligence: "EMOTIONAL INTELLIGENCE",
  conflict:               "CONFLICT",
  money:                  "MONEY",
  discipline:             "DISCIPLINE",
  habits:                 "HABITS",
  boundaries:             "BOUNDARIES",
  character:              "CHARACTER",
  future:                 "FUTURE",
  family_patterns:        "FAMILY PATTERNS",
  relationships:          "RELATIONSHIPS",
  faith:                  "FAITH",
  life_skills:            "LIFE SKILLS",
};

/** Header shown above the content, by type. */
export const TYPE_LABEL: Record<GrowTodayType, string | null> = {
  fact:       "DID YOU KNOW?",
  tip:        null,          // the category label carries it
  reflection: "THINK ABOUT IT",
  action:     "TRY THIS TODAY",
  wisdom:     null,
  faith:      null,
};

/**
 * Which core area each category feeds. Not used for selection yet — Phase 4B
 * rotates normally — but it is the hook a later phase will prioritise on, using
 * the growthAreas chosen during onboarding.
 */
export const CATEGORY_AREA: Record<GrowTodayCategory, CoreAreaId> = {
  self_awareness:         "know_yourself",
  communication:          "communication",
  emotional_intelligence: "know_yourself",
  conflict:               "conflict",
  money:                  "money",
  discipline:             "becoming",
  habits:                 "becoming",
  boundaries:             "know_yourself",
  character:              "becoming",
  future:                 "future",
  family_patterns:        "family_background",
  relationships:          "love_intimacy",
  faith:                  "faith",
  life_skills:            "becoming",
};

export const GROW_TODAY_ITEMS: GrowTodayItem[] = [
  // ── Self-awareness ────────────────────────────────────────────────────────
  { id: "sa1", category: "self_awareness", type: "fact",
    content: "Naming what you're feeling — not just that you feel bad, but which feeling it is — measurably reduces its intensity. Precision gives you something to work with instead of a fog to react from." },
  { id: "sa2", category: "self_awareness", type: "reflection",
    content: "What is one behaviour you expect from other people that you struggle to practice yourself?" },
  { id: "sa3", category: "self_awareness", type: "fact",
    content: "People consistently rate themselves as more self-aware than they are. The gap is widest in those most confident about it — which is why other people's feedback is worth more than your own certainty." },
  { id: "sa4", category: "self_awareness", type: "tip",
    content: "When something irritates you far more than it should, the size of the reaction usually belongs to something older than the moment. The trigger is rarely the cause.",
    action: "Next time you overreact, ask what this reminds you of." },
  { id: "sa5", category: "self_awareness", type: "reflection",
    content: "What do you tend to do when you're stressed that you'd rather not have someone else witness?" },
  { id: "sa6", category: "self_awareness", type: "action",
    content: "Write down the three things you complain about most often. Circle any you have the power to change.",
    action: "Pick one and change something about it this week." },
  { id: "sa7", category: "self_awareness", type: "fact",
    content: "Asking yourself \"what\" rather than \"why\" produces more useful self-insight. \"Why am I like this?\" invites stories; \"What am I doing?\" invites facts." },

  // ── Communication ─────────────────────────────────────────────────────────
  { id: "c1", category: "communication", type: "tip",
    content: "Before defending your point, explain the other person's position back to them accurately enough that they'd agree with your summary. Most arguments end there.",
    action: "Try it in your next disagreement, however small." },
  { id: "c2", category: "communication", type: "fact",
    content: "Most people listen with the intent to reply, not to understand. The tell is simple: if you're composing your response while they're still talking, you've stopped listening." },
  { id: "c3", category: "communication", type: "tip",
    content: "\"I felt overlooked when that happened\" lands differently to \"you always ignore me\". The first describes your experience; the second is a verdict on their character." },
  { id: "c4", category: "communication", type: "fact",
    content: "In hard conversations, a short silence after someone finishes speaking makes them feel more heard than a fast reply does — even a well-meant one." },
  { id: "c5", category: "communication", type: "reflection",
    content: "When was the last time you changed your mind because of something someone said? What made you willing to?" },
  { id: "c6", category: "communication", type: "tip",
    content: "Ask \"is there more?\" before responding. People lead with the safest version of what's bothering them; the real thing usually arrives second.",
    action: "Ask it once today and wait for the answer." },
  { id: "c7", category: "communication", type: "action",
    content: "Say one thing today you'd normally leave unsaid because it felt awkward. Keep it kind and keep it true." },
  { id: "c8", category: "communication", type: "fact",
    content: "Text strips tone. The same sentence read by a calm person and an anxious one becomes two different messages — which is why hard things are worth saying out loud." },

  // ── Emotional intelligence ────────────────────────────────────────────────
  { id: "ei1", category: "emotional_intelligence", type: "fact",
    content: "The physical surge of an intense emotion runs its course in about ninety seconds. Anything past that is being sustained by what you keep telling yourself about it." },
  { id: "ei2", category: "emotional_intelligence", type: "tip",
    content: "When you're flooded — heart racing, mind narrow — you have lost access to the part of you that reasons well. Nothing you decide there is trustworthy.",
    action: "Agree with yourself now: no big decisions while flooded." },
  { id: "ei3", category: "emotional_intelligence", type: "reflection",
    content: "Which emotion do you find hardest to admit you're feeling? What did you learn about that feeling growing up?" },
  { id: "ei4", category: "emotional_intelligence", type: "fact",
    content: "Anger is often a second emotion. Underneath it there is usually hurt, fear, or shame that felt too exposed to show." },
  { id: "ei5", category: "emotional_intelligence", type: "tip",
    content: "Regulating yourself is not suppressing what you feel. Suppression leaks out sideways; regulation means feeling it fully and still choosing your response." },
  { id: "ei6", category: "emotional_intelligence", type: "action",
    content: "Three times today, name your current feeling in one word. No explanation, no fixing — just the word." },

  // ── Conflict ──────────────────────────────────────────────────────────────
  { id: "cf1", category: "conflict", type: "fact",
    content: "Contempt — eye-rolling, mockery, talking down — is the single most corrosive thing in a relationship. It is criticism plus superiority, and it does damage nothing else does." },
  { id: "cf2", category: "conflict", type: "tip",
    content: "How a disagreement opens largely determines how it ends. A harsh first sentence is hard to recover from, however reasonable everything after it is." },
  { id: "cf3", category: "conflict", type: "reflection",
    content: "In conflict, do you pursue or withdraw? Where did you learn that, and how well is it working for you?" },
  { id: "cf4", category: "conflict", type: "fact",
    content: "Plenty of disagreements are never resolved. Couples who last aren't the ones without recurring problems — they're the ones who can discuss them without contempt." },
  { id: "cf5", category: "conflict", type: "tip",
    content: "Taking a break mid-argument only works if you say when you're coming back. Otherwise it isn't a break, it's an exit.",
    action: "Use the phrase: \"I need twenty minutes, then I want to finish this.\"" },
  { id: "cf6", category: "conflict", type: "fact",
    content: "Repair matters more than avoidance. What separates strong relationships is not fewer ruptures — it's how quickly and sincerely they're mended." },
  { id: "cf7", category: "conflict", type: "reflection",
    content: "When you apologise, do you tend to explain why you did it? Notice how often an explanation quietly cancels the apology." },

  // ── Money ─────────────────────────────────────────────────────────────────
  { id: "m1", category: "money", type: "action",
    content: "Spend ten minutes reviewing where your money actually went this week. Not budgeting — just looking.",
    action: "Note the one purchase you'd take back." },
  { id: "m2", category: "money", type: "fact",
    content: "Money arguments are rarely about money. They're usually about security, fairness, freedom, or control — which is why a spreadsheet alone never settles them." },
  { id: "m3", category: "money", type: "fact",
    content: "Paying the smallest debt first is mathematically worse and behaviourally better. Finishing something makes you far more likely to keep going." },
  { id: "m4", category: "money", type: "reflection",
    content: "What did you learn about money from watching the adults around you? How much of that have you actually examined since?" },
  { id: "m5", category: "money", type: "tip",
    content: "Automate the decision, not the discipline. Money moved before you see it doesn't require willpower every month." },
  { id: "m6", category: "money", type: "fact",
    content: "Lifestyle creep is the quiet reason a raise rarely feels like one. Spending tends to rise to meet income unless something deliberate stops it." },
  { id: "m7", category: "money", type: "reflection",
    content: "If someone saw your last three months of spending, what would they conclude you actually value?" },

  // ── Discipline ────────────────────────────────────────────────────────────
  { id: "d1", category: "discipline", type: "fact",
    content: "Discipline is far less about willpower than about friction. People with strong habits usually made the good thing easy and the bad thing inconvenient." },
  { id: "d2", category: "discipline", type: "tip",
    content: "Decide the smallest version of the thing that still counts. Ten minutes on a bad day beats an hour you keep postponing until conditions are right." },
  { id: "d3", category: "discipline", type: "reflection",
    content: "What is something you've told yourself you'll start \"when things settle down\"? What does that phrase actually mean?" },
  { id: "d4", category: "discipline", type: "fact",
    content: "Motivation usually follows action rather than preceding it. Waiting to feel like it is why most plans die." },
  { id: "d5", category: "discipline", type: "action",
    content: "Do the thing you've been avoiding for exactly five minutes. You're allowed to stop after." },

  // ── Habits ────────────────────────────────────────────────────────────────
  { id: "h1", category: "habits", type: "tip",
    content: "Attach a new habit to something you already do without thinking. \"After I pour my coffee, I…\" works better than a time of day.",
    action: "Pick one habit and give it an anchor." },
  { id: "h2", category: "habits", type: "fact",
    content: "Missing once is noise; missing twice is the start of a pattern. The rule that protects a habit is simply: never miss twice in a row." },
  { id: "h3", category: "habits", type: "fact",
    content: "Habits form on a wide range — some in weeks, some in months. The number matters less than accepting it takes longer than it feels like it should." },
  { id: "h4", category: "habits", type: "reflection",
    content: "Which of your current habits would you not want a future spouse to inherit from you?" },
  { id: "h5", category: "habits", type: "tip",
    content: "Track the habit, not the outcome. You control whether you ran; you don't directly control the number on the scale." },

  // ── Boundaries ────────────────────────────────────────────────────────────
  { id: "b1", category: "boundaries", type: "fact",
    content: "A boundary describes what you will do, not what someone else must do. \"Stop calling me late\" is a request; \"I turn my phone off after ten\" is a boundary." },
  { id: "b2", category: "boundaries", type: "tip",
    content: "\"No\" is a complete sentence, but \"I can't do that, and I'm glad you asked me\" keeps the relationship intact while still holding the line." },
  { id: "b3", category: "boundaries", type: "reflection",
    content: "Where in your life are you saying yes and quietly resenting it? What are you afraid would happen if you said no?" },
  { id: "b4", category: "boundaries", type: "fact",
    content: "People who struggle to set boundaries often struggle equally to recognise when someone else has set one. Both come from the same discomfort with disappointment." },
  { id: "b5", category: "boundaries", type: "tip",
    content: "A boundary you don't enforce is a preference you've announced. The enforcement is the boundary." },

  // ── Character ─────────────────────────────────────────────────────────────
  { id: "ch1", category: "character", type: "reflection",
    content: "How do you treat people who can do nothing for you? That answer is closer to your character than how you treat the people you're trying to impress." },
  { id: "ch2", category: "character", type: "fact",
    content: "Small honesty is the foundation of the large kind. People who round up in tiny things tend to round up in big ones, and rarely notice the transition." },
  { id: "ch3", category: "character", type: "wisdom",
    content: "Watch your habits, for they become your character.",
    source: "Proverbial" },
  { id: "ch4", category: "character", type: "reflection",
    content: "What would the people who know you best say is the gap between how you present and how you actually are?" },
  { id: "ch5", category: "character", type: "tip",
    content: "Keep small promises to yourself. Self-trust is built the same way trust with anyone else is — by doing what you said you'd do when it stopped being convenient." },
  { id: "ch6", category: "character", type: "fact",
    content: "Integrity is cheapest to maintain and most expensive to rebuild. The cost curve is steep enough that it is worth protecting in the small moments." },

  // ── Future planning ───────────────────────────────────────────────────────
  { id: "f1", category: "future", type: "reflection",
    content: "What are you assuming about your future that you've never actually said out loud — about children, work, where you'd live, or who does what?" },
  { id: "f2", category: "future", type: "fact",
    content: "Unspoken expectations cause more disappointment than incompatible ones. What was never said can't be negotiated, only discovered later." },
  { id: "f3", category: "future", type: "action",
    content: "Write down what you want your life to look like in five years — specifically enough that you'd know whether you got there.",
    action: "Note which parts depend on someone else, and which don't." },
  { id: "f4", category: "future", type: "reflection",
    content: "Which of your goals are actually yours, and which did you inherit from someone whose approval you wanted?" },

  // ── Family patterns ───────────────────────────────────────────────────────
  { id: "fp1", category: "family_patterns", type: "fact",
    content: "You learned how conflict works before you could evaluate it. Whatever the adults around you did — shouting, silence, disappearing — registered as normal, and normal is hard to see." },
  { id: "fp2", category: "family_patterns", type: "reflection",
    content: "What did affection look like in your home growing up? What did it look like when someone was angry?" },
  { id: "fp3", category: "family_patterns", type: "tip",
    content: "You don't have to repeat a pattern to be shaped by it. Reacting hard against how you were raised is still being steered by it.",
    action: "Name one thing you do purely because it's the opposite of home." },
  { id: "fp4", category: "family_patterns", type: "reflection",
    content: "Which family habits would you want to carry forward, and which would you want to end with you?" },

  // ── Relationships ─────────────────────────────────────────────────────────
  { id: "r1", category: "relationships", type: "fact",
    content: "How people respond to good news predicts relationship strength better than how they respond to bad news. Enthusiasm for someone's win is rarer, and it registers." },
  { id: "r2", category: "relationships", type: "reflection",
    content: "What do you need in order to feel cared for? Could you explain it to someone clearly, without them having to guess?" },
  { id: "r3", category: "relationships", type: "fact",
    content: "Attraction and compatibility are different things and often arrive on different timelines. Confusing them is behind a surprising number of bad decisions." },
  { id: "r4", category: "relationships", type: "tip",
    content: "Notice how someone treats service staff, and how they talk about people who aren't in the room. Both are far more informative than how they treat you while trying to impress you." },
  { id: "r5", category: "relationships", type: "reflection",
    content: "What are you looking for in someone else that you haven't yet built in yourself?" },
  { id: "r6", category: "relationships", type: "fact",
    content: "Shared values predict long-term satisfaction better than shared interests. You can enjoy different hobbies; it is harder to build a life on different definitions of a good one." },

  // ── Life skills ───────────────────────────────────────────────────────────
  { id: "l1", category: "life_skills", type: "tip",
    content: "Learn to cook five meals properly rather than twenty badly. Competence in a small set beats a vague familiarity with many." },
  { id: "l2", category: "life_skills", type: "action",
    content: "Find out what your credit score is and what actually moves it. Most people guess wrong about both." },
  { id: "l3", category: "life_skills", type: "fact",
    content: "Sleep debt does not average out. Two bad nights and a long lie-in leave you measurably worse at judgement and patience than a steady, unremarkable schedule." },
  { id: "l4", category: "life_skills", type: "tip",
    content: "Learn to apologise without the word \"but\". Everything before it is usually erased by everything after." },

  // ── Faith (gated on faithPreference) ──────────────────────────────────────
  { id: "fa1", category: "faith", type: "faith", faithContent: true,
    content: "Be quick to listen, slow to speak and slow to become angry.",
    source: "James 1:19" },
  { id: "fa2", category: "faith", type: "faith", faithContent: true,
    content: "Above all else, guard your heart, for everything you do flows from it.",
    source: "Proverbs 4:23" },
  { id: "fa3", category: "faith", type: "faith", faithContent: true,
    content: "Whoever is faithful in very little is also faithful in much.",
    source: "Luke 16:10" },
  { id: "fa4", category: "faith", type: "faith", faithContent: true,
    content: "Let your yes be yes and your no be no.",
    source: "Matthew 5:37" },
  { id: "fa5", category: "faith", type: "faith", faithContent: true,
    content: "A patient person shows great understanding, but a quick-tempered one promotes folly.",
    source: "Proverbs 14:29" },
  { id: "fa6", category: "faith", type: "reflection", faithContent: true,
    content: "Where are you asking God to change your circumstances when the harder prayer would be to change you?" },
  { id: "fa7", category: "faith", type: "faith", faithContent: true,
    content: "Commit to the Lord whatever you do, and he will establish your plans.",
    source: "Proverbs 16:3" },
];

/** Items available to a user, honouring their faith preference. */
export function growTodayPool(faithEnabled: boolean): GrowTodayItem[] {
  return faithEnabled ? GROW_TODAY_ITEMS : GROW_TODAY_ITEMS.filter(i => !i.faithContent);
}

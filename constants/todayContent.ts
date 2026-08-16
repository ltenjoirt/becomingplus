// ─────────────────────────────────────────────────────────────────────────────
// Today — the content behind BECOME and CARRY.
//
//   BECOME   the kind of person you need to be today
//   RECEIVE  the Scripture for that
//   CARRY    the one truth you hold from it
//   LIVE     one concrete action        ← the existing Becoming Action library
//
// LIVE deliberately has NO library here. It draws from
// `constants/becomingActions.ts`, which already holds 161 actions tagged by
// growth area. There is one action system in the app, and this file is not it.
// ─────────────────────────────────────────────────────────────────────────────

import type { ProverbTheme } from "./proverbs";

/**
 * Truths offered at CARRY, keyed by the THEME of the passage just received.
 *
 * ── Why themes ──────────────────────────────────────────────────────────────
 * CARRY is "what truth from THIS Scripture will I carry", so a suggestion has
 * to come from the passage rather than from a general pool. Every passage in
 * constants/proverbs already carries its own themes, so the passage itself
 * selects which truths are offered — a verse about guarding your heart offers
 * truths about influence and self-control, and never the money ones.
 *
 * ── Why not the takeaway ────────────────────────────────────────────────────
 * `takeaway` is Becoming+ telling the user what the verse means. Handing that
 * back as the headline option is the step answering itself. It stays on the
 * full reading at /proverb, where explaining is the job.
 *
 * ── What a truth is ─────────────────────────────────────────────────────────
 * First person, present tense, and short enough to actually hold in your head
 * at 3pm. A truth, not a task: "what I allow in shapes what comes out", never
 * "delete one app today" — deciding what to DO is LIVE's job, later.
 *
 * Each theme needs AT LEAST as many as TRUTHS_SHOWN, so a passage with a single
 * theme can still fill the list from its own theme alone.
 */
export const THEME_TRUTHS: Record<ProverbTheme, readonly string[]> = {
  wisdom: [
    "Wisdom is worth more to me than being right.",
    "What I know only helps me if I live it.",
    "I'd rather learn this early than learn it the hard way.",
    "I can ask before I assume.",
    "I'd rather be corrected today than wrong for a year.",
    "Knowing better only counts when I do better.",
  ],
  character: [
    "Who I am in private is who I actually am.",
    "What I repeatedly do is what I become.",
    "Character is built in the choices nobody sees.",
    "Nobody has to see it for it to count.",
    "The small choice is the whole thing.",
    "I am the sum of what I keep doing.",
  ],
  discipline: [
    "I can do the right thing before I feel like it.",
    "Small and consistent beats big and rare.",
    "The standard doesn't move because I'm tired.",
    "Feelings are information, not instructions.",
    "I keep the promise I made to myself.",
    "Starting is the hard part, and it takes a minute.",
  ],
  communication: [
    "My words carry further than I think they do.",
    "I don't have to say everything I'm thinking.",
    "A gentle answer changes more than a loud one.",
    "Fewer words, said better.",
    "What I say lands somewhere, whether I meant it to or not.",
    "I can be clear without being sharp.",
  ],
  listening: [
    "I learn more listening than I do talking.",
    "Understanding comes before answering.",
    "Being heard matters more to people than being fixed.",
    "I can hear the whole thing before I answer.",
    "People tell you who they are if you stop filling the gaps.",
    "Attention is the kindest thing I have to give.",
  ],
  anger: [
    "The pause before I react is where my character lives.",
    "Slow to anger is strength, not weakness.",
    "I can feel it without acting on it.",
    "I get to choose the second reaction.",
    "Anger is information, not a plan.",
    "Nothing urgent is decided better while I'm hot.",
  ],
  conflict: [
    "I don't have to win every point.",
    "Peace is worth more than proving my case.",
    "How I disagree says more than what I disagree about.",
    "Being right is not the same as being useful.",
    "I can end it before it needs ending.",
    "The relationship outlasts the argument.",
  ],
  money: [
    "Enough is a decision, not an amount.",
    "What I do with money shows what I trust.",
    "Honest and slow outlasts quick and easy.",
    "Cheap now is often expensive later.",
    "What I can afford is not the same as what I need.",
    "Generosity is a habit, not a surplus.",
  ],
  work: [
    "Work done well is worth doing when nobody checks.",
    "Effort beats talking about effort.",
    "Diligence quietly compounds.",
    "Do it properly or don't call it done.",
    "Nobody is watching, and it still matters.",
    "The unglamorous part is the actual job.",
  ],
  integrity: [
    "Nothing I do in private is separate from who I'm becoming.",
    "My word should cost me something.",
    "I'd rather be trusted than impressive.",
    "What I do quietly is what I'm really like.",
    "My word is worth what it costs me.",
    "Honest and slower still beats fast and false.",
  ],
  humility: [
    "I can be corrected without being crushed.",
    "I don't have to be the smartest one here.",
    "Pride costs more than it ever protects.",
    "I can be wrong out loud.",
    "Being teachable is cheaper than being right.",
    "I don't have to be the most impressive person here.",
  ],
  self_control: [
    "What I allow in shapes what comes out.",
    "I choose what I feed my mind today.",
    "I control my response, even when I can't control the day.",
    "The pause is mine.",
    "I can want it and not take it.",
    "One decision at a time is all it ever is.",
  ],
  friendship: [
    "The people closest to me are shaping me.",
    "A real friend tells me the truth.",
    "I want to be the friend I'm hoping for.",
    "I can be the one who reaches out first.",
    "Showing up beats meaning to.",
    "The friend I want to have is the one I can be.",
  ],
  relationships: [
    "People are worth more than being right.",
    "How I treat people is who I am.",
    "Presence is worth more than performance.",
    "The person in front of me is the point.",
    "How I treat them today is what they'll remember.",
    "I can go first.",
  ],
  decisions: [
    "Today's choice becomes tomorrow's normal.",
    "I can see what's coming if I'm honest about it.",
    "One small right decision now saves a large cost later.",
    "Not deciding is still deciding.",
    "Today's small choice is tomorrow's default.",
    "I can choose the harder right.",
  ],
  patience: [
    "Waiting well is part of doing it right.",
    "Slow progress is still progress.",
    "I don't have to force what needs time.",
    "Rushing it rarely improves it.",
    "Slow is a speed, not a failure.",
    "Some things only arrive on their own schedule.",
  ],
  generosity: [
    "What I give freely is never lost.",
    "I can be useful to someone who can't repay me.",
    "Open hands hold more than clenched ones.",
    "I have more to give than I usually admit.",
    "Giving quietly keeps it a gift.",
    "What I hold loosely holds me loosely.",
  ],
  responsibility: [
    "I own my part without an excuse attached.",
    "What's mine to carry, I'll carry.",
    "Blame changes nothing; ownership changes everything.",
    "It's mine to carry, so I'll carry it.",
    "Excuses are cheaper than repair and cost more.",
    "Owning it early costs the least.",
  ],
  influences: [
    "What I let in shapes how I live.",
    "I become like what I keep close.",
    "I choose my influences, or they choose me.",
    "What I take in becomes what I put out.",
    "I get to choose the room I sit in.",
    "Who I'm around is who I'm becoming.",
  ],
  faith: [
    "God gets the first word today, not the last.",
    "I'm not carrying today on my own strength.",
    "Trust looks like obedience in small things.",
    "I'm not the one holding this together.",
    "Today is enough to carry.",
    "Small obedience is still obedience.",
  ],
};

/** How many truths CARRY offers before "write my own". */
export const TRUTHS_SHOWN = 3;

/**
 * The general pool — the LAST RESORT for a passage that somehow carries no
 * themes at all.
 *
 * Deliberately not part of the normal path any more: a truth that has nothing
 * to do with the verse the user just read is exactly what CARRY stopped
 * offering. Kept so the step can never render an empty list.
 *
 * Ids are stable.
 */
export type CarryPrinciple = { id: string; text: string };

export const CARRY_PRINCIPLES: CarryPrinciple[] = [
  { id: "car_01", text: "What I practice today shapes who I'm becoming now." },
  { id: "car_02", text: "I can do the right thing before I feel like it." },
  { id: "car_03", text: "Slow down before I respond." },
  { id: "car_04", text: "Do the hard thing first." },
  { id: "car_05", text: "Presence is worth more than performance." },
  { id: "car_06", text: "Small and consistent beats big and rare." },
  { id: "car_07", text: "I don't have to win every point." },
  { id: "car_08", text: "Finish what I start today." },
  { id: "car_09", text: "Be useful to someone who can't repay it." },
  { id: "car_10", text: "Tell the truth, kindly." },
  { id: "car_11", text: "Own my part without an excuse attached." },
  { id: "car_12", text: "Enough is a decision, not an amount." },
];


/**
 * The identities offered at BECOME.
 *
 * One word plus what it actually asks of you today. Deliberately ordinary —
 * "steady" and "present" are reachable on a Tuesday in a way that "fearless" or
 * "unstoppable" are not, and an identity you can't reach is just a reproach.
 *
 * ── Why there are forty ──────────────────────────────────────────────────────
 *
 * Ten fitted a grid; a scrolling wheel does not have that ceiling, and ten was
 * too narrow a description of what a person might need to be today. Every one
 * carries a theme mapping (constants/identityScripture) so RECEIVE can find
 * Scripture for it — an identity the Scripture engine cannot answer would be a
 * dead end, not a choice.
 *
 * Only the first ten have hand-written LIVE actions of their own. The rest draw
 * from the actions of whichever identity shares their themes, which is the same
 * path a typed identity takes. See `actionForFoundation`.
 */
export type IdentityOption = { id: string; word: string; meaning: string };

/**
 * `as const` on purpose: it gives `IdentityWord` below, which is what ties the
 * LIVE action library to this list. Adding an identity here without giving it
 * actions to practice becomes a compile error rather than a user who picks
 * "Humble" and is handed a generic task.
 */
export const IDENTITY_OPTIONS = [
  // The original ten. Ids are stable and must never be renumbered — archived
  // days and the identity action library both key off these words.
  { id: "idt_patient",     word: "Patient",       meaning: "Wait a beat before reacting." },
  { id: "idt_present",     word: "Present",       meaning: "Be where you actually are." },
  { id: "idt_honest",      word: "Honest",        meaning: "Say the true thing, kindly." },
  { id: "idt_discipl",     word: "Disciplined",   meaning: "Do what you said you'd do." },
  { id: "idt_courage",     word: "Courageous",    meaning: "Do the thing you're avoiding." },
  { id: "idt_generous",    word: "Generous",      meaning: "Give without keeping score." },
  { id: "idt_humble",      word: "Humble",        meaning: "Be correctable today." },
  { id: "idt_steady",      word: "Steady",        meaning: "Stay level when it slips." },
  { id: "idt_faithful",    word: "Faithful",      meaning: "Keep going when it's dull." },
  { id: "idt_attentive",   word: "Attentive",     meaning: "Notice what people need." },

  // The wheel's wider range. Same rules: one ordinary word, and something a
  // person could actually practice between now and bedtime.
  { id: "idt_kind",        word: "Kind",          meaning: "Choose the warmer option." },
  { id: "idt_compassion",  word: "Compassionate", meaning: "Move toward someone's difficulty." },
  { id: "idt_gentle",      word: "Gentle",        meaning: "Soften how you say it." },
  { id: "idt_grateful",    word: "Grateful",      meaning: "Notice what's already good." },
  { id: "idt_selfless",    word: "Selfless",      meaning: "Put someone ahead of yourself." },
  { id: "idt_wise",        word: "Wise",          meaning: "Think past today." },
  { id: "idt_calm",        word: "Calm",          meaning: "Lower the temperature." },
  { id: "idt_respectful",  word: "Respectful",    meaning: "Treat everyone as someone." },
  { id: "idt_responsible", word: "Responsible",   meaning: "Own your part of it." },
  { id: "idt_consistent",  word: "Consistent",    meaning: "Do it again today." },
  { id: "idt_intentional", word: "Purposeful",   meaning: "Know why you're doing it." },
  { id: "idt_dependable",  word: "Reliable",    meaning: "Be where you said you'd be." },
  { id: "idt_thoughtful",  word: "Thoughtful",    meaning: "Think of them before yourself." },
  { id: "idt_supportive",  word: "Supportive",    meaning: "Show up for someone's thing." },
  { id: "idt_confident",   word: "Confident",     meaning: "Speak without shrinking." },
  { id: "idt_diligent",    word: "Hardworking",      meaning: "Put the hours in today." },
  { id: "idt_teachable",   word: "Teachable",     meaning: "Take the correction." },
  { id: "idt_joyful",      word: "Joyful",        meaning: "Bring the mood, don't wait for it." },
  { id: "idt_peaceful",    word: "Peaceful",      meaning: "Refuse to escalate." },
  { id: "idt_graceful",    word: "Graceful",      meaning: "Give people room." },
  { id: "idt_empathetic",  word: "Empathetic",    meaning: "Feel it from their side." },
  { id: "idt_content",     word: "Content",       meaning: "Want what you already have." },
  { id: "idt_focused",     word: "Focused",       meaning: "One thing at a time." },
  { id: "idt_bold",        word: "Bold",          meaning: "Say it, ask it, start it." },
  { id: "idt_helpful",     word: "Helpful",       meaning: "Do the unasked thing." },
  { id: "idt_slow_anger",  word: "Slow to Anger", meaning: "Let the first reaction pass." },

  // The FAITH category of the Identity Library. Added only once each had its
  // own four content pools, its own LIVE actions and its own Speak Life line —
  // the rule is content first, then the picker entry.
  { id: "idt_trusting",    word: "Trusting",      meaning: "Stop trying to control it." },
  { id: "idt_obedient",    word: "Obedient",      meaning: "Do what you already know is right." },
  { id: "idt_prayerful",   word: "Prayerful",     meaning: "Talk to God before anyone else." },
  { id: "idt_hopeful",     word: "Hopeful",       meaning: "Look past today's evidence." },
  // The CHARACTER category. Same rule: content first, then the picker entry.
  { id: "idt_selfctrl",    word: "Self-Controlled", meaning: "Pause before the impulse." },

  // The RELATIONSHIPS category — who I am to the people closest to me.
  //
  // These are the first identities named as a ROLE rather than a trait, and the
  // display convention follows the two multi-word words already here ("Slow to
  // Anger", "Quick to Listen"): plain title case, spaces, no punctuation. The
  // Carry header uppercases them, so "Better Husband" reads BETTER HUSBAND.
  //
  // Same rule as every category before it: four full content pools, seven LIVE
  // actions and a Speak Life line before the picker entry exists.
  { id: "idt_bt_husband",  word: "Better Husband",      meaning: "Serve her before she asks." },
  { id: "idt_bt_wife",     word: "Better Wife",         meaning: "Build him up out loud." },
  { id: "idt_bt_father",   word: "Better Father",       meaning: "Be reachable today." },
  { id: "idt_bt_mother",   word: "Better Mother",       meaning: "Be warm before you are efficient." },
  { id: "idt_bt_son",      word: "Better Son",          meaning: "Call before you need something." },
  { id: "idt_bt_daughter", word: "Better Daughter",     meaning: "Honour them as they are now." },
  { id: "idt_bt_brother",  word: "Better Brother",      meaning: "Close the distance first." },
  { id: "idt_bt_sister",   word: "Better Sister",       meaning: "Show up without being asked." },
  { id: "idt_bt_friend",   word: "Better Friend",       meaning: "Follow up on what they told you." },
  { id: "idt_bt_listener", word: "Better Listener",     meaning: "Let them finish." },
  { id: "idt_bt_commun",   word: "Better Communicator", meaning: "Say the thing clearly." },
  { id: "idt_mr_forgive",  word: "More Forgiving",      meaning: "Stop rehearsing what they did." },
  { id: "idt_mr_encour",   word: "More Encouraging",    meaning: "Name what you see in them." },

  // The WORK & PURPOSE category — who I am in what I'm responsible for.
  { id: "idt_productiv", word: "Productive",          meaning: "Finish what you started." },
  { id: "idt_prepared", word: "Prepared",            meaning: "Get ready before you need to be." },
  { id: "idt_excellent", word: "Excellent",           meaning: "Do it properly, not just done." },
  { id: "idt_steward", word: "Good Steward",        meaning: "Take care of what you were given." },
  { id: "idt_servlead", word: "Servant Leader",      meaning: "Lead by doing the unseen part." },
] as const satisfies readonly IdentityOption[];

/** Every word BECOME offers. A custom identity is any string that isn't one. */
export type IdentityWord = (typeof IDENTITY_OPTIONS)[number]["word"];

export const IDENTITY_WORDS: readonly IdentityWord[] = IDENTITY_OPTIONS.map(o => o.word);

/**
 * The CTA under the wheel, in the user's own word.
 *
 * "I'll Become Patient" says what the button does, and changes as the wheel
 * moves so the choice is confirmed twice before it is committed.
 *
 * A typed identity is often a phrase — "more patient with my kids" — and
 * "I'll Become more patient with my kids" reads badly, so anything that is not
 * a single word falls back to the plain label rather than being forced into a
 * sentence it does not fit.
 */
export function becomeCta(identity: string | null | undefined): string {
  const word = (identity ?? "").trim();
  if (!word) return TODAY_COPY.become.cta;
  // "Slow to Anger" is one identity, and reads correctly, so short phrases the
  // library itself offers are allowed through.
  const known = IDENTITY_WORDS.some(w => w.toLowerCase() === word.toLowerCase());
  if (!known && /\s/.test(word)) return TODAY_COPY.become.cta;
  return `I'll Become ${word}`;
}

export const CARRY_MAX    = 160;
export const IDENTITY_MAX = 40;

/** Copy for the three restructured steps. */
export const TODAY_COPY = {
  carry: {
    // Not "what will you carry" any more: the user is not choosing here. They
    // chose who to be at BECOME, and this is what that means today.
    title:    "Carry this with you.",
    subtitle: "One truth from today's Scripture, for the whole day.",
    /** Prefixes the reference of the passage just received: "FROM PROVERBS 4:23". */
    from:     "FROM",
    cta:      "Carry this today",
  },
  become: {
    title:    "Who do you need to be today?",
    subtitle: "Not forever. Just today.",
    writeOwn: "Something else",
    writePlaceholder: "Today I need to be…",
    /** Used when the choice cannot be read back as one word — see becomeCta. */
    cta:      "That's who I'll be",
  },
  live: {
    title:    "Now make it real.",
    subtitle: "Put today's Foundation into practice.",
    label:    "TODAY'S ACTION",
    recap:    "TODAY",
    closer:   "You know what matters today.",
    cta:      "GO LIVE IT",
  },
} as const;

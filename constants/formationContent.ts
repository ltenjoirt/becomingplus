// ─────────────────────────────────────────────────────────────────────────────
// Formation — the deeper character work.
//
// Three modules, twelve lessons, built on the EXISTING lesson model in
// `constants/journeyContent.ts` (LEARN → REFLECT → APPLY → CHECK → TAKEAWAY).
// Nothing here is a new engine: progress, persistence, resume, review and the
// player all come from JourneyContext and app/journey-lesson.tsx unchanged.
// These are interactive lessons, not articles — every one asks something back.
//
// Types are imported TYPE-ONLY, so the value import in journeyContent.ts is not
// a runtime cycle.
//
// ── The rules these inherit ──────────────────────────────────────────────────
//
//   • Nothing is fixed. No lesson says a person's reactions are who they are.
//   • No diagnosis. Formation names PATTERNS — it never names a condition, and
//     never tells someone what happened to them.
//   • No positive thinking. Seeing a pattern is not the same as changing it,
//     and these lessons say so.
//   • Stewardship, not repair. The reader is not a problem being solved.
//   • Scripture verbatim and referenced; faith framing kept in its own block.
// ─────────────────────────────────────────────────────────────────────────────

import type { Lesson, Module } from "./journeyContent";

// ═════════════════════════════════════════════════════════════════════════════
// MODULE 2 — The Machine Underneath
// ═════════════════════════════════════════════════════════════════════════════

const M2_SIGNAL: Lesson = {
  id: "char_m2_l1",
  title: "The Signal",
  summary: "What sets it off, before you've decided anything.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "Something happens. A tone of voice, a message left on read, a question that lands wrong. Before you've thought anything, your body has already moved — jaw, shoulders, stomach, breath." },
    { kind: "principle", body:
      "The signal arrives before the thought. That's not weakness; it's speed." },
    { kind: "list", intro: "Signals are usually small and specific:", items: [
      "Being interrupted mid-sentence",
      "Someone going quiet when they were warm an hour ago",
      "A correction delivered in front of other people",
      "Being asked what you've been doing all day",
      "Plans changing without you",
    ]},
    { kind: "text", body:
      "Most people can name what upsets them in general — \"disrespect\", \"being ignored\" — and almost nobody can name the exact moment. General is comfortable. Specific is useful." },
    { kind: "research", body:
      "The body's stress response begins measurably before conscious appraisal finishes. By the time you have words for what happened, the physical part is already underway — which is why \"just don't react\" rarely works as advice." },
    { kind: "text", body:
      "You are not trying to stop the signal. You are trying to notice it early enough that what comes next is a choice." },
  ],
  reflect: [
    { id: "signal", question: "What is the most recent thing that set you off?",
      placeholder: "The specific moment, not the general category.",
      note: "There's no right answer here. You're only noticing." },
    { id: "body", question: "Where did you feel it first in your body?",
      placeholder: "Jaw, chest, stomach, shoulders, breath." },
  ],
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M2_REFLEX: Lesson = {
  id: "char_m2_l2",
  title: "The Reflex",
  summary: "What you do in the two seconds after.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "The reflex is what happens between the signal and your first sentence. It is fast, it is consistent, and it was learned." },
    { kind: "list", intro: "Reflexes come in a small number of shapes:", items: [
      "Explain — get the reasoning out before they finish",
      "Deflect — make it lighter, make it a joke",
      "Concede — agree quickly so it ends",
      "Escalate — meet the temperature and raise it",
      "Go flat — say nothing and feel nothing on purpose",
    ]},
    { kind: "principle", body:
      "A reflex is an old solution still running after the problem changed." },
    { kind: "example", body:
      "Explaining fast makes sense in a house where being misunderstood had consequences. It stops making sense in a conversation with someone who was only asking." },
    { kind: "text", body:
      "None of these are character flaws and none of them are permanent. They're rehearsed. Which means the rehearsal can change — slowly, and only after you can see which one is yours." },
  ],
  reflect: [
    { id: "reflex", question: "Which of those is closest to your reflex?",
      placeholder: "Or describe your own in a few words." },
    { id: "cost", question: "What has that reflex cost you recently?",
      placeholder: "Be specific, not harsh." },
  ],
  check: {
    id: "char_m2_l2_check",
    scenario: "A friend says something that lands badly. You notice your chest tighten and hear yourself starting to explain before they've finished the sentence.",
    question: "What is the most useful thing to do with that?",
    options: [
      { id: "notice", label: "Notice it, finish listening, respond after", correct: true },
      { id: "label",  label: "Decide you're a defensive person" },
      { id: "push",   label: "Push the feeling down and carry on" },
    ],
    explanation:
      "Noticing and still finishing the sentence is the whole move. Turning one moment into a verdict about who you are isn't insight, it's a harsher story — and pushing it down just means the reflex runs again next time, unexamined.",
  },
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M2_WITHDRAWAL: Lesson = {
  id: "char_m2_l3",
  title: "The Withdrawal",
  summary: "What you quietly take back.",
  minutes: 4,
  learn: [
    { kind: "text", body:
      "After the reflex comes the part almost nobody notices: something gets withdrawn. Warmth, effort, honesty, presence. Usually not announced, and usually not dramatic." },
    { kind: "list", intro: "Withdrawal is quiet by nature:", items: [
      "Replying more briefly than you would have yesterday",
      "Not mentioning the thing you were going to mention",
      "Still being in the room, but no longer really there",
      "Doing what you agreed to, without any of the goodwill",
    ]},
    { kind: "principle", body:
      "Withdrawal feels like self-protection. Held long enough, it becomes distance nobody chose." },
    { kind: "text", body:
      "The other person often doesn't know it happened. They only notice that something cooled and can't say when. That gap — you knowing and them not — is where most quiet damage lives." },
  ],
  faithBlocks: [
    { kind: "faithPerspective", body:
      "Withholding is easier to justify than anger, because it never looks like anything. It is still a decision about how much of yourself another person gets." },
  ],
  reflect: [
    { id: "withdraw", question: "What do you tend to take back when you've been hurt?",
      placeholder: "Warmth, honesty, effort, attention." },
    { id: "who", question: "Who is currently getting less of you than you'd like to admit?",
      placeholder: "Just a name is enough.",
      note: "This isn't a diagnosis, and there's no right answer. You're just noticing." },
  ],
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M2_INTERPRETATION: Lesson = {
  id: "char_m2_l4",
  title: "The Interpretation",
  summary: "The story you tell about what happened.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "By the evening it isn't a moment any more. It's a sentence: \"they don't respect me\", \"I always get this wrong\", \"nobody actually checks on me\"." },
    { kind: "principle", body:
      "The interpretation is the part you'll still be carrying next week, long after the moment is gone." },
    { kind: "text", body:
      "Interpretations feel like conclusions, but they are usually the FIRST available explanation, arrived at quickly and then not revisited. They tend to be sweeping — always, never, nobody, everyone — because sweeping is faster than accurate." },
    { kind: "example", body:
      "\"He didn't reply\" is an event. \"He doesn't care\" is an interpretation. Only one of them is something you actually observed." },
    { kind: "text", body:
      "You don't have to force a cheerful reading. You only have to notice that a reading happened, and that a second one is available." },
  ],
  reflect: [
    { id: "story", question: "What story did you tell yourself after the last thing that stung?",
      placeholder: "Write it as the sentence you actually thought." },
    { id: "second", question: "What is one other explanation that also fits the facts?",
      placeholder: "It doesn't have to be the kind one. Just a second one." },
  ],
  apply: {
    action: "Next time you catch a sweeping sentence — always, never, nobody — say the observable version out loud instead.",
    why: "Separating what happened from what it meant is most of the work, and it can be done in one sentence.",
  },
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M2_RETURN: Lesson = {
  id: "char_m2_l5",
  title: "The Return",
  summary: "How you come back — and how long it takes.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "Everyone leaves a little. The question that shapes a life is how you come back, and how long you take to do it." },
    { kind: "principle", body:
      "Maturity is rarely measured by how you react. It's measured by your recovery time." },
    { kind: "list", intro: "Returns tend to look like one of these:", items: [
      "You name it plainly and early — \"I went quiet earlier, that was me\"",
      "You wait for them to go first, and call that fairness",
      "You act normal and hope the silence closes over it",
      "You return in behaviour but never in words",
    ]},
    { kind: "text", body:
      "The third and fourth work, in the sense that the day continues. They just leave the thing unnamed, and unnamed things accumulate." },
    { kind: "research", body:
      "In close relationships, the reliable predictor of how a conflict lands is not whether rupture happened — it is whether repair followed, and how quickly. Rupture is ordinary. Repair is the variable." },
  ],
  faithBlocks: [
    { kind: "scripture",
      text: "Don't let the sun go down on your wrath.",
      reference: "Ephesians 4:26", translation: "WEB" },
    { kind: "faithPerspective", body:
      "The instruction is about timing, not intensity. It assumes anger will happen and puts a clock on the return." },
  ],
  reflect: [
    { id: "return", question: "How do you usually come back?",
      placeholder: "Honestly, not aspirationally." },
    { id: "speed", question: "What would shorten your recovery time by one day?",
      placeholder: "Something small and specific." },
  ],
  apply: {
    action: "Name one thing you went quiet about, to the person you went quiet with.",
    why: "The repair is almost always shorter than the silence it ends.",
  },
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

export const MODULE_MACHINE: Module = {
  id: "char_m2",
  areaId: "character",
  title: "The Machine Underneath",
  intro:
    "Most reactions are not decisions. They run on something older, the same way every time — until you can see the parts.",
  lessons: [M2_SIGNAL, M2_REFLEX, M2_WITHDRAWAL, M2_INTERPRETATION, M2_RETURN],
};

// ═════════════════════════════════════════════════════════════════════════════
// MODULE 3 — The Four Debts
// ═════════════════════════════════════════════════════════════════════════════

const M3_INCOME: Lesson = {
  id: "char_m3_l1",
  title: "Income",
  summary: "What you owe your future for the money you don't look at.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "The income debt is not about earning little. It's about the gap between what you handle and what you understand." },
    { kind: "list", intro: "It usually shows up as avoidance rather than crisis:", items: [
      "Not knowing the number, on purpose",
      "Statements that stay unopened",
      "Spending that answers a feeling rather than a plan",
      "Earning more and somehow keeping the same margin",
    ]},
    { kind: "principle", body:
      "Money problems are rarely arithmetic problems. They are usually attention problems." },
    { kind: "text", body:
      "This debt compounds quietly, which is what makes it different from the others: nothing announces it until a decision you wanted to make freely has to be made on someone else's terms." },
  ],
  reflect: [
    { id: "avoid", question: "What is the money question you'd rather not look at?",
      placeholder: "Naming it is the whole exercise." },
    { id: "cost_income", question: "What choice has this already cost you?",
      placeholder: "A job, a move, a no you couldn't say." },
  ],
  apply: {
    action: "Open the one thing you've been not-opening. Just look — no plan required today.",
    why: "Avoidance is the interest payment. Looking stops it accruing.",
  },
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M3_INTIMACY: Lesson = {
  id: "char_m3_l2",
  title: "Intimacy",
  summary: "What it costs to be known less than you'd like.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "The intimacy debt is the distance between how many people know you and how many people you'd want to." },
    { kind: "text", body:
      "It is not the same as loneliness. Someone can be surrounded, well-liked, in constant contact, and still owe this one — because being around people and being known by them are different currencies." },
    { kind: "list", intro: "It tends to sound like:", items: [
      "Everyone gets the summary version",
      "You are the one who asks the questions",
      "Being needed is easier than being known",
      "You'd have to explain too much context now to start",
    ]},
    { kind: "principle", body:
      "You cannot be known in general. You can only be known by someone in particular." },
    { kind: "text", body:
      "This debt is paid in specific increments — one honest sentence to one person — not in resolutions to be more open." },
  ],
  faithBlocks: [
    { kind: "faithPerspective", body:
      "Being fully known and still wanted is the thing most people are quietly testing for. It is worth noticing that this is exactly what faith claims is already true of you." },
  ],
  reflect: [
    { id: "known", question: "Who knows the unedited version of your life right now?",
      placeholder: "If the answer is nobody, that's worth writing down." },
    { id: "onething", question: "What is one true thing you've been keeping general?",
      placeholder: "You don't have to send it anywhere." },
  ],
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M3_AUTHENTICITY: Lesson = {
  id: "char_m3_l3",
  title: "Authenticity",
  summary: "The gap between what you think and what you say.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "The authenticity debt accrues every time you say a smaller version of what you meant — and it accrues fastest with the people whose opinion you care about most." },
    { kind: "list", intro: "It rarely looks like lying:", items: [
      "Agreeing out loud and disagreeing internally",
      "Softening an opinion until it means nothing",
      "Laughing at something you didn't find funny",
      "Saying yes to protect the atmosphere",
    ]},
    { kind: "principle", body:
      "Each small edit is cheap. The bill is that eventually nobody is responding to you." },
    { kind: "example", body:
      "Being told \"you're so easy-going\" by someone you've never disagreed with is not a compliment about your temperament. It's a description of what they've been allowed to see." },
    { kind: "text", body:
      "This is not an argument for saying everything. It's an argument for noticing the ratio." },
  ],
  reflect: [
    { id: "edit", question: "Where do you edit yourself the most?",
      placeholder: "A person, a room, a topic." },
    { id: "unsaid", question: "What's one thing you've been meaning to say plainly?",
      placeholder: "Write it the way you'd actually want to say it." },
  ],
  apply: {
    action: "Say one true thing today that you would normally have softened.",
    why: "The ratio only moves one sentence at a time.",
  },
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M3_BODY: Lesson = {
  id: "char_m3_l4",
  title: "Body",
  summary: "The one that keeps the account whether you look or not.",
  minutes: 4,
  learn: [
    { kind: "text", body:
      "The body debt is the least negotiable of the four, because it is the only one that keeps its own records regardless of your intentions." },
    { kind: "list", intro: "It is usually paid in small denominations:", items: [
      "Sleep borrowed from tomorrow",
      "Movement postponed until there's time",
      "Food chosen by convenience for months at a stretch",
      "The appointment you keep meaning to make",
    ]},
    { kind: "principle", body:
      "Everything else on this list is easier to pay when this one isn't overdue." },
    { kind: "text", body:
      "This isn't about a physique or a standard. It's about capacity — how much of you is available for the rest of your life. Whatever your body's current condition or limits, the question is the same: are you working with it or against it?" },
  ],
  reflect: [
    { id: "borrow", question: "What are you currently borrowing from your body?",
      placeholder: "Sleep, rest, movement, care." },
    { id: "repay", question: "What is the smallest repayment you'd actually make this week?",
      placeholder: "Small enough that you'll do it." },
  ],
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

export const MODULE_DEBTS: Module = {
  id: "char_m3",
  areaId: "character",
  title: "The Four Debts",
  intro:
    "Four accounts life quietly keeps: income, intimacy, authenticity, body. None of them send a bill until the balance decides something for you.",
  lessons: [M3_INCOME, M3_INTIMACY, M3_AUTHENTICITY, M3_BODY],
};

// ═════════════════════════════════════════════════════════════════════════════
// MODULE 4 — Identity Reconstruction
// ═════════════════════════════════════════════════════════════════════════════

const M4_UNWRITING: Lesson = {
  id: "char_m4_l1",
  title: "Unwriting",
  summary: "Finding the sentences you never agreed to.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "Some of what you believe about yourself you decided. The rest you absorbed — from a household, a season, a comment that landed at the wrong age and stayed." },
    { kind: "principle", body:
      "An inherited sentence still runs your decisions until it's read out loud." },
    { kind: "list", intro: "They tend to be short, absolute, and oddly familiar:", items: [
      "\"I'm the reliable one\"",
      "\"I'm not really a details person\"",
      "\"People leave\"",
      "\"I have to earn the room\"",
    ]},
    { kind: "text", body:
      "Unwriting is not deleting. Some of these have served you well and you'll keep them on purpose. The point is to know which ones you're choosing, and which ones are just still running." },
    { kind: "text", body:
      "This is slower work than it sounds, and it doesn't happen by deciding to believe something else. It happens by noticing the sentence in the moment it's operating." },
  ],
  reflect: [
    { id: "sentence", question: "What is one sentence about yourself you've never actually examined?",
      placeholder: "Write it in the words you'd use in your head." },
    { id: "origin_id", question: "Where do you think you picked it up?",
      placeholder: "A guess is fine.",
      note: "This isn't a diagnosis, and there's no right answer. You're just noticing." },
  ],
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M4_REFORGING: Lesson = {
  id: "char_m4_l2",
  title: "Reforging",
  summary: "Choosing what replaces it — and why that isn't enough.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "Having found a sentence you didn't choose, the temptation is to swap it for a better one and consider the job done. It doesn't work, and it's worth knowing why before you try." },
    { kind: "principle", body:
      "A new sentence you don't yet have evidence for is a wish. Evidence is what turns it into a belief." },
    { kind: "example", body:
      "Deciding \"I'm someone who follows through\" changes nothing on its own. Following through on one small thing, this week, is what makes the sentence true — and the sentence follows the evidence, not the other way round." },
    { kind: "text", body:
      "So reforging has two halves. The first is choosing the sentence you actually want to be true. The second is identifying the smallest piece of evidence you could produce for it in the next seven days." },
    { kind: "research", body:
      "Beliefs about the self shift more reliably after repeated behavior that contradicts them than after deliberate attempts to think differently. Action tends to lead; the story catches up." },
  ],
  reflect: [
    { id: "replace", question: "What would you rather be true?",
      placeholder: "One sentence, in the first person." },
    { id: "evidence", question: "What is the smallest piece of evidence you could produce this week?",
      placeholder: "Something you could genuinely finish." },
  ],
  apply: {
    action: "Do the smallest piece of evidence you just named. Once, today or tomorrow.",
    why: "One repetition doesn't prove the sentence. It proves the sentence is available to you.",
  },
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

const M4_OCCUPATION: Lesson = {
  id: "char_m4_l3",
  title: "Occupation",
  summary: "Living in it long enough that it stops being new.",
  minutes: 5,
  learn: [
    { kind: "text", body:
      "Occupation is the unglamorous part: staying in the new pattern after the insight has worn off and nobody is watching." },
    { kind: "principle", body:
      "You don't become someone by deciding once. You become them by staying after it stops being interesting." },
    { kind: "list", intro: "Occupation is mostly made of ordinary days:", items: [
      "Doing it on a day you don't feel like it",
      "Doing it when it goes unnoticed",
      "Returning to it after a week you dropped it entirely",
      "Not restarting from scratch every time you slip",
    ]},
    { kind: "text", body:
      "The most common failure here isn't collapse — it's treating a missed week as evidence the whole thing was pretend. It wasn't. It was a missed week." },
  ],
  faithBlocks: [
    { kind: "faithPerspective", body:
      "There's a difference between striving to become acceptable and living into something already true of you. Formation in Becoming+ is the second: not earning a self, but occupying one." },
  ],
  reflect: [
    { id: "drop", question: "What do you tend to drop first when a week goes badly?",
      placeholder: "The honest answer, not the tidy one." },
    { id: "reentry", question: "What would make it easier to return without starting over?",
      placeholder: "Something you could set up in advance." },
  ],
  takeaway: { prompt: "What do you want to remember from this?", placeholder: "One line is plenty." },
};

export const MODULE_RECONSTRUCTION: Module = {
  id: "char_m4",
  areaId: "character",
  title: "Identity Reconstruction",
  intro:
    "You are not starting from nothing. You are editing something already written — unwriting what you never agreed to, reforging what replaces it, and occupying it long enough to be true.",
  lessons: [M4_UNWRITING, M4_REFORGING, M4_OCCUPATION],
};

/** The Formation modules, in the order they should be worked. */
export const FORMATION_MODULES: Module[] = [
  MODULE_MACHINE, MODULE_DEBTS, MODULE_RECONSTRUCTION,
];

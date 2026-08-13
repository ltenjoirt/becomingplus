// ─────────────────────────────────────────────────────────────────────────────
// Dating Toolkit — standards, flags, boundaries, purity, reflection, checklist.
//
// The tone rules that govern every line in this file:
//
//   Wisdom without fear. Standards without entitlement. Boundaries without
//   control. Discernment without constant suspicion.
//
// Nothing here diagnoses a person, scores a relationship, or tells a user to
// end one. Concerning behaviour is described as behaviour, over time, and the
// user is always the one who decides what it means.
//
// Pure data. Logic lives in lib/datingToolkit.ts.
// ─────────────────────────────────────────────────────────────────────────────

// ═══════════════════════════════════════════════════════════════════════════
// MY STANDARDS
// ═══════════════════════════════════════════════════════════════════════════

export type StandardLevel = "preference" | "value" | "conviction" | "boundary" | "dealbreaker";

export const STANDARD_LEVELS: {
  id: StandardLevel; label: string; definition: string; example: string; color: string;
}[] = [
  {
    id: "preference", label: "Preference",
    definition: "Something I would like.",
    example: "Likes the same music",
    color: "#3B82F6",
  },
  {
    id: "value", label: "Value",
    definition: "Something deeply important to me.",
    example: "Generosity with time and money",
    color: "#2E9E7A",
  },
  {
    id: "conviction", label: "Conviction",
    definition: "Something I believe I should not compromise.",
    example: "Shared Christian faith",
    color: "#8B5CF6",
  },
  {
    id: "boundary", label: "Boundary",
    definition: "A limit governing what I will participate in or accept.",
    example: "I don't continue conversations where I'm being yelled at",
    color: "#F97316",
  },
  {
    id: "dealbreaker", label: "Dealbreaker",
    definition: "Something that would prevent me from continuing the relationship.",
    example: "Physical abuse",
    color: "#DC2626",
  },
];

/**
 * Shown when someone marks their fourth-or-later dealbreaker. Not a block — a
 * question. A list where everything is a dealbreaker isn't high standards, it's
 * an unexamined one, and it usually costs the person good relationships.
 */
export const DEALBREAKER_CAUTION =
  "You've marked several things as dealbreakers. That's yours to decide — but it's worth asking whether each one is genuinely something you couldn't continue past, or something you'd strongly prefer. Standards work better when the line is where you actually mean it.";

export const STANDARDS_INTRO =
  "Most people know what they find attractive. Far fewer have decided what they actually require, what they'd like, and the difference between the two — before feelings make it hard to think clearly.";

/**
 * The Mirror Question. Keyword → the version of the standard turned back on the
 * user. Matched by simple keyword lookup — no AI, no inference, and it falls
 * back to a plain generic prompt rather than guessing.
 */
export const MIRROR_PROMPTS: { match: string[]; prompt: string }[] = [
  { match: ["financ", "money", "budget", "debt", "saving", "spend"],
    prompt: "Am I financially responsible? Would my last three months hold up to the standard I just set?" },
  { match: ["communicat", "talk", "listen", "express"],
    prompt: "Do I communicate in a healthy way — including when I'm hurt or defensive?" },
  { match: ["faith", "god", "christian", "spiritual", "church", "pray", "bible"],
    prompt: "Am I actively developing my own faith, or mostly hoping to marry someone who has one?" },
  { match: ["disciplin", "consistent", "follow through", "reliab"],
    prompt: "Am I disciplined? Do my words and my follow-through match?" },
  { match: ["honest", "truth", "integrity", "transparen"],
    prompt: "Am I honest, including about the things that make me look bad?" },
  { match: ["kind", "gentle", "patient", "respect"],
    prompt: "Am I kind and respectful — especially when I'm frustrated or tired?" },
  { match: ["conflict", "anger", "argu", "fight", "temper"],
    prompt: "How do I handle conflict? What do I do when I'm angry?" },
  { match: ["ambit", "driven", "goal", "career", "work"],
    prompt: "Am I working toward something myself, or expecting someone else's direction to become mine?" },
  { match: ["health", "fit", "active", "exercise"],
    prompt: "Am I taking care of my own health the way I'm asking them to take care of theirs?" },
  { match: ["famil", "parent", "children", "kids"],
    prompt: "Am I the kind of person I'd want raising children alongside me?" },
  { match: ["pur", "boundar", "physical", "sexual"],
    prompt: "Am I holding the boundaries I want them to hold?" },
  { match: ["emotion", "mature", "stable", "self-aware", "aware"],
    prompt: "Am I doing the work on my own emotional health, or expecting a relationship to do it for me?" },
  { match: ["generous", "giving", "serve", "selfless"],
    prompt: "Am I generous in practice, or only in principle?" },
  { match: ["friend", "community", "social"],
    prompt: "Am I the kind of friend I want them to be? Have I invested in the people already in my life?" },
  { match: ["humbl", "apolog", "admit"],
    prompt: "Can I apologize without adding a 'but'? When did I last actually do it?" },
];

export const MIRROR_FALLBACK = "Do I live this too? If someone held me to this exact standard, how would I do?";

export const MIRROR_HEADLINE = "Become what you're looking for.";

// ═══════════════════════════════════════════════════════════════════════════
// GREEN & RED FLAGS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The four-level distinction is the most important content in this section.
 * Without it, a flags list turns an ordinary human being into a suspect.
 */
export const FLAG_LEVELS: { id: string; label: string; body: string; color: string }[] = [
  {
    id: "difference", label: "A difference", color: "#3B82F6",
    body: "They're not like you. They process out loud and you process quietly; they're messy and you're not. A difference is not a flag. Most of marriage is learning to live well with differences.",
  },
  {
    id: "concern", label: "A concern", color: "#EAB308",
    body: "Something happened once that didn't sit right. Worth noticing and worth watching — but one moment is not a character assessment. People have bad days, and new relationships make everyone slightly unlike themselves.",
  },
  {
    id: "pattern", label: "A pattern", color: "#F97316",
    body: "It's happened repeatedly, in different situations, and it doesn't change when it's named. Patterns are what you're actually looking for. A pattern is information; a single incident usually isn't.",
  },
  {
    id: "dealbreaker", label: "A dealbreaker", color: "#DC2626",
    body: "Some things don't require a pattern. Physical violence, coercion, and deliberate deception about something fundamental are decisions, not moods. You don't owe anyone a second data point on these.",
  },
];

export const GREEN_FLAGS: { title: string; body: string }[] = [
  { title: "Consistency", body: "They're the same person with you, with a waiter, and with their family. Who someone is when there's nothing to gain is who they are." },
  { title: "Words match actions", body: "What they say they'll do and what they do line up, in small things, over months." },
  { title: "They can apologize", body: "A real apology with no 'but' attached, followed by changed behaviour rather than just words." },
  { title: "Accountability", body: "There are people in their life who can tell them something they don't want to hear, and they listen." },
  { title: "Emotional safety", body: "You can say a hard thing without bracing first. Disagreement doesn't cost you the relationship for three days." },
  { title: "They respect a no", body: "Your boundary is treated as information, not as a negotiation to win or an insult to overcome." },
  { title: "Healthy friendships", body: "Long friendships that survived seasons. People who've known them a while and still choose to." },
  { title: "Honesty when it costs them", body: "They tell you the thing that makes them look worse, before you'd have found out." },
  { title: "Repair after conflict", body: "They come back. They don't wait for you to always be the one who initiates." },
  { title: "Responsible decisions", body: "How they handle money, work, and commitments when nobody is watching." },
  { title: "Faith expressed in behaviour", body: "Not a stated position. A practice you can see in how they treat people who can't do anything for them." },
  { title: "They're interested in you", body: "Real questions, and they remember the answers." },
];

export const RED_FLAGS: { title: string; body: string }[] = [
  { title: "Controlling behaviour", body: "Decisions about your time, clothes, money, or friendships gradually becoming theirs to make." },
  { title: "Isolation", body: "Distance growing between you and the people who love you — often framed as wanting more time together." },
  { title: "Boundaries treated as obstacles", body: "A no that gets renegotiated, worn down, or reframed as your lack of trust." },
  { title: "Repeated dishonesty", body: "Small untruths that keep surfacing. The size matters less than the pattern." },
  { title: "Explosive anger", body: "Anger that frightens you, damages things, or that you find yourself managing in advance." },
  { title: "Contempt", body: "Mockery, eye-rolling, and sarcasm aimed at who you are. Contempt is one of the strongest known predictors of a relationship ending badly." },
  { title: "Constant blame", body: "Nothing is ever theirs. Every conflict, every ex, every job that went wrong belongs to someone else." },
  { title: "Financial deception", body: "Debt, income, or spending that turns out to be different from what you were told." },
  { title: "Coercion", body: "Pressure, guilt, or persistence used to move you past a line you set. This is not persuasion." },
  { title: "Extreme jealousy", body: "Suspicion without cause, monitoring, or needing to know where you are at all times — sometimes presented as devotion." },
  { title: "Words contradicting behaviour", body: "The stated version and the observable version keep diverging, and naming it changes nothing." },
  { title: "You're shrinking", body: "You've become quieter, more careful, less yourself. Notice this one about YOU rather than about them." },
];

export const FLAGS_CLOSING =
  "None of this is a diagnosis, and no list can tell you what to do. What it can do is help you notice what you're already seeing, and take it seriously instead of explaining it away because you like someone. If something here describes your relationship and you feel unsafe, talk to someone you trust outside of it.";

// ═══════════════════════════════════════════════════════════════════════════
// DATING BOUNDARIES
// ═══════════════════════════════════════════════════════════════════════════

export type BoundaryCategoryId =
  | "physical" | "sexual" | "emotional" | "spiritual" | "time"
  | "communication" | "social_media" | "friendships" | "financial";

export const BOUNDARY_CATEGORIES: { id: BoundaryCategoryId; label: string; icon: string; color: string }[] = [
  { id: "physical",     label: "Physical",     icon: "hand-left",       color: "#F0427A" },
  { id: "sexual",       label: "Sexual",       icon: "shield",          color: "#8B5CF6" },
  { id: "emotional",    label: "Emotional",    icon: "heart",           color: "#EC4899" },
  { id: "spiritual",    label: "Spiritual",    icon: "book",            color: "#6366F1" },
  { id: "time",         label: "Time",         icon: "time",            color: "#0EA5A5" },
  { id: "communication",label: "Communication",icon: "chatbubbles",     color: "#3B82F6" },
  { id: "social_media", label: "Social media", icon: "phone-portrait",  color: "#F97316" },
  { id: "friendships",  label: "Friendships",  icon: "people",          color: "#22A45D" },
  { id: "financial",    label: "Financial",    icon: "wallet",          color: "#EAB308" },
];

/**
 * Four steps, in this order. The fourth is the one that makes a boundary hold —
 * a boundary without a decided response is a wish.
 */
export const BOUNDARY_STEPS = [
  { key: "boundary",  label: "What boundary do I want to establish?", placeholder: "Be specific enough that you'd know if you'd crossed it." },
  { key: "why",       label: "Why does this matter to me?",           placeholder: "Your own reason. Not one you borrowed." },
  { key: "difficult", label: "What situation could make this difficult to keep?", placeholder: "Name the actual circumstance. Late, alone, tired, after a good night." },
  { key: "plan",      label: "What will I do when that happens?",     placeholder: "A decision made now, so it isn't a decision made then." },
] as const;

export const BOUNDARIES_INTRO =
  "Decide these while it's easy. A boundary set in advance is a decision; a boundary set in the moment is a negotiation you're having with yourself at the worst possible time.";

// ═══════════════════════════════════════════════════════════════════════════
// PURITY PLAN
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Forward-looking by design. This feature has to work identically for someone
 * who has never had sex, someone who has, and someone changing course — so it
 * never asks about history, never categorizes anyone, and asks only one
 * question: what do you want to choose from here?
 */
export const PURITY_INTRO =
  "This is about what you want to choose from here. Not a record of your past, not a category you're being sorted into — a plan you're making on purpose, for your own reasons.";

export const PURITY_STEPS = [
  { key: "conviction",   label: "My conviction",              prompt: "What do I believe about physical intimacy before marriage?", placeholder: "In your own words." },
  { key: "why",          label: "Why I believe this",         prompt: "Why is this mine, rather than something I inherited?",       placeholder: "The reason that would still hold at 1am." },
  { key: "boundaries",   label: "My physical boundaries",     prompt: "Specifically, where is the line I'm choosing?",              placeholder: "Specific enough to be actionable." },
  { key: "avoid",        label: "Situations I should avoid",  prompt: "What circumstances make this much harder to keep?",          placeholder: "Places, times, states of mind." },
  { key: "communicate",  label: "How I'll communicate this",  prompt: "How and when will I say this to someone I'm dating?",        placeholder: "Early, sober, and unhurried beats in the moment." },
  { key: "accountable",  label: "Who can keep me accountable",prompt: "Who can ask me how this is going and get a truthful answer?", placeholder: "A real person who'll actually ask." },
] as const;

export const PURITY_GRACE_NOTE =
  "Wherever you're starting from, you're starting from today. A plan made now is not undone by anything before it.";

// ═══════════════════════════════════════════════════════════════════════════
// AFTER-DATE REFLECTION
// ═══════════════════════════════════════════════════════════════════════════

export const REFLECTION_OPENING = "How did you feel after spending time with this person?";

/**
 * Every prompt is about the USER — what they felt, noticed, and decided. None
 * of them build a file on another person. All optional.
 */
export const REFLECTION_PROMPTS = [
  { key: "myself",     label: "Did I feel comfortable being myself?" },
  { key: "respected",  label: "Did I feel respected?" },
  { key: "interested", label: "Did they seem genuinely interested in knowing me?" },
  { key: "consistent", label: "Did their words and behaviour match?" },
  { key: "boundaries", label: "Did they respect my boundaries?" },
  { key: "learned_them", label: "What did I learn about them?" },
  { key: "learned_me", label: "What did I learn about myself?" },
  { key: "next_time",  label: "Anything I want to pay attention to next time?" },
] as const;

export const REFLECTION_FEELINGS = [
  "At ease", "Encouraged", "Curious", "Unsure", "Tired", "On edge", "Quieter than usual",
] as const;

export const REFLECTION_PRIVACY_NOTE =
  "This is for you. It stays on your account and is never shared with anyone. Keep it about what you noticed and decided rather than a file on another person.";

export const NO_SCORE_NOTE =
  "There's no score here on purpose. People aren't percentages, and a number would only make it easier to ignore what you actually noticed.";

// ═══════════════════════════════════════════════════════════════════════════
// BEFORE WE GET SERIOUS
// ═══════════════════════════════════════════════════════════════════════════

export type ChecklistTopicId =
  | "faith" | "marriage" | "children" | "money" | "debt" | "career" | "family"
  | "purity" | "intimacy" | "communication" | "conflict" | "lifestyle"
  | "boundaries" | "health" | "roles" | "goals";

export const CHECKLIST_TOPICS: {
  id: ChecklistTopicId; label: string; blurb: string; icon: string;
}[] = [
  { id: "faith",         label: "Faith",                blurb: "Not the label — what it looks like in an actual week.",           icon: "book" },
  { id: "marriage",      label: "Marriage expectations",blurb: "What each of you thinks marriage IS.",                            icon: "infinite" },
  { id: "children",      label: "Children",             blurb: "Whether, how many, when, and how you'd raise them.",              icon: "happy" },
  { id: "money",         label: "Money",                blurb: "Earning, spending, saving, giving, and who decides.",             icon: "wallet" },
  { id: "debt",          label: "Debt",                 blurb: "Real numbers, both directions, and a plan.",                      icon: "card" },
  { id: "career",        label: "Career",               blurb: "Ambition, hours, and whose move comes first.",                    icon: "briefcase" },
  { id: "family",        label: "Family",               blurb: "Involvement, boundaries, holidays, and who says the hard thing.", icon: "home" },
  { id: "purity",        label: "Purity",               blurb: "Convictions and pace, agreed before the moment.",                 icon: "shield" },
  { id: "intimacy",      label: "Sex & intimacy",       blurb: "Expectations, and whether you can discuss it at all.",            icon: "heart" },
  { id: "communication", label: "Communication",        blurb: "How you'll tell each other hard things.",                         icon: "chatbubbles" },
  { id: "conflict",      label: "Conflict",             blurb: "How you fight, and what's off the table.",                        icon: "flash" },
  { id: "lifestyle",     label: "Lifestyle",            blurb: "Pace, where you live, how you rest.",                             icon: "sunny" },
  { id: "boundaries",    label: "Boundaries",           blurb: "Friendships, phones, time, and privacy.",                         icon: "hand-left" },
  { id: "health",        label: "Health",               blurb: "Physical and emotional, including what you'd rather not raise.",  icon: "fitness" },
  { id: "roles",         label: "Roles & responsibilities", blurb: "Who does what at home, decided rather than assumed.",         icon: "swap-horizontal" },
  { id: "goals",         label: "Long-term goals",      blurb: "What you each want to be true in ten years.",                     icon: "flag" },
];

export const CHECKLIST_INTRO =
  "The goal is not to agree on everything. It's to not enter a serious commitment while avoiding conversations that matter. Mark a topic once you've genuinely talked about it — not once you've assumed it.";

export const CHECKLIST_COMPLETE_NOTE =
  "You've talked through all of them. That doesn't mean you agree on everything, and it isn't a verdict on the relationship — it means you're deciding with your eyes open.";

// ═══════════════════════════════════════════════════════════════════════════
// TOOLKIT HOME
// ═══════════════════════════════════════════════════════════════════════════

export const TOOLKIT_TITLE   = "Dating Toolkit";
export const TOOLKIT_TAGLINE = "Ask better questions. Make wiser decisions.";

/** KNOW YOURSELF → KNOW YOUR STANDARDS → ASK → LISTEN → OBSERVE → REFLECT */
export const TOOLKIT_PHILOSOPHY = [
  "Know yourself", "Know your standards", "Ask", "Listen", "Observe", "Reflect",
] as const;

export const TOOLKIT_PACE_NOTE =
  "These aren't a checklist to run through on a second date. They're conversations that arrive naturally as a relationship deepens — the point is to have them before commitment, not to interview someone.";

export const TOOLKIT_SECTIONS: {
  id: string; label: string; blurb: string; icon: string; color: string; route: string;
}[] = [
  { id: "questions",  label: "Questions Worth Asking", blurb: "92 questions, staged for where you actually are.", icon: "help-circle", color: "#3B82F6", route: "/dating-questions" },
  { id: "nonNegotiables", label: "My Non-Negotiables",  blurb: "Decide what truly matters before emotions do.", icon: "lock-closed", color: "#DC2626", route: "/non-negotiables" },
  { id: "standards",  label: "My Standards",           blurb: "Preference, value, conviction, boundary, dealbreaker.", icon: "list",        color: "#2E9E7A", route: "/my-standards" },
  { id: "flags",      label: "Green & Red Flags",      blurb: "Difference, concern, pattern, dealbreaker.",       icon: "flag",        color: "#F97316", route: "/dating-flags" },
  { id: "boundaries", label: "Dating Boundaries",      blurb: "Decided in advance, not in the moment.",           icon: "hand-left",   color: "#EAB308", route: "/dating-boundaries" },
  { id: "purity",     label: "Purity Plan",            blurb: "What you want to choose from here.",              icon: "shield",      color: "#8B5CF6", route: "/purity-plan" },
  { id: "reflection", label: "After-Date Reflection",  blurb: "Private, optional, and never a score.",            icon: "moon",        color: "#6366F1", route: "/after-date-reflection" },
  { id: "serious",    label: "Before We Get Serious",  blurb: "16 conversations to have before commitment.",      icon: "checkmark-circle", color: "#E0417A", route: "/before-we-get-serious" },
];

/**
 * Turns the toolkit back toward the user (§17). Chosen by which standards the
 * user has actually written — no AI, a keyword lookup.
 */
export const GROWTH_NUDGES: { match: string[]; nudge: string }[] = [
  { match: ["communicat", "listen"], nudge: "You said healthy communication matters. Practice listening this week without preparing your reply." },
  { match: ["financ", "money", "budget", "debt"], nudge: "You called financial responsibility important. Look at your own last month before you ask anyone about theirs." },
  { match: ["faith", "god", "spiritual", "church"], nudge: "You want someone with real faith. What does yours look like this week when nobody's watching?" },
  { match: ["disciplin", "consistent"], nudge: "You value discipline. Pick one thing you said you'd do and finish it before Sunday." },
  { match: ["honest", "integrity"], nudge: "You value honesty. Is there something true you've been avoiding telling someone?" },
  { match: ["conflict", "anger", "patien"], nudge: "You want someone who handles conflict well. Notice how you respond the next time you're criticized." },
  { match: ["health", "fit"], nudge: "You value health. Do one thing for your own this week." },
  { match: ["generous", "giving", "serve"], nudge: "You value generosity. Give something away this week that costs you a little." },
];

export const GROWTH_NUDGE_HEADLINE = "Dating isn't only about finding the right person.";
export const GROWTH_NUDGE_SUB      = "It's also about becoming the right kind of person.";

export const STANDARD_MAX      = 140;
export const BOUNDARY_MAX      = 400;
export const PURITY_FIELD_MAX  = 800;
export const REFLECTION_MAX    = 2000;

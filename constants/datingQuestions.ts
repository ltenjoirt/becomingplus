// ─────────────────────────────────────────────────────────────────────────────
// Dating Toolkit — Questions Worth Asking.
//
// A library of questions a person can actually say out loud, staged so they
// arrive when the relationship can carry them. The rules that govern every
// entry here:
//
//   1. It has to sound like a person talking. If it reads like an intake form,
//      it's the wrong question.
//   2. Stage 1 questions carry no "pay attention to" list. Watching a stranger
//      for warning signs over coffee is the paranoia this feature is meant to
//      prevent — those lists appear once a relationship is actually meaningful.
//   3. Every question that asks something of another person has an
//      `askYourselfFirst`. No exceptions. You don't get to require what you
//      won't examine in yourself.
//   4. `payAttentionTo` describes BEHAVIOUR PATTERNS, never people. Nothing
//      here diagnoses anyone, and no single answer is a verdict.
//
// Pure data. Logic lives in lib/datingToolkit.ts. The structure is built for
// hundreds more: add an entry, and browse-by-stage, browse-by-topic, search,
// and saving all pick it up with no other change.
// ─────────────────────────────────────────────────────────────────────────────

export type DatingStage =
  | "getting_to_know"       // early, light, genuinely conversational
  | "intentional"           // it's becoming something
  | "before_serious"        // before exclusivity/commitment deepens
  | "considering_marriage"; // before engagement

export type StageMeta = {
  id:    DatingStage;
  label: string;
  short: string;
  blurb: string;
  icon:  string;
  color: string;
};

export const DATING_STAGES: StageMeta[] = [
  {
    id: "getting_to_know", label: "Getting to Know Someone", short: "Getting to know",
    blurb: "Light, real, and easy to ask over dinner. You're finding out who someone is, not evaluating them.",
    icon: "cafe", color: "#3B82F6",
  },
  {
    id: "intentional", label: "Dating Intentionally", short: "Intentional",
    blurb: "It's becoming something. These questions go under the surface without forcing anything.",
    icon: "compass", color: "#2E9E7A",
  },
  {
    id: "before_serious", label: "Before Getting Serious", short: "Before serious",
    blurb: "The conversations most people skip and later wish they hadn't. Ask them before commitment deepens, not after.",
    icon: "shield-checkmark", color: "#F97316",
  },
  {
    id: "considering_marriage", label: "Considering Marriage", short: "Considering marriage",
    blurb: "Assumptions surface here or they surface in year three. Better here.",
    icon: "infinite", color: "#8B5CF6",
  },
];

export type QuestionTopic =
  | "faith" | "character" | "communication" | "conflict" | "money" | "family"
  | "children" | "career" | "lifestyle" | "boundaries" | "purity" | "intimacy"
  | "friendships" | "social_media" | "past_relationships" | "habits" | "health"
  | "future_goals" | "marriage_expectations";

export const QUESTION_TOPICS: { id: QuestionTopic; label: string; icon: string }[] = [
  { id: "faith",                label: "Faith",                icon: "book" },
  { id: "character",            label: "Character",            icon: "ribbon" },
  { id: "communication",        label: "Communication",        icon: "chatbubbles" },
  { id: "conflict",             label: "Conflict",             icon: "flash" },
  { id: "money",                label: "Money",                icon: "wallet" },
  { id: "family",               label: "Family",               icon: "home" },
  { id: "children",             label: "Children",             icon: "happy" },
  { id: "career",               label: "Career",               icon: "briefcase" },
  { id: "lifestyle",            label: "Lifestyle",            icon: "sunny" },
  { id: "boundaries",           label: "Boundaries",           icon: "hand-left" },
  { id: "purity",               label: "Purity",               icon: "shield" },
  { id: "intimacy",             label: "Sex & Intimacy",       icon: "heart" },
  { id: "friendships",          label: "Friendships",          icon: "people" },
  { id: "social_media",         label: "Social Media",         icon: "phone-portrait" },
  { id: "past_relationships",   label: "Past Relationships",   icon: "time" },
  { id: "habits",               label: "Habits",               icon: "repeat" },
  { id: "health",               label: "Health",               icon: "fitness" },
  { id: "future_goals",         label: "Future Goals",         icon: "flag" },
  { id: "marriage_expectations",label: "Marriage Expectations",icon: "infinite" },
];

export type DatingQuestion = {
  id:       string;
  stage:    DatingStage;
  topics:   QuestionTopic[];
  question: string;
  /** Why it's worth asking — never why you should be suspicious. */
  whyThisMatters:   string;
  /** The same issue, turned around. Required on every question. */
  askYourselfFirst: string;
  /** Healthy indicators. Omitted on early questions by design. */
  listenFor?:      string[];
  /** Patterns worth noticing over time. Never present on stage 1. */
  payAttentionTo?: string[];
};

export const DATING_QUESTIONS: DatingQuestion[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 1 — GETTING TO KNOW SOMEONE
  // Conversational. No watch-lists: you're meeting a person, not screening one.
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "g_good_life", stage: "getting_to_know", topics: ["future_goals", "character"],
    question: "What does a good life look like to you?",
    whyThisMatters: "It's an open door rather than a test, and people answer it with what they actually value — not what they think you want to hear.",
    askYourselfFirst: "If someone asked me tonight, could I describe the life I'm actually building — or only the one I'd like to have?",
  },
  {
    id: "g_working_toward", stage: "getting_to_know", topics: ["future_goals", "career"],
    question: "What are you working toward right now?",
    whyThisMatters: "Direction says more than achievement. Someone moving slowly in a direction they chose tells you more than someone impressive and drifting.",
    askYourselfFirst: "What am I actually working toward right now, and could I name it in one sentence?",
  },
  {
    id: "g_passionate", stage: "getting_to_know", topics: ["lifestyle", "character"],
    question: "What are you passionate about?",
    whyThisMatters: "You learn what lights someone up, and you learn how they talk about the things they love.",
    askYourselfFirst: "What do I light up about? When did I last give it real time?",
  },
  {
    id: "g_family", stage: "getting_to_know", topics: ["family"],
    question: "What does your relationship with your family look like?",
    whyThisMatters: "Family is the first place anyone learned how closeness, conflict, and repair work. It's context, not a verdict.",
    askYourselfFirst: "How would I honestly describe my own family relationships right now?",
  },
  {
    id: "g_faith_everyday", stage: "getting_to_know", topics: ["faith"],
    question: "What role does faith play in your everyday life?",
    whyThisMatters: "'Everyday' is the useful word. It moves the question from label to practice without making it an examination.",
    askYourselfFirst: "What role does faith play in MY everyday life — not on my best week, but on an ordinary one?",
  },
  {
    id: "g_weekend", stage: "getting_to_know", topics: ["lifestyle"],
    question: "What does your ideal weekend look like?",
    whyThisMatters: "Sounds like small talk. It isn't — it's how someone spends unstructured time, which is most of a shared life.",
    askYourselfFirst: "What does mine look like, and is that how my weekends actually go?",
  },
  {
    id: "g_improving", stage: "getting_to_know", topics: ["character", "habits"],
    question: "What are you trying to improve about yourself right now?",
    whyThisMatters: "Someone who can name something without either self-flagellating or deflecting is showing you real self-awareness.",
    askYourselfFirst: "What am I working on in myself — and am I actually working on it, or just aware of it?",
  },
  {
    id: "g_closest", stage: "getting_to_know", topics: ["friendships"],
    question: "Who are the people you're closest to?",
    whyThisMatters: "Long friendships and family ties that survived seasons say something no first impression can.",
    askYourselfFirst: "Who am I genuinely close to, and when did I last invest in those friendships?",
  },
  {
    id: "g_success", stage: "getting_to_know", topics: ["career", "character"],
    question: "What does success mean to you?",
    whyThisMatters: "Two people can both want 'success' and mean completely different lives.",
    askYourselfFirst: "What does success mean to me — and whose definition is that?",
  },
  {
    id: "g_rest", stage: "getting_to_know", topics: ["lifestyle", "health"],
    question: "How do you rest?",
    whyThisMatters: "How someone recovers shapes what daily life together would actually feel like.",
    askYourselfFirst: "Do I actually rest, or do I just stop?",
  },
  {
    id: "g_grew_up", stage: "getting_to_know", topics: ["family"],
    question: "Where did you grow up, and what was that like?",
    whyThisMatters: "The second half of the question is the real one, and it lets someone share as much as they're ready to.",
    askYourselfFirst: "What shaped me most about where I grew up — for better and for worse?",
  },
  {
    id: "g_admire", stage: "getting_to_know", topics: ["character"],
    question: "Who do you admire, and why?",
    whyThisMatters: "People describe the character they're reaching for when they describe who they look up to.",
    askYourselfFirst: "Who do I admire — and am I becoming any more like them?",
  },
  {
    id: "g_free_day", stage: "getting_to_know", topics: ["lifestyle"],
    question: "If a day opened up with nothing in it, what would you do?",
    whyThisMatters: "Unclaimed time reveals what someone actually wants, rather than what they've scheduled.",
    askYourselfFirst: "What would I do — and what does it say that I'd choose that?",
  },
  {
    id: "g_learning", stage: "getting_to_know", topics: ["habits", "character"],
    question: "What have you been learning about lately?",
    whyThisMatters: "Curiosity is one of the few traits that keeps a long relationship from going flat.",
    askYourselfFirst: "What have I learned recently that I chose to learn?",
  },
  {
    id: "g_five_years", stage: "getting_to_know", topics: ["future_goals"],
    question: "What do you hope is different about your life in five years?",
    whyThisMatters: "Softer than 'where do you see yourself', and it surfaces hopes rather than a résumé.",
    askYourselfFirst: "What do I hope is different — and what am I doing this month about it?",
  },
  {
    id: "g_community", stage: "getting_to_know", topics: ["faith", "friendships"],
    question: "Are you part of a church or community you'd call home?",
    whyThisMatters: "Belonging somewhere shows how someone handles commitment when nothing forces them to stay.",
    askYourselfFirst: "Am I actually part of a community, or just near one?",
  },
  {
    id: "g_proud", stage: "getting_to_know", topics: ["character"],
    question: "What's something you've done that you're proud of?",
    whyThisMatters: "Pride is revealing. Some people name a title, some name a hard thing they finished quietly.",
    askYourselfFirst: "What am I proud of — and is it something I did, or something I was given?",
  },
  {
    id: "g_energy", stage: "getting_to_know", topics: ["lifestyle", "health"],
    question: "What gives you energy, and what drains it?",
    whyThisMatters: "It's practical. Knowing this about someone is most of knowing how to love them well day to day.",
    askYourselfFirst: "Do I know my own answer well enough to tell someone?",
  },
  {
    id: "g_traditions", stage: "getting_to_know", topics: ["family", "lifestyle"],
    question: "Are there traditions from your family you'd want to keep?",
    whyThisMatters: "Easy and warm, and it quietly opens what someone imagines a home feeling like.",
    askYourselfFirst: "Which traditions would I want to carry forward, and which would I want to leave?",
  },
  {
    id: "g_hard_season", stage: "getting_to_know", topics: ["character"],
    question: "What's something you've been through that changed you?",
    whyThisMatters: "Ask it once there's some trust. How someone tells a hard story shows how they've made sense of it.",
    askYourselfFirst: "What changed me most — and have I actually processed it, or just moved past it?",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 2 — DATING INTENTIONALLY
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "i_looking_for", stage: "intentional", topics: ["marriage_expectations", "future_goals"],
    question: "What are you ultimately looking for in dating?",
    whyThisMatters: "Two people can enjoy each other for months while wanting completely different outcomes. Asking early is a kindness to you both.",
    askYourselfFirst: "What am I actually looking for — and have I said it plainly, or hinted and hoped?",
    listenFor: ["A direct answer", "Comfort with the question", "Consistency with how they've been acting"],
    payAttentionTo: ["Deflection every time it comes up", "An answer that changes depending on the week", "Pressure to skip the question entirely"],
  },
  {
    id: "i_marriage_means", stage: "intentional", topics: ["marriage_expectations", "faith"],
    question: "What does marriage mean to you?",
    whyThisMatters: "Covenant, contract, milestone, or something they've never examined — the answer shapes everything downstream.",
    askYourselfFirst: "What do I believe marriage IS? Could I explain it without borrowing someone else's words?",
    listenFor: ["A considered answer", "Willingness to say what they don't know yet", "A view of permanence they can articulate"],
    payAttentionTo: ["Marriage described only as a step to take", "Contempt toward the idea of commitment", "An answer built entirely on avoiding their parents' marriage"],
  },
  {
    id: "i_disagreement", stage: "intentional", topics: ["conflict", "communication"],
    question: "How do you normally handle disagreement?",
    whyThisMatters: "Conflict is unavoidable. How someone responds to disagreement tells you more than whether you currently agree on much.",
    askYourselfFirst: "When I feel criticized or misunderstood, how do I actually respond — not how do I wish I responded?",
    listenFor: ["Willingness to stay in the conversation", "Ability to admit fault", "Wanting to repair afterward"],
    payAttentionTo: ["Refusing responsibility as a pattern", "Contempt or mockery during disagreement", "Long punishing silences", "Explosive anger"],
  },
  {
    id: "i_conflict_home", stage: "intentional", topics: ["conflict", "family"],
    question: "What did conflict look like in your home growing up?",
    whyThisMatters: "Most people default to what they saw — either repeating it or reacting against it. Naming it is how anyone changes it.",
    askYourselfFirst: "What did I learn about conflict at home, and which parts am I still doing?",
    listenFor: ["Self-awareness about what they absorbed", "Distinguishing what happened from who they are now", "Effort to do it differently"],
    payAttentionTo: ["Treating harmful patterns as normal", "No awareness that it affected them at all"],
  },
  {
    id: "i_stress", stage: "intentional", topics: ["character", "health"],
    question: "How do you handle stress?",
    whyThisMatters: "You will see each other under pressure eventually. Better to know the shape of it in advance.",
    askYourselfFirst: "What do I do under real pressure — and who bears the cost of it?",
    listenFor: ["Honest self-knowledge", "Coping that doesn't require someone else to absorb it", "Asking for help as an option"],
    payAttentionTo: ["Stress consistently landing on other people", "Substances as the primary release", "Denying that stress affects them at all"],
  },
  {
    id: "i_forgiveness", stage: "intentional", topics: ["character", "conflict", "faith"],
    question: "What does forgiveness look like to you?",
    whyThisMatters: "Every long relationship requires it repeatedly. Someone who can't forgive, or who forgives by pretending nothing happened, will struggle either way.",
    askYourselfFirst: "Who am I still holding something against? What would forgiving actually cost me?",
    listenFor: ["Forgiveness described as a process, not a switch", "Distinguishing forgiving from ignoring", "Evidence they've done it"],
    payAttentionTo: ["Keeping a running ledger of others' failures", "Forgiveness meaning the subject is banned"],
  },
  {
    id: "i_spending_saving", stage: "intentional", topics: ["money"],
    question: "How do you think about spending and saving?",
    whyThisMatters: "Money is one of the most common sources of marital conflict, and almost nobody discusses it before it's already an issue.",
    askYourselfFirst: "How do I handle money? Do I budget? Am I carrying debt? Are my habits consistent with what I'd expect from someone else?",
    listenFor: ["Willingness to talk about it at all", "Awareness of their own patterns", "A view of money as a tool, not an identity"],
    payAttentionTo: ["Defensiveness at the topic itself", "Spending they hide or minimize", "Debt they won't look at"],
  },
  {
    id: "i_faith_marriage", stage: "intentional", topics: ["faith", "marriage_expectations"],
    question: "What role should faith have in a marriage?",
    whyThisMatters: "Shared faith and shared practice of faith are different things. This question finds the gap while it's still easy to talk about.",
    askYourselfFirst: "What role do I want faith to have — and does my current practice match that?",
    listenFor: ["A practiced faith rather than an inherited label", "Room for you to differ in expression", "Honesty about where they are"],
    payAttentionTo: ["Faith described only as rules for a partner", "Using faith to win arguments"],
  },
  {
    id: "i_church_community", stage: "intentional", topics: ["faith", "friendships"],
    question: "How important is church or community to you?",
    whyThisMatters: "This becomes a weekly, practical question in a shared life long before it's a theological one.",
    askYourselfFirst: "How important is it to me in practice — measured by my calendar, not my opinion?",
    listenFor: ["Real involvement rather than intention", "Relationships there, not just attendance"],
    payAttentionTo: ["A pattern of leaving every community after conflict"],
  },
  {
    id: "i_children_thoughts", stage: "intentional", topics: ["children", "family"],
    question: "What are your thoughts about children?",
    whyThisMatters: "One of the few genuine incompatibilities that no amount of love resolves. Ask before you're deeply attached, not after.",
    askYourselfFirst: "What do I actually want here — and am I sure, or am I staying vague to keep options open?",
    listenFor: ["A clear answer, including a clear 'I don't know yet'", "Consistency over time"],
    payAttentionTo: ["An answer that shifts to match what you want", "Assuming you'll change your mind"],
  },
  {
    id: "i_past_learned", stage: "intentional", topics: ["past_relationships", "character"],
    question: "What are some things you've learned from previous relationships?",
    whyThisMatters: "Note the framing: what they LEARNED, not what happened. You're listening for growth, not collecting history.",
    askYourselfFirst: "What have I learned — and what do I keep repeating despite knowing better?",
    listenFor: ["Ownership of their own part", "Growth they can point to", "Speaking about an ex without cruelty"],
    payAttentionTo: ["Every past relationship failing entirely because of the other person", "Contempt when describing an ex", "No lesson learned from any of it"],
  },
  {
    id: "i_apology", stage: "intentional", topics: ["character", "conflict"],
    question: "When was the last time you apologized to someone?",
    whyThisMatters: "The ability to apologize without qualifying it is one of the strongest predictors of whether a relationship can repair itself.",
    askYourselfFirst: "When did I last apologize without adding a 'but'?",
    listenFor: ["A real example", "An apology without a defense attached", "Repair attempted, not just words"],
    payAttentionTo: ["Apologies that are mostly explanation", "Never being wrong in any story they tell"],
  },
  {
    id: "i_forming_opinions", stage: "intentional", topics: ["character", "communication"],
    question: "What's something you've changed your mind about?",
    whyThisMatters: "Someone who can't name anything has either stopped examining their beliefs or can't admit having been wrong.",
    askYourselfFirst: "What have I changed my mind about, and what changed it?",
    listenFor: ["A real example with reasoning", "Comfort with having been wrong"],
    payAttentionTo: ["Treating any change of mind as weakness"],
  },
  {
    id: "i_friend_view", stage: "intentional", topics: ["friendships", "character"],
    question: "How would your closest friends describe you?",
    whyThisMatters: "It shows self-perception, and whether they have people close enough to have an opinion.",
    askYourselfFirst: "How would mine describe me? Would I like the answer?",
    listenFor: ["Self-awareness including the unflattering parts", "Friends who've known them a long time"],
    payAttentionTo: ["No close friendships at all", "Friendships that all ended badly"],
  },
  {
    id: "i_alone_time", stage: "intentional", topics: ["lifestyle", "boundaries"],
    question: "How much time alone do you need?",
    whyThisMatters: "Mismatched needs here cause quiet resentment for years when nobody names them up front.",
    askYourselfFirst: "How much do I need — and can I say so without apologizing for it?",
    listenFor: ["Knowing their own answer", "Treating your answer as legitimate too"],
    payAttentionTo: ["Reading a need for space as rejection"],
  },
  {
    id: "i_hard_week", stage: "intentional", topics: ["communication", "health"],
    question: "When you're having a hard week, what actually helps?",
    whyThisMatters: "Practical, kind, and it tells you how to show up — plus whether they'll let anyone show up at all.",
    askYourselfFirst: "Do I know what helps me? Do I let people do it?",
    listenFor: ["A concrete answer", "Willingness to be helped"],
    payAttentionTo: ["Total self-isolation under stress as a fixed rule"],
  },
  {
    id: "i_work_life", stage: "intentional", topics: ["career", "lifestyle"],
    question: "How do you think about work and the rest of your life?",
    whyThisMatters: "Ambition isn't a problem. An unexamined relationship with work is.",
    askYourselfFirst: "Where does work sit in my life right now, and is that where I want it?",
    listenFor: ["Awareness of trade-offs they're making", "Something outside work that matters to them"],
    payAttentionTo: ["Identity resting entirely on work", "No boundary anyone has ever held"],
  },
  {
    id: "i_being_known", stage: "intentional", topics: ["communication", "character"],
    question: "What makes you feel known by someone?",
    whyThisMatters: "It's more useful than a love-language quiz because it's in their own words.",
    askYourselfFirst: "What makes ME feel known — and have I ever told anyone plainly?",
    listenFor: ["A specific answer", "Something you could actually do"],
  },
  {
    id: "i_health", stage: "intentional", topics: ["health", "habits"],
    question: "How do you take care of yourself physically?",
    whyThisMatters: "Not about appearance. How someone treats their body is usually consistent with how they treat commitments generally.",
    askYourselfFirst: "How am I actually caring for my own health right now?",
    listenFor: ["Honesty about where they are", "Care rather than punishment"],
  },
  {
    id: "i_drinking", stage: "intentional", topics: ["habits", "lifestyle"],
    question: "What's your relationship with alcohol, or anything like it?",
    whyThisMatters: "Ask it plainly and early enough that the answer isn't complicated by attachment.",
    askYourselfFirst: "What's my own honest relationship with it — including anything I'd rather not examine?",
    listenFor: ["A straightforward answer", "Awareness of their own limits"],
    payAttentionTo: ["Defensiveness at the question", "Minimizing an amount that others have raised", "Needing it to handle stress or socialize"],
  },
  {
    id: "i_phone", stage: "intentional", topics: ["habits", "social_media"],
    question: "How much does your phone run your day?",
    whyThisMatters: "Attention is what you actually give another person. It's worth asking how much of it is available.",
    askYourselfFirst: "How much does mine run mine? What would someone with me all evening say?",
    listenFor: ["Honest self-assessment", "Times they deliberately put it down"],
  },
  {
    id: "i_generosity", stage: "intentional", topics: ["money", "character", "faith"],
    question: "How do you think about giving?",
    whyThisMatters: "Generosity is a habit, not a windfall event. It shows how someone holds what they have.",
    askYourselfFirst: "Am I generous in practice, or only in principle?",
    listenFor: ["Giving as a practice", "Giving that costs something"],
  },
  {
    id: "i_hard_truth", stage: "intentional", topics: ["communication", "character"],
    question: "How do you want someone to tell you something hard?",
    whyThisMatters: "This is a question you'll use for years. It also shows whether they want to be told at all.",
    askYourselfFirst: "How do I want to be told — and how do I usually react when someone does?",
    listenFor: ["Wanting to be told directly", "A workable answer you can actually follow"],
    payAttentionTo: ["Any framing where honest feedback is disloyalty"],
  },
  {
    id: "i_ten_years", stage: "intentional", topics: ["future_goals", "marriage_expectations"],
    question: "What do you want your life to look like in ten years?",
    whyThisMatters: "Where compatibility becomes concrete — city, pace, work, family, faith — rather than a feeling.",
    askYourselfFirst: "What do I want mine to look like? Am I willing to say it out loud even if it doesn't match theirs?",
    listenFor: ["A picture specific enough to compare with yours", "Room for another person in it"],
    payAttentionTo: ["A future with no space for a partner in it at all"],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 3 — BEFORE GETTING SERIOUS
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "s_dating_boundaries", stage: "before_serious", topics: ["boundaries", "purity"],
    question: "What boundaries do you think are important while dating?",
    whyThisMatters: "Boundaries decided together in advance hold. Boundaries negotiated in the moment usually don't.",
    askYourselfFirst: "What are MY boundaries — and have I written them down before I'm in a situation that tests them?",
    listenFor: ["Having thought about it before you asked", "Boundaries they hold for their own reasons", "Respecting yours without needing to agree"],
    payAttentionTo: ["Treating your boundaries as a challenge", "Boundaries that only ever apply to you", "Pressure framed as closeness"],
  },
  {
    id: "s_purity_means", stage: "before_serious", topics: ["purity", "faith", "intimacy"],
    question: "What does sexual purity mean to you?",
    whyThisMatters: "People use the same word for very different convictions. Assuming you agree is how couples end up in painful conversations later.",
    askYourselfFirst: "What do I actually believe, why do I believe it, and what am I choosing from here?",
    listenFor: ["A conviction they can explain", "Their own reasons, not borrowed ones", "Grace toward their own past and yours"],
    payAttentionTo: ["Convictions stated but never practiced", "Shame used as a tool", "A standard applied to you and not to them"],
  },
  {
    id: "s_pornography", stage: "before_serious", topics: ["purity", "habits", "intimacy"],
    question: "How do you think about pornography?",
    whyThisMatters: "Common enough that avoiding the subject is a decision in itself. Asking directly, without contempt, is the only way it gets discussed honestly.",
    askYourselfFirst: "Where do I actually stand — in belief and in behaviour? Would I want to be asked this the way I'm asking it?",
    listenFor: ["Honesty over performance", "Awareness of how it affects intimacy", "Steps they've actually taken, not intentions"],
    payAttentionTo: ["Dishonesty that surfaces later", "Treating the question as an insult", "Struggle presented as fully resolved with nothing behind it"],
  },
  {
    id: "s_financial_responsibility", stage: "before_serious", topics: ["money"],
    question: "What does financial responsibility mean to you?",
    whyThisMatters: "You're not auditing anyone. You're finding out whether you mean the same thing by a phrase you'd both agree with.",
    askYourselfFirst: "Do MY habits match the definition I just gave? Would my last three months hold up?",
    listenFor: ["A definition backed by actual habits", "Awareness of their weak spots"],
    payAttentionTo: ["A definition that never applies to them", "Serious inconsistency between stated values and spending"],
  },
  {
    id: "s_debt", stage: "before_serious", topics: ["money"],
    question: "Do you currently have debt, and how do you think about paying it off?",
    whyThisMatters: "Debt becomes shared reality in marriage. The second half of the question matters more than the first — a plan says more than a number.",
    askYourselfFirst: "What's my own debt, and do I have an actual plan or just an intention?",
    listenFor: ["Knowing their numbers", "A plan, even a slow one", "No shame or hiding"],
    payAttentionTo: ["Not knowing what they owe", "Avoiding the topic repeatedly", "Debt that keeps growing with no plan"],
  },
  {
    id: "s_opposite_sex", stage: "before_serious", topics: ["boundaries", "friendships"],
    question: "What boundaries should exist with friends of the opposite sex?",
    whyThisMatters: "Couples often assume they agree here and discover otherwise at a bad moment. Better to find the difference now.",
    askYourselfFirst: "What boundaries do I hold — and do I hold them when nobody's watching?",
    listenFor: ["Thinking about it before you raised it", "Willingness to adjust for the relationship", "Transparency offered rather than demanded"],
    payAttentionTo: ["Secrecy about specific friendships", "Dismissing your discomfort as insecurity", "Wildly different rules for you and for them"],
  },
  {
    id: "s_anger", stage: "before_serious", topics: ["conflict", "character"],
    question: "How do you respond when you're angry?",
    whyThisMatters: "Anger itself isn't the issue. What someone does with it is, and you want to know before you're the one they're angry at.",
    askYourselfFirst: "What do I do when I'm angry? What's the worst thing I've done in anger?",
    listenFor: ["Self-awareness without excuses", "Ways they've learned to regulate it", "Naming things they regret"],
    payAttentionTo: ["Anger that has ever been physical", "Punishing silence lasting days", "Blaming others for causing their reaction", "Others describing it differently than they do"],
  },
  {
    id: "s_exclusivity", stage: "before_serious", topics: ["boundaries", "marriage_expectations"],
    question: "What does being exclusive mean to you, practically?",
    whyThisMatters: "'Exclusive' means different things to different people — apps deleted, other conversations ended, how you talk about each other. Say it out loud.",
    askYourselfFirst: "What do I mean by it? Have I said that plainly rather than assuming it's understood?",
    listenFor: ["A concrete answer", "Willingness to actually do it"],
    payAttentionTo: ["Vagueness that keeps options open", "Agreement in words with different behaviour"],
  },
  {
    id: "s_social_media", stage: "before_serious", topics: ["social_media", "boundaries"],
    question: "How do you think about social media in a relationship?",
    whyThisMatters: "What gets posted, what stays private, who's still in the messages — small on its own, corrosive when assumed.",
    askYourselfFirst: "What are my own habits online, and would I be comfortable if they were fully visible?",
    listenFor: ["Consistency between online and offline self", "Comfort with transparency"],
    payAttentionTo: ["A meaningfully different persona online", "Hidden accounts or conversations"],
  },
  {
    id: "s_substances", stage: "before_serious", topics: ["habits", "health"],
    question: "Is there anything you use that you'd struggle to stop?",
    whyThisMatters: "Direct without being accusatory. It gives someone room to be honest about a struggle rather than defending against an accusation.",
    askYourselfFirst: "Is there anything I'd struggle to stop? Have I been honest with anyone about it?",
    listenFor: ["Honesty even when uncomfortable", "Help they've sought", "No minimizing"],
    payAttentionTo: ["Anger at the question itself", "A story that keeps changing", "Others' concerns dismissed as overreaction"],
  },
  {
    id: "s_family_involvement", stage: "before_serious", topics: ["family", "boundaries"],
    question: "How involved do you expect family to be in your marriage?",
    whyThisMatters: "One of the most common sources of early marital conflict, and almost always an unexamined assumption rather than a decision.",
    askYourselfFirst: "How involved do I expect mine to be? Can I hold a boundary with my own family?",
    listenFor: ["Ability to set limits with their own family", "Warmth without enmeshment"],
    payAttentionTo: ["A parent making their decisions", "No boundary they've ever held", "Family used against a partner in conflict"],
  },
  {
    id: "s_repair", stage: "before_serious", topics: ["conflict", "communication"],
    question: "After a real argument, what happens next for you?",
    whyThisMatters: "Repair is the skill that determines whether conflict makes a relationship stronger or slowly erodes it.",
    askYourselfFirst: "What do I do after an argument? Do I repair, or do I wait for it to blow over?",
    listenFor: ["Coming back on their own", "Repair without keeping score", "Wanting resolution more than being right"],
    payAttentionTo: ["Waiting for you to always initiate", "Withdrawal used as punishment", "Old arguments reopened as ammunition"],
  },
  {
    id: "s_where_live", stage: "before_serious", topics: ["future_goals", "lifestyle"],
    question: "Where do you want to live long term?",
    whyThisMatters: "A practical incompatibility that feelings don't solve. Better named before either of you is deeply committed.",
    askYourselfFirst: "Where do I want to live, and what am I genuinely willing to move for?",
    listenFor: ["A real answer", "Flexibility that's actually theirs to give"],
    payAttentionTo: ["Assuming you'll be the one who relocates"],
  },
  {
    id: "s_career_expect", stage: "before_serious", topics: ["career", "marriage_expectations"],
    question: "What do you expect work to look like for both people in a marriage?",
    whyThisMatters: "Assumptions here are strong, inherited, and rarely stated until they're already a source of conflict.",
    askYourselfFirst: "What do I expect — of them, and of myself? Where did that expectation come from?",
    listenFor: ["Expectations stated openly", "Willingness to discuss rather than assume"],
    payAttentionTo: ["A fixed expectation of you never discussed with you"],
  },
  {
    id: "s_emotional_health", stage: "before_serious", topics: ["health", "character"],
    question: "How do you take care of your mental and emotional health?",
    whyThisMatters: "Everyone carries something. What matters is whether someone tends to it or expects a partner to hold it for them.",
    askYourselfFirst: "How am I caring for mine? Am I expecting a relationship to fix something I should be working on?",
    listenFor: ["Awareness of their own patterns", "Support outside the relationship", "Help sought when needed"],
    payAttentionTo: ["Expecting a partner to be their only support", "Refusing all help as a matter of pride"],
  },
  {
    id: "s_secrets", stage: "before_serious", topics: ["character", "communication"],
    question: "Is there anything I should know that we haven't talked about?",
    whyThisMatters: "An open door rather than an interrogation. Someone who wants to be known will eventually walk through it.",
    askYourselfFirst: "Is there anything I'm avoiding telling them? Why?",
    listenFor: ["Honesty in their own time", "Difficult things disclosed before you find out elsewhere"],
    payAttentionTo: ["Significant things discovered from someone else", "A pattern of partial truths"],
  },
  {
    id: "s_physical_pace", stage: "before_serious", topics: ["purity", "boundaries", "intimacy"],
    question: "How do you want to handle physical pace in this relationship?",
    whyThisMatters: "It's a conversation, not a rule you impose. Having it in daylight is what makes it possible to hold later.",
    askYourselfFirst: "What do I want here? Have I decided in advance, or am I leaving it to the moment?",
    listenFor: ["Willing to discuss it sober and unhurried", "Respecting the slower person's line", "Not needing to be convinced"],
    payAttentionTo: ["Persuasion or guilt", "Agreement followed by repeated pushing", "Framing your boundary as a lack of trust"],
  },
  {
    id: "s_criticism", stage: "before_serious", topics: ["communication", "character"],
    question: "How do you handle being told you're wrong?",
    whyThisMatters: "You'll do this to each other regularly. How it lands determines whether the relationship can grow.",
    askYourselfFirst: "How do I take it? Do I get defensive before I've even heard the whole sentence?",
    listenFor: ["Taking it without collapsing or attacking", "Asking questions instead of defending"],
    payAttentionTo: ["Any correction treated as an attack", "Turning it back on the person who raised it"],
  },
  {
    id: "s_promises", stage: "before_serious", topics: ["character"],
    question: "When you say you'll do something, what usually happens?",
    whyThisMatters: "Reliability in small things is the clearest available preview of reliability in large ones.",
    askYourselfFirst: "Do my words and my follow-through match? Would people close to me say so?",
    listenFor: ["Honesty about their own reliability", "Words and behaviour lining up over time"],
    payAttentionTo: ["A pattern of words not matching actions", "Explanations that always place the cause elsewhere"],
  },
  {
    id: "s_money_together", stage: "before_serious", topics: ["money", "marriage_expectations"],
    question: "How do you think married couples should handle money — together or separately?",
    whyThisMatters: "Neither answer is wrong. Discovering you assumed opposite answers after the wedding is the problem.",
    askYourselfFirst: "What do I want, and why? Am I protecting something, or building something?",
    listenFor: ["A reasoned position", "Openness to discussing it"],
    payAttentionTo: ["Wanting full access to yours while keeping theirs private"],
  },
  {
    id: "s_church_practice", stage: "before_serious", topics: ["faith", "marriage_expectations"],
    question: "If we were married, what would faith actually look like in our week?",
    whyThisMatters: "Moves faith from an agreed label to a practical, schedulable reality — which is where most couples find the real gap.",
    askYourselfFirst: "What would I want it to look like, and am I living any of that now on my own?",
    listenFor: ["A concrete picture", "Practice they already have"],
    payAttentionTo: ["Expectations of you they don't hold themselves"],
  },
  {
    id: "s_friend_time", stage: "before_serious", topics: ["friendships", "boundaries"],
    question: "How much of your life do you want to keep separate?",
    whyThisMatters: "Healthy relationships keep individual friendships and interests. This question finds out whether you agree on how much.",
    askYourselfFirst: "What do I want to keep that's mine? Am I willing to give them the same?",
    listenFor: ["Support for your friendships", "Their own life outside the relationship"],
    payAttentionTo: ["Discomfort with any time you spend elsewhere", "Gradual distance growing between you and people you love"],
  },
  {
    id: "s_hard_season_together", stage: "before_serious", topics: ["character", "marriage_expectations"],
    question: "What do you do when something is genuinely hard and there's no quick fix?",
    whyThisMatters: "Marriage includes seasons that don't resolve quickly. Endurance is a different quality from enthusiasm.",
    askYourselfFirst: "What do I do when something is hard and slow? Do I stay?",
    listenFor: ["Examples of having stayed with something hard", "Realism about difficulty"],
    payAttentionTo: ["A pattern of leaving whenever things stop being easy"],
  },
  {
    id: "s_kids_specific", stage: "before_serious", topics: ["children"],
    question: "If you want children — how many, and when?",
    whyThisMatters: "'Someday, sure' hides real differences. Specificity is uncomfortable now and much cheaper than specificity later.",
    askYourselfFirst: "What do I want specifically? Have I said the actual number and timing out loud?",
    listenFor: ["A specific answer", "Willingness to talk about it as a real decision"],
    payAttentionTo: ["An answer that adjusts to match yours each time"],
  },
  {
    id: "s_accountability", stage: "before_serious", topics: ["character", "faith", "friendships"],
    question: "Who in your life can tell you something you don't want to hear?",
    whyThisMatters: "Someone with no one able to correct them will eventually have no one able to correct them in marriage either.",
    askYourselfFirst: "Who can tell me the truth? Do I actually listen when they do?",
    listenFor: ["Named, real people", "Examples of having been corrected and taken it"],
    payAttentionTo: ["No one who can speak into their life", "Everyone who ever challenged them being cut off"],
  },
  {
    id: "s_intimacy_expect", stage: "before_serious", topics: ["intimacy", "marriage_expectations"],
    question: "What do you expect intimacy to look like in marriage?",
    whyThisMatters: "Expectations here are strong and almost never spoken. Unspoken expectations are the ones that cause harm.",
    askYourselfFirst: "What do I expect? Are my expectations something I've thought about, or absorbed?",
    listenFor: ["Ability to talk about it maturely", "Treating it as mutual"],
    payAttentionTo: ["Inability to discuss it at all", "Expectations framed as owed"],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 4 — CONSIDERING MARRIAGE
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "m_parenting_style", stage: "considering_marriage", topics: ["children", "family"],
    question: "How do you think children should be raised and disciplined?",
    whyThisMatters: "Most people parent the way they were parented until they decide otherwise. Deciding together beforehand is far easier than negotiating it over a crying child.",
    askYourselfFirst: "How was I raised, and what would I keep? What would I refuse to repeat?",
    listenFor: ["Thought given before you asked", "Willingness to learn and adjust", "Distinguishing their upbringing from their choices"],
    payAttentionTo: ["Discipline described in a way that concerns you", "No willingness to discuss it"],
  },
  {
    id: "m_faith_children", stage: "considering_marriage", topics: ["children", "faith"],
    question: "How would we raise children in terms of faith?",
    whyThisMatters: "Couples who differ here often postpone it until a child exists, which is the hardest possible moment to resolve it.",
    askYourselfFirst: "What do I want, and what am I genuinely willing to compromise on?",
    listenFor: ["A clear answer", "Respect for your convictions"],
    payAttentionTo: ["Agreement now with a plan to revisit it later"],
  },
  {
    id: "m_household", stage: "considering_marriage", topics: ["marriage_expectations", "lifestyle"],
    question: "Who does what at home — and how did we decide that?",
    whyThisMatters: "Household labour is a leading cause of long-term resentment, almost entirely because it's assumed rather than agreed.",
    askYourselfFirst: "What do I expect to do, and what am I quietly expecting them to do?",
    listenFor: ["Willingness to divide it deliberately", "Awareness of invisible work"],
    payAttentionTo: ["An expectation of you that was never discussed with you"],
  },
  {
    id: "m_roles", stage: "considering_marriage", topics: ["marriage_expectations", "faith"],
    question: "What do you believe about roles in a marriage?",
    whyThisMatters: "People mean very different things by the same vocabulary here. Get to what it would actually look like on a Tuesday.",
    askYourselfFirst: "What do I believe, and could I describe how it works in practice rather than in principle?",
    listenFor: ["Ability to describe it practically", "Mutual respect in the description"],
    payAttentionTo: ["A structure where one person's voice doesn't count", "Language used to end discussions rather than have them"],
  },
  {
    id: "m_budget_together", stage: "considering_marriage", topics: ["money"],
    question: "Can we build a budget together, right now, on paper?",
    whyThisMatters: "Doing it is a different experience from discussing it. You learn more in twenty minutes of real numbers than in months of theory.",
    askYourselfFirst: "Am I willing to show my actual numbers? What am I hoping they won't ask about?",
    listenFor: ["Willingness to show real numbers", "Working through it as a team"],
    payAttentionTo: ["Refusal to disclose income or debt", "Numbers that turn out to be untrue"],
  },
  {
    id: "m_debt_plan", stage: "considering_marriage", topics: ["money"],
    question: "What's our plan for the debt either of us brings in?",
    whyThisMatters: "In marriage it functions as shared debt whatever the paperwork says. A plan agreed in advance prevents years of blame.",
    askYourselfFirst: "Have I told them my full number? All of it?",
    listenFor: ["Full disclosure", "Treating it as a shared problem"],
    payAttentionTo: ["Debt disclosed only partially", "Debt discovered rather than told"],
  },
  {
    id: "m_giving_plan", stage: "considering_marriage", topics: ["money", "faith"],
    question: "What would we give, and how would we decide that?",
    whyThisMatters: "Giving is a values question that shows up as a line item. Couples who never discuss it discover the difference at an awkward moment.",
    askYourselfFirst: "What do I give now? Would my practice survive being described out loud?",
    listenFor: ["A considered position", "Willingness to decide together"],
  },
  {
    id: "m_savings", stage: "considering_marriage", topics: ["money", "future_goals"],
    question: "What are we saving toward, and how much risk are we comfortable with?",
    whyThisMatters: "Risk tolerance differences are real and manageable — as long as they're known rather than discovered in a downturn.",
    askYourselfFirst: "What's my own risk tolerance? Have I tested it or only imagined it?",
    listenFor: ["Awareness of their own tolerance", "Willingness to meet in the middle"],
  },
  {
    id: "m_in_laws", stage: "considering_marriage", topics: ["family", "boundaries"],
    question: "What boundaries will we hold with both families, and who says it?",
    whyThisMatters: "The second half is the hard part. Agreeing on a boundary means nothing if neither person will be the one to state it.",
    askYourselfFirst: "Am I willing to hold a boundary with MY family, out loud, on our behalf?",
    listenFor: ["Willingness to speak to their own family", "Treating you as the primary relationship"],
    payAttentionTo: ["Expecting you to deliver every hard message", "No boundary they've ever held with a parent"],
  },
  {
    id: "m_holidays", stage: "considering_marriage", topics: ["family", "lifestyle"],
    question: "How will we handle holidays and traditions?",
    whyThisMatters: "Small until the first December, then annual. Deciding a default in advance removes a recurring argument.",
    askYourselfFirst: "What am I attached to, and what am I willing to let go of?",
    listenFor: ["Flexibility", "Wanting to build something of your own too"],
  },
  {
    id: "m_conflict_rules", stage: "considering_marriage", topics: ["conflict", "communication"],
    question: "What are the rules for how we fight?",
    whyThisMatters: "Agreeing in advance on what's off-limits — leaving, name-calling, threats of divorce — is worth more than any promise never to argue.",
    askYourselfFirst: "What do I do in a fight that I'd want ruled out? Am I willing to give it up?",
    listenFor: ["Willingness to name limits and keep them", "Owning their own worst habits"],
    payAttentionTo: ["Unwillingness to rule anything out", "Rules agreed and then abandoned in the first real fight"],
  },
  {
    id: "m_divorce_word", stage: "considering_marriage", topics: ["marriage_expectations", "conflict"],
    question: "Do we agree the word 'divorce' is not a weapon in an argument?",
    whyThisMatters: "Couples who use it as leverage erode the security marriage is supposed to provide. Agreeing to take it off the table is a real commitment.",
    askYourselfFirst: "Have I ever used the threat of leaving to win something?",
    listenFor: ["Immediate agreement", "Understanding why it matters"],
    payAttentionTo: ["Wanting to keep it available"],
  },
  {
    id: "m_intimacy_marriage", stage: "considering_marriage", topics: ["intimacy", "communication"],
    question: "How will we talk about sex when it's difficult?",
    whyThisMatters: "Every marriage encounters seasons of mismatch, health issues, or distance. The ability to talk about it is what carries a couple through.",
    askYourselfFirst: "Can I talk about this without shame or defensiveness? Where did I learn what I believe?",
    listenFor: ["Ability to discuss it without shutting down", "Treating it as mutual and ongoing"],
    payAttentionTo: ["Inability to discuss it at all", "Any framing of it as owed rather than shared"],
  },
  {
    id: "m_health_future", stage: "considering_marriage", topics: ["health", "family"],
    question: "Is there anything about your health, or your family's, I should know?",
    whyThisMatters: "Not screening — preparing. Marriage includes 'in sickness', and it's better to enter it with open eyes than a surprise.",
    askYourselfFirst: "Have I told them everything relevant about mine?",
    listenFor: ["Honesty", "Willingness to plan together"],
    payAttentionTo: ["Significant conditions concealed"],
  },
  {
    id: "m_career_tradeoffs", stage: "considering_marriage", topics: ["career", "future_goals"],
    question: "Whose career moves first if they conflict?",
    whyThisMatters: "It will happen at least once. Deciding the principle in advance is much easier than deciding it with an offer letter on the table.",
    askYourselfFirst: "What would I actually be willing to give up? Would I resent it?",
    listenFor: ["Treating it as a genuine two-way question", "Honesty about what they'd struggle to give up"],
    payAttentionTo: ["An assumption that yours yields by default"],
  },
  {
    id: "m_where_grow_old", stage: "considering_marriage", topics: ["future_goals", "family"],
    question: "What happens when our parents need care?",
    whyThisMatters: "Almost nobody discusses it before marriage, and almost every couple faces it. The unprepared version is enormously harder.",
    askYourselfFirst: "What do I expect to do for my own parents, and have I said so?",
    listenFor: ["Having thought about it", "Realism about cost and time"],
  },
  {
    id: "m_lifestyle_pace", stage: "considering_marriage", topics: ["lifestyle", "health"],
    question: "What pace of life do we actually want?",
    whyThisMatters: "Two people can agree on every value and still be miserable at incompatible speeds.",
    askYourselfFirst: "What pace do I want, and is my current life anywhere near it?",
    listenFor: ["A concrete answer", "Awareness of the trade-offs"],
  },
  {
    id: "m_church_together", stage: "considering_marriage", topics: ["faith", "friendships"],
    question: "Where would we belong together, and who would know us?",
    whyThisMatters: "Marriages held by a community are more durable than marriages held privately. This is a practical question about who those people are.",
    askYourselfFirst: "Who would know us well enough to notice if we were struggling?",
    listenFor: ["Wanting community around the marriage", "Real people they'd name"],
  },
  {
    id: "m_expect_change", stage: "considering_marriage", topics: ["marriage_expectations", "character"],
    question: "Is there anything you're hoping will change about me after we marry?",
    whyThisMatters: "Asked directly, this prevents one of the most common quiet disasters: marrying someone's potential rather than the person.",
    askYourselfFirst: "Am I hoping something changes about them? Would I still choose this if it never did?",
    listenFor: ["An honest answer", "Accepting you as you are now"],
    payAttentionTo: ["A plan for who you'll become", "Any answer that requires you to be someone else"],
  },
  {
    id: "m_hardest_thing", stage: "considering_marriage", topics: ["character", "communication"],
    question: "What do you think will be hardest about being married to you?",
    whyThisMatters: "It takes real self-awareness and humility to answer well, and the answer is usually more useful than anything on a strengths list.",
    askYourselfFirst: "What will be hardest about being married to ME? Could I say it out loud?",
    listenFor: ["Genuine self-knowledge", "No defensiveness", "Something they're working on"],
    payAttentionTo: ["Nothing at all coming to mind", "A 'weakness' that's actually a boast"],
  },
  {
    id: "m_why_me", stage: "considering_marriage", topics: ["marriage_expectations", "character"],
    question: "Why me, and why now?",
    whyThisMatters: "The best possible last question. You want an answer about you specifically — not about timing, age, pressure, or readiness in the abstract.",
    askYourselfFirst: "Why them, and why now? Is any part of my answer about fear, timing, or pressure rather than about them?",
    listenFor: ["An answer about you specifically", "Clarity rather than sentiment alone"],
    payAttentionTo: ["An answer mostly about timing or age", "Pressure from family or circumstance doing the deciding"],
  },
  {
    id: "m_ten_years_together", stage: "considering_marriage", topics: ["future_goals", "marriage_expectations"],
    question: "What do you want to be true of us in ten years?",
    whyThisMatters: "Not a plan — a direction. Two people describing the same kind of life is worth more than agreeing on any single decision.",
    askYourselfFirst: "What do I want to be true of us? Am I building toward it, or waiting for it?",
    listenFor: ["A shared direction", "Something they'd work for, not just hope for"],
  },
];

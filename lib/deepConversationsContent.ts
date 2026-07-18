import { Ionicons } from "@expo/vector-icons";

// ── Deep Conversations — content bank ─────────────────────────────────────────
// Not a messaging feature. Curated, static prompts meant to be read aloud and
// discussed face-to-face. The shape here is deliberately AI-generation-ready
// (see `source` on ConversationQuestion and `fetchOrGenerateQuestions` below)
// so a future update can blend in personalized prompts without touching the
// screens — they only ever call `getQuestionsForCategory`.

export type ConversationCategoryId =
  | "communication" | "dreams-goals" | "marriage" | "parenting" | "faith"
  | "finances" | "intimacy" | "conflict-resolution" | "gratitude" | "memories"
  | "fun" | "random";

export type ConversationCategoryMeta = {
  id:          ConversationCategoryId;
  label:       string;
  icon:        keyof typeof Ionicons.glyphMap;
  description: string;
  ageGate?:    boolean;
};

export const CONVERSATION_CATEGORIES: ConversationCategoryMeta[] = [
  { id: "communication",       label: "Communication",       icon: "chatbubbles-outline", description: "Understand how you each speak, listen, and connect." },
  { id: "dreams-goals",        label: "Dreams & Goals",      icon: "rocket-outline",      description: "Talk about where you're headed, together and apart." },
  { id: "marriage",            label: "Marriage",            icon: "infinite-outline",    description: "Reflect on your commitment and what makes it work." },
  { id: "parenting",           label: "Parenting",           icon: "people-outline",      description: "Align on values, style, and hopes for your family." },
  { id: "faith",               label: "Faith",               icon: "book-outline",        description: "Explore your beliefs and spiritual life together." },
  { id: "finances",            label: "Finances",            icon: "wallet-outline",      description: "Get honest about money, without the awkwardness." },
  { id: "intimacy",            label: "Intimacy",            icon: "flame-outline",       description: "Deepen physical and emotional closeness.", ageGate: true },
  { id: "conflict-resolution", label: "Conflict Resolution", icon: "hand-left-outline",   description: "Learn how to disagree and repair with care." },
  { id: "gratitude",           label: "Gratitude",           icon: "sunny-outline",       description: "Notice and name what you appreciate in each other." },
  { id: "memories",            label: "Memories",            icon: "images-outline",      description: "Revisit the moments that made your story." },
  { id: "fun",                 label: "Fun",                 icon: "happy-outline",       description: "Lighthearted questions just for laughs." },
  { id: "random",              label: "Random",              icon: "shuffle-outline",     description: "A surprise mix from every category." },
];

export type ConversationQuestion = {
  id:       string;
  category: ConversationCategoryId;
  text:     string;
  // Optional deeper prompt shown behind a "Reveal Follow-up" button on the
  // card (ConversationCardDeck) — unset for every curated question today;
  // the button simply doesn't render until this is authored per-question.
  followUp?: string;
  // Static for now — a future update can mix in personalized prompts from
  // Claude (mirroring lib/marriageJourneyService.ts's fetchOrGenerate
  // pattern) tagged source: "ai" alongside these, without changing any screen.
  source?:  "curated" | "ai";
};

function q(category: ConversationCategoryId, texts: string[]): ConversationQuestion[] {
  return texts.map((text, i) => ({ id: `${category}_${i + 1}`, category, text, source: "curated" as const }));
}

const COMMUNICATION = q("communication", [
  "What is one thing I do that makes you feel most loved?",
  "When do you feel most heard by me?",
  "Is there something you wish I asked you about more often?",
  "What's the best way for me to comfort you when you're upset?",
  "Do you feel like we listen to each other equally? Why or why not?",
  "What's a small thing I could say more often that would mean a lot?",
  "When we disagree, what do you need from me most in that moment?",
  "What's something you've wanted to tell me but haven't found the words for?",
  "How do you like to receive feedback from me?",
  "What does 'quality time' look like to you, specifically?",
  "Is there a topic you feel like we avoid talking about?",
  "What's one thing I could do to make you feel more understood?",
  "How has the way we communicate changed since we first met?",
  "What's a compliment you've never told me but have thought?",
  "When do you feel most disconnected from me, and why?",
  "What's a topic you wish we talked about more casually, without it turning into a big conversation?",
  "Do you prefer I bring up something bothering me right away, or wait for the right moment?",
  "What's a nonverbal cue of mine you've learned to read really well?",
  "How do you feel about the way we communicate over text versus in person?",
  "What's something I say when I'm stressed that doesn't always come out the way I mean it?",
  "When you're overwhelmed, do you want me to ask questions or just listen quietly?",
  "What's a conversation we've been putting off that we should finally have?",
  "How do you know when I'm actually listening versus just nodding along?",
  "What's a communication habit of ours you're proud of?",
  "Do you feel like we check in with each other enough during a normal week?",
  "What's the best conversation we've had recently, and what made it so good?",
  "How do you like to be interrupted, if ever, when you're in the middle of a story?",
  "What's something you need me to explain better instead of assuming you understand?",
  "How has a hard season taught us to communicate differently?",
  "What's a question you wish I asked you more often?",
  "Do you feel like our humor helps or gets in the way when things are serious?",
  "What's a time our communication really came through for us?",
  "How do you want me to bring up something I'm worried about, without it feeling like an attack?",
  "What's one thing about how you communicate that you learned from your family?",
  "What would '10 out of 10' communication look like for us this year?",
]);

const DREAMS_GOALS = q("dreams-goals", [
  "What's a dream you have that we haven't talked about yet?",
  "Where do you picture us in five years?",
  "What's something you want to accomplish before you turn 40 (or 50, or 60)?",
  "Is there a skill you've always wanted to learn together?",
  "What does your ideal ordinary Tuesday look like ten years from now?",
  "What's one goal of mine you'd like to support more?",
  "If money weren't a factor, what would you spend your time doing?",
  "What's a trip we haven't taken that you'd love to?",
  "What does 'success' mean to you at this stage of life?",
  "Is there a dream you gave up on that still matters to you?",
  "What legacy do you want us to leave behind?",
  "What's something new you'd like us to try together this year?",
  "How do you want to be growing, personally, five years from now?",
  "What's a goal we should be working toward as a team right now?",
  "What's a goal you have that scares you a little to say out loud?",
  "If we could guarantee success at one new thing, what would we try?",
  "What's a dream you have for our home, not just our life?",
  "What's something you want us to be known for as a couple?",
  "What's a goal you had years ago that you've since let go of, and are you at peace with that?",
  "What's one thing we should start doing now to set up the future we want?",
  "What's a version of 'us' five years from now that excites you most?",
  "What's a dream that's just for you, not for 'us,' that I should know about?",
  "What's a goal we could actually finish this year if we focused on it?",
  "What does 'enough' look like for us — money, space, stuff?",
  "What's a milestone coming up that we should start planning for now?",
  "What's a shared goal that would bring us closer if we chased it together?",
  "What's something you hope we never stop dreaming about, no matter how old we get?",
  "If we wrote a mission statement for our life together, what would be in it?",
  "What's a goal of mine you've quietly been rooting for?",
  "What's one dream you want to make sure doesn't get lost in the busyness of life?",
]);

const MARRIAGE = q("marriage", [
  "What's a moment you knew, without doubt, that you wanted to marry me?",
  "What does 'commitment' mean to you, day to day?",
  "What's something about our marriage you're proud of?",
  "How have you seen us grow closer over the years?",
  "What's one thing you'd like us to protect fiercely as a couple?",
  "What does a healthy marriage look like to you?",
  "What's a tradition you'd like us to start or keep?",
  "How do you like to be reminded that I'm choosing you, every day?",
  "What's something you admire about how I show up as a spouse?",
  "What would you want our younger selves to know about marriage?",
  "What's one thing marriage has taught you about yourself?",
  "How do we make sure we stay 'us' even as life gets busy?",
  "What's a season of our marriage that changed us the most?",
  "What's something about marriage nobody warned us about?",
  "How do you define 'partnership' in a marriage, practically?",
  "What's a promise from our vows that means more to you now than it did on our wedding day?",
  "What's one way our marriage looks different than you expected, in a good way?",
  "What's a quality in me that makes you feel secure in our marriage?",
  "How do we make sure we're growing together and not just growing older side by side?",
  "What's something small I do that reminds you our marriage is a priority?",
  "What's a marriage you admire, and what do they do that we could learn from?",
  "What does it look like for us to fight for our marriage, not just be in it?",
  "What's one thing you never want our marriage to become?",
  "How has your definition of a 'good marriage' changed since we got married?",
  "What's a hard season that actually strengthened our marriage?",
  "What's something you want us to be more intentional about as spouses?",
  "How do you like to be pursued, even after all this time together?",
  "What's a strength of our marriage that we don't talk about enough?",
  "What's one thing you'd want to tell couples on their wedding day, based on what we know now?",
  "How do we keep choosing each other on the hard, unremarkable days?",
  "What's something about being married to me that you're still discovering?",
  "What role does faith, family, or community play in holding our marriage together?",
  "What's a marriage milestone you're looking forward to?",
  "What's one thing you never want to take for granted about our marriage?",
  "If our marriage had a motto, what would it be?",
]);

const PARENTING = q("parenting", [
  "What value do you most want our kids (or future kids) to grow up with?",
  "What's something from your own childhood you want to carry forward?",
  "What's something from your own childhood you want to do differently?",
  "How do we make sure we're a united front, even when we disagree on parenting?",
  "What does a 'successful' day of parenting look like to you?",
  "How can I better support you when you're having a hard parenting day?",
  "What's a family tradition you want us to build?",
  "How do you want our kids to describe our marriage when they're grown?",
  "What's one thing you're proud of in how we parent together?",
  "How do we want to handle screen time and technology as a family?",
  "What do you want our home to feel like to our kids?",
  "What's a boundary we should be more consistent about?",
  "What kind of parent do you hope to be, even on the hardest days?",
  "What's a parenting value from your own upbringing you want to keep, or leave behind?",
  "How do you want us to handle discipline as a team, now or someday?",
  "What's something you're excited about when it comes to raising a family?",
  "What's something that scares you a little about parenting?",
  "How involved do you want extended family to be in raising our kids?",
  "What do you want our kids to feel the moment they walk through our front door?",
  "How do we want to handle it when we disagree on a parenting decision?",
  "What's a value about faith you want to pass down as parents?",
  "What kind of role model do you want to be for our kids?",
  "How do you want to balance work and family time as parents?",
  "What's one thing you don't want to repeat from how you were raised?",
  "How do we want to talk to our kids about money, faith, and hard topics?",
  "What does 'quality time' with our kids look like to you?",
  "How do we want to support each other through the exhausting seasons of parenting?",
  "What's a hope you have for the kind of person each of our kids becomes?",
  "What does being 'a united front' actually look like day to day for us?",
  "What's something you want our future kids to always know about our marriage?",
]);

const FAITH = q("faith", [
  "What does your faith mean to you right now, in this season?",
  "How can I support your spiritual life better?",
  "What's a Bible verse or belief that's shaped how you see our marriage?",
  "When do you feel closest to God?",
  "What's a prayer you've been carrying lately?",
  "How do we want faith to show up in our home?",
  "What's something you're wrestling with spiritually right now?",
  "How has your faith changed since we've been together?",
  "What's a way we could grow spiritually as a couple this year?",
  "What does it look like for us to serve others together?",
  "What's a moment your faith carried you through something hard?",
  "How do you want to pass on faith to our family?",
  "What's a truth from Scripture that's shaped how you see marriage?",
  "How do we want to make prayer a bigger part of our daily life?",
  "What's a season where you felt far from God, and what brought you back?",
  "How do you want us to grow in our faith together this year?",
  "What's a way God has shown up for us as a couple?",
  "What does surrendering control to God look like for you right now?",
  "How do you want our home to reflect our faith?",
  "What's a spiritual discipline you'd like us to try together — prayer, fasting, or Scripture reading?",
  "What's something about God's character you've come to understand more through our marriage?",
  "How do we want to handle it when our faith feels stronger or weaker than the other's?",
  "What's a verse you'd want us to hold onto in hard seasons?",
  "How has watching me grow in faith impacted your own walk?",
  "What does it look like to put God at the center of our marriage, practically?",
  "What's a way we could serve our church or community together?",
  "What's something you want our kids, now or someday, to know about our faith?",
  "How do you want us to handle doubt when it comes up for either of us?",
  "What's a moment you felt God's peace in the middle of a hard circumstance?",
  "What does it mean to you that God's grace covers both of us, fully?",
]);

const FINANCES = q("finances", [
  "What's one financial goal you'd love for us to hit together?",
  "How did your family talk about money growing up, and how does that show up in you now?",
  "What does 'financial security' feel like to you?",
  "Is there a money habit of mine that stresses you out?",
  "What's a purchase that would feel like a genuine splurge worth celebrating?",
  "How do you feel about how we currently split or manage expenses?",
  "What's something you wish we talked about more when it comes to money?",
  "What does a comfortable retirement look like to you?",
  "Is there a financial fear you don't talk about often?",
  "What's one thing we're doing well with money right now?",
  "How much should we prioritize saving vs. enjoying life today?",
  "What would you do with an unexpected windfall?",
  "What's a financial habit from your family that shows up in how you handle money?",
  "How do you feel about combining versus keeping some finances separate?",
  "What's a money conversation we keep avoiding that we should have?",
  "How do you want us to handle a big unexpected expense together?",
  "What does generosity look like for us financially?",
  "What's a financial win we should celebrate more than we have?",
  "How involved do you want to be in the day-to-day budgeting?",
  "What's a money value you hope we pass on to our kids, now or someday?",
  "How do we want to balance saving for the future with enjoying today?",
  "What's something about my spending habits you've come to appreciate?",
  "What's a financial goal that would take real teamwork to hit?",
  "How do you feel about debt, and how does that shape our decisions?",
  "What's a big purchase we should start planning and saving for?",
  "How do we want to handle financial disagreements without it turning into a fight?",
  "What does financial freedom actually look like for us?",
  "How do you want us to talk about money with our kids someday?",
  "What's one money habit we should build together this year?",
  "What's a financial fear you've never fully said out loud?",
]);

const INTIMACY = q("intimacy", [
  "What makes you feel most desired by me?",
  "What's something new you'd be curious to try together?",
  "When do you feel most physically connected to me?",
  "What's a small gesture that makes you feel wanted?",
  "How can I better show you affection outside the bedroom?",
  "What helps you feel relaxed and present in intimate moments?",
  "What's something you appreciate about our physical connection?",
  "Is there something you wish I understood about what you need?",
  "What made you feel most attractive to me recently?",
  "How do we keep prioritizing intimacy as life gets busier?",
  "What's a memory of us that still makes you feel butterflies?",
  "What's one way I could make you feel more comfortable being vulnerable with me?",
  "What helps you feel most emotionally close to me before anything physical happens?",
  "What's a way I could initiate affection that would mean a lot to you?",
  "How do stress and busyness affect our connection, and how do we protect it?",
  "What's something that helps you feel safe being fully yourself with me?",
  "How do you like affection to look different depending on the day — playful versus tender?",
  "What's a way we could reconnect after a season of feeling distant?",
  "What does feeling desired actually look like for you, day to day?",
  "What's something you'd love for us to be more intentional about?",
  "How do you feel about the balance of spontaneity and planning in our intimacy?",
  "What's a small habit that keeps our connection strong during busy weeks?",
  "What helps you feel most confident and comfortable with me?",
  "What's something about our physical connection you've never told me but think about?",
  "How do you like affection shown when we're not alone — a look, a touch, a word?",
  "What's one thing that would help us prioritize each other more this month?",
  "How do you want me to respond when you're not in the mood?",
  "What's a memory of real closeness between us that you'd love to recreate?",
  "What helps you feel emotionally safe enough to be vulnerable physically?",
  "What's something you appreciate about how patient or understanding I am with you?",
]);

const CONFLICT_RESOLUTION = q("conflict-resolution", [
  "What do you need from me in the middle of an argument?",
  "Do you tend to want space or closeness right after a disagreement?",
  "What's a past conflict we handled well? What made it work?",
  "Is there a phrase I use during arguments that hurts more than I realize?",
  "How do you know when I've truly heard your side?",
  "What's the fastest way for us to repair after a fight?",
  "What's a disagreement you're still holding onto that we should revisit?",
  "How can I apologize in a way that actually lands for you?",
  "What's a pattern in our arguments you'd like us to break?",
  "How do you want me to bring something up if it's bothering me?",
  "What does 'fighting fair' mean to you?",
  "What's one thing we could agree on now, before our next disagreement?",
  "What's a repair phrase that always helps us reset after tension?",
  "How do we make sure both of us feel heard, even when we disagree?",
  "What's something that helps you calm down in the middle of a hard conversation?",
  "How do we want to handle it when one of us needs a break mid-conversation?",
  "What's a way we could bring up frustration earlier, before it builds up?",
  "What does a fair disagreement actually look like for us?",
  "How do we make sure we're a team even when we disagree?",
  "What's a misunderstanding we've had that taught us something important?",
  "How do you want me to check in after we've had a hard conversation?",
  "What's a way we could disagree about something without it turning personal?",
  "How do we know when it's time to just let something go?",
  "What's a habit that helps us come back together after conflict?",
  "How do we make space for both our perspectives to be valid at once?",
  "What's something that helps you feel safe bringing up a hard topic with me?",
  "How do we want to handle disagreements in front of other people?",
  "What's a boundary around arguing that would help us both?",
  "How do we make sure small annoyances don't turn into bigger arguments?",
  "What's something we've learned about timing when it comes to hard conversations?",
  "How do we want to handle it when we're both tired or stressed and tension rises?",
  "What's a way we could turn conflict into a chance to understand each other better?",
  "How do we make sure 'winning' an argument never matters more than the relationship?",
  "What's something that helps you trust that we'll work through anything?",
  "How do we want to close the loop after a disagreement so it doesn't linger?",
]);

const GRATITUDE = q("gratitude", [
  "What's something small I did this week that you appreciated?",
  "What's a quality of mine you're grateful for today?",
  "What's a hard season we got through together that you're thankful for now?",
  "What's something about our life together you don't want to take for granted?",
  "Who in our life are you especially grateful for right now?",
  "What's a memory with me you're most thankful for?",
  "What's something about yourself you've grown grateful for?",
  "What's a everyday moment with me that quietly makes you happy?",
  "What's something I do that you don't say 'thank you' for often enough?",
  "What's a way our relationship has changed you for the better?",
  "What's something about today, right now, you're grateful for?",
  "What's a strength of mine you wish I gave myself more credit for?",
  "What's something ordinary about our life you'd miss if it were gone?",
  "What's a way I've shown up for you that you're grateful for?",
  "What's something about this season of life you're thankful for, even if it's hard?",
  "Who has shaped our relationship for the better that we should thank more often?",
  "What's a risk I took for us that you're grateful for?",
  "What's something about your own life you're more grateful for because of me?",
  "What's a comfort in our daily routine you don't want to take for granted?",
  "What's something about our home you're thankful for?",
  "What's a hard thing that turned into something you're now grateful for?",
  "What's a quality of mine that quietly makes your life easier?",
  "What's something you're grateful I've never given up on?",
  "What's a simple pleasure we share that you're thankful for?",
  "What's something about your health or body you're grateful for today?",
  "What's a friendship or family relationship you're thankful we have?",
  "What's something I've said that stuck with you in a good way?",
  "What's a way our life together is better than you imagined?",
  "What's something about today you don't want to forget to be grateful for?",
  "What's a challenge you're oddly thankful for because of what it taught you?",
]);

const MEMORIES = q("memories", [
  "What's your favorite memory from when we first started dating?",
  "What's a trip we took that you still think about?",
  "What's the funniest thing that's happened to us together?",
  "What's a moment you wish we could relive exactly as it happened?",
  "What's something small from our wedding day you remember vividly?",
  "What's a memory of me that always makes you smile?",
  "What's the first thing you noticed about me?",
  "What's a hard memory that, looking back, brought us closer?",
  "What's a tradition or memory from a past holiday you loved?",
  "What's something we used to do together that we should bring back?",
  "What's a memory of us that our friends or family still bring up?",
  "If you could frame one photo of us, which moment would it be?",
  "What's the first trip we ever took together, and what do you remember most?",
  "What's a memory from early in our relationship that still makes you smile?",
  "What's a moment you knew this relationship was different from any other?",
  "What's a memory of us that felt like a movie moment?",
  "What's something we did on a whim that turned into a great memory?",
  "What's a memory of me that surprised you in a good way?",
  "What's a season of our life together you'd love to relive?",
  "What's a small, ordinary day you still think about?",
  "What's the most 'us' memory you can think of?",
  "What's a memory that still makes us laugh when we bring it up?",
  "What's something from our first year together you remember vividly?",
  "What's a memory tied to a specific song or place?",
  "What's a memory with our families that means a lot to you?",
  "What's a moment you felt most proud to be with me?",
  "What's a memory that felt hard at the time but you're glad we went through?",
  "What's a memory of us that you've told other people about more than once?",
  "What's the best surprise you've ever given or received from me?",
  "What's a memory you hope we still talk about in thirty years?",
]);

const FUN = q("fun", [
  "If we could teleport anywhere right now, where would we go?",
  "What's the most ridiculous thing you've seen me do?",
  "If we swapped lives for a day, what's the first thing you'd do?",
  "What's a hidden talent of mine you secretly love?",
  "What's a movie or show we should rewatch together this week?",
  "If we started a band, what would we call it?",
  "What's the weirdest food combination you actually enjoy?",
  "What's a silly nickname you'd never actually call me, but think of?",
  "If we had a themed date night this weekend, what's the theme?",
  "What's something you find hilarious that I don't get at all?",
  "What's a game or activity we haven't tried that looks fun?",
  "If our relationship had a theme song, what would it be?",
  "What's your go-to karaoke song?",
  "If we had a couple's superhero name, what would it be?",
  "What's the most 'us' thing we could do this weekend?",
  "Sweet or savory snacks — pick a side.",
  "What's a silly tradition we should start?",
  "If we could only eat one cuisine forever, what would we pick?",
  "What's a costume we should wear together for Halloween?",
  "What's a ridiculous challenge we should try together?",
  "If we had a food truck, what would we sell?",
  "What's the funniest thing you've ever seen me do without meaning to be funny?",
  "What's a dance move that's 'ours'?",
  "If we swapped closets for a day, what would you wear?",
  "What's a game show we'd actually be good at together?",
  "If our pet (or future pet) could talk, what would it say about us?",
  "What's the weirdest thing you find charming about me?",
  "If we could time travel to one decade for a weekend, which would we pick?",
  "What's your pick for our couple's walk-up song?",
  "What's a ridiculous nickname we should actually start using?",
  "If we had to survive a day using only what's in this room, what's the plan?",
  "What's a trend we should absolutely never try?",
  "If we started a show together, what would it be about?",
  "What's the most competitive we've ever gotten over a game?",
  "What's a silly bet we should make with each other this week?",
  "If we were cartoon characters, what would our show be called?",
  "What's a snack combo you swear by that I don't get?",
  "If we had unlimited karaoke credits, what's the duet we're doing?",
  "What's the most 'extra' date we could plan just for fun?",
  "If we had a catchphrase as a couple, what would it be?",
]);

const RANDOM_EXCLUDED: ConversationCategoryId[] = ["intimacy"];

const BANK: Record<Exclude<ConversationCategoryId, "random">, ConversationQuestion[]> = {
  "communication":       COMMUNICATION,
  "dreams-goals":        DREAMS_GOALS,
  "marriage":            MARRIAGE,
  "parenting":           PARENTING,
  "faith":               FAITH,
  "finances":            FINANCES,
  "intimacy":            INTIMACY,
  "conflict-resolution": CONFLICT_RESOLUTION,
  "gratitude":           GRATITUDE,
  "memories":            MEMORIES,
  "fun":                 FUN,
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// All curated questions for a category, in bank order (stable — used for the
// "N questions available" count on each home card).
export function getQuestionBank(category: ConversationCategoryId): ConversationQuestion[] {
  if (category === "random") {
    return (Object.keys(BANK) as (keyof typeof BANK)[])
      .filter(c => !RANDOM_EXCLUDED.includes(c))
      .flatMap(c => BANK[c]);
  }
  return BANK[category] ?? [];
}

// A shuffled session set, capped at `count` — this is the only entry point
// the session screen calls, so swapping in AI-generated prompts later (mixed
// in or fully replacing the curated set) only means changing this function.
export function getQuestionsForCategory(category: ConversationCategoryId, count = 8): ConversationQuestion[] {
  return shuffle(getQuestionBank(category)).slice(0, count);
}

// ── Future hook — not called yet ──────────────────────────────────────────────
// Placeholder mirroring lib/marriageJourneyService.ts's fetchOrGenerate
// pattern: once wired up, this would fetch (or generate via Claude, cached
// per-couple in Firestore) prompts personalized to the couple's own
// check-in/priorities data, tagged source: "ai", and blended with the
// curated bank above. Screens will not need to change to support this.
export async function fetchOrGeneratePersonalizedQuestions(
  _coupleId: string,
  category: ConversationCategoryId,
  count = 8,
): Promise<ConversationQuestion[]> {
  return getQuestionsForCategory(category, count);
}

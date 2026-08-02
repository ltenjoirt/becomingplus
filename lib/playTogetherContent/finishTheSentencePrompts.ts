// ─────────────────────────────────────────────────────────────────────────────
// Finish the Sentence — structured prompt library
//
// Every prompt is an unfinished sentence the partner completes, tagged with a
// category. The game reads this via lib/playTogetherContent/finishTheSentence
// (which derives the flat id/text bank) — so EXPANDING the library only means
// adding objects here; no game logic changes. Category filtering is supported by
// the helpers below (promptsByCategory / promptIdsByCategory) — a future
// category picker can feed a filtered id list into the existing draw, untouched.
//
// Schema: { id: "<category>_NNN", category: "<Category>", text: "… unfinished …" }
// ─────────────────────────────────────────────────────────────────────────────

export type FinishSentenceCategory =
  | "Funny" | "Romantic" | "Flirty" | "Deep" | "Faith" | "Gratitude"
  | "Childhood" | "Marriage" | "Dating" | "Family" | "Parenting"
  | "Future Dreams" | "Bucket List" | "Adventure" | "Food" | "Travel"
  | "Holidays" | "Communication" | "Conflict Resolution" | "Love Languages"
  | "Compliments" | "Favorites" | "Habits" | "Daily Life" | "Traditions"
  | "Money" | "Goals" | "Random" | "Seasonal" | "Christian Marriage";

export type FinishSentencePrompt = {
  id: string;
  category: FinishSentenceCategory;
  text: string;
};

export const FINISH_SENTENCE_PROMPTS: FinishSentencePrompt[] = [
  // ── Funny ──────────────────────────────────────────────────────────────────
  { id: "funny_001", category: "Funny", text: "I can't believe you still…" },
  { id: "funny_002", category: "Funny", text: "You always make me laugh when you…" },
  { id: "funny_003", category: "Funny", text: "The funniest thing we've ever done together is…" },
  { id: "funny_004", category: "Funny", text: "I should probably stop…" },
  { id: "funny_005", category: "Funny", text: "I secretly hope you never stop…" },
  { id: "funny_006", category: "Funny", text: "The weirdest habit I've picked up from you is…" },
  { id: "funny_007", category: "Funny", text: "If our life were a sitcom, this week's episode would be called…" },
  { id: "funny_008", category: "Funny", text: "The most ridiculous argument we've ever had was about…" },
  { id: "funny_009", category: "Funny", text: "I still laugh when I remember the time you…" },
  { id: "funny_010", category: "Funny", text: "If we got matching joke tattoos, they'd say…" },
  { id: "funny_011", category: "Funny", text: "The strangest thing that somehow became our normal is…" },
  { id: "funny_012", category: "Funny", text: "You know you love me because you tolerate…" },

  // ── Romantic ───────────────────────────────────────────────────────────────
  { id: "romantic_001", category: "Romantic", text: "I fell in love with you because…" },
  { id: "romantic_002", category: "Romantic", text: "My favorite thing about your smile is…" },
  { id: "romantic_003", category: "Romantic", text: "I feel closest to you when…" },
  { id: "romantic_004", category: "Romantic", text: "I never get tired of…" },
  { id: "romantic_005", category: "Romantic", text: "I hope we always…" },
  { id: "romantic_006", category: "Romantic", text: "The moment I knew you were the one was…" },
  { id: "romantic_007", category: "Romantic", text: "Growing old with you sounds like…" },
  { id: "romantic_008", category: "Romantic", text: "My heart still skips when you…" },
  { id: "romantic_009", category: "Romantic", text: "The little thing you do that melts me is…" },
  { id: "romantic_010", category: "Romantic", text: "Loving you has taught me…" },
  { id: "romantic_011", category: "Romantic", text: "If I could relive one moment with you, it would be…" },
  { id: "romantic_012", category: "Romantic", text: "You feel like home to me because…" },

  // ── Flirty ─────────────────────────────────────────────────────────────────
  { id: "flirty_001", category: "Flirty", text: "The first thing I ever noticed about you was…" },
  { id: "flirty_002", category: "Flirty", text: "You look absolutely irresistible when you…" },
  { id: "flirty_003", category: "Flirty", text: "I still get butterflies when you…" },
  { id: "flirty_004", category: "Flirty", text: "One thing I'd love to do with you tonight is…" },
  { id: "flirty_005", category: "Flirty", text: "My favorite way to be close to you is…" },
  { id: "flirty_006", category: "Flirty", text: "You drive me crazy (in the best way) when you…" },
  { id: "flirty_007", category: "Flirty", text: "If we had the whole place to ourselves, I'd…" },
  { id: "flirty_008", category: "Flirty", text: "The most attractive thing about you is…" },
  { id: "flirty_009", category: "Flirty", text: "I can't stop thinking about the way you…" },
  { id: "flirty_010", category: "Flirty", text: "Our next date night should definitely involve…" },
  { id: "flirty_011", category: "Flirty", text: "The look you give me that gets me every time is…" },
  { id: "flirty_012", category: "Flirty", text: "You're dangerously cute when you…" },

  // ── Deep ───────────────────────────────────────────────────────────────────
  { id: "deep_001", category: "Deep", text: "Something I've never told anyone but you is…" },
  { id: "deep_002", category: "Deep", text: "The fear I'm still working through is…" },
  { id: "deep_003", category: "Deep", text: "I feel most understood by you when…" },
  { id: "deep_004", category: "Deep", text: "Lately I've been wrestling with…" },
  { id: "deep_005", category: "Deep", text: "The person I most want to become is…" },
  { id: "deep_006", category: "Deep", text: "I feel most alive when…" },
  { id: "deep_007", category: "Deep", text: "Something that changed me forever was…" },
  { id: "deep_008", category: "Deep", text: "What I need more of right now is…" },
  { id: "deep_009", category: "Deep", text: "The hardest lesson I've ever learned is…" },
  { id: "deep_010", category: "Deep", text: "I feel safest with you when…" },
  { id: "deep_011", category: "Deep", text: "A part of myself I'm still learning to accept is…" },
  { id: "deep_012", category: "Deep", text: "The question I've been sitting with lately is…" },

  // ── Faith ──────────────────────────────────────────────────────────────────
  { id: "faith_001", category: "Faith", text: "God has taught me through you that…" },
  { id: "faith_002", category: "Faith", text: "I admire your faith because…" },
  { id: "faith_003", category: "Faith", text: "I want us to pray more about…" },
  { id: "faith_004", category: "Faith", text: "One way we can honor God together is…" },
  { id: "faith_005", category: "Faith", text: "I thank God for…" },
  { id: "faith_006", category: "Faith", text: "My favorite way we've grown spiritually together is…" },
  { id: "faith_007", category: "Faith", text: "A verse that's been on my heart lately is…" },
  { id: "faith_008", category: "Faith", text: "I see God's grace in our relationship when…" },
  { id: "faith_009", category: "Faith", text: "I feel spiritually connected to you when…" },
  { id: "faith_010", category: "Faith", text: "Something I'm trusting God with right now is…" },
  { id: "faith_011", category: "Faith", text: "I hope our family's faith looks like…" },
  { id: "faith_012", category: "Faith", text: "A prayer I keep praying for us is…" },

  // ── Gratitude ──────────────────────────────────────────────────────────────
  { id: "gratitude_001", category: "Gratitude", text: "Right now, I'm most grateful for…" },
  { id: "gratitude_002", category: "Gratitude", text: "Thank you for always…" },
  { id: "gratitude_003", category: "Gratitude", text: "I don't say it enough, but I appreciate…" },
  { id: "gratitude_004", category: "Gratitude", text: "One thing you did recently that meant a lot was…" },
  { id: "gratitude_005", category: "Gratitude", text: "I'm grateful we get to…" },
  { id: "gratitude_006", category: "Gratitude", text: "A small thing you do that makes my day is…" },
  { id: "gratitude_007", category: "Gratitude", text: "I feel lucky because…" },
  { id: "gratitude_008", category: "Gratitude", text: "Something about our life I never want to take for granted is…" },
  { id: "gratitude_009", category: "Gratitude", text: "The blessing I counted today was…" },
  { id: "gratitude_010", category: "Gratitude", text: "I appreciate the way you handle…" },
  { id: "gratitude_011", category: "Gratitude", text: "I'm thankful you're patient with me when…" },
  { id: "gratitude_012", category: "Gratitude", text: "Something you sacrificed for us that I noticed is…" },

  // ── Childhood ──────────────────────────────────────────────────────────────
  { id: "childhood_001", category: "Childhood", text: "My favorite childhood memory is…" },
  { id: "childhood_002", category: "Childhood", text: "As a kid, I always dreamed of…" },
  { id: "childhood_003", category: "Childhood", text: "The thing I got in the most trouble for was…" },
  { id: "childhood_004", category: "Childhood", text: "A tradition from my childhood I want to keep is…" },
  { id: "childhood_005", category: "Childhood", text: "Growing up, my family always…" },
  { id: "childhood_006", category: "Childhood", text: "The bravest thing I did as a kid was…" },
  { id: "childhood_007", category: "Childhood", text: "My childhood best friend and I used to…" },
  { id: "childhood_008", category: "Childhood", text: "Something I loved doing every summer was…" },
  { id: "childhood_009", category: "Childhood", text: "The person who shaped me most growing up was…" },
  { id: "childhood_010", category: "Childhood", text: "A smell or song that instantly takes me back is…" },
  { id: "childhood_011", category: "Childhood", text: "If I could tell my younger self one thing, it'd be…" },
  { id: "childhood_012", category: "Childhood", text: "The dream job I wanted as a kid was…" },

  // ── Marriage ───────────────────────────────────────────────────────────────
  { id: "marriage_001", category: "Marriage", text: "The best part of being married to you is…" },
  { id: "marriage_002", category: "Marriage", text: "Marriage has surprised me because…" },
  { id: "marriage_003", category: "Marriage", text: "Something we do really well as a team is…" },
  { id: "marriage_004", category: "Marriage", text: "I want our marriage to be known for…" },
  { id: "marriage_005", category: "Marriage", text: "The moment I felt most like a team with you was…" },
  { id: "marriage_006", category: "Marriage", text: "One thing I want to protect in our marriage is…" },
  { id: "marriage_007", category: "Marriage", text: "I'm most proud of us for…" },
  { id: "marriage_008", category: "Marriage", text: "A promise I would happily make to you again is…" },
  { id: "marriage_009", category: "Marriage", text: "Marriage has taught me to…" },
  { id: "marriage_010", category: "Marriage", text: "The habit I most want us to keep is…" },
  { id: "marriage_011", category: "Marriage", text: "Twenty years from now, I hope we can say…" },
  { id: "marriage_012", category: "Marriage", text: "What makes us work as a couple is…" },

  // ── Dating ─────────────────────────────────────────────────────────────────
  { id: "dating_001", category: "Dating", text: "Our first date was…" },
  { id: "dating_002", category: "Dating", text: "The moment I decided to ask you out (or say yes) was…" },
  { id: "dating_003", category: "Dating", text: "Back when we started dating, I loved…" },
  { id: "dating_004", category: "Dating", text: "The most nervous I ever was around you was…" },
  { id: "dating_005", category: "Dating", text: "The first gift you gave me that I still remember is…" },
  { id: "dating_006", category: "Dating", text: "If we recreated our first date, I'd change…" },
  { id: "dating_007", category: "Dating", text: "The song that defined our dating days is…" },
  { id: "dating_008", category: "Dating", text: "The first time I met your family, I…" },
  { id: "dating_009", category: "Dating", text: "I knew we were serious when…" },
  { id: "dating_010", category: "Dating", text: "A date we went on that I'll never forget is…" },
  { id: "dating_011", category: "Dating", text: "The butterflies I remember most were when…" },
  { id: "dating_012", category: "Dating", text: "Our early days reminded me of…" },

  // ── Family ─────────────────────────────────────────────────────────────────
  { id: "family_001", category: "Family", text: "The family tradition I treasure most is…" },
  { id: "family_002", category: "Family", text: "Something I learned from my parents is…" },
  { id: "family_003", category: "Family", text: "The family member who shaped me most is…" },
  { id: "family_004", category: "Family", text: "I hope our home always feels like…" },
  { id: "family_005", category: "Family", text: "A value I want our family to hold onto is…" },
  { id: "family_006", category: "Family", text: "The best advice a relative ever gave me was…" },
  { id: "family_007", category: "Family", text: "When our families get together, I love…" },
  { id: "family_008", category: "Family", text: "Something I want to do differently than my family is…" },
  { id: "family_009", category: "Family", text: "A holiday with family I'll always remember is…" },
  { id: "family_010", category: "Family", text: "The role I naturally play in my family is…" },
  { id: "family_011", category: "Family", text: "I feel most connected to family when…" },
  { id: "family_012", category: "Family", text: "The kind of family culture I dream of building is…" },

  // ── Parenting ──────────────────────────────────────────────────────────────
  { id: "parenting_001", category: "Parenting", text: "The kind of parent I hope to be is…" },
  { id: "parenting_002", category: "Parenting", text: "Something I really want to teach our kids is…" },
  { id: "parenting_003", category: "Parenting", text: "The kind of parent I think you'll be is…" },
  { id: "parenting_004", category: "Parenting", text: "A parenting moment I hope we handle well is…" },
  { id: "parenting_005", category: "Parenting", text: "The value I most want to pass on is…" },
  { id: "parenting_006", category: "Parenting", text: "I hope bedtimes in our home look like…" },
  { id: "parenting_007", category: "Parenting", text: "I hope our kids always feel…" },
  { id: "parenting_008", category: "Parenting", text: "Something my parents did that I want to repeat is…" },
  { id: "parenting_009", category: "Parenting", text: "The hardest part of parenting (or the thought of it) for me is…" },
  { id: "parenting_010", category: "Parenting", text: "A memory I can't wait to make with our kids is…" },
  { id: "parenting_011", category: "Parenting", text: "When our kids are grown, I hope they say…" },
  { id: "parenting_012", category: "Parenting", text: "The way I want us to show up for our kids is…" },

  // ── Future Dreams ──────────────────────────────────────────────────────────
  { id: "future_dreams_001", category: "Future Dreams", text: "In five years, I hope we…" },
  { id: "future_dreams_002", category: "Future Dreams", text: "The dream I'm almost too scared to say out loud is…" },
  { id: "future_dreams_003", category: "Future Dreams", text: "If money weren't an issue, we'd…" },
  { id: "future_dreams_004", category: "Future Dreams", text: "The home I picture for us someday has…" },
  { id: "future_dreams_005", category: "Future Dreams", text: "A goal I really want us to chase together is…" },
  { id: "future_dreams_006", category: "Future Dreams", text: "When we're older, I want to…" },
  { id: "future_dreams_007", category: "Future Dreams", text: "The legacy I want us to leave is…" },
  { id: "future_dreams_008", category: "Future Dreams", text: "Something I want to accomplish before I run out of time is…" },
  { id: "future_dreams_009", category: "Future Dreams", text: "I dream about the day we…" },
  { id: "future_dreams_010", category: "Future Dreams", text: "If we started something together, it'd be…" },
  { id: "future_dreams_011", category: "Future Dreams", text: "The future I imagine for us feels like…" },
  { id: "future_dreams_012", category: "Future Dreams", text: "One thing I hope never changes about us is…" },

  // ── Bucket List ────────────────────────────────────────────────────────────
  { id: "bucket_list_001", category: "Bucket List", text: "One place I have to see before I die is…" },
  { id: "bucket_list_002", category: "Bucket List", text: "A skill I've always wanted to learn is…" },
  { id: "bucket_list_003", category: "Bucket List", text: "Something daring I want us to try is…" },
  { id: "bucket_list_004", category: "Bucket List", text: "The concert or event I'd love us to attend is…" },
  { id: "bucket_list_005", category: "Bucket List", text: "A once-in-a-lifetime trip I dream of is…" },
  { id: "bucket_list_006", category: "Bucket List", text: "Something I want to check off this year is…" },
  { id: "bucket_list_007", category: "Bucket List", text: "An experience I really want us to share is…" },
  { id: "bucket_list_008", category: "Bucket List", text: "If we had a free weekend and no budget, we'd…" },
  { id: "bucket_list_009", category: "Bucket List", text: "A goal that both scares and excites me is…" },
  { id: "bucket_list_010", category: "Bucket List", text: "Something I want to do just for the story is…" },
  { id: "bucket_list_011", category: "Bucket List", text: "Before we're too old, let's…" },
  { id: "bucket_list_012", category: "Bucket List", text: "The adventure at the top of my list is…" },

  // ── Adventure ──────────────────────────────────────────────────────────────
  { id: "adventure_001", category: "Adventure", text: "The most adventurous thing we've done is…" },
  { id: "adventure_002", category: "Adventure", text: "An adrenaline rush I want to try is…" },
  { id: "adventure_003", category: "Adventure", text: "If we got lost on a road trip, I'd want to…" },
  { id: "adventure_004", category: "Adventure", text: "The wildest place I'd love to camp is…" },
  { id: "adventure_005", category: "Adventure", text: "Something spontaneous I want us to do is…" },
  { id: "adventure_006", category: "Adventure", text: "A challenge I'd love us to take on together is…" },
  { id: "adventure_007", category: "Adventure", text: "The best surprise adventure would be…" },
  { id: "adventure_008", category: "Adventure", text: "If we had a whole day off the grid, we'd…" },
  { id: "adventure_009", category: "Adventure", text: "An outdoor experience I dream about is…" },
  { id: "adventure_010", category: "Adventure", text: "The scariest but coolest thing I'd try is…" },
  { id: "adventure_011", category: "Adventure", text: "Let's finally say yes to…" },
  { id: "adventure_012", category: "Adventure", text: "The trip that would push us out of our comfort zone is…" },

  // ── Food ───────────────────────────────────────────────────────────────────
  { id: "food_001", category: "Food", text: "The meal I could happily eat every day is…" },
  { id: "food_002", category: "Food", text: "A dish I wish you'd make more often is…" },
  { id: "food_003", category: "Food", text: "Our go-to comfort food is…" },
  { id: "food_004", category: "Food", text: "The best meal we've ever shared was…" },
  { id: "food_005", category: "Food", text: "A restaurant I really want to take you to is…" },
  { id: "food_006", category: "Food", text: "If we opened a food truck, we'd sell…" },
  { id: "food_007", category: "Food", text: "The dessert I can never resist is…" },
  { id: "food_008", category: "Food", text: "A recipe I want us to master together is…" },
  { id: "food_009", category: "Food", text: "My guilty-pleasure snack is…" },
  { id: "food_010", category: "Food", text: "The food that tastes like home to me is…" },
  { id: "food_011", category: "Food", text: "On a lazy Sunday, I'd love for us to cook…" },
  { id: "food_012", category: "Food", text: "The most memorable thing we've ever eaten was…" },

  // ── Travel ─────────────────────────────────────────────────────────────────
  { id: "travel_001", category: "Travel", text: "The trip I'll never forget is…" },
  { id: "travel_002", category: "Travel", text: "The next place I want us to explore is…" },
  { id: "travel_003", category: "Travel", text: "My dream vacation looks like…" },
  { id: "travel_004", category: "Travel", text: "The best thing about traveling with you is…" },
  { id: "travel_005", category: "Travel", text: "A city I could happily get lost in is…" },
  { id: "travel_006", category: "Travel", text: "If we could live abroad for a year, I'd pick…" },
  { id: "travel_007", category: "Travel", text: "The souvenir I treasure most is…" },
  { id: "travel_008", category: "Travel", text: "A travel mishap we still laugh about is…" },
  { id: "travel_009", category: "Travel", text: "The kind of traveler you are is…" },
  { id: "travel_010", category: "Travel", text: "I want our passports to be full of…" },
  { id: "travel_011", category: "Travel", text: "A weekend getaway I'm quietly craving is…" },
  { id: "travel_012", category: "Travel", text: "The view I most want to see with you is…" },

  // ── Holidays ───────────────────────────────────────────────────────────────
  { id: "holidays_001", category: "Holidays", text: "My favorite holiday memory with you is…" },
  { id: "holidays_002", category: "Holidays", text: "A holiday tradition I want us to start is…" },
  { id: "holidays_003", category: "Holidays", text: "What I love most about the holidays is…" },
  { id: "holidays_004", category: "Holidays", text: "The best gift you ever gave me was…" },
  { id: "holidays_005", category: "Holidays", text: "On holiday mornings, I hope we always…" },
  { id: "holidays_006", category: "Holidays", text: "A holiday food I look forward to all year is…" },
  { id: "holidays_007", category: "Holidays", text: "The way our families celebrate differently is…" },
  { id: "holidays_008", category: "Holidays", text: "My favorite holiday to spend together is…" },
  { id: "holidays_009", category: "Holidays", text: "I want our future holidays to feel like…" },
  { id: "holidays_010", category: "Holidays", text: "The gift I'd love to give you someday is…" },
  { id: "holidays_011", category: "Holidays", text: "Decorating for the holidays with you is…" },
  { id: "holidays_012", category: "Holidays", text: "A holiday moment that made me feel loved was…" },

  // ── Communication ──────────────────────────────────────────────────────────
  { id: "communication_001", category: "Communication", text: "I feel most heard by you when…" },
  { id: "communication_002", category: "Communication", text: "Something I wish I could say more easily is…" },
  { id: "communication_003", category: "Communication", text: "The way you comfort me best is…" },
  { id: "communication_004", category: "Communication", text: "I tend to show love by…" },
  { id: "communication_005", category: "Communication", text: "When I go quiet, it usually means…" },
  { id: "communication_006", category: "Communication", text: "A conversation I've been wanting to have is…" },
  { id: "communication_007", category: "Communication", text: "I feel closest to you after we talk about…" },
  { id: "communication_008", category: "Communication", text: "The thing I most need to hear from you is…" },
  { id: "communication_009", category: "Communication", text: "I can tell you're really listening when…" },
  { id: "communication_010", category: "Communication", text: "Something I'm still learning about how you communicate is…" },
  { id: "communication_011", category: "Communication", text: "What helps me open up to you is…" },
  { id: "communication_012", category: "Communication", text: "A word or phrase that always reassures me is…" },

  // ── Conflict Resolution ────────────────────────────────────────────────────
  { id: "conflict_resolution_001", category: "Conflict Resolution", text: "After an argument, what I really need is…" },
  { id: "conflict_resolution_002", category: "Conflict Resolution", text: "I handle conflict best when…" },
  { id: "conflict_resolution_003", category: "Conflict Resolution", text: "Something I'm working on during disagreements is…" },
  { id: "conflict_resolution_004", category: "Conflict Resolution", text: "The way you make up with me that always works is…" },
  { id: "conflict_resolution_005", category: "Conflict Resolution", text: "When I get defensive, it's usually because…" },
  { id: "conflict_resolution_006", category: "Conflict Resolution", text: "I feel truly forgiven when you…" },
  { id: "conflict_resolution_007", category: "Conflict Resolution", text: "A disagreement we actually grew from was…" },
  { id: "conflict_resolution_008", category: "Conflict Resolution", text: "What I want to do differently next time we argue is…" },
  { id: "conflict_resolution_009", category: "Conflict Resolution", text: "I feel safe disagreeing with you because…" },
  { id: "conflict_resolution_010", category: "Conflict Resolution", text: "The words that help me calm down are…" },
  { id: "conflict_resolution_011", category: "Conflict Resolution", text: "To me, real forgiveness looks like…" },
  { id: "conflict_resolution_012", category: "Conflict Resolution", text: "One thing I could apologize for is…" },

  // ── Love Languages ─────────────────────────────────────────────────────────
  { id: "love_languages_001", category: "Love Languages", text: "I feel most loved when you…" },
  { id: "love_languages_002", category: "Love Languages", text: "The way I most naturally show love is…" },
  { id: "love_languages_003", category: "Love Languages", text: "A small gesture that means the world to me is…" },
  { id: "love_languages_004", category: "Love Languages", text: "I feel appreciated when you…" },
  { id: "love_languages_005", category: "Love Languages", text: "My love tank fills up when…" },
  { id: "love_languages_006", category: "Love Languages", text: "The kind of touch I crave most from you is…" },
  { id: "love_languages_007", category: "Love Languages", text: "Words that make me feel adored are…" },
  { id: "love_languages_008", category: "Love Languages", text: "Quality time with you looks like…" },
  { id: "love_languages_009", category: "Love Languages", text: "An act of service that melts me is…" },
  { id: "love_languages_010", category: "Love Languages", text: "A gift that would completely surprise me is…" },
  { id: "love_languages_011", category: "Love Languages", text: "I wish you knew that I feel loved when…" },
  { id: "love_languages_012", category: "Love Languages", text: "The way you make me feel chosen is…" },

  // ── Compliments ────────────────────────────────────────────────────────────
  { id: "compliments_001", category: "Compliments", text: "One thing I truly admire about you is…" },
  { id: "compliments_002", category: "Compliments", text: "You're incredibly good at…" },
  { id: "compliments_003", category: "Compliments", text: "I'm so proud of you for…" },
  { id: "compliments_004", category: "Compliments", text: "The world is better because you…" },
  { id: "compliments_005", category: "Compliments", text: "People are drawn to you because…" },
  { id: "compliments_006", category: "Compliments", text: "Something you don't give yourself enough credit for is…" },
  { id: "compliments_007", category: "Compliments", text: "Your best quality is…" },
  { id: "compliments_008", category: "Compliments", text: "You inspire me to…" },
  { id: "compliments_009", category: "Compliments", text: "I love bragging about you when…" },
  { id: "compliments_010", category: "Compliments", text: "The way you love other people shows me…" },
  { id: "compliments_011", category: "Compliments", text: "If I described you in three words, they'd be…" },
  { id: "compliments_012", category: "Compliments", text: "You're at your most beautiful when…" },

  // ── Favorites ──────────────────────────────────────────────────────────────
  { id: "favorites_001", category: "Favorites", text: "My favorite thing about mornings with you is…" },
  { id: "favorites_002", category: "Favorites", text: "My favorite way to unwind with you is…" },
  { id: "favorites_003", category: "Favorites", text: "My favorite memory of us this year is…" },
  { id: "favorites_004", category: "Favorites", text: "My favorite version of you is…" },
  { id: "favorites_005", category: "Favorites", text: "My favorite inside joke of ours is…" },
  { id: "favorites_006", category: "Favorites", text: "My favorite place we've ever been together is…" },
  { id: "favorites_007", category: "Favorites", text: "My favorite thing you cook is…" },
  { id: "favorites_008", category: "Favorites", text: "My favorite sound is you…" },
  { id: "favorites_009", category: "Favorites", text: "My favorite season to share with you is…" },
  { id: "favorites_010", category: "Favorites", text: "My favorite tradition we have is…" },
  { id: "favorites_011", category: "Favorites", text: "My favorite photo of us is the one where…" },
  { id: "favorites_012", category: "Favorites", text: "My favorite thing we do on weekends is…" },

  // ── Habits ─────────────────────────────────────────────────────────────────
  { id: "habits_001", category: "Habits", text: "A habit of yours I secretly love is…" },
  { id: "habits_002", category: "Habits", text: "A habit I'd love for us to build together is…" },
  { id: "habits_003", category: "Habits", text: "The habit I'm honestly trying to break is…" },
  { id: "habits_004", category: "Habits", text: "Every morning I like to…" },
  { id: "habits_005", category: "Habits", text: "A routine that keeps me grounded is…" },
  { id: "habits_006", category: "Habits", text: "A habit I've picked up from you is…" },
  { id: "habits_007", category: "Habits", text: "The nightly ritual I look forward to is…" },
  { id: "habits_008", category: "Habits", text: "A healthy habit I want us to start is…" },
  { id: "habits_009", category: "Habits", text: "My most ridiculous habit is probably…" },
  { id: "habits_010", category: "Habits", text: "A habit that makes our home feel good is…" },
  { id: "habits_011", category: "Habits", text: "One tiny habit that improves my whole day is…" },
  { id: "habits_012", category: "Habits", text: "A habit I hope we never lose is…" },

  // ── Daily Life ─────────────────────────────────────────────────────────────
  { id: "daily_life_001", category: "Daily Life", text: "My favorite part of an ordinary day with you is…" },
  { id: "daily_life_002", category: "Daily Life", text: "I'll gladly do the chores if you…" },
  { id: "daily_life_003", category: "Daily Life", text: "A small moment today I appreciated was…" },
  { id: "daily_life_004", category: "Daily Life", text: "The part of my day I most look forward to is…" },
  { id: "daily_life_005", category: "Daily Life", text: "Something ordinary that feels special with you is…" },
  { id: "daily_life_006", category: "Daily Life", text: "On a normal night, I love when we…" },
  { id: "daily_life_007", category: "Daily Life", text: "The little errand I secretly enjoy is…" },
  { id: "daily_life_008", category: "Daily Life", text: "What makes our home feel like home is…" },
  { id: "daily_life_009", category: "Daily Life", text: "A daily moment I never want to lose is…" },
  { id: "daily_life_010", category: "Daily Life", text: "The best part of coming home is…" },
  { id: "daily_life_011", category: "Daily Life", text: "A tiny thing you do around the house that I love is…" },
  { id: "daily_life_012", category: "Daily Life", text: "The soundtrack to our everyday life is…" },

  // ── Traditions ─────────────────────────────────────────────────────────────
  { id: "traditions_001", category: "Traditions", text: "A tradition I want us to keep forever is…" },
  { id: "traditions_002", category: "Traditions", text: "A brand-new tradition I'd love to start is…" },
  { id: "traditions_003", category: "Traditions", text: "The tradition that means the most to me is…" },
  { id: "traditions_004", category: "Traditions", text: "Every year I most look forward to…" },
  { id: "traditions_005", category: "Traditions", text: "A weekly tradition I cherish is…" },
  { id: "traditions_006", category: "Traditions", text: "A tradition from your family I've grown to love is…" },
  { id: "traditions_007", category: "Traditions", text: "On special occasions, we always…" },
  { id: "traditions_008", category: "Traditions", text: "A tradition I want our kids to have is…" },
  { id: "traditions_009", category: "Traditions", text: "The silliest tradition we have is…" },
  { id: "traditions_010", category: "Traditions", text: "A tradition I'd love to do every anniversary is…" },
  { id: "traditions_011", category: "Traditions", text: "A monthly ritual I'd love for us is…" },
  { id: "traditions_012", category: "Traditions", text: "The tradition that always brings us closer is…" },

  // ── Money ──────────────────────────────────────────────────────────────────
  { id: "money_001", category: "Money", text: "When it comes to money, my biggest hope is…" },
  { id: "money_002", category: "Money", text: "A financial goal I want us to reach is…" },
  { id: "money_003", category: "Money", text: "Something I'd happily splurge on for us is…" },
  { id: "money_004", category: "Money", text: "My money mindset growing up was…" },
  { id: "money_005", category: "Money", text: "I feel secure with you about money when…" },
  { id: "money_006", category: "Money", text: "A purchase I'll never regret is…" },
  { id: "money_007", category: "Money", text: "If we got an unexpected windfall, I'd want to…" },
  { id: "money_008", category: "Money", text: "The way I most want us to be generous is…" },
  { id: "money_009", category: "Money", text: "Something I really want us to save for is…" },
  { id: "money_010", category: "Money", text: "My relationship with money is changing because…" },
  { id: "money_011", category: "Money", text: "Being on the same page financially would mean…" },
  { id: "money_012", category: "Money", text: "A money habit I want us to build is…" },

  // ── Goals ──────────────────────────────────────────────────────────────────
  { id: "goals_001", category: "Goals", text: "A goal I'm chasing right now is…" },
  { id: "goals_002", category: "Goals", text: "A goal I really want us to reach together is…" },
  { id: "goals_003", category: "Goals", text: "Something I want to improve about myself is…" },
  { id: "goals_004", category: "Goals", text: "This year, I really want to…" },
  { id: "goals_005", category: "Goals", text: "A goal I gave up on that I want to revisit is…" },
  { id: "goals_006", category: "Goals", text: "The habit I need in order to reach my goal is…" },
  { id: "goals_007", category: "Goals", text: "To me, success looks like…" },
  { id: "goals_008", category: "Goals", text: "I feel most motivated when you…" },
  { id: "goals_009", category: "Goals", text: "A milestone I can't wait for us to celebrate is…" },
  { id: "goals_010", category: "Goals", text: "The dream I'm quietly working toward is…" },
  { id: "goals_011", category: "Goals", text: "One way you could help keep me accountable is…" },
  { id: "goals_012", category: "Goals", text: "The next step I need to take is…" },

  // ── Random ─────────────────────────────────────────────────────────────────
  { id: "random_001", category: "Random", text: "If we could have any superpower as a couple, it'd be…" },
  { id: "random_002", category: "Random", text: "The most random thing I love about you is…" },
  { id: "random_003", category: "Random", text: "If we won the lottery tomorrow, the first thing we'd do is…" },
  { id: "random_004", category: "Random", text: "If our pet could talk, they'd say…" },
  { id: "random_005", category: "Random", text: "The unofficial theme song of our relationship is…" },
  { id: "random_006", category: "Random", text: "If we swapped lives for a day, I'd…" },
  { id: "random_007", category: "Random", text: "A totally useless talent I have is…" },
  { id: "random_008", category: "Random", text: "If we were a famous duo, we'd be…" },
  { id: "random_009", category: "Random", text: "The strangest thing I find weirdly comforting is…" },
  { id: "random_010", category: "Random", text: "If I could teleport us anywhere right now, we'd be…" },
  { id: "random_011", category: "Random", text: "The most 'us' thing we've ever done is…" },
  { id: "random_012", category: "Random", text: "If our life had a mascot, it would be…" },

  // ── Seasonal ───────────────────────────────────────────────────────────────
  { id: "seasonal_001", category: "Seasonal", text: "My favorite thing about this season with you is…" },
  { id: "seasonal_002", category: "Seasonal", text: "In autumn, I most love when we…" },
  { id: "seasonal_003", category: "Seasonal", text: "On a snowy day, I want us to…" },
  { id: "seasonal_004", category: "Seasonal", text: "The first warm day of spring makes me want to…" },
  { id: "seasonal_005", category: "Seasonal", text: "A summer memory with you I cherish is…" },
  { id: "seasonal_006", category: "Seasonal", text: "This time of year always makes me feel…" },
  { id: "seasonal_007", category: "Seasonal", text: "A seasonal date I'd love to go on is…" },
  { id: "seasonal_008", category: "Seasonal", text: "The cozy nights I look forward to include…" },
  { id: "seasonal_009", category: "Seasonal", text: "Something I want us to do before this season ends is…" },
  { id: "seasonal_010", category: "Seasonal", text: "My favorite seasonal tradition with you is…" },
  { id: "seasonal_011", category: "Seasonal", text: "When the seasons change, I'm reminded that…" },
  { id: "seasonal_012", category: "Seasonal", text: "The season I fell for you in reminds me of…" },

  // ── Christian Marriage ─────────────────────────────────────────────────────
  { id: "christian_marriage_001", category: "Christian Marriage", text: "The way I see Christ's love in our marriage is…" },
  { id: "christian_marriage_002", category: "Christian Marriage", text: "I want to serve you the way Jesus would by…" },
  { id: "christian_marriage_003", category: "Christian Marriage", text: "A scripture I'd choose for our marriage is…" },
  { id: "christian_marriage_004", category: "Christian Marriage", text: "I'm praying for our marriage to grow in…" },
  { id: "christian_marriage_005", category: "Christian Marriage", text: "The way God has used our marriage to grow me is…" },
  { id: "christian_marriage_006", category: "Christian Marriage", text: "I want us to lead our home with…" },
  { id: "christian_marriage_007", category: "Christian Marriage", text: "In our marriage, grace looks like…" },
  { id: "christian_marriage_008", category: "Christian Marriage", text: "I feel God's presence in our relationship when…" },
  { id: "christian_marriage_009", category: "Christian Marriage", text: "A spiritual goal for us as a couple is…" },
  { id: "christian_marriage_010", category: "Christian Marriage", text: "I want our marriage to point others to…" },
  { id: "christian_marriage_011", category: "Christian Marriage", text: "Forgiving each other the way God forgives us means…" },
  { id: "christian_marriage_012", category: "Christian Marriage", text: "The way we can keep God at the center is…" },
];

// Ordered category list (for a future category picker).
export const FINISH_SENTENCE_CATEGORIES: FinishSentenceCategory[] = [
  "Funny", "Romantic", "Flirty", "Deep", "Faith", "Gratitude", "Childhood",
  "Marriage", "Dating", "Family", "Parenting", "Future Dreams", "Bucket List",
  "Adventure", "Food", "Travel", "Holidays", "Communication", "Conflict Resolution",
  "Love Languages", "Compliments", "Favorites", "Habits", "Daily Life", "Traditions",
  "Money", "Goals", "Random", "Seasonal", "Christian Marriage",
];

// ── Filtering helpers (future category selection plugs in here — no game logic
//    change needed; the draw already accepts an injected id order). ────────────
export function promptsByCategory(category: FinishSentenceCategory): FinishSentencePrompt[] {
  return FINISH_SENTENCE_PROMPTS.filter(p => p.category === category);
}

export function promptIdsByCategory(category: FinishSentenceCategory): string[] {
  return promptsByCategory(category).map(p => p.id);
}

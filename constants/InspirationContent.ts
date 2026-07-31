// ── Today's Inspiration — Content Library ─────────────────────────────────────
// Today's Inspiration is a dynamic, multi-category content hub — NOT a quote
// generator. Each day a category is picked at random (deterministically per
// day, so both partners match) and never repeats the previous day; see
// selectInspirationItem below. Manual refresh re-rolls to a different category
// (selectRandomInspirationItem). Add items freely to any pool — the more
// entries a category has, the rarer repeats become.
//
// ADDING A NEW CATEGORY is fully additive — no UI changes needed:
//   1. Add the id to `InspirationItemType` below.
//   2. Add its content array + register it in `POOLS`.
//   3. Add it to FAITH_CYCLE / NON_FAITH_CYCLE so it enters the rotation.
//   4. Add a theme (label + emoji + color) in constants/inspirationCategories.ts.
// The card (components/InspirationCard.tsx) renders the pill emoji/label/color
// straight from that theme, so a new category "just works."
//
// CONTENT RULES: every entry must strengthen the relationship, encourage
// communication, deepen faith, inspire growth, teach something useful, or
// prompt action. No movie/song/celebrity quotes, no generic non-relationship
// motivation. Only `verse` and `quote` are rendered as quotations (marks +
// attribution); every other category renders as a clean statement/prompt.
// ──────────────────────────────────────────────────────────────────────────────

export type InspirationItemType =
  | "verse"          // Bible Verse
  | "quote"          // Relationship Quotes
  | "fact"           // Couple Facts
  | "growth"         // Growth
  | "humor"          // Couple Humor
  | "psychology"     // Relationship Psychology
  | "love_tip"       // Love Tips
  | "kindness"       // Random Act of Kindness
  | "date_night"     // Date Night Inspiration
  | "wisdom"         // Marriage Wisdom
  | "love_language"  // Love Languages
  | "win"            // Relationship Wins
  | "this_or_that"   // This or That
  | "communication"  // Communication Tip
  | "mission"        // Weekly Mini Mission
  | "prayer"         // Prayer Prompt (faith couples only)
  | "gratitude"      // Gratitude Prompt
  | "conflict"       // Conflict Resolution Tip
  | "seasonal";      // Seasonal Inspiration

export type InspirationItem = {
  type:          InspirationItemType;
  content:       string;
  reference:     string;
  fullPassage?:  string;
  question:      string;
};

export type SeasonalItem = InspirationItem & {
  season: "christmas" | "valentines" | "easter" | "newyear";
};

// ── Emoji-free copy (GLOBAL RULE) ─────────────────────────────────────────────
// Today's Inspiration is intentionally emoji-free — emphasis comes from
// typography, spacing, bold text and clean punctuation, never decorative emoji
// (timeless/premium, not social-media). This sanitizer is the single
// enforcement point: every generator return AND every read path routes content
// through it, so no quote, prompt, reflection, question or scripture can ever
// surface an emoji — including future content and any legacy Firestore/saved
// records. Typographic punctuation (— – “ ” ‘ ’ …) is preserved; only
// pictographic/symbol emoji, variation selectors, ZWJ and skin-tone modifiers
// are removed, then the spacing left behind is repaired.
const INSPIRATION_EMOJI_RE =
  /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{1F1E6}-\u{1F1FF}\u{FE00}-\u{FE0F}\u{1F3FB}-\u{1F3FF}\u{200D}\u{20E3}\u{FE0F}\u{203C}\u{2049}]/gu;

export function stripInspirationEmoji(s: string): string {
  if (!s) return s;
  return s
    .replace(INSPIRATION_EMOJI_RE, "")
    .replace(/[ \t]{2,}/g, " ")       // collapse the gap left where an emoji sat
    .replace(/ +([,.;:!?])/g, "$1")   // never a space before punctuation
    .replace(/[ \t]+$/gm, "")          // trailing spaces per line
    .trim();
}

// Return a copy of an item with every user-facing text field emoji-free.
export function sanitizeInspirationItem<T extends InspirationItem>(item: T): T {
  const cleaned: T = {
    ...item,
    content:   stripInspirationEmoji(item.content),
    reference: stripInspirationEmoji(item.reference),
    question:  stripInspirationEmoji(item.question),
  };
  if (item.fullPassage != null) cleaned.fullPassage = stripInspirationEmoji(item.fullPassage);
  return cleaned;
}

// ── Bible Verses ───────────────────────────────────────────────────────────────

export const VERSES: InspirationItem[] = [
  {
    type:    "verse",
    content: "Love is patient, love is kind. It does not envy, it does not boast, it is not proud.",
    reference: "— 1 Corinthians 13:4",
    fullPassage:
      "Love is patient, love is kind. It does not envy, it does not boast, it is not proud. It does not dishonor others, it is not self-seeking, it is not easily angered, it keeps no record of wrongs. Love does not delight in evil but rejoices with the truth. It always protects, always trusts, always hopes, always perseveres. Love never fails.",
    question: "Which of these qualities — patience, kindness, or hope — is your strongest right now, and which do you want to grow in together?",
  },
  {
    type:    "verse",
    content: "Two are better than one, because they have a good return for their labor.",
    reference: "— Ecclesiastes 4:9",
    fullPassage:
      "Two are better than one, because they have a good return for their labor: If either of them falls down, one can help the other up. But pity anyone who falls and has no one to help them up. Also, if two lie down together, they will keep warm. But how can one keep warm alone? Though one may be overpowered, two can defend themselves. A cord of three strands is not quickly broken.",
    question: "In what area of life has our partnership made the biggest difference this year?",
  },
  {
    type:    "verse",
    content: "Above all, love each other deeply, because love covers over a multitude of sins.",
    reference: "— 1 Peter 4:8",
    fullPassage:
      "The end of all things is near. Therefore be alert and of sober mind so that you may pray. Above all, love each other deeply, because love covers over a multitude of sins. Offer hospitality to one another without grumbling. Each of you should use whatever gift you have received to serve others, as faithful stewards of God's grace in its various forms.",
    question: "Is there something from this week where you felt loved or needed to feel more loved?",
  },
  {
    type:    "verse",
    content: "Be kind and compassionate to one another, forgiving each other, just as in Christ God forgave you.",
    reference: "— Ephesians 4:32",
    fullPassage:
      "Get rid of all bitterness, rage and anger, brawling and slander, along with every form of malice. Be kind and compassionate to one another, forgiving each other, just as in Christ God forgave you. Follow God's example, therefore, as dearly loved children and walk in the way of love, just as Christ loved us and gave himself up for us as a fragrant offering and sacrifice to God.",
    question: "Is there something you've been holding onto that we should lay down together today?",
  },
  {
    type:    "verse",
    content: "Bear with each other and forgive one another if any of you has a grievance against someone. Forgive as the Lord forgave you.",
    reference: "— Colossians 3:13",
    fullPassage:
      "Therefore, as God's chosen people, holy and dearly loved, clothe yourselves with compassion, kindness, humility, gentleness and patience. Bear with each other and forgive one another if any of you has a grievance against someone. Forgive as the Lord forgave you. And over all these virtues put on love, which binds them all together in perfect unity.",
    question: "What does forgiveness look like in practice in our relationship — do we need to work on anything together?",
  },
  {
    type:    "verse",
    content: "Let all that you do be done in love.",
    reference: "— 1 Corinthians 16:14",
    fullPassage:
      "Be on your guard; stand firm in the faith; be courageous; be strong. Do everything in love. Now I urge you, brothers and sisters — you know that the household of Stephanas were the first converts in Achaia, and they have devoted themselves to the service of the Lord's people. I urge you to submit to such people and to everyone who joins in the work and labors at it.",
    question: "What's one thing we do routinely that we could approach with more intentional love this week?",
  },
  {
    type:    "verse",
    content: "It always protects, always trusts, always hopes, always perseveres. Love never fails.",
    reference: "— 1 Corinthians 13:7–8",
    fullPassage:
      "Love is patient, love is kind. It does not envy, it does not boast, it is not proud. It does not dishonor others, it is not self-seeking, it is not easily angered, it keeps no record of wrongs. Love does not delight in evil but rejoices with the truth. It always protects, always trusts, always hopes, always perseveres. Love never fails. But where there are prophecies, they will cease; where there are tongues, they will be stilled; where there is knowledge, it will pass away.",
    question: "Which of the four — protect, trust, hope, persevere — feels most important to our relationship right now?",
  },
  {
    type:    "verse",
    content: "Let love be genuine. Abhor what is evil; hold fast to what is good.",
    reference: "— Romans 12:9",
    fullPassage:
      "Let love be genuine. Abhor what is evil; hold fast to what is good. Love one another with brotherly affection. Outdo one another in showing honor. Do not be slothful in zeal, be fervent in spirit, serve the Lord. Rejoice in hope, be patient in tribulation, be constant in prayer. Contribute to the needs of the saints and seek to show hospitality.",
    question: "What does genuinely loving each other look like for us right now — not perfectly, but authentically?",
  },
  {
    type:    "verse",
    content: "And above all these put on love, which binds everything together in perfect harmony.",
    reference: "— Colossians 3:14",
    fullPassage:
      "Put on then, as God's chosen ones, holy and beloved, compassionate hearts, kindness, humility, meekness, and patience, bearing with one another and, if one has a complaint against another, forgiving each other; as the Lord has forgiven you, so you also must forgive. And above all these put on love, which binds everything together in perfect harmony. And let the peace of Christ rule in your hearts, to which indeed you were called in one body. And be thankful.",
    question: "What's one habit we could build that would bring more peace and harmony into our home?",
  },
  {
    type:    "verse",
    content: "A cord of three strands is not quickly broken.",
    reference: "— Ecclesiastes 4:12",
    fullPassage:
      "Two are better than one, because they have a good return for their labor: If either of them falls down, one can help the other up. But pity anyone who falls and has no one to help them up. Also, if two lie down together, they will keep warm. But how can one keep warm alone? Though one may be overpowered, two can defend themselves. A cord of three strands is not quickly broken.",
    question: "How are we intentionally including faith as the third strand in our relationship?",
  },
  {
    type:    "verse",
    content: "Be devoted to one another in love. Honor one another above yourselves.",
    reference: "— Romans 12:10",
    fullPassage:
      "Love must be sincere. Hate what is evil; cling to what is good. Be devoted to one another in love. Honor one another above yourselves. Never be lacking in zeal, but keep your spiritual fervor, serving the Lord. Be joyful in hope, patient in affliction, faithful in prayer. Share with the Lord's people who are in need. Practice hospitality.",
    question: "What's one small way we could honor each other more intentionally this week?",
  },
  {
    type:    "verse",
    content: "He who finds a wife finds a good thing and obtains favor from the Lord.",
    reference: "— Proverbs 18:22",
    fullPassage:
      "He who finds a wife finds a good thing and obtains favor from the Lord. A poor man's request is always ignored, but the rich man's rude reply is thought very wise. A true friend sticks closer than one's own family.",
    question: "What's something you're grateful for in your partner that you haven't said out loud recently?",
  },
  {
    type:    "verse",
    content: "Walk in love, as Christ loved us and gave himself up for us.",
    reference: "— Ephesians 5:2",
    fullPassage:
      "Therefore be imitators of God, as beloved children. And walk in love, as Christ loved us and gave himself up for us, a fragrant offering and sacrifice to God. But sexual immorality and all impurity or covetousness must not even be named among you, as is proper among saints. Let there be no filthiness nor foolish talk nor crude joking, which are out of place, but instead let there be thanksgiving.",
    question: "What does sacrificial love look like in the small, everyday moments of our relationship?",
  },
  {
    type:    "verse",
    content: "Rejoice with those who rejoice; mourn with those who mourn.",
    reference: "— Romans 12:15",
    fullPassage:
      "Rejoice with those who rejoice; mourn with those who mourn. Live in harmony with one another. Do not be proud, but be willing to associate with people of low position. Do not be conceited. Do not repay anyone evil for evil. Be careful to do what is right in the eyes of everyone. If it is possible, as far as it depends on you, live at peace with everyone.",
    question: "Is there something your partner is carrying right now that you want to share in — a burden or a joy?",
  },
  {
    type:    "verse",
    content: "Do nothing out of selfish ambition or vain conceit, but in humility consider others better than yourselves.",
    reference: "— Philippians 2:3",
    fullPassage:
      "Do nothing out of selfish ambition or vain conceit. Rather, in humility value others above yourselves, not looking to your own interests but each of you to the interests of the others. In your relationships with one another, have the same mindset as Christ Jesus: Who, being in very nature God, did not consider equality with God something to be used to his own advantage; rather, he made himself nothing by taking the very nature of a servant.",
    question: "In what part of our relationship do we need to grow in putting the other first?",
  },
  {
    type:    "verse",
    content: "For where two or three gather in my name, there am I with them.",
    reference: "— Matthew 18:20",
    fullPassage:
      "Again, truly I tell you that if two of you on earth agree about anything they ask for, it will be done for them by my Father in heaven. For where two or three gather in my name, there am I with them.",
    question: "How often do we pray together, and is there something specific we should be bringing to God as a couple?",
  },
  {
    type:    "verse",
    content: "And let the peace of Christ rule in your hearts, since as members of one body you were called to peace.",
    reference: "— Colossians 3:15",
    fullPassage:
      "And let the peace of Christ rule in your hearts, since as members of one body you were called to peace. And be thankful. Let the message of Christ dwell among you richly as you teach and admonish one another with all wisdom through psalms, hymns, and songs from the Spirit, singing to God with gratitude in your hearts. And whatever you do, whether in word or deed, do it all in the name of the Lord Jesus, giving thanks to God the Father through him.",
    question: "What does peace in our home feel like, and what disrupts it most? How can we protect it together?",
  },
  {
    type:    "verse",
    content: "Trust in the Lord with all your heart and lean not on your own understanding.",
    reference: "— Proverbs 3:5",
    fullPassage:
      "Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight. Do not be wise in your own eyes; fear the Lord and shun evil. This will bring health to your body and nourishment to your bones.",
    question: "Is there a decision or challenge we're facing right now where we need to trust God more than our own plan?",
  },
  {
    type:    "verse",
    content: "May the Lord make your love increase and overflow for each other and for everyone else.",
    reference: "— 1 Thessalonians 3:12",
    fullPassage:
      "Now may our God and Father himself and our Lord Jesus clear the way for us to come to you. May the Lord make your love increase and overflow for each other and for everyone else, just as ours does for you. May he strengthen your hearts so that you will be blameless and holy in the presence of our God and Father when our Lord Jesus comes with all his holy ones.",
    question: "How is our love for each other overflowing into the way we treat other people — our family, friends, community?",
  },
  {
    type:    "verse",
    content: "Give thanks in all circumstances; for this is God's will for you in Christ Jesus.",
    reference: "— 1 Thessalonians 5:18",
    fullPassage:
      "Rejoice always, pray continually, give thanks in all circumstances; for this is God's will for you in Christ Jesus. Do not quench the Spirit. Do not treat prophecies with contempt but test them all; hold on to what is good, reject every kind of evil.",
    question: "What is one thing about your partner or your relationship that you're genuinely thankful for today?",
  },
  {
    type:    "verse",
    content: "I can do all this through him who gives me strength.",
    reference: "— Philippians 4:13",
    fullPassage:
      "I am not saying this because I am in need, for I have learned to be content whatever the circumstances. I know what it is to be in need, and I know what it is to have plenty. I have learned the secret of being content in any and every situation, whether well fed or hungry, whether living in plenty or in want. I can do all this through him who gives me strength.",
    question: "What challenge are we facing right now where we need to lean on God's strength rather than our own?",
  },
  {
    type:    "verse",
    content: "Her children arise and call her blessed; her husband also, and he praises her.",
    reference: "— Proverbs 31:28",
    fullPassage:
      "She is clothed with strength and dignity; she can laugh at the days to come. She speaks with wisdom, and faithful instruction is on her tongue. She watches over the affairs of her household and does not eat the bread of idleness. Her children arise and call her blessed; her husband also, and he praises her: 'Many women do noble things, but you surpass them all.'",
    question: "When did you last genuinely praise your partner out loud — what do you most admire about them right now?",
  },
  {
    type:    "verse",
    content: "Delight yourself in the Lord, and he will give you the desires of your heart.",
    reference: "— Psalm 37:4",
    fullPassage:
      "Do not fret because of those who are evil or be envious of those who do wrong; for like the grass they will soon wither, like green plants they will soon die away. Trust in the Lord and do good; dwell in the land and enjoy safe pasture. Take delight in the Lord, and he will give you the desires of your heart. Commit your way to the Lord; trust in him and he will do this: He will make your righteous reward shine like the dawn.",
    question: "What's a shared dream or desire we've been praying for together — and how are we trusting God with it?",
  },
  {
    type:    "verse",
    content: "Many waters cannot quench love; rivers cannot sweep it away.",
    reference: "— Song of Solomon 8:7",
    fullPassage:
      "Place me like a seal over your heart, like a seal on your arm; for love is as strong as death, its jealousy unyielding as the grave. It burns like blazing fire, like a mighty flame. Many waters cannot quench love; rivers cannot sweep it away. If one were to give all the wealth of one's house for love, it would be utterly scorned.",
    question: "What 'many waters' have we faced together — and how has it made our love stronger?",
  },
  {
    type:    "verse",
    content: "Therefore what God has joined together, let no one separate.",
    reference: "— Mark 10:9",
    fullPassage:
      "Some Pharisees came and tested him by asking, 'Is it lawful for a man to divorce his wife?' 'What did Moses command you?' he replied. They said, 'Moses permitted a man to write a certificate of divorce and send her away.' 'It was because your hearts were hard that Moses wrote you this law,' Jesus replied. 'But at the beginning of creation God made them male and female. For this reason a man will leave his father and mother and be united to his wife, and the two will become one flesh. So they are no longer two, but one flesh. Therefore what God has joined together, let no one separate.'",
    question: "How does knowing God brought us together shape the way we approach difficulties in our relationship?",
  },
  {
    type:    "verse",
    content: "Husbands, love your wives, just as Christ loved the church and gave himself up for her.",
    reference: "— Ephesians 5:25",
    fullPassage:
      "Wives, submit yourselves to your own husbands as you do to the Lord. For the husband is the head of the wife as Christ is the head of the church, his body, of which he is the Savior. Now as the church submits to the Lord, so also wives should submit to their husbands in everything. Husbands, love your wives, just as Christ loved the church and gave himself up for her to make her holy, cleansing her by the washing with water through the word, and to present her to himself as a radiant church, without stain or wrinkle or any other blemish, but holy and blameless.",
    question: "What does self-giving, servant-hearted love look like practically in our relationship this week?",
  },
  {
    type:    "verse",
    content: "The Lord your God is with you, the Mighty Warrior who saves. He will take great delight in you.",
    reference: "— Zephaniah 3:17",
    fullPassage:
      "The Lord your God is with you, the Mighty Warrior who saves. He will take great delight in you; in his love he will no longer rebuke you, but will rejoice over you with singing.",
    question: "How does it change the way you love your partner knowing that God rejoices over both of you?",
  },
  {
    type:    "verse",
    content: "In the same way, husbands should love their wives as their own bodies. He who loves his wife loves himself.",
    reference: "— Ephesians 5:28",
    fullPassage:
      "In this same way, husbands ought to love their wives as their own bodies. He who loves his wife loves himself. After all, no one ever hated their own body, but they feed and care for their body, just as Christ does the church — for we are members of his body. 'For this reason a man will leave his father and mother and be united to his wife, and the two will become one flesh.' This is a profound mystery — but I am talking about Christ and the church. However, each one of you also must love his wife as he loves himself, and the wife must respect her husband.",
    question: "Are there any areas where one of us isn't feeling fully cared for? How can we address that this week?",
  },
  {
    type:    "verse",
    content: "Do not conform to the pattern of this world, but be transformed by the renewing of your mind.",
    reference: "— Romans 12:2",
    fullPassage:
      "Therefore, I urge you, brothers and sisters, in view of God's mercy, to offer your bodies as a living sacrifice, holy and pleasing to God — this is your true and proper worship. Do not conform to the pattern of this world, but be transformed by the renewing of your mind. Then you will be able to test and approve what God's will is — his good, pleasing and perfect will.",
    question: "What cultural messages about relationships are we resisting together, and how are we building something different?",
  },
  {
    type:    "verse",
    content: "And my God will meet all your needs according to the riches of his glory in Christ Jesus.",
    reference: "— Philippians 4:19",
    fullPassage:
      "I rejoice greatly in the Lord that at last you renewed your concern for me. Indeed, you were concerned, but you had no opportunity to show it. I am not saying this because I am in need, for I have learned to be content whatever the circumstances. I know what it is to be in need, and I know what it is to have plenty. I have learned the secret of being content in any and every situation, whether well fed or hungry, whether living in plenty or in want. I can do all this through him who gives me strength. Yet it was good of you to share in my troubles. And my God will meet all your needs according to the riches of his glory in Christ Jesus.",
    question: "What need in your life right now — emotional, relational, practical — are you trusting God and each other to meet?",
  },
];

// ── Relationship & Marriage Quotes ────────────────────────────────────────────

export const QUOTES: InspirationItem[] = [
  {
    type:      "quote",
    content:   "A great marriage is not when the 'perfect couple' comes together. It is when an imperfect couple learns to enjoy their differences.",
    reference: "— Dave Meurer",
    question:  "What's one difference between us that you've come to appreciate rather than just tolerate?",
  },
  {
    type:      "quote",
    content:   "Love is not gazing at each other, but looking outward together in the same direction.",
    reference: "— Antoine de Saint-Exupéry",
    question:  "What's a shared direction, dream, or goal we want to pursue together in the next year?",
  },
  {
    type:      "quote",
    content:   "The most important thing in the world is family and love.",
    reference: "— John Wooden",
    question:  "How are we actively protecting what matters most to us — our relationship, our family, our values?",
  },
  {
    type:      "quote",
    content:   "Being deeply loved by someone gives you strength, while loving someone deeply gives you courage.",
    reference: "— Lao Tzu",
    question:  "In what part of your life does being loved by your partner give you the most strength or courage?",
  },
  {
    type:      "quote",
    content:   "In all the world, there is no heart for me like yours. In all the world, there is no love for you like mine.",
    reference: "— Maya Angelou",
    question:  "What is something unique about your love for your partner that you've never quite put into words?",
  },
  {
    type:      "quote",
    content:   "Love is a decision, it is a judgment, it is a promise. If love were only a feeling, there would be no basis for the promise to love each other forever.",
    reference: "— Erich Fromm",
    question:  "When has love felt more like a decision than a feeling for you — and how did choosing it change things?",
  },
  {
    type:      "quote",
    content:   "A successful marriage requires falling in love many times, always with the same person.",
    reference: "— Mignon McLaughlin",
    question:  "When was the last time you felt a fresh wave of love for your partner? What brought it on?",
  },
  {
    type:      "quote",
    content:   "There is no more lovely, friendly, and charming relationship, communion or company than a good marriage.",
    reference: "— Martin Luther",
    question:  "What makes our relationship feel like a genuine friendship — and how can we deepen that?",
  },
  {
    type:      "quote",
    content:   "The quality of your relationships determines the quality of your life.",
    reference: "— Esther Perel",
    question:  "If you graded the quality of our relationship today, what would the score be — and what would move it higher?",
  },
  {
    type:      "quote",
    content:   "We are most alive in those moments when our hearts are conscious of our treasures.",
    reference: "— Thornton Wilder",
    question:  "What are the treasures in your relationship that you want to be more conscious of every day?",
  },
  {
    type:      "quote",
    content:   "Love recognizes no barriers. It jumps hurdles, leaps fences, penetrates walls to arrive at its destination full of hope.",
    reference: "— Maya Angelou",
    question:  "What barriers — stress, distance, busy seasons — are currently between us, and how do we cross them together?",
  },
  {
    type:      "quote",
    content:   "The goal in marriage is not to think alike, but to think together.",
    reference: "— Robert C. Dodds",
    question:  "Is there a decision we're approaching right now where we need to think more as a team?",
  },
  {
    type:      "quote",
    content:   "Happy marriages begin when we marry the ones we love, and they blossom when we love the ones we marry.",
    reference: "— Tom Mullen",
    question:  "What's something you've learned to love about your partner that surprised you early in your relationship?",
  },
  {
    type:      "quote",
    content:   "The best relationships are the ones where you can be completely yourself, and that person still wants you.",
    reference: "— Relationship Research",
    question:  "Do you feel fully free to be yourself in our relationship? Is there any area where you hold back?",
  },
  {
    type:      "quote",
    content:   "Never stop dating your spouse.",
    reference: "— Relationship Research",
    question:  "When was our last real date — and what kind of date would you love to plan together this month?",
  },
  {
    type:      "quote",
    content:   "It's not about having the perfect relationship. It's about finding someone who matches you and will go through everything and anything with you.",
    reference: "— Relationship Research",
    question:  "What does 'going through everything together' mean to you — how have we lived that out?",
  },
  {
    type:      "quote",
    content:   "Love is not about possession. Love is about appreciation.",
    reference: "— Osho",
    question:  "What do you most appreciate about your partner that you want them to hear today?",
  },
  {
    type:      "quote",
    content:   "True love is not a strong, fiery, impetuous passion. It is, on the contrary, an element calm and deep.",
    reference: "— Ellen G. White",
    question:  "When you strip away the exciting moments, what is the quiet foundation your love is built on?",
  },
  {
    type:      "quote",
    content:   "The most powerful relationship you will ever have is the relationship with yourself — and the second most powerful is the one you choose every day with your partner.",
    reference: "— Relationship Research",
    question:  "How is your relationship with yourself right now — and how does that affect the way you show up for each other?",
  },
  {
    type:      "quote",
    content:   "Real love is not about the big gestures. It's about ten thousand ordinary moments of choosing each other.",
    reference: "— Relationship Research",
    question:  "What ordinary moment from this week was actually a quiet act of love?",
  },
  {
    type:      "quote",
    content:   "A relationship is not something you maintain once you have it — it's something you cultivate every single day.",
    reference: "— Dr. John Gottman",
    question:  "What's one small thing we could do daily that would make our relationship feel more cultivated and intentional?",
  },
  {
    type:      "quote",
    content:   "The couples that last aren't the ones who never fight — they're the ones who repair quickly and with kindness.",
    reference: "— Dr. John Gottman",
    question:  "How quickly do we repair after a disagreement — and what does repair look like for us at our best?",
  },
  {
    type:      "quote",
    content:   "Vulnerability is the birthplace of love, belonging, joy, courage, empathy, and creativity.",
    reference: "— Brené Brown",
    question:  "Is there something you've been wanting to share with your partner but haven't felt safe enough to say yet?",
  },
  {
    type:      "quote",
    content:   "A happy marriage is the union of two good forgivers.",
    reference: "— Robert Quillen",
    question:  "Are we quick to forgive each other — or is there something lingering that we should clear the air about?",
  },
  {
    type:      "quote",
    content:   "To love someone long-term is to attend a thousand funerals of the person they used to be.",
    reference: "— Heidi Priebe",
    question:  "How have we each changed since we got together — and how have we made space for each other to grow?",
  },
  {
    type:      "quote",
    content:   "There is no remedy for love but to love more.",
    reference: "— Henry David Thoreau",
    question:  "When our relationship feels strained, what's one way we can choose to love more rather than love less?",
  },
  {
    type:      "quote",
    content:   "Treasure your relationships, not your possessions.",
    reference: "— Anthony J. D'Angelo",
    question:  "How are we spending our time — and does it reflect that we treasure our relationship above things?",
  },
  {
    type:      "quote",
    content:   "The secret to staying together is wanting to stay together.",
    reference: "— Relationship Research",
    question:  "Why do you want to stay with your partner — not because you have to, but because you choose to?",
  },
  {
    type:      "quote",
    content:   "Love grows by giving. The love we give away is the only love we keep.",
    reference: "— Elbert Hubbard",
    question:  "What acts of giving — time, attention, kindness — have felt most meaningful in our relationship recently?",
  },
  {
    type:      "quote",
    content:   "Coming together is a beginning, staying together is progress, and working together is success.",
    reference: "— Henry Ford",
    question:  "What are we building together right now — and are we working on it as a true team?",
  },
  {
    type:      "quote",
    content:   "You come to love not by finding the perfect person, but by seeing an imperfect person perfectly.",
    reference: "— Sam Keen",
    question:  "What does seeing your partner 'perfectly' — fully, with all their complexity — feel like to you?",
  },
  {
    type:      "quote",
    content:   "The art of love is largely the art of persistence.",
    reference: "— Albert Ellis",
    question:  "Where does our relationship need the most persistence right now — and are we showing up for it?",
  },
  {
    type:      "quote",
    content:   "Be the love you wish to see in your relationship.",
    reference: "— Relationship Research",
    question:  "If your partner fully received the kind of love you give, what would their life feel like?",
  },
];

// ── Marriage & Relationship Fun Facts ─────────────────────────────────────────

export const FACTS: InspirationItem[] = [
  {
    type:      "fact",
    content:   "Couples who laugh together have been shown to report greater relationship satisfaction and emotional intimacy than those who don't share humor.",
    reference: "Source: University of North Carolina Relationship Research",
    question:  "What's something that reliably makes both of us laugh — and how can we bring more of that into everyday life?",
  },
  {
    type:      "fact",
    content:   "Research shows that a 20-second hug releases oxytocin — the bonding hormone — and can lower stress levels for both partners.",
    reference: "Source: Touch Research Institute, University of Miami",
    question:  "How often do we make time for physical connection like hugging or holding hands — and does it feel like enough?",
  },
  {
    type:      "fact",
    content:   "Couples who have at least one weekly 'date night' report 3.5 times higher relationship satisfaction than those who don't.",
    reference: "Source: National Marriage Project, University of Virginia",
    question:  "What would our ideal weekly date look like — and what's stopping us from making it a consistent ritual?",
  },
  {
    type:      "fact",
    content:   "The ratio of positive to negative interactions in happy couples is approximately 5:1 — five supportive, loving exchanges for every critical one.",
    reference: "Source: Dr. John Gottman, The Gottman Institute",
    question:  "Think about today — was our ratio closer to 5:1 or something less? What could we do to tip the balance?",
  },
  {
    type:      "fact",
    content:   "Couples who pray together regularly report higher levels of commitment, emotional intimacy, and marital satisfaction.",
    reference: "Source: Journal of Marriage and Family Research",
    question:  "How does prayer (or shared reflection) factor into our relationship — is there more room for it?",
  },
  {
    type:      "fact",
    content:   "Sharing meals together is one of the strongest predictors of relationship health — it's associated with lower divorce rates and higher couple wellbeing.",
    reference: "Source: Cornell Food & Brand Lab",
    question:  "How often do we sit down and actually eat together without screens? What would it look like to make that more of a ritual?",
  },
  {
    type:      "fact",
    content:   "According to research, expressing gratitude toward your partner increases their relationship satisfaction and makes them more likely to express gratitude in return.",
    reference: "Source: Journal of Personality and Social Psychology",
    question:  "What's one thing your partner does regularly that you're grateful for but rarely say out loud?",
  },
  {
    type:      "fact",
    content:   "Happy couples have disagreements just as often as unhappy couples. The difference is in how they fight — with humor, affection, and repair attempts rather than contempt.",
    reference: "Source: Dr. John Gottman, The Gottman Institute",
    question:  "When we disagree, what's our style — and is there one thing that would help us fight cleaner and repair faster?",
  },
  {
    type:      "fact",
    content:   "Novelty and adventure activate the same brain chemicals as falling in love. Trying new things together can reignite the early spark in long-term relationships.",
    reference: "Source: Stony Brook University Love Research Lab",
    question:  "What's something new we've never done together that we could try this month?",
  },
  {
    type:      "fact",
    content:   "Couples who set shared goals are more likely to stay together, feel more connected, and support each other's individual growth.",
    reference: "Source: Journal of Social and Personal Relationships",
    question:  "What's one goal we share — or should share — for the next 6 months?",
  },
  {
    type:      "fact",
    content:   "Eye contact activates the limbic mirror system and deepens emotional connection. Simply gazing at each other for 2–4 minutes can increase feelings of love and closeness.",
    reference: "Source: Renew Relationship Research",
    question:  "When was the last time we genuinely looked at each other — not at our phones — and what did you see?",
  },
  {
    type:      "fact",
    content:   "Couples who express appreciation daily — out loud — are less likely to take each other for granted and more likely to report feeling 'in love' years into the relationship.",
    reference: "Source: University of Georgia Marriage and Relationships Study",
    question:  "What would it look like to make daily appreciation a real habit for us — not just occasional, but every day?",
  },
  {
    type:      "fact",
    content:   "Research shows that the way a couple starts a conversation predicts how it will end 96% of the time. A soft, kind opening leads to a productive discussion; a harsh start usually ends badly.",
    reference: "Source: The Gottman Institute",
    question:  "How do we typically start hard conversations — and is there a way we could open them more gently?",
  },
  {
    type:      "fact",
    content:   "Long-term couples who report high satisfaction share three common traits: they turn toward each other in small everyday moments, they maintain respect, and they actively build fondness.",
    reference: "Source: The Gottman Institute Longitudinal Studies",
    question:  "Which of the three — turning toward, respect, or fondness — are we strongest at, and which could use more attention?",
  },
  {
    type:      "fact",
    content:   "Partners who celebrate each other's good news enthusiastically are more intimately connected than those who celebrate only mildly — or not at all.",
    reference: "Source: Dr. Shelly Gable, University of California",
    question:  "Think of the last good thing that happened to your partner. How did you celebrate it with them?",
  },
  {
    type:      "fact",
    content:   "Couples who sleep at the same time report higher relationship satisfaction and more positive daytime interactions than those with different sleep schedules.",
    reference: "Source: University of Pittsburgh Sleep Research",
    question:  "How aligned are our sleep schedules — and does it affect the quality of our time together?",
  },
  {
    type:      "fact",
    content:   "Physical touch — not just sexual, but holding hands, a hand on the shoulder, or a spontaneous hug — is one of the most powerful communicators of security and love.",
    reference: "Source: Dr. Gary Chapman, The Five Love Languages",
    question:  "For which of us is physical touch most important as a love language — and are we meeting that need well?",
  },
  {
    type:      "fact",
    content:   "Couples who travel together report feeling more in love, more satisfied with their relationship, and more likely to try new things after returning home.",
    reference: "Source: U.S. Travel Association Couples Research",
    question:  "What's a place we both want to visit — even if it's just a day trip — and what would it take to make it happen?",
  },
  {
    type:      "fact",
    content:   "Saying 'I love you' regularly matters — but research shows that specific, personal affirmations ('I love how you make me feel safe') have a significantly stronger effect on relationship satisfaction.",
    reference: "Source: Journal of Positive Psychology",
    question:  "Can you share one specific, personal thing you love about your partner right now — not generic, but real?",
  },
  {
    type:      "fact",
    content:   "Couples in which both partners feel equally valued and heard are 40% less likely to experience relationship burnout.",
    reference: "Source: American Psychological Association",
    question:  "Do both of us feel equally heard in our relationship — and if not, what would help balance that?",
  },
  {
    type:      "fact",
    content:   "Forgiveness is not just emotionally powerful — couples who forgive each other quickly have measurably lower blood pressure, stress hormones, and anxiety.",
    reference: "Source: Everett Worthington Jr., Virginia Commonwealth University",
    question:  "Is there anything between us right now that needs forgiveness — and are we ready to give it?",
  },
  {
    type:      "fact",
    content:   "The average couple waits six years before seeking help for relationship problems. Couples who seek support early are far more likely to resolve issues successfully.",
    reference: "Source: The Gottman Institute",
    question:  "Are there any patterns in our relationship we've been meaning to address — and is now the right time to talk about them?",
  },
  {
    type:      "fact",
    content:   "Couples who share housework equitably report higher sexual satisfaction, deeper emotional intimacy, and fewer conflicts than those with unequal divisions.",
    reference: "Source: University of Missouri Domestic Equity Research",
    question:  "Do we both feel the household load is fair — and is there something we could recalibrate?",
  },
  {
    type:      "fact",
    content:   "Research shows that the first three years of marriage set patterns that often persist for decades. Habits of kindness, respect, and communication built early tend to compound.",
    reference: "Source: The Gottman Institute Longitudinal Study",
    question:  "What positive patterns are we building in our relationship right now that we want to lock in for the long term?",
  },
  {
    type:      "fact",
    content:   "Happy couples spend about 5 additional hours per week together compared to unhappy couples — and much of that time is during small, ordinary moments.",
    reference: "Source: National Marriage Project",
    question:  "Where are we finding our 'small moments' together during the week — and could we add one more?",
  },
];

// ── Growth ────────────────────────────────────────────────────────────────────

export const GROWTH: InspirationItem[] = [
  { type: "growth", content: "The couples who grow the most aren't those who have the easiest lives — they're the ones who face hard moments and choose to learn together instead of apart.", reference: "— Relationship Growth Research", question: "What's one thing you've both grown in over the past year as a couple?" },
  { type: "growth", content: "Every season of discomfort in a relationship is a hidden invitation to deepen — friction often signals where the most important growth is waiting.", reference: "— Relationship Wisdom", question: "What recent challenge have we grown through that made us stronger?" },
  { type: "growth", content: "Intentional couples don't wait for growth to happen — they create conditions for it: honest conversations, shared goals, and regular check-ins about where they're headed.", reference: "— Couples Intentionality Research", question: "Do we have a regular rhythm for reflecting on where we want to grow as a couple?" },
  { type: "growth", content: "Growth in a relationship isn't about becoming different people — it's about becoming more fully yourselves, together.", reference: "— Identity & Relationship Research", question: "How have we helped each other become more authentically ourselves?" },
  { type: "growth", content: "The relationship you want in ten years is being built by the habits you choose today.", reference: "— Long-Term Relationship Research", question: "What habit are we building right now that you're most proud of?" },
  { type: "growth", content: "Couples who read, learn, or grow together — through books, podcasts, classes, or conversations — report deeper intimacy and more shared meaning.", reference: "— Joint Growth Research", question: "What's something we could learn or explore together in the next month?" },
  { type: "growth", content: "Small, consistent investments in a relationship compound over time — tiny daily deposits of kindness and attention become something extraordinary.", reference: "— Relationship Investment Research", question: "What tiny daily investment are you most grateful we make in each other?" },
  { type: "growth", content: "The strongest couples treat their relationship like a living thing that needs sunlight, water, and attention — not a finished project to be managed.", reference: "— Relationship Vitality Research", question: "What's one way we're actively tending to our relationship this season?" },
  { type: "growth", content: "You can't pour from an empty cup — but you can fill each other's cups. Supporting each other's personal growth is one of the most loving things partners can do.", reference: "— Mutual Growth Research", question: "How are we supporting each other's individual growth, not just our growth as a couple?" },
  { type: "growth", content: "Couples who regularly say 'How can we do this better?' tend to outgrow those who assume everything is fine just because nothing is broken.", reference: "— Continuous Improvement Research", question: "What's one area where 'good enough' might not be enough for us?" },
  { type: "growth", content: "Change in a healthy relationship isn't a threat — it's a sign you're both alive and growing. The goal isn't to stay the same; it's to grow in the same direction.", reference: "— Adaptive Relationship Research", question: "What's changed in each of you over the past year, and how have you made space for that?" },
  { type: "growth", content: "Research shows that couples who discuss their aspirations together — not just logistics — are more satisfied and connected five years later.", reference: "— Aspirations & Relationships Study", question: "When did we last talk about our dreams — not our to-do list, but our actual hopes for the future?" },
];

// ── Humor ─────────────────────────────────────────────────────────────────────

export const HUMOR: InspirationItem[] = [
  { type: "humor", content: "Behind every great spouse is a partner who's thoroughly excellent at saying 'I told you so' — and occasionally choosing not to.", reference: "— Couples Humor", question: "Tell your partner one time they were 100% right and you'd hate to admit it." },
  { type: "humor", content: "A long happy marriage is two people who are too stubborn to give up and too forgetful to stay mad.", reference: "— Couples Wisdom & Humor", question: "What's an argument you've had that makes you both laugh looking back on it now?" },
  { type: "humor", content: "Couples who laugh together every day report the same happiness as those who go on expensive vacations twice a year. And it's much easier to schedule.", reference: "— Couples Humor Research", question: "What's a guaranteed way to make each other laugh, even on a hard day?" },
  { type: "humor", content: "You know you're comfortable in a relationship when going out means putting on your 'nicer sweatpants.'", reference: "— Modern Couples Humor", question: "What's the most comfortably unglamorous thing you do together that you secretly love?" },
  { type: "humor", content: "The secret to a happy marriage is a selective memory — remember everything good, strategically forget the rest.", reference: "— Couples Humor", question: "What's one thing you've graciously 'forgotten' for the sake of your relationship?" },
  { type: "humor", content: "Couples who have private jokes, weird nicknames, and made-up words are measurably happier than those who communicate like adults.", reference: "— Couples Humor Research", question: "What's your favorite inside joke or weird couple thing that no one else would understand?" },
  { type: "humor", content: "Nothing bonds a couple quite like blaming each other for getting lost and then laughing about it ten minutes later.", reference: "— Adventure Couples Humor", question: "What's a trip or adventure that went totally sideways but became a great story?" },
  { type: "humor", content: "Love means never having to say you're sorry. Real love means saying it anyway — even when you're pretty sure you're right.", reference: "— Couples Humor", question: "Who is better at apologizing in your relationship, and what makes their apologies good?" },
  { type: "humor", content: "A happy couple is two people who decided to have the same weird sense of humor and never told anyone the rules.", reference: "— Couples Humor", question: "What's the strangest or most specific thing both of you find funny?" },
  { type: "humor", content: "Marriage is less about finding your perfect match and more about choosing the same person every day while they eat your leftovers.", reference: "— Modern Marriage Humor", question: "What's one imperfect-but-lovable thing your partner does that you'd never want them to stop?" },
  { type: "humor", content: "Research confirms what every married person already knew: whoever claims they don't have a 'you always do this' in their back pocket is either lying or very new.", reference: "— Couples Research & Humor", question: "What's one quirk of your partner's that used to annoy you but now you actually find endearing?" },
  { type: "humor", content: "The couple that can laugh at a bad day together turns it from a reason to be miserable into a reason to feel close.", reference: "— Resilience & Humor Research", question: "What was the last genuinely bad day you managed to laugh about together?" },
];

// ── Relationship Psychology ───────────────────────────────────────────────────

export const PSYCHOLOGY: InspirationItem[] = [
  { type: "psychology", content: "The 'four horsemen' of relationship breakdown — criticism, contempt, defensiveness, and stonewalling — are detectable years before couples separate. Catching them early changes everything.", reference: "— Dr. John Gottman, The Gottman Institute", question: "Which of these four patterns do we fall into most when we're stressed? How do we come back from it?" },
  { type: "psychology", content: "Couples who view their relationship as a 'we' rather than two 'I's' report dramatically higher satisfaction, even during hard seasons.", reference: "— Identity & Relationship Research", question: "Do you feel like we mostly operate as a 'we'? Is there any area where that could be stronger?" },
  { type: "psychology", content: "Attachment theory shows that how we experienced love as children shapes how we give and receive it as adults — and understanding your partner's attachment style can unlock profound compassion.", reference: "— Attachment Theory, John Bowlby & Mary Ainsworth", question: "How do you think your childhood shaped the way you love and what you need from a partner?" },
  { type: "psychology", content: "Contempt — not conflict — is the single biggest predictor of divorce. Contempt means treating your partner as beneath you. Respect is the antidote.", reference: "— Dr. John Gottman Research", question: "What does it look like when we treat each other with genuine respect — not just politeness, but real regard?" },
  { type: "psychology", content: "Positive sentiment override happens when couples are so bonded that even a neutral statement is read charitably. Building it is one of the best investments in a relationship.", reference: "— The Gottman Institute", question: "Do you generally assume the best of your partner's intentions? Or do you sometimes misread neutral actions negatively?" },
  { type: "psychology", content: "The brain in love activates the same neural pathways as addiction — novelty, reward, and longing. Re-introducing novelty in long-term relationships literally reactivates those early love circuits.", reference: "— Stony Brook University Love Research Lab", question: "What's something new we haven't tried together yet that might reignite a sense of excitement?" },
  { type: "psychology", content: "Emotional bids — small, low-stakes attempts to connect ('look at this,' 'guess what happened') — are the fabric of long-term intimacy. Turning toward bids builds the relationship; turning away slowly erodes it.", reference: "— Dr. John Gottman, The Gottman Institute", question: "How often do we turn toward each other's small bids for connection throughout the day?" },
  { type: "psychology", content: "Couples in which both partners feel equally heard are 40% less likely to experience relationship burnout, regardless of how often they argue.", reference: "— American Psychological Association", question: "Does each of you feel genuinely heard in your relationship? If not, what would help?" },
  { type: "psychology", content: "Research shows people over-estimate how much their partners can 'just tell' what they're feeling — and under-estimate how much direct communication actually helps.", reference: "— Social Psychology of Communication", question: "Is there something you've been assuming your partner already knows about how you feel?" },
  { type: "psychology", content: "The peak-end rule means we judge an experience by its peak intensity and how it ends — not the average. Ending difficult conversations with warmth or affection matters more than how they started.", reference: "— Daniel Kahneman, Peak-End Rule", question: "How do we typically end difficult conversations — and could we be more intentional about closing them with warmth?" },
  { type: "psychology", content: "Self-disclosure — sharing personal thoughts and feelings with your partner — is one of the most reliable predictors of intimacy. It has to be mutual, though: one-sided vulnerability leads to imbalance.", reference: "— Social Penetration Theory", question: "What's something about yourself you haven't fully shared with your partner yet?" },
  { type: "psychology", content: "Secure functioning — relationships built on mutual transparency, fairness, and repair — creates a 'secure base' from which both partners can take on the world.", reference: "— Stan Tatkin, PACT Framework", question: "Does our relationship feel like a secure base — a place where you can be fully yourself and take risks?" },
];

// ── Love Tips ─────────────────────────────────────────────────────────────────

export const LOVE_TIPS: InspirationItem[] = [
  { type: "love_tip", content: "Leave your partner a specific compliment, not just a generic one. 'You're amazing' lands differently than 'The way you handled that call this morning was so calm and impressive.'", reference: "— Relationship Communication Research", question: "Give your partner the most specific compliment you can about something they did recently." },
  { type: "love_tip", content: "Try the 6-second kiss rule: before you part in the morning or reunite in the evening, kiss for at least 6 full seconds. Couples who do this report feeling more connected throughout the day.", reference: "— Dr. John Gottman, The Gottman Institute", question: "Would you commit to the 6-second kiss for one week? Starting today?" },
  { type: "love_tip", content: "Before you leave for the day, ask your partner: 'What's one thing you're looking forward to and one thing you're dreading today?' It takes 60 seconds and dramatically increases emotional attunement.", reference: "— Morning Connection Research", question: "What are you each most looking forward to and most dreading today?" },
  { type: "love_tip", content: "Put your phone face-down when your partner is talking. Research shows that even a phone visible on the table reduces conversation quality by 20%.", reference: "— iPhone Effect Research, Journal of Social & Personal Relationships", question: "Is phone distraction something that affects your conversations? When does it bother you most?" },
  { type: "love_tip", content: "Say 'thank you' for things you normally take for granted — not the big gestures, but the daily ones. 'Thank you for making coffee' costs nothing and slowly transforms the climate of a relationship.", reference: "— Gratitude & Relationships Research", question: "What's something your partner does regularly that you're grateful for but rarely acknowledge out loud?" },
  { type: "love_tip", content: "Celebrate your partner's wins as enthusiastically as your own — or even more so. Couples who actively celebrate good news together bond more deeply than those who only connect during hard times.", reference: "— Dr. Shelly Gable, University of California", question: "What's a recent win — even a small one — that your partner deserves to be celebrated for?" },
  { type: "love_tip", content: "When your partner talks about a problem, ask: 'Do you want me to just listen, or do you want me to help solve it?' This one question prevents the #1 source of relationship miscommunication.", reference: "— Active Listening Research", question: "Which do you usually want — to be heard, or to get advice? Does your partner know this?" },
  { type: "love_tip", content: "Give your partner your undivided attention for just 20 minutes tonight — no phones, no TV, no multitasking. Just talk. This simple practice is correlated with stronger long-term bonds.", reference: "— Couples Connection Research", question: "What's something you want to tell your partner that you haven't had time to share recently?" },
  { type: "love_tip", content: "Write your partner a real, handwritten note this week. It doesn't have to be long. Something specific about why you love them. Physical letters are treasured disproportionately to their length.", reference: "— Written Communication & Bonding Research", question: "What would you write in a note to your partner right now, if you had to write one?" },
  { type: "love_tip", content: "Set a monthly 'relationship check-in' — even just 30 minutes to ask: What's working? What isn't? What do we want more of this month? Couples who do this resolve issues before they become patterns.", reference: "— Proactive Relationship Maintenance Research", question: "If we did a check-in right now — what's working, what isn't, and what do we want more of?" },
  { type: "love_tip", content: "Ask your partner about their inner world of hopes, fears, dreams, and current concerns. Couples whose partners know their inner worlds are far more connected.", reference: "— Gottman Love Maps", question: "What's something going on in your partner's inner world right now that you want to understand better?" },
  { type: "love_tip", content: "Make bids for connection throughout the day, not just during 'relationship time.' A quick text, a funny meme, a 'thinking of you' — these small moments accumulate into deep closeness.", reference: "— Everyday Connection Research", question: "What's one small thing you could do today, right now, to make your partner feel thought of?" },
];

// ── Random Acts of Kindness ───────────────────────────────────────────────────

export const KINDNESS: InspirationItem[] = [
  { type: "kindness", content: "Today's challenge: Make your partner a coffee or their favorite drink exactly the way they like it — without being asked, before they even think to ask.", reference: "— Acts of Service Love Language", question: "What's one thing your partner does for you that you want to make sure they know you genuinely appreciate?" },
  { type: "kindness", content: "Surprise your partner with their favorite snack or meal today — something they love that you didn't coordinate. Small, unannounced gestures of thoughtfulness have an outsized impact on how loved a partner feels.", reference: "— Surprise & Delight Research", question: "What's your partner's absolute favorite comfort food or treat? Do you know why they love it?" },
  { type: "kindness", content: "Leave a note somewhere unexpected today — in their car, their bag, their desk — telling them one specific thing you love about them.", reference: "— Acts of Words & Affirmation", question: "What's the most meaningful thing someone has ever written to you? What made it land?" },
  { type: "kindness", content: "Send your partner a voice message instead of a text today — just 30 seconds, saying you're thinking of them. Hearing someone's voice creates a much stronger emotional connection than reading words.", reference: "— Auditory Connection Research", question: "Do you feel more connected to your partner through voice or text? Why?" },
  { type: "kindness", content: "Do one of your partner's tasks or responsibilities this week — something they're dreading — without telling them you're going to do it.", reference: "— Acts of Service & Love Languages", question: "What's one thing your partner always handles that you could take off their plate this week?" },
  { type: "kindness", content: "Plan one tiny, free 'date moment' for today — a walk after dinner, a card game before bed, 20 minutes of music together on the couch. Date nights don't have to be big to count.", reference: "— Everyday Intimacy Research", question: "What's a free, simple thing you could do together tonight that would still feel special?" },
  { type: "kindness", content: "Ask your partner to tell you about a moment from their day — then ask one follow-up question: 'Then what happened?' Showing genuine curiosity about their life is one of the most underrated love acts.", reference: "— Active Curiosity & Intimacy", question: "What was the most interesting or most stressful part of your partner's day today?" },
  { type: "kindness", content: "Order or pick up something your partner mentioned wanting but never bought — a book they mentioned, a product they keep looking at. The thought is the whole point.", reference: "— Gift-Giving Love Language", question: "What's something your partner has mentioned wanting recently that you could surprise them with?" },
  { type: "kindness", content: "Give your partner 30 minutes of completely uninterrupted time for something they love — a hobby, a show, a bath, a nap — and make it happen without logistics, just you making space for them.", reference: "— Quality Time & Support", question: "What does your partner do just for themselves that you could create more space for?" },
  { type: "kindness", content: "Look your partner in the eyes when they're talking tonight and tell them one thing you noticed about them this week. Not a compliment, just something you observed with care.", reference: "— Attentive Love", question: "What have you noticed about your partner recently — something small, specific, and real?" },
  { type: "kindness", content: "Say 'I love you' at an unexpected moment today — not the routine goodbye kiss, but in the middle of something ordinary, for no reason at all.", reference: "— Spontaneous Affection Research", question: "When was the last time you said 'I love you' in a truly spontaneous, unexpected moment?" },
  { type: "kindness", content: "Help your partner with something they're behind on — an email they've been putting off, a task they dread — or just sit with them while they tackle it.", reference: "— Partnership & Support", question: "Is there something your partner is behind on or stressed about that you could help with today?" },
];

// ── Date Night Inspiration ────────────────────────────────────────────────────

export const DATE_NIGHTS: InspirationItem[] = [
  { type: "date_night", content: "Recreate your first date — same restaurant if possible, same kind of conversation, but with everything you know about each other now. The contrast alone is the magic.", reference: "— Nostalgia & Relationships Research", question: "What do you remember most about your first date? What would be different if you did it today?" },
  { type: "date_night", content: "Cook a meal from a country you've never visited together, eat it with music from that country, and look up one fact about it. A $10 grocery trip becomes a date with an adventure built in.", reference: "— Novel Experiences & Bonding Research", question: "If you could visit any country together tomorrow, where would you go and why?" },
  { type: "date_night", content: "Drive somewhere new together with no plan — just a direction and a podcast or playlist you both love. Sometimes the best dates are about the conversation in the car, not the destination.", reference: "— Adventure & Connection Research", question: "What's a direction you've never driven in from your home? What might be out there?" },
  { type: "date_night", content: "Do a 'phone-free evening' — start after dinner, put both phones in a drawer until morning. Play a game, talk, read together, whatever. No pressure. Just presence.", reference: "— Digital Detox & Intimacy Research", question: "How different do you think your evening conversations would be without phones?" },
  { type: "date_night", content: "Visit your nearest botanical garden, park, or nature reserve and challenge each other to spot something you've never noticed before. Shared attention to beauty creates shared memory.", reference: "— Nature & Couples Wellbeing Research", question: "What's a beautiful place near you that you've been meaning to visit but never gotten around to?" },
  { type: "date_night", content: "Take a class together — pottery, cooking, painting, salsa dancing. Shared learning activates novelty and bonding simultaneously, which is why new couples feel so alive: everything is a first.", reference: "— Joint Learning & Bonding Research", question: "What's a skill you'd love to learn with your partner, even one you'd both be terrible at?" },
  { type: "date_night", content: "Visit a bookstore or library together and pick out one book for each other to read. Then report back in a month. It's a date that lasts 30 more days.", reference: "— Shared Reading & Intellectual Intimacy", question: "What book do you think your partner would love, based on who they are right now?" },
  { type: "date_night", content: "Write down 10 questions neither of you has asked before — about childhood, dreams, fears, hopes — and take turns asking them over dinner. Questions are free, but the answers are priceless.", reference: "— Deep Conversation & Intimacy Research", question: "What's one question you've always wanted to ask your partner but never have?" },
  { type: "date_night", content: "Find your nearest observatory, planetarium, or just drive somewhere dark enough to see stars. Looking at the sky together has a way of making problems feel smaller and love feel larger.", reference: "— Awe & Relationship Research", question: "What's the most awe-inspiring thing you've ever seen together? How did it make you feel?" },
  { type: "date_night", content: "Create a 'gratitude jar' date night — each write down 10 things you love about the other, then take turns reading them out loud. Simple, free, and nearly guaranteed to end the night well.", reference: "— Gratitude & Connection Research", question: "What's the most meaningful compliment your partner has ever given you?" },
  { type: "date_night", content: "Try an escape room together — they're designed to require communication, teamwork, and creative thinking under pressure. How you handle it says something interesting about how you work as a team.", reference: "— Challenge & Couples Bonding Research", question: "How do you each respond under gentle pressure or a challenge — does it bring out the best in both of you?" },
  { type: "date_night", content: "Hit a karaoke bar, or just do karaoke at home — embarrassment is a team sport, and nothing accelerates closeness like performing badly together.", reference: "— Play & Couples Research", question: "What song would you pick if you had to karaoke right now — based on skill or enthusiasm?" },
];

// ── Marriage Wisdom ───────────────────────────────────────────────────────────

export const WISDOM: InspirationItem[] = [
  { type: "wisdom", content: "\"Don't prioritize your schedule. Schedule your priorities.\" The same is true for relationships — the couples who guard their time together aren't lucky, they're intentional.", reference: "— Adapted from Stephen Covey", question: "Is there something that keeps consistently pushing your couple time to the back of the priority list? How could you change that?" },
  { type: "wisdom", content: "\"Never go to bed angry\" isn't always realistic — but 'never let disconnection last longer than 24 hours without addressing it' is. Repair quickly and with kindness.", reference: "— Dr. John Gottman", question: "How long do you typically let a disagreement go before you repair? Is that working for you both?" },
  { type: "wisdom", content: "Marriage researcher Dr. Sue Johnson found that at the core of almost every couple's fight is the same question: 'Are you there for me?' Answering 'yes' with presence, not just words, is the foundation.", reference: "— Dr. Sue Johnson, Hold Me Tight", question: "Do you feel like your partner is 'there for you'? What does that look and feel like in your relationship?" },
  { type: "wisdom", content: "Esther Perel argues that desire in long-term relationships needs mystery, independence, and a little 'missing.' Giving each other space keeps attraction alive.", reference: "— Esther Perel, Mating in Captivity", question: "Do we give each other enough space for individual life — pursuits, friendships, alone time — outside of being a couple?" },
  { type: "wisdom", content: "Dr. Gary Chapman's research revealed that most relationship dissatisfaction comes not from lack of love, but from love expressed in the wrong language. Learning your partner's language changes everything.", reference: "— Dr. Gary Chapman, The 5 Love Languages", question: "Do you feel like your partner 'speaks your love language'? What would feel more natural for you to receive?" },
  { type: "wisdom", content: "\"Every couple has the same fights — about chores, money, in-laws, kids. The issue is never the issue. The issue is how safe it feels to bring it up.\"", reference: "— Relationship Therapy Wisdom", question: "Is there a topic that's hard to bring up in your relationship? What makes it feel risky?" },
  { type: "wisdom", content: "Long-term couples who describe their relationship as 'still exciting' have one thing in common: they never stopped being curious about each other. They ask questions. They assume there's more to discover.", reference: "— Gottman's Love Map Research", question: "What's something about your partner that you don't know as well as you'd like to?" },
  { type: "wisdom", content: "\"Love is a verb.\" The most enduring relationships aren't those with the strongest feelings — they're those where both partners commit to showing up, even when the feeling ebbs.", reference: "— Traditional Relationship Wisdom", question: "How do you show love as an action — not just feel it as an emotion — on ordinary days?" },
  { type: "wisdom", content: "According to Harvard's longest-running happiness study, the single biggest predictor of health and happiness at 80 was not wealth or career success — it was the quality of your close relationships.", reference: "— Harvard Study of Adult Development", question: "If this research is right, what does it mean for how we prioritize our relationship?" },
  { type: "wisdom", content: "Couples therapist Harriet Lerner says: 'The most important thing you'll ever do in your relationship is apologize well.' Not just saying sorry — but understanding what you're apologizing for.", reference: "— Dr. Harriet Lerner, Why Won't You Apologize?", question: "What makes an apology feel real and meaningful to you? What makes one fall flat?" },
  { type: "wisdom", content: "Terry Real argues that most relationship problems come from adaptive behaviors we learned in childhood — not from malice. Understanding each other's stories builds radical compassion.", reference: "— Terry Real, Us: Getting Past You and Me", question: "What's one pattern in how you handle conflict that you can trace back to your family growing up?" },
  { type: "wisdom", content: "\"The greatest gift a man can give his children is to love their mother.\" The reverse is equally true. Your relationship is the home your family grows from.", reference: "— Adapted from Traditional Wisdom", question: "How are we modeling what love looks like — for each other and for anyone watching us?" },
];

// ── Love Languages ────────────────────────────────────────────────────────────

export const LOVE_LANGUAGES: InspirationItem[] = [
  { type: "love_language", content: "Words of Affirmation: For partners whose primary love language is words, silence can feel like rejection — even when nothing is wrong. Saying 'I love you,' 'I'm proud of you,' or 'that mattered' isn't optional; it's oxygen.", reference: "— Dr. Gary Chapman, The 5 Love Languages", question: "Does your partner need more verbal affirmation? What's one specific thing you could say to them today?" },
  { type: "love_language", content: "Acts of Service: For some people, 'I love you' is most convincingly said through doing — making coffee before they wake up, handling the thing they dreaded, carrying the weight without being asked.", reference: "— Dr. Gary Chapman, The 5 Love Languages", question: "What acts of service feel most loving to you — things your partner does that make you feel genuinely cared for?" },
  { type: "love_language", content: "Quality Time: For people whose love language is quality time, physical presence isn't enough — they need focused, undivided attention. Being with them while looking at your phone is actually worse than being absent.", reference: "— Dr. Gary Chapman, The 5 Love Languages", question: "What does real quality time feel like to you? When do you feel most present with your partner?" },
  { type: "love_language", content: "Physical Touch: Physical touch is not primarily sexual — it's about feeling connected and safe. A hand on the shoulder, a spontaneous hug, holding hands: these small touches can be deeply restorative.", reference: "— Dr. Gary Chapman, The 5 Love Languages", question: "Do you get enough physical affection in your relationship outside of romantic contexts? What do you need more of?" },
  { type: "love_language", content: "Receiving Gifts: The love language of gifts isn't about materialism — it's about being thought of. A small, unexpected token says 'I saw this and thought of you.' For some people, that's everything.", reference: "— Dr. Gary Chapman, The 5 Love Languages", question: "What's the most meaningful gift you've received from your partner — not because of its value, but because of what it said?" },
  { type: "love_language", content: "Most people default to expressing love in the language they prefer to receive. Real love means learning to give in your partner's language, not just your own.", reference: "— The 5 Love Languages Research", question: "What love language do you naturally give in — and is it the same one your partner most needs to receive?" },
  { type: "love_language", content: "Love languages also apply to apologies. Some people need to hear 'I was wrong,' others need to see changed behavior, and others need to feel genuine remorse. What kind of apology lands for each of you?", reference: "— Dr. Gary Chapman, The 5 Apology Languages", question: "What makes an apology feel real to you — words, actions, or something else?" },
  { type: "love_language", content: "Many couples discover that their secondary love language — the second-most important one — switches during stress. When life is hard, what you need may change. Staying curious about this keeps love adaptive.", reference: "— Love Language Research", question: "When you're stressed or going through a hard season, what do you most need from your partner?" },
  { type: "love_language", content: "For words of affirmation people, criticism cuts unusually deep — not because they're fragile, but because they need words to feel safe, and harsh ones break that safety quickly.", reference: "— The 5 Love Languages & Emotional Safety", question: "How do you prefer to receive feedback or constructive comments from your partner? What delivery works best for you?" },
  { type: "love_language", content: "It's possible to love someone deeply and still miss their love language completely. You can be working hard and they feel invisible. Asking 'did that feel like love to you?' changes everything.", reference: "— Love Language Communication Research", question: "When was the last time you asked your partner if they felt loved? Would you ask them right now?" },
  { type: "love_language", content: "For acts of service partners, an unequal division of household responsibilities isn't just annoying — it can feel like a signal that their love isn't reciprocated. Fairness is love for them.", reference: "— Acts of Service Love Language", question: "Do both of you feel the household load is reasonably fair? If not, what would help balance it?" },
  { type: "love_language", content: "Knowing your partner's primary love language is one thing — speaking it consistently is another. Love languages require practice, especially if they don't come naturally to you.", reference: "— 5 Love Languages Research", question: "What's the hardest love language for you to express consistently? What would help you practice it?" },
];

// ── Relationship Wins ─────────────────────────────────────────────────────────

export const WINS: InspirationItem[] = [
  { type: "win", content: "Every couple has an origin story. Yours is worth celebrating — the way you met, the unlikely timing, the small chance moments that led to a life built together.", reference: "— Couple Origin Research", question: "Tell the story of how you met, as if you were telling it to someone who'd never heard it. What details are you most proud of?" },
  { type: "win", content: "A relationship win isn't always a milestone. Sometimes it's the Tuesday you got through a hard conversation without shutting down, or the week you both showed up when things were rough.", reference: "— Everyday Resilience Research", question: "What's a small, non-milestone 'win' you've had recently that doesn't get enough credit?" },
  { type: "win", content: "Couples who celebrate regularly — not just anniversaries, but small things like 'we made it through that hard week' — build more resilience and satisfaction over time.", reference: "— Celebration & Couples Research", question: "What's something worth celebrating about your relationship right now that hasn't been formally acknowledged?" },
  { type: "win", content: "The fact that you're doing something to be intentional about your relationship — reading this together, reflecting — is already a win. Most couples never try this hard.", reference: "— Intentional Relationship Research", question: "What's one thing you and your partner have done recently to be more intentional about your relationship?" },
  { type: "win", content: "Making it through a first year together, or a first hard season, or a first major disagreement that didn't break you — these invisible milestones shape the strength of what you're building.", reference: "— Milestone Research", question: "What's an 'invisible milestone' — something hard you made it through together — that you haven't fully acknowledged?" },
  { type: "win", content: "When you survive and repair a serious conflict together, you don't just go back to where you were — you become more secure. The repair itself deepens the bond.", reference: "— Conflict & Bonding Research", question: "What's a hard thing you've repaired together that made you trust each other more, not less?" },
  { type: "win", content: "Long-distance, different schedules, financial stress, family challenges — the fact that you're still choosing each other in the middle of real life is worth naming out loud.", reference: "— Relationship Resilience Research", question: "What's the hardest external pressure you've faced together? How did you handle it?" },
  { type: "win", content: "Outlasting the statistics doesn't make you lucky — it makes you intentional. Relationships don't last by accident. They last because people keep choosing each other.", reference: "— Relationship Longevity Research", question: "What's your personal 'why' — the reason you keep choosing your partner, even on hard days?" },
  { type: "win", content: "One of the most underrated relationship wins: staying curious about each other even after years together. Asking a question you've never asked before proves there's still more to discover.", reference: "— Long-term Intimacy Research", question: "Ask your partner a question today that you've never asked before. Then listen without interrupting." },
  { type: "win", content: "Learning to fight better — using fewer attacks, more 'I feel,' taking breaks when flooded — is one of the most significant relationship wins there is. And it compounds over decades.", reference: "— Conflict & Growth Research", question: "How has the way you argue changed since the beginning of your relationship? What's gotten better?" },
  { type: "win", content: "Every morning you wake up and choose connection over drift is a win. Intimacy isn't preserved by grand gestures — it's maintained by the small daily choices to show up.", reference: "— Daily Intimacy Research", question: "What's one small daily choice you're proud you make for your relationship?" },
  { type: "win", content: "Deciding to get intentional about your relationship — reading, reflecting, talking, praying together — is a win not many couples are brave enough to prioritize. You're doing it.", reference: "— Intentional Couples Research", question: "What made you both want to invest more intentionally in your relationship? What changed or clicked?" },
];

// ── This or That ──────────────────────────────────────────────────────────────

export const THIS_OR_THAT: InspirationItem[] = [
  { type: "this_or_that", content: "This or That: Weekend trip somewhere new OR a perfect stay-at-home weekend with no obligations? No wrong answer — but your answers might reveal something.", reference: "— Couples Connection Game", question: "Are you more energized by adventure or by rest right now? Is that different from how your partner recharges?" },
  { type: "this_or_that", content: "This or That: Surprise planned entirely by your partner OR plan your own perfect date together? Knowing which you'd prefer says something about how you like to receive love.", reference: "— Love Languages Game", question: "Would you rather be surprised or have a say? Does your answer reflect how you usually like to be loved?" },
  { type: "this_or_that", content: "This or That: Long, slow romantic dinner OR spontaneous adventurous activity neither of you has tried? Which sounds more like fun — or more like love — to you right now?", reference: "— Date Style Game", question: "Is your 'ideal date' the same as your partner's? Have you ever asked?" },
  { type: "this_or_that", content: "This or That: Knowing exactly how the story ends (security) OR not knowing but being together for the adventure (mystery)? This one often reveals how partners handle uncertainty.", reference: "— Attachment & Relationship Game", question: "Do you lean toward needing security or embracing uncertainty in your relationship? Are you and your partner the same?" },
  { type: "this_or_that", content: "This or That: Partner who challenges you to grow OR partner who accepts you exactly as you are right now? The healthiest answer might be: both. But which do you need more right now?", reference: "— Growth vs. Acceptance Game", question: "Do you feel your partner challenges you to grow, accepts you as you are — or ideally, both?" },
  { type: "this_or_that", content: "This or That: Rich inner life, quiet moments, deep conversations OR full social calendar, friends, experiences, energy? Neither is better — but mismatched needs here can create tension.", reference: "— Introvert vs. Extrovert Game", question: "How similar are you and your partner in how much social energy you need? How do you navigate the difference?" },
  { type: "this_or_that", content: "This or That: Knowing your partner's phone password (total transparency) OR complete privacy for both of you? Where do you each stand — and are you on the same page?", reference: "— Privacy & Trust Game", question: "What level of transparency feels right in your relationship? Have you ever explicitly talked about it?" },
  { type: "this_or_that", content: "This or That: Partner who remembers every detail of your early relationship OR partner who's fully present in the current chapter and rarely looks back? Which matters more to you?", reference: "— Memory & Presence Game", question: "Are you more sentimental about the past or focused on the present and future of your relationship?" },
  { type: "this_or_that", content: "This or That: Celebrating your anniversary with a big trip or dinner every year OR creating small rituals throughout the year that mark your love without waiting for one date?", reference: "— Celebration Style Game", question: "How do you prefer to celebrate your relationship — big moments or ongoing rituals?" },
  { type: "this_or_that", content: "This or That: Partner reads your mind and just knows what you need OR partner who always asks and wants to be told exactly what would help? One feels magical; the other is actually more reliable.", reference: "— Communication Style Game", question: "Do you prefer to be asked what you need, or do you want your partner to intuit it? Which is more realistic?" },
  { type: "this_or_that", content: "This or That: Coffee in bed Sunday morning OR a brisk morning walk before the world wakes up? The answer tells you something about what each of you finds restorative.", reference: "— Couple Morning Rituals", question: "What does an ideal Sunday morning look like to each of you? Are your answers compatible?" },
  { type: "this_or_that", content: "This or That: Living in the city with walking distance to everything OR a quiet home with space, nature, and room to breathe? This one has started many important conversations.", reference: "— Lifestyle Compatibility Game", question: "Where do you want to live long-term — and are you and your partner truly aligned on what that looks like?" },
  { type: "this_or_that", content: "What's one thing I did this week that made you feel most appreciated?", reference: "— Conversation Starter", question: "Take turns answering honestly." },
  { type: "this_or_that", content: "When do you feel closest to me?", reference: "— Conversation Starter", question: "Share whatever comes to mind first." },
  { type: "this_or_that", content: "What's a small thing I could do more often that would mean a lot to you?", reference: "— Conversation Starter", question: "Be specific — it makes it easier to act on." },
  { type: "this_or_that", content: "What's a moment from early in our relationship that you still think about?", reference: "— Conversation Starter", question: "Tell the story out loud." },
  { type: "this_or_that", content: "What does a perfect ordinary day together look like to you?", reference: "— Conversation Starter", question: "Compare your answers." },
  { type: "this_or_that", content: "What's something you're looking forward to for us this year?", reference: "— Conversation Starter", question: "Dream a little together." },
  { type: "this_or_that", content: "When was the last time you felt truly heard by me?", reference: "— Conversation Starter", question: "Answer gently and honestly." },
  { type: "this_or_that", content: "What's one way your love for me has grown or changed over time?", reference: "— Conversation Starter", question: "There's no wrong answer." },
  { type: "this_or_that", content: "What makes you feel safest with me?", reference: "— Conversation Starter", question: "Take turns sharing." },
  { type: "this_or_that", content: "If we could relive one day together, which would you choose?", reference: "— Conversation Starter", question: "Describe it in detail." },
  { type: "this_or_that", content: "What's a dream you haven't told me about yet?", reference: "— Conversation Starter", question: "Say it out loud — I'm listening." },
  { type: "this_or_that", content: "What do you need more of from me right now?", reference: "— Conversation Starter", question: "Be honest; I want to know." },
  { type: "this_or_that", content: "What's something I do that always makes you smile?", reference: "— Conversation Starter", question: "Tell me — I might not even realize it." },
  { type: "this_or_that", content: "What are you most proud of us for?", reference: "— Conversation Starter", question: "Celebrate it together." },
];

// ── Communication Tips ────────────────────────────────────────────────────────

export const COMMUNICATION: InspirationItem[] = [
  { type: "communication", content: "Use 'I feel' statements instead of 'you always/never' statements. 'I feel unimportant when plans change last minute' lands completely differently than 'You always cancel on me.'", reference: "— Nonviolent Communication, Marshall Rosenberg", question: "Can you think of a recent conflict where using 'I feel' instead of 'you always' might have changed how it went?" },
  { type: "communication", content: "When a conversation starts to escalate, call a 20-minute time-out — not to avoid the topic, but to let cortisol levels drop. Come back when you can think, not just react.", reference: "— The Gottman Institute, Physiological Self-Soothing", question: "How do you know when you're too activated to communicate well? What helps you reset?" },
  { type: "communication", content: "Practice active listening with one rule: before you respond, summarize what you heard. 'So what I'm hearing is...' It prevents the most common argument: one person defending against something the other didn't say.", reference: "— Active Listening Research", question: "When you're in a hard conversation, do you tend to listen to understand — or listen to respond?" },
  { type: "communication", content: "The way a conversation starts almost always determines how it ends. A 'soft startup' — beginning gently, with curiosity rather than accusation — dramatically increases the chances of resolution.", reference: "— The Gottman Institute, Soft Startup Research", question: "How do you typically open hard conversations? What's a gentler way you could start the next one?" },
  { type: "communication", content: "Name the behavior, not the person. 'It frustrated me when the dishes weren't done' is accurate. 'You're so lazy' is an attack on character. One starts a discussion; the other starts a fight.", reference: "— Nonviolent Communication", question: "In arguments, do you tend to speak about behaviors or about each other's character? What would shift if you focused on behaviors?" },
  { type: "communication", content: "Repair attempts during conflict — a touch on the arm, a genuine 'sorry, let me start over,' a small joke — are the difference between couples who recover quickly and those who don't. Use them even mid-fight.", reference: "— Dr. John Gottman, Repair Attempts", question: "What's your natural 'repair attempt' — the thing you do to signal you want to de-escalate?" },
  { type: "communication", content: "Ask 'What do you need right now?' when your partner is struggling. Not 'let me fix it' or 'here's what I think.' Just — what do you need? Then actually do that.", reference: "— Emotionally Focused Communication", question: "When you're stressed or hurting, what do you most need from your partner in those moments?" },
  { type: "communication", content: "Avoid 'why' questions during conflict — they sound like interrogation. Replace with 'what' and 'how': 'What were you thinking?' 'How did it feel for you?' These open conversations rather than close them.", reference: "— Conflict Communication Research", question: "Is there a conversation where you'd like to understand your partner's perspective better — with genuine curiosity?" },
  { type: "communication", content: "Summarize and validate before problem-solving. 'I hear you saying you're exhausted and feel like we're not on the same page. Is that right?' Validation isn't agreement — it's acknowledgment. It changes everything.", reference: "— Emotionally Focused Therapy", question: "Do you feel validated in your relationship — heard and acknowledged, even when your partner doesn't agree?" },
  { type: "communication", content: "Be specific when you ask for what you need. 'I need more support' is too abstract. 'I need you to check in with me during the workday' is actionable. Vague requests create vague responses.", reference: "— Relationship Specificity Research", question: "Is there something you've been wanting from your partner that you could ask for more specifically right now?" },
  { type: "communication", content: "When you notice you're about to say something in anger that you'll regret, ask: would I be comfortable if everyone I respect heard this? If not, don't say it yet.", reference: "— Conflict Communication Wisdom", question: "What's something you've said during an argument that you'd take back if you could? What would you say instead?" },
  { type: "communication", content: "Text 'thinking of you' in the middle of the day. Not because it's romantic (it is), but because it's a micro-moment of connection that creates a warmer emotional climate for when you're actually together.", reference: "— Micro-Moments of Connection Research", question: "What's a small, low-effort way to stay connected during the day that would feel meaningful to your partner?" },
];

// ── Weekly Mini Missions ──────────────────────────────────────────────────────

export const MISSIONS: InspirationItem[] = [
  { type: "mission", content: "This week's mission: Give your partner a genuine, specific compliment every day for 7 days. Not generic — specific. 'The way you handled that call today was impressive.' Write them down if you need to.", reference: "— Couples Appreciation Challenge", question: "What's one compliment you could give your partner right now that's more specific than 'you're great'?" },
  { type: "mission", content: "This week's mission: Cook a new recipe together — something neither of you has made before. It doesn't have to work perfectly. The point is laughing in the kitchen, not the food.", reference: "— Novel Experiences & Bonding Challenge", question: "What cuisine or dish have you both wanted to try making? What's stopping you from doing it this week?" },
  { type: "mission", content: "This week's mission: No phones at dinner — for seven nights. That's it. Just be present with each other. If it feels strange, that's useful information.", reference: "— Digital Detox Couples Challenge", question: "How different do you think your dinner conversations would be without phones? What might you actually talk about?" },
  { type: "mission", content: "This week's mission: Ask your partner one question every day that you've never asked before. Keep a list — don't repeat. By Friday, you'll know each other in new ways.", reference: "— Gottman Love Map Challenge", question: "What's one thing you're genuinely curious about in your partner's life — something you've never thought to ask?" },
  { type: "mission", content: "This week's mission: Plan a surprise for your partner — something small, something they'd love — and don't tell them in advance. It doesn't need to cost money. The thought is the whole point.", reference: "— Acts of Thoughtfulness Challenge", question: "What's one small, free surprise you could do for your partner this week that would mean something to them?" },
  { type: "mission", content: "This week's mission: Have one completely phone-free hour together each evening. No screens at all. Use the time however you want: talk, play, sit in silence. Just be present.", reference: "— Presence Challenge", question: "What would you do with an hour of completely undistracted time together? What would feel most meaningful?" },
  { type: "mission", content: "This week's mission: Write your partner a letter. Handwritten. About what you love about them, your favorite memories, or where you hope your story goes. Give it to them this week.", reference: "— Written Affirmation Challenge", question: "What would the first line of your letter be? What do you most want your partner to know right now?" },
  { type: "mission", content: "This week's mission: Move your bodies together every day this week — even a 15-minute walk counts. Couples who exercise together report higher relationship satisfaction and feel more attracted to each other.", reference: "— Active Couples Research Challenge", question: "What kind of physical activity would you both actually enjoy doing together?" },
  { type: "mission", content: "This week's mission: Say 'thank you' for three things every day — to your partner, out loud, for specific things. By day 7, you'll have thanked them for 21 things they do for you.", reference: "— Daily Gratitude Challenge", question: "What are three things your partner does regularly that you rarely thank them for?" },
  { type: "mission", content: "This week's mission: Do your partner's least favorite household task this week, without being asked or pointing it out. Just do it. See what happens.", reference: "— Acts of Service Challenge", question: "What's your partner's most dreaded household task? What would it mean if it was just taken care of?" },
  { type: "mission", content: "This week's mission: Share one vulnerable thing with your partner each day this week — a fear, a hope, a memory, a regret, a dream. Vulnerability is the doorway to deeper intimacy.", reference: "— Vulnerability Challenge", question: "What's one vulnerable thing you've been meaning to share with your partner but haven't gotten around to?" },
  { type: "mission", content: "This week's mission: Find one new thing to do together this week that neither of you has ever done — even something small, like a trail you've never walked or a neighborhood restaurant you've never tried.", reference: "— Novelty Challenge", question: "What's one new experience — however small — you could try together this week?" },
  { type: "mission", content: "Give your partner one genuine, specific compliment before bedtime tonight.", reference: "— Daily Challenge", question: "Say it out loud once you've done it." },
  { type: "mission", content: "Send your partner a message today naming one thing you appreciate about them.", reference: "— Daily Challenge", question: "Do it before the day gets busy." },
  { type: "mission", content: "Put your phones away for the first 20 minutes you're together tonight.", reference: "— Daily Challenge", question: "Be fully present — no screens." },
  { type: "mission", content: "Ask your partner about the best part of their day, and really listen.", reference: "— Daily Challenge", question: "No interrupting, no fixing — just listen." },
  { type: "mission", content: "Do one small thing today that makes your partner's day easier, without being asked.", reference: "— Daily Challenge", question: "Don't point it out — just do it." },
  { type: "mission", content: "Give your partner a long, unhurried hug today — at least twenty seconds.", reference: "— Daily Challenge", question: "Notice how it feels to slow down." },
  { type: "mission", content: "Tell your partner one specific memory of them that makes you smile.", reference: "— Daily Challenge", question: "Share it before bed tonight." },
  { type: "mission", content: "Thank your partner out loud for something they usually do without recognition.", reference: "— Daily Challenge", question: "Be specific about what it means to you." },
  { type: "mission", content: "Leave your partner a short note somewhere they'll find it today.", reference: "— Daily Challenge", question: "Handwritten, if you can." },
  { type: "mission", content: "Ask your partner, 'What can I take off your plate today?' — then actually do it.", reference: "— Daily Challenge", question: "Follow through before the day ends." },
  { type: "mission", content: "Put on a song you both love and share one slow dance in the kitchen.", reference: "— Daily Challenge", question: "No audience required." },
  { type: "mission", content: "Reach out and hold your partner's hand at a random moment today.", reference: "— Daily Challenge", question: "Just because — no reason needed." },
];

// ── Prayer Prompts (faith couples only) ───────────────────────────────────────

export const PRAYERS: InspirationItem[] = [
  { type: "prayer", content: "Take one minute right now to silently thank God for your partner — not for anything they did, just for who they are.", reference: "— A Prayer of Thanks", question: "What's one quality in your partner that you want to thank God for today?" },
  { type: "prayer", content: "Pray for your partner's day before it happens — their meetings, their worries, the people they'll meet. Ask God to go ahead of them.", reference: "— A Prayer of Covering", question: "What's on your partner's plate today that they'd appreciate prayer over?" },
  { type: "prayer", content: "Ask God to help you see your partner the way He sees them — fully known, fully loved, still being made new.", reference: "— A Prayer for Perspective", question: "Is there a way you've been seeing your partner through frustration instead of grace lately?" },
  { type: "prayer", content: "Pray together, out loud, for just thirty seconds tonight — even a single sentence each. Couples who pray together report far greater closeness than those who only pray alone.", reference: "— A Prayer of Unity", question: "What's kept us from praying out loud together more often?" },
  { type: "prayer", content: "Thank God for a hard season you walked through together, and ask Him to help you remember it the next time things get difficult.", reference: "— A Prayer of Remembrance", question: "What hard season taught us the most about depending on God together?" },
  { type: "prayer", content: "Ask God to soften any hardness that's crept into your heart toward your partner this week, however small.", reference: "— A Prayer for a Soft Heart", question: "Is there any small resentment you need to bring to God before it grows?" },
  { type: "prayer", content: "Pray for your future together — not just the next milestone, but the kind of marriage you want to still be building in twenty years.", reference: "— A Prayer for the Road Ahead", question: "What's one thing you want to ask God for on behalf of your future together?" },
  { type: "prayer", content: "Before you fall asleep tonight, pray a blessing over your partner instead of running through your own to-do list.", reference: "— A Bedtime Blessing", question: "What blessing would you speak over your partner tonight if you said it out loud?" },
  { type: "prayer", content: "Ask God for the humility to apologize first the next time you're both certain you're right.", reference: "— A Prayer for Humility", question: "When's the last time you apologized first, even when you weren't sure you were wrong?" },
  { type: "prayer", content: "Thank God specifically for your partner's faith — even the quiet, unglamorous parts of it you don't often see.", reference: "— A Prayer of Gratitude for Their Faith", question: "What's something about your partner's faith that quietly encourages you?" },
];

// ── Gratitude Prompts ──────────────────────────────────────────────────────────

export const GRATITUDE: InspirationItem[] = [
  { type: "gratitude", content: "Gratitude is one of the strongest predictors of relationship satisfaction — not because life is perfect, but because attention shifts to what's already good.", reference: "— Gratitude & Relationships Research", question: "What's one small thing your partner did this week that you haven't thanked them for yet?" },
  { type: "gratitude", content: "Say it today, not just think it: tell your partner one specific thing about them you're grateful for, out loud, before the day ends.", reference: "— Daily Gratitude Practice", question: "What are you most grateful for about your partner right now, in this exact season?" },
  { type: "gratitude", content: "Couples who keep a shared gratitude ritual — even a quick nightly exchange — report feeling more connected within just a few weeks.", reference: "— Gratitude Rituals Research", question: "Would a nightly 'one thing I'm grateful for' habit be something we'd actually keep up?" },
  { type: "gratitude", content: "Gratitude directed at your partner's character ('you're so patient') lands deeper than gratitude for tasks ('thanks for doing the dishes') — both matter, but character-gratitude builds identity.", reference: "— Character-Based Gratitude Research", question: "What's a character trait in your partner — not a task — that you're grateful for?" },
  { type: "gratitude", content: "Think back to a hard year. What's one thing about your partner that got you through it that you've never properly thanked them for?", reference: "— Gratitude in Hard Seasons", question: "What got you through your hardest season together, and did you ever say thank you for it?" },
  { type: "gratitude", content: "Gratitude and resentment can't occupy the same thought at the same time. When frustration creeps in, naming one thing you appreciate resets the moment.", reference: "— Emotional Regulation Research", question: "Next time frustration creeps in, what's one thing about your partner you could remind yourself of?" },
  { type: "gratitude", content: "Write down three things your partner does that you'd genuinely miss if they stopped — then tell them at least one.", reference: "— Gratitude Reflection Practice", question: "What's something your partner does so consistently you might take it for granted?" },
  { type: "gratitude", content: "Being thanked activates the same reward pathways as being loved. A genuine 'thank you' is a small act of love with an outsized effect.", reference: "— Neuroscience of Gratitude", question: "When did your partner's 'thank you' last genuinely brighten your day?" },
];

// ── Conflict Resolution Tips ───────────────────────────────────────────────────

export const CONFLICT: InspirationItem[] = [
  { type: "conflict", content: "A 'soft startup' — raising an issue gently instead of with criticism — predicts whether a conversation ends in repair or escalation, often within the first three sentences.", reference: "— Dr. John Gottman, The Gottman Institute", question: "How do we usually start a hard conversation — gently, or already a little heated?" },
  { type: "conflict", content: "Taking a 20-minute break when a conflict gets too heated isn't avoidance — it's physiologically necessary. Flooded nervous systems can't problem-solve.", reference: "— Gottman Flooding Research", question: "Do we know how to call a healthy timeout during an argument, and do we actually use it?" },
  { type: "conflict", content: "Most recurring arguments aren't about the topic on the surface — they're about deeper needs like respect, safety, or feeling prioritized.", reference: "— Underlying Needs Research", question: "What's a recurring argument we have, and what's the deeper need underneath it?" },
  { type: "conflict", content: "Repair attempts — a joke, a touch, an 'I'm sorry, let's restart' — are what separate couples who stay close from those who drift, far more than how often they fight.", reference: "— Dr. John Gottman Research", question: "What's a repair attempt that's worked for us before, that we could use more often?" },
  { type: "conflict", content: "Trying to 'win' an argument with your partner almost always means you both lose. The goal isn't to be right — it's to understand each other.", reference: "— Conflict Resolution Research", question: "Is there an argument where being 'right' mattered more to us than actually understanding each other?" },
  { type: "conflict", content: "Name the feeling before the complaint: 'I feel unheard when...' lands very differently than 'You never listen.' Same issue, completely different conversation.", reference: "— Nonviolent Communication, Marshall Rosenberg", question: "Could we practice naming a feeling first the next time something's bothering us?" },
  { type: "conflict", content: "Couples who resolve conflict well don't avoid disagreement — they've just learned to stay curious about their partner's perspective instead of defensive about their own.", reference: "— Curiosity in Conflict Research", question: "How curious are we about each other's side during a disagreement, versus focused on our own?" },
  { type: "conflict", content: "Some problems in a relationship are 'perpetual' — they never fully resolve, they just get managed with humor and respect instead of resentment.", reference: "— Dr. John Gottman, Perpetual Problems", question: "What's a perpetual issue for us, and are we managing it with humor or with resentment?" },
];

// ── Seasonal Inspiration ───────────────────────────────────────────────────────
// Date-windowed items that temporarily override the regular rotation so the
// card feels timely, not just repetitive — see getActiveSeasonalItem() below.

export const SEASONAL: SeasonalItem[] = [
  { type: "seasonal", season: "christmas", content: "This Christmas, give each other something no gift receipt could ever cover: your full, undistracted attention for one whole evening.", reference: "— A Christmas Reflection", question: "What's your favorite Christmas memory together so far, and what tradition do you want to start this year?" },
  { type: "seasonal", season: "christmas", content: "The best Christmas gift you can give your partner is often the one nobody can unwrap: patience during the busiest, most stressful week of the year.", reference: "— A Christmas Reflection", question: "How can we protect our relationship from holiday stress this week?" },
  { type: "seasonal", season: "newyear", content: "Instead of separate resolutions this year, try one shared one — something you'll only accomplish by actually doing it together.", reference: "— A New Year Reflection", question: "What's one thing we want to be true about our relationship by this time next year?" },
  { type: "seasonal", season: "newyear", content: "Before you plan the year ahead, take a moment to look back: what are you most proud of about your relationship from this past year?", reference: "— A New Year Reflection", question: "What's the single best thing that happened for us as a couple last year?" },
  { type: "seasonal", season: "valentines", content: "Valentine's Day is one day — but the couples who feel loved all year are the ones who treat ordinary Tuesdays like they matter too.", reference: "— A Valentine's Reflection", question: "What's one 'ordinary Tuesday' thing we could do today that would feel just as special as a big Valentine's gesture?" },
  { type: "seasonal", season: "valentines", content: "Skip the traditional gift this year and give your partner something rarer: a specific, heartfelt reason you'd choose them again.", reference: "— A Valentine's Reflection", question: "If you had to choose your partner all over again today, what would be your reason?" },
  { type: "seasonal", season: "easter", content: "Easter is a story about new beginnings after something looked finished. Is there any part of your relationship that could use a fresh start this season?", reference: "— An Easter Reflection", question: "What's one thing in our relationship that could use a new beginning right now?" },
  { type: "seasonal", season: "easter", content: "Grace means being loved not because you earned it, but simply because you're you. That's worth remembering the next time your partner falls short.", reference: "— An Easter Reflection", question: "Where could a little more grace change how we treat each other this week?" },
];

// ── Daily content selection ────────────────────────────────────────────────────

// Faith couples: verse appears every 4th slot (~25%), prayer folded in alongside
// it, all other categories fill the rest.
const FAITH_CYCLE: InspirationItemType[] = [
  "verse", "quote",         "growth",     "fact",
  "verse", "humor",         "psychology", "love_tip",
  "verse", "kindness",      "date_night", "wisdom",
  "verse", "love_language", "win",        "this_or_that",
  "verse", "communication", "mission",    "gratitude",
  "verse", "conflict",      "prayer",     "prayer",
];

// Non-faith couples: all non-verse, non-prayer categories rotate daily
const NON_FAITH_CYCLE: InspirationItemType[] = [
  "quote",         "growth",       "fact",      "humor",
  "psychology",    "love_tip",     "kindness",  "date_night",
  "wisdom",        "love_language", "win",      "this_or_that",
  "communication", "mission",      "gratitude", "conflict",
];

const POOLS: Record<InspirationItemType, InspirationItem[]> = {
  verse:          VERSES,
  quote:          QUOTES,
  fact:           FACTS,
  growth:         GROWTH,
  humor:          HUMOR,
  psychology:     PSYCHOLOGY,
  love_tip:       LOVE_TIPS,
  kindness:       KINDNESS,
  date_night:     DATE_NIGHTS,
  wisdom:         WISDOM,
  love_language:  LOVE_LANGUAGES,
  win:            WINS,
  this_or_that:   THIS_OR_THAT,
  communication:  COMMUNICATION,
  mission:        MISSIONS,
  prayer:         PRAYERS,
  gratitude:      GRATITUDE,
  conflict:       CONFLICT,
  seasonal:       SEASONAL,
};

// Maps an onboarding "focus area" priority to bonus category slots, so the
// rotation leans (not locks) toward what a couple actually said they wanted
// to grow in. Priorities with no matching category (e.g. "Parenting" — there's
// no parenting-tip category yet) are simply ignored.
const PRIORITY_BONUS: Record<string, InspirationItemType[]> = {
  "Communication":      ["communication"],
  "Date Nights":        ["date_night"],
  "Faith":              ["prayer"],
  "Finances":           [],
  "Household Balance":  [],
  "Habits":             ["growth"],
  "Goals":              ["mission"],
  "Adventure":          ["date_night"],
  "Fun":                ["humor"],
  "Intimacy":           ["love_language"],
};

/** Builds a per-couple personalized cycle: base cycle + up to 4 bonus slots
 *  for categories matching their selected focus areas. Still fully
 *  deterministic (same priorities always produce the same cycle). */
function personalizeCycle(base: InspirationItemType[], priorities: string[]): InspirationItemType[] {
  const bonus: InspirationItemType[] = [];
  for (const p of priorities) {
    for (const type of PRIORITY_BONUS[p] ?? []) {
      if (bonus.length >= 4) break;
      bonus.push(type);
    }
    if (bonus.length >= 4) break;
  }
  return bonus.length > 0 ? [...base, ...bonus] : base;
}

// ── Seasonal windows ───────────────────────────────────────────────────────────
// Computes Easter Sunday for a given year (Meeus/Jones/Butcher algorithm) —
// the only one of the four that isn't a fixed calendar date.
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day   = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function withinDays(date: Date, target: Date, days: number): boolean {
  const ms = Math.abs(date.getTime() - target.getTime());
  return ms <= days * 86_400_000;
}

/** Returns a deterministic seasonal item if today falls within a holiday
 *  window, otherwise null. Checked before the regular cycle so the card
 *  feels timely around the four occasions couples actually notice. */
function getActiveSeasonalItem(date: Date, epochDay: number): InspirationItem | null {
  const year  = date.getFullYear();
  const items = SEASONAL;

  const isChristmas = date.getMonth() === 11 && date.getDate() >= 20 && date.getDate() <= 26;
  const isNewYear    = (date.getMonth() === 11 && date.getDate() === 31) || (date.getMonth() === 0 && date.getDate() <= 2);
  const isValentines = date.getMonth() === 1 && date.getDate() >= 10 && date.getDate() <= 14;
  const isEaster      = withinDays(date, easterSunday(year), 3);

  const season = isChristmas ? "christmas" : isNewYear ? "newyear" : isValentines ? "valentines" : isEaster ? "easter" : null;
  if (!season) return null;

  const pool = items.filter(i => i.season === season);
  if (pool.length === 0) return null;
  return pool[epochDay % pool.length];
}

/**
 * Picks today's InspirationItem deterministically from the content library.
 * Both partners get the exact same result for the same epochDay + faithCouple
 * + priorities input. Categories rotate daily so consecutive days always show
 * different types. A seasonal item overrides the regular rotation when today
 * falls in a holiday window (Christmas, New Year, Valentine's, Easter).
 */
// Deterministic 32-bit integer hash. Same input same output on every device,
// so both partners compute the identical "random-feeling" daily pick with no
// shared state to synchronize.
function hashInt(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = x ^ (x >>> 16);
  return x >>> 0;
}

// The category to show on a given day: random-feeling but deterministic, and
// never the same as the immediately-previous day's category (so a couple never
// sees the same category two days running). Rare triple-collisions can still
// repeat — acceptable per "avoid repeats whenever possible."
function categoryForDay(epochDay: number, categories: InspirationItemType[]): InspirationItemType {
  const n = categories.length;
  if (n <= 1) return categories[0];
  const today     = hashInt(epochDay) % n;
  const yesterday = hashInt(epochDay - 1) % n;
  const idx = today === yesterday ? (today + 1) % n : today;
  return categories[idx];
}

export function selectInspirationItem(
  epochDay: number,
  faithCouple: boolean,
  priorities: string[] = [],
  now: Date = new Date(),
): InspirationItem {
  const seasonal = getActiveSeasonalItem(now, epochDay);
  if (seasonal) return sanitizeInspirationItem(seasonal);

  const base       = faithCouple ? FAITH_CYCLE : NON_FAITH_CYCLE;
  const cycle      = personalizeCycle(base, priorities);
  const categories = Array.from(new Set(cycle));
  const type       = categoryForDay(epochDay, categories);
  const pool       = POOLS[type];
  // Independent seed for the item index so it isn't correlated with the
  // category index — keeps content feeling fresh even within a category.
  return sanitizeInspirationItem(pool[hashInt(epochDay * 31 + 7) % pool.length]);
}

/**
 * Picks a random InspirationItem for a manual refresh — same category
 * universe as the couple's regular rotation (respecting faith + seasonal
 * gating), but randomized rather than date-deterministic, and avoiding an
 * immediate repeat of the currently-showing type when possible.
 */
export function selectRandomInspirationItem(
  faithCouple: boolean,
  priorities: string[] = [],
  excludeType?: InspirationItemType,
): InspirationItem {
  const base  = faithCouple ? FAITH_CYCLE : NON_FAITH_CYCLE;
  const cycle = personalizeCycle(base, priorities);
  const candidateTypes = Array.from(new Set(cycle));
  const pool = candidateTypes.length > 1 && excludeType
    ? candidateTypes.filter(t => t !== excludeType)
    : candidateTypes;

  const type = pool[Math.floor(Math.random() * pool.length)];
  const items = POOLS[type];
  return sanitizeInspirationItem(items[Math.floor(Math.random() * items.length)]);
}

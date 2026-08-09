// ─────────────────────────────────────────────────────────────────────────────
// Faith Journey content — the LONG-TERM guided spiritual growth track for Grow.
//
// This is NOT Today's Devotional (the Home daily habit). Faith Journey is a
// multi-day, guided course with its own content and its own progress. Content
// is personalized to the couple's relationship status (Dating / Engaged /
// Married) and lives here as data — screens never hardcode it.
//
// Each track is a fixed-length journey of days; each day follows the same shape
// (verse → devotional → reflection → prayer) so the screen renders any day
// uniformly. Add days by appending to a track's `days` array — length is
// derived, never hardcoded.
// ─────────────────────────────────────────────────────────────────────────────

import type { RelStatus } from "./relationshipContent";

export type FaithDay = {
  day:        number;   // 1-indexed
  title:      string;
  verse:      string;   // reference + text
  devotional: string;   // 1–2 short paragraphs
  reflection: string;   // one question for the couple to discuss
  prayer:     string;   // a short shared prayer
};

export type FaithJourney = {
  track:    RelStatus;
  title:    string;     // matches the status flagship name
  subtitle: string;
  days:     FaithDay[];
};

const dating: FaithJourney = {
  track: "dating",
  title: "Preparing for Marriage",
  subtitle: "A Christ-centered foundation for the marriage you're moving toward.",
  days: [
    { day: 1, title: "Christ at the Center",
      verse: "\"But seek first the kingdom of God and his righteousness, and all these things will be added to you.\" — Matthew 6:33",
      devotional: "Before you build a life together, decide together who you're building it around. A relationship centered on Christ has an anchor that holds when feelings shift and seasons change. Center Him first, and everything else finds its place.",
      reflection: "What would it look like, practically, to put God first in our relationship this week?",
      prayer: "Father, make You the center of our relationship. Teach us to seek You first, together. Amen." },
    { day: 2, title: "Honest Communication",
      verse: "\"Therefore, having put away falsehood, let each one of you speak the truth with his neighbor.\" — Ephesians 4:25",
      devotional: "Marriages are built and broken on communication. Now is the time to learn to speak truthfully and gently — to say the hard thing with love, and to listen without defending. Practice honesty now and it will protect you later.",
      reflection: "Is there something true I've been afraid to share with you? Can we make space for it?",
      prayer: "Lord, give us courage to be honest and grace to listen well. Amen." },
    { day: 3, title: "Building Trust",
      verse: "\"Whoever is faithful in a very little is also faithful in much.\" — Luke 16:10",
      devotional: "Trust isn't declared; it's earned in small, repeated moments of faithfulness. Keeping the little promises today builds the security you'll lean on for a lifetime. Be someone your partner can count on in the small things.",
      reflection: "What's one small promise I can keep this week that would help you trust me more?",
      prayer: "God, make us faithful in the little things, so trust can grow deep. Amen." },
    { day: 4, title: "Guarding Purity",
      verse: "\"For this is the will of God, your sanctification: that you abstain from sexual immorality.\" — 1 Thessalonians 4:3",
      devotional: "Purity isn't about shame; it's about honoring each other and God with your bodies and hearts. Boundaries set now are a gift to your future marriage — they say, \"You're worth waiting and honoring.\" Decide your standards together, before the moment.",
      reflection: "What boundaries would help us honor God and each other well?",
      prayer: "Father, help us honor You and each other with pure hearts. Give us strength. Amen." },
    { day: 5, title: "Healthy Habits",
      verse: "\"Iron sharpens iron, and one man sharpens another.\" — Proverbs 27:17",
      devotional: "The habits you build now become the rhythms of your marriage. Praying together, serving together, and choosing each other daily aren't grand gestures — they're small habits that shape who you become. Start them now.",
      reflection: "What's one healthy habit we want to carry into marriage?",
      prayer: "Lord, shape our habits so they draw us closer to You and each other. Amen." },
    { day: 6, title: "Serving One Another",
      verse: "\"Through love serve one another.\" — Galatians 5:13",
      devotional: "Love is less about feeling and more about laying yourself down for another. Practice noticing your partner's needs and meeting them without being asked. A servant's heart now is the soil marriage grows in.",
      reflection: "How does each of us most feel loved when the other serves us?",
      prayer: "Jesus, give us servant hearts that put each other first. Amen." },
    { day: 7, title: "Moving Forward Together",
      verse: "\"Commit your work to the Lord, and your plans will be established.\" — Proverbs 16:3",
      devotional: "You've laid a foundation this week — Christ at the center, honesty, trust, purity, healthy habits, and service. Marriage isn't a finish line but a direction. Keep walking it together, committing every plan to the Lord.",
      reflection: "What's one thing from this week we want to keep practicing as we move forward?",
      prayer: "Father, establish our steps. Lead us forward together, toward You. Amen." },
  ],
};

const engaged: FaithJourney = {
  track: "engaged",
  title: "Marriage Preparation",
  subtitle: "Get ready for marriage together — heart, habits, and expectations.",
  days: [
    { day: 1, title: "A Covenant, Not a Contract",
      verse: "\"Therefore what God has joined together, let not man separate.\" — Mark 10:9",
      devotional: "Marriage isn't a deal you can walk away from; it's a covenant God holds together. Entering it with that weight — and that security — changes everything. You're not just promising each other; you're inviting God to bind you.",
      reflection: "What does it mean to us that God is part of our covenant, not just a witness to it?",
      prayer: "Lord, bind us together in covenant love that reflects Your faithfulness. Amen." },
    { day: 2, title: "Talking About Money",
      verse: "\"For where your treasure is, there your heart will be also.\" — Matthew 6:21",
      devotional: "Few things test a marriage like money. Now is the time to talk openly about debt, spending, giving, and dreams — before the wedding bills arrive. Align your hearts and your budget, and money becomes a tool, not a battleground.",
      reflection: "What money habits or fears do we each bring into this marriage?",
      prayer: "Father, help us steward our resources with unity and generosity. Amen." },
    { day: 3, title: "Naming Expectations",
      verse: "\"Let each of you look not only to his own interests, but also to the interests of others.\" — Philippians 2:4",
      devotional: "Unspoken expectations become tomorrow's disappointments. Roles, holidays, in-laws, chores, rest — talk about the assumptions you each carry. Naming them now turns silent letdowns into shared decisions.",
      reflection: "What's one expectation about married life I've never actually said out loud?",
      prayer: "Lord, help us surface what's unspoken and align our hearts. Amen." },
    { day: 4, title: "Handling Conflict Well",
      verse: "\"Be angry and do not sin; do not let the sun go down on your anger.\" — Ephesians 4:26",
      devotional: "You will disagree — that's not the danger. The danger is fighting to win instead of fighting for each other. Decide now how you'll pause, repair, and return. A couple that repairs well is a couple that lasts.",
      reflection: "How do each of us tend to react in conflict, and how can we help each other?",
      prayer: "God, make us quick to repair and slow to wound. Amen." },
    { day: 5, title: "Communication for a Lifetime",
      verse: "\"Let your speech always be gracious, seasoned with salt.\" — Colossians 4:6",
      devotional: "The way you talk becomes the atmosphere of your home. Gracious words build; careless words tear down. Build patterns now — checking in, speaking kindly, listening fully — that will carry you through decades.",
      reflection: "What's one communication habit we want to build before the wedding?",
      prayer: "Lord, let our words give grace and build each other up. Amen." },
    { day: 6, title: "Building Your Rhythms",
      verse: "\"But as for me and my house, we will serve the Lord.\" — Joshua 24:15",
      devotional: "A thriving marriage runs on rhythms — of prayer, rest, connection, and worship. Decide together what your household will be about. The rhythms you choose now become the culture of your home.",
      reflection: "What weekly rhythms do we want our marriage and home to be built on?",
      prayer: "Father, help us build a home that serves You together. Amen." },
    { day: 7, title: "Building Your Future Together",
      verse: "\"Commit your work to the Lord, and your plans will be established.\" — Proverbs 16:3",
      devotional: "You're not just planning a wedding; you're planning a marriage. Dream together about the life, family, and legacy you want to build — and commit all of it to the Lord. He establishes the plans surrendered to Him.",
      reflection: "What kind of future do we feel God inviting us to build together?",
      prayer: "Lord, establish the future we commit to You. Lead us into it together. Amen." },
  ],
};

const single: FaithJourney = {
  track: "single",
  title: "Becoming Ready",
  subtitle: "Prepare your own heart for the marriage you hope for.",
  days: [
    { day: 1, title: "Rooted Before Joined",
      verse: "\"Blessed is the man who trusts in the Lord... He is like a tree planted by water.\" — Jeremiah 17:7-8",
      devotional: "A tree is not made strong by the tree beside it. It is made strong by its roots. Before you are joined to anyone, go deep — in prayer, in honesty, in character. The person you become while you wait is the person you will bring.",
      reflection: "Where are my roots shallow right now, and what would it take to go deeper?",
      prayer: "Father, root me in You before You root me to anyone else. Amen." },
    { day: 2, title: "Content, Not Passive",
      verse: "\"I have learned in whatever situation I am to be content.\" — Philippians 4:11",
      devotional: "Contentment is not pretending you don't want marriage. It is refusing to put your life on hold until it arrives. Paul learned contentment — it was practiced, not felt. Live fully now, and let longing sit beside gratitude rather than in place of it.",
      reflection: "What am I postponing until I'm in a relationship that I could begin today?",
      prayer: "Lord, teach me to want well without waiting idly. Amen." },
    { day: 3, title: "Healing What You'd Carry In",
      verse: "\"He heals the brokenhearted and binds up their wounds.\" — Psalm 147:3",
      devotional: "Whatever is unhealed does not stay behind at the altar — it walks in with you. Old wounds, family patterns, the way you learned to handle anger or absence. Naming them now is not dwelling on the past; it is refusing to hand it to someone else.",
      reflection: "What pattern from my past would I most likely repeat in a marriage?",
      prayer: "God, heal what I would otherwise pass on. Amen." },
    { day: 4, title: "Becoming, Not Just Finding",
      verse: "\"Above all else, guard your heart, for everything you do flows from it.\" — Proverbs 4:23",
      devotional: "Most of the energy spent on relationships goes into finding the right person. Far less goes into becoming one. Ask the harder question: would the person I'm hoping for be glad to find me as I am today?",
      reflection: "What is one quality I'm looking for that I have not yet built in myself?",
      prayer: "Lord, make me into someone worth being joined to. Amen." },
    { day: 5, title: "Standards Without Fantasy",
      verse: "\"Charm is deceptive, and beauty is fleeting; but a woman who fears the Lord is to be praised.\" — Proverbs 31:30",
      devotional: "Clarity protects you; fantasy costs you. Know the few things that genuinely matter — character, faith, kindness, honesty — and hold them firmly. Then hold everything else loosely. Confusing preferences with convictions leads people to wait forever, or to settle badly.",
      reflection: "Which of my standards are convictions, and which are only preferences?",
      prayer: "Father, give me clear eyes and an honest heart. Amen." },
    { day: 6, title: "Faithful in the Small Things",
      verse: "\"Whoever is faithful in very little is also faithful in much.\" — Luke 16:10",
      devotional: "Marriage does not create discipline; it reveals it. How you handle money, time, conflict, and promises right now is how you will handle them with someone else watching. The small habits you keep alone become the marriage you build together.",
      reflection: "What small area of unfaithfulness would grow costly inside a marriage?",
      prayer: "Jesus, make me trustworthy in what is small. Amen." },
    { day: 7, title: "Trusting the Timing",
      verse: "\"He has made everything beautiful in its time.\" — Ecclesiastes 3:11",
      devotional: "Preparation is your work; timing is not. You can do everything here faithfully and still wait. That is not failure. Keep building, keep trusting, and let this season form you rather than merely delay you.",
      reflection: "What would change if I trusted that this season has a purpose?",
      prayer: "Lord, I give You the timing. Form me while I wait. Amen." },
  ],
};

export const FAITH_JOURNEYS: Record<RelStatus, FaithJourney> = { single, dating, engaged };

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

const married: FaithJourney = {
  track: "married",
  title: "Marriage Foundations",
  subtitle: "Strengthen the foundation of your marriage, one day at a time.",
  days: [
    { day: 1, title: "Built on the Rock",
      verse: "\"Everyone who hears these words of mine and does them will be like a wise man who built his house on the rock.\" — Matthew 7:24",
      devotional: "Every marriage gets storms. What matters is the foundation. A marriage built on Christ — and on doing His words, not just hearing them — stands when the winds come. Recommit today to build on the rock.",
      reflection: "Where is our marriage most solid, and where do we need a stronger foundation?",
      prayer: "Lord, build our marriage on You. Make us wise builders. Amen." },
    { day: 2, title: "Love That Endures",
      verse: "\"Love is patient and kind... it bears all things, believes all things, hopes all things, endures all things.\" — 1 Corinthians 13:4,7",
      devotional: "Real love is less a feeling and more a choice you renew daily. Patience when you're tired, kindness when you're annoyed, hope when it's hard — this is the love that endures. Choose it again today.",
      reflection: "Which part of 1 Corinthians 13 do I most need to grow in toward you?",
      prayer: "Father, grow in us a love that endures like Yours. Amen." },
    { day: 3, title: "Grace and Forgiveness",
      verse: "\"Bearing with one another and forgiving each other... as the Lord has forgiven you.\" — Colossians 3:13",
      devotional: "No marriage survives without forgiveness. Keeping score turns a spouse into an opponent. Choosing grace — again and again — keeps you teammates. Let go of what you've been carrying and forgive as you've been forgiven.",
      reflection: "Is there anything I've been holding onto that I need to release today?",
      prayer: "Lord, help us forgive freely, as You've forgiven us. Amen." },
    { day: 4, title: "Cherishing Each Other",
      verse: "\"He who loves his wife loves himself.\" — Ephesians 5:28",
      devotional: "It's easy to stop seeing the person you see every day. Cherishing means noticing again — their heart, their effort, their worth — and saying it out loud. Make your spouse feel treasured today, not assumed.",
      reflection: "What's something I treasure about you that I don't say often enough?",
      prayer: "God, help us truly see and cherish each other. Amen." },
    { day: 5, title: "Serving Together",
      verse: "\"Serve one another humbly in love.\" — Galatians 5:13",
      devotional: "A marriage turned only inward grows small. A marriage turned outward — serving your family, church, and neighbors together — grows strong and joyful. Find a way to give together, and watch your bond deepen.",
      reflection: "How could we serve someone outside our marriage together this month?",
      prayer: "Jesus, give us a shared mission to serve others in love. Amen." },
    { day: 6, title: "Praying Together",
      verse: "\"Again I say to you, if two of you agree on earth about anything they ask, it will be done for them by my Father.\" — Matthew 18:19",
      devotional: "Couples who pray together invite God into the center of their marriage. It doesn't have to be long or eloquent — just honest and shared. Praying together aligns two hearts before the One who holds them.",
      reflection: "How can we make praying together a regular rhythm in our marriage?",
      prayer: "Father, teach us to bring our marriage to You together, daily. Amen." },
    { day: 7, title: "A Lasting Legacy",
      verse: "\"But as for me and my house, we will serve the Lord.\" — Joshua 24:15",
      devotional: "Your marriage is writing a story — one your family, and maybe generations, will read. Decide what it will say. A marriage that serves the Lord together leaves a legacy far beyond itself. Keep building it, day by day.",
      reflection: "What legacy do we want our marriage to leave?",
      prayer: "Lord, make our marriage a lasting testimony of Your faithfulness. Amen." },
  ],
};

export const FAITH_JOURNEYS: Record<RelStatus, FaithJourney> = { dating, engaged, married };

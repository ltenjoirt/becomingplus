// ── Living Your Faith — Monthly Mission content (pure, offline) ────────────────
// The single source of truth for the twelve monthly missions. One mission per
// calendar month (Jan–Dec), chosen deterministically from the month number so
// BOTH partners always resolve the identical mission with no per-device drift.
//
// Each mission carries everything the Current Mission screen and the (later)
// badge + Memory need: title, description, why it matters, practical ideas,
// estimated time, the month's Scripture, and the badge it unlocks. Faith-centered
// and encouraging — never guilt-based, never a checklist chore.
//
// No emojis anywhere (product rule). The optional `icon` is a clean Ionicons
// glyph used on the Home card and mission screen.
// ──────────────────────────────────────────────────────────────────────────────

export type MissionScripture = {
  reference: string;   // e.g. "2 Corinthians 9:7"
  text:      string;   // a short passage
};

export type Mission = {
  id:            string;   // stable id, e.g. "lyf-08"
  month:         number;   // 1–12 (calendar month this mission belongs to)
  title:         string;
  description:   string;
  whyItMatters:  string;
  practicalIdeas: string[];
  estimatedTime: string;
  scripture:     MissionScripture;
  badgeId:       string;   // unlocked on completion (badge system: Phase 4)
  badgeName:     string;
  icon:          string;   // Ionicons name (no emoji)
};

export const MISSIONS: Mission[] = [
  {
    id: "lyf-01", month: 1,
    title: "Declutter & Donate",
    description: "Go through your home together and donate clothes, toys, or household items to a local charity or family in need.",
    whyItMatters: "Generosity helps couples loosen their grip on possessions and use what they have to bless others.",
    practicalIdeas: [
      "Go through your closets together.",
      "Ask your children to choose toys to donate.",
      "Donate useful household items.",
      "Give directly to a family in need.",
      "Support a church or local nonprofit.",
    ],
    estimatedTime: "1–3 hours",
    scripture: { reference: "Luke 12:33", text: "Sell your possessions and give to the poor. Provide purses for yourselves that will not wear out, a treasure in heaven that will never fail." },
    badgeId: "generous_heart", badgeName: "Generous Heart", icon: "gift-outline",
  },
  {
    id: "lyf-02", month: 2,
    title: "Bless Someone Anonymously",
    description: "Quietly meet a need or brighten someone's day without taking any credit for it.",
    whyItMatters: "Giving in secret keeps the heart humble and turns generosity into worship rather than performance.",
    practicalIdeas: [
      "Leave a generous tip with an encouraging note.",
      "Pay for the order behind you.",
      "Drop off groceries on a doorstep.",
      "Send an anonymous gift to someone struggling.",
      "Cover a bill for a family in need.",
    ],
    estimatedTime: "30–60 minutes",
    scripture: { reference: "Matthew 6:3–4", text: "But when you give to the needy, do not let your left hand know what your right hand is doing, so that your giving may be in secret." },
    badgeId: "secret_blessing", badgeName: "Secret Blessing", icon: "eye-off-outline",
  },
  {
    id: "lyf-03", month: 3,
    title: "Serve Your Community",
    description: "Give your time together to serve a local organization, ministry, or neighbor.",
    whyItMatters: "Serving side by side grows a couple's compassion and roots you more deeply in your community.",
    practicalIdeas: [
      "Volunteer at a food bank or shelter.",
      "Help at a church serve day.",
      "Clean up a local park together.",
      "Assist an elderly neighbor with chores.",
      "Serve a meal to those in need.",
    ],
    estimatedTime: "2–4 hours",
    scripture: { reference: "Galatians 5:13", text: "You, my brothers and sisters, were called to be free. But do not use your freedom to indulge the flesh; rather, serve one another humbly in love." },
    badgeId: "servants_heart", badgeName: "Servant's Heart", icon: "people-outline",
  },
  {
    id: "lyf-04", month: 4,
    title: "Encourage Someone",
    description: "Intentionally lift up someone who needs encouragement this month.",
    whyItMatters: "Words of life can change a person's whole week — and reminding others of their worth reflects God's heart.",
    practicalIdeas: [
      "Write a heartfelt note or letter.",
      "Send an encouraging message to a friend.",
      "Thank someone who has impacted your life.",
      "Speak life over someone who is discouraged.",
      "Publicly affirm someone who serves quietly.",
    ],
    estimatedTime: "30–60 minutes",
    scripture: { reference: "1 Thessalonians 5:11", text: "Therefore encourage one another and build each other up, just as in fact you are doing." },
    badgeId: "encourager", badgeName: "Encourager", icon: "chatbubble-ellipses-outline",
  },
  {
    id: "lyf-05", month: 5,
    title: "Visit or Support Someone Lonely",
    description: "Reach out to someone who is isolated, grieving, or lonely, and show them they are seen.",
    whyItMatters: "Compassion moves toward people in their pain — and simply showing up is often the greatest gift.",
    practicalIdeas: [
      "Visit someone who is homebound or elderly.",
      "Share a meal with someone who is alone.",
      "Call someone who is grieving.",
      "Spend time at a care home.",
      "Invite someone lonely into your plans.",
    ],
    estimatedTime: "1–2 hours",
    scripture: { reference: "Matthew 25:40", text: "The King will reply, 'Truly I tell you, whatever you did for one of the least of these brothers and sisters of mine, you did for me.'" },
    badgeId: "compassion", badgeName: "Compassion", icon: "heart-outline",
  },
  {
    id: "lyf-06", month: 6,
    title: "Practice Hospitality",
    description: "Open your home and your table to others with warmth and generosity.",
    whyItMatters: "Hospitality turns a home into a place of belonging, where people feel loved and welcomed.",
    practicalIdeas: [
      "Invite a family over for dinner.",
      "Host neighbors you'd like to know better.",
      "Welcome someone new to the area.",
      "Share a meal with someone far from home.",
      "Open your table to someone eating alone.",
    ],
    estimatedTime: "2–3 hours",
    scripture: { reference: "Hebrews 13:2", text: "Do not forget to show hospitality to strangers, for by so doing some people have shown hospitality to angels without knowing it." },
    badgeId: "open_table", badgeName: "Open Table", icon: "restaurant-outline",
  },
  {
    id: "lyf-07", month: 7,
    title: "Meet a Practical Need",
    description: "Find a tangible, real-world need and meet it together.",
    whyItMatters: "Faith becomes real when love moves from words into action that genuinely helps someone.",
    practicalIdeas: [
      "Help someone with a home or car repair.",
      "Buy groceries for a struggling family.",
      "Offer childcare to tired parents.",
      "Run errands for someone unable to.",
      "Provide a meal train for a new family.",
    ],
    estimatedTime: "1–3 hours",
    scripture: { reference: "1 John 3:17–18", text: "If anyone has material possessions and sees a brother or sister in need but has no pity on them, how can the love of God be in that person? Let us love not with words but with actions and in truth." },
    badgeId: "helping_hands", badgeName: "Helping Hands", icon: "construct-outline",
  },
  {
    id: "lyf-08", month: 8,
    title: "Financial Generosity",
    description: "Prayerfully bless a person, family, ministry, or organization in need.",
    whyItMatters: "Giving cheerfully loosens money's grip on our hearts and reflects the open-handed generosity of God.",
    practicalIdeas: [
      "Give to a family walking through hardship.",
      "Support a ministry or missionary.",
      "Cover a specific bill or expense.",
      "Contribute to a local benevolence fund.",
      "Set aside a generosity gift together.",
    ],
    estimatedTime: "30–60 minutes",
    scripture: { reference: "2 Corinthians 9:7", text: "Each of you should give what you have decided in your heart to give, not reluctantly or under compulsion, for God loves a cheerful giver." },
    badgeId: "faithful_steward", badgeName: "Faithful Steward", icon: "wallet-outline",
  },
  {
    id: "lyf-09", month: 9,
    title: "Pray Intentionally for Others",
    description: "Devote focused time to praying for the people and needs God places on your hearts.",
    whyItMatters: "Praying together for others deepens a couple's shared faith and invites God into the lives of those you love.",
    practicalIdeas: [
      "Make a prayer list as a couple.",
      "Ask friends how you can pray for them.",
      "Pray over your neighborhood together.",
      "Set a daily prayer time this month.",
      "Follow up to see how prayers were answered.",
    ],
    estimatedTime: "30–60 minutes",
    scripture: { reference: "1 Timothy 2:1", text: "I urge, then, first of all, that petitions, prayers, intercession and thanksgiving be made for all people." },
    badgeId: "prayer_warrior", badgeName: "Prayer Warrior", icon: "hand-left-outline",
  },
  {
    id: "lyf-10", month: 10,
    title: "Share Your Faith",
    description: "Gently and lovingly share the hope of your faith with someone this month.",
    whyItMatters: "Sharing faith with gentleness and respect offers others the same hope that anchors your own marriage.",
    practicalIdeas: [
      "Share your story with someone who asks.",
      "Invite a friend to church or a study.",
      "Offer to pray with someone in need.",
      "Have an honest conversation about faith.",
      "Give a meaningful book or resource.",
    ],
    estimatedTime: "1–2 hours",
    scripture: { reference: "1 Peter 3:15", text: "But in your hearts revere Christ as Lord. Always be prepared to give an answer to everyone who asks you to give the reason for the hope that you have. But do this with gentleness and respect." },
    badgeId: "bold_faith", badgeName: "Bold Faith", icon: "megaphone-outline",
  },
  {
    id: "lyf-11", month: 11,
    title: "Give Thanks Through Action",
    description: "Turn gratitude into action by honoring and blessing the people you're thankful for.",
    whyItMatters: "Thankfulness grows deeper when it moves beyond feeling into tangible expressions of love.",
    practicalIdeas: [
      "Write thank-you notes to people who've shaped you.",
      "Bless someone who serves behind the scenes.",
      "Honor a mentor, teacher, or pastor.",
      "Give back to a place that helped you.",
      "Serve a meal in gratitude to others.",
    ],
    estimatedTime: "1–2 hours",
    scripture: { reference: "1 Thessalonians 5:18", text: "Give thanks in all circumstances; for this is God's will for you in Christ Jesus." },
    badgeId: "thankful_heart", badgeName: "Thankful Heart", icon: "leaf-outline",
  },
  {
    id: "lyf-12", month: 12,
    title: "Complete a Christmas Blessing",
    description: "Let your light shine this Christmas by blessing someone who needs it most.",
    whyItMatters: "Christmas is the season of the greatest gift — and reflecting that generosity keeps its true meaning alive.",
    practicalIdeas: [
      "Adopt a family for Christmas.",
      "Provide gifts for children in need.",
      "Bless someone working through the holidays.",
      "Deliver a meal or care package.",
      "Give generously to a Christmas outreach.",
    ],
    estimatedTime: "2–4 hours",
    scripture: { reference: "Matthew 5:16", text: "In the same way, let your light shine before others, that they may see your good deeds and glorify your Father in heaven." },
    badgeId: "light_of_the_world", badgeName: "Light of the World", icon: "star-outline",
  },
];

// The special yearly badge, unlocked when all 12 monthly missions are completed
// within the same calendar year.
export const YEARLY_BADGE = {
  id:   "faith_in_action",
  name: "Faith in Action",
  desc: "Completed all 12 monthly missions in one year",
  icon: "flame-outline",
} as const;

// The mission for a given 1–12 calendar month. Deterministic and pure, so both
// partners always resolve the identical mission from the same month.
export function missionForMonth(month: number): Mission {
  return MISSIONS.find(m => m.month === month) ?? MISSIONS[0];
}

export function missionById(id: string): Mission | undefined {
  return MISSIONS.find(m => m.id === id);
}

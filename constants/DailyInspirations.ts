// ── Daily Inspiration system ───────────────────────────────────────────────────
// Add messages freely to either pool — the selection logic is purely index-based
// so no other code changes are needed when expanding the lists.

const GENERAL: string[] = [
  // Relationship quotes
  "Love grows in the little moments.",
  "Never stop dating each other.",
  "Love is a choice made every single day.",
  "The best couples keep choosing each other.",
  "Two hearts, one direction.",
  "Love is built, not found.",
  "Strong relationships are built, not given.",
  "Keep choosing each other.",
  "Love deeply and often.",
  "True intimacy is being fully known.",

  // Marriage encouragement
  "Make your partner feel chosen today.",
  "Celebrate the ordinary days.",
  "Every day is another chance to grow together.",
  "Your relationship is your greatest project.",
  "Be someone your partner can come home to.",
  "Adventure keeps love alive.",
  "Dream together out loud.",
  "You are each other's safe place.",
  "The goal is a life well-loved.",
  "Every season of love has something beautiful.",

  // Communication reminders
  "Small conversations build lasting relationships.",
  "Be quick to listen, slow to speak.",
  "Listen to understand, not to reply.",
  "Say it out loud — they need to hear it.",
  "Never assume — always ask.",
  "Hard conversations make strong relationships.",
  "Your tone matters more than your words.",
  "Being understood is a gift — give it.",
  "Ask 'how are you really doing?' today.",
  "Check in on each other's hearts.",
  "Put your phone down. Be present.",

  // Relationship tips
  "One date night a week changes everything.",
  "Create rituals only you two share.",
  "Conflict is normal. Contempt is not.",
  "Forgiveness is a gift you give yourself.",
  "Don't keep score — keep connection.",
  "The best apology is changed behavior.",
  "Show up even when it's hard.",
  "Ask 'how can I help?' more often.",
  "Hug for at least 7 seconds today.",
  "Grow together or apart — choose together.",
  "Say 'us' more than 'me'.",
  "Make your home a place of peace.",
  "Invest in what you want to grow.",

  // Motivational one-liners
  "Choose kindness today.",
  "Laugh together often.",
  "Appreciation is the oxygen of a relationship.",
  "Gratitude turns ordinary moments into gifts.",
  "Be the partner you wish you had.",
  "Quality time heals almost anything.",
  "Patience is a form of love.",
  "Keep your heart open.",
  "Be a soft place to land.",
  "Love out loud today.",
  "Make time, not excuses.",
  "Hold hands more.",
  "Compliment your partner today.",
  "Celebrate each other's wins.",
  "A shared laugh is a shared bond.",
  "Small acts of love compound over time.",
  "Surprise each other with small kindnesses.",
  "Every morning is a fresh start together.",

  // Fun relationship facts
  "Couples who laugh together stay together.",
  "Eye contact deepens emotional connection.",
  "Sharing meals brings couples closer.",
  "Physical touch reduces stress — science says so.",
  "Saying 'I was wrong' is a superpower.",
  "Happy couples disagree — they just do it kindly.",
  "Curiosity keeps love fresh.",
  "Couples who travel together grow together.",
  "Shared goals build shared identity.",
  "The little things are the big things.",
  "Trust is built in small moments.",
];

const FAITH: string[] = [
  "Love is patient, love is kind. — 1 Cor 13:4",
  "Two are better than one. — Eccl 4:9",
  "Above all, love each other deeply. — 1 Pet 4:8",
  "Be kind and compassionate. — Eph 4:32",
  "Forgive as the Lord forgave you. — Col 3:13",
  "Let all you do be done in love. — 1 Cor 16:14",
  "Love bears all things. — 1 Cor 13:7",
  "Love never fails. — 1 Cor 13:8",
  "Let love be genuine. — Rom 12:9",
  "Clothe yourselves with love. — Col 3:14",
  "A cord of three strands is not quickly broken. — Eccl 4:12",
  "Be devoted to one another in love. — Rom 12:10",
  "Love does not keep a record of wrongs. — 1 Cor 13:5",
  "He who finds a wife finds a good thing. — Prov 18:22",
  "Walk in love, as Christ loved us. — Eph 5:2",
  "Love hopes all things. — 1 Cor 13:7",
  "Pray together — it binds hearts.",
  "God's love is the model. Mirror it.",
  "Rejoice with the wife of your youth. — Prov 5:18",
  "Love endures all things. — 1 Cor 13:7",
];

/**
 * Returns today's daily inspiration.
 * Deterministic by calendar date — the same message shows all day on both devices.
 * Faith couples receive a faith verse roughly twice per week (on days 0 and 3 mod 7).
 */
export function getDailyInspiration(isFaithCouple: boolean): string {
  const epoch = Math.floor(Date.now() / 86400000);
  if (isFaithCouple && (epoch % 7 === 0 || epoch % 7 === 3)) {
    return FAITH[epoch % FAITH.length];
  }
  return GENERAL[epoch % GENERAL.length];
}

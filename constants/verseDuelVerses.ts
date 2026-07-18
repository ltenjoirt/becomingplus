// Verse Duel verse bank — used by the Verse Duel mini-game
// (components/VerseDuelGameScreen.tsx). Both partners memorize the same fixed
// verse, chosen once at challenge creation, and self-confirm when they've got
// it — first to mark complete wins. No accuracy grading for beta.

export type VerseTheme      = "Faith" | "Trust" | "Love" | "Forgiveness" | "Marriage" | "Wisdom";
export type VerseDifficulty = "easy" | "medium" | "hard";

export type DuelVerse = {
  id:         string;
  reference:  string;
  text:       string;
  theme:      VerseTheme;
  difficulty: VerseDifficulty;
  devotional: string;
  prompts:    string[]; // conversation prompts shown after both partners finish
};

export const VERSE_DUEL_VERSES: DuelVerse[] = [
  // ── Faith ──────────────────────────────────────────────────────────────────
  {
    id: "f01", reference: "Hebrews 11:1", theme: "Faith", difficulty: "medium",
    text: "Now faith is confidence in what we hope for and assurance about what we do not see.",
    devotional: "Faith isn't wishful thinking — it's a settled confidence that what God has promised is real, even before we can see it play out.",
    prompts: ["Where in our life right now do we need more confidence in what we can't yet see?", "What's one promise of God we're standing on together?"],
  },
  {
    id: "f02", reference: "2 Corinthians 5:7", theme: "Faith", difficulty: "easy",
    text: "For we live by faith, not by sight.",
    devotional: "It's easy to make decisions based only on what's visible and certain. This verse calls us to let faith — not just the facts in front of us — guide how we live.",
    prompts: ["What's a decision we're facing where faith needs to lead over fear?", "How have we seen faith carry us through something uncertain before?"],
  },
  {
    id: "f03", reference: "Romans 10:17", theme: "Faith", difficulty: "medium",
    text: "So faith comes from hearing, and hearing through the word of Christ.",
    devotional: "Faith grows the way anything grows — with regular input. The more we're in God's word together, the stronger our shared faith becomes.",
    prompts: ["What would it look like for us to spend more time in Scripture together?", "What's one truth from God's word that's grown our faith recently?"],
  },

  // ── Trust ──────────────────────────────────────────────────────────────────
  {
    id: "t01", reference: "Proverbs 3:5-6", theme: "Trust", difficulty: "hard",
    text: "Trust in the LORD with all your heart, and do not lean on your own understanding. In all your ways acknowledge him, and he will make straight your paths.",
    devotional: "Trusting God fully means holding our own plans loosely. When we bring Him into every decision — not just the big ones — He's faithful to guide us.",
    prompts: ["Where are we leaning on our own understanding instead of trusting God together?", "What would it look like to acknowledge God in a decision we're making this week?"],
  },
  {
    id: "t02", reference: "Psalm 56:3", theme: "Trust", difficulty: "easy",
    text: "When I am afraid, I put my trust in you.",
    devotional: "Fear and trust can coexist for a moment — but trust is the choice we make in spite of the fear, not the absence of it.",
    prompts: ["What's something we're afraid of right now that we can hand over together?", "How do we remind each other to trust God when fear creeps in?"],
  },
  {
    id: "t03", reference: "Isaiah 26:3", theme: "Trust", difficulty: "medium",
    text: "You keep him in perfect peace whose mind is stayed on you, because he trusts in you.",
    devotional: "Peace isn't the absence of chaos around us — it's the presence of a steady mind fixed on God in the middle of it.",
    prompts: ["What keeps pulling our minds away from peace lately?", "What's one practice that helps us keep our minds 'stayed' on God?"],
  },

  // ── Love ───────────────────────────────────────────────────────────────────
  {
    id: "l01", reference: "1 Corinthians 13:4-5", theme: "Love", difficulty: "hard",
    text: "Love is patient and kind; love does not envy or boast; it is not arrogant or rude. It does not insist on its own way; it is not irritable or resentful.",
    devotional: "This is a checklist worth returning to often in marriage — not to keep score, but to ask honestly which of these we need to grow in this season.",
    prompts: ["Which part of this verse is hardest for us to live out right now?", "Where have you seen the other person show this kind of love recently?"],
  },
  {
    id: "l02", reference: "1 John 4:19", theme: "Love", difficulty: "easy",
    text: "We love because he first loved us.",
    devotional: "Our capacity to love each other well isn't self-generated — it flows out of first receiving God's love. The fuller we understand His love, the more we have to give.",
    prompts: ["How does remembering God's love for us change how we love each other?", "What's a tangible way you've felt loved by God this week?"],
  },
  {
    id: "l03", reference: "Song of Solomon 8:7", theme: "Love", difficulty: "medium",
    text: "Many waters cannot quench love, neither can floods drown it.",
    devotional: "Real love isn't fragile — it's built to withstand pressure. That doesn't mean it's easy, but it does mean it's durable when both people keep choosing it.",
    prompts: ["What season has tested our love the most, and how did we get through it?", "What's one thing that makes our love feel unshakable?"],
  },

  // ── Forgiveness ────────────────────────────────────────────────────────────
  {
    id: "fg01", reference: "Ephesians 4:32", theme: "Forgiveness", difficulty: "medium",
    text: "Be kind to one another, tenderhearted, forgiving one another, as God in Christ forgave you.",
    devotional: "The standard for how we forgive each other isn't 'fair' — it's how completely we've been forgiven. That's a high, freeing bar.",
    prompts: ["Is there something small we're still holding onto that needs to be let go?", "How does remembering how we've been forgiven change how quickly we forgive each other?"],
  },
  {
    id: "fg02", reference: "Colossians 3:13", theme: "Forgiveness", difficulty: "hard",
    text: "Bearing with one another and, if one has a complaint against another, forgiving each other; as the Lord has forgiven you, so you also must forgive.",
    devotional: "\"Bearing with\" comes before forgiving — some friction just needs patience, not a formal apology. Both matter in a healthy marriage.",
    prompts: ["What's something we've learned to just 'bear with' in each other?", "Is there a complaint either of us is still carrying that we should name and release?"],
  },
  {
    id: "fg03", reference: "Matthew 6:14", theme: "Forgiveness", difficulty: "easy",
    text: "For if you forgive others their trespasses, your heavenly Father will also forgive you.",
    devotional: "Forgiveness isn't optional for a Christian — it's tied to our own relationship with God. Withholding it from each other costs more than we realize.",
    prompts: ["Why do you think unforgiveness is so costly, even when it feels justified?", "What helps us forgive quickly instead of letting things build up?"],
  },

  // ── Marriage ───────────────────────────────────────────────────────────────
  {
    id: "m01", reference: "Ecclesiastes 4:9-10", theme: "Marriage", difficulty: "hard",
    text: "Two are better than one, because they have a good reward for their toil. For if they fall, one will lift up his fellow.",
    devotional: "Marriage is meant to be a partnership where hardship is shared and no one has to carry the whole weight alone.",
    prompts: ["Where have you felt 'lifted up' by the other person recently?", "What's one burden we should be carrying together instead of separately?"],
  },
  {
    id: "m02", reference: "Genesis 2:24", theme: "Marriage", difficulty: "medium",
    text: "Therefore a man shall leave his father and his mother and hold fast to his wife, and they shall become one flesh.",
    devotional: "Marriage means a new primary loyalty — leaving old patterns and independence behind to build something unified together.",
    prompts: ["What does 'leaving and holding fast' look like practically for us right now?", "Where do we still need to grow into being 'one' rather than two separate lives?"],
  },
  {
    id: "m03", reference: "Mark 10:9", theme: "Marriage", difficulty: "easy",
    text: "What therefore God has joined together, let not man separate.",
    devotional: "God's design for marriage is permanence and protection — a covenant worth guarding fiercely against anything that threatens to pull it apart.",
    prompts: ["What's one thing we can do this month to actively protect our marriage?", "What outside pressures do we need to guard against together?"],
  },

  // ── Wisdom ─────────────────────────────────────────────────────────────────
  {
    id: "w01", reference: "Proverbs 9:10", theme: "Wisdom", difficulty: "medium",
    text: "The fear of the LORD is the beginning of wisdom, and the knowledge of the Holy One is insight.",
    devotional: "Real wisdom starts with humility before God, not just accumulating information. The more we know Him, the clearer our judgment becomes.",
    prompts: ["Where do we need more wisdom as a couple right now?", "How has knowing God better changed the way you make decisions?"],
  },
  {
    id: "w02", reference: "James 1:5", theme: "Wisdom", difficulty: "hard",
    text: "If any of you lacks wisdom, let him ask God, who gives generously to all without reproach, and it will be given him.",
    devotional: "We don't have to figure everything out on our own — God invites us to simply ask, and He gives generously, without making us feel foolish for needing help.",
    prompts: ["What's a decision we should be praying about together instead of stressing over alone?", "When have we asked God for wisdom and clearly seen Him provide it?"],
  },
  {
    id: "w03", reference: "Proverbs 27:17", theme: "Wisdom", difficulty: "easy",
    text: "Iron sharpens iron, and one man sharpens another.",
    devotional: "A good marriage should make both people better — sharper, more mature, more like who God made them to be — not just more comfortable.",
    prompts: ["How has your spouse 'sharpened' you in a way you're grateful for?", "Where could we be challenging each other to grow more than we currently do?"],
  },
];

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const VERSE_BY_ID: Record<string, DuelVerse> = Object.fromEntries(
  VERSE_DUEL_VERSES.map(v => [v.id, v]),
);

export function getVerseById(id: string): DuelVerse | undefined {
  return VERSE_BY_ID[id];
}

// Picks one verse of the given difficulty for a new Verse Duel challenge,
// preferring verses not recently used so back-to-back duels rarely repeat.
export function pickRandomVerse(difficulty: VerseDifficulty, excludeIds: string[] = []): DuelVerse {
  const bucket = VERSE_DUEL_VERSES.filter(v => v.difficulty === difficulty);
  const exclude = new Set(excludeIds);
  const fresh = bucket.filter(v => !exclude.has(v.id));
  const pool = fresh.length > 0 ? fresh : bucket;
  return shuffle(pool)[0];
}

// Rough heuristic: an average adult can commit ~8 words/minute to memory for a
// short passage. Floors at 2 minutes so even one-line verses feel achievable.
export function estimateMemorizeMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.round(words / 8));
}

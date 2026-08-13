// ─────────────────────────────────────────────────────────────────────────────
// The Grow library — every section, card and category on the Grow tab.
//
//   Today = do the work.   Grow = explore the work.   Me = manage yourself.
//
// ── This file is the whole information architecture ──────────────────────────
//
// The Grow screen renders THIS. Adding a card, reordering a section, retagging
// something into a different category, or pointing a card at a real screen once
// it exists — all of it happens here, and no screen code changes. `app/grow-
// section.tsx` reads the same data for both "See All" and category filtering,
// so there is exactly one source of truth.
//
// ── `route` vs `placeholder` ─────────────────────────────────────────────────
//
// A card either points at a REAL existing screen (`route`) or is honestly
// marked `placeholder: true`. Placeholders render visibly quieter and say what
// they are — Becoming+ does not ship taps that go nowhere and pretend not to.
// Nothing here duplicates an existing system: every `route` is a screen that
// already worked before this tab was rebuilt.
// ─────────────────────────────────────────────────────────────────────────────

export type GrowCategoryId =
  | "identity" | "faith" | "relationships" | "purpose"
  | "character" | "healing" | "discipline";

export type GrowCategory = {
  id:    GrowCategoryId;
  label: string;
  /** Ionicons outline name — line icons only, never an emoji. */
  icon:  string;
};

/** The Explore row. Order here is the order on screen. */
export const GROW_CATEGORIES: GrowCategory[] = [
  { id: "identity",      label: "Identity",      icon: "person-outline" },
  { id: "faith",         label: "Faith",         icon: "book-outline" },
  { id: "relationships", label: "Relationships", icon: "people-outline" },
  { id: "purpose",       label: "Purpose",       icon: "compass-outline" },
  { id: "character",     label: "Character",     icon: "sparkles-outline" },
  { id: "healing",       label: "Healing",       icon: "leaf-outline" },
  { id: "discipline",    label: "Discipline",    icon: "checkmark-done-outline" },
];

export type GrowCard = {
  id:    string;
  title: string;
  /** One line. What the user actually gets. */
  blurb: string;
  /** An existing screen. Omit only when `placeholder` is true. */
  route?: string;
  /** True when the destination is not built yet. Rendered visibly quieter. */
  placeholder?: boolean;
  /** Which Explore categories this belongs to. Drives category filtering. */
  categories: GrowCategoryId[];
  icon?: string;
};

export type GrowSectionId =
  | "know_yourself" | "becoming_ready" | "formation" | "faith_wisdom"
  | "challenge" | "reflect" | "saved";

export type GrowSection = {
  id:    GrowSectionId;
  title: string;
  /** Card shape. Sections choose the format that suits their content. */
  layout: "portrait" | "landscape" | "list";
  cards: GrowCard[];
};

export const GROW_SECTIONS: GrowSection[] = [
  // ── Challenge Yourself ────────────────────────────────────────────────────
  // Turns the identity chosen in BECOME into something that actually happened.
  // Listed as one card, not four: the hub does the choosing, so the Grow tab
  // does not have to carry the whole feature's menu.
  {
    id: "challenge", title: "Challenge Yourself", layout: "landscape",
    cards: [
      { id: "challenge_hub", title: "Challenge Yourself",
        blurb: "Compete with who you were yesterday.",
        route: "/challenge-yourself",
        categories: ["discipline", "character"], icon: "trending-up-outline" },
    ],
  },

  // ── Know Yourself ─────────────────────────────────────────────────────────
  {
    id: "know_yourself", title: "Know Yourself", layout: "portrait",
    cards: [
      { id: "ky_becoming", title: "Who Are You Becoming?",
        blurb: "Examine the person you're becoming.",
        route: "/journey-area?areaId=character",
        categories: ["identity", "character"], icon: "sparkles-outline" },
      { id: "ky_patterns", title: "Your Patterns",
        blurb: "Recognize what keeps repeating.",
        route: "/journey-lesson?lessonId=char_m1_l2",
        categories: ["identity", "healing"], icon: "repeat-outline" },
      { id: "ky_statement", title: "My Becoming Statement",
        blurb: "Say who you're becoming, in your own words.",
        route: "/becoming-statement",
        categories: ["identity", "purpose"], icon: "create-outline" },
      { id: "ky_values", title: "Your Values",
        blurb: "Define what actually matters.",
        placeholder: true, categories: ["identity", "purpose"], icon: "diamond-outline" },
      { id: "ky_story", title: "Your Story",
        blurb: "Understand what shaped you without letting it define you.",
        placeholder: true, categories: ["identity", "healing"], icon: "book-outline" },
    ],
  },

  // ── Becoming Ready ────────────────────────────────────────────────────────
  // Preparation, not pursuit. Nothing here assumes the user is dating anyone.
  {
    id: "becoming_ready", title: "Becoming Ready", layout: "portrait",
    cards: [
      { id: "br_toolkit", title: "Dating Toolkit",
        blurb: "Everything for the season you're actually in.",
        route: "/dating-toolkit",
        categories: ["relationships"], icon: "briefcase-outline" },
      { id: "br_nonneg", title: "Know Your Non-Negotiables",
        blurb: "Decide what matters before it's tested.",
        route: "/non-negotiables",
        categories: ["relationships", "character"], icon: "shield-checkmark-outline" },
      { id: "br_questions", title: "Questions Worth Asking",
        blurb: "What to ask — and what to ask yourself first.",
        route: "/dating-questions",
        categories: ["relationships"], icon: "help-circle-outline" },
      { id: "br_healthy", title: "What Healthy Love Looks Like",
        blurb: "Tell a difference from a concern from a pattern.",
        route: "/dating-flags",
        categories: ["relationships", "healing"], icon: "heart-outline" },
      { id: "br_conflict", title: "Conflict Before Commitment",
        blurb: "The conversations to have before it's serious.",
        route: "/before-we-get-serious",
        categories: ["relationships", "character"], icon: "chatbubbles-outline" },
      { id: "br_standards", title: "My Standards",
        blurb: "What you're holding to, and why.",
        route: "/my-standards",
        categories: ["relationships", "identity"], icon: "list-outline" },
      { id: "br_boundaries", title: "Boundaries",
        blurb: "Decide in daylight, not in the moment.",
        route: "/dating-boundaries",
        categories: ["relationships", "discipline"], icon: "hand-left-outline" },
      { id: "br_purity", title: "Purity Plan",
        blurb: "A plan you made before you needed it.",
        route: "/purity-plan",
        categories: ["relationships", "faith", "discipline"], icon: "compass-outline" },
      { id: "br_prep", title: "Marriage Preparation",
        blurb: "The nine areas a marriage is actually built on.",
        route: "/marriage-prep",
        categories: ["relationships"], icon: "school-outline" },
      { id: "br_money", title: "Money & Marriage",
        blurb: "The thing most couples never discuss in time.",
        placeholder: true, categories: ["relationships", "discipline"], icon: "wallet-outline" },
      { id: "br_faith_compat", title: "Faith & Compatibility",
        blurb: "Shared belief, and what it asks of you both.",
        placeholder: true, categories: ["relationships", "faith"], icon: "book-outline" },
      { id: "br_family", title: "Family Expectations",
        blurb: "What you inherited, and what you'll choose.",
        placeholder: true, categories: ["relationships", "healing"], icon: "home-outline" },
    ],
  },

  // ── Formation ─────────────────────────────────────────────────────────────
  // The deeper character framework, built as INTERACTIVE lessons on the existing
  // Journey model — not articles. Each card opens one module via journey-area's
  // `moduleId` focus, so progress, resume and review all come from
  // JourneyContext rather than anything new.
  {
    id: "formation", title: "Formation", layout: "landscape",
    cards: [
      { id: "fm_machine", title: "The Machine Underneath",
        blurb: "The Signal · The Reflex · The Withdrawal · The Interpretation · The Return",
        route: "/journey-area?areaId=character&moduleId=char_m2",
        categories: ["character", "healing"], icon: "git-network-outline" },
      { id: "fm_debts", title: "The Four Debts",
        blurb: "Income · Intimacy · Authenticity · Body",
        route: "/journey-area?areaId=character&moduleId=char_m3",
        categories: ["character", "discipline"], icon: "layers-outline" },
      { id: "fm_identity", title: "Identity Reconstruction",
        blurb: "Unwriting · Reforging · Occupation",
        route: "/journey-area?areaId=character&moduleId=char_m4",
        categories: ["identity", "character"], icon: "construct-outline" },
    ],
  },

  // ── Faith & Wisdom ────────────────────────────────────────────────────────
  // Deliberately NOT today's Proverb — Today delivers the daily practice, Grow
  // is where someone goes looking on purpose.
  {
    id: "faith_wisdom", title: "Faith & Wisdom", layout: "portrait",
    cards: [
      { id: "fw_proverbs", title: "31 Days of Wisdom",
        blurb: "A chapter of Proverbs a day, all month.",
        route: "/(tabs)/wisdom",
        categories: ["faith"], icon: "calendar-outline" },
      { id: "fw_saved", title: "Saved Wisdom",
        blurb: "Passages you kept, and your notes on them.",
        route: "/(tabs)/wisdom",
        categories: ["faith"], icon: "bookmark-outline" },
      { id: "fw_devotional", title: "Devotional",
        blurb: "A longer sit, when you want to go deeper.",
        route: "/devotional",
        categories: ["faith"], icon: "sunny-outline" },
      { id: "fw_living", title: "Live Your Faith",
        blurb: "Faith as something you do, not only believe.",
        route: "/living-your-faith",
        categories: ["faith", "purpose"], icon: "walk-outline" },
      { id: "fw_journey", title: "Faith Journey",
        blurb: "Where you've come from, and where you're heading.",
        route: "/faith-journey",
        categories: ["faith", "identity"], icon: "map-outline" },
    ],
  },

  // ── Reflect ───────────────────────────────────────────────────────────────
  {
    id: "reflect", title: "Reflect", layout: "list",
    cards: [
      { id: "rf_weekly", title: "Weekly Reflection",
        blurb: "Look back before moving forward.",
        route: "/weekly-reflection",
        categories: ["character", "discipline"], icon: "calendar-number-outline" },
      { id: "rf_monthly", title: "Monthly Growth Check",
        blurb: "See how you're actually changing.",
        route: "/monthly-growth-check",
        categories: ["character", "identity"], icon: "trending-up-outline" },
      { id: "rf_past", title: "Past Reflections",
        blurb: "Everything you've written, kept together.",
        route: "/reflection",
        categories: ["identity", "healing"], icon: "time-outline" },
    ],
  },

  // ── Saved ─────────────────────────────────────────────────────────────────
  // Reuses each feature's OWN persistence. There is no separate "saved" store
  // and this section must never introduce one.
  {
    id: "saved", title: "Saved for Later", layout: "list",
    cards: [
      { id: "sv_wisdom", title: "Saved Wisdom",
        blurb: "Passages and chapter notes you kept.",
        route: "/(tabs)/wisdom",
        categories: ["faith"], icon: "bookmark-outline" },
      { id: "sv_questions", title: "Saved Questions",
        blurb: "Questions you marked to come back to.",
        route: "/dating-questions",
        categories: ["relationships"], icon: "help-circle-outline" },
      { id: "sv_wheel", title: "Saved from the Wheel",
        blurb: "Things you said you'd do.",
        route: "/growth-wheel",
        categories: ["purpose", "discipline"], icon: "disc-outline" },
    ],
  },
];

// ── Lookups ──────────────────────────────────────────────────────────────────

export function growSection(id: string): GrowSection | undefined {
  return GROW_SECTIONS.find(s => s.id === id);
}

export function growCategory(id: string): GrowCategory | undefined {
  return GROW_CATEGORIES.find(c => c.id === id);
}

/** Every card tagged with a category, across all sections. Order is preserved. */
export function cardsForCategory(id: GrowCategoryId): GrowCard[] {
  return GROW_SECTIONS.flatMap(s => s.cards.filter(c => c.categories.includes(id)));
}

/** Cards that point at something real. Used for honest counts. */
export function liveCards(cards: GrowCard[]): GrowCard[] {
  return cards.filter(c => !c.placeholder && !!c.route);
}

export const GROW_HEADER   = "Grow";
export const GROW_SUBTITLE = "Go deeper in the areas that shape who you're becoming.";

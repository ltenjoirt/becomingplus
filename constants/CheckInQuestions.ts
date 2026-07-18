export type QuestionCategory =
  | "communication" | "love" | "teamwork" | "intimacy"
  | "fun" | "faith" | "family" | "finances"
  | "growth" | "goals" | "workload" | "date_night";

export type CheckInQuestion = {
  id:       string;
  category: QuestionCategory;
  text:     string;
};

// Maps onboarding priority labels → question categories (70% weight)
export const PRIORITY_TO_CATEGORIES: Record<string, QuestionCategory[]> = {
  "Communication": ["communication"],
  "Date Nights":   ["date_night", "fun"],
  "Fitness":       ["goals", "growth"],
  "Faith":         ["faith"],
  "Goals":         ["goals"],
  "Adventure":     ["fun", "date_night"],
  "Fun":           ["fun"],
  "Intimacy":      ["intimacy"],
};

export const CHECK_IN_QUESTIONS: CheckInQuestion[] = [
  // ── Communication ─────────────────────────────────────────────────────────
  { id: "com_01", category: "communication", text: "How well did you feel heard by your partner today?" },
  { id: "com_02", category: "communication", text: "Was there anything left unsaid between you two today?" },
  { id: "com_03", category: "communication", text: "Did you take time to truly listen to each other this week?" },
  { id: "com_04", category: "communication", text: "What's one thing you'd love your partner to understand about you right now?" },
  { id: "com_05", category: "communication", text: "Is there a conversation you've been avoiding that's worth having?" },
  { id: "com_06", category: "communication", text: "When did you last tell your partner exactly what you needed?" },
  { id: "com_07", category: "communication", text: "What's something your partner says that always makes you feel understood?" },
  { id: "com_08", category: "communication", text: "Have you expressed appreciation out loud to each other today?" },
  { id: "com_09", category: "communication", text: "Is there a pattern in how you argue that you'd both like to break?" },
  { id: "com_10", category: "communication", text: "How well are you reading each other's non-verbal cues right now?" },
  { id: "com_11", category: "communication", text: "Do you feel like you can share anything with your partner without judgment?" },
  { id: "com_12", category: "communication", text: "What's one topic you'd like to talk more openly about together?" },

  // ── Love & Appreciation ────────────────────────────────────────────────────
  { id: "love_01", category: "love", text: "What's one thing your partner did recently that made your heart full?" },
  { id: "love_02", category: "love", text: "When did you last feel truly seen and appreciated by your partner?" },
  { id: "love_03", category: "love", text: "How is your partner showing up in ways you might be taking for granted?" },
  { id: "love_04", category: "love", text: "What's a small thing your partner does that means the world to you?" },
  { id: "love_05", category: "love", text: "Did you do something today — big or small — to make your partner feel loved?" },
  { id: "love_06", category: "love", text: "What's the kindest thing your partner has done for you this month?" },
  { id: "love_07", category: "love", text: "How are you making each other feel safe and cherished right now?" },
  { id: "love_08", category: "love", text: "What's something about your partner you fell in love with that you still deeply admire?" },
  { id: "love_09", category: "love", text: "When did you last go out of your way to surprise your partner?" },
  { id: "love_10", category: "love", text: "How would you describe the way your partner loves you to someone else?" },
  { id: "love_11", category: "love", text: "Is your partner's love language being met consistently right now?" },
  { id: "love_12", category: "love", text: "What would make your partner feel the most appreciated today?" },

  // ── Teamwork ───────────────────────────────────────────────────────────────
  { id: "team_01", category: "teamwork", text: "Did you feel like a team today?" },
  { id: "team_02", category: "teamwork", text: "Where have you been pulling together especially well lately?" },
  { id: "team_03", category: "teamwork", text: "Is there an area of life where you could support each other more?" },
  { id: "team_04", category: "teamwork", text: "What decision are you facing together that you haven't fully talked through?" },
  { id: "team_05", category: "teamwork", text: "Where do you naturally complement each other's strengths?" },
  { id: "team_06", category: "teamwork", text: "Is one of you carrying more than your fair share right now?" },
  { id: "team_07", category: "teamwork", text: "What's a win you've had as a couple this week?" },
  { id: "team_08", category: "teamwork", text: "How are you backing each other up when life gets hard?" },
  { id: "team_09", category: "teamwork", text: "Do you feel like your partner has your back, no matter what?" },
  { id: "team_10", category: "teamwork", text: "What's one area where working together has made something so much better?" },

  // ── Intimacy ───────────────────────────────────────────────────────────────
  { id: "int_01", category: "intimacy", text: "When did you last feel truly close — not just physically, but emotionally?" },
  { id: "int_02", category: "intimacy", text: "What helps you feel most connected to your partner?" },
  { id: "int_03", category: "intimacy", text: "Is there any emotional distance between you that's gone unaddressed?" },
  { id: "int_04", category: "intimacy", text: "What's one way you could create more closeness this week?" },
  { id: "int_05", category: "intimacy", text: "How well are you attuned to each other's needs right now?" },
  { id: "int_06", category: "intimacy", text: "What does your partner do that makes you feel most cherished?" },
  { id: "int_07", category: "intimacy", text: "Are you nurturing both emotional and physical closeness?" },
  { id: "int_08", category: "intimacy", text: "What's something vulnerable you've been afraid to share with your partner?" },
  { id: "int_09", category: "intimacy", text: "Do you feel completely safe being your true self around your partner?" },
  { id: "int_10", category: "intimacy", text: "When did you last make your partner feel truly desired?" },

  // ── Fun & Play ─────────────────────────────────────────────────────────────
  { id: "fun_01", category: "fun", text: "When did you last genuinely laugh together?" },
  { id: "fun_02", category: "fun", text: "What's something playful or spontaneous you'd love to do with your partner soon?" },
  { id: "fun_03", category: "fun", text: "Are you making room for joy and lightness in your relationship?" },
  { id: "fun_04", category: "fun", text: "What's a shared hobby or activity that always brings you closer?" },
  { id: "fun_05", category: "fun", text: "What's the last adventure you went on together — big or small?" },
  { id: "fun_06", category: "fun", text: "Is there something fun you keep saying you'll do but haven't tried yet?" },
  { id: "fun_07", category: "fun", text: "What's a memory that always makes you both laugh when you bring it up?" },
  { id: "fun_08", category: "fun", text: "How often are you just being silly and carefree with each other?" },
  { id: "fun_09", category: "fun", text: "What bucket-list thing could you do together this month?" },
  { id: "fun_10", category: "fun", text: "Are you bringing enough energy and enthusiasm into your time together?" },

  // ── Faith ──────────────────────────────────────────────────────────────────
  { id: "faith_01", category: "faith", text: "Have you prayed together or for each other recently?" },
  { id: "faith_02", category: "faith", text: "How is your faith shaping how you love each other right now?" },
  { id: "faith_03", category: "faith", text: "Is there something you'd like to bring before God together?" },
  { id: "faith_04", category: "faith", text: "Where are you seeing God at work in your relationship lately?" },
  { id: "faith_05", category: "faith", text: "Are you encouraging each other's spiritual growth?" },
  { id: "faith_06", category: "faith", text: "What's a scripture or truth you'd like to anchor your relationship in right now?" },
  { id: "faith_07", category: "faith", text: "How are you building your relationship on a foundation of faith?" },
  { id: "faith_08", category: "faith", text: "Are you worshipping and growing together as a couple?" },
  { id: "faith_09", category: "faith", text: "What does serving God together look like in your relationship right now?" },
  { id: "faith_10", category: "faith", text: "How do you keep God at the center of your relationship when life gets busy?" },

  // ── Family ─────────────────────────────────────────────────────────────────
  { id: "fam_01", category: "family", text: "How are you nurturing your relationship while juggling family life?" },
  { id: "fam_02", category: "family", text: "Are you making enough time for each other amid everything else?" },
  { id: "fam_03", category: "family", text: "How are you showing up as a united front for your family?" },
  { id: "fam_04", category: "family", text: "What's a tradition or routine you'd love to start as a couple or family?" },
  { id: "fam_05", category: "family", text: "Do you feel like your relationship with extended families is balanced?" },
  { id: "fam_06", category: "family", text: "How are you protecting your couple time even in a full house?" },
  { id: "fam_07", category: "family", text: "Are there any family tensions affecting your relationship right now?" },
  { id: "fam_08", category: "family", text: "What's something about your family life you're really proud of together?" },

  // ── Finances ───────────────────────────────────────────────────────────────
  { id: "fin_01", category: "finances", text: "Are you on the same page about money right now?" },
  { id: "fin_02", category: "finances", text: "Is there any financial stress you haven't fully shared with each other?" },
  { id: "fin_03", category: "finances", text: "Are you working toward a shared financial goal?" },
  { id: "fin_04", category: "finances", text: "When did you last sit down together to talk about where your money is going?" },
  { id: "fin_05", category: "finances", text: "Do you feel heard and respected in financial decisions?" },
  { id: "fin_06", category: "finances", text: "What's one financial habit you'd like to build together?" },
  { id: "fin_07", category: "finances", text: "Are your financial values and priorities aligned right now?" },
  { id: "fin_08", category: "finances", text: "How are you planning for your future together financially?" },

  // ── Personal Growth ────────────────────────────────────────────────────────
  { id: "grow_01", category: "growth", text: "How are you helping each other become better versions of yourselves?" },
  { id: "grow_02", category: "growth", text: "What's one thing your partner is doing for their growth that you admire?" },
  { id: "grow_03", category: "growth", text: "Are you celebrating each other's individual wins?" },
  { id: "grow_04", category: "growth", text: "Is there an area of personal growth you'd love your partner's support in?" },
  { id: "grow_05", category: "growth", text: "How is your relationship helping you grow as a person?" },
  { id: "grow_06", category: "growth", text: "Are you giving each other space to pursue individual passions?" },
  { id: "grow_07", category: "growth", text: "What's a personal habit or mindset you're both working to build?" },
  { id: "grow_08", category: "growth", text: "Are you learning and growing together, or drifting in different directions?" },

  // ── Goals ──────────────────────────────────────────────────────────────────
  { id: "goal_01", category: "goals", text: "What shared goal are you both most excited about right now?" },
  { id: "goal_02", category: "goals", text: "Are you moving toward your dreams together?" },
  { id: "goal_03", category: "goals", text: "What's one small step you could take this week toward a shared goal?" },
  { id: "goal_04", category: "goals", text: "Do you feel aligned on where your relationship is headed?" },
  { id: "goal_05", category: "goals", text: "What would you love to accomplish together in the next year?" },
  { id: "goal_06", category: "goals", text: "Are you holding each other accountable to the things you care about?" },
  { id: "goal_07", category: "goals", text: "What long-term vision do you share that keeps you both motivated?" },
  { id: "goal_08", category: "goals", text: "Is there a goal you've been talking about for a while that needs an action plan?" },

  // ── Shared Workload ────────────────────────────────────────────────────────
  { id: "work_01", category: "workload", text: "Is the day-to-day load feeling balanced between you two?" },
  { id: "work_02", category: "workload", text: "Is one of you running on empty while the other hasn't noticed?" },
  { id: "work_03", category: "workload", text: "What's a task or responsibility that often goes unnoticed?" },
  { id: "work_04", category: "workload", text: "Do you feel appreciated for the invisible work you put into your home?" },
  { id: "work_05", category: "workload", text: "What's one thing you could take off your partner's plate this week?" },
  { id: "work_06", category: "workload", text: "Are you communicating about what needs doing, or assuming the other will handle it?" },
  { id: "work_07", category: "workload", text: "How can you make the shared responsibilities feel more like teamwork?" },
  { id: "work_08", category: "workload", text: "What household stressor could you solve together if you talked it through?" },

  // ── Date Night ─────────────────────────────────────────────────────────────
  { id: "date_01", category: "date_night", text: "When did you last have intentional one-on-one time — no phones, no distractions?" },
  { id: "date_02", category: "date_night", text: "What kind of date would fill your partner's love tank right now?" },
  { id: "date_03", category: "date_night", text: "Are you prioritizing your relationship the way you did when you first got together?" },
  { id: "date_04", category: "date_night", text: "What's a date night idea you've been holding onto but haven't tried yet?" },
  { id: "date_05", category: "date_night", text: "Is quality time together happening often enough in your relationship right now?" },
  { id: "date_06", category: "date_night", text: "What's one meaningful memory you've made together recently?" },
  { id: "date_07", category: "date_night", text: "How do you keep the spark alive in the middle of everyday routines?" },
  { id: "date_08", category: "date_night", text: "If you could plan the perfect evening together right now, what would it look like?" },
  { id: "date_09", category: "date_night", text: "Are you being intentional about creating new memories together?" },
  { id: "date_10", category: "date_night", text: "What made your best date together so special?" },
];

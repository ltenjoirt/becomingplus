// ─────────────────────────────────────────────────────────────────────────────
// Per-game rules — the content behind every game's in-game Rules (?) button.
// Four short sections: Objective, Turn Order, Winning, and optional Special
// Rules. Rendered by <GameRulesButton /> in each game's top-right header, so
// there are no standalone Rules screens or extra navigation anywhere.
//
// Keyed by PlayGameType for the shared-session games, plus the two standalone
// screens (Sketch & Guess, How Well Do You Know Your Partner?) by catalog id.
// ─────────────────────────────────────────────────────────────────────────────

export type GameRules = {
  objective: string;
  turnOrder: string;
  winning:   string;
  special?:  string;
};

export const GAME_RULES: Record<string, GameRules> = {
  rank_it: {
    objective: "Rank the same five things, then compare your orders to spark conversation.",
    turnOrder: "You each drag the five items into your own order — independently, at the same time.",
    winning: "No winner — it's about seeing where you agree and where you differ.",
    special: "3 rounds, a different category each round. Rankings reveal only once you've both submitted.",
  },
  most_likely: {
    objective: "Vote on who's more likely to do each thing, then see where you agree.",
    turnOrder: "Each partner votes on every prompt independently.",
    winning:   "No score to beat — the fun is comparing where you both landed.",
    special:   "Votes stay private until both of you finish.",
  },
  truth_or_dare: {
    objective: "Grow closer through truths and dares made for couples.",
    turnOrder: "Take turns picking Truth or Dare and opening a prompt together.",
    winning:   "No winner — every completed prompt earns points toward your streak.",
    special:   "Mark a prompt complete only once you've actually done it together.",
  },
  finish_sentence: {
    objective: "Complete each other's sentences in your own words, then compare.",
    turnOrder: "You each fill in every prompt on your own; results reveal side by side.",
    winning:   "No winner — enjoy seeing how your answers line up.",
    special:   "Your responses stay hidden until you've both submitted.",
  },
  caption_this: {
    objective: "Laugh together — pick the funniest caption for each image.",
    turnOrder: "The host picks a category, then you both secretly choose a caption each round.",
    winning:   "No winner or score — reveal both picks, react, and enjoy the laughs.",
    special:   "Save your favorite moments and see how many laughs you shared.",
  },
  draw_together: {
    objective: "Sketch your prompt and see if your partner can tell what it is.",
    turnOrder: "You each draw your own prompt, then open the shared reveal together.",
    winning:   "No winner — celebrate the guesses and the artwork.",
    special:   "The reveal finalizes once you've both viewed it.",
  },
  photo_prompt: {
    objective: "Capture today's photo challenge together.",
    turnOrder: "Each partner submits a photo for the prompt.",
    winning:   "No winner — it's about the shared memory you create.",
    special:   "Photos reveal after you've both submitted.",
  },
  tic_tac_toe: {
    objective: "Get three of your marks in a row before your partner.",
    turnOrder: "Players alternate turns, placing one mark each.",
    winning:   "Line up three in a row — horizontally, vertically, or diagonally — to win.",
    special:   "If the board fills with no line, it's a draw.",
  },
  connect_four: {
    objective: "Be the first to line up four of your discs.",
    turnOrder: "Players alternate dropping one disc into a column each turn.",
    winning:   "Connect four in a row — horizontal, vertical, or diagonal — to win.",
    special:   "Discs fall to the lowest open slot in the column.",
  },
  dots_and_boxes: {
    objective: "Claim more boxes than your partner.",
    turnOrder: "Players alternate drawing one edge per turn.",
    winning:   "Whoever has claimed the most boxes when the grid is full wins.",
    special:   "Complete the fourth side of a box to claim it — and take another turn.",
  },
  hangman: {
    objective: "Reveal the hidden word one letter at a time — together.",
    turnOrder: "Take turns guessing letters to uncover the word.",
    winning:   "You both win by revealing the word before the guesses run out.",
    special:   "Each wrong letter costs a guess — you're on the same team, so choose carefully.",
  },

  // ── Standalone screens (own match models) ──────────────────────────────────
  "sketch-and-guess": {
    objective: "One of you draws a secret word while the other races to guess it.",
    turnOrder: "Take turns: one partner sketches, the other types guesses, then swap roles.",
    winning:   "Earn points for guessing quickly and for drawings your partner gets right.",
    special:   "The drawer can only draw the word — no letters, numbers, or writing it out.",
  },
  "know-your-partner": {
    objective: "Predict what your partner will choose before they answer.",
    turnOrder: "You each guess your partner's pick on every question.",
    winning:   "Score a point for every prediction you get right.",
    special:   "Your partner's real answers reveal alongside your guesses at the end.",
  },
};

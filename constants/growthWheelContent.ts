import type { CoreAreaId } from "./coreAreas";

// ─────────────────────────────────────────────────────────────────────────────
// Growth Wheel — categories, filters, and the activity library.
//
// The Us+ Date Night Wheel spun up something for two people to do together.
// This is its solo descendant, and the shift is not cosmetic: every activity
// here is something ONE person does, alone, for their own life — not a
// rehearsal, not a placeholder, not something to fill the time until someone
// arrives. The copy rule that governs this whole file:
//
//   Never frame an activity as preparation for a future spouse, and never
//   imply the user is waiting. This season is the point. If a line only makes
//   sense with "…before you're married" attached to it, it's the wrong line.
//
// Pure data — no React, no Firestore, no randomness. Selection logic lives in
// lib/growthWheel.ts so it can be tested directly.
// ─────────────────────────────────────────────────────────────────────────────

export type WheelCategoryId =
  | "adventure" | "try_new" | "faith"   | "skill"
  | "relationships" | "serve" | "money" | "health"
  | "rest" | "courage" | "create" | "fun";

/** Roughly how long it takes. The bands are deliberately coarse. */
export type TimeBand = "quick" | "hour" | "half_day" | "full_day";
/** What it costs. `low` is "pocket change", `moderate` is "a real purchase". */
export type CostBand = "free" | "low" | "moderate";
export type LocationBand = "home" | "out" | "either";
/** How much you have in the tank — not how hard the activity is. */
export type EnergyBand = "low" | "medium" | "high";

export type WheelCategory = {
  id:    WheelCategoryId;
  label: string;
  blurb: string;
  icon:  string;          // Ionicons name
  /**
   * Fixed hex, NOT a theme token: these are the wheel's pie segments and have
   * to stay distinguishable from each other in both light and dark mode.
   */
  color: string;
  /** Which of the 9 Before+ core areas this category feeds, when it maps. */
  areaId?: CoreAreaId;
  /** Hidden entirely when the user's faith preference is "no". */
  faithOnly?: boolean;
};

export const WHEEL_CATEGORIES: WheelCategory[] = [
  { id: "adventure",     label: "Solo Adventure",    blurb: "Go somewhere on your own terms.",        icon: "compass",        color: "#55AEE3" },
  { id: "try_new",       label: "Try Something New", blurb: "First times, small and large.",          icon: "sparkles",       color: "#1B3A4E", areaId: "becoming" },
  { id: "faith",         label: "Faith",             blurb: "Time with God, on purpose.",             icon: "book",           color: "#A8D5EF", areaId: "faith", faithOnly: true },
  { id: "skill",         label: "Build a Skill",     blurb: "Get measurably better at something.",    icon: "construct",      color: "#2673A8" },
  { id: "relationships", label: "Relationships",     blurb: "Show up for the people already here.",   icon: "people",         color: "#BFD9EB", areaId: "communication" },
  { id: "serve",         label: "Serve",             blurb: "Be useful to someone who can't repay.",  icon: "heart-circle",   color: "#14202B" },
  { id: "money",         label: "Money",             blurb: "One honest step with your finances.",    icon: "wallet",         color: "#7FA8C0", areaId: "money" },
  { id: "health",        label: "Health",            blurb: "Move, fuel, and rest this body well.",   icon: "fitness",        color: "#1B5E8C" },
  { id: "rest",          label: "Rest & Reset",      blurb: "Stop. On purpose, without guilt.",       icon: "moon",           color: "#C3CED6" },
  { id: "courage",       label: "Courage Zone",      blurb: "The thing you've been avoiding.",        icon: "flash",          color: "#3C4A55", areaId: "becoming" },
  { id: "create",        label: "Create",            blurb: "Make something that didn't exist.",      icon: "color-palette",  color: "#8FA3B0" },
  { id: "fun",           label: "Just For Fun",      blurb: "No lesson. No growth. Just fun.",        icon: "happy",          color: "#0F1A22" },
];

export const CATEGORY_BY_ID: Record<WheelCategoryId, WheelCategory> =
  Object.fromEntries(WHEEL_CATEGORIES.map(c => [c.id, c])) as Record<WheelCategoryId, WheelCategory>;

// ── Filters ──────────────────────────────────────────────────────────────────
// Four axes, each optional. Nothing selected on an axis means "no restriction"
// — the wheel should always be spinnable without configuring anything first.

export type WheelFilters = {
  time:     TimeBand[];
  cost:     CostBand[];
  location: LocationBand[];
  energy:   EnergyBand[];
};

export const NO_FILTERS: WheelFilters = { time: [], cost: [], location: [], energy: [] };

export const TIME_OPTIONS: { id: TimeBand; label: string; short: string }[] = [
  { id: "quick",    label: "Under 30 min",  short: "< 30 min" },
  { id: "hour",     label: "About an hour", short: "~1 hr" },
  { id: "half_day", label: "A few hours",   short: "A few hrs" },
  { id: "full_day", label: "A full day",    short: "Full day" },
];

export const COST_OPTIONS: { id: CostBand; label: string; short: string }[] = [
  { id: "free",     label: "Free",       short: "Free" },
  { id: "low",      label: "Under $20",  short: "< $20" },
  { id: "moderate", label: "$20 or more", short: "$20+" },
];

export const LOCATION_OPTIONS: { id: LocationBand; label: string; short: string }[] = [
  { id: "home", label: "At home",    short: "Home" },
  { id: "out",  label: "Out",        short: "Out" },
];

export const ENERGY_OPTIONS: { id: EnergyBand; label: string; short: string }[] = [
  { id: "low",    label: "Low energy",  short: "Low" },
  { id: "medium", label: "Some energy", short: "Medium" },
  { id: "high",   label: "High energy", short: "High" },
];

// ── Activities ───────────────────────────────────────────────────────────────

export type WheelActivity = {
  id:       string;
  category: WheelCategoryId;
  title:    string;
  /** One or two sentences: what to actually do. Never a lecture. */
  detail:   string;
  time:     TimeBand;
  cost:     CostBand;
  /** `either` matches whatever the user filtered for. */
  location: LocationBand;
  energy:   EnergyBand;
};

/**
 * The library. Every category carries at least seven activities so that any
 * single filter combination still leaves the wheel something to land on.
 *
 * Cost bands assume no equipment the average person doesn't already own —
 * anything requiring a purchase is banded `low` or `moderate` honestly rather
 * than being called free.
 */
export const WHEEL_ACTIVITIES: WheelActivity[] = [
  // ── Solo Adventure ─────────────────────────────────────────────────────────
  { id: "adv_new_neighborhood", category: "adventure", title: "Walk a neighborhood you've never walked", detail: "Pick a part of your city you only ever drive through. Park, and spend an hour on foot with no destination.", time: "hour", cost: "free", location: "out", energy: "medium" },
  { id: "adv_sunrise",          category: "adventure", title: "Watch the sunrise somewhere",              detail: "Find out what time the sun comes up, get somewhere with a view, and be there before it does.", time: "hour", cost: "free", location: "out", energy: "medium" },
  { id: "adv_table_for_one",    category: "adventure", title: "Take yourself out to dinner",              detail: "A real restaurant, a real table, no phone propped against the water glass. Order what you actually want.", time: "hour", cost: "moderate", location: "out", energy: "low" },
  { id: "adv_day_trip",         category: "adventure", title: "Drive somewhere an hour away",             detail: "Pick a town you've never been to and go for the day. No itinerary beyond getting there.", time: "full_day", cost: "moderate", location: "out", energy: "medium" },
  { id: "adv_trail",            category: "adventure", title: "Hike a trail you haven't done",            detail: "Find a trail within 30 minutes of you and walk it end to end.", time: "half_day", cost: "free", location: "out", energy: "high" },
  { id: "adv_museum",           category: "adventure", title: "Go to a museum alone",                     detail: "Alone means you get to stand in front of one thing for twenty minutes if you want to. Most are free one day a month.", time: "half_day", cost: "low", location: "out", energy: "low" },
  { id: "adv_no_map",           category: "adventure", title: "Get deliberately lost",                    detail: "Put the phone away and take turns at random for thirty minutes. Then find your way back.", time: "hour", cost: "free", location: "out", energy: "medium" },
  { id: "adv_stargaze",         category: "adventure", title: "Drive out past the light pollution",       detail: "Twenty minutes outside most cities the sky changes completely. Bring a blanket and stay a while.", time: "half_day", cost: "free", location: "out", energy: "low" },

  // ── Try Something New ──────────────────────────────────────────────────────
  { id: "new_cuisine",       category: "try_new", title: "Eat a cuisine you've never tried", detail: "Not a new dish — a whole kitchen you've never eaten from. Ask the staff what they'd order.", time: "hour", cost: "moderate", location: "out", energy: "low" },
  { id: "new_class",         category: "try_new", title: "Take a one-off class",             detail: "Pottery, boxing, salsa, welding. One session, no commitment, purely to find out.", time: "half_day", cost: "moderate", location: "out", energy: "medium" },
  { id: "new_genre",         category: "try_new", title: "Read a genre you'd never pick",    detail: "Whatever you'd normally skip — poetry, sci-fi, biography. One chapter is enough to count.", time: "hour", cost: "free", location: "home", energy: "low" },
  { id: "new_recipe_hard",   category: "try_new", title: "Cook something above your level",  detail: "Pick a recipe that intimidates you slightly and make it tonight. Burning it still counts.", time: "hour", cost: "low", location: "home", energy: "medium" },
  { id: "new_left_hand",     category: "try_new", title: "Do an ordinary thing badly",       detail: "Write with your other hand, take a cold shower, learn ten words of a new language. Be a beginner for twenty minutes.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "new_route",         category: "try_new", title: "Break one autopilot route",        detail: "Different coffee shop, different way to work, different grocery store. Notice what you notice.", time: "quick", cost: "low", location: "out", energy: "low" },
  { id: "new_event",         category: "try_new", title: "Go to an event you'd normally skip", detail: "A local game, a lecture, an open mic, a farmers market. Go for an hour and leave whenever you want.", time: "half_day", cost: "low", location: "out", energy: "medium" },
  { id: "new_instrument",    category: "try_new", title: "Learn one song on an instrument",  detail: "Borrowed guitar, free piano app, whatever's around. One song, start to finish, badly.", time: "hour", cost: "free", location: "home", energy: "medium" },

  // ── Faith ──────────────────────────────────────────────────────────────────
  { id: "faith_walk_pray",   category: "faith", title: "Take a walk and pray out loud",     detail: "No list, no script. Thirty minutes of walking and talking to God like He's next to you.", time: "hour", cost: "free", location: "out", energy: "medium" },
  { id: "faith_one_chapter", category: "faith", title: "Read one chapter slowly",           detail: "One chapter, three times through. Write down the single verse you can't get past.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "faith_gratitude",   category: "faith", title: "Write out twenty things",           detail: "Twenty specific things you're grateful for. Specific — not 'my family' but the actual moment from Tuesday.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "faith_serve_church", category: "faith", title: "Serve somewhere at church",        detail: "Setup, teardown, kids, parking, coffee. Ask what nobody wants to do and do that.", time: "half_day", cost: "free", location: "out", energy: "medium" },
  { id: "faith_silence",     category: "faith", title: "Sit in silence for fifteen minutes", detail: "No music, no podcast, no phone. Fifteen minutes is much longer than it sounds. That's the point.", time: "quick", cost: "free", location: "either", energy: "low" },
  { id: "faith_pray_others", category: "faith", title: "Pray through your contacts",        detail: "Scroll your phone and pray for the first ten names you stop on. Text two of them that you did.", time: "quick", cost: "free", location: "either", energy: "low" },
  { id: "faith_memorize",    category: "faith", title: "Memorize one verse this week",      detail: "Pick one. Write it on something you'll see five times a day. Say it out loud each time.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "faith_visit",       category: "faith", title: "Visit a church that isn't yours",   detail: "A different tradition, a different language, a different part of town. Go to listen, not to evaluate.", time: "half_day", cost: "free", location: "out", energy: "medium" },

  // ── Build a Skill ──────────────────────────────────────────────────────────
  { id: "skill_cook_one",    category: "skill", title: "Master one dish completely",     detail: "Pick the one meal you want to be known for and cook it until you don't need the recipe.", time: "hour", cost: "low", location: "home", energy: "medium" },
  { id: "skill_fix",         category: "skill", title: "Fix something instead of replacing it", detail: "The wobbly chair, the running toilet, the button. Find the video and do it yourself.", time: "hour", cost: "low", location: "home", energy: "medium" },
  { id: "skill_car",         category: "skill", title: "Learn one thing about your car",  detail: "Change a tire, check the oil, find the fuse box. Do it in the driveway before you need it at night.", time: "hour", cost: "free", location: "home", energy: "medium" },
  { id: "skill_language",    category: "skill", title: "Start a language, seriously",     detail: "Twenty minutes a day for the next week. Not a lifetime commitment — a real week.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "skill_write",       category: "skill", title: "Write 500 words about anything",  detail: "Clear thinking and clear writing are the same skill. Five hundred words, then reread it once.", time: "hour", cost: "free", location: "home", energy: "medium" },
  { id: "skill_speak",       category: "skill", title: "Practice speaking on camera",     detail: "Record yourself explaining something you know well for two minutes. Watch it back once. Delete it.", time: "quick", cost: "free", location: "home", energy: "medium" },
  { id: "skill_course",      category: "skill", title: "Finish one free course module",   detail: "Not enroll — finish a module. One sitting, all the way to the end of a unit.", time: "half_day", cost: "free", location: "home", energy: "medium" },
  { id: "skill_teach",       category: "skill", title: "Teach someone something you know", detail: "Nothing exposes the gaps in your understanding faster. Twenty minutes with anyone willing.", time: "hour", cost: "free", location: "either", energy: "medium" },

  // ── Relationships ──────────────────────────────────────────────────────────
  { id: "rel_call_old",      category: "relationships", title: "Call someone you've lost touch with", detail: "Not a text. Call, and lead with 'you crossed my mind and I wanted to hear your voice.'", time: "quick", cost: "free", location: "either", energy: "low" },
  { id: "rel_parent",        category: "relationships", title: "Ask a parent or elder a real question", detail: "'What's something about your twenties I'd be surprised by?' Then let the silence do the work.", time: "hour", cost: "free", location: "either", energy: "low" },
  { id: "rel_host",          category: "relationships", title: "Host something small",            detail: "Three people, one pot of something, your place. It does not need to be impressive to be good.", time: "half_day", cost: "moderate", location: "home", energy: "high" },
  { id: "rel_thank_you",     category: "relationships", title: "Write an actual thank-you note",  detail: "Paper, handwriting, a stamp. Tell one person specifically what they did and what it meant.", time: "quick", cost: "low", location: "home", energy: "low" },
  { id: "rel_repair",        category: "relationships", title: "Repair one small rupture",        detail: "The friend you went quiet on. Own your part in one sentence, without a 'but' attached to it.", time: "quick", cost: "free", location: "either", energy: "high" },
  { id: "rel_friend_meal",   category: "relationships", title: "Take a friend to lunch",          detail: "You ask, you pick the time, you pay. Making the plan is the gift.", time: "hour", cost: "moderate", location: "out", energy: "low" },
  { id: "rel_listen",        category: "relationships", title: "Spend an hour only listening",    detail: "Ask questions, follow up, resist telling your version of their story. Notice how hard it is.", time: "hour", cost: "free", location: "either", energy: "medium" },
  { id: "rel_show_up",       category: "relationships", title: "Show up to someone's thing",      detail: "The game, the recital, the show, the move. Being physically present is the whole assignment.", time: "half_day", cost: "free", location: "out", energy: "medium" },

  // ── Serve ──────────────────────────────────────────────────────────────────
  { id: "serve_shift",       category: "serve", title: "Work a shift somewhere that needs hands", detail: "Food bank, shelter, community garden. Most take walk-ins for a morning.", time: "half_day", cost: "free", location: "out", energy: "high" },
  { id: "serve_neighbor",    category: "serve", title: "Do a neighbor's chore without asking",    detail: "Bring in the cans, shovel the walk, mow the strip. Don't mention it afterward.", time: "quick", cost: "free", location: "out", energy: "medium" },
  { id: "serve_declutter",   category: "serve", title: "Give away what you don't use",           detail: "One bag of clothes, actually delivered today — not left in the trunk for a month.", time: "hour", cost: "free", location: "either", energy: "medium" },
  { id: "serve_meal",        category: "serve", title: "Cook a meal for someone in a hard season", detail: "New baby, new grief, new diagnosis. Drop it off in a dish they don't have to return.", time: "half_day", cost: "moderate", location: "either", energy: "medium" },
  { id: "serve_tip",         category: "serve", title: "Tip far past the number",                detail: "Once, on purpose, to someone who's clearly having a day. Then never bring it up again.", time: "quick", cost: "moderate", location: "out", energy: "low" },
  { id: "serve_skill",       category: "serve", title: "Give away your actual skill",            detail: "Do the thing you're good at, for free, for someone who couldn't afford it.", time: "half_day", cost: "free", location: "either", energy: "medium" },
  { id: "serve_letter",      category: "serve", title: "Encourage someone who gets forgotten",   detail: "A teacher, a nurse, a janitor, a pastor's spouse. Say the specific thing you've noticed.", time: "quick", cost: "free", location: "either", energy: "low" },
  { id: "serve_trash",       category: "serve", title: "Clean up a public space",                detail: "One bag, one block, one park. Thirty minutes changes what a place feels like.", time: "hour", cost: "free", location: "out", energy: "medium" },

  // ── Money ──────────────────────────────────────────────────────────────────
  { id: "mon_look",          category: "money", title: "Look at every account",              detail: "All of it, in one sitting, written on one page. Not to fix anything — just to stop guessing.", time: "hour", cost: "free", location: "home", energy: "high" },
  { id: "mon_subs",          category: "money", title: "Cancel two subscriptions",           detail: "Scroll your statements for recurring charges. Cancel two of them today, not this weekend.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "mon_transfer",      category: "money", title: "Move something to savings",          detail: "Any amount, today. The size matters less than proving the habit exists.", time: "quick", cost: "moderate", location: "home", energy: "low" },
  { id: "mon_number",        category: "money", title: "Learn one number you don't know",    detail: "Your credit score, your interest rate, what you actually spent on food last month.", time: "quick", cost: "free", location: "home", energy: "medium" },
  { id: "mon_no_spend",      category: "money", title: "Run a no-spend day",                 detail: "Twenty-four hours, zero discretionary purchases. Notice every reflex it interrupts.", time: "full_day", cost: "free", location: "either", energy: "medium" },
  { id: "mon_learn",         category: "money", title: "Learn one financial concept",        detail: "Compound interest, index funds, an emergency fund, APR. One concept, well enough to explain it.", time: "hour", cost: "free", location: "home", energy: "medium" },
  { id: "mon_give",          category: "money", title: "Give some away on purpose",          detail: "A planned amount to a specific place. Generosity is a muscle, and it's easier to build now than later.", time: "quick", cost: "moderate", location: "home", energy: "low" },
  { id: "mon_plan",          category: "money", title: "Write next month's plan",            detail: "Every dollar assigned before the month starts. One page, thirty minutes, adjustable later.", time: "hour", cost: "free", location: "home", energy: "high" },

  // ── Health ─────────────────────────────────────────────────────────────────
  { id: "hea_walk",          category: "health", title: "Walk for an hour with no podcast",  detail: "Just walking, just thinking. Most people haven't done an hour undistracted in months.", time: "hour", cost: "free", location: "out", energy: "medium" },
  { id: "hea_sweat",         category: "health", title: "Do something hard enough to sweat", detail: "Run, lift, ride, swim, climb. Thirty minutes past comfortable.", time: "hour", cost: "free", location: "either", energy: "high" },
  { id: "hea_cook_clean",    category: "health", title: "Cook one genuinely good meal",       detail: "Real ingredients, from scratch, eaten at a table. Take the time it takes.", time: "hour", cost: "moderate", location: "home", energy: "medium" },
  { id: "hea_sleep",         category: "health", title: "Go to bed 90 minutes early",         detail: "Phone in another room. Almost nothing improves more things than this one does.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "hea_stretch",       category: "health", title: "Stretch for twenty minutes",         detail: "Follow any video. You'll feel ridiculous and then you'll feel better.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "hea_appointment",   category: "health", title: "Book the appointment you've put off", detail: "Dentist, doctor, eyes, therapist. Book it today — going can be later.", time: "quick", cost: "free", location: "either", energy: "high" },
  { id: "hea_water",         category: "health", title: "Drink only water for a day",         detail: "One day, water only. Notice what you reach for and when.", time: "full_day", cost: "free", location: "either", energy: "low" },
  { id: "hea_outside",       category: "health", title: "Get an hour of daylight",            detail: "Outside, no screen, before noon if you can. It's medicine and it's free.", time: "hour", cost: "free", location: "out", energy: "low" },

  // ── Rest & Reset ───────────────────────────────────────────────────────────
  { id: "rest_nothing",      category: "rest", title: "Do nothing for thirty minutes",       detail: "No screen, no book, no productivity. Sit somewhere comfortable and let your mind wander.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "rest_phone_off",    category: "rest", title: "Put your phone away for four hours",  detail: "Airplane mode, in a drawer. The first hour is the hard one.", time: "half_day", cost: "free", location: "either", energy: "low" },
  { id: "rest_clean_one",    category: "rest", title: "Reset one room completely",           detail: "Not the whole place — one room, fully. A clean space quiets a loud head.", time: "hour", cost: "free", location: "home", energy: "medium" },
  { id: "rest_bath",         category: "rest", title: "Take a long, unhurried shower or bath", detail: "Hot water, no clock, nothing waiting on the other side of it.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "rest_movie",        category: "rest", title: "Watch an old favorite",               detail: "Nothing new, nothing you have to concentrate on. Comfort is a legitimate use of an evening.", time: "half_day", cost: "free", location: "home", energy: "low" },
  { id: "rest_sabbath",      category: "rest", title: "Take a full day off from producing",  detail: "No errands, no chores, no catching up. A whole day where nothing has to get done.", time: "full_day", cost: "free", location: "either", energy: "low" },
  { id: "rest_music",        category: "rest", title: "Listen to a whole album, doing nothing else", detail: "Start to finish, lying down, lights low. The way people used to listen.", time: "hour", cost: "free", location: "home", energy: "low" },
  { id: "rest_journal",      category: "rest", title: "Empty your head onto paper",          detail: "Write everything you're carrying until the page runs out of it. No one reads this.", time: "quick", cost: "free", location: "home", energy: "low" },

  // ── Courage Zone ───────────────────────────────────────────────────────────
  { id: "cou_ask",           category: "courage", title: "Ask for the thing you want",       detail: "The raise, the meeting, the introduction, the second date. Ask plainly and let the answer be the answer.", time: "quick", cost: "free", location: "either", energy: "high" },
  { id: "cou_apologize",     category: "courage", title: "Apologize without qualifying it",  detail: "No 'but', no explanation, no defense of your intent. Name what you did and stop talking.", time: "quick", cost: "free", location: "either", energy: "high" },
  { id: "cou_no",            category: "courage", title: "Say no to something you'd normally accept", detail: "One commitment you don't have room for. 'I can't take that on' is a complete sentence.", time: "quick", cost: "free", location: "either", energy: "high" },
  { id: "cou_stranger",      category: "courage", title: "Start a real conversation with a stranger", detail: "Past the weather, past the small talk. Ask one question you actually want the answer to.", time: "quick", cost: "free", location: "out", energy: "high" },
  { id: "cou_hard_convo",    category: "courage", title: "Have the conversation you've been avoiding", detail: "You already know which one. Write your first sentence down before you start.", time: "hour", cost: "free", location: "either", energy: "high" },
  { id: "cou_alone_public",  category: "courage", title: "Do something alone you'd normally skip alone", detail: "A movie, a concert, a trip. The discomfort passes in about ten minutes.", time: "half_day", cost: "moderate", location: "out", energy: "medium" },
  { id: "cou_share",         category: "courage", title: "Show someone your unfinished work", detail: "The writing, the demo, the plan. Before it's ready, to one person whose opinion you trust.", time: "quick", cost: "free", location: "either", energy: "high" },
  { id: "cou_first",         category: "courage", title: "Be the first to reach out",         detail: "In the group you're new to, the room where you know nobody. Introduce yourself first.", time: "quick", cost: "free", location: "out", energy: "high" },

  // ── Create ─────────────────────────────────────────────────────────────────
  { id: "cre_photos",        category: "create", title: "Shoot a roll of intentional photos",  detail: "Twenty-four photos of one theme, then stop. Constraint is what makes it interesting.", time: "hour", cost: "free", location: "out", energy: "medium" },
  { id: "cre_build",         category: "create", title: "Build something physical",            detail: "A shelf, a planter, a repair, a model. Something you can put your hand on when it's done.", time: "half_day", cost: "moderate", location: "home", energy: "high" },
  { id: "cre_playlist",      category: "create", title: "Make a playlist for one specific mood", detail: "Not a dump of songs you like — a sequence that takes someone somewhere.", time: "hour", cost: "free", location: "home", energy: "low" },
  { id: "cre_draw",          category: "create", title: "Draw badly for thirty minutes",       detail: "One object in front of you, no erasing. The result is genuinely not the point.", time: "quick", cost: "free", location: "home", energy: "low" },
  { id: "cre_letter_future", category: "create", title: "Write a letter to yourself in five years", detail: "What you're carrying now, what you hope is true then. Seal it with a date on it.", time: "hour", cost: "free", location: "home", energy: "medium" },
  { id: "cre_cook_invent",   category: "create", title: "Invent a meal with no recipe",        detail: "Whatever's in the kitchen, no searching. It might be bad. Cook it anyway.", time: "hour", cost: "free", location: "home", energy: "medium" },
  { id: "cre_space",         category: "create", title: "Make one corner of your place beautiful", detail: "One corner, done properly. Where you live shapes how you feel in it.", time: "half_day", cost: "moderate", location: "home", energy: "medium" },
  { id: "cre_song_story",    category: "create", title: "Write something and finish it",       detail: "A song, a poem, a short story, an essay. Finished and bad beats perfect and unstarted.", time: "half_day", cost: "free", location: "home", energy: "high" },

  // ── Just For Fun ───────────────────────────────────────────────────────────
  { id: "fun_arcade",        category: "fun", title: "Go play something",                  detail: "Arcade, bowling, mini golf, batting cage. Be genuinely bad at it and enjoy yourself.", time: "hour", cost: "moderate", location: "out", energy: "medium" },
  { id: "fun_dance",        category: "fun", title: "Dance around your place",             detail: "Loud, alone, no choreography, no one watching. Three songs minimum.", time: "quick", cost: "free", location: "home", energy: "high" },
  { id: "fun_game",         category: "fun", title: "Play a game for two hours",           detail: "Video game, puzzle, cards with whoever's around. No self-improvement attached.", time: "half_day", cost: "free", location: "home", energy: "low" },
  { id: "fun_dessert",      category: "fun", title: "Get dessert for no reason",           detail: "Not a celebration, not a reward. Tuesday is reason enough.", time: "quick", cost: "low", location: "out", energy: "low" },
  { id: "fun_comedy",       category: "fun", title: "Laugh at something on purpose",       detail: "Stand-up, a comedy, the group chat that always gets you. Schedule it like it matters, because it does.", time: "hour", cost: "free", location: "home", energy: "low" },
  { id: "fun_water",        category: "fun", title: "Get in some water",                   detail: "Pool, lake, ocean, river. Swimming rearranges a mood faster than almost anything.", time: "half_day", cost: "free", location: "out", energy: "medium" },
  { id: "fun_nostalgia",    category: "fun", title: "Do something you loved at twelve",    detail: "Whatever it was — bikes, comics, Lego, a specific candy. Do it exactly as you did then.", time: "hour", cost: "low", location: "either", energy: "medium" },
  { id: "fun_roadtrip_music", category: "fun", title: "Drive with the windows down and music loud", detail: "No destination required. Forty-five minutes, singing badly.", time: "hour", cost: "low", location: "out", energy: "medium" },
];

/** Copy shown under the header. Never references a future spouse or waiting. */
export const WHEEL_TAGLINE = "Your life is happening now. Go live it.";
export const WHEEL_SPIN_CTA = "SPIN THE WHEEL";

/** Reflection prompt after completing an activity. Optional to answer. */
export const WHEEL_REFLECTION_PROMPT = "How was it?";
export const WHEEL_REFLECTION_MAX = 400;

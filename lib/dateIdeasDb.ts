// ── Types ─────────────────────────────────────────────────────────────────────

export type WheelCategory =
  | "food" | "outdoors" | "fun" | "creative" | "romantic"
  | "home" | "adventure" | "entertainment" | "faith" | "budget";

export type FilterTag =
  | "free" | "budget" | "moderate" | "luxury"
  | "romantic" | "active" | "relaxing"
  | "indoor" | "outdoor"
  | "daytime" | "nighttime"
  | "faith" | "kid-friendly"
  | "last-minute" | "adventure" | "creative" | "food";

// Which real-world modes this idea fits.
// night-out  → requires leaving home (restaurant, venue, outdoor, etc.)
// night-in   → happens at home
// Both       → starts outside then continues at home (hybrid)
export type DateMode = "night-out" | "night-in";

export type DateIdeaTemplate = {
  id:           string;
  title:        string;
  description:  string;
  emoji:        string;
  category:     WheelCategory;
  estimatedCost: string;
  estimatedTime: string;
  tags:         FilterTag[];
  // If omitted, getModeCategories() infers from WheelCategory (home → night-in, else → night-out)
  modeCategories?: DateMode[];
  foodIdea?:          string;
  activity?:          string;
  conversationPrompt?: string;
  // Excluded from night-out template fallback when real location is active
  venueRequired?: true;
};

export type WheelSegment = {
  category: WheelCategory;
  color:    string;
  label:    string;
};

// ── Wheel segments ────────────────────────────────────────────────────────────
export const WHEEL_SEGMENTS: WheelSegment[] = [
  { category: "food",          color: "#FF3366", label: "Food & Drink"  },
  { category: "outdoors",      color: "#22C55E", label: "Outdoors"      },
  { category: "fun",           color: "#FF6B35", label: "Fun & Games"   },
  { category: "creative",      color: "#FFD700", label: "Creative"      },
  { category: "romantic",      color: "#EC4899", label: "Romantic"      },
  { category: "home",          color: "#06B6D4", label: "Night In"      },
  { category: "adventure",     color: "#3B82F6", label: "Adventure"     },
  { category: "entertainment", color: "#8B5CF6", label: "Entertainment" },
  { category: "faith",         color: "#10B981", label: "Faith"         },
  { category: "budget",        color: "#F97316", label: "Free Fun"      },
];

// ── Database ──────────────────────────────────────────────────────────────────
export const DATE_IDEAS_DB: DateIdeaTemplate[] = [

  // ── FOOD & DRINK ────────────────────────────────────────────────────────────
  { id:"fd-01", category:"food", emoji:"🍣", title:"Sushi Omakase Night", description:"Find a sushi spot that does omakase or chef's choice — let the kitchen decide your night. Skip the menu and trust the chef.", estimatedCost:"$60–$120", estimatedTime:"1.5–2 hrs", tags:["moderate","food","indoor","nighttime","romantic"] },
  { id:"fd-02", category:"food", emoji:"🌮", title:"Taco Crawl", description:"Hit three different taco spots in one night. Score each one on tortilla, filling, and salsa. Crown your city's winner.", estimatedCost:"$20–$35", estimatedTime:"2–3 hrs", tags:["budget","food","outdoor","active","last-minute"] },
  { id:"fd-03", category:"food", emoji:"☕", title:"Coffee Shop Hop", description:"Try three different coffee shops you've never been to. Each pick a different drink. Compare and rate them.", estimatedCost:"$15–$25", estimatedTime:"2–3 hrs", tags:["budget","food","indoor","daytime","relaxing"] },
  { id:"fd-04", category:"food", emoji:"🥞", title:"Fancy Brunch Date", description:"Dress up more than the occasion calls for, go somewhere with good brunch cocktails, and order something you wouldn't normally pick.", estimatedCost:"$30–$55", estimatedTime:"1.5–2 hrs", tags:["moderate","food","indoor","daytime","romantic"] },
  { id:"fd-05", category:"food", emoji:"🍕", title:"Brick-Oven Pizza Hunt", description:"Find the best wood-fired or brick-oven pizza in your area. Split a bottle of wine and argue over toppings.", estimatedCost:"$25–$50", estimatedTime:"1.5 hrs", tags:["budget","food","indoor","nighttime"] },
  { id:"fd-06", category:"food", emoji:"🍜", title:"Try an Unfamiliar Cuisine", description:"Pick a restaurant serving a cuisine neither of you has tried — Ethiopian, Georgian, Peruvian, Laotian. No research beforehand. Just order.", estimatedCost:"$30–$60", estimatedTime:"1.5–2 hrs", tags:["moderate","food","indoor","adventure","nighttime"] },
  { id:"fd-07", category:"food", emoji:"🎪", title:"Food Truck Festival", description:"Find a local food truck event or market. Each pick two things from different trucks. Make it a mission to try the weirdest option.", estimatedCost:"$20–$40", estimatedTime:"2 hrs", tags:["budget","food","outdoor","active","daytime","kid-friendly"] },
  { id:"fd-08", category:"food", emoji:"🍦", title:"Dessert Run + Movie Night", description:"Three dessert spots — one ice cream, one bakery, one bubble tea or churros. Rate each, then come home and watch a movie. Best of both worlds.", estimatedCost:"$15–$30", estimatedTime:"2.5–3 hrs", tags:["budget","food","outdoor","last-minute","romantic"], modeCategories:["night-out","night-in"] },
  { id:"fd-09", category:"food", emoji:"🍷", title:"Wine & Cheese Night Out", description:"Find a wine bar with a good cheese board. Taste five wines and let the staff guide you. No phones at the table.", estimatedCost:"$50–$90", estimatedTime:"2 hrs", tags:["moderate","food","indoor","nighttime","romantic","relaxing"] },
  { id:"fd-10", category:"food", emoji:"🥩", title:"Steakhouse Splurge", description:"Go somewhere you'd never go on a regular Tuesday. Order the thing you normally talk yourself out of.", estimatedCost:"$80–$150", estimatedTime:"2 hrs", tags:["luxury","food","indoor","nighttime","romantic"] },
  { id:"fd-11", category:"food", emoji:"🌅", title:"Breakfast Picnic", description:"Pack breakfast from a bakery or café and eat it somewhere with a view — a park, a hilltop, a lakeside bench.", estimatedCost:"$10–$20", estimatedTime:"1–2 hrs", tags:["budget","food","outdoor","daytime","romantic","last-minute"] },
  { id:"fd-12", category:"food", emoji:"🍱", title:"Farmer's Market Cook-Off", description:"Go to the farmer's market and each pick one ingredient. Come home and build a meal together using only what you bought.", estimatedCost:"$20–$35", estimatedTime:"3 hrs", tags:["budget","food","outdoor","active","daytime","creative"], modeCategories:["night-out","night-in"] },
  { id:"fd-13", category:"food", emoji:"🧋", title:"Boba & Bookstore", description:"Get boba or specialty tea, then browse a bookstore — each pick a book for the other. No vetoing each other's picks.", estimatedCost:"$10–$25", estimatedTime:"2 hrs", tags:["budget","food","indoor","daytime","relaxing","creative"] },
  { id:"fd-14", category:"food", emoji:"🍔", title:"Diner Date at Midnight", description:"Go somewhere that's open late, sit at a booth, order breakfast at midnight. Conversation only — no phones.", estimatedCost:"$15–$30", estimatedTime:"1.5 hrs", tags:["budget","food","indoor","nighttime","last-minute","romantic"] },
  { id:"fd-15", category:"food", emoji:"🫕", title:"Hot Pot Night Out", description:"Find a hot pot restaurant and do the full spread — broth selection, meat platters, dipping sauces. It's a 2-hour event, not just a meal.", estimatedCost:"$40–$70", estimatedTime:"2 hrs", tags:["moderate","food","indoor","nighttime","active"] },
  { id:"fd-16", category:"food", emoji:"🥂", title:"Progressive Dinner Date", description:"Appetizers at one restaurant, entrees at another, dessert at a third. Walk between each one if possible.", estimatedCost:"$60–$100", estimatedTime:"3–4 hrs", tags:["moderate","food","outdoor","nighttime","romantic","adventure"] },
  { id:"fd-17", category:"food", emoji:"🌯", title:"Street Food Night", description:"Find your city's best food street, alley, or market strip and graze your way through. No sitting down — only standing and eating.", estimatedCost:"$20–$40", estimatedTime:"2 hrs", tags:["budget","food","outdoor","active","nighttime"] },
  { id:"fd-18", category:"food", emoji:"🥗", title:"Nice Lunch Date", description:"Go somewhere you'd normally save for dinner — but do it at lunch. Same vibe, less crowded, better light.", estimatedCost:"$30–$60", estimatedTime:"1.5 hrs", tags:["moderate","food","indoor","daytime","romantic","relaxing"] },
  { id:"fd-19", category:"food", emoji:"🍩", title:"Donut Shop Date", description:"Find the best local donut spot (not a chain). Get too many. Share them over coffee. Rank your favorites.", estimatedCost:"$10–$20", estimatedTime:"1 hr", tags:["budget","food","indoor","daytime","last-minute","kid-friendly"] },
  { id:"fd-20", category:"food", emoji:"🍻", title:"Craft Brewery Tour", description:"Visit two or three local breweries or taprooms. Do a flight at each. Pick your favorite beer of the night.", estimatedCost:"$25–$50", estimatedTime:"3 hrs", tags:["budget","food","outdoor","nighttime","active"] },
  // Hybrid: shop together then cook at home
  { id:"fd-21", category:"food", emoji:"🛒", title:"Grocery Store Cook-Off", description:"Each grab a cart and $25 budget. Shop separately for a full meal without talking. Whoever cooks the better dish wins. The other does dishes.", estimatedCost:"$30–$50", estimatedTime:"3 hrs", tags:["budget","food","indoor","active","creative"], modeCategories:["night-out","night-in"] },
  { id:"fd-22", category:"food", emoji:"🍷", title:"Wine Shopping + Charcuterie Night", description:"Go to a wine shop together and let the staff recommend a bottle in your price range. Pick up cheese and charcuterie on the way home. Eat slow and talk.", estimatedCost:"$30–$60", estimatedTime:"2.5 hrs", tags:["budget","food","indoor","nighttime","romantic","relaxing"], modeCategories:["night-out","night-in"] },

  // ── OUTDOORS ────────────────────────────────────────────────────────────────
  { id:"out-01", category:"outdoors", emoji:"🌄", title:"Sunrise Hike", description:"Set your alarm for something unreasonable. Hike to a viewpoint before the sun comes up. The tiredness makes it better.", estimatedCost:"$0–$10", estimatedTime:"2–4 hrs", tags:["free","outdoor","active","daytime","adventure","romantic"] },
  { id:"out-02", category:"outdoors", emoji:"🌟", title:"Stargazing Night", description:"Drive 30 minutes from city lights, bring a blanket and lay on the car hood. Identify constellations badly — it doesn't matter.", estimatedCost:"$0–$15", estimatedTime:"2–3 hrs", tags:["free","outdoor","relaxing","nighttime","romantic"] },
  { id:"out-03", category:"outdoors", emoji:"🌸", title:"Botanical Garden Date", description:"Walk slow. Read the plant labels. Sit on a bench and just be somewhere beautiful for a while.", estimatedCost:"$10–$25", estimatedTime:"2 hrs", tags:["budget","outdoor","relaxing","daytime","romantic","kid-friendly"] },
  { id:"out-04", category:"outdoors", emoji:"🚗", title:"Scenic Drive with No Plan", description:"Pick a direction and drive for 45 minutes. Stop anywhere that looks interesting. No GPS destination required.", estimatedCost:"$10–$20", estimatedTime:"2–4 hrs", tags:["budget","outdoor","adventure","relaxing","daytime"] },
  { id:"out-05", category:"outdoors", emoji:"🛶", title:"Kayak or Canoe Date", description:"Rent kayaks or a canoe for an hour. Race each other, then stop paddling and just float for a while.", estimatedCost:"$20–$50", estimatedTime:"2–3 hrs", tags:["budget","outdoor","active","daytime","adventure","kid-friendly"] },
  { id:"out-06", category:"outdoors", emoji:"🏖️", title:"Lakeside or Beachside Day", description:"Pack a bag, get there early, stay until the light changes. Swim, nap, walk, repeat.", estimatedCost:"$0–$25", estimatedTime:"4+ hrs", tags:["free","outdoor","relaxing","daytime","kid-friendly","romantic"] },
  { id:"out-07", category:"outdoors", emoji:"🌻", title:"Wildflower or Nature Walk", description:"Find a trail known for wildflowers, fall leaves, or scenic views. Walk slow, take too many photos.", estimatedCost:"$0–$10", estimatedTime:"1.5–3 hrs", tags:["free","outdoor","relaxing","daytime","romantic","kid-friendly"] },
  { id:"out-08", category:"outdoors", emoji:"🌇", title:"Sunset at the Best Viewpoint", description:"Find the highest accessible point in your area. Bring drinks and a blanket. Get there 30 min early.", estimatedCost:"$0–$10", estimatedTime:"1–2 hrs", tags:["free","outdoor","romantic","relaxing","daytime","last-minute"] },
  { id:"out-09", category:"outdoors", emoji:"🚲", title:"Bike Ride on a New Trail", description:"Rent bikes or dust off your own. Pick a trail you've never done. Stop at the halfway point for a snack.", estimatedCost:"$0–$30", estimatedTime:"2–3 hrs", tags:["free","outdoor","active","daytime","kid-friendly","adventure"] },
  { id:"out-10", category:"outdoors", emoji:"🎣", title:"Fishing Date", description:"Get a day pass, rent equipment if needed, and fish somewhere scenic. No stress if nothing bites — that's the point.", estimatedCost:"$10–$30", estimatedTime:"3+ hrs", tags:["budget","outdoor","relaxing","daytime","kid-friendly"] },
  { id:"out-11", category:"outdoors", emoji:"⛺", title:"Sunset Picnic with Wine", description:"Pack a proper picnic — good food, a blanket, real glasses. Find a spot with a view and make it intentional.", estimatedCost:"$20–$40", estimatedTime:"2–3 hrs", tags:["budget","outdoor","romantic","relaxing","daytime","last-minute"] },
  { id:"out-12", category:"outdoors", emoji:"🌊", title:"Walk Along the Water", description:"Waterfront walk — river, lake, ocean, creek, it doesn't matter. Walk until you find somewhere to sit. Then just talk.", estimatedCost:"$0", estimatedTime:"1–2 hrs", tags:["free","outdoor","relaxing","daytime","romantic","last-minute","kid-friendly"] },
  { id:"out-13", category:"outdoors", emoji:"🔭", title:"Night Sky Drive", description:"Download a star-mapping app. Drive somewhere dark, open the sunroof, and find planets together.", estimatedCost:"$5–$10", estimatedTime:"2 hrs", tags:["free","outdoor","relaxing","nighttime","romantic","creative"] },
  { id:"out-14", category:"outdoors", emoji:"📸", title:"Photography Walk", description:"Give yourselves a theme (shadows, colors, doors, people in motion) and photograph for 90 minutes. Compare shots over coffee.", estimatedCost:"$5–$15", estimatedTime:"2 hrs", tags:["free","outdoor","creative","active","daytime"] },
  { id:"out-15", category:"outdoors", emoji:"🏞️", title:"State or National Park Day", description:"Pack a lunch, check trail difficulty, and spend half the day in a park you've never visited. No agenda beyond walking.", estimatedCost:"$5–$35", estimatedTime:"4+ hrs", tags:["budget","outdoor","active","daytime","adventure","kid-friendly"] },
  { id:"out-16", category:"outdoors", emoji:"🌺", title:"Neighborhood Mural Walk", description:"Find a neighborhood known for street art and walk it. Photograph murals, talk about which ones you love or hate.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","outdoor","creative","active","daytime","last-minute"] },
  { id:"out-17", category:"outdoors", emoji:"🌙", title:"Night Hike Under the Moon", description:"Find a safe, well-marked trail and hike it after dark. Bring headlamps. The same trail feels completely different at night.", estimatedCost:"$0–$10", estimatedTime:"2–3 hrs", tags:["free","outdoor","adventure","active","nighttime","romantic"] },
  { id:"out-18", category:"outdoors", emoji:"🏔️", title:"Summit Something", description:"Find the highest accessible point near you — a hill, a ridge, a fire lookout — and get to the top. Bring snacks to celebrate.", estimatedCost:"$0–$15", estimatedTime:"3–4 hrs", tags:["free","outdoor","active","adventure","daytime"] },
  { id:"out-19", category:"outdoors", emoji:"🌿", title:"Forest Bathing Date", description:"Walk into the trees and do nothing. No fitness goal. Sit on a log. Breathe. The Japanese call it shinrin-yoku for a reason.", estimatedCost:"$0", estimatedTime:"1.5–2 hrs", tags:["free","outdoor","relaxing","daytime","romantic","faith"] },
  { id:"out-20", category:"outdoors", emoji:"🏕️", title:"Campfire & Stargazing", description:"Find a campsite or fire pit. Make a fire. Roast marshmallows. Talk about your five-year plan without looking at your phones.", estimatedCost:"$15–$40", estimatedTime:"3+ hrs", tags:["budget","outdoor","romantic","relaxing","nighttime","faith"] },
  // Hybrid: outdoor activity → come home with ingredients
  { id:"out-21", category:"outdoors", emoji:"🌿", title:"Plant Shopping + Repot Together", description:"Browse a plant nursery and each pick one plant for the home. Come back, repot them together, find the perfect spots. Your apartment just got better.", estimatedCost:"$20–$50", estimatedTime:"2.5 hrs", tags:["budget","outdoor","creative","daytime","relaxing","romantic"], modeCategories:["night-out","night-in"] },

  // ── FUN & GAMES ─────────────────────────────────────────────────────────────
  { id:"fun-01", category:"fun", emoji:"🎳", title:"Bowling Tournament", description:"Best of three games. Loser pays for the winner's milkshake afterward. Trash talk is mandatory.", estimatedCost:"$20–$40", estimatedTime:"1.5–2 hrs", tags:["budget","indoor","active","nighttime","kid-friendly","last-minute"] },
  { id:"fun-02", category:"fun", emoji:"🕹️", title:"Arcade Date Night", description:"Set a $20 token budget each and play everything. At the end, cash in tickets together and pick the most ridiculous prize.", estimatedCost:"$30–$50", estimatedTime:"2 hrs", tags:["budget","indoor","active","nighttime","kid-friendly","last-minute"] },
  { id:"fun-03", category:"fun", emoji:"⛳", title:"Mini Golf Challenge", description:"Hardest shot of each hole gets to make up a dare for the next. Whoever loses the final score plans the next date.", estimatedCost:"$15–$30", estimatedTime:"1.5 hrs", tags:["budget","outdoor","active","daytime","kid-friendly","last-minute"] },
  { id:"fun-04", category:"fun", emoji:"🔐", title:"Escape Room", description:"Let the pressure of a 60-minute countdown reveal everything about how you two work as a team.", estimatedCost:"$30–$60", estimatedTime:"1.5 hrs", tags:["moderate","indoor","active","nighttime","adventure","last-minute"] },
  { id:"fun-05", category:"fun", emoji:"🏎️", title:"Go-Kart Racing", description:"Three races. No mercy. Whoever wins two out of three picks the restaurant after.", estimatedCost:"$25–$50", estimatedTime:"1.5 hrs", tags:["budget","outdoor","active","daytime","kid-friendly","adventure"] },
  { id:"fun-06", category:"fun", emoji:"🎯", title:"Axe Throwing", description:"Take a safety lesson, then throw axes at wooden targets. Surprisingly therapeutic and genuinely competitive.", estimatedCost:"$25–$45", estimatedTime:"1.5 hrs", tags:["budget","indoor","active","nighttime","adventure","last-minute"] },
  { id:"fun-07", category:"fun", emoji:"🏌️", title:"TopGolf or Driving Range", description:"Rent a bay at TopGolf or find a driving range. No golf experience required — it's more about the beer and the banter.", estimatedCost:"$25–$60", estimatedTime:"2 hrs", tags:["budget","outdoor","active","daytime","last-minute"] },
  { id:"fun-08", category:"fun", emoji:"🎱", title:"Pool Hall Night", description:"Find a proper billiards bar with real tables. Play eight-ball three times, then nine-ball. Teach each other trick shots.", estimatedCost:"$15–$30", estimatedTime:"2 hrs", tags:["budget","indoor","active","nighttime","last-minute"] },
  { id:"fun-09", category:"fun", emoji:"🧩", title:"Board Game Café", description:"Go to a board game café or bar. Play something you've never tried. The staff recommends — you trust.", estimatedCost:"$15–$35", estimatedTime:"2–3 hrs", tags:["budget","indoor","active","nighttime","last-minute","kid-friendly"] },
  { id:"fun-10", category:"fun", emoji:"🎤", title:"Karaoke Night", description:"Book a private room if possible, or brave the bar stage. One rule: you must sing at least one song the other person picks for you.", estimatedCost:"$20–$50", estimatedTime:"2 hrs", tags:["budget","indoor","active","nighttime","last-minute"] },
  { id:"fun-11", category:"fun", emoji:"🎮", title:"VR Experience", description:"Find a VR arcade and try something together — co-op games, virtual travel, or just watch each other panic.", estimatedCost:"$20–$50", estimatedTime:"1.5 hrs", tags:["moderate","indoor","active","nighttime","adventure"] },
  { id:"fun-12", category:"fun", emoji:"🏀", title:"Shoot Hoops at an Outdoor Court", description:"Find a public basketball court. Shoot around, play H-O-R-S-E, 21, or just mess around until you're both sweating.", estimatedCost:"$0", estimatedTime:"1–2 hrs", tags:["free","outdoor","active","daytime","last-minute","kid-friendly"] },
  { id:"fun-13", category:"fun", emoji:"🎰", title:"Casino Night (Low Stakes)", description:"Go to a local casino with a $40 budget each. Stick to it. Play different games. Whoever leaves with more treats the other.", estimatedCost:"$40–$80", estimatedTime:"2–3 hrs", tags:["moderate","indoor","active","nighttime","adventure"] },
  { id:"fun-14", category:"fun", emoji:"🧗", title:"Indoor Rock Climbing", description:"Rent shoes, take the intro session, and climb beginner routes together. Belaying builds trust — literally.", estimatedCost:"$20–$40", estimatedTime:"2 hrs", tags:["budget","indoor","active","daytime","adventure","kid-friendly"] },
  { id:"fun-15", category:"fun", emoji:"🛼", title:"Roller Skating Rink", description:"Find a local rink (old school is best). Rent skates, hold hands so neither of you falls. Bonus if they play 90s music.", estimatedCost:"$15–$25", estimatedTime:"2 hrs", tags:["budget","indoor","active","nighttime","kid-friendly","last-minute"] },
  { id:"fun-16", category:"fun", emoji:"❓", title:"Pub Trivia Night", description:"Show up at a bar with a trivia night. Play as a team of two. You'll find out exactly how different your knowledge strengths are.", estimatedCost:"$15–$30", estimatedTime:"2 hrs", tags:["budget","indoor","active","nighttime","last-minute"] },
  { id:"fun-17", category:"fun", emoji:"🏓", title:"Ping Pong Bar", description:"Some bars have ping pong tables — find one. Best of five, winner picks the next three songs on the jukebox.", estimatedCost:"$10–$25", estimatedTime:"1.5 hrs", tags:["budget","indoor","active","nighttime","last-minute"] },
  { id:"fun-18", category:"fun", emoji:"🎲", title:"Dungeon & Dragons Intro Night", description:"Walk into a local game shop, ask about beginner D&D nights, and try it. No experience required. More fun than it sounds.", estimatedCost:"$10–$20", estimatedTime:"3 hrs", tags:["budget","indoor","creative","nighttime","adventure"] },
  { id:"fun-19", category:"fun", emoji:"🦘", title:"Trampoline Park", description:"Jump, dodge, slam dunk (from a trampoline), fall into foam pits. You'll be 12 again for 90 minutes.", estimatedCost:"$20–$35", estimatedTime:"1.5 hrs", tags:["budget","indoor","active","daytime","kid-friendly","last-minute"] },
  { id:"fun-20", category:"fun", emoji:"🎯", title:"Laser Tag", description:"Two rounds of laser tag. First round: every man for themselves. Second round: team up against everyone else.", estimatedCost:"$15–$30", estimatedTime:"1 hr", tags:["budget","indoor","active","daytime","kid-friendly","last-minute"] },
  // Hybrid: go thrifting together → come home and have a fashion show
  { id:"fun-21", category:"fun", emoji:"👗", title:"Thrift Store + Fashion Show", description:"Set a $15 budget each at a thrift store. Buy the best (or worst) outfit you can find for each other. Get home and put them on. Rate each other's looks.", estimatedCost:"$20–$40", estimatedTime:"2.5 hrs", tags:["budget","indoor","creative","active","last-minute","romantic"], modeCategories:["night-out","night-in"] },

  // ── CREATIVE ────────────────────────────────────────────────────────────────
  { id:"cre-01", category:"creative", emoji:"🎨", title:"Paint & Sip Class", description:"Find a local paint night with an instructor. You'll both end up with completely different results from the same canvas.", estimatedCost:"$35–$65", estimatedTime:"2 hrs", tags:["moderate","indoor","creative","nighttime","last-minute"] },
  { id:"cre-02", category:"creative", emoji:"🏺", title:"Pottery or Ceramics Class", description:"Sign up for a beginner wheel-throwing class. It's messier and more intimate than you'd expect. Expect the scene from Ghost.", estimatedCost:"$40–$80", estimatedTime:"2 hrs", tags:["moderate","indoor","creative","daytime","romantic"] },
  { id:"cre-03", category:"creative", emoji:"🍳", title:"Cooking Class Date", description:"Take a class together — pasta, sushi, Thai, dumpling-making. You learn a skill and get to eat it at the end.", estimatedCost:"$50–$120", estimatedTime:"2.5 hrs", tags:["moderate","indoor","creative","daytime","food","active"] },
  { id:"cre-04", category:"creative", emoji:"📷", title:"Themed Photography Walk", description:"Pick a theme: shadows, textures, strangers (candid from afar), or architecture. Walk for 90 minutes and compare your shots.", estimatedCost:"$0", estimatedTime:"2 hrs", tags:["free","outdoor","creative","active","daytime","last-minute"] },
  { id:"cre-05", category:"creative", emoji:"🕯️", title:"DIY Candle Making", description:"Buy a kit or find a candle-making workshop. Pick your scents together. You'll use them every date night after.", estimatedCost:"$20–$45", estimatedTime:"2 hrs", tags:["budget","indoor","creative","relaxing","daytime","romantic"], modeCategories:["night-out","night-in"] },
  { id:"cre-06", category:"creative", emoji:"💃", title:"Dance Class (Beginner)", description:"Try one salsa, swing, or tango beginner class together. No experience needed. Being bad at it together is 90% of the fun.", estimatedCost:"$20–$40", estimatedTime:"1.5 hrs", tags:["budget","indoor","creative","active","nighttime","romantic"] },
  { id:"cre-07", category:"creative", emoji:"🖼️", title:"Vision Board Date", description:"Get magazines, scissors, glue sticks. Each build a vision board for your life in 5 years. Then share and find the overlap.", estimatedCost:"$10–$20", estimatedTime:"2–3 hrs", tags:["budget","indoor","creative","relaxing","daytime","faith","romantic"], modeCategories:["night-in"] },
  { id:"cre-08", category:"creative", emoji:"📚", title:"Bookstore + Read Together", description:"Browse a bookstore and each pick one book for the other (no vetoing). Get coffee, sit somewhere and read the first chapter.", estimatedCost:"$15–$35", estimatedTime:"2 hrs", tags:["budget","indoor","creative","relaxing","daytime","last-minute"], modeCategories:["night-out","night-in"] },
  { id:"cre-09", category:"creative", emoji:"🎵", title:"Make a Couples Playlist", description:"Sit together and take turns adding songs: one you love, one that reminds you of them, one from your childhood. 30 songs minimum.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","indoor","creative","relaxing","last-minute","romantic"], modeCategories:["night-in"] },
  { id:"cre-10", category:"creative", emoji:"✏️", title:"Sketch Each Other", description:"Sit facing each other with a pad and pencil. 10 minutes each way. No phones. No erasing. Compare results and laugh.", estimatedCost:"$5–$10", estimatedTime:"1 hr", tags:["free","indoor","creative","relaxing","daytime","last-minute","romantic"], modeCategories:["night-in"] },
  { id:"cre-11", category:"creative", emoji:"📖", title:"Write a Story Together", description:"Take turns adding one sentence at a time. It must include: a pirate, a time machine, and someone who only speaks in rhymes.", estimatedCost:"$0", estimatedTime:"1 hr", tags:["free","indoor","creative","relaxing","last-minute","kid-friendly"], modeCategories:["night-in"] },
  { id:"cre-12", category:"creative", emoji:"🏡", title:"Design Your Dream Home", description:"Pull up a floor plan app or just sketch on paper. Design the house you'd build together if money was no issue. Be ridiculous.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","indoor","creative","relaxing","last-minute","romantic"], modeCategories:["night-in"] },
  { id:"cre-13", category:"creative", emoji:"🎸", title:"Learn a Song Together", description:"Pick a song one of you loves and learn to play it — even just the melody on piano or ukulele. YouTube is your teacher.", estimatedCost:"$0–$15", estimatedTime:"2 hrs", tags:["free","indoor","creative","relaxing","romantic"], modeCategories:["night-in"] },
  { id:"cre-14", category:"creative", emoji:"🧵", title:"Tie-Dye or Craft Kit Date", description:"Get a tie-dye kit or craft project from the art supply store. Make something wearable and terrible together.", estimatedCost:"$15–$25", estimatedTime:"2 hrs", tags:["budget","indoor","creative","active","daytime","kid-friendly"], modeCategories:["night-in"] },
  { id:"cre-15", category:"creative", emoji:"📦", title:"Make a Time Capsule", description:"Write letters to your future selves, add photos, ticket stubs, a list of current favorites. Seal it for 5 years.", estimatedCost:"$5–$15", estimatedTime:"1.5 hrs", tags:["free","indoor","creative","romantic","relaxing","faith"], modeCategories:["night-in"] },
  { id:"cre-16", category:"creative", emoji:"🍪", title:"Bake Something Ridiculous", description:"Find the most over-the-top baking project on YouTube — croissants, baklava, French macarons — and attempt it together.", estimatedCost:"$15–$30", estimatedTime:"3 hrs", tags:["budget","indoor","creative","active","food","daytime","kid-friendly"], modeCategories:["night-in"] },

  // ── ROMANTIC ────────────────────────────────────────────────────────────────
  { id:"rom-01", category:"romantic", emoji:"✉️", title:"Handwritten Love Letters", description:"Each write a real letter — not a text, not a card — about what you love most right now. Seal them, swap, and read aloud.", estimatedCost:"$0–$5", estimatedTime:"1.5 hrs", tags:["free","indoor","romantic","relaxing","faith","last-minute"], modeCategories:["night-in"] },
  { id:"rom-02", category:"romantic", emoji:"🛁", title:"Couples Spa Night Out", description:"Book a spa that does couples massages or treatments. No phones. Let someone take care of you both for once.", estimatedCost:"$80–$180", estimatedTime:"2 hrs", tags:["luxury","indoor","romantic","relaxing","daytime"] },
  { id:"rom-03", category:"romantic", emoji:"🏨", title:"Hotel Staycation", description:"Book a hotel in your own city for one night. Explore the hotel, order room service, pretend you're strangers meeting for the first time.", estimatedCost:"$100–$250", estimatedTime:"12–24 hrs", tags:["luxury","indoor","romantic","relaxing","nighttime","adventure"] },
  { id:"rom-04", category:"romantic", emoji:"🎬", title:"Drive-In Movie", description:"Find a drive-in cinema. Pack blankets, bring good snacks, and watch from the back seat. Dial the radio to the audio channel.", estimatedCost:"$20–$40", estimatedTime:"2.5 hrs", tags:["budget","outdoor","romantic","relaxing","nighttime","kid-friendly"] },
  { id:"rom-05", category:"romantic", emoji:"🕯️", title:"Candlelight Dinner at Home", description:"Dress up like you're going out. Cook something ambitious, set the table properly, light real candles. No delivery.", estimatedCost:"$30–$60", estimatedTime:"3 hrs", tags:["budget","indoor","romantic","relaxing","nighttime","food","creative"], modeCategories:["night-in"] },
  { id:"rom-06", category:"romantic", emoji:"🌹", title:"Surprise Date Night", description:"One person plans everything. The other person knows nothing. Pick them up at 7 PM and don't say a word about where you're going.", estimatedCost:"varies", estimatedTime:"3+ hrs", tags:["moderate","romantic","adventure","nighttime"], modeCategories:["night-out","night-in"] },
  { id:"rom-07", category:"romantic", emoji:"🏙️", title:"Rooftop or Elevated View Date", description:"Find a rooftop bar, restaurant, or public overlook. Bring a drink. Watch the city below you for an hour and just talk.", estimatedCost:"$20–$60", estimatedTime:"1.5–2 hrs", tags:["moderate","outdoor","romantic","relaxing","nighttime","last-minute"] },
  { id:"rom-08", category:"romantic", emoji:"🛤️", title:"Memory Lane Drive", description:"Drive to three places that matter to your relationship: where you met, your first date spot, somewhere meaningful. Tell the stories.", estimatedCost:"$0–$20", estimatedTime:"2–3 hrs", tags:["free","outdoor","romantic","relaxing","faith","last-minute"] },
  { id:"rom-09", category:"romantic", emoji:"💐", title:"Couples Photoshoot", description:"Dress up and go somewhere beautiful. Take turns being the photographer. Use portrait mode. You'll actually love the results.", estimatedCost:"$0–$50", estimatedTime:"2 hrs", tags:["free","outdoor","romantic","creative","daytime","last-minute"] },
  { id:"rom-10", category:"romantic", emoji:"🌺", title:"Winery or Vineyard Visit", description:"Find a local winery with tastings and outdoor seating. Spend two hours tasting wines slowly and not looking at your phone.", estimatedCost:"$30–$70", estimatedTime:"2–3 hrs", tags:["moderate","outdoor","romantic","relaxing","daytime","food"] },
  { id:"rom-11", category:"romantic", emoji:"🌙", title:"Late Night Drive & Talk", description:"Drive somewhere and park somewhere you can see the sky. Roll down the windows. Talk about things you don't usually bring up.", estimatedCost:"$0–$10", estimatedTime:"1.5–2 hrs", tags:["free","outdoor","romantic","relaxing","nighttime","last-minute","faith"] },
  { id:"rom-12", category:"romantic", emoji:"🎻", title:"Dinner with Live Music", description:"Find a restaurant that has live jazz, classical, or acoustic on certain nights. Book in advance. Dress slightly nicer than usual.", estimatedCost:"$50–$100", estimatedTime:"2.5 hrs", tags:["moderate","indoor","romantic","relaxing","nighttime","food"] },
  { id:"rom-13", category:"romantic", emoji:"🛥️", title:"Sunset Boat Ride", description:"Rent a pedal boat, rowboat, or find a sunset cruise. Get on the water as the sun goes down. Bring a small charcuterie board.", estimatedCost:"$20–$80", estimatedTime:"1.5–2 hrs", tags:["budget","outdoor","romantic","relaxing","daytime","adventure"], venueRequired: true },
  { id:"rom-14", category:"romantic", emoji:"💍", title:"Renew Your Vows (or Write New Ones)", description:"Write new vows or promises to each other. Read them at a meaningful location — church, where you got engaged, or your backyard.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","outdoor","romantic","faith","relaxing"], modeCategories:["night-out","night-in"] },
  { id:"rom-15", category:"romantic", emoji:"💆", title:"At-Home Spa Night", description:"Face masks, candles, essential oils, no screens. Take turns giving each other back massages. Cucumber water required.", estimatedCost:"$15–$30", estimatedTime:"2–3 hrs", tags:["budget","indoor","romantic","relaxing","nighttime","last-minute"], modeCategories:["night-in"] },
  { id:"rom-16", category:"romantic", emoji:"🌸", title:"Slow Dance Night", description:"Clear the living room, put on a playlist of slow songs, and dance in the dark. No choreography — just swaying together.", estimatedCost:"$0", estimatedTime:"1 hr", tags:["free","indoor","romantic","relaxing","nighttime","last-minute","faith"], modeCategories:["night-in"] },
  { id:"rom-17", category:"romantic", emoji:"🌅", title:"Watch the Sunrise Together", description:"Wake up early, make coffee in a thermos, drive to a good spot and watch the sun come up. Say one thing you're grateful for.", estimatedCost:"$0–$5", estimatedTime:"1.5 hrs", tags:["free","outdoor","romantic","faith","daytime","last-minute"] },
  { id:"rom-18", category:"romantic", emoji:"🍳", title:"Breakfast in Bed", description:"One person gets up early and makes a full breakfast. Sets it up on a tray. The other person wakes up to it. Switch next time.", estimatedCost:"$10–$25", estimatedTime:"1.5 hrs", tags:["budget","indoor","romantic","relaxing","daytime","food","last-minute"], modeCategories:["night-in"] },
  // Hybrid: pick up ingredients + cook at home
  { id:"rom-19", category:"romantic", emoji:"🌹", title:"Flower Market + Arrange Together", description:"Go to a local flower market or grocery store with a good floral section. Pick stems together. Come home and arrange them. Put them somewhere you'll both see them.", estimatedCost:"$20–$40", estimatedTime:"2 hrs", tags:["budget","outdoor","romantic","creative","daytime","relaxing"], modeCategories:["night-out","night-in"] },

  // ── NIGHT IN (HOME) ─────────────────────────────────────────────────────────
  // All home ideas are modeCategories: ["night-in"] via getModeCategories() default — no field needed.
  { id:"home-01", category:"home", emoji:"🎬", title:"Movie Marathon Night", description:"Pick a director or franchise and binge back-to-back with themed snacks for each film.", estimatedCost:"$10–$20", estimatedTime:"3–5 hrs", tags:["budget","indoor","relaxing","nighttime","last-minute","kid-friendly"], foodIdea:"Buttered popcorn + nachos + candy of the main character's era", activity:"Award points for predicting plot twists", conversationPrompt:"What's a movie that made you see the world differently?" },
  { id:"home-02", category:"home", emoji:"👨‍🍳", title:"Cook a New Recipe Together", description:"Find a recipe neither of you has tried — Korean BBQ, homemade pasta, ramen from scratch. No shortcuts.", estimatedCost:"$20–$40", estimatedTime:"2–3 hrs", tags:["budget","indoor","active","food","creative","daytime"], foodIdea:"The dish itself (Mapo tofu, chicken marsala, pad see ew)", activity:"Rate each cooking step out of 10 as you go", conversationPrompt:"What's a meal from your childhood you want to recreate?" },
  { id:"home-03", category:"home", emoji:"🎲", title:"Board Game Tournament", description:"Pick 3 games, keep score all night, and let the loser do the dishes tomorrow.", estimatedCost:"$0–$15", estimatedTime:"2–4 hrs", tags:["budget","indoor","active","nighttime","kid-friendly","last-minute"], foodIdea:"Charcuterie board + sparkling water or wine", activity:"Best 2-of-3 across Catan, Scrabble, or Uno", conversationPrompt:"What game did you play as a kid that you'd want to teach our future kids?" },
  { id:"home-04", category:"home", emoji:"🎨", title:"Paint Night at Home", description:"Set up canvases, pour drinks, pick the same subject, and compare results at the end.", estimatedCost:"$15–$30", estimatedTime:"2–3 hrs", tags:["budget","indoor","creative","romantic","nighttime"], foodIdea:"Wine or mocktails + cheese and crackers", activity:"Each paint the same object without looking at each other's canvas", conversationPrompt:"If you had to paint one moment from our relationship, what would it be?" },
  { id:"home-05", category:"home", emoji:"🛁", title:"DIY Spa Night", description:"Face masks, candles, essential oils, and zero phones. Take turns giving each other massages.", estimatedCost:"$10–$25", estimatedTime:"2–3 hrs", tags:["budget","indoor","romantic","relaxing","nighttime","last-minute"], foodIdea:"Cucumber water, herbal tea, light fruit platter", activity:"Guess the face mask ingredient blindfolded", conversationPrompt:"What's something I do that makes you feel most cared for?" },
  { id:"home-06", category:"home", emoji:"🧩", title:"Puzzle Race", description:"Each pick a similarly-sized puzzle and see who finishes first. Celebratory dance required.", estimatedCost:"$10–$25", estimatedTime:"2–4 hrs", tags:["budget","indoor","active","nighttime","kid-friendly","last-minute"], foodIdea:"Pizza rolls or easy snacks that don't require utensils", activity:"Swap 5 pieces with each other when you're halfway done", conversationPrompt:"What's a goal you're working on that I don't know much about?" },
  { id:"home-07", category:"home", emoji:"🎤", title:"Living Room Karaoke", description:"Pull up a karaoke app, build a setlist, and go all out. Points for showmanship, not skill.", estimatedCost:"$0–$10", estimatedTime:"1.5–2 hrs", tags:["free","indoor","active","nighttime","last-minute","kid-friendly"], foodIdea:"Finger foods + your favorite drinks", activity:"Each person has to do one song they find embarrassing", conversationPrompt:"What song reminds you of when we first started dating?" },
  { id:"home-08", category:"home", emoji:"🏕️", title:"Living Room Fort Night", description:"Build the ultimate blanket fort, string fairy lights inside, and watch movies in it.", estimatedCost:"$0–$10", estimatedTime:"3+ hrs", tags:["free","indoor","romantic","creative","nighttime","kid-friendly"], foodIdea:"S'mores kit + hot chocolate", activity:"Tell each other a memory from elementary school", conversationPrompt:"What adventure do you want us to go on in the next 6 months?" },
  { id:"home-09", category:"home", emoji:"🍷", title:"Wine & Trivia Night", description:"Take turns asking trivia questions. Every wrong answer = sip. Winner chooses the next date.", estimatedCost:"$15–$30", estimatedTime:"2 hrs", tags:["budget","indoor","active","nighttime","last-minute","romantic"], foodIdea:"Cheese board + grapes + dark chocolate", activity:"Couple's trivia: facts about each other vs. the world", conversationPrompt:"If money and time were no issue, where would we live?" },
  { id:"home-10", category:"home", emoji:"💌", title:"Write Letters to Each Other", description:"Handwrite a letter to your partner. Seal them, exchange, and read aloud together.", estimatedCost:"$0–$5", estimatedTime:"1.5 hrs", tags:["free","indoor","romantic","relaxing","faith","last-minute"], foodIdea:"Tea + biscuits or cookies while you write", activity:"Answer: 'What's something I've done that changed you?'", conversationPrompt:"What are you most grateful for about us right now?" },
  { id:"home-11", category:"home", emoji:"📖", title:"Read to Each Other", description:"Take turns reading a chapter from a novel or devotional aloud. Slow, intentional evening.", estimatedCost:"$0", estimatedTime:"1–2 hrs", tags:["free","indoor","romantic","relaxing","faith","last-minute"], foodIdea:"Warm tea or hot cocoa, simple snacks", activity:"Pause after each chapter to discuss one sentence that stood out", conversationPrompt:"What book do you think I should read next, and why?" },
  { id:"home-12", category:"home", emoji:"🎰", title:"Online Escape Room", description:"Find a free or paid digital escape room and solve the puzzles together against the clock.", estimatedCost:"$0–$15", estimatedTime:"1–2 hrs", tags:["budget","indoor","active","nighttime","last-minute"], foodIdea:"Brain food: trail mix, nuts, water", activity:"The one who finds the least clues cooks breakfast tomorrow", conversationPrompt:"When do you feel like we work best as a team?" },
  { id:"home-13", category:"home", emoji:"🧁", title:"Bake and Decorate Together", description:"Bake cupcakes from scratch and go wild with the decorating. Worst-looking one has to be eaten first.", estimatedCost:"$15–$25", estimatedTime:"2–3 hrs", tags:["budget","indoor","creative","food","daytime","kid-friendly"], foodIdea:"The cupcakes themselves + a movie while they cool", activity:"Decorate a cupcake that represents your partner", conversationPrompt:"What's something sweet about our relationship that surprises you?" },
  { id:"home-14", category:"home", emoji:"🌟", title:"Gratitude & Goals Night", description:"Each write 10 things you're grateful for and 5 dreams for the next year. Share everything.", estimatedCost:"$5–$15", estimatedTime:"2 hrs", tags:["free","indoor","romantic","faith","relaxing","last-minute"], foodIdea:"Candles + wine or sparkling cider + nice snacks", activity:"Find 3 shared goals and make a simple plan for one of them", conversationPrompt:"What's one thing about our future together you're most excited about?" },
  { id:"home-15", category:"home", emoji:"📸", title:"Home Photo Challenge", description:"Set a theme (shadows, the color red, things that represent us) and each take 10 photos. Vote on favorites.", estimatedCost:"$0", estimatedTime:"1–2 hrs", tags:["free","indoor","creative","last-minute","daytime"], foodIdea:"Mimosas or sparkling juice to celebrate the winning shot", activity:"The photographer with the most votes picks tomorrow's activity", conversationPrompt:"What's a photo you wish we had taken together that we never did?" },
  { id:"home-16", category:"home", emoji:"🃏", title:"Card Game Night", description:"Rummy, Go Fish, Poker, Gin — pick your game and go three rounds. Stakes are up to you.", estimatedCost:"$0–$5", estimatedTime:"1.5–2 hrs", tags:["free","indoor","active","nighttime","kid-friendly","last-minute"], foodIdea:"Beer or drinks + chips and dip", activity:"Whoever wins 2/3 games picks the next date", conversationPrompt:"What game from your childhood would you want to pass on someday?" },
  { id:"home-17", category:"home", emoji:"🌙", title:"Indoor Picnic", description:"Spread a blanket on the living room floor, pack a proper picnic basket, and eat on the floor like it's summer.", estimatedCost:"$15–$30", estimatedTime:"1.5 hrs", tags:["budget","indoor","romantic","relaxing","nighttime","food","last-minute"], foodIdea:"Sandwiches, fruit, sparkling water, chocolate", activity:"Each bring one thing they haven't told the other lately", conversationPrompt:"What do you love most about where we are right now in life?" },
  { id:"home-18", category:"home", emoji:"🎭", title:"Watch a Classic Film You've Never Seen", description:"One of you picks a film the other has never seen. No fast forwarding. Full attention. Discuss after.", estimatedCost:"$0", estimatedTime:"2–3 hrs", tags:["free","indoor","relaxing","nighttime","last-minute","romantic"], foodIdea:"Takeout from somewhere you both love", activity:"After the film, rate it 1–10 and give your top 3 things you noticed", conversationPrompt:"What film do you think says the most about who you are?" },
  { id:"home-19", category:"home", emoji:"🧘", title:"Couples Yoga or Stretch Night", description:"Find a 45-min couples yoga video on YouTube. Do it together, mess up poses together, end in savasana side by side.", estimatedCost:"$0", estimatedTime:"1 hr", tags:["free","indoor","active","relaxing","faith","daytime","last-minute"], foodIdea:"Herbal tea and light snacks after", activity:"Try to hold each balance pose for 30 seconds without laughing", conversationPrompt:"What area of your health do you want us to support each other in?" },
  { id:"home-20", category:"home", emoji:"📺", title:"Start a New Series Together", description:"Browse shows neither of you has seen, commit to the pilot, and decide after episode one if you continue.", estimatedCost:"$0", estimatedTime:"1–3 hrs", tags:["free","indoor","relaxing","nighttime","last-minute","kid-friendly"], foodIdea:"Popcorn + your go-to snack combo", activity:"Predict the season finale plot after just the pilot", conversationPrompt:"What genre of show do you think says the most about who you are?" },
  { id:"home-21", category:"home", emoji:"🎮", title:"Video Game Night", description:"Pick a game you can both play — Mario Kart, Just Dance, Rocket League, Stardew Valley, anything. Best of three matches, winner picks the next date.", estimatedCost:"$0", estimatedTime:"2 hrs", tags:["free","indoor","active","nighttime","kid-friendly","last-minute"], foodIdea:"Popcorn, chips, drinks — the full gaming setup", activity:"Best-of-3 in whatever you both own — trash talk is part of the game", conversationPrompt:"What's a game from your childhood you'd want to replay together?" },
  { id:"home-22", category:"home", emoji:"🧱", title:"Lego Challenge", description:"Empty all your bricks into one pile and each build something that represents your relationship — no instructions allowed. Judge each other's creation.", estimatedCost:"$0–$30", estimatedTime:"2 hrs", tags:["budget","indoor","creative","active","daytime","kid-friendly"], foodIdea:"Snacks that don't require hands — trail mix, grapes, chips", activity:"Rate each other's builds: creativity, accuracy, presentation. Winner picks dessert.", conversationPrompt:"If you could build us anything in the world, what would it be?" },
  { id:"home-23", category:"home", emoji:"🍕", title:"Homemade Pizza Night", description:"Each design your own pizza from scratch — or build one together and argue over toppings. Making the dough from scratch earns bragging rights.", estimatedCost:"$15–$30", estimatedTime:"2–3 hrs", tags:["budget","indoor","active","food","creative","nighttime","kid-friendly"], foodIdea:"The pizza itself + Caesar salad if you're feeling like overachievers", activity:"Rate your creations 1–10 and defend every single topping choice", conversationPrompt:"What's your most controversial food opinion?" },
  { id:"home-24", category:"home", emoji:"🍨", title:"Ice Cream Taste Test", description:"Grab four or five flavors or brands — do a blind taste test. Score each on flavor, texture, and value. Declare one winner and argue about it.", estimatedCost:"$15–$25", estimatedTime:"1–1.5 hrs", tags:["budget","indoor","relaxing","food","nighttime","last-minute","kid-friendly"], foodIdea:"The ice cream is the whole date — don't overthink it", activity:"Blind test, no peeking at labels until scores are locked in", conversationPrompt:"What's your all-time top three flavors of anything?" },
  { id:"home-25", category:"home", emoji:"🏆", title:"Dessert Competition", description:"Each person makes one dessert using only what's already in the house. No shopping. Set a 45-minute timer. Plate it properly. Judge each other like you're on a cooking show.", estimatedCost:"$0–$10", estimatedTime:"2 hrs", tags:["budget","indoor","creative","food","active","nighttime","kid-friendly"], foodIdea:"Whatever you create — that's the entire point", activity:"Scoring: presentation, taste, creativity. Loser does all the dishes.", conversationPrompt:"What's the best thing you've ever made for someone?" },

  // ── ADVENTURE ───────────────────────────────────────────────────────────────
  { id:"adv-01", category:"adventure", emoji:"🏕️", title:"Camping or Glamping", description:"Book a campsite — tent camping if you want the full experience, glamping if you want to still feel human. Cook over a fire.", estimatedCost:"$30–$150", estimatedTime:"24+ hrs", tags:["budget","outdoor","adventure","active","romantic","faith"] },
  { id:"adv-02", category:"adventure", emoji:"🎢", title:"Theme Park Day", description:"Pick your 5 must-do rides before arriving. The rule: you have to ride whatever the other person picks, no exceptions.", estimatedCost:"$50–$120", estimatedTime:"6+ hrs", tags:["moderate","outdoor","adventure","active","kid-friendly","daytime"] },
  { id:"adv-03", category:"adventure", emoji:"🧗", title:"Rock Climbing Outdoors", description:"Find a local climbing spot with rated beginner routes. Hire a guide for the first session. Trust the rope. Trust each other.", estimatedCost:"$30–$80", estimatedTime:"3–4 hrs", tags:["budget","outdoor","adventure","active","daytime"] },
  { id:"adv-04", category:"adventure", emoji:"🐴", title:"Horseback Riding", description:"Find a trail riding outfitter. You don't need experience — guided trail rides are beginner-friendly and legitimately beautiful.", estimatedCost:"$40–$100", estimatedTime:"2–3 hrs", tags:["moderate","outdoor","adventure","relaxing","daytime","romantic"] },
  { id:"adv-05", category:"adventure", emoji:"🛶", title:"Paddleboarding on the Lake", description:"Rent paddleboards at a local lake or reservoir. Race each other out and back. Fall off at least once — it's basically required.", estimatedCost:"$20–$50", estimatedTime:"2–3 hrs", tags:["budget","outdoor","adventure","active","daytime","kid-friendly"], venueRequired: true },
  { id:"adv-06", category:"adventure", emoji:"🎿", title:"Ski or Snowboard Day", description:"Plan a mountain day — ski, snowboard, or snowshoe. Warm up with hot chocolate. Race to the bottom on the last run.", estimatedCost:"$60–$150", estimatedTime:"6+ hrs", tags:["moderate","outdoor","adventure","active","daytime","romantic"], venueRequired: true },
  { id:"adv-07", category:"adventure", emoji:"🏋️", title:"Obstacle Course or Mud Run", description:"Sign up for a 5K obstacle run together. Training together beforehand is also a date. Finishing together is even better.", estimatedCost:"$30–$80", estimatedTime:"3–5 hrs", tags:["budget","outdoor","adventure","active","daytime"] },
  { id:"adv-08", category:"adventure", emoji:"🚁", title:"Helicopter or Scenic Plane Tour", description:"Find a short scenic tour — many airports and helipads offer 20-minute flights. Worth every dollar for the memory.", estimatedCost:"$100–$300", estimatedTime:"1.5 hrs", tags:["luxury","outdoor","adventure","romantic","daytime"] },
  { id:"adv-09", category:"adventure", emoji:"🛶", title:"White Water Rafting", description:"Find a guided beginner rafting trip. Minimum adrenaline, maximum fun. Everyone gets soaked — that's the point.", estimatedCost:"$40–$80", estimatedTime:"3 hrs", tags:["moderate","outdoor","adventure","active","daytime","kid-friendly"], venueRequired: true },
  { id:"adv-10", category:"adventure", emoji:"🛤️", title:"Road Trip (No Destination)", description:"Get in the car Friday night with a rough direction and drive. Stop wherever looks interesting. Return when you feel like it.", estimatedCost:"$50–$150", estimatedTime:"weekend", tags:["budget","outdoor","adventure","romantic","relaxing","faith"] },
  { id:"adv-11", category:"adventure", emoji:"🪂", title:"Tandem Skydiving", description:"Book together. Go through ground school together. Jump attached to an instructor. The drive home is one of the best conversations you'll ever have.", estimatedCost:"$150–$250", estimatedTime:"3 hrs", tags:["luxury","outdoor","adventure","daytime"] },
  { id:"adv-12", category:"adventure", emoji:"🏄", title:"Surf Lesson", description:"Find a beach with a surf school. Beginner lessons are incredibly fun even if you never stand up.", estimatedCost:"$50–$100", estimatedTime:"2 hrs", tags:["moderate","outdoor","adventure","active","daytime","kid-friendly"], venueRequired: true },
  { id:"adv-13", category:"adventure", emoji:"🚣", title:"River Float", description:"Rent tubes and float a calm river for a few hours. Bring a cooler, waterproof speaker, and sunscreen.", estimatedCost:"$15–$40", estimatedTime:"3–5 hrs", tags:["budget","outdoor","adventure","relaxing","daytime","kid-friendly"], venueRequired: true },
  { id:"adv-14", category:"adventure", emoji:"🌋", title:"Explore a New Town", description:"Pick a town within 2 hours you've never visited. Spend 4 hours there with no agenda — just walk around and discover.", estimatedCost:"$20–$60", estimatedTime:"6+ hrs", tags:["budget","outdoor","adventure","relaxing","daytime","romantic"] },
  { id:"adv-15", category:"adventure", emoji:"🦅", title:"Zip Line Adventure", description:"Find a zip line course. Multiple lines, treetop platforms, probably some screaming. Great for trust and adrenaline.", estimatedCost:"$40–$100", estimatedTime:"2 hrs", tags:["moderate","outdoor","adventure","active","daytime","kid-friendly"] },
  { id:"adv-16", category:"adventure", emoji:"🏍️", title:"ATV or OHV Ride", description:"Find a rental company with guided trails. Off-roading together through terrain you've never seen is genuinely electric.", estimatedCost:"$60–$120", estimatedTime:"2–3 hrs", tags:["moderate","outdoor","adventure","active","daytime"] },

  // ── ENTERTAINMENT ───────────────────────────────────────────────────────────
  { id:"ent-01", category:"entertainment", emoji:"🎸", title:"Live Music Night", description:"Find a local band or touring artist at a venue. Standing room shows in smaller venues hit differently than arenas.", estimatedCost:"$15–$80", estimatedTime:"3 hrs", tags:["budget","indoor","active","nighttime","romantic","last-minute"] },
  { id:"ent-02", category:"entertainment", emoji:"😂", title:"Comedy Club", description:"Book tickets to a stand-up show. Get seats close enough to be in range of crowd work. Arrive early for better seating.", estimatedCost:"$25–$60", estimatedTime:"2 hrs", tags:["budget","indoor","nighttime","last-minute","romantic"] },
  { id:"ent-03", category:"entertainment", emoji:"🎭", title:"Live Theater or Musical", description:"Buy tickets to something you haven't seen — a play, a musical, an improv show. Get dressed up. It changes how the night feels.", estimatedCost:"$20–$100", estimatedTime:"2.5 hrs", tags:["moderate","indoor","nighttime","romantic","relaxing"] },
  { id:"ent-04", category:"entertainment", emoji:"🖼️", title:"Art Gallery Opening", description:"Find a gallery opening night in your area. Free wine, interesting art, fascinating people watching.", estimatedCost:"$0–$20", estimatedTime:"1.5 hrs", tags:["free","indoor","nighttime","romantic","creative","last-minute"] },
  { id:"ent-05", category:"entertainment", emoji:"🏛️", title:"Museum Deep Dive", description:"Pick a museum you've never been to and go slowly. Budget at least 2 hours. Find the strangest or most obscure exhibit.", estimatedCost:"$5–$30", estimatedTime:"2–3 hrs", tags:["budget","indoor","daytime","relaxing","creative","faith","kid-friendly"] },
  { id:"ent-06", category:"entertainment", emoji:"🎻", title:"Symphony or Orchestra Night", description:"Dress up. Go to the symphony. Sit in the balcony if you can. Classical music in a real concert hall is a genuinely moving experience.", estimatedCost:"$30–$100", estimatedTime:"2.5 hrs", tags:["moderate","indoor","nighttime","romantic","relaxing"] },
  { id:"ent-07", category:"entertainment", emoji:"🎤", title:"Open Mic Night", description:"Find a coffee shop or bar with an open mic. Order drinks, listen to everything from good to rough. Maybe sign up yourself.", estimatedCost:"$5–$20", estimatedTime:"2 hrs", tags:["budget","indoor","nighttime","last-minute","creative","relaxing"] },
  { id:"ent-08", category:"entertainment", emoji:"🎪", title:"Local Festival or Fair", description:"Find a local fair, festival, or cultural event. Walk around, eat something you'd never normally eat, win a stuffed animal.", estimatedCost:"$10–$40", estimatedTime:"3 hrs", tags:["budget","outdoor","active","daytime","kid-friendly","last-minute"] },
  { id:"ent-09", category:"entertainment", emoji:"🎨", title:"Street Art Tour", description:"Find a neighborhood known for murals and public art. Research a few key pieces beforehand but leave room for discoveries.", estimatedCost:"$0", estimatedTime:"1.5–2 hrs", tags:["free","outdoor","creative","daytime","last-minute","active"] },
  { id:"ent-10", category:"entertainment", emoji:"🪄", title:"Magic Show or Mentalist", description:"Book tickets to a close-up magic show or mentalist performance. Sit in the front if you can. See if you can catch the trick.", estimatedCost:"$20–$60", estimatedTime:"1.5 hrs", tags:["budget","indoor","nighttime","romantic","last-minute"] },
  { id:"ent-11", category:"entertainment", emoji:"🎬", title:"Film Festival or Indie Cinema", description:"Find your city's indie or arthouse theater and watch something that isn't playing at the multiplex.", estimatedCost:"$10–$25", estimatedTime:"2.5 hrs", tags:["budget","indoor","nighttime","relaxing","creative","romantic"] },
  { id:"ent-12", category:"entertainment", emoji:"🏟️", title:"Sporting Event", description:"Pick a sport — hockey, baseball, soccer, even roller derby. Sit in the cheap seats. Get a hot dog.", estimatedCost:"$20–$80", estimatedTime:"3 hrs", tags:["budget","indoor","active","nighttime","kid-friendly","last-minute"] },
  { id:"ent-13", category:"entertainment", emoji:"🎶", title:"Jazz Club", description:"Find a proper jazz club with live music and cocktails. Arrive before the set starts. No conversation during the music.", estimatedCost:"$20–$50", estimatedTime:"2.5 hrs", tags:["moderate","indoor","nighttime","romantic","relaxing"] },
  { id:"ent-14", category:"entertainment", emoji:"📜", title:"Improv or Sketch Comedy Show", description:"See a local improv team. It's cheaper than stand-up, often funnier, and feels more alive because anything can happen.", estimatedCost:"$10–$30", estimatedTime:"1.5 hrs", tags:["budget","indoor","nighttime","last-minute","active"] },
  { id:"ent-15", category:"entertainment", emoji:"🌃", title:"Ghost Tour or History Walk", description:"Find a guided walking tour of historic or supposedly haunted spots in your city. Spooky storytelling + walking = underrated date.", estimatedCost:"$15–$30", estimatedTime:"1.5–2 hrs", tags:["budget","outdoor","nighttime","active","adventure","last-minute"] },
  { id:"ent-16", category:"entertainment", emoji:"🎠", title:"Carnival or Amusement Park", description:"Go with $30 of ride tickets and unlimited corndogs. Prioritize the oldest ride there — always the most interesting.", estimatedCost:"$20–$50", estimatedTime:"3+ hrs", tags:["budget","outdoor","active","daytime","kid-friendly"] },

  // ── FAITH ───────────────────────────────────────────────────────────────────
  { id:"fai-01", category:"faith", emoji:"📖", title:"Bible Study Date", description:"Pick one chapter or a devotional book. Make coffee, sit together, read it separately, then discuss what stood out to each of you.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","indoor","faith","relaxing","last-minute","romantic"], modeCategories:["night-in"] },
  { id:"fai-02", category:"faith", emoji:"🚶", title:"Prayer Walk", description:"Walk through your neighborhood or a park together and pray out loud as you go — for your home, your neighborhood, your future.", estimatedCost:"$0", estimatedTime:"1 hr", tags:["free","outdoor","faith","active","daytime","romantic"] },
  { id:"fai-03", category:"faith", emoji:"🤝", title:"Volunteer Together", description:"Sign up for a one-time volunteer shift at a food bank, shelter, or church event. Serving together deepens connection faster than most dates.", estimatedCost:"$0", estimatedTime:"3 hrs", tags:["free","indoor","faith","active","daytime","kid-friendly"] },
  { id:"fai-04", category:"faith", emoji:"⛪", title:"Visit a Historic Church or Cathedral", description:"Find the oldest or most architecturally significant church in your area. Sit in the pews quietly for 10 minutes. Notice what you feel.", estimatedCost:"$0–$5", estimatedTime:"1.5 hrs", tags:["free","indoor","faith","relaxing","daytime","romantic"] },
  { id:"fai-05", category:"faith", emoji:"🎵", title:"Worship Night or Christian Concert", description:"Find a local worship night, Christian concert, or church music event. Attend together and talk about the songs afterward.", estimatedCost:"$0–$30", estimatedTime:"2 hrs", tags:["budget","indoor","faith","nighttime","romantic"] },
  { id:"fai-06", category:"faith", emoji:"🍽️", title:"Cook for Someone in Need", description:"Make a full meal together and deliver it to someone — an elderly neighbor, a family going through a hard time, a shelter.", estimatedCost:"$20–$40", estimatedTime:"3 hrs", tags:["budget","indoor","faith","active","daytime","food","creative"], modeCategories:["night-out","night-in"] },
  { id:"fai-07", category:"faith", emoji:"📔", title:"Devotional Night", description:"Pick a couples devotional or faith-based book. Make it a regular night — candles, no phones, and a chapter per session.", estimatedCost:"$10–$20", estimatedTime:"1 hr", tags:["budget","indoor","faith","romantic","relaxing","last-minute"], modeCategories:["night-in"] },
  { id:"fai-08", category:"faith", emoji:"🌄", title:"Early Morning Prayer at a Beautiful Spot", description:"Wake up early, drive to somewhere beautiful — a viewpoint, a park, the water. Pray together as the sun rises.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","outdoor","faith","romantic","daytime","relaxing"] },
  { id:"fai-09", category:"faith", emoji:"💑", title:"Attend a Couples Retreat", description:"Look for a weekend faith-based couples retreat. Two days of teaching, connection, and unplugging. Often the most impactful date of the year.", estimatedCost:"$100–$400", estimatedTime:"weekend", tags:["moderate","indoor","faith","romantic","relaxing","adventure"] },
  { id:"fai-10", category:"faith", emoji:"✍️", title:"Write Your Testimonies Together", description:"Each write out your personal faith story. Share them. Ask questions. You'll learn things about each other you didn't know.", estimatedCost:"$0", estimatedTime:"2 hrs", tags:["free","indoor","faith","romantic","relaxing","creative","last-minute"], modeCategories:["night-in"] },
  { id:"fai-11", category:"faith", emoji:"🌿", title:"Fast and Pray Together", description:"Set aside a day or morning to fast together. Pray at the start, journal throughout, break the fast with a nice dinner you cooked.", estimatedCost:"$15–$30", estimatedTime:"half day", tags:["budget","indoor","faith","romantic","relaxing"], modeCategories:["night-in"] },
  { id:"fai-12", category:"faith", emoji:"🌍", title:"Learn About a Missionary", description:"Read about or watch a documentary on a modern missionary. Discuss what you found challenging, inspiring, or convicting.", estimatedCost:"$0", estimatedTime:"2 hrs", tags:["free","indoor","faith","creative","relaxing","last-minute"], modeCategories:["night-in"] },
  { id:"fai-13", category:"faith", emoji:"🕊️", title:"Communion at Home", description:"Take communion together at home — read scripture, take elements, pray together. Simple, intimate, sacred.", estimatedCost:"$0–$5", estimatedTime:"45 min", tags:["free","indoor","faith","romantic","relaxing","last-minute"], modeCategories:["night-in"] },
  { id:"fai-14", category:"faith", emoji:"🤲", title:"Pray Over Your Future Together", description:"Sit together and take turns praying out loud for your future — kids, home, work, health, relationship. No editing. Just honesty.", estimatedCost:"$0", estimatedTime:"45 min", tags:["free","indoor","faith","romantic","relaxing","last-minute"], modeCategories:["night-in"] },
  { id:"fai-15", category:"faith", emoji:"⭐", title:"Memorize Scripture Together", description:"Pick a passage — one verse or a whole chapter. Write it, memorize it together over one evening. Quiz each other.", estimatedCost:"$0", estimatedTime:"1 hr", tags:["free","indoor","faith","active","last-minute","relaxing"], modeCategories:["night-in"] },

  // ── BUDGET / FREE ────────────────────────────────────────────────────────────
  { id:"bud-01", category:"budget", emoji:"📚", title:"Library Date", description:"Each pick two books for the other to read (browsing together is part of it). Get library cards if you don't have them. Sit and read together for 30 min.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","indoor","relaxing","daytime","last-minute","creative"] },
  { id:"bud-02", category:"budget", emoji:"🎭", title:"Free Museum Day", description:"Many museums offer free admission one day a month. Look it up. Go slowly — don't try to see everything.", estimatedCost:"$0–$5", estimatedTime:"2 hrs", tags:["free","indoor","relaxing","daytime","creative","kid-friendly"] },
  { id:"bud-03", category:"budget", emoji:"🌆", title:"New Neighborhood Walk", description:"Pick a neighborhood in your city neither of you has explored. Walk for an hour with no agenda. Find somewhere interesting to sit.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","outdoor","active","daytime","adventure","last-minute","creative"] },
  { id:"bud-04", category:"budget", emoji:"🌇", title:"Best Free Sunset in Your City", description:"Research the best viewpoints in your area. Drive to the top one before sunset. Bring snacks. Be there early.", estimatedCost:"$0–$10", estimatedTime:"1.5 hrs", tags:["free","outdoor","romantic","relaxing","daytime","last-minute","faith"] },
  { id:"bud-05", category:"budget", emoji:"🧺", title:"Park Picnic", description:"Pack a real spread — not just sandwiches. Blanket, real plates, fruit, something sweet. Find a good spot and stay a while.", estimatedCost:"$10–$20", estimatedTime:"2 hrs", tags:["budget","outdoor","romantic","relaxing","daytime","kid-friendly","last-minute","food"] },
  { id:"bud-06", category:"budget", emoji:"🛍️", title:"Window Shopping Dream Date", description:"Walk through stores you'd never actually buy from — high-end furniture, galleries, jewelers. Plan your imaginary purchase. Talk about why.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","indoor","relaxing","daytime","last-minute","creative"] },
  { id:"bud-07", category:"budget", emoji:"☀️", title:"Morning Coffee Spot Discovery", description:"Find a new independent coffee shop neither of you has been to. Order something you wouldn't normally get. Sit for 90 minutes.", estimatedCost:"$5–$15", estimatedTime:"1.5 hrs", tags:["budget","indoor","relaxing","daytime","last-minute","food"] },
  { id:"bud-08", category:"budget", emoji:"🌉", title:"Bridge or Waterfront Walk", description:"Find the most scenic public walk in your city — a bridge, a dam overlook, a harbor. Walk it slow. No destination required.", estimatedCost:"$0", estimatedTime:"1 hr", tags:["free","outdoor","relaxing","daytime","romantic","last-minute","kid-friendly"] },
  { id:"bud-09", category:"budget", emoji:"🌧️", title:"Play in the Rain", description:"Check the weather forecast and pick a rainy day. Dress for it. Go for a walk anyway. There's something freeing about being wet on purpose.", estimatedCost:"$0", estimatedTime:"1 hr", tags:["free","outdoor","active","adventure","last-minute","romantic"] },
  { id:"bud-10", category:"budget", emoji:"🌲", title:"Free State Park Hike", description:"Many state parks have no-fee access. Find one nearby and spend 2 hours on a trail neither of you has done.", estimatedCost:"$0–$10", estimatedTime:"2–3 hrs", tags:["free","outdoor","active","daytime","adventure","kid-friendly","faith"] },
  { id:"bud-11", category:"budget", emoji:"🚌", title:"Blind Bus Ride", description:"Get on a bus line you've never taken and ride it to the end. Explore whatever neighborhood you land in for 30 minutes, then ride back.", estimatedCost:"$2–$6", estimatedTime:"2 hrs", tags:["budget","outdoor","active","adventure","daytime","last-minute","creative"] },
  { id:"bud-12", category:"budget", emoji:"🎁", title:"Dollar Store Date", description:"Give yourselves $5 each in a dollar store and buy the best gift you can for the other person. Wrap them in whatever you find.", estimatedCost:"$10", estimatedTime:"1 hr", tags:["budget","indoor","creative","active","last-minute","kid-friendly"], modeCategories:["night-out","night-in"] },
  { id:"bud-13", category:"budget", emoji:"📸", title:"Disposable Camera Date", description:"Buy a disposable camera (one each or share one). Take it everywhere for a week. Get it developed together. The anticipation is the date.", estimatedCost:"$15–$25", estimatedTime:"1 week + 1 hr develop", tags:["budget","outdoor","creative","romantic","adventure"], modeCategories:["night-out","night-in"] },
  { id:"bud-14", category:"budget", emoji:"🎵", title:"Free Outdoor Concert", description:"Search for free outdoor concerts, movies in the park, or bandshell performances in your area. Bring a blanket and snacks.", estimatedCost:"$0–$10", estimatedTime:"2 hrs", tags:["free","outdoor","relaxing","nighttime","romantic","kid-friendly","last-minute"] },
  { id:"bud-15", category:"budget", emoji:"✍️", title:"Write Your Love Story", description:"Sit together and write out how you met, your first date, what you noticed first. Read it to each other. Frame it someday.", estimatedCost:"$0", estimatedTime:"1.5 hrs", tags:["free","indoor","romantic","creative","relaxing","last-minute","faith"], modeCategories:["night-in"] },
  { id:"bud-16", category:"budget", emoji:"🎧", title:"Podcast + Drive", description:"Pick a podcast episode neither of you has heard, get in the car, and drive nowhere in particular while you listen and react.", estimatedCost:"$5–$15", estimatedTime:"1.5 hrs", tags:["budget","outdoor","relaxing","nighttime","adventure","last-minute"] },
  { id:"bud-17", category:"budget", emoji:"🌙", title:"Night Drive to Nowhere", description:"Fill the tank. Pick a direction. Drive until you feel like turning around. Talk the whole way.", estimatedCost:"$10–$20", estimatedTime:"2 hrs", tags:["budget","outdoor","relaxing","nighttime","romantic","last-minute","faith"] },
  { id:"bud-18", category:"budget", emoji:"🎪", title:"Yard Games Afternoon", description:"Cornhole, spikeball, lawn darts, bocce — whatever you have. Invite another couple or just play each other. Grill something simple.", estimatedCost:"$0–$20", estimatedTime:"2 hrs", tags:["free","outdoor","active","daytime","kid-friendly","last-minute"] },
  { id:"bud-19", category:"budget", emoji:"🦆", title:"Feed the Ducks & Talk", description:"Bring old bread or duck pellets to a pond or park lake. Walk slowly. Talk about whatever. Sometimes the simplest dates are the most connecting.", estimatedCost:"$0–$5", estimatedTime:"1 hr", tags:["free","outdoor","relaxing","daytime","kid-friendly","last-minute","romantic"] },
  { id:"bud-20", category:"budget", emoji:"🏡", title:"Christmas Lights Drive", description:"Drive through neighborhoods known for holiday light displays. Get hot drinks beforehand. Rate houses out of 10 as you drive.", estimatedCost:"$0–$10", estimatedTime:"1.5 hrs", tags:["free","outdoor","relaxing","nighttime","romantic","kid-friendly","last-minute"] },
  // Hybrid: pick something up then bring it home
  { id:"bud-21", category:"budget", emoji:"🧋", title:"Ice Cream Run + Movie Night", description:"Walk or drive to your favorite local ice cream spot. Get two different flavors, share them on the walk back. Come home and start a movie you've been saving.", estimatedCost:"$10–$20", estimatedTime:"2.5 hrs", tags:["budget","outdoor","relaxing","nighttime","romantic","last-minute","food"], modeCategories:["night-out","night-in"] },
];

// ── Mode category inference ────────────────────────────────────────────────────
// Returns the date modes this idea belongs to.
// - home category → always ["night-in"]
// - explicit modeCategories field → use that
// - everything else → defaults to ["night-out"]
export function getModeCategories(idea: DateIdeaTemplate): DateMode[] {
  if (idea.category === "home") return ["night-in"];
  if (idea.modeCategories)      return idea.modeCategories;
  return ["night-out"];
}

// ── Strict mode pool ──────────────────────────────────────────────────────────
// Returns all ideas that belong to the given mode. Unlike getIdeasForCategory,
// this NEVER falls back past the mode boundary — Night In ideas are always
// stay-home; Night Out ideas always require leaving home.
export function getIdeasForMode(
  mode: DateMode,
  activeTags: FilterTag[],
  isFaith: boolean,
  opts?: {
    preferCategory?: WheelCategory;     // soft hint — used in weightedPick
    nightOutWithLocation?: boolean;     // suppress venueRequired ideas
  },
): DateIdeaTemplate[] {
  // Strict mode gate
  let pool = DATE_IDEAS_DB.filter(i => getModeCategories(i).includes(mode));

  // Night Out with real location: hide ideas that require a specific venue
  // (those surface only via buildLocationIdea in the wheel screen)
  if (opts?.nightOutWithLocation) {
    pool = pool.filter(i => !i.venueRequired);
  }

  // Budget OR-filter — idea must match at least one selected tier
  const selectedBudgets = activeTags.filter(t => (BUDGET_TAGS as readonly string[]).includes(t));
  if (selectedBudgets.length > 0) {
    const budgetFiltered = pool.filter(i => selectedBudgets.some(b => i.tags.includes(b as FilterTag)));
    if (budgetFiltered.length > 0) pool = budgetFiltered;
  }

  // Mood (vibe) OR-filter — idea must match at least one selected mood
  const selectedVibes = activeTags.filter(t => (VIBE_FILTER_TAGS as readonly string[]).includes(t));
  if (selectedVibes.length > 0) {
    const vibeFiltered = pool.filter(i => selectedVibes.some(v => i.tags.includes(v as FilterTag)));
    if (vibeFiltered.length > 0) pool = vibeFiltered;
  }

  // Hard AND-filter: faith and kid-friendly
  const hardTags = activeTags.filter(t => HARD_FILTER_TAGS.includes(t));
  const filtered = pool.filter(idea => {
    if (idea.category === "faith" && !isFaith && !hardTags.includes("faith")) return false;
    return hardTags.every(tag => idea.tags.includes(tag));
  });

  return filtered.length > 0 ? filtered : pool;
}

// Union across multiple concrete modes (e.g. Night In + Night Out both
// selected) — de-duplicated, each mode's own strict pool combined via OR.
export function getIdeasForModes(
  modes: DateMode[],
  activeTags: FilterTag[],
  isFaith: boolean,
  opts?: { nightOutWithLocation?: boolean },
): DateIdeaTemplate[] {
  const seen = new Set<string>();
  const union: DateIdeaTemplate[] = [];
  for (const mode of modes) {
    const pool = getIdeasForMode(mode, activeTags, isFaith, {
      nightOutWithLocation: mode === "night-out" ? opts?.nightOutWithLocation : undefined,
    });
    for (const idea of pool) {
      if (!seen.has(idea.id)) { seen.add(idea.id); union.push(idea); }
    }
  }
  return union;
}

// Strict (non-fallback) filter — used only to answer "does anything match
// these filters at all?" when the user taps Apply. Unlike getIdeasForMode /
// getIdeasForCategory, this never silently widens back to the full pool when
// a filter would zero it out — it's meant to genuinely return empty so the
// screen can show "No date ideas match these filters."
export function getStrictMatchingIdeas(
  concreteModes: DateMode[], // empty = no mode restriction (Anything selected, or nothing selected)
  moodTags:      FilterTag[],
  budgetTags:    FilterTag[],
  isFaith:       boolean,
): DateIdeaTemplate[] {
  let pool = concreteModes.length > 0
    ? DATE_IDEAS_DB.filter(i => getModeCategories(i).some(m => concreteModes.includes(m)))
    : DATE_IDEAS_DB;

  if (budgetTags.length > 0) {
    pool = pool.filter(i => budgetTags.some(b => i.tags.includes(b)));
  }
  if (moodTags.length > 0) {
    pool = pool.filter(i => moodTags.some(v => i.tags.includes(v)));
  }

  return pool.filter(idea => idea.category !== "faith" || isFaith);
}

// ── Tag classification ─────────────────────────────────────────────────────────
// Budget tags use OR-logic (handled separately in getIdeasForCategory).
export const HARD_FILTER_TAGS: FilterTag[] = ["faith", "kid-friendly"];
export const VIBE_FILTER_TAGS: FilterTag[] = [
  "romantic", "active", "relaxing", "adventure", "creative",
];
export const BUDGET_TAGS: FilterTag[] = ["free", "budget", "moderate", "luxury"];
export const TIME_TAGS:   FilterTag[] = ["daytime", "nighttime"];

// ── Helper functions ──────────────────────────────────────────────────────────

export function getIdeasForCategory(
  category: WheelCategory,
  activeTags: FilterTag[],
  isFaith: boolean,
  opts?: {
    nightOutWithLocation?: boolean;
    // Only surface ideas whose modeCategories includes this mode.
    // Undefined = no mode filter (Anything / Surprise mode).
    modeFilter?: DateMode;
  },
): DateIdeaTemplate[] {
  // Venue-required ideas are hidden in Night Out mode when real location data
  // is available — they can only surface via buildLocationIdea().
  let pool = opts?.nightOutWithLocation
    ? DATE_IDEAS_DB.filter(i => i.category === category && !i.venueRequired)
    : DATE_IDEAS_DB.filter(i => i.category === category);

  // Mode filter: Night Out → must tag "night-out", Night In → must tag "night-in"
  if (opts?.modeFilter) {
    const mode         = opts.modeFilter;
    const modeFiltered = pool.filter(i => getModeCategories(i).includes(mode));
    if (modeFiltered.length > 0) pool = modeFiltered;
  }

  // Budget OR-filter: idea must match at least one of the selected budget tiers.
  // No budgets selected = no restriction.
  const selectedBudgets = activeTags.filter(t => (BUDGET_TAGS as readonly string[]).includes(t));
  if (selectedBudgets.length > 0) {
    const budgetFiltered = pool.filter(i =>
      selectedBudgets.some(b => i.tags.includes(b as FilterTag)),
    );
    if (budgetFiltered.length > 0) pool = budgetFiltered;
  }

  // Mood (vibe) OR-filter: idea must match at least one selected mood.
  // No moods selected = no restriction.
  const selectedVibes = activeTags.filter(t => (VIBE_FILTER_TAGS as readonly string[]).includes(t));
  if (selectedVibes.length > 0) {
    const vibeFiltered = pool.filter(i => selectedVibes.some(v => i.tags.includes(v as FilterTag)));
    if (vibeFiltered.length > 0) pool = vibeFiltered;
  }

  // Hard AND-filter: faith and kid-friendly only
  const hardTags = activeTags.filter(t => HARD_FILTER_TAGS.includes(t));
  const filtered = pool.filter(idea => {
    if (idea.category === "faith" && !isFaith && !hardTags.includes("faith")) return false;
    return hardTags.every(tag => idea.tags.includes(tag));
  });

  return filtered.length > 0 ? filtered : pool;
}

export function weightedPick(
  ideas: DateIdeaTemplate[],
  history: Record<string, number>,
  vibeTags: FilterTag[] = [],
  preferCategory?: WheelCategory,
): DateIdeaTemplate {
  if (ideas.length === 0) return DATE_IDEAS_DB[Math.floor(Math.random() * DATE_IDEAS_DB.length)];

  const now      = Date.now();
  const RECENT   = 21 * 24 * 60 * 60 * 1000;
  const MODERATE = 60 * 24 * 60 * 60 * 1000;
  const VIBE_BOOST     = 2.5;
  const CATEGORY_BOOST = 1.8; // soft boost when wheel segment matches the idea's category

  const scored = ideas.map(idea => {
    const seen = history[idea.id];
    let weight = 1.0;
    if (seen) {
      const age = now - seen;
      weight = age < RECENT ? 0.05 : age < MODERATE ? 0.4 : 0.8;
    }
    if (vibeTags.length > 0) {
      const matches = vibeTags.filter(t => idea.tags.includes(t)).length;
      if (matches > 0) weight *= (1 + matches * VIBE_BOOST);
    }
    if (preferCategory && idea.category === preferCategory) weight *= CATEGORY_BOOST;
    return { idea, weight };
  });

  const total = scored.reduce((s, x) => s + x.weight, 0);
  let rand = Math.random() * total;
  for (const s of scored) {
    rand -= s.weight;
    if (rand <= 0) return s.idea;
  }
  return scored[scored.length - 1].idea;
}

// ── Mood options ───────────────────────────────────────────────────────────────
// Each mood maps to one or more FilterTags used for recommendation weighting
// and match-score reasoning.
export type MoodOption = {
  id:    string;
  label: string;
  emoji: string;
  tags:  FilterTag[];
  desc:  string;
};

export const MOOD_OPTIONS: MoodOption[] = [
  { id: "romantic",  label: "Romantic",    emoji: "❤️",  tags: ["romantic"],           desc: "Intimate & heartfelt"   },
  { id: "fun",       label: "Fun",         emoji: "😂",  tags: ["active"],             desc: "Playful & lighthearted" },
  { id: "relaxing",  label: "Relaxing",    emoji: "😌",  tags: ["relaxing"],           desc: "Cozy & low key"         },
  { id: "adventure", label: "Adventurous", emoji: "🌎",  tags: ["adventure"],          desc: "Try something new"      },
  { id: "active",    label: "Active",      emoji: "💪",  tags: ["active", "outdoor"],  desc: "Get moving together"    },
  { id: "creative",  label: "Creative",    emoji: "🎨",  tags: ["creative"],           desc: "Make something"         },
  { id: "food",      label: "Food",        emoji: "🍽️",  tags: ["food"],               desc: "All about the food"     },
  { id: "faith",     label: "Faith",       emoji: "🙏",  tags: ["faith"],              desc: "Spiritually connected"  },
  { id: "outdoor",   label: "Outdoor",     emoji: "🌿",  tags: ["outdoor"],            desc: "Fresh air & nature"     },
];

// ── Match score ────────────────────────────────────────────────────────────────
// Returns how well the idea aligns with the user's current preferences.
// Score is in the 75–100 range so all recommendations feel premium.
export function calculateMatchScore(
  idea: DateIdeaTemplate,
  activeMoodIds: string[],
  activeTags: FilterTag[],
  history: Record<string, number>,
): { pct: number; stars: number; reasons: string[] } {
  let score = 75; // base: mode always matches + ideas are curated quality
  const reasons: string[] = [];

  // Mood alignment: +12 if any selected mood matches, +6 if none selected (neutral)
  const moods   = MOOD_OPTIONS.filter(m => activeMoodIds.includes(m.id));
  const matched = moods.filter(m => m.tags.some(t => idea.tags.includes(t)));
  if (moods.length > 0) {
    if (matched.length > 0) {
      score += 12;
      reasons.push(`Matches your ${matched.map(m => m.label.toLowerCase()).join(" + ")} mood`);
    }
  } else {
    score += 6;
  }

  // Budget fit: +8 if selected and matches, +4 if no filter (neutral)
  const selectedBudgets = activeTags.filter(t => (BUDGET_TAGS as readonly string[]).includes(t));
  if (selectedBudgets.length > 0) {
    if (selectedBudgets.some(b => idea.tags.includes(b as FilterTag))) {
      score += 8;
      const label = selectedBudgets.includes("free") ? "free"
        : selectedBudgets.includes("budget") ? "$"
        : selectedBudgets.includes("moderate") ? "$$" : "$$$";
      reasons.push(`Fits your ${label} budget`);
    }
  } else {
    score += 4;
  }

  // Time of day: +5 if selected and matches, +2 if no filter (neutral)
  const selectedTimes = activeTags.filter(t => (TIME_TAGS as readonly string[]).includes(t));
  if (selectedTimes.length > 0) {
    if (selectedTimes.some(t => idea.tags.includes(t as FilterTag))) {
      score += 5;
      const timeLabel = selectedTimes.includes("daytime") ? "daytime" : "evening";
      reasons.push(`Perfect for a ${timeLabel} date`);
    }
  } else {
    score += 2;
  }

  // Freshness: bonus for ideas the couple hasn't done recently
  const seen = history[idea.id];
  if (!seen) {
    score += 10;
    reasons.push("Something new for you two");
  } else {
    const age = Date.now() - seen;
    if (age > 60 * 24 * 60 * 60 * 1000)     score += 7; // > 60 days
    else if (age > 21 * 24 * 60 * 60 * 1000) score += 4; // > 21 days
    // else seen within 21 days: no bonus
  }

  const pct   = Math.min(100, score);
  const stars = pct >= 95 ? 5 : pct >= 87 ? 4 : 3;
  return { pct, stars, reasons };
}

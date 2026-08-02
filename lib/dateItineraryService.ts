import AsyncStorage from "@react-native-async-storage/async-storage";
import { askClaude } from "./anthropicClient";
import { auth, authReady } from "./firebase";
import {
  PlaceResult, PlaceCategory, EventResult,
  estimateDriveMinutes, budgetToMaxPriceLevel, budgetTagsToMaxPriceLevel,
} from "./locationService";

export const ITINERARY_KEY    = "usplus_current_itinerary";
export const PENDING_ANCHOR_KEY = "usplus_pending_anchor";

const MODEL = "claude-sonnet-4-6";

// ── Types ──────────────────────────────────────────────────────────────────────

export type StopType =
  | "departure" | "dinner" | "activity" | "dessert" | "scenic"
  | "cook" | "home-activity" | "ending";

export type SuggestedVenue = {
  name:         string;
  address?:     string;
  distance:     string;
  rating?:      number;
  reason:       string;
  best?:        boolean;
};

export type ItineraryStop = {
  id:                string;
  time:              string;
  type:              StopType;
  emoji:             string;
  title:             string;
  venue?:            string;
  description?:      string;
  address?:          string;
  phone?:            string;
  website?:          string;
  reservationUrl?:   string;
  duration?:         string;
  priceEstimate?:    number;
  priceLabel?:       string;
  rating?:           number;
  openingHoursText?: string;
  bestDish?:         string;
  parking?:          string;
  driveMinutes?:     number;
  lat?:              number;
  lon?:              number;
  suggestedVenues?:  SuggestedVenue[];
};

export type DateItinerary = {
  id:                string;
  dateTitle:         string;
  dateType:          "night-out" | "night-in" | "surprise";
  city:              string;
  estimatedBudget:   string;
  totalTime:         string;
  drivingTime?:      string;
  romanticScore:     number;
  weatherSummary?:   string;
  gradientColors:    [string, string];
  timeline:          ItineraryStop[];
  whatToWear:        string;
  whatToBring:       string[];
  budgetBreakdown:   { label: string; cost: number }[];
  rainPlan?:         string | null;
  backupPlan?:       string;
  memoryMoment:      string;
  endOfNight: {
    conversationQuestion: string;
    prayer?:              string;
    challenge?:           string;
    photoReminder:        string;
  };
  generatedAt:    string;
  nearbyPlaces?:  PlaceResult[];
  anchorTitle?:   string;
  // True when this is the local guaranteed fallback (generation timed out/failed).
  // The screen shows a small, non-technical "backup itinerary" note; never an error.
  usedFallback?:  boolean;
};

export type SelectedIdeaContext = {
  title:               string;
  category?:           string;
  description?:        string;
  locationName?:       string;
  address?:            string;
  phone?:              string;
  estimatedCost?:      string;
  estimatedTime?:      string;
  foodIdea?:           string;
  activity?:           string;
  conversationPrompt?: string;
  comboLocationName?:  string;
  comboDistance?:      string;
  comboCost?:          string;
  // Hybrid ideas start outside (venue) then continue at home — use night-out prompt
  isHybrid?:           boolean;
};

export type GenerateParams = {
  dateType:           "night-out" | "night-in" | "surprise";
  city:               string;
  category:           string;
  tags:               string[];
  faithPreference?:   string;
  budgetPreferences?: string[];
  selectedIdea?:      SelectedIdeaContext;
  nearbyPlaces?:      PlaceResult[];
  nearbyEvents?:      EventResult[];
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function extractJson(text: string): string {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fence) return fence[1].trim();
  const first = text.indexOf("{");
  const last  = text.lastIndexOf("}");
  if (first !== -1 && last !== -1) return text.slice(first, last + 1);
  return text.trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Reject if `p` doesn't settle within `ms`, so a single generation attempt can
// never hang the flow indefinitely (a Firebase call that stalls past the deadline
// is treated as a failed attempt → we move on / fall back).
export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

// Retries transient failures (network blips, rate limits, empty responses)
// with a short backoff — a single dropped request should never be the reason
// a couple sees "couldn't generate your plan."
async function callClaude(prompt: string, maxTokens = 2400, system?: string, attempts = 3): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const text = await askClaude({
        prompt,
        model: MODEL,
        maxTokens,
        system,
        timeoutMs: 25000,
      });
      if (!text.trim()) throw new Error("Empty Claude response");
      return text;
    } catch (err) {
      lastErr = err;
      console.warn(`[Itinerary] callClaude attempt ${attempt}/${attempts} failed:`, err instanceof Error ? err.message : err);
      if (attempt < attempts) await sleep(500 * attempt);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Claude call failed");
}

// ── Anchor → place category mapping ───────────────────────────────────────────
// Maps anchor activity title keywords to PlaceCategory values so we can filter
// nearbyPlaces and present real venue suggestions for the main stop.

const ANCHOR_CATEGORY_MAP: { keywords: string[]; categories: PlaceCategory[] }[] = [
  { keywords: ["karaoke"],                                         categories: ["karaoke"] },
  { keywords: ["bowling"],                                         categories: ["bowling"] },
  { keywords: ["mini golf", "minigolf", "mini-golf", "putt"],      categories: ["mini_golf"] },
  { keywords: ["escape room", "escape-room"],                      categories: ["escape_room"] },
  { keywords: ["climb", "bouldering", "rock climb"],               categories: ["climbing"] },
  { keywords: ["movie", "cinema", "film", "theater", "theatre"],   categories: ["cinema", "theatre"] },
  { keywords: ["museum"],                                          categories: ["museum"] },
  { keywords: ["gallery", "art gallery"],                          categories: ["art_gallery"] },
  { keywords: ["coffee", "cafe", "latte", "espresso"],             categories: ["cafe"] },
  { keywords: ["dessert", "ice cream", "donut", "donut", "bakery", "cupcake", "gelato"], categories: ["dessert"] },
  { keywords: ["skating", "ice rink", "roller skate"],             categories: ["skating"] },
  { keywords: ["trampoline", "jump"],                              categories: ["trampoline"] },
  { keywords: ["axe throw", "axe-throw", "hatchet"],               categories: ["axe_throwing"] },
  { keywords: ["park", "trail", "hike", "nature walk"],            categories: ["park"] },
  { keywords: ["live music", "concert", "band night"],                       categories: ["music_venue"] },
  { keywords: ["dance", "salsa", "tango", "ballroom"],                       categories: ["dance"] },
  { keywords: ["arcade", "game night", "gaming"],                            categories: ["arcade"] },
  { keywords: ["bar", "cocktail", "speakeasy", "wine bar"],                  categories: ["bar"] },
  { keywords: ["go kart", "go-kart", "kart"],                                categories: ["go_kart" as PlaceCategory] },
  { keywords: ["comedy", "stand-up", "improv"],                              categories: ["comedy" as PlaceCategory] },
  { keywords: ["brewery", "craft beer", "wine tasting", "winery", "taproom"],categories: ["brewery" as PlaceCategory] },
  { keywords: ["pizza", "taco", "sushi", "ramen", "burger", "brunch", "crawl", "dinner date", "restaurant"], categories: ["restaurant"] },
];

// ── Venue pre-selection helpers ────────────────────────────────────────────────

function preSelectVenue(
  places: PlaceResult[],
  categories: PlaceCategory[],
  usedNames: Set<string>,
  maxPriceLevel?: number,
): PlaceResult | null {
  return places
    .filter(p =>
      categories.includes(p.category) &&
      !usedNames.has(p.name.toLowerCase().trim()) &&
      (maxPriceLevel == null || p.priceLevel == null || p.priceLevel <= maxPriceLevel),
    )
    .sort((a, b) => {
      const openA = a.openNow === true ? 1 : 0;
      const openB = b.openNow === true ? 1 : 0;
      if (openA !== openB) return openB - openA;
      const rDiff = (b.rating ?? 3.5) - (a.rating ?? 3.5);
      if (Math.abs(rDiff) > 0.2) return rDiff;
      return a.distanceMi - b.distanceMi;
    })[0] ?? null;
}

function hoursDisplay(p: PlaceResult): string {
  if (p.openingHoursText) return p.openingHoursText;
  if (p.openNow === true)  return "Open now";
  if (p.openNow === false) return "Verify hours before going";
  return "";
}

// Returns a formatted venue block for the AI prompt.
// Returns null when no place exists — callers SKIP that stop rather than asking Claude to invent one.
function venueBlock(label: string, p: PlaceResult | null): string | null {
  if (!p) return null;
  const drive = estimateDriveMinutes(p.distanceMi);
  return [
    `${label}:`,
    `  name:     "${p.name}"`,
    `  address:  "${p.address ?? ""}"`,
    p.rating  ? `  rating:   ${p.rating.toFixed(1)}★` : "",
    `  drive:    ~${drive} min`,
    hoursDisplay(p) ? `  hours:    "${hoursDisplay(p)}"` : "",
    p.phone   ? `  phone:    "${p.phone}"` : "",
    p.website ? `  website:  "${p.website}"` : "",
    `  lat: ${p.lat.toFixed(6)}, lon: ${p.lon.toFixed(6)}`,
    `  priceLevel: ${p.priceLevel ?? "unknown"}`,
  ].filter(Boolean).join("\n");
}

// After Claude returns JSON, override venue fields with ground-truth data so
// Claude can never invent addresses, ratings, or hours.
function mergeVenueData(
  timeline: any[],
  stopId: string,
  place: PlaceResult,
): any[] {
  return timeline.map(s => {
    if (s.id !== stopId) return s;
    return {
      ...s,
      venue:            place.name,
      address:          place.address   ?? s.address,
      rating:           place.rating    ?? s.rating,
      driveMinutes:     estimateDriveMinutes(place.distanceMi),
      lat:              place.lat,
      lon:              place.lon,
      ...(place.phone            ? { phone:            place.phone }            : {}),
      ...(place.openingHoursText ? { openingHoursText: place.openingHoursText } : {}),
      ...(place.website          ? { website:          place.website }          : {}),
    };
  });
}

export function getAnchorPlaceCategories(title: string): PlaceCategory[] {
  const lower = title.toLowerCase();
  for (const { keywords, categories } of ANCHOR_CATEGORY_MAP) {
    if (keywords.some(kw => lower.includes(kw))) return categories;
  }
  return [];
}

// ── Place formatters ───────────────────────────────────────────────────────────

const PLACE_LABELS: Partial<Record<PlaceCategory, string>> = {
  restaurant:   "RESTAURANTS",
  cafe:         "CAFES & COFFEE",
  dessert:      "DESSERT & ICE CREAM",
  bar:          "BARS & LOUNGES",
  cinema:       "MOVIE THEATERS",
  bowling:      "BOWLING",
  arcade:       "ARCADES",
  mini_golf:    "MINI GOLF",
  park:         "PARKS & OUTDOOR",
  museum:       "MUSEUMS",
  theatre:      "THEATERS",
  art_gallery:  "ART GALLERIES",
  escape_room:  "ESCAPE ROOMS",
  music_venue:  "MUSIC VENUES",
  dance:        "DANCE STUDIOS",
  skating:      "ICE SKATING",
  climbing:     "CLIMBING GYMS",
  karaoke:      "KARAOKE",
  trampoline:   "TRAMPOLINE PARKS",
  axe_throwing: "AXE THROWING",
};

function formatPlacesForPrompt(places: PlaceResult[]): string {
  const groups: Partial<Record<PlaceCategory, PlaceResult[]>> = {};
  for (const p of places) {
    if (!groups[p.category]) groups[p.category] = [];
    if ((groups[p.category]!.length) < 5) groups[p.category]!.push(p);
  }

  const lines: string[] = [];
  for (const [cat, catPlaces] of Object.entries(groups)) {
    if (!catPlaces?.length) continue;
    const label = PLACE_LABELS[cat as PlaceCategory] ?? cat.toUpperCase();
    lines.push(`${label}:`);
    for (const p of catPlaces) {
      const drive = estimateDriveMinutes(p.distanceMi);
      const parts = [`  - ${p.name} (${p.distanceMi.toFixed(1)} mi, ~${drive} min)`];
      if (p.rating)           parts.push(`${p.rating.toFixed(1)}★`);
      if (p.priceLevel)       parts.push("$".repeat(p.priceLevel));
      if (p.address)          parts.push(p.address);
      if (p.phone)            parts.push(p.phone);
      if (p.openingHoursText) parts.push(p.openingHoursText);
      else if (p.openNow === true)  parts.push("OPEN NOW");
      else if (p.openNow === false) parts.push("may be closed");
      if (p.website)          parts.push(p.website);
      lines.push(parts.join(" | "));
    }
  }
  return lines.length ? lines.join("\n") : "(none)";
}

function buildSupportingPlacesSection(places: PlaceResult[]): string {
  if (places.length === 0) {
    return `No verified supporting places available. OMIT any stop that requires a specific venue. Do NOT use generic names like "a local restaurant" or "a dessert spot".`;
  }
  return `Verified places for SUPPORTING stops only (dinner, dessert, scenic — NOT the main activity):
${formatPlacesForPrompt(places)}

Rules:
1. venue/address/phone must match a business from this list exactly.
2. Do NOT invent any business name, address, or phone number.
3. If no match exists for a supporting stop type, OMIT THAT STOP — never invent a placeholder.
4. NEVER write generic location terms: "a local restaurant", "nearby café", "dessert spot", "food truck", "night drive".
5. Prefer places marked OPEN NOW.`;
}

// ── System prompt (API-level enforcement) ─────────────────────────────────────

function buildSystemPrompt(anchorTitle: string): string {
  return `You are a professional date night concierge. The couple has chosen their evening — your job is to build an itinerary around ONLY the verified local businesses provided.

Chosen activity: "${anchorTitle}"

ABSOLUTE RULES — no exceptions:
1. "dateTitle" MUST be exactly: "${anchorTitle}" — character for character.
2. "${anchorTitle}" MUST be the main event (id "anchor") in the timeline.
3. Every stop that goes to a specific place MUST use a business from the VERIFIED VENUES list.
4. If no verified venue exists for a stop type → OMIT that stop. Never invent a placeholder.
5. NEVER invent, guess, approximate, or hallucinate any business name, address, phone, or website.
6. Copy venue name / address / rating / phone / website EXACTLY as given. Zero modifications.
7. A 3-stop evening with real verified venues is far better than a 5-stop evening with invented ones.

FORBIDDEN — never create any stop using these generic terms:
"Night Drive", "Dessert Run", "Coffee Stop", "Food Crawl", "scenic walk", "local restaurant",
"nearby café", "dessert spot", "food truck", "a local bar", "take a drive", "head downtown",
"three-stop", "quick stop", "find a spot"

Returning a different dateTitle = task failure.
Inventing a business name, address, or phone = task failure.
Using a FORBIDDEN generic stop = task failure.`;
}

// ── Prompt builders ────────────────────────────────────────────────────────────

function buildNightInPrompt(params: GenerateParams): string {
  const { tags, faithPreference, selectedIdea } = params;
  const isFaith  = ["christian", "catholic", "lds", "jewish", "muslim"].includes(faithPreference ?? "");
  const budget   = tags.includes("free") ? "Free/pantry only" : tags.includes("budget") ? "Under $30" : "Flexible, ~$20-50";
  const prayerField = isFaith
    ? `"prayer": "End with a short prayer of gratitude for each other and for this evening.",` : "";

  const anchorTitle = selectedIdea?.title ?? "Night In Date";

  return `You are planning a complete Night In date for a couple staying home.

=== CHOSEN DATE IDEA -- MANDATORY CENTERPIECE -- DO NOT CHANGE ===
The couple chose: "${anchorTitle}"
${selectedIdea?.description ? `What it is: ${selectedIdea.description}` : ""}
${selectedIdea?.foodIdea    ? `Food idea to incorporate: ${selectedIdea.foodIdea}` : ""}
${selectedIdea?.activity    ? `Activity to include: ${selectedIdea.activity}` : ""}
${selectedIdea?.conversationPrompt ? `Conversation prompt to use: "${selectedIdea.conversationPrompt}"` : ""}
==================================================================

RULES (no exceptions):
1. "dateTitle" MUST be exactly: "${anchorTitle}" -- never change this.
2. "${anchorTitle}" MUST be the main event. Every stop builds toward or around it.
3. Do NOT invent a different concept. Plan THIS specific idea in full detail.
4. This is a home date -- no external venues needed.

Budget: ${budget}. Preferences: ${tags.join(", ") || "none"}.
Build a 4-5 stop evening. Each stop must be concrete -- specific food, specific movie/game, specific activities.

Return ONLY valid JSON -- no markdown, no explanation:
{
  "dateTitle": "${anchorTitle}",
  "estimatedBudget": "$20-40",
  "totalTime": "3-4 hours",
  "romanticScore": 8,
  "timeline": [
    { "id": "setup",  "time": "5:30 PM",  "type": "home-activity", "emoji": "✨", "title": "Set the Scene",    "venue": "Home",        "duration": "30 min",   "description": "Specific setup steps that match '${anchorTitle}'." },
    { "id": "cook",   "time": "6:00 PM",  "type": "cook",          "emoji": "🍳", "title": "Cook Together",   "venue": "Kitchen",     "duration": "1 hour",   "priceEstimate": 25, "description": "Specific meal that fits '${anchorTitle}'.", "bestDish": "[dish name]" },
    { "id": "dinner", "time": "7:00 PM",  "type": "dinner",        "emoji": "🍽️", "title": "Candlelit Dinner","venue": "Dining Room", "duration": "45 min",   "description": "Atmosphere details. No phones rule." },
    { "id": "anchor", "time": "8:00 PM",  "type": "home-activity", "emoji": "🎬", "title": "${anchorTitle}",  "duration": "1.5 hours","description": "The main event -- specific details that directly deliver '${anchorTitle}'." },
    { "id": "ending", "time": "10:00 PM", "type": "ending",        "emoji": "🌙", "title": "Wind Down",       "duration": "30 min",   "description": "Hot drinks, soft music, couch time." }
  ],
  "whatToWear": "Cozy but cute -- matching lounge sets",
  "whatToBring": ["Candles", "Favorite snacks", "Soft blanket"],
  "budgetBreakdown": [
    { "label": "Groceries / Ingredients", "cost": 25 },
    { "label": "Drinks & Snacks", "cost": 12 }
  ],
  "rainPlan": null,
  "backupPlan": "If cooking feels like too much, order in instead.",
  "memoryMoment": "Take a photo of your dinner setup before eating.",
  "endOfNight": {
    "conversationQuestion": "${selectedIdea?.conversationPrompt ?? "What's one thing you want us to do together this year that we haven't tried yet?"}",
    ${prayerField}
    "challenge": "Write each other one thing you're grateful for on a sticky note.",
    "photoReminder": "Screenshot your Spotify listening history from tonight."
  }
}`;
}

// Holds the pre-selected venues so generateDateItinerary can merge ground-truth
// data back into Claude's JSON after the call.
let _preSelected: {
  anchor?:  PlaceResult;
  dinner?:  PlaceResult;
  dessert?: PlaceResult;
  scenic?:  PlaceResult;
} = {};

function buildBudgetHint(tiers: string[]): string {
  const s = new Set(tiers);
  if (s.size === 0 || ["free","budget","moderate","luxury"].every(t => s.has(t)))
    return "No specific budget preference — recommend what best fits the experience.";
  if (s.size === 1) {
    if (s.has("free"))     return "Free or nearly free — no paid activities.";
    if (s.has("budget"))   return "Total under $50 for two.";
    if (s.has("moderate")) return "Moderate, roughly $60–120 total for two.";
    if (s.has("luxury"))   return "Premium — spare no expense, pick top-rated venues.";
  }
  const loLabel = s.has("free") ? "free" : s.has("budget") ? "inexpensive" : "moderate";
  const hiLabel = s.has("luxury") ? "premium ($150+)" : s.has("moderate") ? "moderate (~$120)" : "inexpensive (~$50)";
  return `Flexible range — ${loLabel} to ${hiLabel} for two.`;
}

function buildEstimatedBudget(tiers: string[]): string {
  const s = new Set(tiers);
  if (s.has("luxury"))   return "$100–200+";
  if (s.has("moderate")) return "$60–120";
  if (s.has("budget"))   return "$20–50";
  if (s.has("free"))     return "$0–15";
  return "$60–120";
}

function buildNightOutPrompt(params: GenerateParams): string {
  const { city, tags, faithPreference, budgetPreferences = [], selectedIdea, nearbyPlaces = [], nearbyEvents = [] } = params;
  const isFaith    = ["christian", "catholic", "lds", "jewish", "muslim"].includes(faithPreference ?? "");
  const maxPrice   = budgetTagsToMaxPriceLevel(budgetPreferences);
  const budgetHint = buildBudgetHint(budgetPreferences);
  const prayerField = isFaith
    ? `"prayer": "Close with a short prayer of gratitude for each other and this night.",` : "";

  const anchorTitle = selectedIdea?.title ?? "Date Night";

  // ── Venue pre-selection (all decisions in TypeScript; Claude only writes prose) ─

  const anchorCategories = getAnchorPlaceCategories(anchorTitle);
  const anchorPool       = nearbyPlaces.filter(p => anchorCategories.includes(p.category));
  const supportPool      = nearbyPlaces.filter(p => !anchorCategories.includes(p.category));

  console.log(`[Concierge][5a] Anchor categories for "${anchorTitle}":`, anchorCategories);
  console.log(`[Concierge][5b] Anchor pool: ${anchorPool.length} | Support: ${supportPool.length} | Budget max: ${maxPrice ?? "none"}`);

  const usedNames   = new Set<string>();
  const hasPreVenue = Boolean(selectedIdea?.locationName);

  // Anchor venue
  const pickedAnchor: PlaceResult | null = hasPreVenue
    ? null
    : preSelectVenue(anchorPool, anchorCategories, usedNames, maxPrice);
  if (pickedAnchor) usedNames.add(pickedAnchor.name.toLowerCase().trim());

  // Combo venue from wheel result (activity + dining already paired)
  const comboPlace: PlaceResult | null = selectedIdea?.comboLocationName
    ? (nearbyPlaces.find(p =>
        p.name.toLowerCase().trim().startsWith(
          selectedIdea.comboLocationName!.toLowerCase().trim().slice(0, 12),
        ),
      ) ?? null)
    : null;

  // Dinner
  const pickedDinner: PlaceResult | null = comboPlace
    ?? preSelectVenue(supportPool, ["restaurant", "bar", "brewery"], usedNames, maxPrice);
  if (pickedDinner) usedNames.add(pickedDinner.name.toLowerCase().trim());

  // Dessert / coffee
  const pickedDessert: PlaceResult | null = preSelectVenue(
    supportPool, ["dessert", "cafe"], usedNames, maxPrice,
  );
  if (pickedDessert) usedNames.add(pickedDessert.name.toLowerCase().trim());

  // Scenic ending — real park or viewpoint only; no price filter (parks are free)
  const pickedScenic: PlaceResult | null = preSelectVenue(
    supportPool, ["park"], usedNames,
  );
  if (pickedScenic) usedNames.add(pickedScenic.name.toLowerCase().trim());

  _preSelected = {
    anchor:  pickedAnchor  ?? undefined,
    dinner:  pickedDinner  ?? undefined,
    dessert: pickedDessert ?? undefined,
    scenic:  pickedScenic  ?? undefined,
  };

  // ── Alternatives for Replace Stop UI ─────────────────────────────────────────
  const anchorAlts = anchorPool
    .filter(p => p !== pickedAnchor && !usedNames.has(p.name.toLowerCase().trim()))
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 3)
    .map((p, i) => ({
      name:     p.name,
      address:  p.address ?? "",
      distance: `${estimateDriveMinutes(p.distanceMi)} min`,
      rating:   p.rating,
      reason:   `${p.rating ? p.rating.toFixed(1) + "★  · " : ""}${estimateDriveMinutes(p.distanceMi)} min away`,
      best:     i === 0,
    }));

  // ── Build verified venue list (only non-null entries) ─────────────────────────
  const venueLines: string[] = [];

  // Main activity
  if (hasPreVenue) {
    venueLines.push([
      `MAIN ACTIVITY (id: "anchor"):`,
      `  name:    "${selectedIdea!.locationName}"`,
      selectedIdea!.address ? `  address: "${selectedIdea!.address}"` : "",
      selectedIdea!.phone   ? `  phone:   "${selectedIdea!.phone}"` : "",
    ].filter(Boolean).join("\n"));
  } else {
    const ab = venueBlock('MAIN ACTIVITY (id: "anchor")', pickedAnchor);
    if (ab) venueLines.push(ab);
  }

  const db = venueBlock('DINNER (id: "dinner")', pickedDinner);
  if (db) venueLines.push(db);

  const xb = venueBlock('DESSERT / COFFEE (id: "dessert")', pickedDessert);
  if (xb) venueLines.push(xb);

  const scb = venueBlock('SCENIC ENDING (id: "scenic")', pickedScenic);
  if (scb) venueLines.push(scb);

  const hasLiveData = venueLines.length > (hasPreVenue ? 1 : 0); // at least one real venue besides pre-selected

  // ── Live events section ───────────────────────────────────────────────────────
  const liveEvents = nearbyEvents
    .filter(e => ["music", "arts", "comedy", "festival"].includes(e.category))
    .slice(0, 3);
  const eventsSection = liveEvents.length > 0
    ? `\nLIVE EVENTS THIS WEEK (optional — only include if genuinely relevant to "${anchorTitle}"):\n` +
      liveEvents.map(e =>
        `  • "${e.name}" at ${e.venue}${e.address ? `, ${e.address}` : ""} — ${e.dateDisplay} ${e.timeDisplay}${e.priceRange ? ` · ${e.priceRange}` : ""}${e.url ? ` · ${e.url}` : ""}`,
      ).join("\n")
    : "";

  // ── Structure hints ───────────────────────────────────────────────────────────
  const lc = anchorTitle.toLowerCase();
  const structureHint = lc.includes("progressive dinner")
    ? "Note: structure as Departure → Appetizer venue → Entree venue → Dessert → Scenic ending."
    : lc.includes("paint") && lc.includes("sip")
    ? "Note: structure as Departure → Paint & sip studio (anchor, 2 hours) → Dinner → Scenic ending."
    : lc.includes("wine tasting") || lc.includes("wine bar")
    ? "Note: structure as Departure → Wine bar (anchor) → Optional dessert → Scenic ending."
    : "";

  // ── Drive time estimates ──────────────────────────────────────────────────────
  const firstDrive = pickedDinner  ? estimateDriveMinutes(pickedDinner.distanceMi)
    : pickedAnchor                 ? estimateDriveMinutes(pickedAnchor.distanceMi)
    : 12;

  // No-venue note removed — caller throws early when nearbyPlaces is empty.

  const stopCount = [pickedDinner, pickedDessert, pickedScenic].filter(Boolean).length + 2; // departure + anchor

  return `You are a professional date night concierge in ${city}.

THE EVENING: "${anchorTitle}"
${selectedIdea?.description ? `What it is: ${selectedIdea.description}` : ""}
${structureHint}
Budget: ${budgetHint}
Preferences: ${tags.join(", ") || "none"}

═══════════════ VERIFIED LOCAL BUSINESSES ═══════════════
Only these confirmed real venues may be referenced in stops.
IMPORTANT: If a stop type has no verified venue below → OMIT that stop. Never invent or substitute.
${venueLines.length === 0 ? "(none found — only departure, anchor, and Head Home stops are allowed)" : venueLines.join("\n\n")}
${eventsSection}
═════════════════════════════════════════════════════════

YOUR TASK — STRICT RULES:
1. Build a ${stopCount}-stop timeline using ONLY the verified businesses above plus departure/anchor/head-home.
2. "${anchorTitle}" is ALWAYS the main event (id: "anchor").
3. Copy venue name / address / rating / phone / website EXACTLY as listed — zero modifications.
4. OMIT any stop whose venue is not in the list above. Do NOT invent a replacement.
5. Write vivid 2-3 sentence descriptions: atmosphere, what to order, romance tips.
6. "dateTitle" MUST be exactly: "${anchorTitle}"
7. FORBIDDEN: "Night Drive", "Dessert Run", "food crawl", "local restaurant", "nearby café", "a dessert spot" — never use these.
8. Anchor alternatives (for Replace Stop UI): ${JSON.stringify(anchorAlts)}

Return ONLY valid JSON (no markdown, no explanation):
{
  "dateTitle": "${anchorTitle}",
  "estimatedBudget": "${buildEstimatedBudget(budgetPreferences)}",
  "totalTime": "FILL IN",
  "drivingTime": "~${firstDrive * 2} min total",
  "romanticScore": 8,
  "weatherSummary": null,
  "timeline": [
    {
      "id": "departure", "time": "5:30 PM", "type": "departure", "emoji": "🚗",
      "title": "Head Out", "driveMinutes": ${firstDrive},
      "description": "FILL IN — parking tip, what to bring, mood setter for the evening."
    }${pickedDinner ? `,
    {
      "id": "dinner", "time": "6:00 PM", "type": "dinner", "emoji": "🍽️",
      "title": "Dinner at ${pickedDinner.name}",
      "venue": "${pickedDinner.name}",
      "address": "${pickedDinner.address ?? ""}",
      "rating": ${pickedDinner.rating ?? "null"},
      "driveMinutes": ${estimateDriveMinutes(pickedDinner.distanceMi)},
      "openingHoursText": "${pickedDinner.openingHoursText ?? (pickedDinner.openNow ? "Open now" : "")}",
      "phone": "${pickedDinner.phone ?? ""}",
      "lat": ${pickedDinner.lat}, "lon": ${pickedDinner.lon},
      "duration": "1.5 hours", "priceEstimate": FILL_IN_NUMBER,
      "description": "FILL IN — vivid description of this specific restaurant, what to order, best seats.",
      "bestDish": "FILL IN — their standout dish or what the couple should try."
    }` : ""},
    {
      "id": "anchor", "time": "${pickedDinner ? "7:45 PM" : "6:00 PM"}", "type": "activity",
      "emoji": "✨", "title": "${anchorTitle}",
      "venue": "${hasPreVenue ? (selectedIdea!.locationName ?? "") : (pickedAnchor?.name ?? "")}",
      "address": "${hasPreVenue ? (selectedIdea!.address ?? "") : (pickedAnchor?.address ?? "")}",
      "rating": ${hasPreVenue ? "null" : (pickedAnchor?.rating ?? "null")},
      "driveMinutes": ${pickedAnchor ? estimateDriveMinutes(pickedAnchor.distanceMi) : 10},
      "openingHoursText": "${hasPreVenue ? "" : (pickedAnchor?.openingHoursText ?? (pickedAnchor?.openNow ? "Open now" : ""))}",
      "phone": "${hasPreVenue ? (selectedIdea!.phone ?? "") : (pickedAnchor?.phone ?? "")}",
      "lat": ${hasPreVenue ? "null" : (pickedAnchor?.lat ?? "null")}, "lon": ${hasPreVenue ? "null" : (pickedAnchor?.lon ?? "null")},
      "duration": "${selectedIdea?.estimatedTime ?? "2 hours"}", "priceEstimate": FILL_IN_NUMBER,
      "description": "FILL IN — what to expect at this specific venue, tips to make it memorable.",
      "suggestedVenues": ${JSON.stringify(anchorAlts)}
    }${pickedDessert ? `,
    {
      "id": "dessert", "time": "${pickedScenic ? "9:30 PM" : "10:00 PM"}", "type": "dessert", "emoji": "🍦",
      "title": "Dessert at ${pickedDessert.name}",
      "venue": "${pickedDessert.name}",
      "address": "${pickedDessert.address ?? ""}",
      "rating": ${pickedDessert.rating ?? "null"},
      "driveMinutes": ${estimateDriveMinutes(pickedDessert.distanceMi)},
      "openingHoursText": "${pickedDessert.openingHoursText ?? (pickedDessert.openNow ? "Open now" : "")}",
      "lat": ${pickedDessert.lat}, "lon": ${pickedDessert.lon},
      "duration": "30–45 min", "priceEstimate": FILL_IN_NUMBER,
      "description": "FILL IN — what to try here, the atmosphere, why it's a great date ending."
    }` : ""}${pickedScenic ? `,
    {
      "id": "scenic", "time": "10:30 PM", "type": "scenic", "emoji": "🌙",
      "title": "Scenic Stop at ${pickedScenic.name}",
      "venue": "${pickedScenic.name}",
      "address": "${pickedScenic.address ?? ""}",
      "rating": ${pickedScenic.rating ?? "null"},
      "driveMinutes": ${estimateDriveMinutes(pickedScenic.distanceMi)},
      "lat": ${pickedScenic.lat}, "lon": ${pickedScenic.lon},
      "duration": "20–30 min",
      "description": "FILL IN — what to see or do at this park/viewpoint, why it's a perfect close."
    }` : ""},
    {
      "id": "ending", "time": "11:00 PM", "type": "ending", "emoji": "🏠",
      "title": "Head Home", "duration": "15–30 min",
      "description": "FILL IN — one meaningful conversation starter or small ritual for the drive home."
    }
  ],
  "whatToWear": "FILL IN",
  "whatToBring": ["FILL IN"],
  "budgetBreakdown": [
    { "label": "${anchorTitle}", "cost": FILL_IN_NUMBER }${pickedDinner ? `,
    { "label": "Dinner at ${pickedDinner.name}", "cost": FILL_IN_NUMBER }` : ""}${pickedDessert ? `,
    { "label": "Dessert at ${pickedDessert.name}", "cost": FILL_IN_NUMBER }` : ""},
    { "label": "Gas & Parking", "cost": FILL_IN_NUMBER }
  ],
  "rainPlan": null,
  "backupPlan": "FILL IN — a practical backup if something is closed or plans change.",
  "memoryMoment": "FILL IN — a specific photo or memory prompt tied to this evening.",
  "endOfNight": {
    "conversationQuestion": "FILL IN — a meaningful question to ask each other tonight.",
    ${prayerField}
    "challenge": "FILL IN — a small challenge or dare for the couple.",
    "photoReminder": "FILL IN — remind them to capture a specific moment."
  }
}`;
}

// ── Public API ─────────────────────────────────────────────────────────────────

export async function setPendingAnchor(title: string): Promise<void> {
  await AsyncStorage.setItem(PENDING_ANCHOR_KEY, title).catch(() => {});
}

export async function clearPendingAnchor(): Promise<void> {
  await AsyncStorage.removeItem(PENDING_ANCHOR_KEY).catch(() => {});
}

// One attempt at a full AI-generated itinerary. Throws on any failure
// (network, malformed JSON, anchor mismatch) — generateDateItinerary wraps
// this with retries and a guaranteed-safe fallback so callers never see
// those failures.
async function attemptGenerateDateItinerary(
  params:         GenerateParams,
  gradientColors: [string, string],
): Promise<DateItinerary> {
  const expectedTitle = params.selectedIdea?.title;

  console.log("-------------------------");
  console.log("[STEP 5] AI Prompt:");
  console.log(`  Create a detailed itinerary for: "${expectedTitle ?? "(no anchor — using default)"}"`);
  console.log(`  dateType: ${params.dateType} | city: ${params.city}`);
  console.log("-------------------------");

  if (!expectedTitle) {
    console.warn("[Itinerary] WARNING: selectedIdea.title is undefined -- itinerary will use generic anchor");
  }

  const nightInCategories = ["night-in", "home"];
  const isNightIn =
    !params.selectedIdea?.isHybrid &&
    (params.dateType === "night-in" ||
    (params.selectedIdea?.category != null && nightInCategories.includes(params.selectedIdea.category)));

  // Zero real places nearby no longer hard-fails — buildNightOutPrompt already
  // omits any stop with no verified venue (including the anchor itself), so
  // Claude just writes a generic-but-honest plan instead of inventing a place.
  // The caller (date-wheel.tsx) already tries expanding the search radius
  // before we ever get here; this is just the last line of defense.

  const prompt = isNightIn
    ? buildNightInPrompt(params)
    : buildNightOutPrompt(params);

  const anchorForSystem = expectedTitle ?? (isNightIn ? "Night In Date" : "Date Night");
  const system = buildSystemPrompt(anchorForSystem);

  // Single inner call — the caller (generateDateItinerary) owns the retry budget
  // (max 2 attempts) and the per-attempt timeout, so we don't multiply retries or
  // let one attempt run far past its cap.
  const text   = await callClaude(prompt, 2400, system, 1);
  const parsed = JSON.parse(extractJson(text));

  console.log("-------------------------");
  console.log("[STEP 6] AI Response Title:", parsed.dateTitle);
  console.log("-------------------------");

  if (expectedTitle && parsed.dateTitle !== expectedTitle) {
    // Handled + retryable (the caller retries, then falls back) — dev warn only,
    // so it never triggers the RN error overlay.
    if (__DEV__) console.warn(`[Itinerary] anchor mismatch: expected "${expectedTitle}", got "${parsed.dateTitle}" — retrying/falling back`);
    throw new Error(
      `Itinerary anchor violation: expected "${expectedTitle}", got "${parsed.dateTitle}"`
    );
  }

  // ── Merge pre-selected venue ground-truth data back into Claude's response ────
  // Claude writes descriptions; we own the factual venue fields.
  if (!isNightIn) {
    const snap = { ..._preSelected };
    _preSelected = {};
    let tl: any[] = parsed.timeline ?? [];
    if (snap.anchor)  tl = mergeVenueData(tl, "anchor",  snap.anchor);
    if (snap.dinner)  tl = mergeVenueData(tl, "dinner",  snap.dinner);
    if (snap.dessert) tl = mergeVenueData(tl, "dessert", snap.dessert);
    if (snap.scenic)  tl = mergeVenueData(tl, "scenic",  snap.scenic);
    parsed.timeline = tl;
  }

  const itinerary: DateItinerary = {
    id:            Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
    dateType:      params.dateType,
    city:          params.city,
    gradientColors,
    generatedAt:   new Date().toISOString(),
    rainPlan:      null,
    nearbyPlaces:  params.nearbyPlaces,
    anchorTitle:   expectedTitle,
    ...parsed,
  };

  await AsyncStorage.setItem(ITINERARY_KEY, JSON.stringify(itinerary)).catch(() => {});
  return itinerary;
}

// Zero-network, always-succeeds itinerary — the absolute last resort once
// every real generation attempt has failed (offline, API down, etc.), so the
// couple always lands on a usable plan instead of an error screen. Built
// directly from whatever real venue data we do have, same as a real
// itinerary would use, just without the AI-written prose.
function buildFallbackItinerary(
  params:         GenerateParams,
  gradientColors: [string, string],
): DateItinerary {
  const anchorTitle = params.selectedIdea?.title ?? "Date Night";
  const places = params.nearbyPlaces ?? [];
  const dinner = places.find(p => ["restaurant", "bar", "brewery"].includes(p.category)) ?? null;
  const dessert = places.find(p => ["dessert", "cafe"].includes(p.category) && p !== dinner) ?? null;

  const timeline: ItineraryStop[] = [
    {
      id: "departure", time: "6:00 PM", type: "departure", emoji: "🚗",
      title: "Head Out", driveMinutes: dinner ? estimateDriveMinutes(dinner.distanceMi) : 10,
      description: "Grab everything you need and get on the road — the night's already off to a good start.",
    },
  ];
  if (dinner) {
    timeline.push({
      id: "dinner", time: "6:30 PM", type: "dinner", emoji: "🍽️",
      title: `Dinner at ${dinner.name}`, venue: dinner.name, address: dinner.address,
      rating: dinner.rating, driveMinutes: estimateDriveMinutes(dinner.distanceMi),
      phone: dinner.phone, website: dinner.website, lat: dinner.lat, lon: dinner.lon,
      openingHoursText: dinner.openingHoursText, duration: "1.5 hours",
      description: "A solid, highly-rated spot near you — good food, good conversation.",
    });
  }
  timeline.push({
    id: "anchor", time: dinner ? "8:15 PM" : "7:00 PM", type: "activity", emoji: "✨",
    title: anchorTitle,
    venue: params.selectedIdea?.locationName, address: params.selectedIdea?.address,
    duration: params.selectedIdea?.estimatedTime ?? "2 hours",
    description: params.selectedIdea?.description ?? "Tonight's main event — make it yours.",
  });
  if (dessert) {
    timeline.push({
      id: "dessert", time: "10:00 PM", type: "dessert", emoji: "🍦",
      title: `Dessert at ${dessert.name}`, venue: dessert.name, address: dessert.address,
      rating: dessert.rating, driveMinutes: estimateDriveMinutes(dessert.distanceMi),
      lat: dessert.lat, lon: dessert.lon, duration: "30–45 min",
      description: "A sweet way to close out the night.",
    });
  }
  timeline.push({
    id: "ending", time: "10:45 PM", type: "ending", emoji: "🌙",
    title: "Head Home", duration: "15–30 min",
    description: "Ask each other: what was your favorite part of tonight?",
  });

  return {
    id:              Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
    dateTitle:       anchorTitle,
    dateType:        params.dateType,
    city:            params.city,
    // Reflect the couple's picked idea's budget/time when we have them.
    estimatedBudget: params.selectedIdea?.estimatedCost ?? "$40–90",
    totalTime:       params.selectedIdea?.estimatedTime ?? "3–4 hours",
    romanticScore:   8,
    gradientColors,
    timeline,
    whatToWear:      "Whatever makes you feel good — comfortable and confident.",
    whatToBring:     ["Phone charger", "A little cash", "Good energy"],
    budgetBreakdown: [
      { label: anchorTitle, cost: 40 },
      ...(dinner  ? [{ label: `Dinner at ${dinner.name}`,   cost: 35 }] : []),
      ...(dessert ? [{ label: `Dessert at ${dessert.name}`, cost: 12 }] : []),
    ],
    rainPlan:    null,
    backupPlan:  "If anything's closed or changes, keep the plan simple — the time together is the point.",
    memoryMoment: "Take one photo together tonight, no matter how small the moment.",
    endOfNight: {
      conversationQuestion: params.selectedIdea?.conversationPrompt ?? "What's one thing you're grateful for about us this week?",
      photoReminder: "Snap a photo before you forget!",
    },
    generatedAt:  new Date().toISOString(),
    nearbyPlaces: params.nearbyPlaces,
    anchorTitle:  params.selectedIdea?.title,
    usedFallback: true,
  };
}

// Cached so a fully-offline/failed generation can be retried later with the
// exact same inputs (see retryLastGeneration, used by the itinerary screen).
let _lastParams: GenerateParams | null = null;
let _lastGradient: [string, string] = ["#F0427A", "#8B5CF6"];

export async function generateDateItinerary(
  params:         GenerateParams,
  gradientColors: [string, string],
): Promise<DateItinerary> {
  _lastParams   = params;
  _lastGradient = gradientColors;

  // askClaude() calls an auth-required Firebase Cloud Function — without a
  // signed-in user it rejects with FirebaseError "Sign-in required.". Check
  // BEFORE spending 3 retry attempts on a call that can't possibly succeed,
  // and before any Firestore/Firebase Function reach at all. authReady is
  // awaited first so a session that's merely still being restored from disk
  // (auth.currentUser briefly null on cold start) is never mistaken for a
  // permanently signed-out user — see lib/firebase.ts's authReady comment.
  await authReady.catch(() => {});

  if (!auth.currentUser) {
    console.warn("[Itinerary] User is not authenticated. Using local fallback.");
    return buildFallbackItinerary(params, gradientColors);
  }

  // At most 2 attempts, each hard-capped by a timeout so generation can never run
  // indefinitely. A "deadline-exceeded" / offline / timeout is just a failed
  // attempt — we retry once, then use the local fallback.
  const ATTEMPTS = 2;
  const ATTEMPT_TIMEOUT_MS = 22000;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      return await withTimeout(attemptGenerateDateItinerary(params, gradientColors), ATTEMPT_TIMEOUT_MS, "itinerary-generation");
    } catch (err) {
      lastErr = err;
      if (__DEV__) console.warn(`[Itinerary] generation attempt ${attempt}/${ATTEMPTS} failed:`, err instanceof Error ? err.message : err);
    }
  }

  // Every real attempt failed (timeout, deadline-exceeded, offline, …). This is
  // an EXPECTED, handled path — NOT an error. Hand back a fully valid, still-real
  // (venues are genuine) itinerary so the date can go ahead. Logged only in dev,
  // and only with console.warn, so it never triggers the RN error overlay or
  // exposes anything to the user.
  try {
    const fallback = buildFallbackItinerary(params, gradientColors);
    if (__DEV__) console.warn("[Itinerary] Using guaranteed fallback after generation didn't complete:", lastErr instanceof Error ? lastErr.message : lastErr);
    return fallback;
  } catch (fallbackErr) {
    // Only a truly unexpected failure (the fallback itself broke) is a real error.
    console.error("[Itinerary] Fallback itinerary generation failed unexpectedly:", fallbackErr);
    throw fallbackErr;
  }
}

// Re-runs generation with the exact params from the last call — used by the
// itinerary screen as a final silent retry if the backgrounded generation
// somehow never resolved (e.g. a Fast Refresh wiped module state mid-flight).
// Never attempts an authenticated request when there's no signed-in user —
// goes straight to the guaranteed fallback instead.
export async function retryLastGeneration(): Promise<DateItinerary | null> {
  if (!_lastParams) return null;

  await authReady.catch(() => {});

  if (!auth.currentUser) {
    console.warn("[Itinerary] User is not authenticated. Using local fallback.");
    return buildFallbackItinerary(_lastParams, _lastGradient);
  }

  try {
    return await generateDateItinerary(_lastParams, _lastGradient);
  } catch (error) {
    console.warn("[Itinerary] Retry failed. Using guaranteed fallback.", error);
    return buildFallbackItinerary(_lastParams, _lastGradient);
  }
}

export async function replaceStop(
  itinerary: DateItinerary,
  stopId:    string,
): Promise<DateItinerary> {
  const stop = itinerary.timeline.find(s => s.id === stopId);
  if (!stop) return itinerary;

  const context = itinerary.timeline
    .map(s => `${s.time} -- ${s.title}${s.venue ? ` at ${s.venue}` : ""}`)
    .join("; ");

  const placesSection = (itinerary.nearbyPlaces ?? []).length > 0
    ? `\n\nVERIFIED NEARBY PLACES you may use:\n${formatPlacesForPrompt(itinerary.nearbyPlaces!)}\n\nOnly use businesses from this list. Never fabricate venues, addresses, or phone numbers. If no matching venue exists, keep the stop generic (e.g., for "Head Home" — no venue needed).`
    : "\n\nNo verified places available. Only stops that require no specific venue (departure, head home) may be suggested.";

  const prompt = `A couple has this date itinerary in ${itinerary.city}: ${context}.${placesSection}

Replace only the "${stop.title}" stop (${stop.time}, type: ${stop.type}) with a DIFFERENT option of the same type.
Keep the same time slot and JSON fields. Return ONLY a valid JSON object for the single replacement stop:
${JSON.stringify(stop, null, 2)}`;

  const text    = await callClaude(prompt, 600);
  const newStop: ItineraryStop = { ...stop, ...JSON.parse(extractJson(text)) };

  const updated: DateItinerary = {
    ...itinerary,
    timeline: itinerary.timeline.map(s => s.id === stopId ? newStop : s),
  };
  await AsyncStorage.setItem(ITINERARY_KEY, JSON.stringify(updated)).catch(() => {});
  return updated;
}

export async function loadCurrentItinerary(): Promise<DateItinerary | null> {
  const raw = await AsyncStorage.getItem(ITINERARY_KEY).catch(() => null);
  if (!raw) return null;
  try { return JSON.parse(raw) as DateItinerary; } catch { return null; }
}

// ── Background generation ─────────────────────────────────────────────────────
// NOTE: _bgGeneration is module-level state. In dev with Expo Fast Refresh,
// saving any file will re-evaluate this module and reset _bgGeneration to null.
// We use AsyncStorage PENDING_ANCHOR_KEY as a cross-reload signal so
// date-itinerary.tsx knows not to silently show a stale cached itinerary.

let _bgGeneration: Promise<DateItinerary> | null = null;
let _bgAnchorTitle: string | undefined;

export function fireItineraryInBackground(
  params:         GenerateParams,
  gradientColors: [string, string],
): void {
  _bgAnchorTitle = params.selectedIdea?.title;
  _bgGeneration  = generateDateItinerary(params, gradientColors);
  // Persist across module re-evaluation (Fast Refresh) via AsyncStorage
  _bgGeneration
    .then(() => clearPendingAnchor())
    .catch(() => clearPendingAnchor());
}

export async function awaitBackgroundItinerary(): Promise<DateItinerary | null> {
  if (!_bgGeneration) return null;
  const p    = _bgGeneration;
  _bgGeneration  = null;
  _bgAnchorTitle = undefined;
  return await p;
}

export function getBackgroundAnchorTitle(): string | undefined {
  return _bgAnchorTitle;
}

export function cancelBackgroundItinerary(): void {
  _bgGeneration  = null;
  _bgAnchorTitle = undefined;
}

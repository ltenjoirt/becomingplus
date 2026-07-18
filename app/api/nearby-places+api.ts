// Server-side API route — runs in Node.js, NOT bundled into the app.
// API keys here are never exposed to clients.
//
// .env keys (no EXPO_PUBLIC_ prefix):
//   GOOGLE_PLACES_KEY=...
//   FOURSQUARE_KEY=...

export type PlaceCategory =
  | "restaurant" | "cafe" | "dessert" | "bar" | "cinema" | "bowling"
  | "arcade" | "mini_golf" | "park" | "museum" | "theatre" | "escape_room"
  | "art_gallery" | "music_venue" | "dance" | "go_kart" | "axe_throwing"
  | "trampoline" | "skating" | "climbing" | "karaoke" | "comedy" | "brewery"
  | "unknown";

type PlaceResult = {
  id:                string;
  name:              string;
  category:          PlaceCategory;
  lat:               number;
  lon:               number;
  distanceMi:        number;
  address?:          string;
  phone?:            string;
  rating?:           number;
  priceLevel?:       number;
  openNow?:          boolean;
  openingHoursText?: string;
  website?:          string;
  cuisine?:          string;
  source:            "google" | "foursquare" | "osm";
  tags:              Record<string, string>;
};

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * (Math.PI / 180)) *
    Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function extractTodayHours(descriptions?: string[]): string | undefined {
  if (!descriptions?.length) return undefined;
  const dayIdx = (new Date().getDay() + 6) % 7; // Mon=0…Sun=6
  const entry  = descriptions[dayIdx] ?? descriptions[0];
  const colonPos = entry.indexOf(": ");
  return colonPos !== -1 ? entry.slice(colonPos + 2) : entry;
}

// ── Google Places type mapping ─────────────────────────────────────────────────

const GOOGLE_TYPE_MAP: Record<string, PlaceCategory> = {
  // Dining
  restaurant:          "restaurant",
  cafe:                "cafe",
  coffee_shop:         "cafe",
  ice_cream_shop:      "dessert",
  dessert_shop:        "dessert",
  bakery:              "dessert",
  confectionery:       "dessert",
  // Drinks / nightlife
  bar:                 "bar",
  night_club:          "bar",
  wine_bar:            "bar",
  winery:              "brewery",
  brewery:             "brewery",
  // Entertainment
  movie_theater:       "cinema",
  museum:              "museum",
  art_gallery:         "art_gallery",
  performing_arts_theater: "theatre",
  concert_hall:        "music_venue",
  amphitheatre:        "music_venue",
  comedy_club:         "comedy",
  // Active / recreation
  bowling_alley:       "bowling",
  park:                "park",
  national_park:       "park",
  state_park:          "park",
  hiking_area:         "park",
  amusement_park:      "arcade",
  ice_skating_rink:    "skating",
  rock_climbing_gym:   "climbing",
  karaoke:             "karaoke",
  laser_tag_center:    "arcade",
  minigolf_course:     "mini_golf",
  trampoline_park:     "trampoline",
  go_kart_track:       "go_kart",
  axe_throwing_venue:  "axe_throwing",
};

function classifyGoogle(types: string[]): PlaceCategory {
  for (const t of types) {
    if (GOOGLE_TYPE_MAP[t]) return GOOGLE_TYPE_MAP[t];
  }
  const joined = types.join(" ");
  if (joined.includes("escape"))     return "escape_room";
  if (joined.includes("trampoline")) return "trampoline";
  if (joined.includes("mini_golf") || joined.includes("miniature_golf")) return "mini_golf";
  if (joined.includes("axe"))        return "axe_throwing";
  if (joined.includes("go_kart") || joined.includes("kart")) return "go_kart";
  if (joined.includes("dance"))      return "dance";
  if (joined.includes("arcade"))     return "arcade";
  if (joined.includes("karaoke"))    return "karaoke";
  if (joined.includes("comedy"))     return "comedy";
  if (joined.includes("brew"))       return "brewery";
  if (joined.includes("winery") || joined.includes("wine")) return "brewery";
  if (joined.includes("hiking") || joined.includes("trail") || joined.includes("hike")) return "park";
  return "unknown";
}

// ── Google Places parallel search by type groups ──────────────────────────────
// Run 3 searches in parallel to get better coverage per category.

const GOOGLE_TYPE_GROUPS = {
  dining: [
    "restaurant", "cafe", "coffee_shop", "bar", "night_club", "wine_bar",
    "ice_cream_shop", "dessert_shop", "bakery",
  ],
  entertainment: [
    "movie_theater", "museum", "art_gallery", "performing_arts_theater",
    "concert_hall", "bowling_alley", "comedy_club", "amphitheatre",
  ],
  active: [
    "park", "hiking_area", "national_park", "state_park",
    "ice_skating_rink", "rock_climbing_gym", "amusement_park",
    "trampoline_park", "winery", "brewery",
  ],
};

async function fetchGoogleGroup(
  lat: number, lon: number, radiusM: number,
  types: string[], key: string,
): Promise<PlaceResult[]> {
  const body = {
    includedTypes: types,
    maxResultCount: 20,
    locationRestriction: {
      circle: { center: { latitude: lat, longitude: lon }, radius: radiusM },
    },
  };

  const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: {
      "Content-Type":    "application/json",
      "X-Goog-Api-Key":  key,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.types,places.location," +
        "places.formattedAddress,places.nationalPhoneNumber," +
        "places.rating,places.priceLevel,places.primaryType," +
        "places.regularOpeningHours,places.websiteUri",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];

  const data = await res.json();
  const priceMap: Record<string, number> = {
    PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1,
    PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3,
    PRICE_LEVEL_VERY_EXPENSIVE: 4,
  };

  const results: PlaceResult[] = [];
  for (const p of data.places ?? []) {
    const pLat = p.location?.latitude;
    const pLon = p.location?.longitude;
    if (pLat == null || pLon == null) continue;

    const ptypes   = p.types ?? (p.primaryType ? [p.primaryType] : []);
    const category = classifyGoogle(ptypes);
    if (category === "unknown") continue;

    results.push({
      id:               `goog-${p.id}`,
      name:             p.displayName?.text ?? "Unknown",
      category,
      lat:              pLat,
      lon:              pLon,
      distanceMi:       haversine(lat, lon, pLat, pLon),
      address:          p.formattedAddress,
      phone:            p.nationalPhoneNumber,
      rating:           p.rating,
      priceLevel:       p.priceLevel ? (priceMap[p.priceLevel] ?? undefined) : undefined,
      openNow:          p.regularOpeningHours?.openNow,
      openingHoursText: extractTodayHours(p.regularOpeningHours?.weekdayDescriptions),
      website:          p.websiteUri,
      source:           "google",
      tags:             {},
    });
  }
  return results;
}

async function fetchFromGoogle(lat: number, lon: number, radiusM: number, maxPrice?: number): Promise<PlaceResult[]> {
  const key = process.env.GOOGLE_PLACES_KEY ?? "";
  if (!key) return [];

  // Run 3 parallel searches to get comprehensive local coverage
  const [dining, entertainment, active] = await Promise.allSettled([
    fetchGoogleGroup(lat, lon, radiusM, GOOGLE_TYPE_GROUPS.dining, key),
    fetchGoogleGroup(lat, lon, radiusM * 1.5, GOOGLE_TYPE_GROUPS.entertainment, key), // wider radius for activities
    fetchGoogleGroup(lat, lon, radiusM * 2, GOOGLE_TYPE_GROUPS.active, key),           // even wider for outdoor
  ]);

  const all: PlaceResult[] = [
    ...(dining.status       === "fulfilled" ? dining.value       : []),
    ...(entertainment.status === "fulfilled" ? entertainment.value : []),
    ...(active.status       === "fulfilled" ? active.value       : []),
  ];

  // Apply budget filter if requested
  const filtered = maxPrice != null
    ? all.filter(p => p.priceLevel == null || p.priceLevel <= maxPrice)
    : all;

  return filtered;
}

// ── Foursquare Places API v3 ───────────────────────────────────────────────────

const FSQ_CATEGORY_MAP: Record<string, PlaceCategory> = {
  "13065": "restaurant", "13032": "cafe",  "13035": "dessert",
  "13003": "bar",        "13062": "bar",   "13039": "bar",   // bars, lounges
  "10024": "cinema",     "10027": "museum", "10011": "art_gallery",
  "10056": "theatre",    "10032": "music_venue",
  "18008": "bowling",    "16032": "park",   "18021": "skating",
  "18015": "climbing",   "18028": "trampoline", "18022": "escape_room",
  "18003": "arcade",     "18010": "go_kart", "18023": "mini_golf",
  "18029": "axe_throwing","10055": "karaoke", "10021": "dance",
  "10007": "comedy",     "11100": "brewery",  // comedy clubs, breweries
  "16000": "park",                             // outdoors/parks
};

function classifyFsq(categories: Array<{ id: string }>): PlaceCategory {
  for (const c of categories) {
    if (FSQ_CATEGORY_MAP[c.id]) return FSQ_CATEGORY_MAP[c.id];
  }
  return "unknown";
}

async function fetchFromFoursquare(lat: number, lon: number, radiusM: number, maxPrice?: number): Promise<PlaceResult[]> {
  const key = process.env.FOURSQUARE_KEY ?? "";
  if (!key) return [];

  const categoryIds = Object.keys(FSQ_CATEGORY_MAP).join(",");
  const url =
    `https://api.foursquare.com/v3/places/search` +
    `?ll=${lat},${lon}&radius=${radiusM}&categories=${categoryIds}` +
    `&limit=50&fields=fsq_id,name,categories,geocodes,location,tel,rating,price,hours`;

  const res = await fetch(url, {
    headers: { Authorization: key, Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];

  const data = await res.json();
  const results: PlaceResult[] = [];

  for (const p of data.results ?? []) {
    const pLat = p.geocodes?.main?.latitude;
    const pLon = p.geocodes?.main?.longitude;
    if (pLat == null || pLon == null) continue;

    const category = classifyFsq(p.categories ?? []);
    if (category === "unknown") continue;

    const addr = p.location;
    const addressStr = [addr?.address, addr?.locality, addr?.region]
      .filter(Boolean).join(", ");

    // Budget filter
    if (maxPrice != null && p.price != null && p.price > maxPrice) continue;

    results.push({
      id:               `fsq-${p.fsq_id}`,
      name:             p.name ?? "Unknown",
      category,
      lat:              pLat,
      lon:              pLon,
      distanceMi:       haversine(lat, lon, pLat, pLon),
      address:          addressStr || undefined,
      phone:            p.tel,
      rating:           p.rating ? p.rating / 2 : undefined,
      priceLevel:       p.price,
      openNow:          p.hours?.open_now,
      openingHoursText: p.hours?.display ?? undefined,
      source:           "foursquare",
      tags:             {},
    });
  }
  return results;
}

// ── Dedup helper ───────────────────────────────────────────────────────────────

function dedupeByName(places: PlaceResult[]): PlaceResult[] {
  const seen = new Set<string>();
  return places.filter(p => {
    const key = p.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ── Route handler ──────────────────────────────────────────────────────────────

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const lat      = parseFloat(searchParams.get("lat") ?? "");
  const lon      = parseFloat(searchParams.get("lon") ?? "");
  const radiusM  = parseInt(searchParams.get("radiusM") ?? "16000", 10);
  const maxPrice = searchParams.has("maxPrice")
    ? parseInt(searchParams.get("maxPrice")!, 10)
    : undefined;

  if (isNaN(lat) || isNaN(lon)) {
    return Response.json({ error: "Missing or invalid lat/lon" }, { status: 400 });
  }

  // Try Google first (3 parallel searches)
  const googlePlaces = await fetchFromGoogle(lat, lon, radiusM, maxPrice).catch(() => [] as PlaceResult[]);
  const deduped = dedupeByName(googlePlaces);

  if (deduped.length >= 5) {
    return Response.json({ places: deduped.sort((a, b) => a.distanceMi - b.distanceMi), source: "google" });
  }

  // Foursquare fallback
  const fsqPlaces = await fetchFromFoursquare(lat, lon, radiusM, maxPrice).catch(() => [] as PlaceResult[]);
  const merged    = dedupeByName([...googlePlaces, ...fsqPlaces]);

  return Response.json({
    places: merged.sort((a, b) => a.distanceMi - b.distanceMi),
    source: fsqPlaces.length > 0 ? "foursquare" : "none",
  });
}

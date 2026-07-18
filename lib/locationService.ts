import * as Location from "expo-location";
import Constants from "expo-constants";

export type Coords = { lat: number; lon: number };

export type PlaceCategory =
  | "restaurant" | "cafe" | "dessert" | "bar" | "cinema" | "bowling"
  | "arcade" | "mini_golf" | "park" | "museum" | "theatre" | "escape_room"
  | "art_gallery" | "music_venue" | "dance" | "go_kart" | "axe_throwing"
  | "trampoline" | "skating" | "climbing" | "karaoke"
  | "comedy" | "brewery"
  | "unknown";

export type PlaceResult = {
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

export function estimateDriveMinutes(distanceMi: number): number {
  return Math.max(3, Math.round(2 + distanceMi * 2.5));
}

export type EventResult = {
  id:          string;
  name:        string;
  venue:       string;
  address?:    string;
  dateDisplay: string;
  timeDisplay: string;
  category:    "music" | "sports" | "arts" | "family" | "comedy" | "other";
  emoji:       string;
  priceRange?: string;
  url?:        string;
  distanceMi:  number;
  lat?:        number;
  lon?:        number;
};

// ── Haversine distance in miles ────────────────────────────────────────────────
export function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): number {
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

// ── Permission + coordinates ───────────────────────────────────────────────────
export async function requestLocationPermission(): Promise<"granted" | "denied"> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === "granted" ? "granted" : "denied";
}

export async function getCurrentCoords(): Promise<Coords | null> {
  try {
    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { lat: loc.coords.latitude, lon: loc.coords.longitude };
  } catch {
    return null;
  }
}

// ── City name via OpenStreetMap Nominatim ──────────────────────────────────────
export async function reverseGeocodeCity(coords: Coords): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${coords.lat}&lon=${coords.lon}&format=json&zoom=10`,
      { headers: { "User-Agent": "UsPlus/2.0 (couples-app)" } },
    );
    const data = await res.json();
    const addr = data?.address ?? {};
    return addr.city || addr.town || addr.suburb || addr.village || addr.county || "your area";
  } catch {
    return "your area";
  }
}

// ── Secure backend URL ─────────────────────────────────────────────────────────
// API keys live in app/api/nearby-places+api.ts (server-side, never bundled).
// Set EXPO_PUBLIC_API_BASE_URL in .env for physical device dev or production.
function getApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_BASE_URL) {
    return process.env.EXPO_PUBLIC_API_BASE_URL.replace(/\/$/, "");
  }
  if (!__DEV__) return "";
  const hostUri: string | undefined =
    (Constants.expoConfig as any)?.hostUri ??
    (Constants as any).manifest2?.extra?.expoClient?.hostUri ??
    (Constants as any).manifest?.debuggerHost;
  if (hostUri) return `http://${hostUri.split("/")[0]}`;
  return "http://localhost:8081";
}

async function fetchFromBackend(
  coords: Coords,
  radiusM: number,
  maxPrice?: number,
): Promise<PlaceResult[]> {
  const base = getApiBaseUrl();
  if (!base) return [];
  try {
    let url = `${base}/api/nearby-places?lat=${coords.lat}&lon=${coords.lon}&radiusM=${radiusM}`;
    if (maxPrice != null) url += `&maxPrice=${maxPrice}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.places ?? []) as PlaceResult[];
  } catch {
    return [];
  }
}

// Maps user budget tag to Google priceLevel maximum
export function budgetToMaxPriceLevel(budget: string | undefined): number | undefined {
  if (budget === "free")     return 0;
  if (budget === "budget")   return 1;
  if (budget === "moderate") return 2;
  if (budget === "luxury")   return 4;
  return undefined; // no restriction
}

// Multi-select: returns the highest acceptable price level across all selected budget tags
export function budgetTagsToMaxPriceLevel(tags: string[]): number | undefined {
  if (tags.length === 0) return undefined;
  const levels = tags.map(t => budgetToMaxPriceLevel(t)).filter((n): n is number => n !== undefined);
  return levels.length > 0 ? Math.max(...levels) : undefined;
}


// ── Overpass OSM (fallback) ────────────────────────────────────────────────────
type OverpassElement = {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function classifyOSM(tags: Record<string, string>): PlaceCategory {
  const amenity = tags.amenity ?? "";
  const leisure = tags.leisure ?? "";
  const tourism = tags.tourism ?? "";
  if (amenity === "cinema")    return "cinema";
  if (amenity === "theatre")   return "theatre";
  if (amenity === "nightclub" || tags.music === "yes") return "music_venue";
  if (amenity === "restaurant") return "restaurant";
  if (amenity === "cafe")      return "cafe";
  if (amenity === "fast_food" && tags.cuisine?.includes("ice_cream")) return "dessert";
  if (amenity === "ice_cream") return "dessert";
  if (amenity === "bar")       return "bar";
  if (leisure === "bowling_alley")    return "bowling";
  if (leisure === "miniature_golf")   return "mini_golf";
  if (leisure === "amusement_arcade") return "arcade";
  if (leisure === "escape_room")      return "escape_room";
  if (leisure === "dance")            return "dance";
  if (leisure === "ice_rink")         return "skating";
  if (leisure === "climbing")         return "climbing";
  if (leisure === "trampoline_park")  return "trampoline";
  if (leisure === "park" || leisure === "garden" || leisure === "nature_reserve") return "park";
  if (tourism === "museum")  return "museum";
  if (tourism === "gallery") return "art_gallery";
  if (tags.attraction === "go_karts" || tags.name?.toLowerCase().includes("go-kart")) return "go_kart";
  if (tags.name?.toLowerCase().includes("axe"))       return "axe_throwing";
  if (tags.name?.toLowerCase().includes("karaoke"))   return "karaoke";
  if (tags.name?.toLowerCase().includes("trampoline")) return "trampoline";
  return "unknown";
}

async function fetchFromOSM(coords: Coords, radiusM: number): Promise<PlaceResult[]> {
  const { lat, lon } = coords;
  const q = `
[out:json][timeout:15];
(
  node["amenity"="restaurant"](around:${radiusM},${lat},${lon});
  node["amenity"="cafe"](around:${radiusM},${lat},${lon});
  node["amenity"="ice_cream"](around:${radiusM},${lat},${lon});
  node["amenity"="cinema"](around:${radiusM * 2},${lat},${lon});
  node["amenity"="theatre"](around:${radiusM * 2},${lat},${lon});
  node["amenity"="bar"]["name"](around:${radiusM},${lat},${lon});
  node["leisure"="bowling_alley"](around:${radiusM * 3},${lat},${lon});
  node["leisure"="miniature_golf"](around:${radiusM * 3},${lat},${lon});
  node["leisure"="amusement_arcade"](around:${radiusM * 2},${lat},${lon});
  node["leisure"="escape_room"](around:${radiusM * 2},${lat},${lon});
  node["leisure"="park"]["name"](around:${radiusM},${lat},${lon});
  node["leisure"="ice_rink"](around:${radiusM * 3},${lat},${lon});
  node["leisure"="trampoline_park"](around:${radiusM * 3},${lat},${lon});
  node["tourism"="museum"](around:${radiusM * 2},${lat},${lon});
  node["tourism"="gallery"](around:${radiusM * 2},${lat},${lon});
  way["leisure"="park"]["name"](around:${radiusM},${lat},${lon});
);
out center body;
`.trim();

  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `data=${encodeURIComponent(q)}`,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error("Overpass error");

  const data = await res.json();
  const places: PlaceResult[] = [];
  const seen = new Set<string>();

  for (const el of (data.elements ?? []) as OverpassElement[]) {
    const tags = el.tags ?? {};
    const name = tags.name;
    if (!name) continue;

    const elLat = el.lat ?? el.center?.lat;
    const elLon = el.lon ?? el.center?.lon;
    if (elLat == null || elLon == null) continue;

    const key = `${name.toLowerCase()}_${Math.round(elLat * 1000)}_${Math.round(elLon * 1000)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const category = classifyOSM(tags);
    if (category === "unknown" && !tags.amenity && !tags.leisure && !tags.tourism) continue;

    places.push({
      id:         `osm-${el.id}`,
      name,
      category,
      lat:        elLat,
      lon:        elLon,
      distanceMi: haversineDistance(lat, lon, elLat, elLon),
      phone:      tags.phone || tags["contact:phone"],
      cuisine:    tags.cuisine,
      source:     "osm",
      tags,
    });
  }
  return places;
}

function dedupeByName(places: PlaceResult[]): PlaceResult[] {
  const seen = new Set<string>();
  return places.filter(p => {
    const key = p.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ── Primary fetchNearbyPlaces — secure backend first, OSM fallback ────────────
export async function fetchNearbyPlaces(
  coords: Coords,
  radiusM = 16000,
  maxPrice?: number,
): Promise<PlaceResult[]> {
  const backendResults = await fetchFromBackend(coords, radiusM, maxPrice).catch(() => [] as PlaceResult[]);

  if (backendResults.length >= 5) {
    return backendResults.sort((a, b) => a.distanceMi - b.distanceMi);
  }

  // OSM fallback (no key required, no budget filtering available)
  try {
    const osmResults = await fetchFromOSM(coords, radiusM);
    const all        = dedupeByName([...backendResults, ...osmResults]);
    if (all.length < 5) {
      const wider = await fetchFromOSM(coords, radiusM * 2.5);
      return dedupeByName([...all, ...wider]).sort((a, b) => a.distanceMi - b.distanceMi);
    }
    return all.sort((a, b) => a.distanceMi - b.distanceMi);
  } catch {
    return backendResults.sort((a, b) => a.distanceMi - b.distanceMi);
  }
}

// ── fetchTargetedVenues — fresh search for a specific date type ────────────────
// Called at itinerary-creation time for up-to-date, relevant venue data.
export async function fetchTargetedVenues(
  coords: Coords,
  radiusM: number,
  maxPrice?: number,
): Promise<PlaceResult[]> {
  return fetchNearbyPlaces(coords, radiusM, maxPrice);
}

// ── fetchNearbyEvents — proxied through secure backend (Ticketmaster) ─────────
export async function fetchNearbyEvents(
  coords: Coords,
  radiusMi = 30,
): Promise<EventResult[]> {
  const base = getApiBaseUrl();
  if (!base) return [];
  try {
    const res = await fetch(
      `${base}/api/nearby-events?lat=${coords.lat}&lon=${coords.lon}&radiusMi=${radiusMi}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.events ?? []) as EventResult[];
  } catch {
    return [];
  }
}

// ── Category metadata ──────────────────────────────────────────────────────────
export const CATEGORY_META: Record<PlaceCategory, { emoji: string; label: string; dateDesc: string; costRange: string; timeRange: string }> = {
  restaurant:   { emoji: "🍽️", label: "Restaurant",      dateDesc: "Share a meal and take the night slow.",            costRange: "$30–$80",  timeRange: "1.5–2.5 hrs" },
  cafe:         { emoji: "☕",  label: "Coffee Shop",     dateDesc: "Low-key, warm, great for conversation.",            costRange: "$10–$20",  timeRange: "1–2 hrs"     },
  dessert:      { emoji: "🍦",  label: "Dessert Spot",    dateDesc: "A sweet end to any evening.",                       costRange: "$10–$20",  timeRange: "45 mins"     },
  bar:          { emoji: "🍸",  label: "Bar / Lounge",    dateDesc: "Chill drinks and good music.",                      costRange: "$20–$50",  timeRange: "2–3 hrs"     },
  cinema:       { emoji: "🎬",  label: "Movie Theater",   dateDesc: "Big screen, popcorn, no phones.",                   costRange: "$20–$35",  timeRange: "2.5–3 hrs"   },
  bowling:      { emoji: "🎳",  label: "Bowling Alley",   dateDesc: "Competitive and fun — settle the score.",           costRange: "$20–$40",  timeRange: "1.5–2 hrs"   },
  arcade:       { emoji: "🕹️", label: "Arcade",           dateDesc: "Games, laughs, and a little healthy rivalry.",      costRange: "$15–$30",  timeRange: "1.5–2 hrs"   },
  mini_golf:    { emoji: "⛳",  label: "Mini Golf",       dateDesc: "Classic, fun, great trash-talk opportunity.",       costRange: "$15–$30",  timeRange: "1.5 hrs"     },
  park:         { emoji: "🌳",  label: "Park",            dateDesc: "Walk, sit, talk. Simple and grounding.",            costRange: "$0",       timeRange: "1–2 hrs"     },
  museum:       { emoji: "🏛️", label: "Museum",           dateDesc: "Walk slowly. Discover what you both love.",         costRange: "$0–$20",   timeRange: "2–3 hrs"     },
  theatre:      { emoji: "🎭",  label: "Theater",         dateDesc: "Live performance, dressed up, memorable.",          costRange: "$30–$80",  timeRange: "2.5–3 hrs"   },
  escape_room:  { emoji: "🔒",  label: "Escape Room",     dateDesc: "Work together under pressure. Builds trust.",       costRange: "$25–$50",  timeRange: "1.5 hrs"     },
  art_gallery:  { emoji: "🎨",  label: "Art Gallery",     dateDesc: "Share what catches your eye. Tell each other why.", costRange: "$0–$15",   timeRange: "1.5–2 hrs"   },
  music_venue:  { emoji: "🎵",  label: "Music Venue",     dateDesc: "Live music changes every night out.",               costRange: "$10–$40",  timeRange: "2–3 hrs"     },
  dance:        { emoji: "💃",  label: "Dance Studio",    dateDesc: "Moving together builds a real connection.",         costRange: "$15–$35",  timeRange: "1.5 hrs"     },
  go_kart:      { emoji: "🏎️", label: "Go-Karts",         dateDesc: "Helmets on. See who's really faster.",             costRange: "$20–$40",  timeRange: "1–1.5 hrs"   },
  axe_throwing: { emoji: "🪓",  label: "Axe Throwing",    dateDesc: "Oddly therapeutic. Great energy release.",         costRange: "$25–$45",  timeRange: "1.5 hrs"     },
  trampoline:   { emoji: "🤸",  label: "Trampoline Park", dateDesc: "Be kids again. Compete. Laugh constantly.",         costRange: "$15–$30",  timeRange: "1.5 hrs"     },
  skating:      { emoji: "⛸️", label: "Ice Rink",         dateDesc: "Hold hands, fall gracefully, help each other up.",  costRange: "$15–$30",  timeRange: "2 hrs"       },
  climbing:     { emoji: "🧗",  label: "Climbing Gym",    dateDesc: "Trust + problem-solving in real time.",             costRange: "$20–$40",  timeRange: "2 hrs"       },
  karaoke:      { emoji: "🎤",  label: "Karaoke",         dateDesc: "Commit to your duet song. Zero shame.",             costRange: "$20–$40",  timeRange: "2–3 hrs"     },
  comedy:       { emoji: "😂",  label: "Comedy Club",     dateDesc: "Laugh together — the best kind of bonding.",        costRange: "$15–$40",  timeRange: "1.5–2 hrs"   },
  brewery:      { emoji: "🍺",  label: "Brewery / Winery",dateDesc: "Sip, explore flights, and taste something new.",    costRange: "$20–$50",  timeRange: "1.5–2 hrs"   },
  unknown:      { emoji: "📍",  label: "Local Spot",      dateDesc: "Something new to explore together.",               costRange: "Varies",   timeRange: "1–2 hrs"     },
};

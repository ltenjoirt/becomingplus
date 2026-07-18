// Server-side API route — API keys never bundled into the app.
//
// .env keys (no EXPO_PUBLIC_ prefix):
//   TICKETMASTER_KEY=...
//   EVENTBRITE_KEY=...   (optional)

type EventCategory = "music" | "sports" | "arts" | "family" | "comedy" | "festival" | "other";

type EventResult = {
  id:          string;
  name:        string;
  venue:       string;
  address?:    string;
  dateDisplay: string;
  timeDisplay: string;
  category:    EventCategory;
  emoji:       string;
  priceRange?: string;
  url?:        string;
  distanceMi:  number;
  lat?:        number;
  lon?:        number;
};

const EMOJI_MAP: Record<EventCategory, string> = {
  music:   "🎵", sports: "🏟️", arts: "🎭", family: "🎪",
  comedy:  "😂", festival: "🎡", other: "🎟️",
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

// ── Ticketmaster ───────────────────────────────────────────────────────────────

const TM_SEGMENT_MAP: Record<string, EventCategory> = {
  Music: "music", Sports: "sports", "Arts & Theatre": "arts", Family: "family",
  Comedy: "comedy", Festival: "festival",
};

async function fetchFromTicketmaster(
  lat: number, lon: number, radiusMi: number,
): Promise<EventResult[]> {
  const key = process.env.TICKETMASTER_KEY ?? "";
  if (!key) return [];

  const now = new Date();
  const oneWeekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const startDT = now.toISOString().replace(/\.\d{3}Z$/, "Z");
  const endDT   = oneWeekLater.toISOString().replace(/\.\d{3}Z$/, "Z");

  const url =
    `https://app.ticketmaster.com/discovery/v2/events.json` +
    `?apikey=${key}` +
    `&latlong=${lat},${lon}` +
    `&radius=${radiusMi}&unit=miles` +
    `&size=20&sort=date,asc` +
    `&startDateTime=${startDT}&endDateTime=${endDT}`;

  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) return [];

  const data   = await res.json();
  const items  = data._embedded?.events ?? [];
  const events: EventResult[] = [];

  for (const ev of items) {
    const venue    = ev._embedded?.venues?.[0];
    const venueLat = parseFloat(venue?.location?.latitude  ?? "");
    const venueLon = parseFloat(venue?.location?.longitude ?? "");
    const venueAddr = [venue?.address?.line1, venue?.city?.name, venue?.state?.stateCode]
      .filter(Boolean).join(", ");

    const segName  = ev.classifications?.[0]?.segment?.name ?? "other";
    const genre    = ev.classifications?.[0]?.genre?.name ?? "";
    let category: EventCategory = TM_SEGMENT_MAP[segName] ?? "other";
    if (genre.toLowerCase().includes("comedy")) category = "comedy";
    if (genre.toLowerCase().includes("festival")) category = "festival";

    const dateStr    = ev.dates?.start?.localDate ?? "";
    const timeStr    = ev.dates?.start?.localTime ?? "";
    const dateObj    = dateStr ? new Date(dateStr + "T12:00:00") : null;
    const dateDisplay = dateObj
      ? dateObj.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
      : dateStr;
    const timeDisplay = timeStr
      ? new Date(`2000-01-01T${timeStr}`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      : "TBD";

    const prices    = ev.priceRanges;
    const priceRange = prices?.length
      ? `$${Math.round(prices[0].min)}–$${Math.round(prices[0].max)}`
      : undefined;

    events.push({
      id:          `tm-${ev.id}`,
      name:        ev.name,
      venue:       venue?.name ?? "Venue TBD",
      address:     venueAddr || undefined,
      dateDisplay,
      timeDisplay,
      category,
      emoji:       EMOJI_MAP[category],
      priceRange,
      url:         ev.url,
      distanceMi:  (!isNaN(venueLat) && !isNaN(venueLon))
        ? haversine(lat, lon, venueLat, venueLon)
        : 0,
      lat: !isNaN(venueLat) ? venueLat : undefined,
      lon: !isNaN(venueLon) ? venueLon : undefined,
    });
  }
  return events;
}

// ── Eventbrite ─────────────────────────────────────────────────────────────────
// Searches for public events within the radius for the current week.

const EB_FORMAT_MAP: Record<string, EventCategory> = {
  concert:     "music",
  festival:    "festival",
  conference:  "other",
  comedy:      "comedy",
  performance: "arts",
  show:        "arts",
  attraction:  "other",
  class:       "other",
  game:        "sports",
  family:      "family",
};

async function fetchFromEventbrite(
  lat: number, lon: number, radiusMi: number,
): Promise<EventResult[]> {
  const key = process.env.EVENTBRITE_KEY ?? "";
  if (!key) return [];

  const now = new Date();
  const startISO = now.toISOString().replace(/\.\d{3}Z$/, "Z");

  // Eventbrite categories: 103=Music, 105=Arts, 110=Food & Drink, 113=Community,
  // 104=Film, 106=Performing Arts, 107=Fashion, 108=Health
  const url =
    `https://www.eventbriteapi.com/v3/events/search/` +
    `?location.latitude=${lat}&location.longitude=${lon}` +
    `&location.within=${radiusMi}mi` +
    `&start_date.range_start=${startISO}` +
    `&categories=103,104,105,106&expand=venue,ticket_availability` +
    `&sort_by=date&page_size=20`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return [];

  const data   = await res.json();
  const events: EventResult[] = [];

  for (const ev of data.events ?? []) {
    const venue    = ev.venue;
    const venueLat = parseFloat(venue?.latitude  ?? "");
    const venueLon = parseFloat(venue?.longitude ?? "");
    const venueAddr = venue?.address?.localized_address_display ?? undefined;

    const formatSlug: string = ev.format?.name?.toLowerCase() ?? "other";
    let category: EventCategory = "other";
    for (const [k, v] of Object.entries(EB_FORMAT_MAP)) {
      if (formatSlug.includes(k)) { category = v; break; }
    }
    // Infer from name
    const nameLower = (ev.name?.text ?? "").toLowerCase();
    if (nameLower.includes("comedy")) category = "comedy";
    if (nameLower.includes("festival")) category = "festival";
    if (nameLower.includes("concert")) category = "music";
    if (nameLower.includes("live music")) category = "music";

    const startLocal = ev.start?.local ?? "";
    const dateObj    = startLocal ? new Date(startLocal) : null;
    const dateDisplay = dateObj
      ? dateObj.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
      : "";
    const timeDisplay = dateObj
      ? dateObj.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      : "TBD";

    // Price (free or cheapest ticket)
    const isFree     = ev.ticket_availability?.is_free ?? false;
    const minPrice   = ev.ticket_availability?.minimum_ticket_price?.major_value;
    const maxPrice   = ev.ticket_availability?.maximum_ticket_price?.major_value;
    const priceRange = isFree
      ? "Free"
      : (minPrice && maxPrice)
        ? `$${Math.round(minPrice)}–$${Math.round(maxPrice)}`
        : undefined;

    events.push({
      id:          `eb-${ev.id}`,
      name:        ev.name?.text ?? "Event",
      venue:       venue?.name ?? "Venue TBD",
      address:     venueAddr,
      dateDisplay,
      timeDisplay,
      category,
      emoji:       EMOJI_MAP[category],
      priceRange,
      url:         ev.url,
      distanceMi:  (!isNaN(venueLat) && !isNaN(venueLon))
        ? haversine(lat, lon, venueLat, venueLon)
        : 0,
      lat: !isNaN(venueLat) ? venueLat : undefined,
      lon: !isNaN(venueLon) ? venueLon : undefined,
    });
  }
  return events;
}

// ── Route handler ──────────────────────────────────────────────────────────────

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const lat      = parseFloat(searchParams.get("lat") ?? "");
  const lon      = parseFloat(searchParams.get("lon") ?? "");
  const radiusMi = parseInt(searchParams.get("radiusMi") ?? "30", 10);

  if (isNaN(lat) || isNaN(lon)) {
    return Response.json({ error: "Missing or invalid lat/lon" }, { status: 400 });
  }

  // Both sources in parallel; failures degrade gracefully
  const [tmEvents, ebEvents] = await Promise.allSettled([
    fetchFromTicketmaster(lat, lon, radiusMi),
    fetchFromEventbrite(lat, lon, radiusMi),
  ]);

  const all = [
    ...(tmEvents.status === "fulfilled" ? tmEvents.value : []),
    ...(ebEvents.status === "fulfilled" ? ebEvents.value : []),
  ];

  // Dedup by lowercased name prefix
  const seen  = new Set<string>();
  const dedup = all.filter(e => {
    const key = e.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return Response.json({
    events: dedup
      .filter(e => e.distanceMi <= radiusMi)
      .sort((a, b) => a.distanceMi - b.distanceMi),
  });
}

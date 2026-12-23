export type PilotExpression =
  | 'neutral'
  | 'talking'
  | 'thinking'
  | 'happy'
  | 'surprised'
  | 'warning';

export interface PilotAirportRef {
  code: string;
  icao: string;
  name: string;
  city: string;
  country: string;
  region: string;
  isIndia: boolean;
  lat: number;
  lon: number;
  aliases: string[];
}

export interface PilotConversationContext {
  lastOrigin?: string;
  lastDestination?: string;
  lastAirportCode?: string;
  lastAirlineId?: string;
  lastAirlineName?: string;
  lastFlightNumber?: string;
}

export type PilotMapActionType =
  | 'show_route'
  | 'focus_region'
  | 'select_airport'
  | 'open_weather'
  | 'open_ticket_details';

export interface PilotMapAction {
  type: PilotMapActionType;
  label: string;
  origin?: string;
  destination?: string;
  airportCode?: string;
  mapMode?: 'world' | 'india';
}

export interface PilotFlightFilterHints {
  earliest?: boolean;
  next?: boolean;
  directOnly?: boolean;
  connecting?: boolean;
  durationFocus?: boolean;
  tomorrow?: boolean;
}

export interface PilotParsedQuery {
  origin?: string;
  destination?: string;
  airportCode?: string;
  airlineId?: string;
  airlineName?: string;
  flightNumber?: string;
  isFlightSearch: boolean;
  isAirlineInfo: boolean;
  isWeatherQuery: boolean;
  isSuitabilityQuery: boolean;
  isAirportInfo: boolean;
  isHistoricalQuery: boolean;
  isLiveTrackingQuery: boolean;
  isMapShowRequest: boolean;
  filterHints: PilotFlightFilterHints;
  updatedContext: PilotConversationContext;
  mapAction?: PilotMapAction;
  weatherAirportCodes: string[];
  usedContextCarryOver: boolean;
}

export const PILOT_AIRPORTS: PilotAirportRef[] = [
  { code: 'DEL', icao: 'VIDP', name: 'Indira Gandhi International Airport', city: 'New Delhi', country: 'India', region: 'India', isIndia: true, lat: 28.5562, lon: 77.1, aliases: ['delhi', 'new delhi', 'igi'] },
  { code: 'BOM', icao: 'VABB', name: 'Chhatrapati Shivaji Maharaj International Airport', city: 'Mumbai', country: 'India', region: 'India', isIndia: true, lat: 19.0896, lon: 72.8656, aliases: ['mumbai', 'bombay'] },
  { code: 'BLR', icao: 'VOBL', name: 'Kempegowda International Airport', city: 'Bengaluru', country: 'India', region: 'India', isIndia: true, lat: 13.1986, lon: 77.7066, aliases: ['bengaluru', 'bangalore'] },
  { code: 'HYD', icao: 'VOHS', name: 'Rajiv Gandhi International Airport', city: 'Hyderabad', country: 'India', region: 'India', isIndia: true, lat: 17.2403, lon: 78.4294, aliases: ['hyderabad', 'shamshabad', 'rgia'] },
  { code: 'MAA', icao: 'VOMM', name: 'Chennai International Airport', city: 'Chennai', country: 'India', region: 'India', isIndia: true, lat: 12.9941, lon: 80.1709, aliases: ['chennai', 'madras'] },
  { code: 'CCU', icao: 'VECC', name: 'Netaji Subhas Chandra Bose International Airport', city: 'Kolkata', country: 'India', region: 'India', isIndia: true, lat: 22.652, lon: 88.4463, aliases: ['kolkata', 'calcutta'] },
  { code: 'COK', icao: 'VOCI', name: 'Cochin International Airport', city: 'Kochi', country: 'India', region: 'India', isIndia: true, lat: 10.152, lon: 76.4019, aliases: ['kochi', 'cochin'] },
  { code: 'AMD', icao: 'VAAH', name: 'Sardar Vallabhbhai Patel International Airport', city: 'Ahmedabad', country: 'India', region: 'India', isIndia: true, lat: 23.0772, lon: 72.6347, aliases: ['ahmedabad'] },
  { code: 'GOI', icao: 'VOGO', name: 'Goa International Airport (Dabolim)', city: 'Goa', country: 'India', region: 'India', isIndia: true, lat: 15.3808, lon: 73.8314, aliases: ['goa', 'dabolim'] },
  { code: 'PNQ', icao: 'VAPO', name: 'Pune International Airport', city: 'Pune', country: 'India', region: 'India', isIndia: true, lat: 18.5793, lon: 73.9089, aliases: ['pune'] },
  { code: 'TIR', icao: 'VOTP', name: 'Tirupati Airport', city: 'Tirupati', country: 'India', region: 'India', isIndia: true, lat: 13.6325, lon: 79.5433, aliases: ['tirupati', 'tirupathi', 'renigunta'] },
  { code: 'VGA', icao: 'VOBZ', name: 'Vijayawada International Airport', city: 'Vijayawada', country: 'India', region: 'India', isIndia: true, lat: 16.5304, lon: 80.7968, aliases: ['vijayawada', 'gannavaram'] },
  { code: 'VTZ', icao: 'VOVZ', name: 'Visakhapatnam International Airport', city: 'Visakhapatnam', country: 'India', region: 'India', isIndia: true, lat: 17.7212, lon: 83.2245, aliases: ['visakhapatnam', 'vizag'] },
  { code: 'DXB', icao: 'OMDB', name: 'Dubai International Airport', city: 'Dubai', country: 'UAE', region: 'Asia', isIndia: false, lat: 25.2532, lon: 55.3657, aliases: ['dubai'] },
  { code: 'DOH', icao: 'OTHH', name: 'Hamad International Airport', city: 'Doha', country: 'Qatar', region: 'Asia', isIndia: false, lat: 25.2731, lon: 51.6081, aliases: ['doha'] },
  { code: 'SIN', icao: 'WSSS', name: 'Singapore Changi Airport', city: 'Singapore', country: 'Singapore', region: 'Asia', isIndia: false, lat: 1.3644, lon: 103.9915, aliases: ['singapore', 'changi'] },
  { code: 'HND', icao: 'RJTT', name: 'Tokyo Haneda Airport', city: 'Tokyo', country: 'Japan', region: 'Asia', isIndia: false, lat: 35.5494, lon: 139.7798, aliases: ['tokyo', 'haneda'] },
  { code: 'HKG', icao: 'VHHH', name: 'Hong Kong International Airport', city: 'Hong Kong', country: 'China', region: 'Asia', isIndia: false, lat: 22.308, lon: 113.9185, aliases: ['hong kong'] },
  { code: 'BKK', icao: 'VTBS', name: 'Suvarnabhumi Airport', city: 'Bangkok', country: 'Thailand', region: 'Asia', isIndia: false, lat: 13.69, lon: 100.7501, aliases: ['bangkok', 'suvarnabhumi'] },
  { code: 'ICN', icao: 'RKSI', name: 'Incheon International Airport', city: 'Seoul', country: 'South Korea', region: 'Asia', isIndia: false, lat: 37.4602, lon: 126.4407, aliases: ['seoul', 'incheon'] },
  { code: 'LHR', icao: 'EGLL', name: 'London Heathrow Airport', city: 'London', country: 'United Kingdom', region: 'Europe', isIndia: false, lat: 51.47, lon: -0.4543, aliases: ['london', 'heathrow'] },
  { code: 'CDG', icao: 'LFPG', name: 'Paris Charles de Gaulle Airport', city: 'Paris', country: 'France', region: 'Europe', isIndia: false, lat: 49.0097, lon: 2.5479, aliases: ['paris', 'cdg', 'charles de gaulle'] },
  { code: 'FRA', icao: 'EDDF', name: 'Frankfurt Airport', city: 'Frankfurt', country: 'Germany', region: 'Europe', isIndia: false, lat: 50.0379, lon: 8.5622, aliases: ['frankfurt'] },
  { code: 'AMS', icao: 'EHAM', name: 'Amsterdam Airport Schiphol', city: 'Amsterdam', country: 'Netherlands', region: 'Europe', isIndia: false, lat: 52.3105, lon: 4.7683, aliases: ['amsterdam', 'schiphol'] },
  { code: 'JFK', icao: 'KJFK', name: 'John F. Kennedy International Airport', city: 'New York', country: 'United States', region: 'North America', isIndia: false, lat: 40.6413, lon: -73.7781, aliases: ['new york', 'nyc', 'kennedy'] },
  { code: 'LAX', icao: 'KLAX', name: 'Los Angeles International Airport', city: 'Los Angeles', country: 'United States', region: 'North America', isIndia: false, lat: 33.9416, lon: -118.4085, aliases: ['los angeles', 'la'] },
  { code: 'SFO', icao: 'KSFO', name: 'San Francisco International Airport', city: 'San Francisco', country: 'United States', region: 'North America', isIndia: false, lat: 37.6213, lon: -122.379, aliases: ['san francisco'] },
  { code: 'ORD', icao: 'KORD', name: "O'Hare International Airport", city: 'Chicago', country: 'United States', region: 'North America', isIndia: false, lat: 41.9742, lon: -87.9073, aliases: ['chicago', "o'hare", 'ohare'] },
  { code: 'ATL', icao: 'KATL', name: 'Hartsfield-Jackson Atlanta International Airport', city: 'Atlanta', country: 'United States', region: 'North America', isIndia: false, lat: 33.6407, lon: -84.4277, aliases: ['atlanta'] },
  { code: 'YYZ', icao: 'CYYZ', name: 'Toronto Pearson International Airport', city: 'Toronto', country: 'Canada', region: 'North America', isIndia: false, lat: 43.6777, lon: -79.6248, aliases: ['toronto', 'pearson'] },
  { code: 'GRU', icao: 'SBGR', name: 'São Paulo/Guarulhos International Airport', city: 'São Paulo', country: 'Brazil', region: 'South America', isIndia: false, lat: -23.4356, lon: -46.4731, aliases: ['sao paulo', 'são paulo', 'guarulhos'] },
  { code: 'BOG', icao: 'SKBO', name: 'El Dorado International Airport', city: 'Bogotá', country: 'Colombia', region: 'South America', isIndia: false, lat: 4.7016, lon: -74.1469, aliases: ['bogota', 'bogotá'] },
  { code: 'JNB', icao: 'FAOR', name: 'O.R. Tambo International Airport', city: 'Johannesburg', country: 'South Africa', region: 'Africa', isIndia: false, lat: -26.1367, lon: 28.2411, aliases: ['johannesburg', 'joburg'] },
  { code: 'CAI', icao: 'HECA', name: 'Cairo International Airport', city: 'Cairo', country: 'Egypt', region: 'Africa', isIndia: false, lat: 30.1219, lon: 31.4056, aliases: ['cairo'] },
  { code: 'SYD', icao: 'YSSY', name: 'Sydney Kingsford Smith Airport', city: 'Sydney', country: 'Australia', region: 'Australia', isIndia: false, lat: -33.9399, lon: 151.1753, aliases: ['sydney'] },
  { code: 'MEL', icao: 'YMML', name: 'Melbourne Airport (Tullamarine)', city: 'Melbourne', country: 'Australia', region: 'Australia', isIndia: false, lat: -37.669, lon: 144.841, aliases: ['melbourne'] },
];

const PILOT_AIRPORT_MAP = new Map<string, PilotAirportRef>(
  PILOT_AIRPORTS.map((a) => [a.code, a]),
);

export function getPilotAirportByCode(code?: string): PilotAirportRef | undefined {
  if (!code) return undefined;
  return PILOT_AIRPORT_MAP.get(code.toUpperCase());
}

interface AirlineAliasDef {
  id: string;
  code: string;
  name: string;
  aliases: string[];
}

export const PILOT_AIRLINE_ALIASES: AirlineAliasDef[] = [
  { id: 'indigo', code: '6E', name: 'IndiGo', aliases: ['indigo', '6e'] },
  { id: 'airindia', code: 'AI', name: 'Air India', aliases: ['air india'] },
  { id: 'akasa', code: 'QP', name: 'Akasa Air', aliases: ['akasa air', 'akasa'] },
  { id: 'vistara', code: 'UK', name: 'Vistara', aliases: ['vistara'] },
  { id: 'emirates', code: 'EK', name: 'Emirates', aliases: ['emirates'] },
  { id: 'singapore', code: 'SQ', name: 'Singapore Airlines', aliases: ['singapore airlines', 'singapore air', 'sia'] },
  { id: 'qatar', code: 'QR', name: 'Qatar Airways', aliases: ['qatar airways', 'qatar'] },
  { id: 'lufthansa', code: 'LH', name: 'Lufthansa', aliases: ['lufthansa'] },
  { id: 'delta', code: 'DL', name: 'Delta Air Lines', aliases: ['delta air lines', 'delta'] },
  { id: 'british', code: 'BA', name: 'British Airways', aliases: ['british airways'] },
  { id: 'ana', code: 'NH', name: 'All Nippon Airways', aliases: ['all nippon airways', 'ana'] },
  { id: 'qantas', code: 'QF', name: 'Qantas', aliases: ['qantas'] },
  { id: 'airfrance', code: 'AF', name: 'Air France', aliases: ['air france'] },
  { id: 'united', code: 'UA', name: 'United Airlines', aliases: ['united airlines', 'united'] },
];

interface MatchedMention {
  code: string;
  index: number;
  length: number;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractAirportMentions(query: string): string[] {
  const qLower = query.toLowerCase();
  const matches: MatchedMention[] = [];

  for (const ap of PILOT_AIRPORTS) {
    let bestIdx = -1;
    let bestLen = 0;

    // 1. Check IATA / ICAO codes (case-sensitive or word-boundary uppercase to avoid matching words like "la", "go", "del")
    const iataRegex = new RegExp(`\\b${ap.code}\\b`, 'g');
    let m: RegExpExecArray | null;
    while ((m = iataRegex.exec(query)) !== null) {
      if (bestIdx === -1 || m.index < bestIdx) {
        bestIdx = m.index;
        bestLen = ap.code.length;
      }
    }

    const icaoRegex = new RegExp(`\\b${ap.icao}\\b`, 'i');
    const icaoMatch = icaoRegex.exec(query);
    if (icaoMatch && (bestIdx === -1 || icaoMatch.index < bestIdx)) {
      bestIdx = icaoMatch.index;
      bestLen = ap.icao.length;
    }

    // 2. Check city aliases (skip ultra-short 2-letter alias 'la' unless unambiguous)
    for (const alias of ap.aliases) {
      if (alias.length <= 2) {
        const strict = new RegExp(`\\b${escapeRegex(alias.toUpperCase())}\\b`);
        const sm = strict.exec(query);
        if (sm && (bestIdx === -1 || sm.index < bestIdx)) {
          bestIdx = sm.index;
          bestLen = alias.length;
        }
        continue;
      }
      const rx = new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i');
      const am = rx.exec(qLower);
      if (am && (bestIdx === -1 || am.index < bestIdx)) {
        bestIdx = am.index;
        bestLen = alias.length;
      }
    }

    if (bestIdx !== -1) {
      matches.push({ code: ap.code, index: bestIdx, length: bestLen });
    }
  }

  // Sort by appearance order in the sentence and deduplicate overlapping matches
  matches.sort((a, b) => a.index - b.index || b.length - a.length);
  const result: string[] = [];
  for (const item of matches) {
    if (!result.includes(item.code)) {
      result.push(item.code);
    }
  }
  return result;
}

export function extractAirlineMention(query: string): AirlineAliasDef | undefined {
  const qLower = query.toLowerCase();
  for (const al of PILOT_AIRLINE_ALIASES) {
    for (const alias of al.aliases) {
      if (alias.length <= 2) {
        if (new RegExp(`\\b${escapeRegex(alias.toUpperCase())}\\b`).test(query)) return al;
        continue;
      }
      if (new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i').test(qLower)) {
        return al;
      }
    }
  }
  return undefined;
}

export function extractFlightNumber(query: string): string | undefined {
  // Match common flight numbers like "EK 201", "6E5042", "AI 840", "LH 761", "BA117"
  const m = /\b([A-Z]{2}|6E|QP|UK)\s?(\d{2,4})\b/i.exec(query);
  if (!m) return undefined;
  const code = m[1].toUpperCase();
  const knownCodes = new Set(PILOT_AIRLINE_ALIASES.map((a) => a.code));
  if (!knownCodes.has(code)) return undefined;
  return `${code} ${m[2]}`;
}

export function determineMapModeForRoute(origin?: string, destination?: string): 'world' | 'india' {
  const o = getPilotAirportByCode(origin);
  const d = getPilotAirportByCode(destination);
  if (o && d) return o.isIndia && d.isIndia ? 'india' : 'world';
  if (o) return o.isIndia ? 'india' : 'world';
  if (d) return d.isIndia ? 'india' : 'world';
  return 'world';
}

export function parsePilotQuery(
  query: string,
  prevContext: PilotConversationContext = {},
): PilotParsedQuery {
  const trimmed = query.trim();
  const qLower = trimmed.toLowerCase();

  const mentions = extractAirportMentions(trimmed);
  const airlineMatch = extractAirlineMention(trimmed);
  const flightNumberMatch = extractFlightNumber(trimmed);

  // Detect explicit intents
  const isHistoricalQuery =
    /\b(last\s+(three|3)\s+months?|past\s+(three|3)\s+months?|90\s*days?|historical|history|monthly\s+comparison|on-?time\s+performance|historical\s+trends?|previous\s+months?)\b/i.test(
      qLower,
    );

  const isLiveTrackingQuery =
    /\b(where\s+is|currently|flying\s+over|aircraft\s+over|live\s+aircraft|track(ed|ing)?|altitude|heading|radar|in\s+the\s+air|airspace|show\s+(me\s+)?the\s+aircraft|flights?\s+over)\b/i.test(
      qLower,
    );

  const isWeatherQuery =
    /\b(weather|temperature|temp|wind|rain|rainfall|fog|storm|visibility|forecast|climate|cloud|humidity|metar|thunderstorm)\b/i.test(
      qLower,
    );

  const isSuitabilityQuery =
    /\b(suitable\s+for\s+flying|safe\s+to\s+fly|good\s+(weather|day|conditions)\s+(to|for)\s+fly|can\s+(we|planes|flights)\s+fly|affect\s+operations|flying\s+conditions)\b/i.test(
      qLower,
    );

  const isAirlineInfo =
    /\b(which\s+airlines?|what\s+airlines?|airline\s+info|fleet|alliance|headquarters|aircraft\s+types?|carriers?)\b/i.test(
      qLower,
    ) ||
    (Boolean(airlineMatch) && /\b(tell\s+me\s+about|about|info|details|fleet|routes|hub|airports|explain|profile)\b/i.test(qLower));

  const isAirportInfo =
    /\b(airport\s+info|about\s+.+\s+airport|runways?|terminals?|icao|iata|facilities|nearby\s+airports?|arrivals\s+and\s+departures)\b/i.test(
      qLower,
    ) || (mentions.length === 1 && /\bairport\b/i.test(qLower) && !isWeatherQuery && !isLiveTrackingQuery);

  const isFlightSearch =
    !isHistoricalQuery &&
    (/\b(flights?|fly|flying|route|schedule|earliest|next\s+flight|direct|non-?stop|connecting|duration|how\s+long|travel\s+from|journey|available|departure|departing|tomorrow)\b/i.test(
      qLower,
    ) ||
      mentions.length >= 2);

  const isMapShowRequest =
    /\b(show\s+(me\s+)?(on\s+(the\s+)?map|route|the\s+aircraft|all\s+aircraft)|zoom|highlight|open\s+(the\s+)?map|map\s+view)\b/i.test(
      qLower,
    );

  const filterHints: PilotFlightFilterHints = {
    earliest: /\bearliest|first\s+flight\b/i.test(qLower),
    next: /\bnext\s+flight|soonest\b/i.test(qLower),
    directOnly: /\bdirect|non-?stop\b/i.test(qLower),
    connecting: /\bconnecting|layover|one\s+stop|1\s+stop|stops?\b/i.test(qLower),
    durationFocus: /\bhow\s+long|duration|journey\s+time|flight\s+time\b/i.test(qLower),
    tomorrow: /\btomorrow\b/i.test(qLower),
  };

  // Resolve origin / destination / single airport with smart context carry-over
  let origin: string | undefined;
  let destination: string | undefined;
  let airportCode: string | undefined;
  let usedContextCarryOver = false;

  if (mentions.length >= 2) {
    // Handle reversed phrasing like "flights to HYD from TIR"
    const toIdx = qLower.search(/\bto\b/);
    const fromIdx = qLower.search(/\bfrom\b/);
    if (toIdx !== -1 && fromIdx !== -1 && toIdx < fromIdx) {
      destination = mentions[0];
      origin = mentions[1];
    } else {
      origin = mentions[0];
      destination = mentions[1];
    }
    airportCode = destination;
  } else if (mentions.length === 1) {
    airportCode = mentions[0];
    // If asking about a route from/to using previous context, keep paired
    if (/\bfrom\b/i.test(qLower) && prevContext.lastDestination && prevContext.lastDestination !== mentions[0]) {
      origin = mentions[0];
      destination = prevContext.lastDestination;
    } else if (/\bto\b/i.test(qLower) && prevContext.lastOrigin && prevContext.lastOrigin !== mentions[0]) {
      origin = prevContext.lastOrigin;
      destination = mentions[0];
    }
  } else {
    // No explicit airport in this turn — inherit conversation context for natural follow-ups!
    const routeFollowUp =
      /\b(this\s+route|that\s+route|same\s+route|the\s+route|these\s+flights|this\s+flight|the\s+aircraft|these\s+airlines)\b/i.test(
        qLower,
      ) ||
      isFlightSearch ||
      isAirlineInfo ||
      isHistoricalQuery ||
      isSuitabilityQuery ||
      isLiveTrackingQuery ||
      isWeatherQuery;

    if (routeFollowUp && prevContext.lastOrigin && prevContext.lastDestination) {
      origin = prevContext.lastOrigin;
      destination = prevContext.lastDestination;
      airportCode = prevContext.lastAirportCode ?? destination;
      usedContextCarryOver = true;
    } else if (routeFollowUp && prevContext.lastAirportCode) {
      airportCode = prevContext.lastAirportCode;
      usedContextCarryOver = true;
    }
  }

  // Build updated conversation context (preserve prior route when asking a single-city follow-up weather question)
  const updatedContext: PilotConversationContext = {
    lastOrigin: origin ?? prevContext.lastOrigin,
    lastDestination: destination ?? prevContext.lastDestination,
    lastAirportCode: airportCode ?? destination ?? prevContext.lastAirportCode,
    lastAirlineId: airlineMatch?.id ?? prevContext.lastAirlineId,
    lastAirlineName: airlineMatch?.name ?? prevContext.lastAirlineName,
    lastFlightNumber: flightNumberMatch ?? prevContext.lastFlightNumber,
  };

  // Automatically determine which airports should get live Open-Meteo weather
  const weatherAirportCodes: string[] = [];
  if (origin && destination && (isFlightSearch || isSuitabilityQuery || isWeatherQuery || isHistoricalQuery)) {
    // Rule: Whenever the user searches a route, automatically check weather at BOTH locations!
    weatherAirportCodes.push(origin, destination);
  } else if (mentions.length === 1 && (isWeatherQuery || isSuitabilityQuery || isAirportInfo)) {
    weatherAirportCodes.push(mentions[0]);
  } else if (isWeatherQuery || isSuitabilityQuery) {
    if (airportCode) weatherAirportCodes.push(airportCode);
    else if (prevContext.lastOrigin && prevContext.lastDestination) {
      weatherAirportCodes.push(prevContext.lastOrigin, prevContext.lastDestination);
    } else if (prevContext.lastAirportCode) {
      weatherAirportCodes.push(prevContext.lastAirportCode);
    }
  }

  // Build direct map action so the pilot interacts with the EXISTING world map
  let mapAction: PilotMapAction | undefined;
  if (
    isLiveTrackingQuery &&
    airportCode &&
    !/\broute\b/i.test(qLower) &&
    (mentions.length === 1 || !(origin && destination))
  ) {
    const ap = getPilotAirportByCode(airportCode);
    mapAction = {
      type: 'focus_region',
      airportCode,
      mapMode: determineMapModeForRoute(airportCode),
      label: `Track aircraft over ${ap?.city ?? airportCode}`,
    };
  } else if (origin && destination && (isFlightSearch || isMapShowRequest || isLiveTrackingQuery || isAirlineInfo)) {
    mapAction = {
      type: 'show_route',
      origin,
      destination,
      mapMode: determineMapModeForRoute(origin, destination),
      label: `Zoom Map: ${origin} → ${destination}`,
    };
  } else if (isAirportInfo && airportCode) {
    const ap = getPilotAirportByCode(airportCode);
    mapAction = {
      type: 'select_airport',
      airportCode,
      mapMode: determineMapModeForRoute(airportCode),
      label: `Open ${ap?.code ?? airportCode} Airport Info`,
    };
  } else if (isWeatherQuery && airportCode) {
    mapAction = {
      type: 'open_weather',
      airportCode,
      mapMode: determineMapModeForRoute(airportCode),
      label: `Open ${airportCode} Weather View`,
    };
  } else if (isMapShowRequest && prevContext.lastOrigin && prevContext.lastDestination) {
    mapAction = {
      type: 'show_route',
      origin: prevContext.lastOrigin,
      destination: prevContext.lastDestination,
      mapMode: determineMapModeForRoute(prevContext.lastOrigin, prevContext.lastDestination),
      label: `Zoom Map: ${prevContext.lastOrigin} → ${prevContext.lastDestination}`,
    };
  }

  return {
    origin,
    destination,
    airportCode,
    airlineId: airlineMatch?.id,
    airlineName: airlineMatch?.name,
    flightNumber: flightNumberMatch,
    isFlightSearch,
    isAirlineInfo,
    isWeatherQuery,
    isSuitabilityQuery,
    isAirportInfo,
    isHistoricalQuery,
    isLiveTrackingQuery,
    isMapShowRequest,
    filterHints,
    updatedContext,
    mapAction,
    weatherAirportCodes,
    usedContextCarryOver,
  };
}

export function pickPilotExpression(params: {
  hasWeatherAlert?: boolean;
  hasDelayedOrCancelled?: boolean;
  isHistoricalUnavailable?: boolean;
  isLiveTrackingEmpty?: boolean;
  hasRouteResults?: boolean;
  hasAirlineOrAirport?: boolean;
}): PilotExpression {
  if (params.hasWeatherAlert || params.hasDelayedOrCancelled) return 'warning';
  if (params.isHistoricalUnavailable) return 'surprised';
  if (params.isLiveTrackingEmpty) return 'thinking';
  if (params.hasRouteResults || params.hasAirlineOrAirport) return 'happy';
  return 'neutral';
}

export function evaluateAviationWeatherNote(weather: {
  windSpeedKmh: number;
  visibilityKm: number;
  rainProbabilityPercent: number;
  condition: string;
  alerts: string[];
}): { level: 'nominal' | 'caution' | 'advisory'; summary: string } {
  const notes: string[] = [];
  let level: 'nominal' | 'caution' | 'advisory' = 'nominal';

  if (weather.alerts.length > 0) {
    level = 'advisory';
    notes.push(`Active weather advisory noted: ${weather.alerts.join(', ')}.`);
  }
  if (weather.visibilityKm < 3) {
    level = 'advisory';
    notes.push(`Reduced visibility (${weather.visibilityKm} km) could affect instrument approaches and spacing.`);
  } else if (weather.visibilityKm < 6) {
    if (level === 'nominal') level = 'caution';
    notes.push(`Moderate visibility (${weather.visibilityKm} km) may require closer approach monitoring.`);
  }
  if (weather.windSpeedKmh >= 40) {
    level = 'advisory';
    notes.push(`Strong winds (${weather.windSpeedKmh} km/h) could affect crosswind runway operations.`);
  } else if (weather.windSpeedKmh >= 28) {
    if (level === 'nominal') level = 'caution';
    notes.push(`Breezy conditions (${weather.windSpeedKmh} km/h) may increase turbulence during climb/approach.`);
  }
  if (weather.rainProbabilityPercent >= 60) {
    if (level === 'nominal') level = 'caution';
    notes.push(`Elevated rain chance (${weather.rainProbabilityPercent}%) could slow ramp turnaround.`);
  }

  if (notes.length === 0) {
    return {
      level: 'nominal',
      summary: `Observed conditions (${weather.condition}, ${weather.visibilityKm} km vis, ${weather.windSpeedKmh} km/h wind) appear generally favorable for normal aviation operations. Always verify official ATC/airline updates.`,
    };
  }
  return {
    level,
    summary: `${notes.join(' ')} Note: weather observations do not confirm a flight disruption unless reported by airline operations.`,
  };
}

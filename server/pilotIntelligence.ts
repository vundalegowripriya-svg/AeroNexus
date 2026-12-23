import {
  DIGITAL_TWIN_AIRPORTS,
  DIGITAL_TWIN_FLIGHTS,
  formatDurationLabel,
  getDigitalTwinAirport,
} from '../src/data/digitalTwinData.ts';
import { AIRLINES, FLIGHTS } from '../src/data/aviationData.ts';
import {
  TICKET_CARRIERS,
  getTodayIso,
  getTomorrowIso,
  searchDemoTicketOffers,
} from '../src/data/ticketIntelligenceEngine.ts';
import {
  evaluateAviationWeatherNote,
  getPilotAirportByCode,
  type PilotConversationContext,
  type PilotExpression,
  type PilotMapAction,
  type PilotParsedQuery,
  parsePilotQuery,
  pickPilotExpression,
} from '../src/utils/pilotQueryParser.ts';
import type {
  PilotAirlineCard,
  PilotAirportCard,
  PilotFlightCard,
  PilotHistoricalNotice,
  PilotLiveAircraft,
  PilotLiveAircraftPayload,
  PilotWeatherCard,
} from '../src/types/aviation.ts';

function decodeWmoCodeLocal(code: number): { label: string; alert?: string } {
  if (code === 0) return { label: 'Clear Sky' };
  if (code === 1 || code === 2) return { label: 'Partly Cloudy' };
  if (code === 3) return { label: 'Overcast' };
  if (code === 45 || code === 48) return { label: 'Fog / Low Visibility', alert: 'Low Visibility Fog Advisory' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle' };
  if (code >= 61 && code <= 65) return { label: 'Rain', alert: code === 65 ? 'Heavy Rain Advisory' : undefined };
  if (code >= 66 && code <= 67) return { label: 'Freezing Rain', alert: 'Icing & Freezing Rain Alert' };
  if (code >= 71 && code <= 77) return { label: 'Snow', alert: 'De-Icing Operations Possible' };
  if (code >= 80 && code <= 82) return { label: 'Rain Showers', alert: code === 82 ? 'Severe Shower Cell Alert' : undefined };
  if (code >= 85 && code <= 86) return { label: 'Snow Showers', alert: 'Winter Weather Advisory' };
  if (code >= 95) return { label: 'Thunderstorm', alert: 'Thunderstorm & Ramp Lightning Alert' };
  return { label: 'Variable Conditions' };
}

function compassDir(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

export async function fetchLiveWeatherCard(
  airportCode: string,
  role: 'Departure' | 'Destination' | 'Station',
): Promise<PilotWeatherCard | null> {
  const ap = getDigitalTwinAirport(airportCode) ?? getPilotAirportByCode(airportCode);
  if (!ap) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${ap.lat}&longitude=${ap.lon}` +
      `&current=temperature_2m,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,visibility` +
      `&hourly=precipitation_probability&forecast_hours=2&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('upstream non-ok');

    const payload = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        cloud_cover?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        visibility?: number;
      };
      hourly?: { precipitation_probability?: number[] };
    };
    const cur = payload.current;
    if (!cur) throw new Error('missing current weather');

    const code = Number(cur.weather_code ?? 0);
    const decoded = decodeWmoCodeLocal(code);
    const windSpeedKmh = Math.round(Number(cur.wind_speed_10m ?? 0));
    const windDirDeg = Math.round(Number(cur.wind_direction_10m ?? 0));
    const visibilityKm = Number((Number(cur.visibility ?? 10000) / 1000).toFixed(1));
    const rainProbabilityPercent = Math.round(Number(payload.hourly?.precipitation_probability?.[0] ?? 0));
    const alerts: string[] = [];
    if (decoded.alert) alerts.push(decoded.alert);
    if (windSpeedKmh >= 42) alerts.push(`Strong Crosswind Alert (${windSpeedKmh} km/h)`);
    if (visibilityKm < 2) alerts.push(`Reduced Runway Visibility (${visibilityKm} km)`);

    const evalNote = evaluateAviationWeatherNote({
      windSpeedKmh,
      visibilityKm,
      rainProbabilityPercent,
      condition: decoded.label,
      alerts,
    });

    return {
      code: ap.code,
      city: ap.city,
      airportName: ap.name,
      role,
      source: 'live',
      temperatureC: Math.round(Number(cur.temperature_2m ?? 0)),
      condition: decoded.label,
      humidityPercent: Math.round(Number(cur.relative_humidity_2m ?? 0)),
      windSpeedKmh,
      windDirection: compassDir(windDirDeg),
      visibilityKm,
      cloudCoverPercent: Math.round(Number(cur.cloud_cover ?? 0)),
      rainProbabilityPercent,
      alerts,
      suitabilityLevel: evalNote.level,
      suitabilitySummary: evalNote.summary,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return {
      code: ap.code,
      city: ap.city,
      airportName: ap.name,
      role,
      source: 'unavailable',
      temperatureC: 0,
      condition: 'Live feed unavailable',
      humidityPercent: 0,
      windSpeedKmh: 0,
      windDirection: '—',
      visibilityKm: 0,
      cloudCoverPercent: 0,
      rainProbabilityPercent: 0,
      alerts: [],
      suitabilityLevel: 'caution',
      suitabilitySummary: 'Live Open-Meteo weather could not be retrieved right now. Please check official METAR/ATC advisories.',
      updatedAt: new Date().toISOString(),
    };
  }
}

export async function fetchLiveAircraftAroundAirport(
  airportCode: string,
  radiusDeg = 2.6,
): Promise<PilotLiveAircraftPayload> {
  const ap = getDigitalTwinAirport(airportCode) ?? getPilotAirportByCode(airportCode);
  const city = ap?.city ?? airportCode;
  if (!ap) {
    return {
      airportCode,
      city,
      source: 'unavailable',
      aircraft: [],
      message: `Unknown airport code: ${airportCode}.`,
      checkedAt: new Date().toISOString(),
    };
  }

  const lamin = (ap.lat - radiusDeg).toFixed(4);
  const lamax = (ap.lat + radiusDeg).toFixed(4);
  const lomin = (ap.lon - radiusDeg).toFixed(4);
  const lomax = (ap.lon + radiusDeg).toFixed(4);
  const url = `https://opensky-network.org/api/states/all?lamin=${lamin}&lomin=${lomin}&lamax=${lamax}&lomax=${lomax}`;

  const headers: Record<string, string> = {};
  const user = process.env.OPENSKY_USERNAME;
  const pass = process.env.OPENSKY_PASSWORD;
  if (user && pass) {
    headers.Authorization = `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const res = await fetch(url, { signal: controller.signal, headers });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        airportCode: ap.code,
        city: ap.city,
        source: 'unavailable',
        aircraft: [],
        message: `OpenSky Network live ADS-B feed returned HTTP ${res.status} (often due to anonymous rate limits). Configure OPENSKY_USERNAME/OPENSKY_PASSWORD or retry shortly — no aircraft positions were fabricated.`,
        checkedAt: new Date().toISOString(),
      };
    }

    const data = (await res.json()) as {
      states?: Array<Array<string | number | boolean | null>> | null;
    };
    const states = Array.isArray(data.states) ? data.states : [];

    const aircraft: PilotLiveAircraft[] = states
      .filter((s) => typeof s[5] === 'number' && typeof s[6] === 'number')
      .slice(0, 20)
      .map((s) => {
        const alt = typeof s[7] === 'number' ? Math.round(s[7]) : typeof s[13] === 'number' ? Math.round(s[13]) : null;
        const velMs = typeof s[9] === 'number' ? s[9] : null;
        return {
          icao24: String(s[0] ?? ''),
          callsign: String(s[1] ?? '').trim() || String(s[0] ?? '').toUpperCase(),
          originCountry: String(s[2] ?? 'Unknown'),
          lon: Number(s[5]),
          lat: Number(s[6]),
          altitudeM: alt,
          velocityKmh: velMs !== null ? Math.round(velMs * 3.6) : null,
          headingDeg: typeof s[10] === 'number' ? Math.round(s[10]) : null,
          onGround: Boolean(s[8]),
        };
      });

    return {
      airportCode: ap.code,
      city: ap.city,
      source: 'live',
      aircraft,
      message:
        aircraft.length > 0
          ? `Detected ${aircraft.length} live ADS-B aircraft near ${ap.city} (${ap.code}) via OpenSky Network.`
          : `OpenSky Network responded successfully, with 0 airborne ADS-B tracks currently reported inside the ${ap.city} (${ap.code}) bounding box.`,
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return {
      airportCode: ap.code,
      city: ap.city,
      source: 'unavailable',
      aircraft: [],
      message: `Live ADS-B tracking feed (OpenSky Network) is currently unreachable for ${ap.city} (${ap.code}). No fictional live aircraft locations are shown.`,
      checkedAt: new Date().toISOString(),
    };
  }
}

export function buildRouteFlightCards(
  origin: string,
  destination: string,
  parsed: PilotParsedQuery,
): { flights: PilotFlightCard[]; providerMode: 'live' | 'demo' } {
  const o = origin.toUpperCase();
  const d = destination.toUpperCase();
  const hasLiveProvider = Boolean(
    (process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET) ||
      process.env.DUFFEL_API_TOKEN,
  );
  const travelDate = parsed.filterHints.tomorrow ? getTomorrowIso() : getTodayIso();

  const cards: PilotFlightCard[] = [];

  // 1. Pull matching Digital Twin flights
  for (const dt of DIGITAL_TWIN_FLIGHTS) {
    if (dt.origin === o && dt.destination === d) {
      const carrier = TICKET_CARRIERS.find((c) => c.code === dt.airlineIata);
      cards.push({
        id: dt.id,
        flightNumber: dt.flightNumber,
        airlineCode: dt.airlineIata,
        airlineName: dt.airlineName,
        linkedAirlineId: dt.linkedAirlineId,
        accentColor: carrier?.accent ?? '#38bdf8',
        origin: dt.origin,
        destination: dt.destination,
        departureTime: dt.scheduledTime,
        arrivalTime: dt.estimatedTime !== '—' ? dt.estimatedTime : '—',
        durationMinutes: 90,
        durationLabel: 'Schedule ref',
        stops: 0,
        aircraft: dt.aircraft,
        status: dt.status,
        delayMinutes: dt.delayMinutes,
        reason: dt.reason,
        dataSource: 'demo',
      });
    }
  }

  // 2. Pull matching Global Recovery flights
  for (const fl of FLIGHTS) {
    if (fl.origin === o && fl.destination === d) {
      const airline = AIRLINES.find((a) => a.id === fl.airlineId);
      const already = cards.some((c) => c.flightNumber === fl.flightNumber);
      if (already) continue;
      cards.push({
        id: fl.id,
        flightNumber: fl.flightNumber,
        airlineCode: airline?.iata ?? fl.flightNumber.slice(0, 2),
        airlineName: airline?.name ?? 'Carrier',
        linkedAirlineId: fl.airlineId,
        accentColor: airline?.livery.tailAccent ?? '#38bdf8',
        origin: fl.origin,
        destination: fl.destination,
        departureTime: fl.scheduledDeparture,
        arrivalTime: fl.scheduledArrival,
        durationMinutes: Math.round((fl.distanceKm / 820) * 60 + 32),
        durationLabel: formatDurationLabel(Math.round((fl.distanceKm / 820) * 60 + 32)),
        stops: 0,
        aircraft: fl.aircraftModel,
        status: fl.status.toUpperCase(),
        delayMinutes: fl.delayMinutes,
        reason: fl.reason,
        dataSource: 'demo',
      });
    }
  }

  // 3. Fill with AeroNexus Ticket Intelligence route schedule offers (clearly labeled DEMO DATA)
  const { offers } = searchDemoTicketOffers({
    origin: o,
    destination: d,
    departureDate: travelDate,
    tripType: 'one-way',
    cabinClass: 'Economy',
  });

  for (const offer of offers) {
    if (cards.some((c) => c.flightNumber === offer.flightNumber)) continue;
    if (parsed.filterHints.directOnly && offer.stops > 0) continue;
    cards.push({
      id: offer.id,
      flightNumber: offer.flightNumber,
      airlineCode: offer.airlineCode,
      airlineName: offer.airlineName,
      linkedAirlineId: offer.linkedAirlineId,
      accentColor: offer.airlineAccent,
      origin: offer.origin,
      destination: offer.destination,
      departureTime: offer.departureTime,
      arrivalTime: offer.arrivalTime,
      durationMinutes: offer.durationMinutes,
      durationLabel: formatDurationLabel(offer.durationMinutes),
      stops: offer.stops,
      stopAirport: offer.stopAirport,
      aircraft: offer.aircraft,
      status: 'SCHEDULED (DEMO)',
      dataSource: 'demo',
    });
  }

  // Apply earliest sorting if requested
  if (parsed.filterHints.earliest || parsed.filterHints.next) {
    cards.sort((a, b) => a.departureTime.localeCompare(b.departureTime));
  }

  return {
    flights: cards.slice(0, 8),
    providerMode: hasLiveProvider ? 'live' : 'demo',
  };
}

export function buildAirportCard(code: string): PilotAirportCard | null {
  const ap = getDigitalTwinAirport(code);
  if (!ap) return null;
  const intlCount = ap.connections.filter((c) => {
    const target = getDigitalTwinAirport(c);
    return target && target.country !== ap.country;
  }).length;
  const domCount = ap.connections.length - intlCount;

  const operationsLabel =
    intlCount > 0 && domCount > 0
      ? `Domestic & International (${domCount} dom · ${intlCount} intl routes)`
      : intlCount > 0
      ? `International Operations (${intlCount} connected hubs)`
      : `Domestic Operations (${domCount} connected hubs)`;

  return {
    code: ap.code,
    icao: ap.icao,
    name: ap.name,
    city: ap.city,
    country: ap.country,
    region: ap.region,
    timezone: ap.timezone,
    elevationM: ap.elevationM,
    terminals: ap.terminals,
    runways: ap.runways,
    annualPassengersLabel: ap.annualPassengersLabel,
    operationsLabel,
    connections: ap.connections,
    facilities: ['Check-in & Self-Baggage Drop', 'Security & Priority Lanes', 'Passenger Lounges', 'Dining & Retail', 'Ground Transit & Rideshare'],
    operationalStatus: ap.operationalStatus,
  };
}

export function buildAirlineCard(airlineIdOrCode: string): PilotAirlineCard | null {
  const key = airlineIdOrCode.toLowerCase();
  const profile = AIRLINES.find((a) => a.id === key || a.iata.toLowerCase() === key);
  if (profile) {
    return {
      id: profile.id,
      code: profile.iata,
      icao: profile.icao,
      name: profile.name,
      country: profile.country,
      headquarters: profile.headquarters,
      alliance: profile.alliance,
      hubs: profile.hubs,
      fleet: profile.fleet.map((f) => f.model),
      routes: profile.popularDestinations,
      has3DViewer: true,
    };
  }

  const carrier = TICKET_CARRIERS.find(
    (c) => c.code.toLowerCase() === key || c.name.toLowerCase().replace(/\s+/g, '') === key,
  );
  if (carrier) {
    return {
      id: carrier.linkedAirlineId,
      code: carrier.code,
      name: carrier.name,
      country: carrier.scope === 'india' ? 'India' : 'International',
      hubs: carrier.scope === 'india' ? ['DEL', 'BOM', 'BLR', 'HYD'] : ['Global Hubs'],
      fleet: Array.from(new Set([carrier.aircraftShort, carrier.aircraftLong])),
      routes:
        carrier.scope === 'india'
          ? ['DEL', 'BOM', 'BLR', 'HYD', 'MAA', 'TIR', 'VTZ']
          : ['DXB', 'LHR', 'SIN', 'DEL', 'JFK'],
      has3DViewer: Boolean(carrier.linkedAirlineId),
    };
  }
  return null;
}

export function buildHistoricalNotice(origin?: string, destination?: string): PilotHistoricalNotice {
  const hasProvider = Boolean(
    process.env.AVIATIONSTACK_API_KEY || process.env.FLIGHTAWARE_API_KEY,
  );
  const routeLabel = origin && destination ? `${origin} → ${destination}` : 'Selected Route';

  if (hasProvider) {
    return {
      routeLabel,
      period: 'Last 3 Months',
      providerConnected: true,
      message: `Historical provider key detected, though automated 90-day aggregation for ${routeLabel} is not yet enabled in this endpoint. Verify official airline/provider records directly.`,
      requiredMetrics: ['Historical flight logs', 'Monthly frequency', 'Average delays', 'Cancellation counts', 'On-time performance'],
    };
  }

  return {
    routeLabel,
    period: 'Last 3 Months (90 Days)',
    providerConnected: false,
    message: `A real 3-month historical flight data provider (e.g., AviationStack or FlightAware) is not currently connected for ${routeLabel}. To preserve data integrity, AeroNexus Pilot never invents historical flight records, delays, cancellation counts, or monthly on-time percentages.`,
    requiredMetrics: [
      'Operating airlines & flight frequency',
      'Average delay minutes per month',
      'Cancelled flight records',
      'On-time performance (%)',
      '3-month comparative trends',
    ],
  };
}

export interface PilotEnrichmentResult {
  parsed: PilotParsedQuery;
  weatherCards: PilotWeatherCard[];
  flightCards: PilotFlightCard[];
  airportCard: PilotAirportCard | null;
  airlineCard: PilotAirlineCard | null;
  liveAircraft: PilotLiveAircraftPayload | null;
  historicalNotice: PilotHistoricalNotice | null;
  mapAction?: PilotMapAction;
  expression: PilotExpression;
  suggestions: string[];
  promptContextBlock: string;
}

export async function gatherPilotEnrichment(
  latestQuery: string,
  prevContext: PilotConversationContext,
): Promise<PilotEnrichmentResult> {
  const parsed = parsePilotQuery(latestQuery, prevContext);

  const weatherTasks: Array<Promise<PilotWeatherCard | null>> = [];
  if (parsed.weatherAirportCodes.length === 2) {
    weatherTasks.push(fetchLiveWeatherCard(parsed.weatherAirportCodes[0], 'Departure'));
    weatherTasks.push(fetchLiveWeatherCard(parsed.weatherAirportCodes[1], 'Destination'));
  } else if (parsed.weatherAirportCodes.length === 1) {
    const code = parsed.weatherAirportCodes[0];
    const role: 'Departure' | 'Destination' | 'Station' =
      parsed.updatedContext.lastOrigin === code
        ? 'Departure'
        : parsed.updatedContext.lastDestination === code
        ? 'Destination'
        : 'Station';
    weatherTasks.push(fetchLiveWeatherCard(code, role));
  }

  const liveTrackTask =
    parsed.isLiveTrackingQuery && parsed.airportCode
      ? fetchLiveAircraftAroundAirport(parsed.airportCode)
      : Promise.resolve(null);

  const [weatherResults, liveAircraft] = await Promise.all([
    Promise.all(weatherTasks),
    liveTrackTask,
  ]);
  const weatherCards = weatherResults.filter((w): w is PilotWeatherCard => w !== null);

  let flightCards: PilotFlightCard[] = [];
  let providerMode: 'live' | 'demo' = 'demo';
  if (parsed.origin && parsed.destination && (parsed.isFlightSearch || parsed.isAirlineInfo)) {
    const res = buildRouteFlightCards(parsed.origin, parsed.destination, parsed);
    flightCards = res.flights;
    providerMode = res.providerMode;
  }

  const airportCard =
    parsed.isAirportInfo && parsed.airportCode ? buildAirportCard(parsed.airportCode) : null;

  const airlineLookupKey = parsed.airlineId ?? (parsed.isAirlineInfo && !parsed.origin ? parsed.updatedContext.lastAirlineId : undefined);
  const airlineCard =
    airlineLookupKey && (parsed.isAirlineInfo || Boolean(parsed.airlineId))
      ? buildAirlineCard(airlineLookupKey)
      : null;

  const historicalNotice = parsed.isHistoricalQuery
    ? buildHistoricalNotice(parsed.origin, parsed.destination)
    : null;

  const hasWeatherAlert = weatherCards.some((w) => w.alerts.length > 0 || w.suitabilityLevel === 'advisory');
  const hasDelayedOrCancelled = flightCards.some((f) => /DELAYED|CANCELLED/i.test(f.status));
  const expression = pickPilotExpression({
    hasWeatherAlert,
    hasDelayedOrCancelled,
    isHistoricalUnavailable: Boolean(historicalNotice && !historicalNotice.providerConnected),
    isLiveTrackingEmpty: Boolean(liveAircraft && (liveAircraft.source === 'unavailable' || liveAircraft.aircraft.length === 0)),
    hasRouteResults: flightCards.length > 0,
    hasAirlineOrAirport: Boolean(airportCard || airlineCard),
  });

  // Contextual follow-up chips
  const suggestions: string[] = [];
  if (parsed.origin && parsed.destination) {
    if (!parsed.isAirlineInfo) suggestions.push('Which airlines operate this route?');
    if (!parsed.isWeatherQuery) suggestions.push(`What is the weather in ${getPilotAirportByCode(parsed.destination)?.city ?? parsed.destination}?`);
    suggestions.push('Is it suitable for flying?');
    suggestions.push('Show me the aircraft.');
  } else if (parsed.airportCode) {
    const city = getPilotAirportByCode(parsed.airportCode)?.city ?? parsed.airportCode;
    suggestions.push(`Show flights from ${city} to Delhi`);
    suggestions.push(`Aircraft flying over ${city}`);
  } else {
    suggestions.push('Show flights from Tirupati to Hyderabad');
    suggestions.push('Weather at Hyderabad Airport');
    suggestions.push('Tell me about Emirates');
  }

  // Build authoritative grounded context block for Gemini
  const blocks: string[] = [];
  if (parsed.usedContextCarryOver) {
    blocks.push(
      `CONVERSATION CONTEXT CARRIED OVER: Active route ${parsed.origin ?? 'none'} -> ${parsed.destination ?? 'none'}, station ${parsed.airportCode ?? 'none'}.`,
    );
  }
  if (flightCards.length > 0) {
    blocks.push(
      `AVAILABLE ROUTE SCHEDULES (${providerMode === 'live' ? 'LIVE PROVIDER' : 'CLEARLY LABELED DEMO DATA — live AMADEUS/DUFFEL provider not connected'}) for ${parsed.origin} -> ${parsed.destination}:\n${flightCards
        .map(
          (f) =>
            `- ${f.flightNumber} | ${f.airlineName} (${f.airlineCode}) | ${f.origin}->${f.destination} | Dep ${f.departureTime} Arr ${f.arrivalTime} | ${f.durationLabel} | ${f.stops === 0 ? 'Direct' : `${f.stops} stop via ${f.stopAirport}`} | Aircraft: ${f.aircraft} | Status: ${f.status}${f.delayMinutes ? ` (+${f.delayMinutes}m)` : ''}`,
        )
        .join('\n')}`,
    );
  }
  if (weatherCards.length > 0) {
    blocks.push(
      `LIVE OPEN-METEO WEATHER TELEMETRY:\n${weatherCards
        .map(
          (w) =>
            `- [${w.role}] ${w.code} (${w.city} — ${w.airportName}) [source=${w.source}]: ${
              w.source === 'live'
                ? `${w.temperatureC}°C, ${w.condition}, Wind ${w.windSpeedKmh} km/h ${w.windDirection}, Visibility ${w.visibilityKm} km, Humidity ${w.humidityPercent}%, Cloud ${w.cloudCoverPercent}%, Rain Prob ${w.rainProbabilityPercent}%, Alerts: ${w.alerts.join('; ') || 'None'}. Aviation note: ${w.suitabilitySummary}`
                : w.suitabilitySummary
            }`,
        )
        .join('\n')}`,
    );
  }
  if (airportCard) {
    blocks.push(
      `AIRPORT PROFILE: ${airportCard.name} (IATA: ${airportCard.code}, ICAO: ${airportCard.icao}), ${airportCard.city}, ${airportCard.country}, Elevation ${airportCard.elevationM}m, Terminals: ${airportCard.terminals.join(', ')}, Runways: ${airportCard.runways.map((r) => `${r.id} (${r.lengthM}m ${r.surface})`).join(', ')}, Ops: ${airportCard.operationsLabel}, Connections: ${airportCard.connections.join(', ')}.`,
    );
  }
  if (airlineCard) {
    blocks.push(
      `AIRLINE PROFILE: ${airlineCard.name} (IATA: ${airlineCard.code}${airlineCard.icao ? `, ICAO: ${airlineCard.icao}` : ''}), Country: ${airlineCard.country}${airlineCard.alliance ? `, Alliance: ${airlineCard.alliance}` : ''}, Hubs: ${airlineCard.hubs.join(', ')}, Fleet: ${airlineCard.fleet.join(', ')}, Popular Routes: ${airlineCard.routes.join(', ')}.`,
    );
  }
  if (liveAircraft) {
    blocks.push(
      `LIVE ADS-B TRACKING (${liveAircraft.airportCode} / ${liveAircraft.city}, source=${liveAircraft.source}): ${liveAircraft.message}${
        liveAircraft.aircraft.length > 0
          ? `\n${liveAircraft.aircraft
              .slice(0, 8)
              .map(
                (a) =>
                  `- ${a.callsign} (${a.originCountry}) Alt: ${a.altitudeM ?? 'N/A'}m | Speed: ${a.velocityKmh ?? 'N/A'} km/h | Hdg: ${a.headingDeg ?? 'N/A'}°`,
              )
              .join('\n')}`
          : ''
      }`,
    );
  }
  if (historicalNotice) {
    blocks.push(
      `3-MONTH HISTORICAL DATA CHECK (${historicalNotice.routeLabel}): providerConnected=${historicalNotice.providerConnected}. ${historicalNotice.message} NEVER invent historical records, averages, delays, or cancellations.`,
    );
  }
  if (parsed.mapAction) {
    blocks.push(
      `MAP INTEGRATION: The AeroNexus UI can automatically zoom the existing map (${parsed.mapAction.type}: ${parsed.mapAction.label}). Acknowledge warmly that you're bringing it up on the map.`,
    );
  }

  return {
    parsed,
    weatherCards,
    flightCards,
    airportCard,
    airlineCard,
    liveAircraft,
    historicalNotice,
    mapAction: parsed.mapAction,
    expression,
    suggestions: suggestions.slice(0, 4),
    promptContextBlock: blocks.join('\n\n'),
  };
}

export function getQuickAirportListForPrompt(): string {
  return DIGITAL_TWIN_AIRPORTS.map((a) => `${a.code} (${a.city})`).join(', ');
}

export type KnowledgeCategory =
  | 'project'
  | 'digital-twin'
  | 'tickets'
  | 'airlines'
  | 'recovery'
  | 'architecture'
  | 'aerospace'
  | 'aviation'
  | 'space';

export interface KnowledgeChunk {
  id: string;
  title: string;
  category: KnowledgeCategory;
  tags: string[];
  content: string;
}

export interface RetrievedChunk {
  id: string;
  title: string;
  category: KnowledgeCategory;
  content: string;
  score: number;
}

export interface PluginFlags {
  digitalTwin?: boolean;
  tickets?: boolean;
  weather?: boolean;
  airlines?: boolean;
}

export interface AirportWeatherLookup {
  code: string;
  city: string;
  name: string;
  lat: number;
  lon: number;
}

const KNOWN_AIRPORTS_FOR_WEATHER: AirportWeatherLookup[] = [
  { code: 'HYD', city: 'Hyderabad', name: 'Rajiv Gandhi International Airport', lat: 17.2403, lon: 78.4294 },
  { code: 'DEL', city: 'Delhi', name: 'Indira Gandhi International Airport', lat: 28.5562, lon: 77.1000 },
  { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj International Airport', lat: 19.0896, lon: 72.8656 },
  { code: 'BLR', city: 'Bengaluru', name: 'Kempegowda International Airport', lat: 13.1986, lon: 77.7066 },
  { code: 'MAA', city: 'Chennai', name: 'Chennai International Airport', lat: 12.9941, lon: 80.1709 },
  { code: 'CCU', city: 'Kolkata', name: 'Netaji Subhas Chandra Bose International Airport', lat: 22.6547, lon: 88.4467 },
  { code: 'COK', city: 'Kochi', name: 'Cochin International Airport', lat: 10.1520, lon: 76.4019 },
  { code: 'AMD', city: 'Ahmedabad', name: 'Sardar Vallabhbhai Patel International Airport', lat: 23.0772, lon: 72.6347 },
  { code: 'PNQ', city: 'Pune', name: 'Pune Airport', lat: 18.5822, lon: 73.9197 },
  { code: 'GOI', city: 'Goa', name: 'Goa International Airport', lat: 15.3808, lon: 73.8314 },
  { code: 'JAI', city: 'Jaipur', name: 'Jaipur International Airport', lat: 26.8242, lon: 75.8122 },
  { code: 'LKO', city: 'Lucknow', name: 'Chaudhary Charan Singh International Airport', lat: 26.7606, lon: 80.8893 },
  { code: 'VTZ', city: 'Visakhapatnam', name: 'Visakhapatnam Airport', lat: 17.7212, lon: 83.2245 },
  { code: 'DXB', city: 'Dubai', name: 'Dubai International Airport', lat: 25.2532, lon: 55.3657 },
  { code: 'SIN', city: 'Singapore', name: 'Singapore Changi Airport', lat: 1.3644, lon: 103.9915 },
  { code: 'DOH', city: 'Doha', name: 'Hamad International Airport', lat: 25.2731, lon: 51.6081 },
  { code: 'LHR', city: 'London', name: 'London Heathrow Airport', lat: 51.4700, lon: -0.4543 },
  { code: 'CDG', city: 'Paris', name: 'Paris Charles de Gaulle Airport', lat: 49.0097, lon: 2.5479 },
  { code: 'FRA', city: 'Frankfurt', name: 'Frankfurt Airport', lat: 50.0379, lon: 8.5622 },
  { code: 'JFK', city: 'New York', name: 'John F. Kennedy International Airport', lat: 40.6413, lon: -73.7781 },
  { code: 'LAX', city: 'Los Angeles', name: 'Los Angeles International Airport', lat: 33.9416, lon: -118.4085 },
  { code: 'ORD', city: 'Chicago', name: 'O\'Hare International Airport', lat: 41.9742, lon: -87.9073 },
  { code: 'HND', city: 'Tokyo', name: 'Tokyo Haneda Airport', lat: 35.5494, lon: 139.7798 },
  { code: 'SYD', city: 'Sydney', name: 'Sydney Airport', lat: -33.9399, lon: 151.1753 },
];

export const AERONEXUS_KNOWLEDGE: KnowledgeChunk[] = [
  {
    id: 'proj-overview',
    title: 'AeroNexus / SkyNex Platform Overview',
    category: 'project',
    tags: ['aeronexus', 'skynex', 'overview', 'objectives', 'introduction', 'platform', 'modules'],
    content:
      'AeroNexus (SkyNex) is an advanced global aviation intelligence and airport digital twin platform. Its primary objective is to unify real-time airport visualization, interactive world and India flight mapping, AI-assisted flight delay analysis, dynamic flight ticket intelligence, airline fleet exploration with 3D aircraft models, and coordinated passenger disruption recovery into one cohesive workspace. Key top-level modules include: Overview, AeroNexus AI, Airport Digital Twin, Ticket Details, Flight Map, Passenger Management (Smart Passenger Recovery & Airline Explorer), AI Recovery Center, and Airport Network. AeroNexus also opens with an exact 8-second cinematic 3D "AERO NEXUS" intro animation featuring morphing metallic particles, digital runway illumination, radar scanning, and aircraft flythrough (replayable anytime via "Replay 3D Intro").',
  },
  {
    id: 'proj-architecture',
    title: 'System Architecture & Technology Stack',
    category: 'architecture',
    tags: ['architecture', 'tech', 'stack', 'react', 'vite', 'express', 'threejs', 'leaflet', 'gemini', 'rag', 'backend', 'api'],
    content:
      'AeroNexus is built on a full-stack TypeScript architecture: React 19 + Vite 8 + Tailwind CSS v4 on the frontend, paired with a Node.js Express server (server.ts) on port 3000. 3D visualization (the 8-second AERO NEXUS intro, 3D Terminal View, 3D Airport Experience, and 360-degree Airline Aircraft Viewer with custom procedural livery textures) is powered by Three.js/WebGL. Interactive geographical maps (World Map and India Map) use Leaflet with great-circle arc calculations and animated aircraft markers. AI intelligence runs securely server-side through the @google/genai SDK (Gemini Interactions API, gemini-helium) so API keys are never exposed in the browser. AeroNexus AI uses Retrieval-Augmented Generation (RAG) with cosine-similarity vector scoring over curated platform and aerospace docs, optional Google Search grounding, multimodal photo/document inputs, and SSE streaming. Weather data proxies live from Open-Meteo with zero API key needed.',
  },
  {
    id: 'twin-overview',
    title: 'Airport Digital Twin Module',
    category: 'digital-twin',
    tags: ['digital twin', 'airport', 'map', 'world map', 'india map', 'terminal', '3d', 'weather', 'delays', 'routes', 'info', 'navigation'],
    content:
      'The Airport Digital Twin is an interactive virtual representation of global and Indian airports with 8 integrated sub-sections: (1) MAP with selectable World Map (default, showing major hubs across Asia, Europe, North America, South America, Africa, and Australia) and India Map (all 13 major Indian airports including HYD, DEL, BOM, BLR, MAA, CCU, COK, AMD, PNQ, GOI, JAI, LKO, VTZ) featuring animated great-circle flight routes and moving aircraft markers; (2) LIVE FLIGHTS showing departures/arrivals (clearly labeled demo schedule data); (3) AIRPORT WEATHER pulling live conditions from Open-Meteo (temperature, wind, visibility, humidity, cloud cover, rain probability, operational advisories) with labeled demo fallback if unreachable; (4) FLIGHT DELAYS with AI delay risk analysis; (5) TERMINAL VIEW (interactive 3D terminal with 9 navigable zones); (6) 3D AIRPORT EXPERIENCE (runways, control tower, apron, taxiways, aircraft); (7) FLIGHT ROUTES; and (8) AIRPORT INFORMATION (detailed 8-section Airport Info slide).',
  },
  {
    id: 'ticket-intelligence',
    title: 'Global AI Flight Ticket Intelligence System',
    category: 'tickets',
    tags: ['ticket', 'price', 'pricing', 'fare', 'calendar', 'currency', 'inr', 'alert', 'cabin', 'comparison', 'booking'],
    content:
      'Ticket Details provides dynamic flight ticket intelligence connecting every supported airport on the World Map and India Map. Users can search one-way or round-trip routes across departure/destination airports, travel dates, passengers, cabin classes (Economy, Premium Economy, Business, First Class), and preferred airlines. Instead of a fixed static price per airport, fares dynamically reflect route distance, travel date, airline, cabin class, and 6 fare categories (Basic Economy, Saver Fare, Standard Fare, Flexi Fare, Refundable Ticket, Non-refundable Ticket). Default currency is INR (with multi-currency conversion to USD, EUR, GBP, AED, SGD). Features include a 1/2/7/15/30-day color-coded price calendar, side-by-side airline comparison, interactive SVG price history charts, persistent Smart Fare Alerts, server-side Gemini AI fare analysis, and redirects to official airline booking sites. When no Amadeus or Duffel live API key is configured, the system honestly displays a DEMO DATA banner.',
  },
  {
    id: 'passenger-recovery',
    title: 'Smart Passenger Recovery & Airline Explorer',
    category: 'recovery',
    tags: ['recovery', 'cancelled', 'delayed', 'alternative', 'rebooking', 'passenger', 'airline explorer', 'draft'],
    content:
      'Located inside Passenger Management, Smart Passenger Recovery & Airline Explorer consolidates three interactive tabs: (1) Cancelled Flights (flight number, airline logo, route, scheduled times, cancellation reason, affected passenger count, recovery options, prominent Find Alternative Flights button); (2) Delayed Flights (scheduled vs estimated times, delay duration, reason, operational impact); and (3) Alternative Flights & Rebooking (cross-airline route search, duration, stops, estimated fare, seat availability estimates, and Rebooking Draft creation requiring operator approval). Clicking any airline opens the Airline Profile Modal with headquarters, alliance, fleet specs, hubs, history, and an interactive 360-degree Three.js aircraft viewer.',
  },
  {
    id: 'ai-recovery-center',
    title: 'AI Recovery Center & Delay Prediction',
    category: 'recovery',
    tags: ['ai recovery', 'delay prediction', 'flight delay', 'multi-agent', 'resolution', 'how does', 'prediction'],
    content:
      'AI Flight Delay Prediction & Recovery in AeroNexus coordinates three specialized analytical perspectives: (1) Flight Delay Agent (evaluates weather conditions such as wind, fog, visibility, thunderstorms, plus congestion, turnaround risk, and severity level: Low, Moderate, High, Critical); (2) Passenger Agent (assesses affected passenger volume, priority segments like tight connections, and drafts clear passenger advisories); and (3) Resolution Agent (ranks alternative flight options by suitability such as Best Match, Fastest Recovery, Lowest Fare, or High Capacity, listing items requiring operator approval). All predictive estimates are clearly distinguished from confirmed airline updates, and AeroNexus never claims to issue live tickets automatically.',
  },
  {
    id: 'airlines-hubs',
    title: 'Supported Airlines & Global Airport Network',
    category: 'airlines',
    tags: ['airline', 'airlines', 'hub', 'hubs', 'emirates', 'singapore', 'qatar', 'lufthansa', 'delta', 'british', 'ana', 'qantas', 'air france', 'united', 'fleet'],
    content:
      'AeroNexus includes detailed Airline Profiles and custom procedural 3D liveries for major global carriers including Emirates (EK), Singapore Airlines (SQ), Qatar Airways (QR), Lufthansa (LH), Delta Air Lines (DL), British Airways (BA), All Nippon Airways (NH), Qantas (QF), Air France (AF), and United Airlines (UA), covering fleet families such as Airbus A380, Boeing 777, Boeing 747, and Airbus A321neo. The Airport Network view lets operators inspect regional hub status, runway counts, weather advisories, and launch route searches directly from any hub.',
  },
  {
    id: 'aero-aerodynamics',
    title: 'Aerospace Engineering: Aerodynamics & Flight Mechanics',
    category: 'aerospace',
    tags: ['aerospace', 'engineering', 'aerodynamics', 'lift', 'drag', 'thrust', 'weight', 'bernoulli', 'airfoil', 'flight mechanics', 'mach', 'structures'],
    content:
      'Aerospace engineering spans aeronautical (within the atmosphere) and astronautical (space) engineering. Four fundamental forces govern aircraft flight: Lift (generated by airfoil pressure differential and downward airflow deflection per Bernoulli and Newton laws), Weight (gravity), Thrust (propulsion), and Drag (parasitic + induced). Aircraft structures balance extreme strength-to-weight ratios using aluminum-lithium alloys, titanium, and carbon-fiber reinforced polymers (CFRP) in semi-monocoque fuselages and torsion-box wings. Flight mechanics analyzes static/dynamic stability and control across three axes: Roll (ailerons), Pitch (elevators), and Yaw (rudder). Key disciplines also include avionics (fly-by-wire, glass cockpits, INS/GNSS, TCAS, ADS-B) and propulsion.',
  },
  {
    id: 'aero-engines',
    title: 'Aircraft Engines & Propulsion Systems',
    category: 'aerospace',
    tags: ['engine', 'engines', 'turbofan', 'jet', 'propulsion', 'turbine', 'compressor', 'bypass', 'afterburner', 'rocket', 'turboprop'],
    content:
      'Modern commercial airliners predominantly use high-bypass turbofan jet engines operating on the Brayton cycle: Intake -> Fan -> Low/High-Pressure Compressors -> Combustor -> High/Low-Pressure Turbines -> Nozzle. Most thrust (70–90% in high-bypass engines like GE9X, Rolls-Royce Trent XWB, or CFM LEAP) comes from the large front fan accelerating bypass air around the hot core, improving fuel efficiency and lowering noise. Other aircraft propulsion types include turbojets (high-speed/legacy), turboprops (regional efficiency), turboshafts (helicopters), and emerging electric/hybrid-electric or hydrogen-combustion concepts. Rocket propulsion carries both fuel and oxidizer (chemical liquid/solid/hybrid, cryogenic LOX/LH2, methalox) to operate in the vacuum of space, governed by the Tsiolkovsky rocket equation: Δv = Isp · g0 · ln(m0 / mf).',
  },
  {
    id: 'aviation-ops',
    title: 'Airport Navigation, ATC & Aviation Operations',
    category: 'aviation',
    tags: ['airport navigation', 'navigation', 'atc', 'runway', 'taxiway', 'ils', 'vor', 'gnss', 'ads-b', 'iata', 'icao', 'boarding', 'baggage', 'terminal'],
    content:
      'Airport navigation combines airside guidance (for pilots and ground vehicles) and landside/terminal wayfinding (for passengers). Airside navigation relies on standardized runway numbering (magnetic heading rounded to nearest 10 degrees, e.g., 27L/09R), taxiway signage (yellow/black markings), Approach/PAPI lighting, Instrument Landing Systems (ILS CAT I–III for low-visibility autoland), Surface Movement Radar (SMR), and A-SMGCS. In-flight navigation integrates GNSS/GPS, Inertial Reference Systems (IRS), VOR/DME radio beacons, FMS (Flight Management System), and ADS-B surveillance under Air Traffic Control (ATC) phases: Clearance Delivery, Ground, Tower, Departure/Approach, and Area Control Center (En-route). Airports use unique 3-letter IATA codes for passengers/ticketing (e.g., HYD, DEL, LHR) and 4-letter ICAO codes for flight operations (e.g., VOHS, VIDP, EGLL).',
  },
  {
    id: 'space-isro',
    title: 'ISRO Missions & Indian Space Program',
    category: 'space',
    tags: ['isro', 'india', 'space', 'chandrayaan', 'mangalyaan', 'gaganyaan', 'aditya', 'pslv', 'lvm3', 'sslv', 'lunar', 'mars'],
    content:
      'ISRO (Indian Space Research Organisation, founded 1969, headquarters Bengaluru) is globally recognized for cost-effective, high-reliability space missions. Landmark milestones include: Aryabhata (1975, first Indian satellite); Chandrayaan-1 (2008, confirmed water ice signatures on the Moon); Mangalyaan / Mars Orbiter Mission (2013, first nation to reach Mars orbit on its maiden attempt); Chandrayaan-2 (2019, high-resolution lunar orbiter); Chandrayaan-3 (August 2023, historic soft landing near the Moon\'s South Pole with Vikram lander and Pragyan rover, making India the 4th nation to soft-land on the Moon and 1st near the South Pole); Aditya-L1 (2023, solar observatory at Sun-Earth Lagrange Point L1); and XPoSat (2024, X-ray polarimetry). Core launch vehicles include PSLV (workhorse Polar Satellite Launch Vehicle), GSLV Mk II, LVM3 (heavy-lift launcher for Chandrayaan-3 & Gaganyaan), and SSLV. Upcoming flagship missions include the Gaganyaan human spaceflight program and Bharatiya Antariksh Station roadmap.',
  },
  {
    id: 'space-global',
    title: 'NASA, SpaceX, Satellites & Orbital Mechanics',
    category: 'space',
    tags: ['nasa', 'spacex', 'starship', 'falcon', 'artemis', 'jwst', 'iss', 'satellite', 'orbit', 'orbital', 'mars', 'moon', 'space station'],
    content:
      'Global space exploration unites agencies and commercial innovators: NASA leads the Artemis lunar program, operates the James Webb Space Telescope (JWST) at L2, Perseverance rover & Ingenuity legacy on Mars, and Voyager interstellar probes. SpaceX pioneered orbital booster reusability with Falcon 9/Falcon Heavy, Dragon crew/cargo spacecraft, Starlink LEO broadband constellation, and the super-heavy reusable Starship system. Key Earth orbits include LEO (Low Earth Orbit, ~160–2,000 km: ISS, Starlink, Earth observation), MEO (Medium Earth Orbit, ~2,000–35,786 km: GPS/NavIC/Galileo), GEO (Geostationary Orbit, 35,786 km: weather & comms), and SSO (Sun-Synchronous Orbit for consistent lighting). Orbital maneuvers follow Kepler\'s laws and Hohmann transfer orbits.',
  },
  {
    id: 'usage-guide',
    title: 'How to Use AeroNexus Features (Quick Guide)',
    category: 'project',
    tags: ['how to use', 'guide', 'help', 'tutorial', 'find flight', 'open 3d', 'open map', 'check weather'],
    content:
      'Quick navigation guide for AeroNexus: (1) Open "Airport Digital Twin" from the left sidebar to switch between World Map and India Map, click any airport marker to inspect its 8-section Airport Info slide, view Live Flights, Open-Meteo Weather, AI Delays, 3D Terminal View, or 3D Airport Experience. (2) Open "Ticket Details" to compare fares dynamically across airports, travel dates, cabin classes, 30-day price calendar, and create Smart Fare Alerts. (3) Open "Passenger Management" to handle Cancelled/Delayed flights, search Alternative Flights, and click any airline to launch the 360° 3D Aircraft Viewer. (4) Open "AI Recovery Center" to run coordinated multi-agent recovery analyses and review pending rebooking drafts. (5) Use "AeroNexus AI" anytime for aerospace Q&A, image/document analysis, web-grounded answers, voice chat, and multilingual support.',
  },
];

const STOP_WORDS = new Set([
  'the', 'is', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'on', 'with', 'at', 'by', 'from',
  'as', 'it', 'its', 'that', 'this', 'are', 'be', 'was', 'were', 'how', 'what', 'why', 'when',
  'where', 'who', 'can', 'could', 'would', 'should', 'do', 'does', 'did', 'tell', 'me', 'about',
  'explain', 'give', 'please', 'my', 'your', 'you', 'we', 'i', 'our', 'their', 'into', 'more',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

// Precompute IDF across our knowledge base chunks for TF-IDF cosine similarity
const docTokenSets = AERONEXUS_KNOWLEDGE.map((chunk) => {
  const combined = `${chunk.title} ${chunk.tags.join(' ')} ${chunk.tags.join(' ')} ${chunk.content}`;
  return tokenize(combined);
});

const dfCounts = new Map<string, number>();
for (const tokens of docTokenSets) {
  const unique = new Set(tokens);
  for (const t of unique) {
    dfCounts.set(t, (dfCounts.get(t) ?? 0) + 1);
  }
}

const docCount = AERONEXUS_KNOWLEDGE.length;

function toTfIdfVector(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const vec = new Map<string, number>();
  const len = Math.max(tokens.length, 1);
  for (const [term, count] of counts.entries()) {
    const df = dfCounts.get(term) ?? 0;
    const idf = Math.log((docCount + 1) / (df + 1)) + 1;
    vec.set(term, (count / len) * idf);
  }
  return vec;
}

const docVectors = docTokenSets.map((tokens) => toTfIdfVector(tokens));

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const val of a.values()) normA += val * val;
  for (const val of b.values()) normB += val * val;
  for (const [k, valA] of a.entries()) {
    const valB = b.get(k);
    if (valB !== undefined) dot += valA * valB;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function retrieveRelevantChunks(
  query: string,
  topK = 4,
  plugins?: PluginFlags,
): RetrievedChunk[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) {
    return AERONEXUS_KNOWLEDGE.slice(0, Math.min(topK, 2)).map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category,
      content: c.content,
      score: 0.1,
    }));
  }

  const qVec = toTfIdfVector(qTokens);
  const qLower = query.toLowerCase();

  const scored: RetrievedChunk[] = AERONEXUS_KNOWLEDGE.map((chunk, idx) => {
    let score = cosineSimilarity(qVec, docVectors[idx]);

    // Exact phrase tag bonus
    for (const tag of chunk.tags) {
      if (qLower.includes(tag)) {
        score += tag.includes(' ') ? 0.25 : 0.08;
      }
    }

    // Plugin boosting so active AeroNexus plugins prioritize matching project knowledge
    if (plugins?.digitalTwin && chunk.category === 'digital-twin') score += 0.06;
    if (plugins?.tickets && chunk.category === 'tickets') score += 0.06;
    if (plugins?.airlines && chunk.category === 'airlines') score += 0.06;

    return {
      id: chunk.id,
      title: chunk.title,
      category: chunk.category,
      content: chunk.content,
      score: Number(score.toFixed(4)),
    };
  });

  return scored
    .filter((item) => item.score >= 0.06)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export function getKnowledgeIndexSummary(): {
  totalChunks: number;
  categories: Record<string, number>;
  documents: Array<{ id: string; title: string; category: KnowledgeCategory }>;
} {
  const categories: Record<string, number> = {};
  for (const chunk of AERONEXUS_KNOWLEDGE) {
    categories[chunk.category] = (categories[chunk.category] ?? 0) + 1;
  }
  return {
    totalChunks: AERONEXUS_KNOWLEDGE.length,
    categories,
    documents: AERONEXUS_KNOWLEDGE.map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category,
    })),
  };
}

export function extractAirportForWeather(query: string): AirportWeatherLookup | null {
  const qUpper = query.toUpperCase();
  const qLower = query.toLowerCase();
  const weatherIntent = /\b(weather|temperature|temp|wind|rain|fog|storm|visibility|forecast|climate|metar)\b/i.test(query);
  if (!weatherIntent) return null;

  for (const ap of KNOWN_AIRPORTS_FOR_WEATHER) {
    const codeRegex = new RegExp(`\\b${ap.code}\\b`);
    if (codeRegex.test(qUpper) || qLower.includes(ap.city.toLowerCase())) {
      return ap;
    }
  }
  return null;
}

export type AirframeType = 'a380' | 'b777' | 'b747' | 'a321neo';

export type FlightStatus = 'On Time' | 'Delayed' | 'Cancelled' | 'Diverted';

export interface FleetEntry {
  model: string;
  airframeType: AirframeType;
  role: string;
  rangeKm: number;
  typicalSeats: number;
  cruisingSpeedKmh: number;
  wingspanM: number;
  lengthM: number;
  engines: string;
}

export interface AirlineLivery {
  fuselageBase: string;
  bellyColor: string;
  tailColor: string;
  tailAccent: string;
  cheatlineColor: string;
  engineColor: string;
  wordmarkColor: string;
  wingletColor: string;
  registration: string;
  tailSymbol: 'emirates' | 'singapore' | 'qatar' | 'lufthansa' | 'delta' | 'british' | 'ana' | 'qantas' | 'airfrance' | 'united';
}

export interface AirlineProfile {
  id: string;
  name: string;
  shortName: string;
  iata: string;
  icao: string;
  country: string;
  headquarters: string;
  established: number;
  type: 'International' | 'Domestic' | 'International & Domestic';
  alliance: string;
  website: string;
  bookingPortalLabel: string;
  hubs: string[];
  popularDestinations: string[];
  history: string;
  introduction: string;
  primaryAircraft: AirframeType;
  fleet: FleetEntry[];
  livery: AirlineLivery;
}

export interface AirportHub {
  code: string;
  name: string;
  city: string;
  country: string;
  region: string;
  lat: number;
  lon: number;
  mapX: number; // 0..1000 equirectangular SVG
  mapY: number; // 0..500 equirectangular SVG
  runways: number;
  weatherNote: string;
  statusNote: 'Normal Operations' | 'Congested' | 'Weather Advisory';
}

export interface FlightRecord {
  id: string;
  flightNumber: string;
  airlineId: string;
  origin: string;
  destination: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  estimatedDeparture?: string;
  estimatedArrival?: string;
  delayMinutes?: number;
  status: FlightStatus;
  reason?: string;
  affectedPassengers: number;
  recoveryOptionsCount: number;
  aircraftModel: string;
  gate?: string;
  terminal?: string;
  distanceKm: number;
  divertedTo?: string;
  isSimulated: true;
}

export interface AlternativeFlight {
  id: string;
  flightNumber: string;
  airlineId: string;
  origin: string;
  destination: string;
  date: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  stops: number;
  stopAirport?: string;
  estimatedFareUsd: number;
  seatsAvailableEstimate: number;
  cabinClass: 'Economy' | 'Premium Economy' | 'Business';
  aircraftModel: string;
  providerLabel: string;
  isSimulated: true;
}

export interface RecoveryAnalysis {
  flightDelayAgent: {
    severityLevel: string;
    summary: string;
    operationalRisk: string;
  };
  passengerAgent: {
    impactSummary: string;
    prioritySegments: string[];
    advisoryDraft: string;
  };
  resolutionAgent: {
    recommendedStrategy: string;
    rankedOptions: Array<{
      flightNumber: string;
      airlineName: string;
      suitabilityLabel: string;
      rationale: string;
    }>;
    operatorApprovalItems: string[];
  };
}

export interface RebookingDraft {
  id: string;
  createdAt: string;
  disruptedFlightNumber?: string;
  selectedFlightNumber: string;
  airlineId: string;
  airlineName: string;
  origin: string;
  destination: string;
  travelDate: string;
  departureTime: string;
  arrivalTime: string;
  estimatedFareUsd: number;
  passengersCount: number;
  status: 'Pending Operator Approval' | 'Approved — Ready for Airline Checkout' | 'Hold — Under Review';
  bookingProviderNote: string;
}

export type SkyNexSection =
  | 'overview'
  | 'aeronexus-ai'
  | 'airport-twin'
  | 'ticket-details'
  | 'flight-map'
  | 'passenger-management'
  | 'ai-recovery'
  | 'airport-network';

export type RecoveryTab = 'cancelled' | 'delayed' | 'alternatives';

export type DigitalTwinTab =
  | 'map'
  | 'live-flights'
  | 'weather'
  | 'delays'
  | 'terminal'
  | 'airport-3d'
  | 'routes'
  | 'tickets'
  | 'info';

export type DigitalTwinFlightStatus =
  | 'ON TIME'
  | 'DELAYED'
  | 'CANCELLED'
  | 'BOARDING'
  | 'LANDED';

export interface AirportWeatherData {
  source: 'live' | 'demo';
  updatedAt: string;
  temperatureC: number;
  condition: string;
  weatherCode: number;
  humidityPercent: number;
  windSpeedKmh: number;
  windDirection: string;
  windDirectionDeg: number;
  visibilityKm: number;
  cloudCoverPercent: number;
  rainProbabilityPercent: number;
  alerts: string[];
}

export interface DigitalTwinAirport {
  code: string;
  icao: string;
  name: string;
  city: string;
  country: string;
  region: 'India' | 'Asia' | 'Europe' | 'North America' | 'South America' | 'Africa' | 'Australia';
  isIndia: boolean;
  lat: number;
  lon: number;
  timezone: string;
  elevationM: number;
  terminals: string[];
  runways: Array<{ id: string; lengthM: number; surface: string }>;
  operationalStatus: 'Normal Operations' | 'Congested' | 'Weather Advisory';
  annualPassengersLabel: string;
  connections: string[]; // IATA codes
  demoWeather: AirportWeatherData;
}

export interface DigitalTwinFlight {
  id: string;
  flightNumber: string;
  airlineName: string;
  airlineIata: string;
  linkedAirlineId?: string;
  origin: string;
  destination: string;
  direction: 'Departure' | 'Arrival';
  scheduledTime: string;
  estimatedTime: string;
  status: DigitalTwinFlightStatus;
  delayMinutes?: number;
  reason?: string;
  gate: string;
  terminal: string;
  aircraft: string;
  isInternational: boolean;
  isDemo: true;
}

export interface TerminalZone {
  id: string;
  label: string;
  shortLabel: string;
  cameraPos: [number, number, number];
  lookTarget: [number, number, number];
  floor: string;
  hours: string;
  counters: string;
  waitEstimate: string;
  description: string;
  accentHex: string;
}

export interface DelayAnalysisResult {
  riskLevel: string;
  primaryFactors: string[];
  explanation: string;
  passengerGuidance: string;
  confirmationNote: string;
}

export interface AirportAssistantAction {
  label: string;
  type:
    | 'select_airport'
    | 'show_route'
    | 'open_weather'
    | 'open_delays'
    | 'open_terminal'
    | 'open_3d_airport'
    | 'open_world_map'
    | 'open_india_map';
  airportCode?: string;
  destinationCode?: string;
}

export interface AirportAssistantResponse {
  answer: string;
  actions: AirportAssistantAction[];
}

// ---- Global AI Flight Ticket Intelligence System ----
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD';

export type CabinClassName =
  | 'Economy'
  | 'Premium Economy'
  | 'Business'
  | 'First Class';

export type FareCategoryName =
  | 'Basic Economy'
  | 'Saver Fare'
  | 'Standard Fare'
  | 'Flexi Fare'
  | 'Refundable Ticket'
  | 'Non-refundable Ticket';

export interface TicketFareOption {
  category: FareCategoryName;
  priceInrPerPax: number;
  taxesInrPerPax: number;
  baggageKg: string;
  cabinBagKg: string;
  refundable: boolean;
  cancellationFeeInr: number;
  dateChangeFeeInr: number;
  seatSelection: string;
  mealIncluded: boolean;
}

export interface TicketOffer {
  id: string;
  flightNumber: string;
  airlineCode: string;
  airlineName: string;
  linkedAirlineId?: string;
  airlineAccent: string;
  bookingUrl: string;
  providerName: string;
  origin: string;
  destination: string;
  departureDate: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  stops: number;
  stopAirport?: string;
  aircraft: string;
  cabinClass: CabinClassName;
  seatsRemaining: number;
  fareOptions: TicketFareOption[];
  lowestFareInrPerPax: number;
  lowestTaxesInrPerPax: number;
  isDemo: true;
}

export interface DailyCalendarFare {
  date: string; // YYYY-MM-DD
  dayLabel: string;
  shortDate: string;
  lowestFareInr: number;
  airlineCode: string;
  airlineName: string;
  cabinClass: CabinClassName;
  flightOptionsCount: number;
  changeFromPrevInr: number; // <0 decreased (green), >0 increased (red), 0 unchanged (blue)
  isLowestOverall: boolean;
}

export interface FareObservation {
  id: string;
  routeKey: string; // e.g. HYD-DEL
  departureDate: string;
  observedAt: string; // ISO
  lowestFareInr: number;
  averageFareInr: number;
  airlineCode: string;
  cabinClass: CabinClassName;
}

export interface FareAlertRule {
  id: string;
  origin: string;
  destination: string;
  targetPriceInr: number;
  currency: CurrencyCode;
  cabinClass: CabinClassName;
  enabled: boolean;
  createdAt: string;
  lastTriggeredAt?: string;
  lastObservedFareInr?: number;
  previousObservedFareInr?: number;
  triggeredAirline?: string;
  triggeredDate?: string;
}

export interface FareProviderStatus {
  liveProviderConnected: boolean;
  provider: string;
  mode: 'live' | 'demo';
  checkedAt: string;
  message: string;
}

export interface AiFareAnalysis {
  lowestPriceSummary: string;
  airlineComparison: string;
  cabinClassComparison: string;
  cheaperDatesInsight: string;
  historicalTrendInsight: string;
  fareRestrictionWarnings: string[];
  recommendation: string;
  dataTransparencyNote: string;
}

// ---- AeroNexus Pilot Floating Assistant ----
export interface PilotWeatherCard {
  code: string;
  city: string;
  airportName: string;
  role: 'Departure' | 'Destination' | 'Station';
  source: 'live' | 'unavailable';
  temperatureC: number;
  condition: string;
  humidityPercent: number;
  windSpeedKmh: number;
  windDirection: string;
  visibilityKm: number;
  cloudCoverPercent: number;
  rainProbabilityPercent: number;
  alerts: string[];
  suitabilityLevel: 'nominal' | 'caution' | 'advisory';
  suitabilitySummary: string;
  updatedAt: string;
}

export interface PilotFlightCard {
  id: string;
  flightNumber: string;
  airlineCode: string;
  airlineName: string;
  linkedAirlineId?: string;
  accentColor: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  durationLabel: string;
  stops: number;
  stopAirport?: string;
  aircraft: string;
  status: string;
  delayMinutes?: number;
  reason?: string;
  dataSource: 'live' | 'demo';
}

export interface PilotAirportCard {
  code: string;
  icao: string;
  name: string;
  city: string;
  country: string;
  region: string;
  timezone: string;
  elevationM: number;
  terminals: string[];
  runways: Array<{ id: string; lengthM: number; surface: string }>;
  annualPassengersLabel: string;
  operationsLabel: string;
  connections: string[];
  facilities: string[];
  operationalStatus: string;
}

export interface PilotAirlineCard {
  id?: string;
  code: string;
  icao?: string;
  name: string;
  country: string;
  headquarters?: string;
  alliance?: string;
  hubs: string[];
  fleet: string[];
  routes: string[];
  has3DViewer: boolean;
}

export interface PilotLiveAircraft {
  icao24: string;
  callsign: string;
  originCountry: string;
  lat: number;
  lon: number;
  altitudeM: number | null;
  velocityKmh: number | null;
  headingDeg: number | null;
  onGround: boolean;
}

export interface PilotLiveAircraftPayload {
  airportCode: string;
  city: string;
  source: 'live' | 'unavailable';
  aircraft: PilotLiveAircraft[];
  message: string;
  checkedAt: string;
}

export interface PilotHistoricalNotice {
  routeLabel: string;
  period: string;
  providerConnected: boolean;
  message: string;
  requiredMetrics: string[];
}

export interface ExternalMapCommand {
  nonce: number;
  type: 'show_route' | 'focus_region' | 'select_airport' | 'open_weather';
  origin?: string;
  destination?: string;
  airportCode?: string;
  mapMode?: 'world' | 'india';
  liveAircraft?: PilotLiveAircraft[];
}

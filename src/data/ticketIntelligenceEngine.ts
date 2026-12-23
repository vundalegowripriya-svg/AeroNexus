import type {
  CabinClassName,
  CurrencyCode,
  DailyCalendarFare,
  FareAlertRule,
  FareCategoryName,
  FareObservation,
  TicketFareOption,
  TicketOffer,
} from '../types/aviation';
import {
  estimateFlightDurationMin,
  getDigitalTwinAirport,
  haversineDistanceKm,
} from './digitalTwinData.ts';

export const CURRENCY_RATES_FROM_INR: Record<
  CurrencyCode,
  { symbol: string; rate: number; label: string }
> = {
  INR: { symbol: '₹', rate: 1, label: 'INR (₹)' },
  USD: { symbol: '$', rate: 1 / 84.5, label: 'USD ($)' },
  EUR: { symbol: '€', rate: 1 / 91.5, label: 'EUR (€)' },
  GBP: { symbol: '£', rate: 1 / 107.0, label: 'GBP (£)' },
  AED: { symbol: 'AED ', rate: 1 / 23.0, label: 'AED' },
  SGD: { symbol: 'S$', rate: 1 / 63.0, label: 'SGD (S$)' },
};

export function formatMoneyFromInr(amountInr: number, currency: CurrencyCode): string {
  const cfg = CURRENCY_RATES_FROM_INR[currency];
  const converted = Math.round(amountInr * cfg.rate);
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return `${cfg.symbol}${converted.toLocaleString(locale)}`;
}

export function convertInrToCurrency(amountInr: number, currency: CurrencyCode): number {
  return Math.round(amountInr * CURRENCY_RATES_FROM_INR[currency].rate);
}

export function convertCurrencyToInr(amount: number, currency: CurrencyCode): number {
  return Math.round(amount / CURRENCY_RATES_FROM_INR[currency].rate);
}

interface CarrierSpec {
  code: string;
  name: string;
  linkedAirlineId?: string;
  accent: string;
  tier: 'lcc' | 'full' | 'luxury';
  scope: 'india' | 'global' | 'both';
  baseMultiplier: number;
  aircraftShort: string;
  aircraftLong: string;
  cabinsShort: CabinClassName[];
  cabinsLong: CabinClassName[];
  websiteBase: string;
}

export const TICKET_CARRIERS: CarrierSpec[] = [
  { code: '6E', name: 'IndiGo', accent: '#3b82f6', tier: 'lcc', scope: 'india', baseMultiplier: 0.9, aircraftShort: 'A321neo', aircraftLong: 'A321neo', cabinsShort: ['Economy'], cabinsLong: ['Economy'], websiteBase: 'https://www.goindigo.in/' },
  { code: 'AI', name: 'Air India', accent: '#ef4444', tier: 'full', scope: 'both', baseMultiplier: 1.06, aircraftShort: 'A320neo', aircraftLong: 'A350-900', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business', 'First Class'], websiteBase: 'https://www.airindia.com/' },
  { code: 'QP', name: 'Akasa Air', accent: '#f97316', tier: 'lcc', scope: 'india', baseMultiplier: 0.88, aircraftShort: 'B737 MAX 8', aircraftLong: 'B737 MAX 8', cabinsShort: ['Economy'], cabinsLong: ['Economy'], websiteBase: 'https://www.akasaair.com/' },
  { code: 'UK', name: 'Vistara / AI Group', accent: '#8b5cf6', tier: 'full', scope: 'india', baseMultiplier: 1.12, aircraftShort: 'A320neo', aircraftLong: 'B787-9', cabinsShort: ['Economy', 'Premium Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business'], websiteBase: 'https://www.airindia.com/' },
  { code: 'EK', name: 'Emirates', linkedAirlineId: 'emirates', accent: '#dc2626', tier: 'luxury', scope: 'global', baseMultiplier: 1.24, aircraftShort: 'B777-300ER', aircraftLong: 'A380-800', cabinsShort: ['Economy', 'Business', 'First Class'], cabinsLong: ['Economy', 'Premium Economy', 'Business', 'First Class'], websiteBase: 'https://www.emirates.com/' },
  { code: 'QR', name: 'Qatar Airways', linkedAirlineId: 'qatar', accent: '#7f1d1d', tier: 'luxury', scope: 'global', baseMultiplier: 1.2, aircraftShort: 'B787-8', aircraftLong: 'A350-1000', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Business', 'First Class'], websiteBase: 'https://www.qatarairways.com/' },
  { code: 'SQ', name: 'Singapore Airlines', linkedAirlineId: 'singapore', accent: '#eab308', tier: 'luxury', scope: 'global', baseMultiplier: 1.22, aircraftShort: 'A350-900', aircraftLong: 'A380-800', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business', 'First Class'], websiteBase: 'https://www.singaporeair.com/' },
  { code: 'LH', name: 'Lufthansa', linkedAirlineId: 'lufthansa', accent: '#1d4ed8', tier: 'full', scope: 'global', baseMultiplier: 1.14, aircraftShort: 'A321neo', aircraftLong: 'B747-8', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business', 'First Class'], websiteBase: 'https://www.lufthansa.com/' },
  { code: 'BA', name: 'British Airways', linkedAirlineId: 'british', accent: '#2563eb', tier: 'full', scope: 'global', baseMultiplier: 1.16, aircraftShort: 'A320neo', aircraftLong: 'B777-300ER', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business', 'First Class'], websiteBase: 'https://www.britishairways.com/' },
  { code: 'DL', name: 'Delta Air Lines', linkedAirlineId: 'delta', accent: '#dc2626', tier: 'full', scope: 'global', baseMultiplier: 1.15, aircraftShort: 'A321neo', aircraftLong: 'A330-900neo', cabinsShort: ['Economy', 'Premium Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business'], websiteBase: 'https://www.delta.com/' },
  { code: 'AF', name: 'Air France', linkedAirlineId: 'airfrance', accent: '#1e40af', tier: 'full', scope: 'global', baseMultiplier: 1.12, aircraftShort: 'A320', aircraftLong: 'B777-300ER', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business', 'First Class'], websiteBase: 'https://www.airfrance.com/' },
  { code: 'NH', name: 'All Nippon Airways', linkedAirlineId: 'ana', accent: '#0284c7', tier: 'luxury', scope: 'global', baseMultiplier: 1.18, aircraftShort: 'B787-8', aircraftLong: 'B777-300ER', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business', 'First Class'], websiteBase: 'https://www.ana.co.jp/' },
  { code: 'QF', name: 'Qantas', linkedAirlineId: 'qantas', accent: '#e11d48', tier: 'full', scope: 'global', baseMultiplier: 1.17, aircraftShort: 'B737-800', aircraftLong: 'A380-800', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business', 'First Class'], websiteBase: 'https://www.qantas.com/' },
  { code: 'UA', name: 'United Airlines', linkedAirlineId: 'united', accent: '#0ea5e9', tier: 'full', scope: 'global', baseMultiplier: 1.11, aircraftShort: 'B737 MAX 9', aircraftLong: 'B787-9', cabinsShort: ['Economy', 'Business'], cabinsLong: ['Economy', 'Premium Economy', 'Business'], websiteBase: 'https://www.united.com/' },
];

export const ALL_CABIN_CLASSES: CabinClassName[] = [
  'Economy',
  'Premium Economy',
  'Business',
  'First Class',
];

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getDateIso(offsetDays: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function getTodayIso(): string {
  return getDateIso(0);
}

export function getTomorrowIso(): string {
  return getDateIso(1);
}

function getDateDemandMultiplier(dateIso: string): number {
  const target = new Date(`${dateIso}T12:00:00`);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const diffDays = Math.max(0, Math.round((target.getTime() - today.getTime()) / 86400000));
  const dow = target.getDay(); // 0 Sun, 5 Fri, 6 Sat
  const weekendBump = dow === 5 || dow === 0 ? 1.16 : dow === 6 ? 1.08 : dow === 2 || dow === 3 ? 0.91 : 1.0;

  // Classic advance-purchase curve
  let advanceFactor = 1.0;
  if (diffDays === 0) advanceFactor = 1.38;
  else if (diffDays <= 2) advanceFactor = 1.24;
  else if (diffDays <= 6) advanceFactor = 1.08;
  else if (diffDays <= 14) advanceFactor = 0.95;
  else if (diffDays <= 24) advanceFactor = 0.89;
  else advanceFactor = 0.94;

  // Subtle seasonal/wave variation
  const wave = 0.95 + ((deterministicHash(dateIso) % 13) / 100);
  return advanceFactor * weekendBump * wave;
}

function buildCabinMultiplier(cabin: CabinClassName): number {
  switch (cabin) {
    case 'Economy':
      return 1;
    case 'Premium Economy':
      return 1.62;
    case 'Business':
      return 3.35;
    case 'First Class':
      return 5.8;
  }
}

function buildFareOptions(
  baseInr: number,
  cabin: CabinClassName,
  isDomestic: boolean,
  isLcc: boolean,
): TicketFareOption[] {
  const taxRate = isDomestic ? 0.14 : 0.2;
  const make = (
    category: FareCategoryName,
    mult: number,
    baggageKg: string,
    refundable: boolean,
    cancelRatio: number,
    changeRatio: number,
    seatSelection: string,
    mealIncluded: boolean,
  ): TicketFareOption => {
    const price = Math.round(baseInr * mult);
    const taxes = Math.round(price * taxRate);
    return {
      category,
      priceInrPerPax: price,
      taxesInrPerPax: taxes,
      baggageKg,
      cabinBagKg: '7 kg',
      refundable,
      cancellationFeeInr: refundable ? Math.round(price * 0.08) : Math.round(price * cancelRatio),
      dateChangeFeeInr: Math.round(price * changeRatio),
      seatSelection,
      mealIncluded,
    };
  };

  if (cabin === 'Economy') {
    if (isLcc) {
      return [
        make('Basic Economy', 0.92, isDomestic ? '15 kg' : '20 kg', false, 0.72, 0.38, 'Paid', false),
        make('Saver Fare', 1.0, isDomestic ? '15 kg' : '20 kg', false, 0.58, 0.28, 'Paid', false),
        make('Standard Fare', 1.12, isDomestic ? '20 kg' : '25 kg', false, 0.42, 0.18, 'Standard Free', true),
        make('Flexi Fare', 1.28, isDomestic ? '25 kg' : '30 kg', true, 0.12, 0.05, 'Free Extra Legroom', true),
        make('Non-refundable Ticket', 0.95, isDomestic ? '15 kg' : '20 kg', false, 0.85, 0.4, 'Paid', false),
      ];
    }
    return [
      make('Saver Fare', 1.0, isDomestic ? '15 kg' : '25 kg', false, 0.52, 0.26, 'Standard at Check-in', true),
      make('Standard Fare', 1.14, isDomestic ? '25 kg' : '30 kg', false, 0.35, 0.14, 'Standard Free', true),
      make('Flexi Fare', 1.32, isDomestic ? '30 kg' : '35 kg', true, 0.1, 0.04, 'Preferred Free', true),
      make('Refundable Ticket', 1.44, isDomestic ? '30 kg' : '40 kg', true, 0.05, 0.0, 'All Seats Free', true),
      make('Non-refundable Ticket', 0.94, isDomestic ? '15 kg' : '23 kg', false, 0.82, 0.38, 'Paid', true),
    ];
  }

  return [
    make('Standard Fare', 1.0, cabin === 'First Class' ? '50 kg' : '40 kg', false, 0.3, 0.12, 'Included', true),
    make('Flexi Fare', 1.16, cabin === 'First Class' ? '60 kg' : '45 kg', true, 0.08, 0.0, 'Priority Included', true),
    make('Refundable Ticket', 1.26, cabin === 'First Class' ? '64 kg' : '50 kg', true, 0.04, 0.0, 'Suite / Priority', true),
  ];
}

function formatClockTime(totalMinutes: number): string {
  const m = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60).toString().padStart(2, '0');
  const mm = (m % 60).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getEligibleCarriers(originCode: string, destCode: string): CarrierSpec[] {
  const a = getDigitalTwinAirport(originCode);
  const b = getDigitalTwinAirport(destCode);
  if (!a || !b) return [];
  const isDomesticIndia = a.isIndia && b.isIndia;
  if (isDomesticIndia) {
    return TICKET_CARRIERS.filter((c) => c.scope === 'india' || c.scope === 'both');
  }
  const pool = TICKET_CARRIERS.filter((c) => c.scope === 'global' || c.scope === 'both');
  const seed = deterministicHash(`${originCode}-${destCode}`);
  // Return 6 deterministic international carriers relevant to route
  return pool
    .slice()
    .sort((x, y) => ((deterministicHash(x.code) + seed) % 97) - ((deterministicHash(y.code) + seed) % 97))
    .slice(0, 6);
}

/**
 * Generates realistic, dynamic DEMO ticket offers tied strictly to origin,
 * destination, distance, travel date, airline, cabin class, and trip type.
 * Never returns fixed airport prices.
 */
export function searchDemoTicketOffers(params: {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  tripType: 'one-way' | 'round-trip';
  cabinClass: CabinClassName;
  preferredAirlineCode?: string;
}): {
  offers: TicketOffer[];
  unavailableCarriersForCabin: string[];
  routeDistanceKm: number;
  isDomestic: boolean;
} {
  const a = getDigitalTwinAirport(params.origin);
  const b = getDigitalTwinAirport(params.destination);
  if (!a || !b || a.code === b.code) {
    return { offers: [], unavailableCarriersForCabin: [], routeDistanceKm: 0, isDomestic: false };
  }

  const distKm = haversineDistanceKm(a, b);
  const isDomestic = a.isIndia && b.isIndia;
  const isLongHaul = distKm >= 2800;
  const baseFlightMin = estimateFlightDurationMin(distKm);
  const dateMult = getDateDemandMultiplier(params.departureDate);
  const roundTripMult = params.tripType === 'round-trip' ? 1.88 : 1.0;

  // Dynamic base INR rate grounded in real distance economics
  const rawRouteBaseInr = isDomestic
    ? 2300 + distKm * 2.85
    : 9800 + distKm * 5.2;

  const carriers = getEligibleCarriers(params.origin, params.destination).filter(
    (c) => !params.preferredAirlineCode || c.code === params.preferredAirlineCode,
  );

  const offers: TicketOffer[] = [];
  const unavailableCarriersForCabin: string[] = [];

  carriers.forEach((carrier, idx) => {
    const offeredCabins = isLongHaul ? carrier.cabinsLong : carrier.cabinsShort;
    if (!offeredCabins.includes(params.cabinClass)) {
      unavailableCarriersForCabin.push(carrier.name);
      return;
    }

    const seed = deterministicHash(`${carrier.code}-${a.code}-${b.code}-${params.departureDate}-${idx}`);
    const jitter = 0.93 + ((seed % 16) / 100);
    const cabinMult = buildCabinMultiplier(params.cabinClass);
    const stops = isDomestic ? 0 : distKm > 6200 && idx % 3 === 1 ? 1 : 0;
    const stopHub = stops === 1 ? (carrier.code === 'EK' ? 'DXB' : carrier.code === 'QR' ? 'DOH' : carrier.code === 'SQ' ? 'SIN' : 'FRA') : undefined;
    const durationMin = baseFlightMin + stops * 95 + (seed % 22);
    const depTotalMin = (6 + ((idx * 3 + (seed % 5)) % 16)) * 60 + ((seed % 4) * 15);
    const arrTotalMin = depTotalMin + durationMin;

    const unitBaseInr = Math.round(
      rawRouteBaseInr * carrier.baseMultiplier * dateMult * cabinMult * jitter * roundTripMult * (stops === 1 ? 0.92 : 1.0),
    );

    const fareOptions = buildFareOptions(
      unitBaseInr,
      params.cabinClass,
      isDomestic,
      carrier.tier === 'lcc',
    );
    const lowestOpt = fareOptions.reduce((min, cur) =>
      cur.priceInrPerPax < min.priceInrPerPax ? cur : min,
    );

    const flightNumDigits = 100 + (seed % 890);
    const bookingUrl = `${carrier.websiteBase}?utm_source=skynex&from=${encodeURIComponent(a.code)}&to=${encodeURIComponent(b.code)}&date=${encodeURIComponent(params.departureDate)}`;

    offers.push({
      id: `tk-${carrier.code}-${a.code}-${b.code}-${params.departureDate}-${params.cabinClass}-${idx}`,
      flightNumber: `${carrier.code} ${flightNumDigits}`,
      airlineCode: carrier.code,
      airlineName: carrier.name,
      linkedAirlineId: carrier.linkedAirlineId,
      airlineAccent: carrier.accent,
      bookingUrl,
      providerName: `${carrier.name} Official Site`,
      origin: a.code,
      destination: b.code,
      departureDate: params.departureDate,
      departureTime: formatClockTime(depTotalMin),
      arrivalTime: formatClockTime(arrTotalMin),
      durationMinutes: durationMin,
      stops,
      stopAirport: stopHub,
      aircraft: isLongHaul ? carrier.aircraftLong : carrier.aircraftShort,
      cabinClass: params.cabinClass,
      seatsRemaining: 2 + (seed % 14),
      fareOptions,
      lowestFareInrPerPax: lowestOpt.priceInrPerPax,
      lowestTaxesInrPerPax: lowestOpt.taxesInrPerPax,
      isDemo: true,
    });
  });

  offers.sort((x, y) => x.lowestFareInrPerPax - y.lowestFareInrPerPax);
  return {
    offers,
    unavailableCarriersForCabin,
    routeDistanceKm: distKm,
    isDomestic,
  };
}

/**
 * Generates lowest daily fares across up to 30 days ahead for the interactive
 * price calendar, clearly computing day-over-day change indicators.
 */
export function buildDailyPriceCalendar(params: {
  origin: string;
  destination: string;
  cabinClass: CabinClassName;
  tripType: 'one-way' | 'round-trip';
  days: number;
  preferredAirlineCode?: string;
}): DailyCalendarFare[] {
  const results: DailyCalendarFare[] = [];
  let minFare = Infinity;

  for (let i = 0; i < params.days; i++) {
    const dateIso = getDateIso(i);
    const { offers } = searchDemoTicketOffers({
      origin: params.origin,
      destination: params.destination,
      departureDate: dateIso,
      tripType: params.tripType,
      cabinClass: params.cabinClass,
      preferredAirlineCode: params.preferredAirlineCode,
    });

    const dObj = new Date(`${dateIso}T12:00:00`);
    const dayLabel =
      i === 0
        ? 'Today'
        : i === 1
        ? 'Tomorrow'
        : dObj.toLocaleDateString('en-US', { weekday: 'short' });
    const shortDate = dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    if (offers.length === 0) continue;
    const best = offers[0];
    if (best.lowestFareInrPerPax < minFare) minFare = best.lowestFareInrPerPax;

    const prevFare = results.length > 0 ? results[results.length - 1].lowestFareInr : best.lowestFareInrPerPax;
    const diff = best.lowestFareInrPerPax - prevFare;
    // Small threshold for flat/unchanged blue state
    const changeFromPrevInr = Math.abs(diff) <= 120 ? 0 : diff;

    results.push({
      date: dateIso,
      dayLabel,
      shortDate,
      lowestFareInr: best.lowestFareInrPerPax,
      airlineCode: best.airlineCode,
      airlineName: best.airlineName,
      cabinClass: best.cabinClass,
      flightOptionsCount: offers.length,
      changeFromPrevInr,
      isLowestOverall: false,
    });
  }

  return results.map((entry) => ({
    ...entry,
    isLowestOverall: entry.lowestFareInr === minFare,
  }));
}

/** Computes lowest Economy vs Business vs Premium vs First snapshot for the route & date. */
export function buildCabinClassLowestSummary(params: {
  origin: string;
  destination: string;
  departureDate: string;
  tripType: 'one-way' | 'round-trip';
}): Array<{ cabinClass: CabinClassName; available: boolean; lowestFareInr: number | null; airlineName?: string }> {
  return ALL_CABIN_CLASSES.map((cabinClass) => {
    const { offers } = searchDemoTicketOffers({
      origin: params.origin,
      destination: params.destination,
      departureDate: params.departureDate,
      tripType: params.tripType,
      cabinClass,
    });
    if (offers.length === 0) {
      return { cabinClass, available: false, lowestFareInr: null };
    }
    return {
      cabinClass,
      available: true,
      lowestFareInr: offers[0].lowestFareInrPerPax,
      airlineName: offers[0].airlineName,
    };
  });
}

// ---- Local Storage Persistence for Timestamped Observations & Smart Fare Alerts ----
const HISTORY_KEY = 'skynex_fare_history_v1';
const ALERTS_KEY = 'skynex_fare_alerts_v1';

export function loadFareHistory(routeKey?: string): FareObservation[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as FareObservation[];
    if (!Array.isArray(list)) return [];
    return routeKey ? list.filter((x) => x.routeKey === routeKey) : list;
  } catch {
    return [];
  }
}

export function recordFareObservation(obs: Omit<FareObservation, 'id'>): FareObservation[] {
  try {
    const existing = loadFareHistory();
    // Avoid duplicating identical snapshots within 2 minutes
    const latestSame = existing.find(
      (e) =>
        e.routeKey === obs.routeKey &&
        e.departureDate === obs.departureDate &&
        e.cabinClass === obs.cabinClass &&
        Date.now() - new Date(e.observedAt).getTime() < 120000,
    );
    const updated = latestSame
      ? existing
      : [{ ...obs, id: `obs-${Date.now()}` }, ...existing].slice(0, 120);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    return updated.filter((x) => x.routeKey === obs.routeKey);
  } catch {
    return [];
  }
}

export function loadFareAlerts(): FareAlertRule[] {
  try {
    const raw = window.localStorage.getItem(ALERTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as FareAlertRule[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveFareAlerts(alerts: FareAlertRule[]): void {
  try {
    window.localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  } catch {
    // Ignore storage quota issues
  }
}

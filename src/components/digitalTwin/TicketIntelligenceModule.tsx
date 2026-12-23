import React, { useEffect, useMemo, useState } from 'react';
import {
  Ticket,
  ArrowLeftRight,
  Search,
  Calendar,
  TrendingDown,
  Sparkles,
  Bell,
  Scale,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Luggage,
  ShieldCheck,
  Loader2,
  Trash2,
  Clock,
  Plane,
  ArrowDown,
  ArrowUp,
  Minus,
} from 'lucide-react';
import type {
  AiFareAnalysis,
  CabinClassName,
  CurrencyCode,
  FareAlertRule,
  FareObservation,
  FareProviderStatus,
  TicketFareOption,
  TicketOffer,
} from '../../types/aviation';
import {
  DIGITAL_TWIN_AIRPORTS,
  formatDurationLabel,
  getDigitalTwinAirport,
} from '../../data/digitalTwinData';
import {
  ALL_CABIN_CLASSES,
  CURRENCY_RATES_FROM_INR,
  TICKET_CARRIERS,
  buildCabinClassLowestSummary,
  buildDailyPriceCalendar,
  convertCurrencyToInr,
  convertInrToCurrency,
  formatMoneyFromInr,
  getTodayIso,
  getTomorrowIso,
  loadFareAlerts,
  loadFareHistory,
  recordFareObservation,
  saveFareAlerts,
  searchDemoTicketOffers,
} from '../../data/ticketIntelligenceEngine';
import { CloseCircleButton } from '../CloseCircleButton';
import { TicketAnalyticsCharts } from './TicketAnalyticsCharts';

interface TicketIntelligenceModuleProps {
  initialOrigin?: string;
  initialDestination?: string;
  onClose: () => void;
  onOpenAirline: (airlineId: string) => void;
}

type IntelView = 'tickets' | 'calendar' | 'analytics' | 'ai' | 'alerts';
type CalendarWindow = 1 | 2 | 7 | 15 | 30;

export const TicketIntelligenceModule: React.FC<TicketIntelligenceModuleProps> = ({
  initialOrigin = 'HYD',
  initialDestination = '',
  onClose,
  onOpenAirline,
}) => {
  const [origin, setOrigin] = useState(initialOrigin);
  const [destination, setDestination] = useState(initialDestination);
  const [tripType, setTripType] = useState<'one-way' | 'round-trip'>('one-way');
  const [departureDate, setDepartureDate] = useState(getTodayIso());
  const [returnDate, setReturnDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return d.toISOString().slice(0, 10);
  });
  const [passengers, setPassengers] = useState(1);
  const [cabinClass, setCabinClass] = useState<CabinClassName>('Economy');
  const [preferredAirline, setPreferredAirline] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  const [activeView, setActiveView] = useState<IntelView>('tickets');
  const [calendarDays, setCalendarDays] = useState<CalendarWindow>(15);

  const [providerStatus, setProviderStatus] = useState<FareProviderStatus | null>(null);
  const [loadingFares, setLoadingFares] = useState(false);

  // Selected ticket modal & side-by-side comparison state
  const [selectedTicket, setSelectedTicket] = useState<{
    offer: TicketOffer;
    fareOption: TicketFareOption;
  } | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareSlide, setShowCompareSlide] = useState(false);

  // Expanded fare category per card
  const [selectedFareIndexMap, setSelectedFareIndexMap] = useState<Record<string, number>>({});

  // Historical observations & smart alerts
  const [history, setHistory] = useState<FareObservation[]>([]);
  const [alerts, setAlerts] = useState<FareAlertRule[]>(() => loadFareAlerts());
  const [targetAlertInput, setTargetAlertInput] = useState<string>('');

  // Gemini AI Smart Fare Analysis
  const [aiAnalysis, setAiAnalysis] = useState<AiFareAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Sync origin/destination if opened from a different map airport
  useEffect(() => {
    if (initialOrigin) setOrigin(initialOrigin);
  }, [initialOrigin]);

  useEffect(() => {
    if (initialDestination) setDestination(initialDestination);
  }, [initialDestination]);

  // Fetch live fare provider status honestly from backend
  useEffect(() => {
    let active = true;
    fetch('/api/fares/status')
      .then((r) => r.json())
      .then((data: FareProviderStatus) => {
        if (active) setProviderStatus(data);
      })
      .catch(() => {
        if (active) {
          setProviderStatus({
            liveProviderConnected: false,
            provider: 'None',
            mode: 'demo',
            checkedAt: new Date().toISOString(),
            message:
              'Unable to verify live fare provider connection. Displaying clearly labeled DEMO DATA.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // ESC closes only the topmost Ticket Intelligence slide
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedTicket) {
        e.stopPropagation();
        setSelectedTicket(null);
      } else if (showCompareSlide) {
        e.stopPropagation();
        setShowCompareSlide(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [selectedTicket, showCompareSlide]);

  const hasValidRoute = Boolean(origin && destination && origin !== destination);
  const routeKey = hasValidRoute ? `${origin}-${destination}` : '';
  const originAirport = getDigitalTwinAirport(origin);
  const destAirport = getDigitalTwinAirport(destination);

  // Simulate realistic brief loading indicator when switching route/date
  useEffect(() => {
    if (!hasValidRoute) return;
    setLoadingFares(true);
    setAiAnalysis(null);
    setCompareIds([]);
    const timer = window.setTimeout(() => setLoadingFares(false), 180);
    return () => window.clearTimeout(timer);
  }, [origin, destination, departureDate, tripType, cabinClass, preferredAirline, hasValidRoute]);

  const searchResult = useMemo(() => {
    if (!hasValidRoute) {
      return { offers: [], unavailableCarriersForCabin: [], routeDistanceKm: 0, isDomestic: false };
    }
    return searchDemoTicketOffers({
      origin,
      destination,
      departureDate,
      returnDate: tripType === 'round-trip' ? returnDate : undefined,
      tripType,
      cabinClass,
      preferredAirlineCode: preferredAirline || undefined,
    });
  }, [origin, destination, departureDate, returnDate, tripType, cabinClass, preferredAirline, hasValidRoute]);

  const cabinSummary = useMemo(() => {
    if (!hasValidRoute) return [];
    return buildCabinClassLowestSummary({
      origin,
      destination,
      departureDate,
      tripType,
    });
  }, [origin, destination, departureDate, tripType, hasValidRoute]);

  const calendarData = useMemo(() => {
    if (!hasValidRoute) return [];
    return buildDailyPriceCalendar({
      origin,
      destination,
      cabinClass,
      tripType,
      days: calendarDays === 1 ? 1 : calendarDays === 2 ? 2 : calendarDays,
      preferredAirlineCode: preferredAirline || undefined,
    });
  }, [origin, destination, cabinClass, tripType, calendarDays, preferredAirline, hasValidRoute]);

  // Always keep a 30-day calendar summary for AI + analytics chart when window is larger
  const chartCalendar = useMemo(() => {
    if (!hasValidRoute) return [];
    if (calendarDays >= 7) return calendarData;
    return buildDailyPriceCalendar({
      origin,
      destination,
      cabinClass,
      tripType,
      days: 15,
      preferredAirlineCode: preferredAirline || undefined,
    });
  }, [hasValidRoute, calendarDays, calendarData, origin, destination, cabinClass, tripType, preferredAirline]);

  // Record timestamped fare observations & evaluate active AI Smart Fare Alerts
  useEffect(() => {
    if (!hasValidRoute || searchResult.offers.length === 0) return;
    const lowestOffer = searchResult.offers[0];
    const avgFareInr = Math.round(
      searchResult.offers.reduce((s, o) => s + o.lowestFareInrPerPax, 0) /
        searchResult.offers.length,
    );

    const updatedHistory = recordFareObservation({
      routeKey,
      departureDate,
      observedAt: new Date().toISOString(),
      lowestFareInr: lowestOffer.lowestFareInrPerPax,
      averageFareInr: avgFareInr,
      airlineCode: lowestOffer.airlineCode,
      cabinClass,
    });
    setHistory(updatedHistory);

    // Pre-fill smart default target slightly below lowest observed
    setTargetAlertInput(
      String(convertInrToCurrency(Math.round(lowestOffer.lowestFareInrPerPax * 0.96), currency)),
    );

    // Evaluate enabled alerts matching this route & cabin
    setAlerts((prev) => {
      let changed = false;
      const next = prev.map((rule) => {
        if (
          rule.enabled &&
          rule.origin === origin &&
          rule.destination === destination &&
          rule.cabinClass === cabinClass &&
          lowestOffer.lowestFareInrPerPax <= rule.targetPriceInr
        ) {
          changed = true;
          return {
            ...rule,
            previousObservedFareInr: rule.lastObservedFareInr ?? avgFareInr,
            lastObservedFareInr: lowestOffer.lowestFareInrPerPax,
            lastTriggeredAt: new Date().toISOString(),
            triggeredAirline: `${lowestOffer.airlineName} (${lowestOffer.flightNumber})`,
            triggeredDate: departureDate,
          };
        }
        return rule;
      });
      if (changed) saveFareAlerts(next);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, departureDate, cabinClass, searchResult.offers.length]);

  // Refresh history list when route changes
  useEffect(() => {
    if (routeKey) {
      setHistory(loadFareHistory(routeKey));
    } else {
      setHistory([]);
    }
  }, [routeKey]);

  const activeTriggeredAlerts = useMemo(
    () =>
      alerts.filter(
        (a) =>
          a.enabled &&
          a.lastTriggeredAt &&
          a.lastObservedFareInr !== undefined &&
          a.lastObservedFareInr <= a.targetPriceInr,
      ),
    [alerts],
  );

  const handleToggleCompare = (offerId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(offerId)) return prev.filter((id) => id !== offerId);
      if (prev.length >= 4) return [...prev.slice(1), offerId];
      return [...prev, offerId];
    });
  };

  const comparedOffers = useMemo(
    () => searchResult.offers.filter((o) => compareIds.includes(o.id)),
    [searchResult.offers, compareIds],
  );

  const handleAddAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasValidRoute) return;
    const numeric = Number(targetAlertInput);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    const targetInr = convertCurrencyToInr(numeric, currency);
    const lowestOffer = searchResult.offers[0];
    const avgInr =
      searchResult.offers.length > 0
        ? Math.round(searchResult.offers.reduce((s, o) => s + o.lowestFareInrPerPax, 0) / searchResult.offers.length)
        : targetInr;
    const triggeredNow = lowestOffer && lowestOffer.lowestFareInrPerPax <= targetInr;

    const newRule: FareAlertRule = {
      id: `alert-${Date.now()}`,
      origin,
      destination,
      targetPriceInr: targetInr,
      currency,
      cabinClass,
      enabled: true,
      createdAt: new Date().toISOString(),
      ...(triggeredNow
        ? {
            lastTriggeredAt: new Date().toISOString(),
            lastObservedFareInr: lowestOffer.lowestFareInrPerPax,
            previousObservedFareInr: avgInr,
            triggeredAirline: `${lowestOffer.airlineName} (${lowestOffer.flightNumber})`,
            triggeredDate: departureDate,
          }
        : {}),
    };

    const next = [newRule, ...alerts];
    setAlerts(next);
    saveFareAlerts(next);
  };

  const handleToggleAlert = (id: string) => {
    const next = alerts.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a));
    setAlerts(next);
    saveFareAlerts(next);
  };

  const handleDeleteAlert = (id: string) => {
    const next = alerts.filter((a) => a.id !== id);
    setAlerts(next);
    saveFareAlerts(next);
  };

  const handleRunAiFareAnalysis = async () => {
    if (!hasValidRoute || searchResult.offers.length === 0) return;
    setActiveView('ai');
    setAiLoading(true);
    setAiError(null);

    try {
      const lowestObs =
        history.length > 0 ? Math.min(...history.map((h) => h.lowestFareInr)) : searchResult.offers[0].lowestFareInrPerPax;
      const avgObs =
        history.length > 0
          ? Math.round(history.reduce((s, h) => s + h.averageFareInr, 0) / history.length)
          : Math.round(
              searchResult.offers.reduce((s, o) => s + o.lowestFareInrPerPax, 0) /
                searchResult.offers.length,
            );

      const res = await fetch('/api/agents/fare-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          route: `${origin} → ${destination}`,
          travelDate: departureDate,
          tripType,
          passengers,
          currency,
          dataMode: providerStatus?.mode ?? 'demo',
          fares: searchResult.offers.map((o) => ({
            airline: o.airlineName,
            flightNumber: o.flightNumber,
            cabin: o.cabinClass,
            stops: o.stops,
            durationMin: o.durationMinutes,
            lowestBaseFare: formatMoneyFromInr(o.lowestFareInrPerPax, currency),
            taxes: formatMoneyFromInr(o.lowestTaxesInrPerPax, currency),
            seatsRemaining: o.seatsRemaining,
            categories: o.fareOptions.map((fo) => `${fo.category}: ${formatMoneyFromInr(fo.priceInrPerPax, currency)} (${fo.refundable ? 'Refundable' : 'Non-refundable'})`),
          })),
          calendarSummary: chartCalendar.map((c) => ({
            date: c.date,
            day: c.dayLabel,
            lowestFare: formatMoneyFromInr(c.lowestFareInr, currency),
            airline: c.airlineName,
            deltaFromPrev: c.changeFromPrevInr,
          })),
          historyCount: history.length,
          lowestObservedFare: convertInrToCurrency(lowestObs, currency),
          averageObservedFare: convertInrToCurrency(avgObs, currency),
        }),
      });
      const json = (await res.json()) as { analysis?: AiFareAnalysis; error?: string };
      if (!res.ok || !json.analysis) {
        throw new Error(json.error || 'Unable to generate AI fare analysis.');
      }
      setAiAnalysis(json.analysis);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI fare analyst.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header Bar + Provider Honesty Banner + Currency + Exit X */}
      <div className="bg-gradient-to-br from-[#0a1c38] via-[#071428] to-[#050d1c] border border-cyan-400/35 rounded-2xl p-5 space-y-4 shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-cyan-500/20 border border-cyan-300/45 flex items-center justify-center text-cyan-300 shrink-0 shadow-[0_0_20px_rgba(56,189,248,0.22)]">
              <Ticket className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  Global AI Flight Ticket Intelligence
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border bg-amber-500/15 text-amber-200 border-amber-400/45">
                  {providerStatus?.mode === 'live' ? `LIVE · ${providerStatus.provider}` : 'DEMO DATA'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {providerStatus?.message ?? 'Checking authorized flight-fare API status…'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              aria-label="Select display currency"
              className="bg-[#040c1a] border border-slate-700 text-xs font-mono font-semibold text-cyan-200 rounded-lg px-2.5 py-2 focus:outline-none focus:border-cyan-400"
            >
              {(Object.keys(CURRENCY_RATES_FROM_INR) as CurrencyCode[]).map((code) => (
                <option key={code} value={code} className="bg-[#040c1a]">
                  {CURRENCY_RATES_FROM_INR[code].label}
                </option>
              ))}
            </select>
            <CloseCircleButton onClick={onClose} ariaLabel="Close ticket intelligence" />
          </div>
        </div>

        {/* Triggered Price Alert Banner */}
        {activeTriggeredAlerts.length > 0 && (
          <div className="bg-emerald-500/12 border border-emerald-400/45 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-xs text-emerald-100">
              <Bell className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>
                <strong>Price Alert Triggered:</strong>{' '}
                {activeTriggeredAlerts[0].origin} → {activeTriggeredAlerts[0].destination} ({activeTriggeredAlerts[0].cabinClass}) dropped to{' '}
                <strong className="font-mono text-white">
                  {formatMoneyFromInr(activeTriggeredAlerts[0].lastObservedFareInr!, currency)}
                </strong>{' '}
                ({activeTriggeredAlerts[0].triggeredAirline}) — target was{' '}
                {formatMoneyFromInr(activeTriggeredAlerts[0].targetPriceInr, currency)}!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('alerts')}
              className="text-[11px] font-semibold text-emerald-200 underline hover:text-white"
            >
              View Alerts ({activeTriggeredAlerts.length})
            </button>
          </div>
        )}

        {/* Global Search Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
          <label className="md:col-span-3 space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Departure Airport</span>
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="w-full bg-[#040c1a] border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="">Select Departure</option>
              <optgroup label="India (13 Airports)">
                {DIGITAL_TWIN_AIRPORTS.filter((a) => a.isIndia).map((a) => (
                  <option key={a.code} value={a.code}>{a.code} — {a.city}</option>
                ))}
              </optgroup>
              <optgroup label="International Hubs">
                {DIGITAL_TWIN_AIRPORTS.filter((a) => !a.isIndia).map((a) => (
                  <option key={a.code} value={a.code}>{a.code} — {a.city} ({a.country})</option>
                ))}
              </optgroup>
            </select>
          </label>

          <div className="md:col-span-1 flex justify-center pb-0.5">
            <button
              type="button"
              onClick={() => {
                const prev = origin;
                setOrigin(destination);
                setDestination(prev);
              }}
              aria-label="Swap departure and destination"
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-400 text-cyan-300 transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          <label className="md:col-span-3 space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Destination Airport</span>
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full bg-[#040c1a] border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="">Select Destination…</option>
              <optgroup label="India (13 Airports)">
                {DIGITAL_TWIN_AIRPORTS.filter((a) => a.isIndia && a.code !== origin).map((a) => (
                  <option key={a.code} value={a.code}>{a.code} — {a.city}</option>
                ))}
              </optgroup>
              <optgroup label="International Hubs">
                {DIGITAL_TWIN_AIRPORTS.filter((a) => !a.isIndia && a.code !== origin).map((a) => (
                  <option key={a.code} value={a.code}>{a.code} — {a.city} ({a.country})</option>
                ))}
              </optgroup>
            </select>
          </label>

          <label className="md:col-span-2 space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Departure Date</span>
            <input
              type="date"
              value={departureDate}
              min={getTodayIso()}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="w-full bg-[#040c1a] border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-cyan-400"
            />
          </label>

          {tripType === 'round-trip' ? (
            <label className="md:col-span-2 space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Return Date</span>
              <input
                type="date"
                value={returnDate}
                min={departureDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full bg-[#040c1a] border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-cyan-400"
              />
            </label>
          ) : (
            <label className="md:col-span-2 space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Passengers</span>
              <select
                value={passengers}
                onChange={(e) => setPassengers(Number(e.target.value))}
                className="w-full bg-[#040c1a] border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-400"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <option key={n} value={n}>{n} Passenger{n > 1 ? 's' : ''}</option>
                ))}
              </select>
            </label>
          )}

          <div className="md:col-span-1 flex items-center gap-1">
            <select
              value={preferredAirline}
              onChange={(e) => setPreferredAirline(e.target.value)}
              aria-label="Preferred airline"
              className="w-full bg-[#040c1a] border border-slate-700 rounded-xl px-2 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="">All</option>
              {TICKET_CARRIERS.map((c) => (
                <option key={c.code} value={c.code}>{c.code}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Second Controls Strip: Trip Type + Cabin Class + Passengers (if Round-Trip) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-1.5">
            {(['one-way', 'round-trip'] as const).map((tt) => (
              <button
                key={tt}
                type="button"
                onClick={() => setTripType(tt)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  tripType === tt
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                    : 'bg-[#040c1a] text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                {tt === 'one-way' ? 'One-Way' : 'Round-Trip'}
              </button>
            ))}
            {tripType === 'round-trip' && (
              <select
                value={passengers}
                onChange={(e) => setPassengers(Number(e.target.value))}
                aria-label="Passengers"
                className="bg-[#040c1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n} Pax</option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_CABIN_CLASSES.map((cc) => {
              const info = cabinSummary.find((s) => s.cabinClass === cc);
              const isSelected = cabinClass === cc;
              const disabled = hasValidRoute && info && !info.available;
              return (
                <button
                  key={cc}
                  type="button"
                  onClick={() => setCabinClass(cc)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all whitespace-nowrap ${
                    isSelected
                      ? 'bg-cyan-500/25 text-white border-cyan-300/70'
                      : disabled
                      ? 'bg-slate-950/60 text-slate-600 border-slate-900'
                      : 'bg-[#040c1a] text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {cc}
                  {hasValidRoute && info?.available && info.lowestFareInr && (
                    <span className="ml-1.5 font-mono text-[10px] text-cyan-300">
                      {formatMoneyFromInr(info.lowestFareInr, currency)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Required Prompt When No Destination Selected */}
      {!hasValidRoute ? (
        <div className="bg-[#081529] border border-cyan-400/30 rounded-2xl p-10 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
            <Search className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">
              Select a Destination Airport to View Route-Specific Fares
            </h3>
            <p className="text-sm text-slate-400 max-w-lg mx-auto mt-1.5">
              SkyNex never assigns a fixed price to an airport. Choose your destination above (or tap a popular corridor below) to calculate route, date, airline, cabin-class, and fare-category pricing.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {[
              ['HYD', 'DEL'],
              ['BOM', 'DEL'],
              ['BLR', 'SIN'],
              ['DEL', 'DXB'],
              ['BOM', 'LHR'],
              ['DEL', 'JFK'],
            ].map(([o, d]) => (
              <button
                key={`${o}-${d}`}
                type="button"
                onClick={() => {
                  setOrigin(o);
                  setDestination(d);
                }}
                className="px-3.5 py-2 text-xs font-mono font-semibold text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/35 rounded-xl transition-colors"
              >
                {o} → {d}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Intelligence Sub-Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: 'tickets', label: `Tickets (${searchResult.offers.length})`, icon: Ticket },
                  { id: 'calendar', label: 'Daily Price Calendar', icon: Calendar },
                  { id: 'analytics', label: 'Price History & Charts', icon: TrendingDown },
                  { id: 'ai', label: 'AI Smart Fare Analysis', icon: Sparkles },
                  { id: 'alerts', label: `Fare Alerts (${alerts.length})`, icon: Bell },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id === 'ai' && !aiAnalysis && !aiLoading) {
                        handleRunAiFareAnalysis();
                      } else {
                        setActiveView(tab.id);
                      }
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-cyan-500/20 text-white border-cyan-400/60 shadow-[0_0_16px_rgba(56,189,248,0.16)]'
                        : 'bg-[#081529] text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-cyan-300" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {comparedOffers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCompareSlide(true)}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors whitespace-nowrap"
              >
                <Scale className="w-3.5 h-3.5" />
                Compare Side-by-Side ({comparedOffers.length})
              </button>
            )}
          </div>

          {/* Route Summary Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1">
            <span>
              <strong className="font-mono text-white">{origin}</strong> ({originAirport?.city}) →{' '}
              <strong className="font-mono text-white">{destination}</strong> ({destAirport?.city}) ·{' '}
              <span className="font-mono text-cyan-300">{searchResult.routeDistanceKm.toLocaleString()} km</span> ·{' '}
              {tripType === 'round-trip' ? 'Round-Trip' : 'One-Way'} · {passengers} Pax · {cabinClass}
            </span>
            <span className="text-[11px] flex items-center gap-1 text-slate-500">
              <Clock className="w-3 h-3" />
              Updated {new Date().toLocaleTimeString()} (Demo Reference)
            </span>
          </div>

          {/* ---- VIEW 1: AVAILABLE TICKETS ---- */}
          {activeView === 'tickets' && (
            <div className="space-y-3">
              {loadingFares ? (
                <div className="bg-[#081529] border border-slate-800 rounded-2xl p-10 flex items-center justify-center gap-2.5 text-sm text-cyan-200">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Calculating dynamic route fares…
                </div>
              ) : searchResult.offers.length === 0 ? (
                <div className="bg-[#081529] border border-slate-800 rounded-2xl p-8 text-center space-y-2">
                  <p className="text-base font-bold text-white">
                    {cabinClass} is not offered by the selected carrier(s) on {origin} → {destination}.
                  </p>
                  <p className="text-xs text-slate-400">
                    Unavailable carriers for {cabinClass}: {searchResult.unavailableCarriersForCabin.join(', ') || 'None'}. Switch cabin class or clear preferred airline.
                  </p>
                </div>
              ) : (
                searchResult.offers.map((offer, idx) => {
                  const chosenIdx = selectedFareIndexMap[offer.id] ?? 0;
                  const chosenFare = offer.fareOptions[chosenIdx] ?? offer.fareOptions[0];
                  const totalBase = chosenFare.priceInrPerPax * passengers;
                  const totalTax = chosenFare.taxesInrPerPax * passengers;
                  const grandTotal = totalBase + totalTax;
                  const isCompared = compareIds.includes(offer.id);
                  const isLowest = idx === 0;

                  return (
                    <div
                      key={offer.id}
                      className={`rounded-2xl p-5 border transition-all bg-gradient-to-br from-[#0e1d35]/95 via-[#0a1629]/95 to-[#061020]/95 ${
                        isLowest
                          ? 'border-emerald-400/50 shadow-[0_0_24px_rgba(52,211,153,0.12)]'
                          : 'border-slate-700/75 hover:border-cyan-400/45'
                      }`}
                    >
                      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        {/* Airline + Schedule */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0 flex-1">
                          <div className="flex items-center gap-3 min-w-[175px]">
                            <div
                              className="w-11 h-11 rounded-xl flex items-center justify-center font-mono text-sm font-bold text-white shrink-0 border border-white/15 shadow-lg"
                              style={{ backgroundColor: offer.airlineAccent }}
                            >
                              {offer.airlineCode}
                            </div>
                            <div className="min-w-0">
                              {offer.linkedAirlineId ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenAirline(offer.linkedAirlineId!)}
                                  className="text-sm font-bold text-white hover:text-cyan-300 truncate block"
                                >
                                  {offer.airlineName}
                                </button>
                              ) : (
                                <div className="text-sm font-bold text-white truncate">{offer.airlineName}</div>
                              )}
                              <div className="text-[11px] font-mono text-slate-400">
                                {offer.flightNumber} · {offer.aircraft}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 flex-1 max-w-sm">
                            <div>
                              <div className="font-mono text-lg font-bold text-white tabular-nums">
                                {offer.departureTime}
                              </div>
                              <div className="text-xs font-mono text-slate-400">{offer.origin}</div>
                            </div>
                            <div className="flex-1 text-center">
                              <div className="text-[10px] font-mono text-cyan-300 tabular-nums">
                                {formatDurationLabel(offer.durationMinutes)}
                              </div>
                              <div className="h-px bg-gradient-to-r from-slate-600 via-cyan-400 to-slate-600 my-1 relative">
                                <Plane className="w-3 h-3 text-cyan-300 absolute -top-1.5 left-1/2 -translate-x-1/2" />
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {offer.stops === 0 ? 'Direct' : `1 Stop (${offer.stopAirport})`}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono text-lg font-bold text-white tabular-nums">
                                {offer.arrivalTime}
                              </div>
                              <div className="text-xs font-mono text-slate-400">{offer.destination}</div>
                            </div>
                          </div>
                        </div>

                        {/* Price + Actions */}
                        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between xl:justify-end gap-4 border-t xl:border-t-0 border-slate-800/80 pt-3 xl:pt-0">
                          <div className="text-left xl:text-right">
                            <div className="flex items-center xl:justify-end gap-1.5">
                              {isLowest && (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                                  LOWEST
                                </span>
                              )}
                              <span className="font-mono text-2xl font-bold text-white tabular-nums">
                                {formatMoneyFromInr(grandTotal, currency)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {formatMoneyFromInr(chosenFare.priceInrPerPax, currency)} base + {formatMoneyFromInr(chosenFare.taxesInrPerPax, currency)} tax / pax
                            </div>
                            <div className="text-[10px] text-amber-300 mt-0.5">
                              {offer.seatsRemaining} seats left (demo) · {offer.cabinClass}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleCompare(offer.id)}
                              className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                                isCompared
                                  ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/60'
                                  : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-cyan-400/40'
                              }`}
                            >
                              {isCompared ? 'Compared' : 'Compare'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedTicket({ offer, fareOption: chosenFare })}
                              className="px-4 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-sky-300 hover:from-cyan-300 hover:to-sky-200 rounded-xl transition-all whitespace-nowrap shadow-[0_0_16px_rgba(56,189,248,0.22)]"
                            >
                              VIEW TICKET
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Fare Category Selector Strip */}
                      <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                        {offer.fareOptions.map((fo, fi) => {
                          const active = fi === chosenIdx;
                          return (
                            <button
                              key={fo.category}
                              type="button"
                              onClick={() =>
                                setSelectedFareIndexMap((prev) => ({ ...prev, [offer.id]: fi }))
                              }
                              className={`px-2.5 py-1.5 text-[11px] rounded-lg border transition-all flex items-center gap-1.5 ${
                                active
                                  ? 'bg-cyan-500/20 text-white border-cyan-400/60'
                                  : 'bg-[#050e1f] text-slate-400 border-slate-800 hover:text-white'
                              }`}
                            >
                              <span className="font-semibold">{fo.category}</span>
                              <span className="font-mono text-cyan-300">
                                {formatMoneyFromInr(fo.priceInrPerPax, currency)}
                              </span>
                            </button>
                          );
                        })}
                        <span className="ml-auto text-[11px] text-slate-400 flex items-center gap-3">
                          <span className="flex items-center gap-1">
                            <Luggage className="w-3.5 h-3.5 text-cyan-400" />
                            {chosenFare.baggageKg}
                          </span>
                          <span className={chosenFare.refundable ? 'text-emerald-300' : 'text-rose-300'}>
                            {chosenFare.refundable ? 'Refundable' : 'Non-refundable'}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })
              )}

              {searchResult.unavailableCarriersForCabin.length > 0 && searchResult.offers.length > 0 && (
                <p className="text-[11px] text-slate-500 px-1">
                  Note: {searchResult.unavailableCarriersForCabin.join(', ')} do not offer {cabinClass} on this route and are excluded rather than fabricated.
                </p>
              )}
            </div>
          )}

          {/* ---- VIEW 2: DAILY PRICE CALENDAR ---- */}
          {activeView === 'calendar' && (
            <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">Daily Ticket Price Calendar</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Click any date to update your search. Colors show day-over-day change vs previous observation (DEMO DATA).
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { d: 1, label: 'Today' },
                      { d: 2, label: 'Tomorrow' },
                      { d: 7, label: 'Next 7d' },
                      { d: 15, label: 'Next 15d' },
                      { d: 30, label: 'Next 30d' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.d}
                      type="button"
                      onClick={() => {
                        setCalendarDays(opt.d);
                        if (opt.d === 1) setDepartureDate(getTodayIso());
                        if (opt.d === 2) setDepartureDate(getTomorrowIso());
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                        calendarDays === opt.d
                          ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                          : 'bg-[#040c1a] text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                <span className="flex items-center gap-1 text-emerald-300"><ArrowDown className="w-3 h-3" /> Decreased</span>
                <span className="flex items-center gap-1 text-rose-300"><ArrowUp className="w-3 h-3" /> Increased</span>
                <span className="flex items-center gap-1 text-sky-300"><Minus className="w-3 h-3" /> Unchanged</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">Lowest Priced Date</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                {calendarData.map((day) => {
                  const isSelected = day.date === departureDate;
                  const deltaClass =
                    day.changeFromPrevInr < 0
                      ? 'text-emerald-300'
                      : day.changeFromPrevInr > 0
                      ? 'text-rose-300'
                      : 'text-sky-300';
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => {
                        setDepartureDate(day.date);
                        setActiveView('tickets');
                      }}
                      className={`text-left p-3 rounded-xl border transition-all ${
                        day.isLowestOverall
                          ? 'bg-emerald-500/12 border-emerald-400/60 shadow-[0_0_16px_rgba(52,211,153,0.14)]'
                          : isSelected
                          ? 'bg-cyan-500/18 border-cyan-300/70'
                          : 'bg-[#050e1f] border-slate-800 hover:border-cyan-400/45'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-semibold text-slate-300">{day.dayLabel}</span>
                        {day.isLowestOverall && (
                          <span className="font-bold text-emerald-300">BEST</span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">{day.shortDate}</div>
                      <div className="font-mono text-base font-bold text-white mt-1.5 tabular-nums">
                        {formatMoneyFromInr(day.lowestFareInr, currency)}
                      </div>
                      <div className="flex items-center justify-between mt-1 text-[10px]">
                        <span className="font-mono text-slate-400">{day.airlineCode} · {day.flightOptionsCount} opt</span>
                        <span className={`font-mono flex items-center ${deltaClass}`}>
                          {day.changeFromPrevInr < 0 ? (
                            <ArrowDown className="w-2.5 h-2.5" />
                          ) : day.changeFromPrevInr > 0 ? (
                            <ArrowUp className="w-2.5 h-2.5" />
                          ) : (
                            <Minus className="w-2.5 h-2.5" />
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---- VIEW 3: PRICE HISTORY & ANALYTICS ---- */}
          {activeView === 'analytics' && (
            <TicketAnalyticsCharts
              calendar={chartCalendar}
              offers={searchResult.offers}
              cabinSummary={cabinSummary}
              history={history}
              currency={currency}
              selectedDate={departureDate}
              onSelectDate={(d) => {
                setDepartureDate(d);
                setActiveView('tickets');
              }}
            />
          )}

          {/* ---- VIEW 4: AI SMART FARE ANALYSIS ---- */}
          {activeView === 'ai' && (
            <div className="bg-[#081529] border border-cyan-400/35 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-cyan-300" />
                    AI Smart Fare Analysis
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Grounded in retrieved {origin} → {destination} fares and calendar data. AI never guarantees future price drops.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRunAiFareAnalysis}
                  disabled={aiLoading}
                  className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 rounded-xl transition-colors"
                >
                  {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {aiAnalysis ? 'Refresh Analysis' : 'Run AI Fare Analysis'}
                </button>
              </div>

              {aiError && (
                <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/35 rounded-xl px-4 py-3">
                  {aiError}
                </div>
              )}

              {aiLoading && (
                <div className="p-8 flex flex-col items-center justify-center gap-2 text-cyan-200 text-sm">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>Analyzing airline fares, cabin classes, and calendar trends…</span>
                </div>
              )}

              {!aiLoading && aiAnalysis && (
                <div className="space-y-3 text-sm">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1">Lowest Observed Price</div>
                      <p className="text-slate-200 text-xs leading-relaxed">{aiAnalysis.lowestPriceSummary}</p>
                    </div>
                    <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300 mb-1">Cheaper Travel Dates</div>
                      <p className="text-slate-200 text-xs leading-relaxed">{aiAnalysis.cheaperDatesInsight}</p>
                    </div>
                    <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">Airline Differences</div>
                      <p className="text-slate-200 text-xs leading-relaxed">{aiAnalysis.airlineComparison}</p>
                    </div>
                    <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300 mb-1">Cabin Class Trade-Offs</div>
                      <p className="text-slate-200 text-xs leading-relaxed">{aiAnalysis.cabinClassComparison}</p>
                    </div>
                  </div>

                  <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Historical Trend Assessment</div>
                    <p className="text-slate-200 text-xs leading-relaxed">{aiAnalysis.historicalTrendInsight}</p>
                  </div>

                  <div className="bg-amber-500/10 border border-amber-400/35 rounded-xl p-4 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Fare Restriction Warnings
                    </div>
                    <ul className="list-disc list-inside text-xs text-amber-100 space-y-1">
                      {aiAnalysis.fareRestrictionWarnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-cyan-500/12 border border-cyan-400/40 rounded-xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      AI Summary Guidance
                    </div>
                    <p className="text-slate-100 text-xs leading-relaxed">{aiAnalysis.recommendation}</p>
                    <p className="text-[11px] text-slate-400 mt-2 pt-2 border-t border-cyan-400/20">
                      {aiAnalysis.dataTransparencyNote}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---- VIEW 5: AI SMART FARE ALERTS ---- */}
          {activeView === 'alerts' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddAlert}
                className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5 space-y-3"
              >
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Bell className="w-4 h-4 text-cyan-300" />
                    Create Smart Fare Alert for {origin} → {destination} ({cabinClass})
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Alerts evaluate locally against retrieved reference fares and notify you whenever a route falls at or below your target.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex items-center gap-2 bg-[#040c1a] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                    <span className="font-mono text-cyan-300">{CURRENCY_RATES_FROM_INR[currency].symbol}</span>
                    <input
                      type="number"
                      min={1}
                      value={targetAlertInput}
                      onChange={(e) => setTargetAlertInput(e.target.value)}
                      placeholder="Target price"
                      className="bg-transparent w-32 font-mono focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    className="px-4 py-2.5 text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors"
                  >
                    Enable Route Alert
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {alerts.length === 0 ? (
                  <div className="bg-[#081529] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
                    No route fare alerts configured yet. Set a target price above to start tracking {origin} → {destination}.
                  </div>
                ) : (
                  alerts.map((rule) => {
                    const triggered =
                      rule.enabled &&
                      rule.lastObservedFareInr !== undefined &&
                      rule.lastObservedFareInr <= rule.targetPriceInr;
                    const diffInr =
                      triggered && rule.previousObservedFareInr
                        ? rule.previousObservedFareInr - rule.lastObservedFareInr!
                        : 0;
                    return (
                      <div
                        key={rule.id}
                        className={`bg-[#081529] border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          triggered ? 'border-emerald-400/55' : 'border-slate-800'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-white">
                              {rule.origin} → {rule.destination}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                              {rule.cabinClass}
                            </span>
                            {triggered && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                                TARGET HIT
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400">
                            Target: <strong className="font-mono text-cyan-200">{formatMoneyFromInr(rule.targetPriceInr, currency)}</strong>
                            {rule.lastObservedFareInr !== undefined && (
                              <>
                                {' · '}Observed: <strong className="font-mono text-white">{formatMoneyFromInr(rule.lastObservedFareInr, currency)}</strong>
                                {diffInr > 0 && (
                                  <span className="text-emerald-300 ml-1.5">
                                    (Saved {formatMoneyFromInr(diffInr, currency)})
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                          {rule.triggeredAirline && (
                            <div className="text-[11px] text-slate-500">
                              {rule.triggeredAirline} · Travel date {rule.triggeredDate}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleAlert(rule.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                              rule.enabled
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                                : 'bg-slate-900 text-slate-500 border-slate-700'
                            }`}
                          >
                            {rule.enabled ? 'Enabled' : 'Disabled'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAlert(rule.id)}
                            aria-label="Delete fare alert"
                            className="p-2 text-slate-400 hover:text-rose-300 rounded-lg border border-slate-800 hover:border-rose-400/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ---- SIDE-BY-SIDE AIRLINE COMPARISON SLIDE ---- */}
      {showCompareSlide && comparedOffers.length > 0 && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Side-by-Side Airline Comparison"
          onClick={() => setShowCompareSlide(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[88vh] bg-[#071326] border border-cyan-400/45 rounded-2xl overflow-hidden flex flex-col animate-view-enter shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Scale className="w-5 h-5 text-cyan-300" />
                <h3 className="text-lg font-bold text-white">
                  Side-by-Side Airline Comparison ({origin} → {destination})
                </h3>
              </div>
              <CloseCircleButton onClick={() => setShowCompareSlide(false)} ariaLabel="Close comparison" />
            </div>

            <div className="overflow-auto p-6">
              <table className="w-full text-xs sm:text-sm min-w-[600px]">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left py-2 pr-4 text-slate-400 font-medium">Attribute</th>
                    {comparedOffers.map((o) => (
                      <th key={o.id} className="text-left py-2 px-3 text-white font-bold">
                        {o.airlineName}
                        <div className="text-[11px] font-mono text-cyan-300 font-normal">{o.flightNumber}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  <tr>
                    <td className="py-3 pr-4 text-slate-400">Schedule</td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} className="py-3 px-3 font-mono text-white">
                        {o.departureTime} → {o.arrivalTime}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-slate-400">Duration &amp; Stops</td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} className="py-3 px-3 text-slate-200">
                        {formatDurationLabel(o.durationMinutes)} · {o.stops === 0 ? 'Direct' : `1 Stop (${o.stopAirport})`}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-slate-400">Cabin Class</td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} className="py-3 px-3 text-slate-200">{o.cabinClass}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-slate-400">Lowest Price ({passengers} Pax + Tax)</td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} className="py-3 px-3 font-mono font-bold text-cyan-300">
                        {formatMoneyFromInr((o.lowestFareInrPerPax + o.lowestTaxesInrPerPax) * passengers, currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-slate-400">Baggage Allowance</td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} className="py-3 px-3 text-slate-200">{o.fareOptions[0].baggageKg}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-slate-400">Refund Policy</td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} className="py-3 px-3 text-slate-200">
                        {o.fareOptions[0].refundable ? 'Refundable' : 'Non-refundable'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-slate-400">Cancellation Charge</td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} className="py-3 px-3 font-mono text-amber-300">
                        {formatMoneyFromInr(o.fareOptions[0].cancellationFeeInr, currency)} / pax
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---- TICKET DETAILS & PROVIDER REDIRECT SLIDE ---- */}
      {selectedTicket && (
        <div
          className="fixed inset-0 z-[65] flex justify-end bg-slate-950/75"
          role="dialog"
          aria-modal="true"
          aria-label="Ticket Details and Booking Provider"
          onClick={() => setSelectedTicket(null)}
        >
          <aside
            className="w-full max-w-lg h-full bg-[#071326] border-l border-cyan-400/50 shadow-2xl flex flex-col animate-drawer-slide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-[#050f20]">
              <div className="flex items-center gap-2.5">
                <Ticket className="w-5 h-5 text-cyan-300" />
                <div>
                  <h3 className="text-base font-bold text-white">Ticket Details &amp; Fare Rules</h3>
                  <p className="text-[11px] font-mono text-cyan-300">
                    {selectedTicket.offer.flightNumber} · {selectedTicket.fareOption.category}
                  </p>
                </div>
              </div>
              <CloseCircleButton onClick={() => setSelectedTicket(null)} ariaLabel="Close ticket details" />
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Metallic Silver Ticket Card */}
              <div className="rounded-2xl p-5 bg-gradient-to-br from-slate-200/15 via-slate-400/10 to-slate-800/40 border border-slate-300/35 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center font-mono text-sm font-bold text-white"
                      style={{ backgroundColor: selectedTicket.offer.airlineAccent }}
                    >
                      {selectedTicket.offer.airlineCode}
                    </div>
                    <div>
                      <div className="font-bold text-white">{selectedTicket.offer.airlineName}</div>
                      <div className="text-xs text-slate-300">{selectedTicket.offer.aircraft} · {selectedTicket.offer.cabinClass}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                    DEMO FARE
                  </span>
                </div>

                <div className="flex items-center justify-between font-mono pt-2 border-t border-white/10">
                  <div>
                    <div className="text-2xl font-bold text-white">{selectedTicket.offer.origin}</div>
                    <div className="text-xs text-slate-300">{selectedTicket.offer.departureTime}</div>
                  </div>
                  <div className="text-center text-xs text-cyan-200">
                    <div>{formatDurationLabel(selectedTicket.offer.durationMinutes)}</div>
                    <div className="text-[10px] text-slate-400">{selectedTicket.offer.departureDate}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-white">{selectedTicket.offer.destination}</div>
                    <div className="text-xs text-slate-300">{selectedTicket.offer.arrivalTime}</div>
                  </div>
                </div>
              </div>

              {/* Price Breakdown */}
              <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 space-y-2.5 text-sm">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Fare Breakdown ({passengers} Passenger{passengers > 1 ? 's' : ''})
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Base Fare × {passengers}</span>
                  <span className="font-mono tabular-nums">
                    {formatMoneyFromInr(selectedTicket.fareOption.priceInrPerPax * passengers, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Taxes &amp; Airport Charges</span>
                  <span className="font-mono tabular-nums">
                    {formatMoneyFromInr(selectedTicket.fareOption.taxesInrPerPax * passengers, currency)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-800 text-base font-bold text-white">
                  <span>Total Estimated Fare</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {formatMoneyFromInr(
                      (selectedTicket.fareOption.priceInrPerPax + selectedTicket.fareOption.taxesInrPerPax) * passengers,
                      currency,
                    )}
                  </span>
                </div>
              </div>

              {/* Baggage & Refund Rules */}
              <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  Baggage &amp; Policy Conditions
                </div>
                <div className="flex justify-between"><span className="text-slate-400">Check-in Baggage</span><span className="text-white">{selectedTicket.fareOption.baggageKg}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Cabin Baggage</span><span className="text-white">{selectedTicket.fareOption.cabinBagKg}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Seat Selection</span><span className="text-white">{selectedTicket.fareOption.seatSelection}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Meals</span><span className="text-white">{selectedTicket.fareOption.mealIncluded ? 'Included' : 'Available for purchase'}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Refund Policy</span><span className={selectedTicket.fareOption.refundable ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>{selectedTicket.fareOption.refundable ? 'Refundable' : 'Non-refundable'}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Cancellation Fee</span><span className="font-mono text-amber-300">{formatMoneyFromInr(selectedTicket.fareOption.cancellationFeeInr, currency)} / pax</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Date Change Fee</span><span className="font-mono text-slate-200">{formatMoneyFromInr(selectedTicket.fareOption.dateChangeFeeInr, currency)} / pax</span></div>
              </div>

              <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/35 rounded-xl p-3.5 leading-relaxed">
                This is a <strong>demonstration fare reference</strong> (live flight-fare API is not connected). SkyNex never claims a booking is completed — click below to continue directly on the official airline website to verify live availability and complete payment.
              </p>
            </div>

            <div className="p-5 border-t border-slate-800 bg-[#050f20]">
              <a
                href={selectedTicket.offer.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-sky-300 hover:from-cyan-300 hover:to-sky-200 rounded-xl transition-all shadow-[0_0_24px_rgba(56,189,248,0.28)]"
              >
                BOOK NOW on {selectedTicket.offer.providerName}
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

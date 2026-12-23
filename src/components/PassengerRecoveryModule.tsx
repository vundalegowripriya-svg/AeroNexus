import React, { useMemo, useState } from 'react';
import {
  Search,
  ArrowRight,
  ArrowUpRight,
  SlidersHorizontal,
  X,
  Plane,
  Box,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AlternativeFlight,
  FlightRecord,
  RebookingDraft,
  RecoveryTab,
} from '../types/aviation';
import {
  AIRLINES,
  AIRPORTS,
  AIRPORT_MAP,
  FLIGHTS,
  formatDuration,
  getAirlineById,
  getAlternativesForRoute,
} from '../data/aviationData';
import { AirlineLogo } from './AirlineLogo';
import { StatusText } from './StatusText';

interface PassengerRecoveryModuleProps {
  activeTab: RecoveryTab;
  onTabChange: (tab: RecoveryTab) => void;
  searchOrigin: string;
  searchDestination: string;
  disruptedContextFlight: string | null;
  onUpdateSearch: (origin: string, destination: string, disruptedFlight?: string | null) => void;
  onOpenAirline: (airlineId: string) => void;
  onSelectFlight: (flight: FlightRecord) => void;
  onRunAiAnalysis: (flight: FlightRecord) => void;
  rebookingDrafts: RebookingDraft[];
  onCreateDraft: (draft: Omit<RebookingDraft, 'id' | 'createdAt' | 'status'>) => void;
  onRemoveDraft: (id: string) => void;
}

export const PassengerRecoveryModule: React.FC<PassengerRecoveryModuleProps> = ({
  activeTab,
  onTabChange,
  searchOrigin,
  searchDestination,
  disruptedContextFlight,
  onUpdateSearch,
  onOpenAirline,
  onSelectFlight,
  onRunAiAnalysis,
  rebookingDrafts,
  onCreateDraft,
  onRemoveDraft,
}) => {
  const [travelDate, setTravelDate] = useState('2026-12-23');
  const [tableFilter, setTableFilter] = useState('');
  const [airlineFilter, setAirlineFilter] = useState('all');
  const [maxPrice, setMaxPrice] = useState<number>(1500);
  const [departureWindow, setDepartureWindow] = useState<'all' | 'morning' | 'afternoon' | 'evening'>('all');
  const [maxDurationHours, setMaxDurationHours] = useState<number>(24);
  const [sortBy, setSortBy] = useState<'price' | 'duration' | 'departure'>('price');
  const [selectedAlternative, setSelectedAlternative] = useState<AlternativeFlight | null>(null);
  const [passengersCount, setPassengersCount] = useState<number>(1);
  const [draftSubmittedNotice, setDraftSubmittedNotice] = useState<string | null>(null);
  const [explorerQuery, setExplorerQuery] = useState('');

  const cancelledFlights = useMemo(
    () =>
      FLIGHTS.filter((f) => f.status === 'Cancelled').filter((f) => {
        if (!tableFilter.trim()) return true;
        const q = tableFilter.toLowerCase();
        const airline = getAirlineById(f.airlineId);
        return (
          f.flightNumber.toLowerCase().includes(q) ||
          airline.name.toLowerCase().includes(q) ||
          f.origin.toLowerCase().includes(q) ||
          f.destination.toLowerCase().includes(q)
        );
      }),
    [tableFilter],
  );

  const delayedFlights = useMemo(
    () =>
      FLIGHTS.filter((f) => f.status === 'Delayed').filter((f) => {
        if (!tableFilter.trim()) return true;
        const q = tableFilter.toLowerCase();
        const airline = getAirlineById(f.airlineId);
        return (
          f.flightNumber.toLowerCase().includes(q) ||
          airline.name.toLowerCase().includes(q) ||
          f.origin.toLowerCase().includes(q) ||
          f.destination.toLowerCase().includes(q)
        );
      }),
    [tableFilter],
  );

  const totalCancelledPassengers = FLIGHTS.filter((f) => f.status === 'Cancelled').reduce(
    (sum, f) => sum + f.affectedPassengers,
    0,
  );
  const totalDelayedPassengers = FLIGHTS.filter((f) => f.status === 'Delayed').reduce(
    (sum, f) => sum + f.affectedPassengers,
    0,
  );

  const routeOptions = useMemo(() => {
    const base = getAlternativesForRoute(searchOrigin, searchDestination);
    const filtered = base.filter((opt) => {
      if (airlineFilter !== 'all' && opt.airlineId !== airlineFilter) return false;
      if (opt.estimatedFareUsd > maxPrice) return false;
      if (opt.durationMinutes > maxDurationHours * 60) return false;
      const hour = Number.parseInt(opt.departureTime.split(':')[0] ?? '0', 10);
      if (departureWindow === 'morning' && (hour < 5 || hour >= 12)) return false;
      if (departureWindow === 'afternoon' && (hour < 12 || hour >= 18)) return false;
      if (departureWindow === 'evening' && hour >= 5 && hour < 18) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'price') return a.estimatedFareUsd - b.estimatedFareUsd;
      if (sortBy === 'duration') return a.durationMinutes - b.durationMinutes;
      return a.departureTime.localeCompare(b.departureTime);
    });
  }, [searchOrigin, searchDestination, airlineFilter, maxPrice, maxDurationHours, departureWindow, sortBy]);

  const filteredAirlines = useMemo(() => {
    if (!explorerQuery.trim()) return AIRLINES;
    const q = explorerQuery.toLowerCase();
    return AIRLINES.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.iata.toLowerCase().includes(q) ||
        a.country.toLowerCase().includes(q) ||
        a.hubs.some((h) => h.toLowerCase().includes(q)),
    );
  }, [explorerQuery]);

  const handleFindForFlight = (flight: FlightRecord) => {
    setSelectedAlternative(null);
    setDraftSubmittedNotice(null);
    setAirlineFilter('all');
    onUpdateSearch(flight.origin, flight.destination, flight.flightNumber);
    onTabChange('alternatives');
  };

  const handleConfirmDraft = () => {
    if (!selectedAlternative) return;
    const airline = getAirlineById(selectedAlternative.airlineId);
    onCreateDraft({
      disruptedFlightNumber: disruptedContextFlight ?? undefined,
      selectedFlightNumber: selectedAlternative.flightNumber,
      airlineId: airline.id,
      airlineName: airline.name,
      origin: selectedAlternative.origin,
      destination: selectedAlternative.destination,
      travelDate,
      departureTime: selectedAlternative.departureTime,
      arrivalTime: selectedAlternative.arrivalTime,
      estimatedFareUsd: selectedAlternative.estimatedFareUsd,
      passengersCount,
      bookingProviderNote: `Draft queued for operator review. Final ticket purchase must be completed directly on ${airline.bookingPortalLabel}.`,
    });
    setDraftSubmittedNotice(
      `Recovery draft created for ${selectedAlternative.flightNumber} (${airline.name}). No ticket has been booked yet — operator review and external airline checkout are required.`,
    );
    setSelectedAlternative(null);
  };

  const quickCorridors = [
    { origin: 'DXB', dest: 'JFK', label: 'DXB → JFK' },
    { origin: 'LHR', dest: 'JFK', label: 'LHR → JFK' },
    { origin: 'FRA', dest: 'JFK', label: 'FRA → JFK' },
    { origin: 'SIN', dest: 'LHR', label: 'SIN → LHR' },
    { origin: 'DOH', dest: 'LHR', label: 'DOH → LHR' },
    { origin: 'SFO', dest: 'SIN', label: 'SFO → SIN' },
  ];

  return (
    <div className="space-y-8 animate-view-enter">
      {/* Unified Feature Header & Honest Data Attribution */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-mono text-cyan-400">
            Passenger Management · Unified Recovery Workspace
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Smart Passenger Recovery &amp; Airline Explorer
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Monitor cancelled and delayed flights, compare alternative routes, coordinate recovery approvals, and inspect any airline’s fleet in interactive 3D.
          </p>
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-1.5 shrink-0">
          <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Simulated operational schedules &amp; fare estimates</span>
        </div>
      </div>

      {/* Compact Single-Level Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0B1628] border border-slate-800/90">
          <p className="text-xs text-slate-400 mb-1">Cancelled Flights</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-rose-400">
            {FLIGHTS.filter((f) => f.status === 'Cancelled').length}
          </p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {totalCancelledPassengers.toLocaleString()} passengers impacted
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1628] border border-slate-800/90">
          <p className="text-xs text-slate-400 mb-1">Delayed Flights</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-amber-400">
            {FLIGHTS.filter((f) => f.status === 'Delayed').length}
          </p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {totalDelayedPassengers.toLocaleString()} passengers delayed
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1628] border border-slate-800/90">
          <p className="text-xs text-slate-400 mb-1">Recovery Drafts</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-cyan-300">
            {rebookingDrafts.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Pending checkout or approval
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1628] border border-slate-800/90">
          <p className="text-xs text-slate-400 mb-1">Airlines in Explorer</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-white">
            {AIRLINES.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            With interactive 3D aircraft
          </p>
        </div>
      </div>

      {/* Three Required Recovery Tabs + Filter Input */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-1 p-1 bg-[#0B1628] border border-slate-800 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'cancelled', label: `Cancelled Flights (${FLIGHTS.filter((f) => f.status === 'Cancelled').length})` },
              { id: 'delayed', label: `Delayed Flights (${FLIGHTS.filter((f) => f.status === 'Delayed').length})` },
              { id: 'alternatives', label: 'Alternative Flights & Rebooking' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(activeTab === 'cancelled' || activeTab === 'delayed') && (
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              placeholder="Filter flight, airline, or airport..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-[#0B1628] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
            {tableFilter && (
              <button
                type="button"
                onClick={() => setTableFilter('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label="Clear filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* TAB 1: CANCELLED FLIGHTS */}
      {activeTab === 'cancelled' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#0B1628]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#081221] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Flight &amp; Airline</th>
                  <th className="py-3.5 px-4 font-medium">Route</th>
                  <th className="py-3.5 px-4 font-medium">Scheduled</th>
                  <th className="py-3.5 px-4 font-medium">Status &amp; Reason</th>
                  <th className="py-3.5 px-4 font-medium text-right">Passengers</th>
                  <th className="py-3.5 px-4 font-medium text-right">Options</th>
                  <th className="py-3.5 px-4 font-medium text-right">Recovery Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {cancelledFlights.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No cancelled flights match “{tableFilter}”.
                    </td>
                  </tr>
                ) : (
                  cancelledFlights.map((flight) => {
                    const airline = getAirlineById(flight.airlineId);
                    return (
                      <tr key={flight.id} className="hover:bg-slate-800/35 transition-colors">
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onOpenAirline(airline.id)}
                              className="shrink-0 hover:opacity-90 transition-opacity"
                              aria-label={`Open ${airline.name} profile`}
                            >
                              <AirlineLogo airlineId={airline.id} size="md" />
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onSelectFlight(flight)}
                                className="font-mono font-semibold text-white hover:text-cyan-300 transition-colors block text-left"
                              >
                                {flight.flightNumber}
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenAirline(airline.id)}
                                className="text-xs text-slate-400 hover:text-cyan-300 transition-colors truncate block text-left"
                              >
                                {airline.name}
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-mono text-white font-medium">
                            {flight.origin} <span className="text-slate-500">→</span> {flight.destination}
                          </div>
                          <div className="text-xs text-slate-400">
                            {AIRPORT_MAP.get(flight.origin)?.city} to {AIRPORT_MAP.get(flight.destination)?.city}
                          </div>
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          <div>{flight.scheduledDeparture}</div>
                          <div className="text-xs text-slate-500">Arr. {flight.scheduledArrival}</div>
                        </td>
                        <td className="py-4 px-4 max-w-xs">
                          <StatusText status="Cancelled" className="mb-1" />
                          <p className="text-xs text-slate-400 leading-snug">{flight.reason}</p>
                        </td>
                        <td className="py-4 px-4 text-right font-mono tabular-nums text-white font-medium whitespace-nowrap">
                          {flight.affectedPassengers}
                        </td>
                        <td className="py-4 px-4 text-right font-mono tabular-nums text-cyan-300 whitespace-nowrap">
                          {flight.recoveryOptionsCount}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onRunAiAnalysis(flight)}
                              className="px-2.5 py-2 text-xs font-medium text-cyan-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                              title="Analyze with SkyNex AI agents"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              AI Plan
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFindForFlight(flight)}
                              className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              Find Alternative Flights
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DELAYED FLIGHTS */}
      {activeTab === 'delayed' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#0B1628]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#081221] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Flight &amp; Airline</th>
                  <th className="py-3.5 px-4 font-medium">Route</th>
                  <th className="py-3.5 px-4 font-medium">Scheduled vs Estimated</th>
                  <th className="py-3.5 px-4 font-medium">Delay &amp; Reason</th>
                  <th className="py-3.5 px-4 font-medium text-right">Impact</th>
                  <th className="py-3.5 px-4 font-medium text-right">Recovery Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {delayedFlights.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No delayed flights match “{tableFilter}”.
                    </td>
                  </tr>
                ) : (
                  delayedFlights.map((flight) => {
                    const airline = getAirlineById(flight.airlineId);
                    return (
                      <tr key={flight.id} className="hover:bg-slate-800/35 transition-colors">
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onOpenAirline(airline.id)}
                              className="shrink-0 hover:opacity-90 transition-opacity"
                              aria-label={`Open ${airline.name} profile`}
                            >
                              <AirlineLogo airlineId={airline.id} size="md" />
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onSelectFlight(flight)}
                                className="font-mono font-semibold text-white hover:text-cyan-300 transition-colors block text-left"
                              >
                                {flight.flightNumber}
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenAirline(airline.id)}
                                className="text-xs text-slate-400 hover:text-cyan-300 transition-colors truncate block text-left"
                              >
                                {airline.name}
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-mono text-white font-medium">
                            {flight.origin} <span className="text-slate-500">→</span> {flight.destination}
                          </div>
                          <div className="text-xs text-slate-400">{flight.aircraftModel}</div>
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums whitespace-nowrap">
                          <div className="text-slate-400 text-xs">
                            Sched. {flight.scheduledDeparture} – {flight.scheduledArrival}
                          </div>
                          <div className="text-amber-300 font-medium text-sm">
                            Est. {flight.estimatedDeparture} – {flight.estimatedArrival}
                          </div>
                        </td>
                        <td className="py-4 px-4 max-w-xs">
                          <div className="flex items-center gap-2 mb-1">
                            <StatusText status="Delayed" />
                            <span className="text-xs font-mono tabular-nums text-amber-300">
                              +{flight.delayMinutes}m
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-snug">{flight.reason}</p>
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          <div className="font-mono tabular-nums text-white font-medium">
                            {flight.affectedPassengers} pax
                          </div>
                          <div className="text-xs text-slate-400">
                            {(flight.delayMinutes ?? 0) >= 120 ? 'High connection risk' : 'Moderate risk'}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onRunAiAnalysis(flight)}
                              className="px-2.5 py-2 text-xs font-medium text-cyan-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              AI Plan
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFindForFlight(flight)}
                              className="px-3.5 py-2 text-xs font-semibold text-cyan-200 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              Check Alternative Flights
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ALTERNATIVE FLIGHTS & REBOOKING */}
      {activeTab === 'alternatives' && (
        <div className="space-y-6">
          {/* Context Banner if coming from a disrupted flight */}
          {disruptedContextFlight && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sm">
              <div className="text-sky-100">
                Searching alternatives for disrupted flight{' '}
                <span className="font-mono font-semibold text-cyan-300">{disruptedContextFlight}</span>{' '}
                on corridor <span className="font-mono">{searchOrigin} → {searchDestination}</span>.
              </div>
              <button
                type="button"
                onClick={() => onUpdateSearch('', '', null)}
                className="text-xs font-medium text-sky-300 hover:text-white whitespace-nowrap"
              >
                Show all corridors
              </button>
            </div>
          )}

          {/* Route Search & Filters */}
          <div className="p-5 rounded-xl bg-[#0B1628] border border-slate-800 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5" htmlFor="origin-select">
                  Departure Airport
                </label>
                <select
                  id="origin-select"
                  value={searchOrigin}
                  onChange={(e) => onUpdateSearch(e.target.value, searchDestination, null)}
                  className="w-full px-3 py-2 text-sm bg-[#081221] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="">Any Departure</option>
                  {AIRPORTS.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5" htmlFor="dest-select">
                  Destination Airport
                </label>
                <select
                  id="dest-select"
                  value={searchDestination}
                  onChange={(e) => onUpdateSearch(searchOrigin, e.target.value, null)}
                  className="w-full px-3 py-2 text-sm bg-[#081221] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="">Any Destination</option>
                  {AIRPORTS.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5" htmlFor="travel-date">
                  Travel Date
                </label>
                <input
                  id="travel-date"
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#081221] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5" htmlFor="sort-select">
                  Sort Options
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'price' | 'duration' | 'departure')}
                  className="w-full px-3 py-2 text-sm bg-[#081221] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="price">Lowest Estimated Fare</option>
                  <option value="duration">Shortest Duration</option>
                  <option value="departure">Earliest Departure</option>
                </select>
              </div>
            </div>

            {/* Secondary Filters Row */}
            <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Filters:
              </div>

              <select
                value={airlineFilter}
                onChange={(e) => setAirlineFilter(e.target.value)}
                aria-label="Filter by airline"
                className="px-2.5 py-1.5 text-xs bg-[#081221] border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-400"
              >
                <option value="all">All Airlines</option>
                {AIRLINES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>

              <select
                value={departureWindow}
                onChange={(e) =>
                  setDepartureWindow(e.target.value as 'all' | 'morning' | 'afternoon' | 'evening')
                }
                aria-label="Filter by departure time"
                className="px-2.5 py-1.5 text-xs bg-[#081221] border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-400"
              >
                <option value="all">Any Departure Time</option>
                <option value="morning">Morning (05:00 – 12:00)</option>
                <option value="afternoon">Afternoon (12:00 – 18:00)</option>
                <option value="evening">Evening / Night (18:00 – 05:00)</option>
              </select>

              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span>Max Fare:</span>
                <span className="font-mono tabular-nums text-cyan-300">${maxPrice}</span>
                <input
                  type="range"
                  min={300}
                  max={1500}
                  step={50}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-24 accent-cyan-400"
                />
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span>Max Duration:</span>
                <span className="font-mono tabular-nums text-cyan-300">{maxDurationHours}h</span>
                <input
                  type="range"
                  min={4}
                  max={24}
                  step={1}
                  value={maxDurationHours}
                  onChange={(e) => setMaxDurationHours(Number(e.target.value))}
                  className="w-20 accent-cyan-400"
                />
              </label>
            </div>

            {/* Quick Disrupted Corridors */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-500">Quick routes:</span>
              {quickCorridors.map((c) => {
                const isActive = searchOrigin === c.origin && searchDestination === c.dest;
                return (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => onUpdateSearch(c.origin, c.dest, null)}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                        : 'text-slate-400 hover:text-white bg-[#081221] border border-slate-800'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {draftSubmittedNotice && (
            <div className="flex items-start justify-between gap-4 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-100">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <span>{draftSubmittedNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setDraftSubmittedNotice(null)}
                className="text-emerald-300 hover:text-white shrink-0"
                aria-label="Dismiss notice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Selected Flight Booking Handoff Drawer/Panel */}
          {selectedAlternative && (() => {
            const airline = getAirlineById(selectedAlternative.airlineId);
            const totalEstimate = selectedAlternative.estimatedFareUsd * passengersCount;
            return (
              <div className="p-5 sm:p-6 rounded-xl bg-[#0D1E36] border border-cyan-400/50 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <AirlineLogo airlineId={airline.id} size="lg" />
                    <div>
                      <p className="text-xs font-mono text-cyan-300 mb-0.5">
                        Selected Recovery Option · Simulated Availability
                      </p>
                      <h3 className="text-lg font-semibold text-white">
                        {selectedAlternative.flightNumber} · {airline.name}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {selectedAlternative.origin} ({selectedAlternative.departureTime}) → {selectedAlternative.destination} ({selectedAlternative.arrivalTime}) · {formatDuration(selectedAlternative.durationMinutes)} · {selectedAlternative.stops === 0 ? 'Nonstop' : `1 stop via ${selectedAlternative.stopAirport}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedAlternative(null)}
                    className="p-1.5 text-slate-400 hover:text-white"
                    aria-label="Cancel selection"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-slate-700/70">
                  <div>
                    <label htmlFor="pax-count" className="block text-xs text-slate-400 mb-1">
                      Passengers to Transfer
                    </label>
                    <input
                      id="pax-count"
                      type="number"
                      min={1}
                      max={selectedAlternative.seatsAvailableEstimate}
                      value={passengersCount}
                      onChange={(e) =>
                        setPassengersCount(
                          Math.max(1, Math.min(selectedAlternative.seatsAvailableEstimate, Number(e.target.value) || 1)),
                        )
                      }
                      className="w-28 px-3 py-1.5 font-mono tabular-nums text-sm bg-[#081221] border border-slate-600 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 mb-1">Estimated Reference Total</p>
                    <p className="text-lg font-mono tabular-nums font-semibold text-white">
                      ${totalEstimate.toLocaleString()} USD
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 mb-1">External Booking Provider</p>
                    <p className="text-sm text-cyan-300">{airline.bookingPortalLabel}</p>
                  </div>
                </div>

                <p className="text-xs text-amber-200/90">
                  SkyNex displays simulated fares and does not issue tickets directly. Confirm live pricing and complete booking on the airline’s official portal.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleConfirmDraft}
                    className="px-4 py-2.5 text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Save Recovery Draft for Approval
                  </button>
                  <a
                    href={airline.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Continue to {airline.shortName} Website
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })()}

          {/* Available Alternative Flights List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-white">
                {routeOptions.length} Simulated Alternative Option{routeOptions.length === 1 ? '' : 's'}
              </h3>
              <span className="text-xs text-slate-400">
                Prices are illustrative USD estimates · Verify directly with provider
              </span>
            </div>

            {routeOptions.length === 0 ? (
              <div className="py-12 px-6 text-center rounded-xl border border-slate-800 bg-[#0B1628]">
                <Plane className="w-7 h-7 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-300 mb-1">
                  No alternative flights match your current route and filter criteria.
                </p>
                <p className="text-xs text-slate-500 mb-4">
                  Try widening your max fare/duration or clearing the route filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSearch('', '', null);
                    setAirlineFilter('all');
                    setMaxPrice(1500);
                    setMaxDurationHours(24);
                    setDepartureWindow('all');
                  }}
                  className="px-4 py-2 text-xs font-medium text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 rounded-lg transition-colors"
                >
                  Reset Search Filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#0B1628] overflow-hidden">
                {routeOptions.map((opt) => {
                  const airline = getAirlineById(opt.airlineId);
                  return (
                    <div
                      key={opt.id}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-[200px]">
                        <button
                          type="button"
                          onClick={() => onOpenAirline(airline.id)}
                          className="shrink-0 hover:opacity-90 transition-opacity"
                          aria-label={`Explore ${airline.name}`}
                        >
                          <AirlineLogo airlineId={airline.id} size="md" />
                        </button>
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenAirline(airline.id)}
                            className="text-sm font-semibold text-white hover:text-cyan-300 transition-colors block text-left"
                          >
                            {airline.name}
                          </button>
                          <p className="text-xs font-mono text-slate-400">
                            {opt.flightNumber} · {opt.aircraftModel}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-5 flex-1">
                        <div>
                          <p className="text-lg font-mono tabular-nums font-semibold text-white">
                            {opt.departureTime}
                          </p>
                          <p className="text-xs font-mono text-slate-400">{opt.origin}</p>
                        </div>

                        <div className="flex-1 max-w-[200px] text-center">
                          <p className="text-xs font-mono tabular-nums text-slate-300 mb-1">
                            {formatDuration(opt.durationMinutes)}
                          </p>
                          <div className="h-px bg-slate-700 relative">
                            <span className="absolute right-0 -top-1 w-2 h-2 rounded-full bg-cyan-400" />
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {opt.stops === 0 ? 'Nonstop' : `1 stop · ${opt.stopAirport}`}
                          </p>
                        </div>

                        <div>
                          <p className="text-lg font-mono tabular-nums font-semibold text-white">
                            {opt.arrivalTime}
                          </p>
                          <p className="text-xs font-mono text-slate-400">{opt.destination}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between lg:justify-end gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-800">
                        <div className="lg:text-right">
                          <p className="text-lg font-mono tabular-nums font-semibold text-white">
                            ${opt.estimatedFareUsd}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Est. {opt.cabinClass} · {opt.seatsAvailableEstimate} seats
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setPassengersCount(1);
                            setSelectedAlternative(opt);
                          }}
                          className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          Select Flight
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Saved Rebooking Drafts & Approval Status */}
          {rebookingDrafts.length > 0 && (
            <div className="space-y-3 pt-4">
              <h3 className="text-base font-semibold text-white">
                Rebooking Status &amp; Saved Drafts ({rebookingDrafts.length})
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0B1628]">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#081221] text-xs text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4 font-medium">Selected Flight</th>
                      <th className="py-3 px-4 font-medium">Route &amp; Date</th>
                      <th className="py-3 px-4 font-medium text-right">Pax</th>
                      <th className="py-3 px-4 font-medium text-right">Est. Total</th>
                      <th className="py-3 px-4 font-medium">Rebooking Status</th>
                      <th className="py-3 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {rebookingDrafts.map((draft) => {
                      const airline = getAirlineById(draft.airlineId);
                      return (
                        <tr key={draft.id}>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => onOpenAirline(airline.id)}
                              className="flex items-center gap-2.5 text-left hover:text-cyan-300 transition-colors"
                            >
                              <AirlineLogo airlineId={airline.id} size="sm" />
                              <div>
                                <div className="font-mono font-semibold text-white">
                                  {draft.selectedFlightNumber}
                                </div>
                                <div className="text-xs text-slate-400">{airline.name}</div>
                              </div>
                            </button>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-200 whitespace-nowrap">
                            {draft.origin} → {draft.destination} · {draft.travelDate} ({draft.departureTime})
                            {draft.disruptedFlightNumber && (
                              <span className="block text-slate-400">
                                From {draft.disruptedFlightNumber}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                            {draft.passengersCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                            ${(draft.estimatedFareUsd * draft.passengersCount).toLocaleString()}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`text-xs font-medium ${
                                draft.status.startsWith('Approved')
                                  ? 'text-emerald-400'
                                  : draft.status.startsWith('Hold')
                                  ? 'text-rose-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              {draft.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <a
                                href={airline.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                Portal <ArrowUpRight className="w-3 h-3" />
                              </a>
                              <button
                                type="button"
                                onClick={() => onRemoveDraft(draft.id)}
                                className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                                aria-label="Remove draft"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AIRLINE EXPLORER DIRECTORY (Embedded Inside the Unified Feature) */}
      <section className="pt-8 border-t border-slate-800/80 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-cyan-400 mb-1">Airline Explorer</p>
            <h2 className="text-xl font-semibold text-white">
              Interactive Airline Profiles &amp; 3D Aircraft Fleet
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Select any airline below — or click any airline name or logo in SkyNex — to explore its 360° 3D aircraft model, history, and operations.
            </p>
          </div>
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={explorerQuery}
              onChange={(e) => setExplorerQuery(e.target.value)}
              placeholder="Search airlines or hubs..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#0B1628] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {filteredAirlines.map((airline) => {
            const flagship = airline.fleet[0];
            const opCount = FLIGHTS.filter((f) => f.airlineId === airline.id).length;
            return (
              <button
                key={airline.id}
                type="button"
                onClick={() => onOpenAirline(airline.id)}
                className="group text-left p-4 rounded-xl bg-[#0B1628] border border-slate-800/90 hover:border-cyan-400/60 hover:bg-[#0F1E36] transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <AirlineLogo airlineId={airline.id} size="md" />
                    <span className="font-mono text-xs text-slate-400">{airline.iata}</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white group-hover:text-cyan-300 transition-colors">
                      {airline.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {airline.country} · Est. {airline.established}
                    </p>
                  </div>
                  <div className="text-xs text-slate-300 space-y-1">
                    <p className="truncate">
                      <span className="text-slate-500">Hub:</span>{' '}
                      <span className="font-mono">{airline.hubs.join(', ')}</span>
                    </p>
                    <p className="truncate">
                      <span className="text-slate-500">Fleet:</span> {flagship.model}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs font-medium text-cyan-300">
                  <span className="inline-flex items-center gap-1">
                    <Box className="w-3.5 h-3.5" />
                    3D View ({opCount} flights)
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

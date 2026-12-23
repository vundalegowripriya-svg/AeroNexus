import React, { useMemo } from 'react';
import {
  Info,
  CloudSun,
  PlaneLanding,
  PlaneTakeoff,
  AlertTriangle,
  Building2,
  GitBranch,
  Ticket,
  ChevronLeft,
  Clock,
  Wind,
  Eye,
  Droplets,
  Cloud,
  CloudRain,
  RefreshCw,
  MapPin,
  Sparkles,
  Loader2,
  CheckCircle2,
  ArrowRight,
  Wifi,
  Coffee,
  Car,
  ShieldCheck,
  Briefcase,
} from 'lucide-react';
import type {
  AirportWeatherData,
  DelayAnalysisResult,
  DigitalTwinAirport,
  DigitalTwinFlight,
  DigitalTwinFlightStatus,
} from '../../types/aviation';
import {
  DIGITAL_TWIN_FLIGHTS,
  estimateFlightDurationMin,
  formatDurationLabel,
  formatLocalDate,
  formatLocalTime,
  getDigitalTwinAirport,
  haversineDistanceKm,
} from '../../data/digitalTwinData';
import { CloseCircleButton } from '../CloseCircleButton';

export type AirportSlideSection =
  | 'overview'
  | 'weather'
  | 'arrivals'
  | 'departures'
  | 'delays'
  | 'terminals'
  | 'connections'
  | 'tickets';

interface AirportInfoSlideProps {
  airport: DigitalTwinAirport;
  section: AirportSlideSection;
  onSectionChange: (section: AirportSlideSection) => void;
  onCloseTop: () => void;
  weather: AirportWeatherData;
  weatherLoading: boolean;
  onRefreshWeather: () => void;
  nowTick: Date;
  delayAnalyses: Record<string, DelayAnalysisResult>;
  delayLoadingId: string | null;
  delayError: string | null;
  onAnalyzeDelay: (flight: DigitalTwinFlight) => void;
  onOpenAirline: (airlineId: string) => void;
  onSetRouteFrom: (code: string) => void;
  onSetRouteTo: (code: string) => void;
  onPreviewConnection: (from: string, to: string) => void;
  onOpenTerminal3D: () => void;
  onOpenAirport3D: () => void;
  onFindAlternatives: (origin: string, destination: string, flightNumber?: string) => void;
  onOpenTicketIntelligence?: (origin: string, destination?: string) => void;
}

const SLIDE_SECTIONS: Array<{
  id: AirportSlideSection;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
}> = [
  { id: 'overview', label: 'OVERVIEW', shortLabel: 'Overview', icon: Info, accent: 'text-cyan-300' },
  { id: 'weather', label: 'WEATHER', shortLabel: 'Weather', icon: CloudSun, accent: 'text-sky-300' },
  { id: 'arrivals', label: 'ARRIVALS', shortLabel: 'Arrivals', icon: PlaneLanding, accent: 'text-emerald-300' },
  { id: 'departures', label: 'DEPARTURES', shortLabel: 'Departures', icon: PlaneTakeoff, accent: 'text-blue-300' },
  { id: 'delays', label: 'DELAY INFORMATION', shortLabel: 'Delays', icon: AlertTriangle, accent: 'text-orange-300' },
  { id: 'terminals', label: 'TERMINALS', shortLabel: 'Terminals', icon: Building2, accent: 'text-indigo-300' },
  { id: 'connections', label: 'FLIGHT CONNECTIONS', shortLabel: 'Connections', icon: GitBranch, accent: 'text-teal-300' },
  { id: 'tickets', label: 'TICKET DETAILS', shortLabel: 'Tickets', icon: Ticket, accent: 'text-amber-300' },
];

const STATUS_STYLE: Record<DigitalTwinFlightStatus, string> = {
  'ON TIME': 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  DELAYED: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
  CANCELLED: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
  BOARDING: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
  LANDED: 'bg-purple-500/15 text-purple-300 border-purple-400/35',
};

const STANDARD_FACILITIES = [
  { label: 'Free High-Speed Wi-Fi', icon: Wifi },
  { label: 'Lounges & Dining', icon: Coffee },
  { label: 'Parking & Ground Transit', icon: Car },
  { label: 'Medical & Fast-Track Security', icon: ShieldCheck },
  { label: 'Baggage & Recovery Desks', icon: Briefcase },
];

export const AirportInfoSlide: React.FC<AirportInfoSlideProps> = ({
  airport,
  section,
  onSectionChange,
  onCloseTop,
  weather,
  weatherLoading,
  onRefreshWeather,
  nowTick,
  delayAnalyses,
  delayLoadingId,
  delayError,
  onAnalyzeDelay,
  onOpenAirline,
  onSetRouteFrom,
  onSetRouteTo,
  onPreviewConnection,
  onOpenTerminal3D,
  onOpenAirport3D,
  onFindAlternatives,
  onOpenTicketIntelligence,
}) => {
  const activeMeta = SLIDE_SECTIONS.find((s) => s.id === section) ?? SLIDE_SECTIONS[0];
  const HeaderIcon = activeMeta.icon;

  const { arrivals, departures, delayed } = useMemo(() => {
    const arr = DIGITAL_TWIN_FLIGHTS.filter((f) => f.destination === airport.code);
    const dep = DIGITAL_TWIN_FLIGHTS.filter((f) => f.origin === airport.code);
    const del = [...dep, ...arr].filter(
      (f, idx, self) =>
        (f.status === 'DELAYED' || f.status === 'CANCELLED') &&
        self.findIndex((x) => x.id === f.id) === idx,
    );
    return { arrivals: arr, departures: dep, delayed: del };
  }, [airport.code]);

  // Representative ticket fare estimates grounded in route distance
  const ticketOptions = useMemo(() => {
    return airport.connections.slice(0, 8).map((destCode, idx) => {
      const dest = getDigitalTwinAirport(destCode);
      const km = dest ? haversineDistanceKm(airport, dest) : 800;
      const mins = estimateFlightDurationMin(km);
      const isDomestic = Boolean(dest && airport.isIndia && dest.isIndia);
      const estFareUsd = isDomestic
        ? Math.round(52 + km * 0.045 + (idx % 3) * 14)
        : Math.round(180 + km * 0.095 + (idx % 3) * 42);
      return {
        destCode,
        destCity: dest?.city ?? destCode,
        destCountry: dest?.country ?? '',
        km,
        durationLabel: formatDurationLabel(mins),
        isDomestic,
        estFareUsd,
        cabin: idx % 4 === 0 ? 'Premium Economy' : 'Economy',
      };
    });
  }, [airport]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-label={`${airport.name} — ${activeMeta.label}`}
      onClick={onCloseTop}
    >
      <aside
        className="w-full max-w-xl h-full bg-[#071326] border-l border-cyan-400/40 shadow-[0_0_60px_rgba(0,0,0,0.85)] flex flex-col animate-drawer-slide"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar: Back Button + Visible Title + Recognizable Icon + Circular X Exit */}
        <div className="px-5 py-4 border-b border-slate-800/90 bg-[#050f20] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {section !== 'overview' && (
              <button
                type="button"
                onClick={() => onSectionChange('overview')}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 rounded-lg transition-colors shrink-0"
                aria-label="Back to Airport Overview"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            <div className={`w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center shrink-0 ${activeMeta.accent}`}>
              <HeaderIcon className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-cyan-300">
                  {airport.code} / {airport.icao}
                </span>
                <span className="text-[11px] text-slate-500">·</span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 truncate">
                  {activeMeta.label}
                </span>
              </div>
              <h2 className="text-base font-bold text-white truncate">
                {airport.city} — {airport.name}
              </h2>
            </div>
          </div>

          <CloseCircleButton
            onClick={onCloseTop}
            ariaLabel={section === 'overview' ? 'Close airport information' : `Close ${activeMeta.shortLabel}`}
          />
        </div>

        {/* 8-Section Icon Navigation Strip */}
        <div className="px-4 py-3 border-b border-slate-800/80 bg-[#061121] shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max">
            {SLIDE_SECTIONS.map((s) => {
              const Icon = s.icon;
              const isActive = section === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSectionChange(s.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-cyan-500/20 text-white border-cyan-400/60 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                      : 'bg-[#08172d] text-slate-400 border-slate-800 hover:text-white hover:border-slate-600'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-cyan-300' : s.accent}`} />
                  {s.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Active Section Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 animate-view-enter" key={`${airport.code}-${section}`}>
          {/* ---- 1. OVERVIEW ---- */}
          {section === 'overview' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md border ${
                    airport.operationalStatus === 'Normal Operations'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                      : 'bg-orange-500/15 text-orange-300 border-orange-400/40'
                  }`}
                >
                  {airport.operationalStatus}
                </span>
                <span className="px-2.5 py-1 text-[11px] font-mono bg-slate-900 border border-slate-700 text-slate-300 rounded-md">
                  {airport.country} · {airport.region}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-3.5">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    Current Local Time
                  </div>
                  <div className="font-mono text-xl font-bold text-white mt-1 tabular-nums">
                    {formatLocalTime(airport.timezone, nowTick)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {formatLocalDate(airport.timezone, nowTick)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSectionChange('weather')}
                  className="text-left bg-[#040c1a] hover:bg-slate-900/90 border border-slate-800 hover:border-cyan-400/40 rounded-xl p-3.5 transition-colors"
                >
                  <div className="text-[11px] text-slate-400 flex items-center justify-between">
                    <span>Weather</span>
                    <span className={weather.source === 'live' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                      {weather.source === 'live' ? 'LIVE' : 'DEMO'}
                    </span>
                  </div>
                  <div className="font-mono text-xl font-bold text-white mt-1 tabular-nums">
                    {weather.temperatureC}°C
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {weather.condition} · {weather.windSpeedKmh} km/h
                  </div>
                </button>
              </div>

              <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 text-slate-300 font-semibold">
                  <MapPin className="w-4 h-4 text-cyan-400" />
                  Location &amp; Station Metadata
                </div>
                <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-slate-300">
                  <div><span className="text-slate-500">Coordinates:</span> <span className="font-mono">{airport.lat.toFixed(4)}°, {airport.lon.toFixed(4)}°</span></div>
                  <div><span className="text-slate-500">Elevation:</span> <span className="font-mono">{airport.elevationM} m</span></div>
                  <div><span className="text-slate-500">Runways:</span> <span className="font-mono">{airport.runways.length}</span></div>
                  <div><span className="text-slate-500">Terminals:</span> <span className="font-mono">{airport.terminals.length}</span></div>
                  <div className="col-span-2"><span className="text-slate-500">Capacity (ref):</span> {airport.annualPassengersLabel}</div>
                </div>
              </div>

              {/* Counts Grid linking straight into sections */}
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSectionChange('arrivals')}
                  className="bg-[#040c1a] hover:border-emerald-400/45 border border-slate-800 rounded-xl p-3 text-center transition-colors"
                >
                  <div className="font-mono text-xl font-bold text-emerald-300 tabular-nums">{arrivals.length}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Arrivals</div>
                </button>
                <button
                  type="button"
                  onClick={() => onSectionChange('departures')}
                  className="bg-[#040c1a] hover:border-sky-400/45 border border-slate-800 rounded-xl p-3 text-center transition-colors"
                >
                  <div className="font-mono text-xl font-bold text-sky-300 tabular-nums">{departures.length}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Departures</div>
                </button>
                <button
                  type="button"
                  onClick={() => onSectionChange('delays')}
                  className="bg-[#040c1a] hover:border-orange-400/45 border border-slate-800 rounded-xl p-3 text-center transition-colors"
                >
                  <div className="font-mono text-xl font-bold text-orange-300 tabular-nums">{delayed.length}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Delays / Cxl</div>
                </button>
              </div>

              {/* Facilities */}
              <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                <div className="text-xs font-semibold text-slate-300 mb-3">Airport Facilities</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {STANDARD_FACILITIES.map((fac) => {
                    const Icon = fac.icon;
                    return (
                      <div key={fac.label} className="flex items-center gap-2 text-xs text-slate-300">
                        <Icon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>{fac.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSetRouteFrom(airport.code)}
                  className="px-3 py-2.5 text-xs font-semibold text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 rounded-xl transition-colors"
                >
                  Set as FROM
                </button>
                <button
                  type="button"
                  onClick={() => onSetRouteTo(airport.code)}
                  className="px-3 py-2.5 text-xs font-semibold text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 rounded-xl transition-colors"
                >
                  Set as TO
                </button>
                <button
                  type="button"
                  onClick={onOpenTerminal3D}
                  className="px-3 py-2.5 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 rounded-xl transition-colors"
                >
                  3D Terminal View
                </button>
                <button
                  type="button"
                  onClick={onOpenAirport3D}
                  className="px-3 py-2.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors"
                >
                  3D Airport Model
                </button>
              </div>
            </>
          )}

          {/* ---- 2. WEATHER ---- */}
          {section === 'weather' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md border ${
                    weather.source === 'live'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                      : 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                  }`}
                >
                  {weather.source === 'live' ? 'Live · Open-Meteo' : 'Demonstration Data (Live Unavailable)'}
                </span>
                <button
                  type="button"
                  onClick={onRefreshWeather}
                  disabled={weatherLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 rounded-lg"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {weather.alerts.length > 0 && (
                <div className="bg-orange-500/12 border border-orange-400/45 rounded-xl p-3.5 space-y-1">
                  <div className="text-xs font-bold text-orange-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Active Weather Alerts
                  </div>
                  {weather.alerts.map((al, i) => (
                    <p key={i} className="text-xs text-orange-100">{al}</p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                  <CloudSun className="w-5 h-5 text-cyan-300 mb-1.5" />
                  <div className="text-[11px] text-slate-400">Temperature</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums">{weather.temperatureC}°C</div>
                  <div className="text-xs text-slate-300 mt-0.5">{weather.condition}</div>
                </div>
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                  <Wind className="w-5 h-5 text-emerald-400 mb-1.5" />
                  <div className="text-[11px] text-slate-400">Wind Speed</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums">{weather.windSpeedKmh} km/h</div>
                  <div className="text-xs text-slate-300 mt-0.5">{weather.windDirection} ({weather.windDirectionDeg}°)</div>
                </div>
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                  <Droplets className="w-5 h-5 text-sky-400 mb-1.5" />
                  <div className="text-[11px] text-slate-400">Humidity</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums">{weather.humidityPercent}%</div>
                </div>
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                  <Eye className="w-5 h-5 text-violet-400 mb-1.5" />
                  <div className="text-[11px] text-slate-400">Visibility</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums">{weather.visibilityKm} km</div>
                </div>
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                  <Cloud className="w-5 h-5 text-slate-300 mb-1.5" />
                  <div className="text-[11px] text-slate-400">Cloud Cover</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums">{weather.cloudCoverPercent}%</div>
                </div>
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4">
                  <CloudRain className="w-5 h-5 text-cyan-400 mb-1.5" />
                  <div className="text-[11px] text-slate-400">Rain Probability</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums">{weather.rainProbabilityPercent}%</div>
                </div>
              </div>
            </div>
          )}

          {/* ---- 3. ARRIVALS ---- */}
          {section === 'arrivals' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Representative arrival records for <strong className="text-white">{airport.code}</strong> (Demonstration Data).
              </p>
              {arrivals.length === 0 ? (
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-6 text-center text-sm text-slate-400">
                  No sample arrival records loaded for {airport.code}. Try checking Flight Connections or Ticket Details.
                </div>
              ) : (
                arrivals.map((f) => (
                  <div key={f.id} className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-white">{f.flightNumber}</span>
                        <span className="text-xs text-slate-400 ml-2">
                          {f.linkedAirlineId ? (
                            <button
                              type="button"
                              onClick={() => onOpenAirline(f.linkedAirlineId!)}
                              className="text-cyan-300 hover:underline"
                            >
                              {f.airlineName}
                            </button>
                          ) : (
                            f.airlineName
                          )}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${STATUS_STYLE[f.status]}`}>
                        {f.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300 font-mono">
                      <span>From {f.origin} → {f.destination}</span>
                      <span>Sched {f.scheduledTime} · Est {f.estimatedTime}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {f.aircraft} · Gate {f.gate} · {f.terminal}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ---- 4. DEPARTURES ---- */}
          {section === 'departures' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Representative departure records from <strong className="text-white">{airport.code}</strong> (Demonstration Data).
              </p>
              {departures.length === 0 ? (
                <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-6 text-center text-sm text-slate-400">
                  No sample departure records loaded for {airport.code}. Open Ticket Details to explore available corridors.
                </div>
              ) : (
                departures.map((f) => (
                  <div key={f.id} className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-white">{f.flightNumber}</span>
                        <span className="text-xs text-slate-400 ml-2">
                          {f.linkedAirlineId ? (
                            <button
                              type="button"
                              onClick={() => onOpenAirline(f.linkedAirlineId!)}
                              className="text-cyan-300 hover:underline"
                            >
                              {f.airlineName}
                            </button>
                          ) : (
                            f.airlineName
                          )}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${STATUS_STYLE[f.status]}`}>
                        {f.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300 font-mono">
                      <span>{f.origin} → {f.destination}</span>
                      <span>Sched {f.scheduledTime} · Est {f.estimatedTime}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500">Gate {f.gate} · {f.terminal}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPreviewConnection(f.origin, f.destination)}
                          className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
                        >
                          Show Route
                        </button>
                        <button
                          type="button"
                          onClick={() => onFindAlternatives(f.origin, f.destination, f.flightNumber)}
                          className="text-[11px] font-semibold text-amber-300 hover:text-amber-200"
                        >
                          Ticket Options
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ---- 5. DELAY INFORMATION ---- */}
          {section === 'delays' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Delayed/cancelled records at {airport.code} (Demonstration Data). AI analysis provides predictive reasoning, not airline confirmation.
              </p>
              {delayError && (
                <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/30 rounded-lg px-3 py-2">
                  {delayError}
                </div>
              )}
              {delayed.length === 0 ? (
                <div className="bg-[#040c1a] border border-emerald-500/30 rounded-xl p-6 text-center text-sm text-emerald-300">
                  No active delays or cancellations in demonstration records for {airport.code}.
                </div>
              ) : (
                delayed.map((f) => {
                  const analysis = delayAnalyses[f.id];
                  const loading = delayLoadingId === f.id;
                  return (
                    <div key={f.id} className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-white">
                          {f.flightNumber} <span className="text-cyan-400 text-xs">{f.origin}→{f.destination}</span>
                        </span>
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${STATUS_STYLE[f.status]}`}>
                          {f.status}{f.delayMinutes ? ` +${f.delayMinutes}m` : ''}
                        </span>
                      </div>
                      {f.reason && <p className="text-xs text-slate-300">{f.reason}</p>}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onAnalyzeDelay(f)}
                          disabled={loading}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 rounded-lg"
                        >
                          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                          {analysis ? 'Refresh AI Analysis' : 'AI Delay Analysis'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onFindAlternatives(f.origin, f.destination, f.flightNumber)}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg"
                        >
                          Rebook Alternatives
                        </button>
                      </div>
                      {analysis && (
                        <div className="bg-[#061428] border border-cyan-400/30 rounded-lg p-3 space-y-1.5 text-xs">
                          <div className="flex justify-between">
                            <span className="font-semibold text-cyan-300">AI Prediction</span>
                            <span className="font-mono text-amber-300">Risk: {analysis.riskLevel}</span>
                          </div>
                          <p className="text-slate-200">{analysis.explanation}</p>
                          <p className="text-emerald-300 flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>{analysis.passengerGuidance}</span>
                          </p>
                          <p className="text-[10px] text-slate-500">{analysis.confirmationNote}</p>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ---- 6. TERMINALS ---- */}
          {section === 'terminals' && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                {airport.terminals.map((term, i) => (
                  <div key={term} className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-white">{term}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Check-in · Security · Boarding Gates · Lounges · Baggage Claim
                      </div>
                    </div>
                    <span className="font-mono text-xs text-cyan-300">T{i + 1}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Runways</div>
                {airport.runways.map((r) => (
                  <div key={r.id} className="bg-[#040c1a] border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-cyan-300">{r.id}</span>
                    <span className="text-slate-300 tabular-nums">{r.lengthM.toLocaleString()} m · {r.surface}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onOpenTerminal3D}
                className="w-full py-3 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors"
              >
                Open Interactive 3D Inside-Terminal View
              </button>
            </div>
          )}

          {/* ---- 7. FLIGHT CONNECTIONS ---- */}
          {section === 'connections' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Select any connected airport to draw its animated curved flight path on the map.
              </p>
              <div className="space-y-2">
                {airport.connections.map((code) => {
                  const target = getDigitalTwinAirport(code);
                  if (!target) return null;
                  const km = haversineDistanceKm(airport, target);
                  const dur = formatDurationLabel(estimateFlightDurationMin(km));
                  const isDomestic = airport.isIndia && target.isIndia;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onPreviewConnection(airport.code, code)}
                      className="w-full flex items-center justify-between gap-3 bg-[#040c1a] hover:bg-slate-900 border border-slate-800 hover:border-cyan-400/45 rounded-xl px-4 py-3 text-left transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-white">
                            {airport.code} <span className="text-cyan-400">→</span> {code}
                          </span>
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${isDomestic ? 'bg-sky-500/15 text-sky-300' : 'bg-indigo-500/15 text-indigo-300'}`}>
                            {isDomestic ? 'DOM' : 'INTL'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">{target.city}, {target.country}</div>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums">
                        <div className="text-cyan-300">{km.toLocaleString()} km</div>
                        <div className="text-slate-500">{dur}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---- 8. TICKET DETAILS ---- */}
          {section === 'tickets' && (
            <div className="space-y-4">
              {onOpenTicketIntelligence && (
                <button
                  type="button"
                  onClick={() => onOpenTicketIntelligence(airport.code)}
                  className="w-full py-3 px-4 text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-sky-300 hover:from-cyan-300 hover:to-sky-200 rounded-xl transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(56,189,248,0.25)]"
                >
                  <Sparkles className="w-4 h-4" />
                  Open Full AI Ticket Intelligence for {airport.code}
                </button>
              )}

              <div className="bg-amber-500/10 border border-amber-400/35 rounded-xl p-3.5 text-xs text-amber-100 leading-relaxed">
                Fares shown below are <strong>DEMO DATA reference estimates</strong> (live fare provider API is not connected). Select any corridor to view all cabin classes, 30-day calendar, airline comparison, and AI fare analysis.
              </div>

              <div className="space-y-2.5">
                {ticketOptions.map((opt) => (
                  <div
                    key={opt.destCode}
                    className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">
                          {airport.code} <span className="text-cyan-400">→</span> {opt.destCode}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {opt.cabin}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {opt.destCity} ({opt.destCountry}) · {opt.durationLabel} · {opt.km.toLocaleString()} km
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <div className="text-right">
                        <div className="font-mono text-lg font-bold text-amber-300 tabular-nums">
                          ${opt.estFareUsd}
                        </div>
                        <div className="text-[10px] text-slate-500">Demo est.</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenTicketIntelligence
                            ? onOpenTicketIntelligence(airport.code, opt.destCode)
                            : onFindAlternatives(airport.code, opt.destCode)
                        }
                        className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Analyze
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Minimal Footer */}
        <div className="px-5 py-3 border-t border-slate-800/80 bg-[#050f20] flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span>Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">ESC</kbd> or <strong className="text-slate-300">X</strong> to close active slide</span>
          <span className="font-mono text-cyan-400">{airport.code}</span>
        </div>
      </aside>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Map as MapIcon,
  PlaneTakeoff,
  CloudSun,
  AlertTriangle,
  Building2,
  Box,
  Route,
  Info,
  Sparkles,
  Send,
  X,
  Wind,
  Eye,
  Droplets,
  Cloud,
  CloudRain,
  RefreshCw,
  Clock,
  ArrowRight,
  Search,
  CheckCircle2,
  Loader2,
  Compass,
  Ticket,
} from 'lucide-react';
import type {
  AirportAssistantAction,
  AirportAssistantResponse,
  AirportWeatherData,
  DelayAnalysisResult,
  DigitalTwinAirport,
  DigitalTwinFlight,
  DigitalTwinFlightStatus,
  DigitalTwinTab,
  ExternalMapCommand,
  PilotLiveAircraft,
} from '../types/aviation';
import {
  DIGITAL_TWIN_AIRPORTS,
  DIGITAL_TWIN_FLIGHTS,
  estimateFlightDurationMin,
  formatDurationLabel,
  formatLocalDate,
  formatLocalTime,
  getDigitalTwinAirport,
  haversineDistanceKm,
} from '../data/digitalTwinData';
import { DigitalTwinMap, type MapMode } from './digitalTwin/DigitalTwinMap';
import { Airport3DDigitalTwin } from './digitalTwin/Airport3DDigitalTwin';
import { TerminalView3D } from './digitalTwin/TerminalView3D';
import { AirportInfoSlide, type AirportSlideSection } from './digitalTwin/AirportInfoSlide';
import { TicketIntelligenceModule } from './digitalTwin/TicketIntelligenceModule';
import { CloseCircleButton } from './CloseCircleButton';

interface AirportDigitalTwinViewProps {
  onOpenAirline: (airlineId: string) => void;
  onFindAlternatives: (origin: string, destination: string, flightNumber?: string) => void;
  onOpenTicketDetails?: (origin: string, destination?: string) => void;
  externalMapCommand?: ExternalMapCommand | null;
}

const SECTION_TABS: Array<{
  id: DigitalTwinTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'map', label: 'MAP', icon: MapIcon },
  { id: 'live-flights', label: 'LIVE FLIGHTS', icon: PlaneTakeoff },
  { id: 'weather', label: 'AIRPORT WEATHER', icon: CloudSun },
  { id: 'delays', label: 'FLIGHT DELAYS', icon: AlertTriangle },
  { id: 'terminal', label: 'TERMINAL VIEW', icon: Building2 },
  { id: 'airport-3d', label: '3D AIRPORT EXPERIENCE', icon: Box },
  { id: 'routes', label: 'FLIGHT ROUTES', icon: Route },
  { id: 'tickets', label: 'TICKET DETAILS', icon: Ticket },
  { id: 'info', label: 'AIRPORT INFORMATION', icon: Info },
];

const STATUS_STYLE: Record<DigitalTwinFlightStatus, string> = {
  'ON TIME': 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  DELAYED: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
  CANCELLED: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
  BOARDING: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
  LANDED: 'bg-purple-500/15 text-purple-300 border-purple-400/35',
};

const QUICK_AI_PROMPTS = [
  'What is the weather at Hyderabad Airport?',
  'Show flights from Hyderabad to Delhi',
  'Show terminal view of Mumbai Airport',
  'Open the 3D airport model for Delhi',
  'Which airports have weather alerts?',
];

export const AirportDigitalTwinView: React.FC<AirportDigitalTwinViewProps> = ({
  onOpenAirline,
  onFindAlternatives,
  onOpenTicketDetails,
  externalMapCommand = null,
}) => {
  const [activeTab, setActiveTab] = useState<DigitalTwinTab>('map');
  const [mapMode, setMapMode] = useState<MapMode>('world');
  const [selectedAirportCode, setSelectedAirportCode] = useState<string>('HYD');
  const [showInfoPanel, setShowInfoPanel] = useState<boolean>(false);
  const [slideSection, setSlideSection] = useState<AirportSlideSection>('overview');
  const [liveAircraft, setLiveAircraft] = useState<PilotLiveAircraft[]>([]);
  const [focusAirportCode, setFocusAirportCode] = useState<string | null>(null);
  const [focusNonce, setFocusNonce] = useState<number>(0);

  const [routeFrom, setRouteFrom] = useState<string>('');
  const [routeTo, setRouteTo] = useState<string>('');
  const [ticketOrigin, setTicketOrigin] = useState<string>('HYD');
  const [ticketDestination, setTicketDestination] = useState<string>('');
  const [flightScope, setFlightScope] = useState<'selected' | 'all'>('all');
  const [flightDirection, setFlightDirection] = useState<'all' | 'Departure' | 'Arrival'>('all');

  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  // Weather state cached per IATA code
  const [weatherCache, setWeatherCache] = useState<Record<string, AirportWeatherData>>({});
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Delay AI analysis state
  const [delayAnalyses, setDelayAnalyses] = useState<Record<string, DelayAnalysisResult>>({});
  const [delayLoadingId, setDelayLoadingId] = useState<string | null>(null);
  const [delayError, setDelayError] = useState<string | null>(null);

  // Smart AI Airport Assistant state
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantQuery, setAssistantQuery] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);
  const [assistantResult, setAssistantResult] = useState<AirportAssistantResponse | null>(null);

  const selectedAirport: DigitalTwinAirport = useMemo(
    () => getDigitalTwinAirport(selectedAirportCode) ?? DIGITAL_TWIN_AIRPORTS[3], // HYD default
    [selectedAirportCode],
  );

  // Tick local airport time every second
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Fetch live weather via server proxy (/api/weather), fallback clearly labeled as demo
  const fetchWeatherForAirport = useCallback(
    async (airport: DigitalTwinAirport, force = false) => {
      if (!force && weatherCache[airport.code]) return;
      setWeatherLoading(true);
      try {
        const res = await fetch(`/api/weather?lat=${airport.lat}&lon=${airport.lon}`);
        if (!res.ok) throw new Error('Live weather unavailable');
        const data = (await res.json()) as AirportWeatherData;
        setWeatherCache((prev) => ({
          ...prev,
          [airport.code]: { ...data, source: 'live' },
        }));
      } catch {
        setWeatherCache((prev) => ({
          ...prev,
          [airport.code]: {
            ...airport.demoWeather,
            source: 'demo',
            updatedAt: 'Demonstration Data (Live Unavailable)',
          },
        }));
      } finally {
        setWeatherLoading(false);
      }
    },
    [weatherCache],
  );

  useEffect(() => {
    fetchWeatherForAirport(selectedAirport);
  }, [selectedAirport, fetchWeatherForAirport]);

  // Execute external map commands dispatched by the floating AeroNexus Pilot assistant
  useEffect(() => {
    if (!externalMapCommand) return;
    if (externalMapCommand.mapMode) {
      setMapMode(externalMapCommand.mapMode);
    }
    if (externalMapCommand.type === 'show_route' && externalMapCommand.origin && externalMapCommand.destination) {
      setActiveTab('map');
      setShowInfoPanel(false);
      setRouteFrom(externalMapCommand.origin);
      setRouteTo(externalMapCommand.destination);
      setSelectedAirportCode(externalMapCommand.destination);
    } else if (externalMapCommand.type === 'focus_region' && externalMapCommand.airportCode) {
      setActiveTab('map');
      setShowInfoPanel(false);
      setSelectedAirportCode(externalMapCommand.airportCode);
      setLiveAircraft(externalMapCommand.liveAircraft ?? []);
      setFocusAirportCode(externalMapCommand.airportCode);
      setFocusNonce(externalMapCommand.nonce);
    } else if (externalMapCommand.type === 'select_airport' && externalMapCommand.airportCode) {
      setActiveTab('map');
      setSelectedAirportCode(externalMapCommand.airportCode);
      setSlideSection('overview');
      setShowInfoPanel(true);
      setFocusAirportCode(externalMapCommand.airportCode);
      setFocusNonce(externalMapCommand.nonce);
    } else if (externalMapCommand.type === 'open_weather' && externalMapCommand.airportCode) {
      setSelectedAirportCode(externalMapCommand.airportCode);
      setActiveTab('weather');
      setShowInfoPanel(false);
    }
  }, [externalMapCommand]);

  const activeWeather: AirportWeatherData =
    weatherCache[selectedAirport.code] ?? selectedAirport.demoWeather;

  const airportFlights = useMemo(() => {
    return DIGITAL_TWIN_FLIGHTS.filter((f) => {
      const matchesAirport =
        flightScope === 'all' ||
        f.origin === selectedAirport.code ||
        f.destination === selectedAirport.code;
      const matchesDirection =
        flightDirection === 'all' || f.direction === flightDirection;
      return matchesAirport && matchesDirection;
    });
  }, [flightScope, flightDirection, selectedAirport.code]);

  const selectedAirportStats = useMemo(() => {
    const related = DIGITAL_TWIN_FLIGHTS.filter(
      (f) => f.origin === selectedAirport.code || f.destination === selectedAirport.code,
    );
    return {
      total: related.length,
      departures: related.filter((f) => f.origin === selectedAirport.code).length,
      arrivals: related.filter((f) => f.destination === selectedAirport.code).length,
      delayed: related.filter((f) => f.status === 'DELAYED' || f.status === 'CANCELLED').length,
    };
  }, [selectedAirport.code]);

  const handleSelectAirportFromMap = useCallback((code: string) => {
    setSelectedAirportCode(code);
    setSlideSection('overview');
    setShowInfoPanel(true);
  }, []);

  const handleCloseTopSlide = useCallback(() => {
    if (showInfoPanel) {
      if (slideSection !== 'overview') {
        setSlideSection('overview');
      } else {
        setShowInfoPanel(false);
      }
      return;
    }
    if (assistantOpen) {
      setAssistantOpen(false);
      return;
    }
    if (activeTab !== 'map') {
      setActiveTab('map');
    }
  }, [showInfoPanel, slideSection, assistantOpen, activeTab]);

  // Global ESC key support closes only the topmost active slide/panel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showInfoPanel || assistantOpen || activeTab !== 'map') {
        e.preventDefault();
        handleCloseTopSlide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInfoPanel, assistantOpen, activeTab, handleCloseTopSlide]);

  const handleAnalyzeDelay = async (flight: DigitalTwinFlight) => {
    setDelayLoadingId(flight.id);
    setDelayError(null);
    try {
      const orig = getDigitalTwinAirport(flight.origin);
      const origWeather = orig ? weatherCache[orig.code] ?? orig.demoWeather : undefined;
      const weatherCtx = origWeather
        ? `${orig?.code}: ${origWeather.condition}, ${origWeather.temperatureC}°C, wind ${origWeather.windSpeedKmh} km/h ${origWeather.windDirection}, vis ${origWeather.visibilityKm} km, alerts: ${origWeather.alerts.join('; ') || 'none'}`
        : undefined;

      const res = await fetch('/api/agents/delay-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flight,
          weatherContext: weatherCtx,
        }),
      });
      const json = (await res.json()) as { analysis?: DelayAnalysisResult; error?: string };
      if (!res.ok || !json.analysis) {
        throw new Error(json.error || 'Could not run AI delay analysis.');
      }
      setDelayAnalyses((prev) => ({ ...prev, [flight.id]: json.analysis! }));
    } catch (err) {
      setDelayError(err instanceof Error ? err.message : 'Unable to reach AI delay analyst.');
    } finally {
      setDelayLoadingId(null);
    }
  };

  const handleAskAssistant = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? assistantQuery).trim();
    if (!q) return;
    setAssistantQuery(q);
    setAssistantLoading(true);
    setAssistantError(null);
    setAssistantOpen(true);

    try {
      const airportsSummary = DIGITAL_TWIN_AIRPORTS.map((a) => {
        const w = weatherCache[a.code] ?? a.demoWeather;
        return `${a.code} (${a.city}, ${a.country}): ${a.operationalStatus}, ${w.condition} ${w.temperatureC}C, alerts=${w.alerts.join('|') || 'none'}`;
      }).join('\n');

      const flightsSummary = DIGITAL_TWIN_FLIGHTS.slice(0, 16)
        .map((f) => `${f.flightNumber} ${f.origin}->${f.destination} ${f.status} ${f.scheduledTime}`)
        .join('; ');

      const res = await fetch('/api/agents/airport-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, airportsSummary, flightsSummary }),
      });

      const json = (await res.json()) as AirportAssistantResponse & { error?: string };
      if (!res.ok || !json.answer) {
        throw new Error(json.error || 'AI airport assistant returned an error.');
      }
      setAssistantResult({
        answer: json.answer,
        actions: Array.isArray(json.actions) ? json.actions : [],
      });
    } catch (err) {
      setAssistantError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setAssistantLoading(false);
    }
  };

  const executeAssistantAction = (action: AirportAssistantAction) => {
    const code = action.airportCode?.toUpperCase();
    const dest = action.destinationCode?.toUpperCase();

    if (code && getDigitalTwinAirport(code)) {
      setSelectedAirportCode(code);
    }
    switch (action.type) {
      case 'select_airport':
        setActiveTab('info');
        setShowInfoPanel(true);
        break;
      case 'show_route':
        if (code && getDigitalTwinAirport(code)) setRouteFrom(code);
        if (dest && getDigitalTwinAirport(dest)) setRouteTo(dest);
        setMapMode(
          getDigitalTwinAirport(code ?? '')?.isIndia && getDigitalTwinAirport(dest ?? '')?.isIndia
            ? 'india'
            : 'world',
        );
        setActiveTab('map');
        break;
      case 'open_weather':
        setActiveTab('weather');
        break;
      case 'open_delays':
        setActiveTab('delays');
        break;
      case 'open_terminal':
        setActiveTab('terminal');
        break;
      case 'open_3d_airport':
        setActiveTab('airport-3d');
        break;
      case 'open_india_map':
        setMapMode('india');
        setActiveTab('map');
        break;
      case 'open_world_map':
        setMapMode('world');
        setActiveTab('map');
        break;
    }
  };

  const routePreview = useMemo(() => {
    const a = getDigitalTwinAirport(routeFrom);
    const b = getDigitalTwinAirport(routeTo);
    if (!a || !b || a.code === b.code) return null;
    const km = haversineDistanceKm(a, b);
    const mins = estimateFlightDurationMin(km);
    return {
      from: a,
      to: b,
      distanceKm: km,
      durationLabel: formatDurationLabel(mins),
      isDomestic: a.isIndia && b.isIndia,
    };
  }, [routeFrom, routeTo]);

  return (
    <div className="space-y-6 animate-view-enter relative">
      {/* Header Row with Active Airport Selector & Smart AI Assistant Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.22em] text-cyan-400">
            SkyNex Spatial Operations
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-1">
            Airport Digital Twin
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Interactive world &amp; India flight networks, live weather telemetry, AI delay monitoring, and 3D airport models.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-[#081529] border border-slate-700/80 rounded-xl px-3 py-2">
            <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
            <select
              value={selectedAirportCode}
              onChange={(e) => setSelectedAirportCode(e.target.value)}
              aria-label="Active Digital Twin Airport"
              className="bg-transparent text-sm font-semibold text-white focus:outline-none cursor-pointer"
            >
              <optgroup label="India (13 Major Airports)">
                {DIGITAL_TWIN_AIRPORTS.filter((a) => a.isIndia).map((a) => (
                  <option key={a.code} value={a.code} className="bg-[#081529]">
                    {a.code} — {a.city}
                  </option>
                ))}
              </optgroup>
              <optgroup label="International Hubs">
                {DIGITAL_TWIN_AIRPORTS.filter((a) => !a.isIndia).map((a) => (
                  <option key={a.code} value={a.code} className="bg-[#081529]">
                    {a.code} — {a.city} ({a.country})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setAssistantOpen((o) => !o)}
            className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-sky-400 hover:from-cyan-300 hover:to-sky-300 rounded-xl transition-all shadow-[0_0_20px_rgba(56,189,248,0.28)] whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            AI Airport Assistant
          </button>
        </div>
      </div>

      {/* 8 Primary Digital Twin Section Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1.5"
        role="tablist"
        aria-label="Digital Twin Sections"
      >
        {SECTION_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-xl border transition-all whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-cyan-500/18 text-cyan-200 border-cyan-400/55 shadow-[0_0_16px_rgba(56,189,248,0.16)]'
                  : 'bg-[#081426] text-slate-400 border-slate-800/90 hover:text-white hover:border-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Smart AI Airport Assistant Inline Drawer */}
      {assistantOpen && (
        <div className="bg-[#07152a] border border-cyan-400/40 rounded-2xl p-5 shadow-[0_12px_40px_rgba(0,0,0,0.45)] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Smart AI Airport Assistant</h2>
                <p className="text-[11px] text-slate-400">
                  Ask about weather, routes, delays, or jump directly to any 3D airport or terminal view.
                </p>
              </div>
            </div>
            <CloseCircleButton
              onClick={() => setAssistantOpen(false)}
              ariaLabel="Close AI assistant"
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAssistant();
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={assistantQuery}
                onChange={(e) => setAssistantQuery(e.target.value)}
                placeholder="e.g. What is the weather at Hyderabad Airport?"
                className="w-full bg-[#040c1a] border border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={assistantLoading || !assistantQuery.trim()}
              className="flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {assistantLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Ask Assistant
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {QUICK_AI_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleAskAssistant(prompt)}
                className="px-2.5 py-1.5 text-[11px] text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/25 rounded-lg transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {assistantError && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/30 rounded-lg px-3.5 py-2.5">
              {assistantError}
            </div>
          )}

          {assistantResult && (
            <div className="bg-[#040c1a] border border-slate-800 rounded-xl p-4 space-y-3">
              <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                {assistantResult.answer}
              </p>
              {assistantResult.actions.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {assistantResult.actions.map((act, idx) => (
                    <button
                      key={`${act.type}-${idx}`}
                      type="button"
                      onClick={() => executeAssistantAction(act)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 rounded-lg transition-colors"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      {act.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Selected Airport Quick Status Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#081529] border border-slate-800/90 rounded-xl p-4">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Selected Station</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-white tabular-nums">
              {selectedAirport.code}
            </span>
            <span className="text-xs text-cyan-300 truncate">{selectedAirport.city}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 truncate">{selectedAirport.name}</div>
        </div>

        <div className="bg-[#081529] border border-slate-800/90 rounded-xl p-4">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-cyan-400" />
            Local Time
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            {formatLocalTime(selectedAirport.timezone, nowTick)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {formatLocalDate(selectedAirport.timezone, nowTick)} · {selectedAirport.timezone}
          </div>
        </div>

        <div className="bg-[#081529] border border-slate-800/90 rounded-xl p-4">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Weather</span>
            <span className={`text-[10px] font-semibold ${activeWeather.source === 'live' ? 'text-emerald-400' : 'text-amber-300'}`}>
              {activeWeather.source === 'live' ? 'LIVE' : 'DEMO'}
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-white tabular-nums">
              {activeWeather.temperatureC}°C
            </span>
            <span className="text-xs text-slate-300 truncate">{activeWeather.condition}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Wind {activeWeather.windSpeedKmh} km/h {activeWeather.windDirection} · Vis {activeWeather.visibilityKm} km
          </div>
        </div>

        <div className="bg-[#081529] border border-slate-800/90 rounded-xl p-4">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Ops Status</div>
          <div
            className={`mt-1 text-base font-bold ${
              selectedAirport.operationalStatus === 'Normal Operations'
                ? 'text-emerald-300'
                : selectedAirport.operationalStatus === 'Congested'
                ? 'text-amber-300'
                : 'text-orange-300'
            }`}
          >
            {selectedAirport.operationalStatus}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {selectedAirport.runways.length} Runways · {selectedAirport.terminals.length} Terminal(s)
          </div>
        </div>
      </div>

      {/* ---- TAB 1: MAP ---- */}
      {activeTab === 'map' && (
        <DigitalTwinMap
          mode={mapMode}
          onModeChange={setMapMode}
          selectedAirportCode={selectedAirportCode}
          onSelectAirport={handleSelectAirportFromMap}
          routeFrom={routeFrom}
          routeTo={routeTo}
          onRouteChange={(from, to) => {
            setRouteFrom(from);
            setRouteTo(to);
          }}
          onClearRoute={() => {
            setRouteFrom('');
            setRouteTo('');
            setLiveAircraft([]);
          }}
          liveAircraft={liveAircraft}
          focusAirportCode={focusAirportCode}
          focusNonce={focusNonce}
        />
      )}

      {/* ---- TAB 2: LIVE FLIGHTS ---- */}
      {activeTab === 'live-flights' && (
        <div className="bg-[#081529] border border-slate-800/90 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">Live Flight Board</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Representative demonstration flight schedule — verify live departure boards with the operating airline.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFlightScope(flightScope === 'all' ? 'selected' : 'all')}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border bg-slate-900 border-slate-700 text-cyan-200 hover:border-cyan-400/50 transition-colors"
              >
                {flightScope === 'all' ? `Showing All Hubs` : `Filtered: ${selectedAirport.code}`}
              </button>
              {(['all', 'Departure', 'Arrival'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setFlightDirection(dir)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    flightDirection === dir
                      ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/45'
                      : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {dir === 'all' ? 'All' : `${dir}s`}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#050e1f] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="text-left px-4 py-3">Flight</th>
                  <th className="text-left px-4 py-3">Airline</th>
                  <th className="text-left px-4 py-3">Route</th>
                  <th className="text-left px-4 py-3">Sched / Est</th>
                  <th className="text-left px-4 py-3">Gate</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {airportFlights.map((flight) => (
                  <tr key={flight.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-white whitespace-nowrap">
                      {flight.flightNumber}
                      <div className="text-[10px] font-sans font-normal text-slate-500">
                        {flight.aircraft}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {flight.linkedAirlineId ? (
                        <button
                          type="button"
                          onClick={() => onOpenAirline(flight.linkedAirlineId!)}
                          className="text-cyan-300 hover:text-cyan-200 hover:underline font-medium"
                        >
                          {flight.airlineName}
                        </button>
                      ) : (
                        <span className="text-slate-200 font-medium">{flight.airlineName}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-200 whitespace-nowrap">
                      {flight.origin} <span className="text-cyan-400">→</span> {flight.destination}
                      <div className="text-[10px] font-sans text-slate-500">
                        {flight.isInternational ? 'International' : 'Domestic'}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      <div className="text-slate-200">{flight.scheduledTime}</div>
                      <div className="text-[11px] text-slate-400">Est: {flight.estimatedTime}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-300">
                      {flight.gate}
                      <div className="text-[10px] text-slate-500">{flight.terminal}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-1 text-[11px] font-bold rounded-md border ${STATUS_STYLE[flight.status]}`}
                      >
                        {flight.status}
                        {flight.delayMinutes ? ` (+${flight.delayMinutes}m)` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setRouteFrom(flight.origin);
                          setRouteTo(flight.destination);
                          setMapMode(flight.isInternational ? 'world' : 'india');
                          setActiveTab('map');
                        }}
                        className="text-xs font-medium text-cyan-300 hover:text-cyan-200 mr-3"
                      >
                        Track Route
                      </button>
                      {(flight.status === 'DELAYED' || flight.status === 'CANCELLED') && (
                        <button
                          type="button"
                          onClick={() =>
                            onFindAlternatives(flight.origin, flight.destination, flight.flightNumber)
                          }
                          className="text-xs font-semibold text-amber-300 hover:text-amber-200"
                        >
                          Alternatives
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {airportFlights.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No demonstration flights match this filter. Toggle to &quot;Showing All Hubs&quot;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---- TAB 3: AIRPORT WEATHER ---- */}
      {activeTab === 'weather' && (
        <div className="space-y-4">
          <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl font-bold text-white">
                    {selectedAirport.city} ({selectedAirport.code}) Weather Telemetry
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded-md border ${
                      activeWeather.source === 'live'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                        : 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                    }`}
                  >
                    {activeWeather.source === 'live'
                      ? 'Live · Open-Meteo'
                      : 'Demonstration Data (Live Unavailable)'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{selectedAirport.name}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => fetchWeatherForAirport(selectedAirport, true)}
                  disabled={weatherLoading}
                  className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                  Refresh Weather
                </button>
                <CloseCircleButton
                  onClick={() => setActiveTab('map')}
                  ariaLabel="Close weather panel"
                />
              </div>
            </div>

            {activeWeather.alerts.length > 0 && (
              <div className="mt-4 bg-orange-500/12 border border-orange-400/40 rounded-xl p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-orange-300 uppercase tracking-wider">
                  <AlertTriangle className="w-4 h-4" />
                  Active Weather Alerts
                </div>
                {activeWeather.alerts.map((alert, i) => (
                  <p key={i} className="text-sm text-orange-100">
                    {alert}
                  </p>
                ))}
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
                <CloudSun className="w-5 h-5 text-cyan-300 mb-2" />
                <div className="text-[11px] text-slate-400">Temperature</div>
                <div className="font-mono text-2xl font-bold text-white mt-0.5 tabular-nums">
                  {activeWeather.temperatureC}°C
                </div>
                <div className="text-xs text-slate-400 mt-1">{activeWeather.condition}</div>
              </div>
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
                <Droplets className="w-5 h-5 text-sky-400 mb-2" />
                <div className="text-[11px] text-slate-400">Humidity</div>
                <div className="font-mono text-2xl font-bold text-white mt-0.5 tabular-nums">
                  {activeWeather.humidityPercent}%
                </div>
                <div className="text-xs text-slate-400 mt-1">Relative Air Moisture</div>
              </div>
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
                <Wind className="w-5 h-5 text-emerald-400 mb-2" />
                <div className="text-[11px] text-slate-400">Wind Speed</div>
                <div className="font-mono text-2xl font-bold text-white mt-0.5 tabular-nums">
                  {activeWeather.windSpeedKmh}
                  <span className="text-xs text-slate-400 ml-1">km/h</span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Dir: {activeWeather.windDirection} ({activeWeather.windDirectionDeg}°)
                </div>
              </div>
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
                <Eye className="w-5 h-5 text-violet-400 mb-2" />
                <div className="text-[11px] text-slate-400">Visibility</div>
                <div className="font-mono text-2xl font-bold text-white mt-0.5 tabular-nums">
                  {activeWeather.visibilityKm}
                  <span className="text-xs text-slate-400 ml-1">km</span>
                </div>
                <div className="text-xs text-slate-400 mt-1">Runway Visual Range</div>
              </div>
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
                <Cloud className="w-5 h-5 text-slate-300 mb-2" />
                <div className="text-[11px] text-slate-400">Cloud Cover</div>
                <div className="font-mono text-2xl font-bold text-white mt-0.5 tabular-nums">
                  {activeWeather.cloudCoverPercent}%
                </div>
                <div className="text-xs text-slate-400 mt-1">Sky Ceiling Coverage</div>
              </div>
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
                <CloudRain className="w-5 h-5 text-cyan-400 mb-2" />
                <div className="text-[11px] text-slate-400">Rain Probability</div>
                <div className="font-mono text-2xl font-bold text-white mt-0.5 tabular-nums">
                  {activeWeather.rainProbabilityPercent}%
                </div>
                <div className="text-xs text-slate-400 mt-1">Next 2-Hour Window</div>
              </div>
            </div>
          </div>

          {/* Global Weather Alerts Overview Strip */}
          <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3">Quick Airport Weather Switcher (India &amp; Global)</h3>
            <div className="flex flex-wrap gap-2">
              {DIGITAL_TWIN_AIRPORTS.map((a) => {
                const w = weatherCache[a.code] ?? a.demoWeather;
                const active = a.code === selectedAirport.code;
                return (
                  <button
                    key={a.code}
                    type="button"
                    onClick={() => setSelectedAirportCode(a.code)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-100 border-cyan-400/50'
                        : w.alerts.length > 0
                        ? 'bg-orange-500/10 text-orange-200 border-orange-400/35 hover:border-orange-300'
                        : 'bg-[#050e1f] text-slate-300 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-mono font-semibold mr-1.5">{a.code}</span>
                    {w.temperatureC}°C
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ---- TAB 4: FLIGHT DELAYS (AI-POWERED) ---- */}
      {activeTab === 'delays' && (
        <div className="space-y-4">
          <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">AI-Powered Flight Delay Monitoring</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Flight statuses are representative demonstration records. AI analyses clearly distinguish predictive guidance from confirmed airline updates.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['ON TIME', 'DELAYED', 'CANCELLED', 'BOARDING', 'LANDED'] as DigitalTwinFlightStatus[]).map(
                (st) => (
                  <span
                    key={st}
                    className={`px-2 py-1 text-[10px] font-bold rounded border ${STATUS_STYLE[st]}`}
                  >
                    {st}
                  </span>
                ),
              )}
            </div>
          </div>

          {delayError && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/30 rounded-xl px-4 py-3">
              {delayError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {DIGITAL_TWIN_FLIGHTS.filter(
              (f) => f.status === 'DELAYED' || f.status === 'CANCELLED' || f.status === 'BOARDING',
            ).map((flight) => {
              const analysis = delayAnalyses[flight.id];
              const isLoading = delayLoadingId === flight.id;
              return (
                <div
                  key={flight.id}
                  className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold text-white">
                          {flight.flightNumber}
                        </span>
                        <span className="text-xs text-slate-400">{flight.airlineName}</span>
                      </div>
                      <div className="text-sm font-mono text-slate-200 mt-1">
                        {flight.origin} <span className="text-cyan-400">→</span> {flight.destination}
                        <span className="text-xs font-sans text-slate-500 ml-2">
                          Sched {flight.scheduledTime} · Est {flight.estimatedTime}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md border whitespace-nowrap ${STATUS_STYLE[flight.status]}`}
                    >
                      {flight.status}
                      {flight.delayMinutes ? ` +${flight.delayMinutes}m` : ''}
                    </span>
                  </div>

                  {flight.reason && (
                    <p className="text-xs text-slate-300 bg-[#050e1f] border border-slate-800/80 rounded-lg px-3 py-2">
                      <span className="text-slate-500">Demo Factor: </span>
                      {flight.reason}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAnalyzeDelay(flight)}
                      disabled={isLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 rounded-lg transition-colors"
                    >
                      {isLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {analysis ? 'Refresh AI Analysis' : 'Analyze Delay with AI'}
                    </button>

                    {(flight.status === 'DELAYED' || flight.status === 'CANCELLED') && (
                      <button
                        type="button"
                        onClick={() =>
                          onFindAlternatives(flight.origin, flight.destination, flight.flightNumber)
                        }
                        className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors"
                      >
                        Find Alternative Flights
                      </button>
                    )}
                  </div>

                  {analysis && (
                    <div className="bg-[#040c1a] border border-cyan-400/30 rounded-xl p-3.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-cyan-300">AI Predictive Analysis</span>
                        <span className="font-mono text-amber-300">Risk: {analysis.riskLevel}</span>
                      </div>
                      <p className="text-slate-200 leading-relaxed">{analysis.explanation}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.primaryFactors.map((factor, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 bg-slate-800/80 text-slate-300 rounded"
                          >
                            {factor}
                          </span>
                        ))}
                      </div>
                      <p className="text-emerald-300/90 flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        <span>{analysis.passengerGuidance}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 border-t border-slate-800 pt-2">
                        {analysis.confirmationNote}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---- TAB 5: TERMINAL VIEW (3D Inside Terminal) ---- */}
      {activeTab === 'terminal' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 bg-[#081529] border border-slate-800/90 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-4.5 h-4.5 text-cyan-300" />
              <h2 className="text-sm font-bold text-white">
                {selectedAirport.code} · Inside-Terminal 3D View
              </h2>
            </div>
            <CloseCircleButton onClick={() => setActiveTab('map')} ariaLabel="Close terminal view" />
          </div>
          <TerminalView3D airport={selectedAirport} />
        </div>
      )}

      {/* ---- TAB 6: 3D AIRPORT EXPERIENCE ---- */}
      {activeTab === 'airport-3d' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 bg-[#081529] border border-slate-800/90 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Box className="w-4.5 h-4.5 text-cyan-300" />
              <h2 className="text-sm font-bold text-white">
                {selectedAirport.code} · 3D Airport Digital Twin Experience
              </h2>
            </div>
            <CloseCircleButton onClick={() => setActiveTab('map')} ariaLabel="Close 3D airport view" />
          </div>
          <Airport3DDigitalTwin airport={selectedAirport} />
        </div>
      )}

      {/* ---- TAB 7: FLIGHT ROUTES ---- */}
      {activeTab === 'routes' && (
        <div className="space-y-4">
          <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-white">Interactive Flight Route Explorer</h2>
              <p className="text-xs text-slate-400 mt-1">
                Pick any two airports to calculate great-circle distance, estimated flight duration, visualize the animated route on the map, or open SkyNex Passenger Recovery alternatives.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">Origin Airport (FROM)</span>
                <select
                  value={routeFrom}
                  onChange={(e) => setRouteFrom(e.target.value)}
                  className="w-full bg-[#040c1a] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  {DIGITAL_TWIN_AIRPORTS.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.city} ({a.country})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">Destination Airport (TO)</span>
                <select
                  value={routeTo}
                  onChange={(e) => setRouteTo(e.target.value)}
                  className="w-full bg-[#040c1a] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  {DIGITAL_TWIN_AIRPORTS.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.city} ({a.country})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {routePreview && (
              <div className="bg-[#050e1f] border border-cyan-400/35 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-cyan-300 uppercase">
                    {routePreview.isDomestic ? 'Domestic India Route' : 'International Corridor'}
                  </div>
                  <div className="text-2xl font-bold text-white font-mono">
                    {routePreview.from.code} <span className="text-cyan-400">→</span> {routePreview.to.code}
                  </div>
                  <div className="text-sm text-slate-300 tabular-nums">
                    Distance: <strong className="text-white">{routePreview.distanceKm.toLocaleString()} km</strong> ·
                    Estimated Jet Duration: <strong className="text-white">{routePreview.durationLabel}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMapMode(routePreview.isDomestic ? 'india' : 'world');
                      setActiveTab('map');
                    }}
                    className="px-4 py-2.5 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/45 rounded-xl transition-colors"
                  >
                    View Animated Route on Map
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onFindAlternatives(routePreview.from.code, routePreview.to.code)
                    }
                    className="px-4 py-2.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors"
                  >
                    Search Alternative Flights
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3">
              Popular India &amp; International Quick Corridors
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                ['HYD', 'DEL'],
                ['BOM', 'DEL'],
                ['BLR', 'HYD'],
                ['HYD', 'TIR'],
                ['VGA', 'VTZ'],
                ['DEL', 'DXB'],
                ['BOM', 'LHR'],
                ['BLR', 'SIN'],
                ['DEL', 'JFK'],
              ].map(([from, to]) => {
                const a = getDigitalTwinAirport(from);
                const b = getDigitalTwinAirport(to);
                if (!a || !b) return null;
                const km = haversineDistanceKm(a, b);
                return (
                  <button
                    key={`${from}-${to}`}
                    type="button"
                    onClick={() => {
                      setRouteFrom(from);
                      setRouteTo(to);
                      setMapMode(a.isIndia && b.isIndia ? 'india' : 'world');
                      setActiveTab('map');
                    }}
                    className="flex items-center justify-between px-4 py-3 bg-[#050e1f] hover:bg-slate-800/70 border border-slate-800 hover:border-cyan-400/40 rounded-xl text-left transition-colors"
                  >
                    <div>
                      <div className="font-mono text-sm font-bold text-white">
                        {from} <span className="text-cyan-400">→</span> {to}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {a.city} to {b.city}
                      </div>
                    </div>
                    <span className="font-mono text-xs text-cyan-300 tabular-nums">
                      {km.toLocaleString()} km
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ---- TAB 8: AIRPORT INFORMATION ---- */}
      {activeTab === 'info' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-[#081529] border border-slate-800/90 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-2xl font-bold text-cyan-300">
                    {selectedAirport.code}
                  </span>
                  <span className="font-mono text-xs text-slate-500">ICAO {selectedAirport.icao}</span>
                </div>
                <h2 className="text-xl font-bold text-white mt-1">{selectedAirport.name}</h2>
                <p className="text-sm text-slate-400">
                  {selectedAirport.city}, {selectedAirport.country} · {selectedAirport.region}
                </p>
              </div>
              <div className="text-right">
                <div className="font-mono text-lg font-bold text-white tabular-nums">
                  {formatLocalTime(selectedAirport.timezone, nowTick)}
                </div>
                <div className="text-xs text-slate-400">{selectedAirport.timezone}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-500">Elevation</div>
                <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                  {selectedAirport.elevationM} m
                </div>
              </div>
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-500">Latitude</div>
                <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                  {selectedAirport.lat.toFixed(4)}°
                </div>
              </div>
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-500">Longitude</div>
                <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                  {selectedAirport.lon.toFixed(4)}°
                </div>
              </div>
              <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-500">Capacity</div>
                <div className="font-semibold text-white mt-0.5 text-xs">
                  {selectedAirport.annualPassengersLabel}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Runways
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedAirport.runways.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between bg-[#050e1f] border border-slate-800 rounded-xl px-4 py-2.5"
                  >
                    <span className="font-mono font-bold text-cyan-300">{r.id}</span>
                    <span className="text-xs text-slate-300 tabular-nums">
                      {r.lengthM.toLocaleString()} m · {r.surface}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Terminals
              </h3>
              <div className="flex flex-wrap gap-2">
                {selectedAirport.terminals.map((t) => (
                  <span
                    key={t}
                    className="px-3 py-1.5 text-xs font-medium bg-[#050e1f] border border-slate-700 text-slate-200 rounded-lg"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-white">Active Network Connections</h3>
            <p className="text-xs text-slate-400">
              Click any connected airport to visualize the animated corridor on the map.
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedAirport.connections.map((code) => {
                const target = getDigitalTwinAirport(code);
                if (!target) return null;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setRouteFrom(selectedAirport.code);
                      setRouteTo(code);
                      setMapMode(selectedAirport.isIndia && target.isIndia ? 'india' : 'world');
                      setActiveTab('map');
                    }}
                    className="px-2.5 py-1.5 text-xs font-mono font-semibold bg-[#050e1f] hover:bg-cyan-500/20 text-slate-200 hover:text-cyan-200 border border-slate-700 hover:border-cyan-400/50 rounded-lg transition-colors"
                  >
                    {code}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-2">
              <button
                type="button"
                onClick={() => setActiveTab('airport-3d')}
                className="w-full py-2.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition-colors"
              >
                Open 3D Airport Model ({selectedAirport.code})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('terminal')}
                className="w-full py-2.5 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 rounded-xl transition-colors"
              >
                Explore Inside Terminal View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---- TAB: GLOBAL AI FLIGHT TICKET INTELLIGENCE ---- */}
      {activeTab === 'tickets' && (
        <TicketIntelligenceModule
          initialOrigin={ticketOrigin || selectedAirport.code}
          initialDestination={ticketDestination}
          onClose={() => setActiveTab('map')}
          onOpenAirline={onOpenAirline}
        />
      )}

      {/* ---- 8-Section Interactive Airport Information Slide Panel ---- */}
      {showInfoPanel && (
        <AirportInfoSlide
          airport={selectedAirport}
          section={slideSection}
          onSectionChange={setSlideSection}
          onCloseTop={handleCloseTopSlide}
          weather={activeWeather}
          weatherLoading={weatherLoading}
          onRefreshWeather={() => fetchWeatherForAirport(selectedAirport, true)}
          nowTick={nowTick}
          delayAnalyses={delayAnalyses}
          delayLoadingId={delayLoadingId}
          delayError={delayError}
          onAnalyzeDelay={handleAnalyzeDelay}
          onOpenAirline={onOpenAirline}
          onSetRouteFrom={(code) => {
            setRouteFrom(code);
            setShowInfoPanel(false);
            setActiveTab('map');
          }}
          onSetRouteTo={(code) => {
            setRouteTo(code);
            setShowInfoPanel(false);
            setActiveTab('map');
          }}
          onPreviewConnection={(from, to) => {
            const a = getDigitalTwinAirport(from);
            const b = getDigitalTwinAirport(to);
            setRouteFrom(from);
            setRouteTo(to);
            setMapMode(a?.isIndia && b?.isIndia ? 'india' : 'world');
            setShowInfoPanel(false);
            setActiveTab('map');
          }}
          onOpenTerminal3D={() => {
            setShowInfoPanel(false);
            setActiveTab('terminal');
          }}
          onOpenAirport3D={() => {
            setShowInfoPanel(false);
            setActiveTab('airport-3d');
          }}
          onFindAlternatives={(origin, destination, flightNumber) => {
            setShowInfoPanel(false);
            onFindAlternatives(origin, destination, flightNumber);
          }}
          onOpenTicketIntelligence={(origin, destination) => {
            setShowInfoPanel(false);
            if (onOpenTicketDetails) {
              onOpenTicketDetails(origin, destination);
            } else {
              setTicketOrigin(origin);
              setTicketDestination(destination ?? '');
              setActiveTab('tickets');
            }
          }}
        />
      )}
    </div>
  );
};

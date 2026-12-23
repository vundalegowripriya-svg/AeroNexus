import React from 'react';
import {
  AlertTriangle,
  Building2,
  Cloud,
  CloudRain,
  Compass,
  Droplets,
  Eye,
  History,
  MapPin,
  Navigation,
  Plane,
  Radar,
  ShieldCheck,
  Sparkles,
  Wind,
} from 'lucide-react';
import type {
  PilotAirlineCard,
  PilotAirportCard,
  PilotFlightCard,
  PilotHistoricalNotice,
  PilotLiveAircraft,
  PilotLiveAircraftPayload,
  PilotWeatherCard,
} from '../../types/aviation';
import type { PilotMapAction } from '../../utils/pilotQueryParser';

interface PilotDataCardsProps {
  flights?: PilotFlightCard[];
  weatherCards?: PilotWeatherCard[];
  airportCard?: PilotAirportCard | null;
  airlineCard?: PilotAirlineCard | null;
  liveAircraft?: PilotLiveAircraftPayload | null;
  historicalNotice?: PilotHistoricalNotice | null;
  mapAction?: PilotMapAction;
  onExecuteMapAction?: (action: PilotMapAction, liveAircraft?: PilotLiveAircraft[]) => void;
  onOpenAirline?: (airlineId: string) => void;
  onOpenTicketDetails?: (origin: string, destination?: string) => void;
}

const SUITABILITY_STYLE: Record<PilotWeatherCard['suitabilityLevel'], string> = {
  nominal: 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200',
  caution: 'bg-amber-500/12 border-amber-400/35 text-amber-200',
  advisory: 'bg-rose-500/12 border-rose-400/40 text-rose-200',
};

export const PilotDataCards: React.FC<PilotDataCardsProps> = ({
  flights,
  weatherCards,
  airportCard,
  airlineCard,
  liveAircraft,
  historicalNotice,
  mapAction,
  onExecuteMapAction,
  onOpenAirline,
  onOpenTicketDetails,
}) => {
  const hasAny =
    (flights && flights.length > 0) ||
    (weatherCards && weatherCards.length > 0) ||
    airportCard ||
    airlineCard ||
    liveAircraft ||
    historicalNotice ||
    mapAction;

  if (!hasAny) return null;

  return (
    <div className="mt-2.5 space-y-2.5">
      {/* Dual/Single Live Open-Meteo Weather Cards */}
      {weatherCards && weatherCards.length > 0 && (
        <div className="grid grid-cols-1 gap-2">
          {weatherCards.map((w) => (
            <div
              key={`${w.role}-${w.code}`}
              className="rounded-xl border border-slate-700/80 bg-[#061124]/90 p-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-cyan-500/15 text-cyan-200 border border-cyan-400/30">
                      {w.role}
                    </span>
                    <span className="font-mono font-bold text-white">{w.code}</span>
                    <span className="text-slate-300 truncate">{w.city}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">{w.airportName}</div>
                </div>
                <div className="text-right shrink-0">
                  {w.source === 'live' ? (
                    <>
                      <div className="font-mono text-base font-bold text-white tabular-nums leading-none">
                        {w.temperatureC}°C
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 mt-0.5">
                        LIVE · Open-Meteo
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] text-amber-300 font-medium">Unavailable</span>
                  )}
                </div>
              </div>

              {w.source === 'live' && (
                <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-300 mb-2">
                  <div className="rounded-lg bg-slate-900/75 px-2 py-1 flex items-center gap-1">
                    <Wind className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="truncate tabular-nums">
                      {w.windSpeedKmh} km/h {w.windDirection}
                    </span>
                  </div>
                  <div className="rounded-lg bg-slate-900/75 px-2 py-1 flex items-center gap-1">
                    <Eye className="w-3 h-3 text-sky-400 shrink-0" />
                    <span className="truncate tabular-nums">Vis {w.visibilityKm} km</span>
                  </div>
                  <div className="rounded-lg bg-slate-900/75 px-2 py-1 flex items-center gap-1">
                    <CloudRain className="w-3 h-3 text-indigo-400 shrink-0" />
                    <span className="truncate tabular-nums">Rain {w.rainProbabilityPercent}%</span>
                  </div>
                  <div className="rounded-lg bg-slate-900/75 px-2 py-1 flex items-center gap-1">
                    <Cloud className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate tabular-nums">Cloud {w.cloudCoverPercent}%</span>
                  </div>
                  <div className="rounded-lg bg-slate-900/75 px-2 py-1 flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-cyan-300 shrink-0" />
                    <span className="truncate tabular-nums">RH {w.humidityPercent}%</span>
                  </div>
                  <div className="rounded-lg bg-slate-900/75 px-2 py-1 text-slate-200 truncate">
                    {w.condition}
                  </div>
                </div>
              )}

              <div
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${SUITABILITY_STYLE[w.suitabilityLevel]}`}
              >
                {w.suitabilitySummary}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Structured Flight Cards */}
      {flights && flights.length > 0 && (
        <div className="rounded-xl border border-slate-700/80 bg-[#061124]/90 overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#040c1a]/80">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-200">
              <Plane className="w-3.5 h-3.5" />
              <span>
                {flights[0].origin} → {flights[0].destination} ({flights.length} option
                {flights.length === 1 ? '' : 's'})
              </span>
            </div>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-amber-500/15 text-amber-200 border border-amber-400/30">
              {flights[0].dataSource === 'live' ? 'LIVE DATA' : 'DEMO DATA'}
            </span>
          </div>
          <div className="divide-y divide-slate-800/80 max-h-60 overflow-y-auto">
            {flights.map((f) => {
              const isAlert = /DELAYED|CANCELLED/i.test(f.status);
              return (
                <div key={f.id} className="px-3 py-2.5 text-xs hover:bg-slate-800/35 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center font-mono text-[11px] font-bold text-white border border-white/15 shrink-0"
                        style={{ backgroundColor: `${f.accentColor}33` }}
                      >
                        {f.airlineCode}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-white">{f.flightNumber}</span>
                          <span className="text-[11px] text-slate-400 truncate">{f.airlineName}</span>
                        </div>
                        <div className="text-[11px] text-slate-300 font-mono tabular-nums">
                          {f.origin} {f.departureTime} → {f.destination} {f.arrivalTime}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-[10px] font-semibold ${
                          isAlert ? 'text-orange-300' : 'text-emerald-300'
                        }`}
                      >
                        {f.status}
                        {f.delayMinutes ? ` (+${f.delayMinutes}m)` : ''}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {f.durationLabel} · {f.stops === 0 ? 'Direct' : `${f.stops} stop`}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span className="truncate">Aircraft: {f.aircraft}</span>
                    {f.reason && <span className="text-amber-300 truncate">{f.reason}</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-3 py-2 border-t border-slate-800/80 flex items-center justify-between gap-2 bg-[#040c1a]/60">
            {onOpenTicketDetails && (
              <button
                type="button"
                onClick={() => onOpenTicketDetails(flights[0].origin, flights[0].destination)}
                className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200 transition-colors"
              >
                Compare fares in Ticket Details →
              </button>
            )}
            {onExecuteMapAction && mapAction && mapAction.type === 'show_route' && (
              <button
                type="button"
                onClick={() => onExecuteMapAction(mapAction)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 transition-colors"
              >
                <Navigation className="w-3 h-3" />
                Zoom Map
              </button>
            )}
          </div>
        </div>
      )}

      {/* Airport Profile Card */}
      {airportCard && (
        <div className="rounded-xl border border-slate-700/80 bg-[#061124]/90 p-3 text-xs space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-cyan-300" />
                <span className="font-mono font-bold text-white">{airportCard.code}</span>
                <span className="text-slate-500">/</span>
                <span className="font-mono text-slate-300">{airportCard.icao}</span>
              </div>
              <div className="font-semibold text-slate-100 mt-0.5">{airportCard.name}</div>
              <div className="text-[11px] text-slate-400">
                {airportCard.city}, {airportCard.country} · Elev {airportCard.elevationM}m
              </div>
            </div>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 shrink-0">
              {airportCard.operationalStatus}
            </span>
          </div>
          <div className="text-[11px] text-slate-300">{airportCard.operationsLabel}</div>
          <div className="grid grid-cols-1 gap-1 text-[11px] text-slate-400">
            <div>
              <span className="text-slate-300 font-medium">Terminals:</span>{' '}
              {airportCard.terminals.join(', ')}
            </div>
            <div>
              <span className="text-slate-300 font-medium">Runways:</span>{' '}
              {airportCard.runways.map((r) => `${r.id} (${r.lengthM}m)`).join(', ')}
            </div>
            <div>
              <span className="text-slate-300 font-medium">Key Links:</span>{' '}
              {airportCard.connections.slice(0, 8).join(', ')}
            </div>
          </div>
          {onExecuteMapAction && (
            <button
              type="button"
              onClick={() =>
                onExecuteMapAction({
                  type: 'select_airport',
                  airportCode: airportCard.code,
                  label: `Open ${airportCard.code} Airport Info`,
                  mapMode: airportCard.country === 'India' ? 'india' : 'world',
                })
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 transition-colors"
            >
              <MapPin className="w-3 h-3" />
              Open on Digital Twin Map
            </button>
          )}
        </div>
      )}

      {/* Airline Profile Card */}
      {airlineCard && (
        <div className="rounded-xl border border-slate-700/80 bg-[#061124]/90 p-3 text-xs space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 font-mono font-bold text-cyan-200 text-[11px]">
                  {airlineCard.code}
                </span>
                <span className="font-semibold text-white">{airlineCard.name}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {airlineCard.country}
                {airlineCard.alliance ? ` · ${airlineCard.alliance}` : ''}
                {airlineCard.icao ? ` · ICAO ${airlineCard.icao}` : ''}
              </div>
            </div>
            {airlineCard.has3DViewer && airlineCard.id && onOpenAirline && (
              <button
                type="button"
                onClick={() => onOpenAirline(airlineCard.id!)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition-colors shrink-0"
              >
                <Sparkles className="w-3 h-3" />
                3D Aircraft
              </button>
            )}
          </div>
          <div className="text-[11px] text-slate-400 space-y-1">
            <div>
              <span className="text-slate-300 font-medium">Hubs:</span>{' '}
              {airlineCard.hubs.join(', ')}
            </div>
            <div>
              <span className="text-slate-300 font-medium">Fleet:</span>{' '}
              {airlineCard.fleet.slice(0, 6).join(', ')}
            </div>
            <div>
              <span className="text-slate-300 font-medium">Routes:</span>{' '}
              {airlineCard.routes.slice(0, 7).join(', ')}
            </div>
          </div>
        </div>
      )}

      {/* Live ADS-B Aircraft Tracking Card (OpenSky Network) */}
      {liveAircraft && (
        <div className="rounded-xl border border-slate-700/80 bg-[#061124]/90 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-200">
              <Radar className="w-3.5 h-3.5" />
              <span>
                Airspace · {liveAircraft.city} ({liveAircraft.airportCode})
              </span>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                liveAircraft.source === 'live'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                  : 'bg-amber-500/15 text-amber-200 border border-amber-400/30'
              }`}
            >
              {liveAircraft.source === 'live' ? `LIVE · ${liveAircraft.aircraft.length}` : 'UNAVAILABLE'}
            </span>
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">{liveAircraft.message}</p>
          {liveAircraft.aircraft.length > 0 && (
            <div className="max-h-36 overflow-y-auto divide-y divide-slate-800/75 rounded-lg border border-slate-800 bg-[#040b18]/80">
              {liveAircraft.aircraft.slice(0, 8).map((ac) => (
                <div key={ac.icao24} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Compass className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="font-mono font-bold text-white">{ac.callsign}</span>
                    <span className="text-slate-400 truncate">{ac.originCountry}</span>
                  </div>
                  <span className="font-mono text-slate-300 tabular-nums shrink-0">
                    {ac.altitudeM !== null ? `${ac.altitudeM}m` : 'GND'} ·{' '}
                    {ac.velocityKmh !== null ? `${ac.velocityKmh} km/h` : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
          {onExecuteMapAction && (
            <button
              type="button"
              onClick={() =>
                onExecuteMapAction(
                  {
                    type: 'focus_region',
                    airportCode: liveAircraft.airportCode,
                    label: `Focus map over ${liveAircraft.city}`,
                    mapMode: 'india',
                  },
                  liveAircraft.aircraft,
                )
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 transition-colors"
            >
              <Navigation className="w-3 h-3" />
              Focus Airspace on Map
            </button>
          )}
        </div>
      )}

      {/* Honest 3-Month Historical Data Provider Notice */}
      {historicalNotice && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs space-y-1.5">
          <div className="flex items-center gap-1.5 font-semibold text-amber-200">
            {historicalNotice.providerConnected ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <History className="w-3.5 h-3.5" />
            )}
            <span>
              {historicalNotice.period} · {historicalNotice.routeLabel}
            </span>
          </div>
          <p className="text-[11px] text-amber-100/90 leading-snug">{historicalNotice.message}</p>
          <div className="flex items-center gap-1 text-[10px] text-amber-200/80 pt-0.5">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>Zero historical statistics invented · Metrics ready: {historicalNotice.requiredMetrics.slice(0, 3).join(', ')}</span>
          </div>
        </div>
      )}

      {/* Standalone Map Action Pill when no flight/live card already carries the button */}
      {mapAction &&
        onExecuteMapAction &&
        !(flights && flights.length > 0 && mapAction.type === 'show_route') &&
        !liveAircraft &&
        !airportCard && (
          <button
            type="button"
            onClick={() => onExecuteMapAction(mapAction)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-100 transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 text-cyan-300" />
            {mapAction.label}
          </button>
        )}
    </div>
  );
};

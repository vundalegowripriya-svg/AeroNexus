import React, { useMemo, useState } from 'react';
import type { FlightRecord, FlightStatus } from '../types/aviation';
import { AIRPORTS, AIRPORT_MAP, FLIGHTS, getAirlineById } from '../data/aviationData';
import { AirlineLogo } from './AirlineLogo';
import { StatusText } from './StatusText';

interface GlobalFlightMapProps {
  onSelectFlight: (flight: FlightRecord) => void;
  onOpenAirline: (airlineId: string) => void;
  onFindAlternatives: (origin: string, destination: string, flightNumber: string) => void;
}

const STATUS_STROKE: Record<FlightStatus, string> = {
  'On Time': '#10b981',
  Delayed: '#f59e0b',
  Cancelled: '#f43f5e',
  Diverted: '#a78bfa',
};

// Simplified stylized continent outlines (viewBox 0 0 1000 500 equirectangular)
const CONTINENT_PATHS = [
  // North America
  'M78,96 L160,82 L245,74 L305,94 L322,126 L286,158 L252,188 L226,214 L204,228 L186,204 L148,176 L112,158 L90,128 Z',
  // South America
  'M242,248 L296,252 L344,290 L330,342 L302,390 L274,434 L256,426 L252,372 L238,324 L224,282 Z',
  // Europe
  'M466,76 L546,72 L592,94 L574,126 L532,134 L484,128 L462,108 Z',
  // Africa
  'M468,154 L538,152 L582,190 L612,242 L584,306 L552,366 L516,368 L496,314 L468,268 L448,220 L452,178 Z',
  // Asia
  'M568,78 L688,68 L818,86 L916,112 L900,162 L846,192 L808,246 L754,234 L718,226 L678,214 L636,206 L588,166 L558,128 Z',
  // Australia
  'M814,316 L898,308 L938,342 L924,386 L866,396 L824,368 Z',
  // UK & Japan & Indonesia hints
  'M488,96 L500,98 L498,112 L486,110 Z',
  'M882,142 L898,136 L892,162 L878,160 Z',
];

export const GlobalFlightMap: React.FC<GlobalFlightMapProps> = ({
  onSelectFlight,
  onOpenAirline,
  onFindAlternatives,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | FlightStatus>('All');
  const [hoveredFlight, setHoveredFlight] = useState<FlightRecord | null>(null);

  const visibleFlights = useMemo(
    () => (statusFilter === 'All' ? FLIGHTS : FLIGHTS.filter((f) => f.status === statusFilter)),
    [statusFilter],
  );

  const computeArcPath = (originCode: string, destCode: string): string => {
    const o = AIRPORT_MAP.get(originCode);
    const d = AIRPORT_MAP.get(destCode);
    if (!o || !d) return '';
    const midX = (o.mapX + d.mapX) / 2;
    const dist = Math.hypot(d.mapX - o.mapX, d.mapY - o.mapY);
    const curveLift = Math.min(95, dist * 0.24);
    const midY = Math.max(24, (o.mapY + d.mapY) / 2 - curveLift);
    return `M ${o.mapX} ${o.mapY} Q ${midX} ${midY} ${d.mapX} ${d.mapY}`;
  };

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <p className="text-xs font-mono text-cyan-400 mb-1">Global Corridor Coverage</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Global Flight Map
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Interactive simulated route network across {AIRPORTS.length} international airport hubs. Click any corridor or flight row for details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B1628] border border-slate-800 rounded-lg">
          {(['All', 'On Time', 'Delayed', 'Cancelled', 'Diverted'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive SVG Map Canvas */}
      <div className="relative rounded-xl bg-[#071122] border border-slate-800 overflow-hidden p-3 sm:p-4">
        <svg
          viewBox="0 0 1000 460"
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Global aviation flight corridor map"
        >
          {/* Subtle latitude / longitude grid */}
          {[100, 200, 300, 400].map((y) => (
            <line
              key={`h-${y}`}
              x1="0"
              y1={y}
              x2="1000"
              y2={y}
              stroke="rgba(148,163,184,0.07)"
              strokeWidth="1"
            />
          ))}
          {[150, 300, 450, 600, 750, 900].map((x) => (
            <line
              key={`v-${x}`}
              x1={x}
              y1="0"
              x2={x}
              y2="460"
              stroke="rgba(148,163,184,0.07)"
              strokeWidth="1"
            />
          ))}

          {/* Continents */}
          {CONTINENT_PATHS.map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="#0F2038"
              stroke="#1F3A5F"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          ))}

          {/* Flight Corridor Arcs */}
          {visibleFlights.map((flight) => {
            const path = computeArcPath(flight.origin, flight.destination);
            const isHovered = hoveredFlight?.id === flight.id;
            return (
              <g
                key={flight.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredFlight(flight)}
                onMouseLeave={() => setHoveredFlight(null)}
                onClick={() => onSelectFlight(flight)}
              >
                <path d={path} fill="none" stroke="transparent" strokeWidth="12" />
                <path
                  d={path}
                  fill="none"
                  stroke={STATUS_STROKE[flight.status]}
                  strokeWidth={isHovered ? 3 : 1.5}
                  strokeOpacity={isHovered ? 1 : 0.65}
                  strokeDasharray={flight.status === 'Cancelled' ? '5 4' : undefined}
                />
              </g>
            );
          })}

          {/* Airport Hub Markers */}
          {AIRPORTS.map((airport) => (
            <g key={airport.code}>
              <circle
                cx={airport.mapX}
                cy={airport.mapY}
                r="4"
                fill="#061022"
                stroke="#38bdf8"
                strokeWidth="1.8"
              />
              <text
                x={airport.mapX + 7}
                y={airport.mapY + 3.5}
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                className="pointer-events-none"
              >
                {airport.code}
              </text>
            </g>
          ))}
        </svg>

        {/* Legend & Hovered Flight Info Bar */}
        <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-300">
            {(['On Time', 'Delayed', 'Cancelled', 'Diverted'] as const).map((st) => (
              <span key={st} className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-0.5 inline-block"
                  style={{ backgroundColor: STATUS_STROKE[st] }}
                />
                {st}
              </span>
            ))}
          </div>
          {hoveredFlight ? (
            <div className="text-slate-200 flex items-center gap-2 font-mono">
              <span className="font-semibold text-white">{hoveredFlight.flightNumber}</span>
              <span>{getAirlineById(hoveredFlight.airlineId).shortName}</span>
              <span>·</span>
              <span>
                {hoveredFlight.origin} → {hoveredFlight.destination}
              </span>
              <span>·</span>
              <span style={{ color: STATUS_STROKE[hoveredFlight.status] }}>
                {hoveredFlight.status}
              </span>
            </div>
          ) : (
            <span className="text-slate-400">
              Showing {visibleFlights.length} simulated corridors · Hover an arc or click to inspect
            </span>
          )}
        </div>
      </div>

      {/* Corridor Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0B1628]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#081221] text-xs text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-3 px-4 font-medium">Flight &amp; Airline</th>
              <th className="py-3 px-4 font-medium">Corridor</th>
              <th className="py-3 px-4 font-medium">Schedule</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {visibleFlights.map((flight) => {
              const airline = getAirlineById(flight.airlineId);
              return (
                <tr
                  key={flight.id}
                  onClick={() => onSelectFlight(flight)}
                  className="cursor-pointer hover:bg-slate-800/35 transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenAirline(airline.id);
                        }}
                        aria-label={`Open ${airline.name}`}
                      >
                        <AirlineLogo airlineId={airline.id} size="sm" />
                      </button>
                      <div>
                        <span className="font-mono font-semibold text-white block">
                          {flight.flightNumber}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAirline(airline.id);
                          }}
                          className="text-xs text-slate-400 hover:text-cyan-300 transition-colors"
                        >
                          {airline.name}
                        </button>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-200 whitespace-nowrap">
                    {flight.origin} → {flight.destination}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                    {flight.scheduledDeparture} – {flight.scheduledArrival}
                  </td>
                  <td className="py-3 px-4">
                    <StatusText status={flight.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    {flight.status === 'Cancelled' || flight.status === 'Delayed' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onFindAlternatives(flight.origin, flight.destination, flight.flightNumber);
                        }}
                        className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                      >
                        Alternatives
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">Details</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

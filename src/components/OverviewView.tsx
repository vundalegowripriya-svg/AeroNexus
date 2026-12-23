import React from 'react';
import { ArrowRight, Box } from 'lucide-react';
import type { FlightRecord, SkyNexSection } from '../types/aviation';
import {
  AIRLINES,
  AIRPORTS,
  FLIGHTS,
  GALLERY_IMAGES,
  getAirlineById,
} from '../data/aviationData';
import { AirlineLogo } from './AirlineLogo';
import { StatusText } from './StatusText';

interface OverviewViewProps {
  onNavigate: (section: SkyNexSection) => void;
  onOpenAirline: (airlineId: string) => void;
  onSelectFlight: (flight: FlightRecord) => void;
  onOpenRecoveryTab: (tab: 'cancelled' | 'delayed' | 'alternatives') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  onNavigate,
  onOpenAirline,
  onSelectFlight,
  onOpenRecoveryTab,
}) => {
  const onTimeCount = FLIGHTS.filter((f) => f.status === 'On Time').length;
  const delayedCount = FLIGHTS.filter((f) => f.status === 'Delayed').length;
  const cancelledCount = FLIGHTS.filter((f) => f.status === 'Cancelled').length;
  const divertedCount = FLIGHTS.filter((f) => f.status === 'Diverted').length;
  const priorityDisruptions = FLIGHTS.filter(
    (f) => f.status === 'Cancelled' || f.status === 'Delayed',
  ).slice(0, 6);

  return (
    <div className="space-y-8 animate-view-enter">
      {/* Hero Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#081221] min-h-[250px] flex items-end">
        <img
          src={GALLERY_IMAGES.terminal}
          alt="International airport terminal illuminated at twilight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060D1A]/95 via-[#060D1A]/75 to-transparent" />
        <div className="relative z-10 p-6 sm:p-8 max-w-2xl space-y-3">
          <p className="text-xs font-mono text-cyan-300">
            SkyNex Global Aviation Operations · Simulated Snapshot
          </p>
          <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white">
            Global Network &amp; Passenger Recovery
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Track global flight corridors, recover disrupted passengers across partner airlines, and inspect airline fleets in interactive 360° 3D.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                onNavigate('passenger-management');
                onOpenRecoveryTab('cancelled');
              }}
              className="px-4 py-2.5 text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap"
            >
              Open Passenger Recovery
            </button>
            <button
              type="button"
              onClick={() => onNavigate('flight-map')}
              className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900/80 hover:bg-slate-800 border border-white/15 rounded-lg transition-colors whitespace-nowrap"
            >
              View Flight Map
            </button>
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0B1628] border border-slate-800">
          <p className="text-xs text-slate-400 mb-1">Active Monitored Flights</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-white">
            {FLIGHTS.length}
          </p>
          <p className="text-xs text-emerald-400 mt-1 tabular-nums">{onTimeCount} on schedule</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1628] border border-slate-800">
          <p className="text-xs text-slate-400 mb-1">Delayed Flights</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-amber-400">
            {delayedCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Connection risk tracked</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1628] border border-slate-800">
          <p className="text-xs text-slate-400 mb-1">Cancelled / Diverted</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-rose-400">
            {cancelledCount + divertedCount}
          </p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {cancelledCount} cancelled · {divertedCount} diverted
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B1628] border border-slate-800">
          <p className="text-xs text-slate-400 mb-1">Global Airport Hubs</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-cyan-300">
            {AIRPORTS.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">{AIRLINES.length} airlines in Explorer</p>
        </div>
      </div>

      {/* Priority Disruptions & Featured Airlines */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">Priority Flight Disruptions</h2>
            <button
              type="button"
              onClick={() => {
                onNavigate('passenger-management');
                onOpenRecoveryTab('cancelled');
              }}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
            >
              Manage in Passenger Recovery <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0B1628]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#081221] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">Flight</th>
                  <th className="py-3 px-4 font-medium">Route</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Passengers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {priorityDisruptions.map((flight) => {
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
                              className="text-xs text-slate-400 hover:text-cyan-300"
                            >
                              {airline.name}
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-200 whitespace-nowrap">
                        {flight.origin} → {flight.destination}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={flight.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                        {flight.affectedPassengers}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">Explore Airlines in 3D</h2>
            <button
              type="button"
              onClick={() => onNavigate('passenger-management')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
            >
              All {AIRLINES.length}
            </button>
          </div>
          <div className="space-y-2.5">
            {AIRLINES.slice(0, 5).map((airline) => (
              <button
                key={airline.id}
                type="button"
                onClick={() => onOpenAirline(airline.id)}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0B1628] border border-slate-800 hover:border-cyan-400/50 transition-colors text-left group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AirlineLogo airlineId={airline.id} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white group-hover:text-cyan-300 truncate">
                      {airline.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {airline.hubs.join(', ')} · {airline.fleet[0].model}
                    </p>
                  </div>
                </div>
                <Box className="w-4 h-4 text-cyan-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

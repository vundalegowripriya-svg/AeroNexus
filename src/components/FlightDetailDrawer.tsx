import React, { useEffect } from 'react';
import { X, ArrowRight, Plane, Users, Clock, AlertTriangle } from 'lucide-react';
import type { FlightRecord } from '../types/aviation';
import { AIRPORT_MAP, getAirlineById } from '../data/aviationData';
import { AirlineLogo } from './AirlineLogo';
import { StatusText } from './StatusText';
import { CloseCircleButton } from './CloseCircleButton';

interface FlightDetailDrawerProps {
  flight: FlightRecord | null;
  onClose: () => void;
  onOpenAirline: (airlineId: string) => void;
  onFindAlternatives: (origin: string, destination: string, flightNumber: string) => void;
  onRunAiAnalysis: (flight: FlightRecord) => void;
}

export const FlightDetailDrawer: React.FC<FlightDetailDrawerProps> = ({
  flight,
  onClose,
  onOpenAirline,
  onFindAlternatives,
  onRunAiAnalysis,
}) => {
  useEffect(() => {
    if (!flight) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flight, onClose]);

  if (!flight) return null;

  const airline = getAirlineById(flight.airlineId);
  const originHub = AIRPORT_MAP.get(flight.origin);
  const destHub = AIRPORT_MAP.get(flight.destination);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-label={`Flight ${flight.flightNumber} details`}
      onClick={onClose}
    >
      <div
        className="animate-drawer-slide w-full max-w-lg h-full bg-[#0B1628] border-l border-slate-700/70 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-3 mb-1.5">
              <span className="font-mono text-xl font-semibold text-white">
                {flight.flightNumber}
              </span>
              <StatusText status={flight.status} />
            </div>
            <p className="text-xs text-slate-400">
              Simulated operational record · {flight.aircraftModel}
            </p>
          </div>
          <CloseCircleButton onClick={onClose} ariaLabel="Close flight details" />
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Route Block */}
          <div className="bg-[#081221] border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-2xl font-mono font-semibold text-white">{flight.origin}</p>
                <p className="text-xs text-slate-400">{originHub?.city ?? flight.origin}</p>
                <p className="text-sm font-mono tabular-nums text-slate-200 mt-2">
                  {flight.scheduledDeparture}
                </p>
                {flight.estimatedDeparture && (
                  <p className="text-xs font-mono tabular-nums text-amber-300">
                    Est. {flight.estimatedDeparture}
                  </p>
                )}
              </div>

              <div className="flex-1 flex flex-col items-center px-2">
                <span className="text-[11px] font-mono text-slate-400 mb-1.5">
                  {flight.distanceKm.toLocaleString()} km
                </span>
                <div className="w-full flex items-center gap-1 text-cyan-400">
                  <div className="h-px flex-1 bg-slate-700" />
                  <Plane className="w-4 h-4 shrink-0" />
                  <div className="h-px flex-1 bg-slate-700" />
                </div>
                {flight.delayMinutes ? (
                  <span className="text-[11px] font-mono text-amber-300 mt-1.5">
                    +{flight.delayMinutes}m delay
                  </span>
                ) : flight.divertedTo ? (
                  <span className="text-[11px] font-mono text-violet-300 mt-1.5">
                    Diverted to {flight.divertedTo}
                  </span>
                ) : null}
              </div>

              <div className="text-right">
                <p className="text-2xl font-mono font-semibold text-white">{flight.destination}</p>
                <p className="text-xs text-slate-400">{destHub?.city ?? flight.destination}</p>
                <p className="text-sm font-mono tabular-nums text-slate-200 mt-2">
                  {flight.scheduledArrival}
                </p>
                {flight.estimatedArrival && (
                  <p className="text-xs font-mono tabular-nums text-amber-300">
                    Est. {flight.estimatedArrival}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Clickable Airline Link Card */}
          <button
            type="button"
            onClick={() => onOpenAirline(airline.id)}
            className="w-full flex items-center justify-between gap-4 p-4 rounded-xl bg-[#081221] border border-slate-800 hover:border-cyan-500/50 transition-colors text-left group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <AirlineLogo airlineId={airline.id} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white group-hover:text-cyan-300 transition-colors truncate">
                  {airline.name}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  Open interactive Airline Profile &amp; 3D aircraft viewer
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-cyan-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          {/* Operational Metadata */}
          <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-800/80 text-sm">
            <div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
                <Users className="w-3.5 h-3.5" /> Affected Passengers
              </p>
              <p className="font-mono tabular-nums text-white font-medium">
                {flight.affectedPassengers.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
                <Clock className="w-3.5 h-3.5" /> Terminal / Gate
              </p>
              <p className="font-mono text-white font-medium">
                {flight.terminal ?? '—'} · Gate {flight.gate ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Aircraft Assigned</p>
              <p className="text-slate-200">{flight.aircraftModel}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Recovery Options</p>
              <p className="font-mono tabular-nums text-cyan-300">
                {flight.recoveryOptionsCount} reference routes
              </p>
            </div>
          </div>

          {flight.reason && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                Operational Advisory Reason
              </h4>
              <p className="text-sm text-slate-200 leading-relaxed">{flight.reason}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {(flight.status === 'Cancelled' || flight.status === 'Delayed' || flight.status === 'Diverted') && (
          <div className="px-6 py-4 border-t border-slate-800 bg-[#081221] flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onFindAlternatives(flight.origin, flight.destination, flight.flightNumber);
              }}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap"
            >
              Find Alternative Flights
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRunAiAnalysis(flight);
              }}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-cyan-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              AI Recovery Plan
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

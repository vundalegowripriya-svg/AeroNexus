import React, { useEffect, useState } from 'react';
import { X, ArrowUpRight, Plane, Building2, Globe2, Calendar, MapPin } from 'lucide-react';
import type { AirframeType, AirlineProfile, FlightRecord, FlightStatus } from '../types/aviation';
import { AIRPORT_MAP, FLIGHTS } from '../data/aviationData';
import { AirlineLogo } from './AirlineLogo';
import { Aircraft3DViewer } from './Aircraft3DViewer';
import { StatusText } from './StatusText';
import { CloseCircleButton } from './CloseCircleButton';

interface AirlineProfileModalProps {
  airline: AirlineProfile | null;
  onClose: () => void;
  onSelectFlight: (flight: FlightRecord) => void;
  onFindAlternatives: (origin: string, destination: string, flightNumber?: string) => void;
}

type ProfileTab = 'aircraft' | 'info' | 'operations';

export const AirlineProfileModal: React.FC<AirlineProfileModalProps> = ({
  airline,
  onClose,
  onSelectFlight,
  onFindAlternatives,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('aircraft');
  const [selectedAirframe, setSelectedAirframe] = useState<AirframeType>('b777');
  const [statusFilter, setStatusFilter] = useState<'All' | FlightStatus>('All');

  useEffect(() => {
    if (airline) {
      setSelectedAirframe(airline.primaryAircraft);
      setActiveTab('aircraft');
      setStatusFilter('All');
    }
  }, [airline]);

  useEffect(() => {
    if (!airline) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [airline, onClose]);

  if (!airline) return null;

  const airlineFlights = FLIGHTS.filter((f) => f.airlineId === airline.id);
  const filteredFlights =
    statusFilter === 'All'
      ? airlineFlights
      : airlineFlights.filter((f) => f.status === statusFilter);

  const counts = {
    all: airlineFlights.length,
    onTime: airlineFlights.filter((f) => f.status === 'On Time').length,
    delayed: airlineFlights.filter((f) => f.status === 'Delayed').length,
    cancelled: airlineFlights.filter((f) => f.status === 'Cancelled').length,
    diverted: airlineFlights.filter((f) => f.status === 'Diverted').length,
  };

  const activeFleetSpec =
    airline.fleet.find((f) => f.airframeType === selectedAirframe) ?? airline.fleet[0];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${airline.name} Airline Profile`}
      onClick={onClose}
    >
      <div
        className="animate-view-enter relative w-full max-w-6xl max-h-[92vh] bg-[#0B1628] border border-slate-700/70 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between gap-4 px-5 sm:px-7 py-5 border-b border-slate-800/80 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <AirlineLogo airlineId={airline.id} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-400 mb-0.5">
                <span className="font-mono text-cyan-300">{airline.iata} / {airline.icao}</span>
                <span aria-hidden="true">·</span>
                <span>{airline.country}</span>
                <span aria-hidden="true">·</span>
                <span>{airline.alliance}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold text-white truncate">
                {airline.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={airline.website}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-cyan-200 hover:text-white border border-slate-700 hover:border-cyan-400/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Official Website
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <CloseCircleButton onClick={onClose} ariaLabel="Close airline profile" />
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex items-center gap-6 px-5 sm:px-7 border-b border-slate-800/80 bg-[#081221] overflow-x-auto shrink-0">
          {(
            [
              { id: 'aircraft', label: '3D Aircraft & Overview' },
              { id: 'info', label: 'Airline Information & Fleet' },
              { id: 'operations', label: `SkyNex Operations (${counts.all})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {activeTab === 'aircraft' && (
            <div className="space-y-6">
              <Aircraft3DViewer
                airline={airline}
                selectedAirframe={selectedAirframe}
                onSelectAirframe={setSelectedAirframe}
              />

              {/* Clean specification strip directly beneath 3D viewer */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-slate-800/80">
                <div>
                  <p className="text-xs text-slate-400 mb-1">Active 3D Model</p>
                  <p className="text-sm font-semibold text-white">{activeFleetSpec.model}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Typical Range</p>
                  <p className="text-sm font-mono tabular-nums text-white">
                    {activeFleetSpec.rangeKm.toLocaleString()} km
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Wingspan / Length</p>
                  <p className="text-sm font-mono tabular-nums text-white">
                    {activeFleetSpec.wingspanM} m / {activeFleetSpec.lengthM} m
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Typical Capacity</p>
                  <p className="text-sm font-mono tabular-nums text-white">
                    {activeFleetSpec.typicalSeats} seats
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-2">
                  <h3 className="text-base font-semibold text-white">About {airline.name}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{airline.introduction}</p>
                  <p className="text-sm text-slate-400 leading-relaxed">{airline.history}</p>
                </div>
                <div className="space-y-3 bg-[#081221] border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-medium text-slate-400">Primary Hubs &amp; Snapshot</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">Headquarters</span>
                      <span className="text-slate-200 text-right">{airline.headquarters}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">Established</span>
                      <span className="font-mono tabular-nums text-slate-200">{airline.established}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">Airline Type</span>
                      <span className="text-slate-200">{airline.type}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">Main Hubs</span>
                      <span className="font-mono text-cyan-300">{airline.hubs.join(', ')}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">SkyNex Flights</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {counts.all} ({counts.delayed} delayed · {counts.cancelled} cancelled)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 pb-6 border-b border-slate-800">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Globe2 className="w-3.5 h-3.5" /> Country of Origin
                  </div>
                  <p className="text-sm font-medium text-white">{airline.country}</p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Building2 className="w-3.5 h-3.5" /> Headquarters
                  </div>
                  <p className="text-sm font-medium text-white">{airline.headquarters}</p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Calendar className="w-3.5 h-3.5" /> Established
                  </div>
                  <p className="text-sm font-mono tabular-nums font-medium text-white">
                    {airline.established}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Plane className="w-3.5 h-3.5" /> Network Scope
                  </div>
                  <p className="text-sm font-medium text-white">{airline.type}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <h3 className="text-base font-semibold text-white">Airline History</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{airline.history}</p>
                  <div className="pt-2">
                    <a
                      href={airline.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors"
                    >
                      Visit {airline.website.replace('https://www.', '')}
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-cyan-400" /> Operating Hubs
                    </h3>
                    <div className="space-y-1.5">
                      {airline.hubs.map((code) => {
                        const hub = AIRPORT_MAP.get(code);
                        return (
                          <div key={code} className="text-sm text-slate-300 flex items-center gap-2">
                            <span className="font-mono text-cyan-300 font-medium">{code}</span>
                            <span className="text-slate-500">·</span>
                            <span>{hub ? `${hub.name}, ${hub.city}` : code}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white mb-2">Popular Destinations</h3>
                    <p className="text-sm font-mono text-slate-300 leading-relaxed">
                      {airline.popularDestinations.join(' · ')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Fleet Table */}
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-base font-semibold text-white">Representative Fleet Families</h3>
                  <span className="text-xs text-slate-400">
                    Click a model to inspect its 3D airframe
                  </span>
                </div>
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#081221] text-xs text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-medium">Aircraft Model</th>
                        <th className="py-3 px-4 font-medium">Role</th>
                        <th className="py-3 px-4 font-medium">Powerplant</th>
                        <th className="py-3 px-4 font-medium text-right">Range</th>
                        <th className="py-3 px-4 font-medium text-right">Seats (Typ.)</th>
                        <th className="py-3 px-4 font-medium text-right">Cruise</th>
                        <th className="py-3 px-4 font-medium text-right">3D View</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {airline.fleet.map((entry) => (
                        <tr key={entry.model} className="hover:bg-slate-800/35 transition-colors">
                          <td className="py-3 px-4 font-medium text-white whitespace-nowrap">{entry.model}</td>
                          <td className="py-3 px-4 text-slate-300">{entry.role}</td>
                          <td className="py-3 px-4 text-slate-400 font-mono text-xs whitespace-nowrap">{entry.engines}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                            {entry.rangeKm.toLocaleString()} km
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                            {entry.typicalSeats}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                            {entry.cruisingSpeedKmh} km/h
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAirframe(entry.airframeType);
                                setActiveTab('aircraft');
                              }}
                              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                            >
                              Inspect 3D
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'operations' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#081221] border border-slate-800 rounded-lg">
                  {(
                    [
                      { id: 'All', label: `All (${counts.all})` },
                      { id: 'On Time', label: `On Time (${counts.onTime})` },
                      { id: 'Delayed', label: `Delayed (${counts.delayed})` },
                      { id: 'Cancelled', label: `Cancelled (${counts.cancelled})` },
                      { id: 'Diverted', label: `Diverted (${counts.diverted})` },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setStatusFilter(btn.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        statusFilter === btn.id
                          ? 'bg-cyan-500/20 text-cyan-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-400">
                  Simulated operational schedule · Click a flight for details
                </span>
              </div>

              {filteredFlights.length === 0 ? (
                <div className="py-12 text-center border border-slate-800 rounded-xl bg-[#081221]">
                  <p className="text-sm text-slate-300 mb-3">
                    No {statusFilter.toLowerCase()} flights recorded for {airline.name} in the current snapshot.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('All')}
                    className="px-3.5 py-2 text-xs font-medium text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 rounded-lg transition-colors"
                  >
                    Show All Flights
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#081221] text-xs text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-medium">Flight</th>
                        <th className="py-3 px-4 font-medium">Route</th>
                        <th className="py-3 px-4 font-medium">Schedule</th>
                        <th className="py-3 px-4 font-medium">Aircraft</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Passengers</th>
                        <th className="py-3 px-4 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredFlights.map((flight) => (
                        <tr
                          key={flight.id}
                          onClick={() => onSelectFlight(flight)}
                          className="cursor-pointer hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-semibold text-white whitespace-nowrap">
                            {flight.flightNumber}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-200 whitespace-nowrap">
                            {flight.origin} → {flight.destination}
                            {flight.divertedTo && (
                              <span className="text-violet-300 text-xs ml-2">diverted {flight.divertedTo}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {flight.scheduledDeparture} – {flight.scheduledArrival}
                            {flight.estimatedDeparture && (
                              <span className="block text-xs text-amber-300">
                                Est. {flight.estimatedDeparture} – {flight.estimatedArrival}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-400 whitespace-nowrap">{flight.aircraftModel}</td>
                          <td className="py-3 px-4">
                            <StatusText status={flight.status} />
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                            {flight.affectedPassengers}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {flight.status === 'Cancelled' || flight.status === 'Delayed' ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onClose();
                                  onFindAlternatives(flight.origin, flight.destination, flight.flightNumber);
                                }}
                                className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                              >
                                Find Alternatives
                              </button>
                            ) : (
                              <span className="text-xs text-slate-500">View Details</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

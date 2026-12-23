import React, { useState } from 'react';
import { MapPin, CloudSun } from 'lucide-react';
import { AIRPORTS, FLIGHTS } from '../data/aviationData';

interface AirportNetworkViewProps {
  onFindRoutesFromHub: (origin: string) => void;
}

export const AirportNetworkView: React.FC<AirportNetworkViewProps> = ({
  onFindRoutesFromHub,
}) => {
  const [regionFilter, setRegionFilter] = useState('All');
  const regions = ['All', ...Array.from(new Set(AIRPORTS.map((a) => a.region)))];

  const filtered =
    regionFilter === 'All'
      ? AIRPORTS
      : AIRPORTS.filter((a) => a.region === regionFilter);

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <p className="text-xs font-mono text-cyan-400 mb-1">Global Hub Coverage</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Airport Network
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Hub operational conditions and simulated weather notes across SkyNex’s international stations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B1628] border border-slate-800 rounded-lg">
          {regions.map((region) => (
            <button
              key={region}
              type="button"
              onClick={() => setRegionFilter(region)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                regionFilter === region
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {region}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((hub) => {
          const outbound = FLIGHTS.filter((f) => f.origin === hub.code);
          const inbound = FLIGHTS.filter((f) => f.destination === hub.code);
          const disrupted = [...outbound, ...inbound].filter(
            (f) => f.status === 'Cancelled' || f.status === 'Delayed' || f.status === 'Diverted',
          ).length;

          return (
            <div
              key={hub.code}
              className="p-5 rounded-xl bg-[#0B1628] border border-slate-800 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-lg font-semibold text-cyan-300">{hub.code}</p>
                    <h3 className="text-sm font-semibold text-white">{hub.name}</h3>
                    <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3" /> {hub.city}, {hub.country}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      hub.statusNote === 'Normal Operations'
                        ? 'text-emerald-400'
                        : hub.statusNote === 'Congested'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {hub.statusNote}
                  </span>
                </div>

                <div className="text-xs text-slate-300 flex items-center gap-1.5 pt-2 border-t border-slate-800/80">
                  <CloudSun className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span>{hub.weatherNote}</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                  <div>
                    <p className="text-slate-500">Runways</p>
                    <p className="font-mono tabular-nums text-white">{hub.runways}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Flights</p>
                    <p className="font-mono tabular-nums text-white">
                      {outbound.length + inbound.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Disrupted</p>
                    <p className={`font-mono tabular-nums ${disrupted > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>
                      {disrupted}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onFindRoutesFromHub(hub.code)}
                className="w-full py-2 text-xs font-medium text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 rounded-lg transition-colors"
              >
                Search Alternatives from {hub.code}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

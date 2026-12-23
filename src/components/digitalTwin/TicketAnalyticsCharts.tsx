import React, { useState } from 'react';
import { TrendingDown, BarChart3, Layers, Info } from 'lucide-react';
import type {
  CabinClassName,
  CurrencyCode,
  DailyCalendarFare,
  FareObservation,
  TicketOffer,
} from '../../types/aviation';
import { formatMoneyFromInr } from '../../data/ticketIntelligenceEngine';

interface TicketAnalyticsChartsProps {
  calendar: DailyCalendarFare[];
  offers: TicketOffer[];
  cabinSummary: Array<{
    cabinClass: CabinClassName;
    available: boolean;
    lowestFareInr: number | null;
    airlineName?: string;
  }>;
  history: FareObservation[];
  currency: CurrencyCode;
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

export const TicketAnalyticsCharts: React.FC<TicketAnalyticsChartsProps> = ({
  calendar,
  offers,
  cabinSummary,
  history,
  currency,
  selectedDate,
  onSelectDate,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const minCalFare = calendar.length > 0 ? Math.min(...calendar.map((c) => c.lowestFareInr)) : 0;
  const maxCalFare = calendar.length > 0 ? Math.max(...calendar.map((c) => c.lowestFareInr)) : 1;
  const avgCalFare =
    calendar.length > 0
      ? Math.round(calendar.reduce((sum, c) => sum + c.lowestFareInr, 0) / calendar.length)
      : 0;

  const span = Math.max(1, maxCalFare - minCalFare);
  const svgW = 680;
  const svgH = 195;
  const padL = 56;
  const padR = 16;
  const padT = 20;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const points = calendar.map((c, idx) => {
    const x =
      calendar.length === 1
        ? padL + plotW / 2
        : padL + (idx / (calendar.length - 1)) * plotW;
    const y = padT + (1 - (c.lowestFareInr - minCalFare) / span) * plotH;
    return { x, y, item: c };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const maxAirlineFare = offers.length > 0 ? Math.max(...offers.map((o) => o.lowestFareInrPerPax)) : 1;
  const maxCabinFare = Math.max(
    1,
    ...cabinSummary.map((c) => (c.lowestFareInr ?? 0)),
  );

  const histLowest =
    history.length > 0 ? Math.min(...history.map((h) => h.lowestFareInr)) : minCalFare;
  const histAvg =
    history.length > 0
      ? Math.round(history.reduce((s, h) => s + h.averageFareInr, 0) / history.length)
      : avgCalFare;

  return (
    <div className="space-y-4">
      {/* KPI Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Lowest Observed</div>
          <div className="font-mono text-xl font-bold text-emerald-300 mt-1 tabular-nums">
            {formatMoneyFromInr(histLowest, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Demo Reference</div>
        </div>
        <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Average Observed</div>
          <div className="font-mono text-xl font-bold text-sky-300 mt-1 tabular-nums">
            {formatMoneyFromInr(histAvg, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Across Available Days</div>
        </div>
        <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Spread (Low–High)</div>
          <div className="font-mono text-base font-bold text-white mt-1.5 tabular-nums">
            {formatMoneyFromInr(minCalFare, currency)} – {formatMoneyFromInr(maxCalFare, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{calendar.length}-day window</div>
        </div>
        <div className="bg-[#050e1f] border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Saved Snapshots</div>
          <div className="font-mono text-xl font-bold text-white mt-1 tabular-nums">
            {history.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {history.length < 3 ? 'Insufficient history' : 'Tracking active'}
          </div>
        </div>
      </div>

      {/* Historical Data Sufficiency Notice */}
      {history.length < 3 && (
        <div className="flex items-start gap-2.5 text-xs text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl px-4 py-3">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
          <span>
            <strong>Historical data notice:</strong> Only {history.length} timestamped observation(s) saved locally for this route so far. Search again on future sessions (or after connecting a live fare API) to accumulate multi-day trend history.
          </span>
        </div>
      )}

      {/* Daily Ticket Price Trend SVG Chart */}
      <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Daily Ticket Price Trend</h3>
          </div>
          {hoveredIdx !== null && calendar[hoveredIdx] ? (
            <div className="text-xs font-mono text-cyan-200">
              {calendar[hoveredIdx].shortDate} ({calendar[hoveredIdx].airlineCode}):{' '}
              <strong className="text-white">
                {formatMoneyFromInr(calendar[hoveredIdx].lowestFareInr, currency)}
              </strong>
            </div>
          ) : (
            <span className="text-[11px] text-slate-500">Hover or click any point to select date</span>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[460px] h-auto" role="img" aria-label="Daily ticket price trend chart">
            <defs>
              <linearGradient id="fareAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal reference lines */}
            {[0, 0.5, 1].map((t) => {
              const y = padT + t * plotH;
              const val = Math.round(maxCalFare - t * span);
              return (
                <g key={t}>
                  <line x1={padL} x2={svgW - padR} y1={y} y2={y} stroke="#162844" strokeDasharray="3 4" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="JetBrains Mono, monospace">
                    {formatMoneyFromInr(val, currency)}
                  </text>
                </g>
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#fareAreaGrad)" />}
            {linePath && <path d={linePath} fill="none" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}

            {points.map((p, idx) => {
              const isSelected = p.item.date === selectedDate;
              const isLowest = p.item.isLowestOverall;
              const isHovered = hoveredIdx === idx;
              const showLabel = calendar.length <= 10 || idx % Math.ceil(calendar.length / 7) === 0 || idx === calendar.length - 1;
              return (
                <g
                  key={p.item.date}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onSelectDate(p.item.date)}
                >
                  <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isSelected || isHovered ? 5.5 : isLowest ? 4.5 : 3.2}
                    fill={isLowest ? '#34d399' : isSelected ? '#ffffff' : '#38bdf8'}
                    stroke="#040c1a"
                    strokeWidth="1.5"
                  />
                  {showLabel && (
                    <text
                      x={p.x}
                      y={svgH - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fill={isSelected ? '#7dd3fc' : '#64748b'}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {p.item.shortDate}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Bottom 2 Charts: Airline Comparison & Cabin Class Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-bold text-white">Airline-Wise Lowest Fare</h3>
          </div>
          <div className="space-y-2.5">
            {offers.map((offer) => {
              const pct = Math.max(10, Math.round((offer.lowestFareInrPerPax / maxAirlineFare) * 100));
              return (
                <div key={offer.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium truncate">
                      <span className="font-mono text-cyan-300 mr-1.5">{offer.airlineCode}</span>
                      {offer.airlineName}
                    </span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {formatMoneyFromInr(offer.lowestFareInrPerPax, currency)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background: `linear-gradient(90deg, #0284c7, ${offer.airlineAccent})`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#081529] border border-slate-800/90 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-white">Economy vs Business vs First Class</h3>
          </div>
          <div className="space-y-3">
            {cabinSummary.map((row) => {
              const pct =
                row.available && row.lowestFareInr
                  ? Math.max(10, Math.round((row.lowestFareInr / maxCabinFare) * 100))
                  : 0;
              return (
                <div key={row.cabinClass} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">{row.cabinClass}</span>
                    {row.available && row.lowestFareInr ? (
                      <span className="font-mono font-semibold text-white tabular-nums">
                        {formatMoneyFromInr(row.lowestFareInr, currency)}
                        <span className="text-[10px] font-sans text-slate-400 ml-1.5">
                          ({row.airlineName})
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500">Not offered on route</span>
                    )}
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                    {row.available && (
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

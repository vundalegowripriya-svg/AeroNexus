import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Send,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  ShieldCheck,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import type {
  FlightRecord,
  RebookingDraft,
  RecoveryAnalysis,
} from '../types/aviation';
import {
  FLIGHTS,
  getAirlineById,
  getAlternativesForRoute,
} from '../data/aviationData';
import { AirlineLogo } from './AirlineLogo';
import { StatusText } from './StatusText';

interface AIRecoveryCenterProps {
  initialFlight: FlightRecord | null;
  onOpenAirline: (airlineId: string) => void;
  onFindAlternatives: (origin: string, destination: string, flightNumber: string) => void;
  rebookingDrafts: RebookingDraft[];
  onUpdateDraftStatus: (
    id: string,
    status: RebookingDraft['status'],
  ) => void;
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export const AIRecoveryCenter: React.FC<AIRecoveryCenterProps> = ({
  initialFlight,
  onOpenAirline,
  onFindAlternatives,
  rebookingDrafts,
  onUpdateDraftStatus,
}) => {
  const disruptedFlights = FLIGHTS.filter(
    (f) => f.status === 'Cancelled' || f.status === 'Delayed' || f.status === 'Diverted',
  );

  const [selectedFlightId, setSelectedFlightId] = useState<string>(
    initialFlight?.id ?? disruptedFlights[0]?.id ?? '',
  );
  const [analysis, setAnalysis] = useState<RecoveryAnalysis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: 'Welcome to the SkyNex AI Recovery Center. Select any disrupted flight to run coordinated analysis across the Flight Delay Agent, Passenger Agent, and Resolution Agent, or ask a question about alternatives, airline fleets, or passenger recovery.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const selectedFlight =
    disruptedFlights.find((f) => f.id === selectedFlightId) ?? disruptedFlights[0];

  const runAnalysis = async (flight: FlightRecord) => {
    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysis(null);
    try {
      const airline = getAirlineById(flight.airlineId);
      const alternatives = getAlternativesForRoute(flight.origin, flight.destination).map((alt) => ({
        id: alt.id,
        flightNumber: alt.flightNumber,
        airlineName: getAirlineById(alt.airlineId).name,
        origin: alt.origin,
        destination: alt.destination,
        departureTime: alt.departureTime,
        arrivalTime: alt.arrivalTime,
        durationMinutes: alt.durationMinutes,
        stops: alt.stops,
        estimatedFareUsd: alt.estimatedFareUsd,
        seatsAvailableEstimate: alt.seatsAvailableEstimate,
        aircraftType: alt.aircraftModel,
      }));

      const res = await fetch('/api/agents/recovery-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flight: {
            flightNumber: flight.flightNumber,
            airlineName: airline.name,
            origin: flight.origin,
            destination: flight.destination,
            status: flight.status,
            scheduledDeparture: flight.scheduledDeparture,
            scheduledArrival: flight.scheduledArrival,
            estimatedDeparture: flight.estimatedDeparture,
            estimatedArrival: flight.estimatedArrival,
            delayMinutes: flight.delayMinutes,
            reason: flight.reason,
            affectedPassengers: flight.affectedPassengers,
            aircraftType: flight.aircraftModel,
          },
          alternatives,
        }),
      });

      const data = (await res.json()) as { analysis?: RecoveryAnalysis; error?: string };
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Could not complete AI recovery analysis.');
      }
      setAnalysis(data.analysis);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to reach AI recovery service.');
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (initialFlight) {
      setSelectedFlightId(initialFlight.id);
      void runAnalysis(initialFlight);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFlight?.id]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setChatInput('');
    setChatLoading(true);
    setChatError(null);

    try {
      const contextSummary = `Currently ${FLIGHTS.filter((f) => f.status === 'Cancelled').length} cancelled, ${FLIGHTS.filter((f) => f.status === 'Delayed').length} delayed, and ${FLIGHTS.filter((f) => f.status === 'Diverted').length} diverted flights in the simulated SkyNex snapshot. Focused flight: ${selectedFlight.flightNumber} (${selectedFlight.origin}→${selectedFlight.destination}, ${selectedFlight.status}, ${selectedFlight.affectedPassengers} pax).`;

      const res = await fetch('/api/agents/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          contextSummary,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Unable to generate assistant response.');
      }
      setMessages((prev) => [...prev, { role: 'model', text: data.reply! }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setChatLoading(false);
    }
  };

  const activeAirline = getAirlineById(selectedFlight.airlineId);

  return (
    <div className="space-y-8 animate-view-enter">
      {/* Header */}
      <div className="pb-6 border-b border-slate-800/80 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-mono text-cyan-400">Multi-Agent Coordination</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            AI Recovery Center
          </h1>
          <p className="text-sm text-slate-400">
            Coordinated recommendations from the Flight Delay Agent, Passenger Agent, and Resolution Agent. Final recovery actions remain subject to operator approval.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>Human-in-the-loop operator approval enforced</span>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left: Agent Analysis Workflow */}
        <div className="xl:col-span-2 space-y-6">
          {/* Disrupted Flight Selector */}
          <div className="p-5 rounded-xl bg-[#0B1628] border border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onOpenAirline(activeAirline.id)}
                  className="shrink-0"
                  aria-label={`Open ${activeAirline.name}`}
                >
                  <AirlineLogo airlineId={activeAirline.id} size="md" />
                </button>
                <div className="min-w-0">
                  <label htmlFor="flight-select" className="block text-xs text-slate-400 mb-0.5">
                    Select Disrupted Flight to Analyze
                  </label>
                  <select
                    id="flight-select"
                    value={selectedFlight.id}
                    onChange={(e) => {
                      setSelectedFlightId(e.target.value);
                      setAnalysis(null);
                      setAnalysisError(null);
                    }}
                    className="bg-[#081221] border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-white focus:outline-none focus:border-cyan-400 max-w-full"
                  >
                    {disruptedFlights.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.flightNumber} · {f.origin} → {f.destination} · {f.status} ({f.affectedPassengers} pax)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onFindAlternatives(
                      selectedFlight.origin,
                      selectedFlight.destination,
                      selectedFlight.flightNumber,
                    )
                  }
                  className="px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  View Alternatives
                </button>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => void runAnalysis(selectedFlight)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Run 3-Agent Analysis
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 pt-3 border-t border-slate-800/80">
              <StatusText status={selectedFlight.status} />
              <span>·</span>
              <span>
                Sched. <span className="font-mono text-slate-200">{selectedFlight.scheduledDeparture}</span>
                {selectedFlight.delayMinutes ? (
                  <span className="font-mono text-amber-300"> (+{selectedFlight.delayMinutes}m)</span>
                ) : null}
              </span>
              <span>·</span>
              <span className="font-mono text-slate-200">{selectedFlight.affectedPassengers} pax</span>
              {selectedFlight.reason && (
                <>
                  <span>·</span>
                  <span className="text-slate-300">{selectedFlight.reason}</span>
                </>
              )}
            </div>
          </div>

          {analysisError && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-sm text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium mb-0.5">Analysis could not be completed</p>
                <p className="text-xs text-rose-200/80">{analysisError}</p>
              </div>
            </div>
          )}

          {/* Three Agent Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Flight Delay Agent */}
            <div className="p-5 rounded-xl bg-[#0B1628] border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-amber-300">
                <Clock className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-semibold text-white">Flight Delay Agent</h3>
              </div>
              {analyzing ? (
                <div className="space-y-2 animate-pulse">
                  <div className="h-3 bg-slate-800 rounded w-1/2" />
                  <div className="h-3 bg-slate-800 rounded w-full" />
                  <div className="h-3 bg-slate-800 rounded w-4/5" />
                </div>
              ) : analysis ? (
                <div className="space-y-2 text-xs leading-relaxed">
                  <p className="text-amber-300 font-mono">
                    Severity: {analysis.flightDelayAgent.severityLevel}
                  </p>
                  <p className="text-slate-200">{analysis.flightDelayAgent.summary}</p>
                  <p className="text-slate-400 pt-1 border-t border-slate-800">
                    {analysis.flightDelayAgent.operationalRisk}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Evaluates delay propagation, turnaround disruption severity, and operational slot risks.
                </p>
              )}
            </div>

            {/* Passenger Agent */}
            <div className="p-5 rounded-xl bg-[#0B1628] border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-sky-300">
                <Users className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-semibold text-white">Passenger Agent</h3>
              </div>
              {analyzing ? (
                <div className="space-y-2 animate-pulse">
                  <div className="h-3 bg-slate-800 rounded w-2/3" />
                  <div className="h-3 bg-slate-800 rounded w-full" />
                  <div className="h-3 bg-slate-800 rounded w-3/4" />
                </div>
              ) : analysis ? (
                <div className="space-y-2 text-xs leading-relaxed">
                  <p className="text-slate-200">{analysis.passengerAgent.impactSummary}</p>
                  <ul className="list-disc list-inside text-slate-400 space-y-0.5">
                    {analysis.passengerAgent.prioritySegments.map((seg) => (
                      <li key={seg}>{seg}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Identifies affected traveler cohorts, tight connection exposure, and drafts clear passenger guidance.
                </p>
              )}
            </div>

            {/* Resolution Agent */}
            <div className="p-5 rounded-xl bg-[#0B1628] border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-cyan-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-semibold text-white">Resolution Agent</h3>
              </div>
              {analyzing ? (
                <div className="space-y-2 animate-pulse">
                  <div className="h-3 bg-slate-800 rounded w-1/2" />
                  <div className="h-3 bg-slate-800 rounded w-full" />
                  <div className="h-3 bg-slate-800 rounded w-5/6" />
                </div>
              ) : analysis ? (
                <div className="space-y-2 text-xs leading-relaxed">
                  <p className="text-slate-200">{analysis.resolutionAgent.recommendedStrategy}</p>
                  <p className="text-cyan-300/90 pt-1 border-t border-slate-800">
                    {analysis.resolutionAgent.rankedOptions.length} options ranked · Operator sign-off required
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Scores alternative routes across journey time, departure window, capacity, and estimated fare.
                </p>
              )}
            </div>
          </div>

          {/* Detailed Ranked Options & Passenger Advisory Draft */}
          {analysis && (
            <div className="p-5 rounded-xl bg-[#0B1628] border border-slate-800 space-y-5">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-white">Ranked Recovery Recommendations</h3>
                <div className="divide-y divide-slate-800">
                  {analysis.resolutionAgent.rankedOptions.map((opt, idx) => (
                    <div key={`${opt.flightNumber}-${idx}`} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-mono text-sm font-semibold text-white">
                            {idx + 1}. {opt.flightNumber}
                          </span>
                          <span className="text-xs text-slate-400">{opt.airlineName}</span>
                          <span className="text-xs text-cyan-300">· {opt.suitabilityLabel}</span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{opt.rationale}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-slate-800">
                <div>
                  <h4 className="text-xs font-medium text-slate-400 mb-2">
                    Draft Passenger Communication
                  </h4>
                  <p className="text-xs text-slate-200 leading-relaxed bg-[#081221] border border-slate-800 rounded-lg p-3.5">
                    {analysis.passengerAgent.advisoryDraft}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-medium text-slate-400 mb-2">
                    Required Operator Approval Checks
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {analysis.resolutionAgent.operatorApprovalItems.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Operator Approval Queue */}
          <div className="p-5 rounded-xl bg-[#0B1628] border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">
                Operator Approval Queue ({rebookingDrafts.length})
              </h3>
              <span className="text-xs text-slate-400">
                Local review queue for saved recovery drafts
              </span>
            </div>

            {rebookingDrafts.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                No recovery drafts waiting for approval yet. Save a draft from Alternative Flights &amp; Rebooking inside Passenger Management to review it here.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {rebookingDrafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono font-semibold text-white">
                          {draft.selectedFlightNumber}
                        </span>
                        <span className="text-slate-400">{draft.airlineName}</span>
                        <span className="font-mono text-xs text-cyan-300">
                          {draft.origin} → {draft.destination}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {draft.passengersCount} pax · Est. $
                        {(draft.estimatedFareUsd * draft.passengersCount).toLocaleString()} · Status:{' '}
                        <span
                          className={
                            draft.status.startsWith('Approved')
                              ? 'text-emerald-400'
                              : draft.status.startsWith('Hold')
                              ? 'text-rose-400'
                              : 'text-amber-300'
                          }
                        >
                          {draft.status}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDraftStatus(draft.id, 'Approved — Ready for Airline Checkout')
                        }
                        className="px-3 py-1.5 text-xs font-medium text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Approve Hold
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateDraftStatus(draft.id, 'Hold — Under Review')}
                        className="px-3 py-1.5 text-xs font-medium text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Hold
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Multi-Turn Assistant Chat */}
        <div className="rounded-xl bg-[#0B1628] border border-slate-800 flex flex-col h-[620px]">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Recovery Assistant</h3>
              <p className="text-xs text-slate-400">Ask about delays, alternatives, or airline fleets</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMessages([
                  {
                    role: 'model',
                    text: 'Conversation cleared. How can I help evaluate disrupted flights or rebooking alternatives?',
                  },
                ]);
                setChatError(null);
              }}
              className="p-1.5 text-slate-400 hover:text-white rounded-md"
              title="Reset conversation"
              aria-label="Reset conversation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-cyan-500/20 text-cyan-50 border border-cyan-400/30'
                      : 'bg-[#081221] text-slate-200 border border-slate-800'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-400 px-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                Drafting recommendation...
              </div>
            )}
            {chatError && (
              <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {chatError}
              </div>
            )}
          </div>

          <form onSubmit={handleSendChat} className="p-3 border-t border-slate-800 flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about EK 201 recovery options..."
              className="flex-1 px-3 py-2 text-xs bg-[#081221] border border-slate-700 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="p-2 text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 rounded-lg transition-colors shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

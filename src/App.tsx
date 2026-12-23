import React, { Suspense, useEffect, useState } from 'react';
import {
  Home,
  Box,
  Ticket,
  Globe2,
  Users,
  Sparkles,
  Building2,
  Plane,
  Menu,
  X,
} from 'lucide-react';
import type {
  AirlineProfile,
  ExternalMapCommand,
  FlightRecord,
  PilotLiveAircraft,
  RebookingDraft,
  RecoveryTab,
  SkyNexSection,
} from './types/aviation';
import type { PilotMapAction } from './utils/pilotQueryParser';
import { getAirlineById } from './data/aviationData';
import { OverviewView } from './components/OverviewView';
import { GlobalFlightMap } from './components/GlobalFlightMap';
import { PassengerRecoveryModule } from './components/PassengerRecoveryModule';
import { AIRecoveryCenter } from './components/AIRecoveryCenter';
import { AirportNetworkView } from './components/AirportNetworkView';
import { FlightDetailDrawer } from './components/FlightDetailDrawer';
import { AeroNexusHome } from './components/AeroNexusHome';
import { TicketIntelligenceModule } from './components/digitalTwin/TicketIntelligenceModule';
import { AeroNexusPilotAssistant } from './components/pilot/AeroNexusPilotAssistant';

// Lazy-load 3D-heavy dashboard modules so the homepage loads instantly without Three.js
const AirportDigitalTwinView = React.lazy(() =>
  import('./components/AirportDigitalTwinView').then((m) => ({
    default: m.AirportDigitalTwinView,
  })),
);
const AirlineProfileModal = React.lazy(() =>
  import('./components/AirlineProfileModal').then((m) => ({
    default: m.AirlineProfileModal,
  })),
);

const DRAFTS_STORAGE_KEY = 'skynex_rebooking_drafts_v1';

const NAV_ITEMS: Array<{
  id: SkyNexSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'airport-twin', label: 'Airport Digital Twin', icon: Box },
  { id: 'ticket-details', label: 'Ticket Details', icon: Ticket },
  { id: 'flight-map', label: 'Flight Map', icon: Globe2 },
  { id: 'passenger-management', label: 'Passenger Management', icon: Users },
  { id: 'ai-recovery', label: 'AI Recovery Center', icon: Sparkles },
  { id: 'airport-network', label: 'Airport Network', icon: Building2 },
];

export default function App() {
  // Exact 5 main sidebar navigation sections; default directly into Passenger Management
  // so Smart Passenger Recovery & Airline Explorer is immediately front and center.
  const [activeSection, setActiveSection] = useState<SkyNexSection>('passenger-management');
  const [recoveryTab, setRecoveryTab] = useState<RecoveryTab>('cancelled');
  const [searchOrigin, setSearchOrigin] = useState('');
  const [searchDestination, setSearchDestination] = useState('');
  const [disruptedContextFlight, setDisruptedContextFlight] = useState<string | null>(null);

  const [selectedAirline, setSelectedAirline] = useState<AirlineProfile | null>(null);
  const [selectedFlight, setSelectedFlight] = useState<FlightRecord | null>(null);
  const [aiTargetFlight, setAiTargetFlight] = useState<FlightRecord | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showHome, setShowHome] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !new URLSearchParams(window.location.search).has('autostart');
  });
  const [ticketOrigin, setTicketOrigin] = useState('HYD');
  const [ticketDestination, setTicketDestination] = useState('');
  const [externalMapCommand, setExternalMapCommand] = useState<ExternalMapCommand | null>(null);

  const [rebookingDrafts, setRebookingDrafts] = useState<RebookingDraft[]>(() => {
    try {
      const saved = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as RebookingDraft[];
      }
    } catch {
      // Ignore storage read issues
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(rebookingDrafts));
    } catch {
      // Ignore storage quota errors
    }
  }, [rebookingDrafts]);

  const handleOpenAirline = (airlineId: string) => {
    setSelectedFlight(null);
    setSelectedAirline(getAirlineById(airlineId));
  };

  const handleFindAlternatives = (
    origin: string,
    destination: string,
    flightNumber?: string,
  ) => {
    setSearchOrigin(origin);
    setSearchDestination(destination);
    setDisruptedContextFlight(flightNumber ?? null);
    setRecoveryTab('alternatives');
    setActiveSection('passenger-management');
    setMobileMenuOpen(false);
  };

  const handleRunAiAnalysis = (flight: FlightRecord) => {
    setAiTargetFlight(flight);
    setActiveSection('ai-recovery');
    setMobileMenuOpen(false);
  };

  const handleCreateDraft = (
    draftInput: Omit<RebookingDraft, 'id' | 'createdAt' | 'status'>,
  ) => {
    const newDraft: RebookingDraft = {
      ...draftInput,
      id: `draft-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'Pending Operator Approval',
    };
    setRebookingDrafts((prev) => [newDraft, ...prev]);
  };

  const handleUpdateDraftStatus = (id: string, status: RebookingDraft['status']) => {
    setRebookingDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status } : d)),
    );
  };

  const handleRemoveDraft = (id: string) => {
    setRebookingDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const handleOpenTicketDetails = (origin: string, destination?: string) => {
    setTicketOrigin(origin);
    setTicketDestination(destination ?? '');
    setActiveSection('ticket-details');
    setMobileMenuOpen(false);
  };

  const handlePilotMapAction = (action: PilotMapAction, liveAircraft?: PilotLiveAircraft[]) => {
    if (action.type === 'open_ticket_details') {
      handleOpenTicketDetails(action.origin ?? 'HYD', action.destination);
      return;
    }
    setActiveSection('airport-twin');
    setMobileMenuOpen(false);
    setExternalMapCommand({
      nonce: Date.now(),
      type: action.type,
      origin: action.origin,
      destination: action.destination,
      airportCode: action.airportCode,
      mapMode: action.mapMode,
      liveAircraft,
    });
  };

  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === activeSection)?.label ?? 'Passenger Management';

  if (showHome) {
    return <AeroNexusHome onEnter={() => setShowHome(false)} />;
  }

  return (
    <div className="animate-dashboard-fade min-h-screen bg-[#060D1A] text-slate-100 flex">
      {/* Desktop Sidebar (Exact 5 Navigation Sections) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#081221] border-r border-slate-800/90 sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-slate-800/80 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
            <Plane className="w-4 h-4 -rotate-45" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-white font-display">
            SkyNex
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors text-left whitespace-nowrap ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-slate-800/80 space-y-3">
          <button
            type="button"
            onClick={() => setShowHome(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 rounded-lg transition-colors whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5" />
            Home Screen
          </button>
          <p className="text-[11px] text-slate-500 leading-relaxed px-1">
            Demo operational data is clearly labeled. Bookings complete via official airlines.
          </p>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/75"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[82vw] h-full bg-[#081221] border-r border-slate-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                  <Plane className="w-4 h-4 -rotate-45" />
                </div>
                <span className="text-lg font-semibold text-white font-display">SkyNex</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-400 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                      isActive
                        ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/30'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-[#060D1A]/95 border-b border-slate-800/80 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline">SkyNex</span>
              <span className="text-slate-600 hidden sm:inline">/</span>
              <span className="font-medium text-white truncate">{currentNavLabel}</span>
              {activeSection === 'passenger-management' && (
                <>
                  <span className="text-slate-600 hidden md:inline">/</span>
                  <span className="text-cyan-300 text-xs sm:text-sm truncate hidden md:inline">
                    Smart Passenger Recovery &amp; Airline Explorer
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveSection('passenger-management');
                setRecoveryTab('alternatives');
              }}
              className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Find Alternatives
            </button>
          </div>
        </header>

        {/* Active Workspace View */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-24 sm:pt-8 sm:pb-24 max-w-[1440px] w-full mx-auto">
          {activeSection === 'airport-twin' && (
            <Suspense
              fallback={
                <div className="min-h-[380px] rounded-2xl border border-slate-800/90 bg-[#081529] flex items-center justify-center text-sm text-cyan-200">
                  Opening Airport Digital Twin...
                </div>
              }
            >
              <AirportDigitalTwinView
                onOpenAirline={handleOpenAirline}
                onFindAlternatives={handleFindAlternatives}
                onOpenTicketDetails={handleOpenTicketDetails}
                externalMapCommand={externalMapCommand}
              />
            </Suspense>
          )}

          {activeSection === 'ticket-details' && (
            <TicketIntelligenceModule
              initialOrigin={ticketOrigin}
              initialDestination={ticketDestination}
              onClose={() => setActiveSection('airport-twin')}
              onOpenAirline={handleOpenAirline}
            />
          )}

          {activeSection === 'overview' && (
            <OverviewView
              onNavigate={setActiveSection}
              onOpenAirline={handleOpenAirline}
              onSelectFlight={setSelectedFlight}
              onOpenRecoveryTab={setRecoveryTab}
            />
          )}

          {activeSection === 'flight-map' && (
            <GlobalFlightMap
              onSelectFlight={setSelectedFlight}
              onOpenAirline={handleOpenAirline}
              onFindAlternatives={handleFindAlternatives}
            />
          )}

          {activeSection === 'passenger-management' && (
            <PassengerRecoveryModule
              activeTab={recoveryTab}
              onTabChange={setRecoveryTab}
              searchOrigin={searchOrigin}
              searchDestination={searchDestination}
              disruptedContextFlight={disruptedContextFlight}
              onUpdateSearch={(origin, dest, flightNo) => {
                setSearchOrigin(origin);
                setSearchDestination(dest);
                setDisruptedContextFlight(flightNo ?? null);
              }}
              onOpenAirline={handleOpenAirline}
              onSelectFlight={setSelectedFlight}
              onRunAiAnalysis={handleRunAiAnalysis}
              rebookingDrafts={rebookingDrafts}
              onCreateDraft={handleCreateDraft}
              onRemoveDraft={handleRemoveDraft}
            />
          )}

          {activeSection === 'ai-recovery' && (
            <AIRecoveryCenter
              initialFlight={aiTargetFlight}
              onOpenAirline={handleOpenAirline}
              onFindAlternatives={handleFindAlternatives}
              rebookingDrafts={rebookingDrafts}
              onUpdateDraftStatus={handleUpdateDraftStatus}
            />
          )}

          {activeSection === 'airport-network' && (
            <AirportNetworkView
              onFindRoutesFromHub={(origin) => {
                setSearchOrigin(origin);
                setSearchDestination('');
                setDisruptedContextFlight(null);
                setRecoveryTab('alternatives');
                setActiveSection('passenger-management');
              }}
            />
          )}
        </main>
      </div>

      {/* Global Interactive Airline Profile Modal (360° 3D Aircraft Viewer + Info + Ops) */}
      {selectedAirline && (
        <Suspense fallback={null}>
          <AirlineProfileModal
            airline={selectedAirline}
            onClose={() => setSelectedAirline(null)}
            onSelectFlight={(flight) => {
              setSelectedAirline(null);
              setSelectedFlight(flight);
            }}
            onFindAlternatives={handleFindAlternatives}
          />
        </Suspense>
      )}

      {/* Global Flight Detail Slide-Over Drawer */}
      <FlightDetailDrawer
        flight={selectedFlight}
        onClose={() => setSelectedFlight(null)}
        onOpenAirline={handleOpenAirline}
        onFindAlternatives={handleFindAlternatives}
        onRunAiAnalysis={handleRunAiAnalysis}
      />

      {/* Permanently Available Floating Animated Anime Pilot Assistant */}
      <AeroNexusPilotAssistant
        onExecuteMapAction={handlePilotMapAction}
        onOpenAirline={handleOpenAirline}
        onOpenTicketDetails={handleOpenTicketDetails}
      />
    </div>
  );
}

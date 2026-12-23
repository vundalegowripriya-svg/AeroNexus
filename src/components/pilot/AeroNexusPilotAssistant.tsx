import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Send,
  Settings2,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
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
import type {
  PilotConversationContext,
  PilotExpression,
  PilotMapAction,
} from '../../utils/pilotQueryParser';
import { AnimePilotAvatar } from './AnimePilotAvatar';
import { PilotDataCards } from './PilotDataCards';
import { MarkdownMessage } from '../ai/MarkdownMessage';

const PILOT_STORAGE_KEY = 'aeronexus_pilot_chat_v1';

interface PilotChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: string;
  expression?: PilotExpression;
  flights?: PilotFlightCard[];
  weatherCards?: PilotWeatherCard[];
  airportCard?: PilotAirportCard | null;
  airlineCard?: PilotAirlineCard | null;
  liveAircraft?: PilotLiveAircraftPayload | null;
  historicalNotice?: PilotHistoricalNotice | null;
  mapAction?: PilotMapAction;
  suggestions?: string[];
  error?: boolean;
}

interface StoredPilotState {
  messages: PilotChatMessage[];
  context: PilotConversationContext;
}

interface SpeechRecognitionResultLike {
  results: ArrayLike<{ 0: { transcript: string } }>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionResultLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const LANGUAGE_OPTIONS = [
  { code: 'auto', label: 'Auto-Detect', speechLang: 'en-IN' },
  { code: 'English', label: 'English', speechLang: 'en-US' },
  { code: 'Telugu', label: 'Telugu', speechLang: 'te-IN' },
  { code: 'Hindi', label: 'Hindi', speechLang: 'hi-IN' },
  { code: 'Tamil', label: 'Tamil', speechLang: 'ta-IN' },
  { code: 'Kannada', label: 'Kannada', speechLang: 'kn-IN' },
  { code: 'Spanish', label: 'Spanish', speechLang: 'es-ES' },
  { code: 'French', label: 'French', speechLang: 'fr-FR' },
  { code: 'German', label: 'German', speechLang: 'de-DE' },
  { code: 'Japanese', label: 'Japanese', speechLang: 'ja-JP' },
];

const STARTER_PROMPTS = [
  'Flights from Tirupati to Hyderabad',
  'Weather at Hyderabad Airport',
  'Aircraft flying over Hyderabad',
  'Tell me about Emirates',
  'Last 3 months TIR to HYD',
];

function stripMarkdownForSpeech(input: string): string {
  return input
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#+\s+/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[|•*_~`>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadStoredPilotState(): StoredPilotState {
  try {
    const raw = window.localStorage.getItem(PILOT_STORAGE_KEY);
    if (!raw) return { messages: [], context: {} };
    const parsed = JSON.parse(raw) as Partial<StoredPilotState>;
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages.slice(-40) : [],
      context: parsed.context && typeof parsed.context === 'object' ? parsed.context : {},
    };
  } catch {
    return { messages: [], context: {} };
  }
}

interface AeroNexusPilotAssistantProps {
  onExecuteMapAction: (action: PilotMapAction, liveAircraft?: PilotLiveAircraft[]) => void;
  onOpenAirline: (airlineId: string) => void;
  onOpenTicketDetails: (origin: string, destination?: string) => void;
}

export const AeroNexusPilotAssistant: React.FC<AeroNexusPilotAssistantProps> = ({
  onExecuteMapAction,
  onOpenAirline,
  onOpenTicketDetails,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [autoSyncMap, setAutoSyncMap] = useState(true);

  const [messages, setMessages] = useState<PilotChatMessage[]>(() => loadStoredPilotState().messages);
  const [context, setContext] = useState<PilotConversationContext>(() => loadStoredPilotState().context);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [language, setLanguage] = useState('auto');
  const [speechRate, setSpeechRate] = useState(1.0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [expression, setExpression] = useState<PilotExpression>('neutral');

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Persist conversation + route carry-over context
  useEffect(() => {
    try {
      window.localStorage.setItem(
        PILOT_STORAGE_KEY,
        JSON.stringify({ messages: messages.slice(-40), context }),
      );
    } catch {
      // Ignore quota issues
    }
  }, [messages, context]);

  // Auto-scroll on new content
  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, isOpen]);

  // Focus input when opening panel
  useEffect(() => {
    if (isOpen) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 140);
      return () => window.clearTimeout(t);
    }
  }, [isOpen]);

  // Load browser TTS voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (list.length > 0 && !selectedVoiceURI) {
        const preferred = list.find((v) => /en-IN|en-US|en-GB/i.test(v.lang)) ?? list[0];
        setSelectedVoiceURI(preferred.voiceURI);
      }
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
      window.speechSynthesis.cancel();
    };
  }, [selectedVoiceURI]);

  // Keyboard ESC closes panel cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    (rawText: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const cleaned = stripMarkdownForSpeech(rawText).slice(0, 900);
      if (!cleaned) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(cleaned);
      const voice = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (voice) utter.voice = voice;
      utter.rate = speechRate;
      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utter);
    },
    [voices, selectedVoiceURI, speechRate],
  );

  const toggleVoiceInput = useCallback(() => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: 'model',
          text: 'Voice input is not supported in this browser, Captain. Please type your message below.',
          createdAt: new Date().toISOString(),
          expression: 'surprised',
        },
      ]);
      return;
    }
    const rec = new SpeechRec();
    const langOpt = LANGUAGE_OPTIONS.find((l) => l.code === language);
    rec.lang = langOpt?.speechLang ?? 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript?.trim() ?? '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  }, [isListening, language]);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const sendMessage = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? input).trim();
      if (!text || isStreaming) return;

      stopSpeaking();
      setInput('');
      setIsOpen(true);

      const userMsg: PilotChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        createdAt: new Date().toISOString(),
      };
      const assistantId = `m-${Date.now() + 1}`;
      const placeholderMsg: PilotChatMessage = {
        id: assistantId,
        role: 'model',
        text: '',
        createdAt: new Date().toISOString(),
        expression: 'thinking',
      };

      const historyPayload = [...messages, userMsg]
        .slice(-12)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg, placeholderMsg]);
      setExpression('thinking');
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      let accumulatedText = '';
      let finalExpression: PilotExpression = 'happy';
      let capturedMapAction: PilotMapAction | undefined;
      let capturedLiveAircraft: PilotLiveAircraft[] | undefined;

      const patchAssistant = (patch: Partial<PilotChatMessage>) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, ...patch } : m)),
        );
      };

      try {
        const res = await fetch('/api/aeronexus-ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyPayload,
            language,
            pilotMode: true,
            context,
            plugins: { digitalTwin: true, tickets: true, weather: true, airlines: true },
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let errMsg = 'Unable to reach AeroNexus Pilot right now.';
          try {
            const j = (await res.json()) as { error?: string };
            if (j.error) errMsg = j.error;
          } catch {
            // Keep default
          }
          setExpression('warning');
          patchAssistant({ text: errMsg, expression: 'warning', error: true });
          setIsStreaming(false);
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          throw new Error('Streaming response unavailable.');
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() ?? '';

          for (const block of blocks) {
            const lines = block.split('\n');
            let eventName = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;

            let payload: Record<string, unknown>;
            try {
              payload = JSON.parse(dataStr) as Record<string, unknown>;
            } catch {
              continue;
            }

            if (eventName === 'pilot_meta') {
              if (payload.updatedContext && typeof payload.updatedContext === 'object') {
                setContext(payload.updatedContext as PilotConversationContext);
              }
              if (typeof payload.expression === 'string') {
                finalExpression = payload.expression as PilotExpression;
                setExpression(finalExpression);
              }
              if (payload.mapAction && typeof payload.mapAction === 'object') {
                capturedMapAction = payload.mapAction as PilotMapAction;
              }
              patchAssistant({
                expression: finalExpression,
                mapAction: capturedMapAction,
                suggestions: Array.isArray(payload.suggestions)
                  ? (payload.suggestions as string[])
                  : undefined,
              });
            } else if (eventName === 'weather_cards') {
              patchAssistant({ weatherCards: payload.cards as PilotWeatherCard[] });
            } else if (eventName === 'flights') {
              patchAssistant({ flights: payload.flights as PilotFlightCard[] });
            } else if (eventName === 'airport_card') {
              patchAssistant({ airportCard: payload.airport as PilotAirportCard });
            } else if (eventName === 'airline_card') {
              patchAssistant({ airlineCard: payload.airline as PilotAirlineCard });
            } else if (eventName === 'live_aircraft') {
              const acPayload = payload as unknown as PilotLiveAircraftPayload;
              capturedLiveAircraft = acPayload.aircraft;
              patchAssistant({ liveAircraft: acPayload });
            } else if (eventName === 'historical_notice') {
              patchAssistant({ historicalNotice: payload as unknown as PilotHistoricalNotice });
            } else if (eventName === 'delta' && typeof payload.text === 'string') {
              accumulatedText += payload.text;
              patchAssistant({ text: accumulatedText });
            } else if (eventName === 'error' && typeof payload.error === 'string') {
              setExpression('warning');
              patchAssistant({
                text: accumulatedText || payload.error,
                expression: 'warning',
                error: !accumulatedText,
              });
            }
          }
        }

        // Auto-sync route or live aircraft focus onto the existing AeroNexus Leaflet map
        if (autoSyncMap && capturedMapAction) {
          if (
            capturedMapAction.type === 'show_route' ||
            capturedMapAction.type === 'focus_region'
          ) {
            onExecuteMapAction(capturedMapAction, capturedLiveAircraft);
          }
        }

        if (accumulatedText && autoSpeak) {
          speakText(accumulatedText);
        }
        setExpression(finalExpression);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          if (!accumulatedText) {
            patchAssistant({ text: 'Response paused, Captain.', expression: 'neutral' });
          }
        } else {
          setExpression('warning');
          patchAssistant({
            text:
              accumulatedText ||
              'Sorry Captain, I hit a brief turbulence error connecting to the aviation service. Please try again.',
            expression: 'warning',
            error: true,
          });
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [
      input,
      isStreaming,
      messages,
      language,
      context,
      autoSpeak,
      autoSyncMap,
      onExecuteMapAction,
      speakText,
      stopSpeaking,
    ],
  );

  const handleClearChat = () => {
    stopStreaming();
    stopSpeaking();
    setMessages([]);
    setContext({});
    setExpression('neutral');
    try {
      window.localStorage.removeItem(PILOT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const statusText = isListening
    ? 'Listening...'
    : isStreaming
    ? 'Thinking...'
    : isSpeaking
    ? 'Speaking...'
    : context.lastOrigin && context.lastDestination
    ? `Route ${context.lastOrigin} → ${context.lastDestination}`
    : 'Ready for briefing';

  return (
    <>
      {/* Permanently Mounted Floating Anime Pilot Launcher */}
      {!isOpen && (
        <div
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Hover / Focus Greeting Bubble */}
          {isHovered && (
            <div
              role="tooltip"
              className="animate-pilot-greeting max-w-[230px] rounded-2xl rounded-br-sm border border-cyan-300/45 bg-[#07152b]/95 backdrop-blur-md px-3.5 py-2 text-xs font-medium text-cyan-50 shadow-[0_10px_30px_rgba(0,0,0,0.55)]"
            >
              Hello Captain! Need help with your journey? ✈️
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            onFocus={() => setIsHovered(true)}
            onBlur={() => setIsHovered(false)}
            aria-label="Open AeroNexus Pilot Assistant"
            data-testid="pilot-launcher"
            className="group relative flex flex-col items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-full"
          >
            <AnimePilotAvatar
              expression={isHovered ? 'happy' : expression}
              size="launcher"
              isSpeaking={isSpeaking}
              isThinking={isStreaming}
              showWaveBadge
            />
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-[#07152b]/95 border border-cyan-400/45 text-[10px] font-bold tracking-wider uppercase text-cyan-100 shadow-lg whitespace-nowrap">
              AeroNexus Pilot
            </span>
          </button>
        </div>
      )}

      {/* Floating Glassmorphic Chat Panel */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="AERONEXUS PILOT Assistant"
          data-testid="pilot-chat-panel"
          className={`animate-pilot-panel fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 flex flex-col rounded-2xl border border-cyan-400/35 bg-[#061124]/95 backdrop-blur-xl shadow-[0_24px_70px_rgba(0,0,0,0.72)] overflow-hidden transition-[width] duration-200 ${
            isExpanded
              ? 'w-[calc(100vw-1.5rem)] sm:w-[540px] h-[min(740px,calc(100dvh-2.25rem))]'
              : 'w-[calc(100vw-1.5rem)] sm:w-[410px] h-[min(620px,calc(100dvh-2.25rem))]'
          }`}
        >
          {/* Header with Animated Pilot Character */}
          <header className="relative px-4 py-3 border-b border-slate-700/80 bg-gradient-to-r from-[#081934] via-[#0a2142] to-[#081934] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <AnimePilotAvatar
                expression={expression}
                size="md"
                isSpeaking={isSpeaking}
                isThinking={isStreaming}
              />
              <div className="min-w-0">
                <h2 className="text-sm font-bold tracking-wider text-white font-display truncate">
                  AERONEXUS PILOT
                </h2>
                <div className="flex items-center gap-1.5 text-[11px] text-cyan-200/90 truncate">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isStreaming
                        ? 'bg-indigo-300 animate-pulse'
                        : isListening
                        ? 'bg-rose-400 animate-pulse'
                        : isSpeaking
                        ? 'bg-cyan-300 animate-pulse'
                        : 'bg-emerald-400'
                    }`}
                  />
                  <span className="truncate">{statusText}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
                aria-label={autoSpeak ? 'Mute automatic pilot voice' : 'Enable automatic pilot voice'}
                title={autoSpeak ? 'Voice On' : 'Voice Off'}
                className={`p-1.5 rounded-lg transition-colors ${
                  autoSpeak
                    ? 'text-cyan-200 bg-cyan-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setShowSettings((s) => !s)}
                aria-label="Toggle voice and map sync settings"
                title="Voice & Language Settings"
                className={`p-1.5 rounded-lg transition-colors ${
                  showSettings
                    ? 'text-cyan-200 bg-cyan-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <Settings2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                aria-label={isExpanded ? 'Compact panel size' : 'Expand panel size'}
                title={isExpanded ? 'Compact' : 'Expand'}
                className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  aria-label="Clear conversation"
                  title="Clear chat"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AeroNexus Pilot panel"
                data-testid="pilot-close-btn"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Compact Settings Drawer */}
          {showSettings && (
            <div className="px-4 py-3 border-b border-slate-800 bg-[#050d1c] text-xs space-y-2.5 shrink-0">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 block">Language</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full bg-[#091830] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 block">Speech Rate ({speechRate.toFixed(1)}×)</span>
                  <input
                    type="range"
                    min={0.8}
                    max={1.3}
                    step={0.1}
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="w-full accent-cyan-400 mt-1.5"
                  />
                </label>
              </div>
              {voices.length > 0 && (
                <label className="space-y-1 block">
                  <span className="text-[11px] text-slate-400 block">Pilot Voice</span>
                  <select
                    value={selectedVoiceURI}
                    onChange={(e) => setSelectedVoiceURI(e.target.value)}
                    className="w-full bg-[#091830] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    {voices.slice(0, 20).map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300 pt-0.5 cursor-pointer">
                <span className="flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-cyan-400" />
                  Auto-sync routes &amp; airspace to existing map
                </span>
                <input
                  type="checkbox"
                  checked={autoSyncMap}
                  onChange={(e) => setAutoSyncMap(e.target.checked)}
                  className="accent-cyan-400 w-3.5 h-3.5"
                />
              </label>
            </div>
          )}

          {/* Scrollable Message History */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {/* Welcome Card */}
            {messages.length === 0 && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-cyan-400/25 bg-gradient-to-br from-[#0a1d3a]/90 to-[#071429]/90 p-4 space-y-2">
                  <p className="text-sm font-semibold text-white">
                    Welcome aboard, Captain! ✈️
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    I&apos;m <strong className="text-cyan-200">AeroNexus Pilot</strong>. Ask me
                    about flights between any two cities, airlines &amp; fleets, dual-airport live
                    weather, airport terminals &amp; runways, live aircraft over a region, or
                    historical route lookups — I can zoom the map right along with you.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                    Quick Flight Briefings
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-700/80 bg-[#081730] hover:bg-cyan-500/15 hover:border-cyan-400/45 text-[11px] font-medium text-slate-200 hover:text-cyan-100 transition-colors text-left"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-cyan-500/20 border border-cyan-400/35 text-cyan-50 rounded-br-sm'
                      : msg.error
                      ? 'bg-rose-500/12 border border-rose-400/35 text-rose-100 rounded-bl-sm'
                      : 'bg-[#091830]/95 border border-slate-700/80 text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  ) : msg.text ? (
                    <MarkdownMessage content={msg.text} isDark />
                  ) : isStreaming && msg.id === messages[messages.length - 1]?.id ? (
                    <div className="flex items-center gap-2 text-xs text-cyan-200/80 py-0.5">
                      <span className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-bounce [animation-delay:-0.2s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-bounce [animation-delay:-0.1s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-bounce" />
                      </span>
                      <span>Checking aviation data...</span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-300">
                      Here are the aviation briefings ready for you below, Captain.
                    </p>
                  )}

                  {msg.role === 'model' && (
                    <PilotDataCards
                      flights={msg.flights}
                      weatherCards={msg.weatherCards}
                      airportCard={msg.airportCard}
                      airlineCard={msg.airlineCard}
                      liveAircraft={msg.liveAircraft}
                      historicalNotice={msg.historicalNotice}
                      mapAction={msg.mapAction}
                      onExecuteMapAction={onExecuteMapAction}
                      onOpenAirline={onOpenAirline}
                      onOpenTicketDetails={onOpenTicketDetails}
                    />
                  )}

                  {msg.role === 'model' && msg.text && !msg.error && (
                    <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => speakText(msg.text)}
                        className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-cyan-300 transition-colors"
                      >
                        <Volume2 className="w-3 h-3" />
                        Listen
                      </button>
                    </div>
                  )}
                </div>

                {/* Contextual follow-up chips on last model reply */}
                {msg.role === 'model' &&
                  msg.suggestions &&
                  msg.suggestions.length > 0 &&
                  msg.id === messages[messages.length - 1]?.id &&
                  !isStreaming && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                      {msg.suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => sendMessage(s)}
                          className="px-2.5 py-1 rounded-lg border border-cyan-500/30 bg-cyan-500/8 hover:bg-cyan-500/20 text-[11px] text-cyan-200 transition-colors"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}
            <div ref={scrollEndRef} />
          </div>

          {/* Composer Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="px-3 py-3 border-t border-slate-800 bg-[#050d1c] flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              title={isListening ? 'Stop listening' : 'Voice input'}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                isListening
                  ? 'bg-rose-500/25 border-rose-400/60 text-rose-200 animate-pulse'
                  : 'bg-[#091830] border-slate-700 text-slate-300 hover:text-cyan-200 hover:border-cyan-400/50'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about flights, weather, airports..."
              aria-label="Message AeroNexus Pilot"
              data-testid="pilot-input"
              className="flex-1 min-w-0 bg-[#091830] border border-slate-700/90 rounded-xl px-3 py-2 text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={stopStreaming}
                aria-label="Stop response"
                className="w-9 h-9 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 flex items-center justify-center transition-colors shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                data-testid="pilot-send-btn"
                className="w-9 h-9 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 flex items-center justify-center transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </form>
        </section>
      )}
    </>
  );
};

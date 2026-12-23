import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  CloudSun,
  Copy,
  ExternalLink,
  FileSearch,
  FileText,
  Globe,
  ImagePlus,
  Languages,
  Menu,
  Mic,
  MicOff,
  Moon,
  Paperclip,
  Plus,
  Puzzle,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Brain,
  MessageSquarePlus,
  MessageSquare,
} from 'lucide-react';
import { AeroNexusAiLogo } from './ai/AeroNexusAiLogo';
import { MarkdownMessage } from './ai/MarkdownMessage';

// ---- Types ----
interface RagSourceItem {
  id: string;
  title: string;
  category: string;
  score: number;
  excerpt: string;
}

interface CitationItem {
  url: string;
  title?: string;
}

interface ToolBadgeItem {
  type: string;
  label: string;
  detail: string;
}

interface MessageAttachmentMeta {
  name: string;
  mimeType: string;
  isImage: boolean;
  thumbnailUrl?: string;
}

interface ChatMessageItem {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: string;
  attachments?: MessageAttachmentMeta[];
  ragSources?: RagSourceItem[];
  citations?: CitationItem[];
  tools?: ToolBadgeItem[];
  error?: string;
  webSearchUsed?: boolean;
  thinkDeeperUsed?: boolean;
}

interface ConversationThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessageItem[];
}

interface PendingAttachment {
  id: string;
  name: string;
  mimeType: string;
  isImage: boolean;
  base64?: string;
  textContent?: string;
  previewUrl?: string;
  sizeLabel: string;
}

interface PluginState {
  digitalTwin: boolean;
  tickets: boolean;
  weather: boolean;
  airlines: boolean;
}

interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  speechCode: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
  resultIndex: number;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const STORAGE_THREADS_KEY = 'aeronexus_ai_threads_v1';
const STORAGE_THEME_KEY = 'aeronexus_ai_theme_v1';
const STORAGE_PLUGINS_KEY = 'aeronexus_ai_plugins_v1';
const STORAGE_LANG_KEY = 'aeronexus_ai_lang_v1';

const QUICK_PROMPTS = [
  'What is AeroNexus?',
  'Explain Airport Digital Twin.',
  'How does AI Flight Delay Prediction work?',
  'Explain Aircraft Engines.',
  'Explore Aerospace Engineering.',
  'Tell me about ISRO missions.',
  'How does airport navigation work?',
];

const LANGUAGES: LanguageOption[] = [
  { code: 'auto', label: 'Auto Detect', nativeLabel: 'Auto', speechCode: 'en-US' },
  { code: 'English', label: 'English', nativeLabel: 'English', speechCode: 'en-US' },
  { code: 'Telugu', label: 'Telugu', nativeLabel: 'తెలుగు', speechCode: 'te-IN' },
  { code: 'Hindi', label: 'Hindi', nativeLabel: 'हिन्दी', speechCode: 'hi-IN' },
  { code: 'Tamil', label: 'Tamil', nativeLabel: 'தமிழ்', speechCode: 'ta-IN' },
  { code: 'Kannada', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechCode: 'kn-IN' },
  { code: 'Malayalam', label: 'Malayalam', nativeLabel: 'മലയാളം', speechCode: 'ml-IN' },
  { code: 'Spanish', label: 'Spanish', nativeLabel: 'Español', speechCode: 'es-ES' },
  { code: 'French', label: 'French', nativeLabel: 'Français', speechCode: 'fr-FR' },
  { code: 'German', label: 'German', nativeLabel: 'Deutsch', speechCode: 'de-DE' },
  { code: 'Arabic', label: 'Arabic', nativeLabel: 'العربية', speechCode: 'ar-SA' },
  { code: 'Japanese', label: 'Japanese', nativeLabel: '日本語', speechCode: 'ja-JP' },
  { code: 'Chinese', label: 'Chinese', nativeLabel: '中文', speechCode: 'zh-CN' },
];

const PLUGIN_DEFS: Array<{
  key: keyof PluginState;
  name: string;
  description: string;
}> = [
  {
    key: 'digitalTwin',
    name: 'Airport Digital Twin',
    description: 'World & India maps, terminals & 3D airport docs',
  },
  {
    key: 'tickets',
    name: 'Flight Ticket Intelligence',
    description: 'Dynamic fares, calendars & cabin class guidance',
  },
  {
    key: 'weather',
    name: 'Weather Tool (Open-Meteo)',
    description: 'Fetches live airport weather when a city/IATA is asked',
  },
  {
    key: 'airlines',
    name: 'Airlines & Hubs Knowledge',
    description: 'Global airline fleets, alliances & 3D liveries context',
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' code diagram omitted. ')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/[#*_>`~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function relativeTimeLabel(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

function createEmptyThread(): ConversationThread {
  return {
    id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Chat',
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to preview image.'));
    reader.readAsDataURL(file);
  });
}

function fileToText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read document text.'));
    reader.readAsText(file);
  });
}

function persistThreadsSafely(threads: ConversationThread[]): void {
  try {
    // Strip heavy inline data URLs from stored history to stay safely under localStorage quota
    const lean = threads.slice(0, 40).map((t) => ({
      ...t,
      messages: t.messages.map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          isImage: a.isImage,
        })),
      })),
    }));
    window.localStorage.setItem(STORAGE_THREADS_KEY, JSON.stringify(lean));
  } catch {
    // Ignore storage quota errors
  }
}

export const AeroNexusAIChat: React.FC = () => {
  // Theme (Dark default, matches SkyNex, with crisp Light theme toggle)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });
  const isDark = theme === 'dark';

  // Conversation history
  const [threads, setThreads] = useState<ConversationThread[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_THREADS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as ConversationThread[];
        }
      }
    } catch {
      // ignore
    }
    return [createEmptyThread()];
  });
  const [activeThreadId, setActiveThreadId] = useState<string>(() => threads[0]?.id ?? '');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Composer & Modes
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [pluginsSubmenuOpen, setPluginsSubmenuOpen] = useState(false);
  const [webSearch, setWebSearch] = useState(false);
  const [thinkDeeper, setThinkDeeper] = useState(false);
  const [imageMode, setImageMode] = useState(false);
  const [documentMode, setDocumentMode] = useState(false);
  const [plugins, setPlugins] = useState<PluginState>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_PLUGINS_KEY);
      if (saved) return { digitalTwin: true, tickets: true, weather: true, airlines: true, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return { digitalTwin: true, tickets: true, weather: true, airlines: true };
  });

  // Multilingual & Voice
  const [language, setLanguage] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_LANG_KEY) || 'auto';
    } catch {
      return 'auto';
    }
  });
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [voiceAutoSpeak, setVoiceAutoSpeak] = useState<boolean>(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  // Camera modal
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  // Streaming & UI state
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedRagIds, setExpandedRagIds] = useState<Record<string, boolean>>({});
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const plusMenuRef = useRef<HTMLDivElement | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const voiceMenuRef = useRef<HTMLDivElement | null>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId],
  );

  const activeLangOption = useMemo(
    () => LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0],
    [language],
  );

  const activePluginCount = useMemo(
    () => Object.values(plugins).filter(Boolean).length,
    [plugins],
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => {
      if (t.title.toLowerCase().includes(q)) return true;
      return t.messages.some((m) => m.text.toLowerCase().includes(q));
    });
  }, [threads, searchQuery]);

  // Persistence effects
  useEffect(() => {
    persistThreadsSafely(threads);
  }, [threads]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PLUGINS_KEY, JSON.stringify(plugins));
    } catch {
      // ignore
    }
  }, [plugins]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_LANG_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  // Populate real browser TTS voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (list.length > 0 && !selectedVoiceUri) {
        const preferred =
          list.find((v) => /google|natural|samantha|aria|zira|david/i.test(v.name) && v.lang.startsWith('en')) ||
          list.find((v) => v.lang.startsWith('en')) ||
          list[0];
        if (preferred) setSelectedVoiceUri(preferred.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [selectedVoiceUri]);

  // Close popovers on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (plusMenuOpen && plusMenuRef.current && !plusMenuRef.current.contains(target)) {
        setPlusMenuOpen(false);
        setPluginsSubmenuOpen(false);
      }
      if (langMenuOpen && langMenuRef.current && !langMenuRef.current.contains(target)) {
        setLangMenuOpen(false);
      }
      if (voiceMenuOpen && voiceMenuRef.current && !voiceMenuRef.current.contains(target)) {
        setVoiceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [plusMenuOpen, langMenuOpen, voiceMenuOpen]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [input]);

  // Scroll to bottom when new message or streaming text arrives
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 180;
    if (nearBottom || isStreaming) {
      messagesEndRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
    }
  }, [activeThread?.messages, isStreaming]);

  // Cleanup camera and speech on unmount
  const stopCameraStream = useCallback(() => {
    if (cameraStreamRef.current) {
      for (const track of cameraStreamRef.current.getTracks()) {
        track.stop();
      }
      cameraStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
      abortControllerRef.current?.abort();
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopCameraStream]);

  // Auto-dismiss transient voice notice
  useEffect(() => {
    if (!voiceNotice) return;
    const timer = setTimeout(() => setVoiceNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [voiceNotice]);

  // ---- TTS Speak Helper ----
  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, []);

  const speakText = useCallback(
    (text: string, messageId?: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceNotice('Text-to-speech is not supported in this browser.');
        return;
      }
      window.speechSynthesis.cancel();
      if (messageId && speakingMessageId === messageId) {
        setSpeakingMessageId(null);
        return;
      }
      const clean = stripMarkdownForSpeech(text);
      if (!clean) return;
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = speechRate;
      const chosen = voices.find((v) => v.voiceURI === selectedVoiceUri);
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      } else if (language !== 'auto') {
        utterance.lang = activeLangOption.speechCode;
      }
      utterance.onend = () => setSpeakingMessageId(null);
      utterance.onerror = () => setSpeakingMessageId(null);
      setSpeakingMessageId(messageId ?? 'preview');
      window.speechSynthesis.speak(utterance);
    },
    [voices, selectedVoiceUri, speechRate, language, activeLangOption, speakingMessageId],
  );

  // ---- Voice Input (Speech-to-Text) ----
  const toggleVoiceInput = useCallback(() => {
    setPlusMenuOpen(false);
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
      setVoiceNotice('Speech recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = language === 'auto' ? 'en-US' : activeLangOption.speechCode;
      recognition.continuous = false;
      recognition.interimResults = true;
      const baseText = input.trim();

      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? '';
          if (result.isFinal) finalText += transcript;
          else interimText += transcript;
        }
        const combined = [baseText, (finalText + interimText).trim()].filter(Boolean).join(' ');
        setInput(combined);
      };

      recognition.onerror = (ev) => {
        setIsListening(false);
        if (ev.error === 'not-allowed') {
          setVoiceNotice('Microphone permission denied. Please allow mic access in your browser.');
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setVoiceNotice(`Voice input error: ${ev.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNotice('Unable to start microphone input.');
    }
  }, [isListening, language, activeLangOption, input]);

  // ---- File & Photo Attachments ----
  const handlePhotosSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: PendingAttachment[] = [];
    for (const file of Array.from(fileList).slice(0, 4)) {
      if (!file.type.startsWith('image/')) continue;
      if (file.size > 6 * 1024 * 1024) {
        setVoiceNotice(`${file.name} exceeds 6 MB limit.`);
        continue;
      }
      const [base64, previewUrl] = await Promise.all([fileToBase64(file), fileToDataUrl(file)]);
      added.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType: file.type,
        isImage: true,
        base64,
        previewUrl,
        sizeLabel: formatBytes(file.size),
      });
    }
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 6));
      setImageMode(true);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: PendingAttachment[] = [];
    for (const file of Array.from(fileList).slice(0, 4)) {
      if (file.size > 8 * 1024 * 1024) {
        setVoiceNotice(`${file.name} exceeds 8 MB limit.`);
        continue;
      }
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const base64 = await fileToBase64(file);
        added.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: 'application/pdf',
          isImage: false,
          base64,
          sizeLabel: formatBytes(file.size),
        });
      } else if (file.type.startsWith('image/')) {
        const [base64, previewUrl] = await Promise.all([fileToBase64(file), fileToDataUrl(file)]);
        added.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type,
          isImage: true,
          base64,
          previewUrl,
          sizeLabel: formatBytes(file.size),
        });
      } else {
        const textContent = await fileToText(file);
        added.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'text/plain',
          isImage: false,
          textContent,
          sizeLabel: formatBytes(file.size),
        });
      }
    }
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 6));
      setDocumentMode(true);
    }
  };

  // ---- Camera Capture Modal ----
  const openCameraModal = async () => {
    setPlusMenuOpen(false);
    setCameraOpen(true);
    setCameraError(null);
    setCapturedDataUrl(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera access is not available in this browser. Use the upload button below to take or choose a photo.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      setCameraError('Camera access was blocked or no camera device was found. You can still upload a photo below.');
    }
  };

  const closeCameraModal = () => {
    stopCameraStream();
    setCameraOpen(false);
    setCapturedDataUrl(null);
    setCameraError(null);
  };

  const snapCameraPhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCapturedDataUrl(canvas.toDataURL('image/jpeg', 0.88));
  };

  const attachCapturedPhoto = () => {
    if (!capturedDataUrl) return;
    const commaIdx = capturedDataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? capturedDataUrl.slice(commaIdx + 1) : capturedDataUrl;
    setAttachments((prev) =>
      [
        ...prev,
        {
          id: `cam-${Date.now()}`,
          name: `camera-capture-${new Date().toTimeString().slice(0, 8).replace(/:/g, '-')}.jpg`,
          mimeType: 'image/jpeg',
          isImage: true,
          base64,
          previewUrl: capturedDataUrl,
          sizeLabel: 'Captured photo',
        },
      ].slice(0, 6),
    );
    setImageMode(true);
    closeCameraModal();
  };

  // ---- Conversation CRUD ----
  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    stopSpeaking();
    const fresh = createEmptyThread();
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setInput('');
    setAttachments([]);
    setMobileHistoryOpen(false);
  };

  const handleDeleteThread = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptyThread();
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThreadId === id) {
        setActiveThreadId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleClearCurrentConversation = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    stopSpeaking();
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, title: 'New Chat', updatedAt: new Date().toISOString(), messages: [] }
          : t,
      ),
    );
    setAttachments([]);
  };

  // ---- Streaming Chat Request ----
  const sendMessage = useCallback(
    async (
      promptText: string,
      opts?: { overrideHistory?: ChatMessageItem[]; resendAttachments?: PendingAttachment[] },
    ) => {
      const trimmed = promptText.trim();
      const filesToSend = opts?.resendAttachments ?? attachments;
      if (!trimmed && filesToSend.length === 0) return;
      if (isStreaming || !activeThread) return;

      stopSpeaking();
      const threadId = activeThread.id;
      const nowIso = new Date().toISOString();

      const baseHistory = opts?.overrideHistory ?? activeThread.messages;

      const userMessage: ChatMessageItem = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        text: trimmed || 'Please analyze the attached file(s).',
        createdAt: nowIso,
        attachments:
          filesToSend.length > 0
            ? filesToSend.map((a) => ({
                name: a.name,
                mimeType: a.mimeType,
                isImage: a.isImage,
                thumbnailUrl: a.previewUrl,
              }))
            : undefined,
      };

      const aiMessageId = `msg-a-${Date.now() + 1}`;
      const placeholderAiMessage: ChatMessageItem = {
        id: aiMessageId,
        role: 'model',
        text: '',
        createdAt: nowIso,
        webSearchUsed: webSearch,
        thinkDeeperUsed: thinkDeeper,
      };

      const newTitle =
        baseHistory.length === 0
          ? (trimmed || filesToSend[0]?.name || 'New Chat').slice(0, 44)
          : activeThread.title;

      const conversationForApi = [...baseHistory, userMessage].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                title: newTitle,
                updatedAt: nowIso,
                messages: [...baseHistory, userMessage, placeholderAiMessage],
              }
            : t,
        ),
      );

      if (!opts?.overrideHistory) {
        setInput('');
        setAttachments([]);
      }
      setPlusMenuOpen(false);
      setIsStreaming(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      let fullReply = '';

      try {
        const res = await fetch('/api/aeronexus-ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            messages: conversationForApi,
            attachments: filesToSend.map((a) => ({
              name: a.name,
              mimeType: a.mimeType,
              base64: a.base64,
              textContent: a.textContent,
            })),
            webSearch,
            thinkDeeper,
            imageMode,
            documentMode,
            language,
            plugins,
          }),
        });

        if (!res.ok) {
          let errMsg = `Request failed (${res.status}).`;
          try {
            const payload = (await res.json()) as { error?: string };
            if (payload.error) errMsg = payload.error;
          } catch {
            // keep fallback
          }
          setThreads((prev) =>
            prev.map((t) =>
              t.id === threadId
                ? {
                    ...t,
                    messages: t.messages.map((m) =>
                      m.id === aiMessageId ? { ...m, error: errMsg } : m,
                    ),
                  }
                : t,
            ),
          );
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          throw new Error('Streaming response unavailable.');
        }

        const decoder = new TextDecoder();
        let buffer = '';

        const updateAiMsg = (updater: (m: ChatMessageItem) => ChatMessageItem) => {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === threadId
                ? {
                    ...t,
                    updatedAt: new Date().toISOString(),
                    messages: t.messages.map((m) => (m.id === aiMessageId ? updater(m) : m)),
                  }
                : t,
            ),
          );
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() ?? '';

          for (const block of blocks) {
            const lines = block.split('\n');
            let eventType = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;
            let payload: Record<string, unknown>;
            try {
              payload = JSON.parse(dataStr) as Record<string, unknown>;
            } catch {
              continue;
            }

            if (eventType === 'rag' && Array.isArray(payload.sources)) {
              const sources = payload.sources as RagSourceItem[];
              updateAiMsg((m) => ({ ...m, ragSources: sources }));
            } else if (eventType === 'tool' && typeof payload.label === 'string') {
              const badge: ToolBadgeItem = {
                type: String(payload.type ?? 'tool'),
                label: payload.label,
                detail: String(payload.detail ?? ''),
              };
              updateAiMsg((m) => ({ ...m, tools: [...(m.tools ?? []), badge] }));
            } else if (eventType === 'delta' && typeof payload.text === 'string') {
              fullReply += payload.text;
              const current = fullReply;
              updateAiMsg((m) => ({ ...m, text: current }));
            } else if (eventType === 'citations' && Array.isArray(payload.citations)) {
              const cites = payload.citations as CitationItem[];
              updateAiMsg((m) => ({ ...m, citations: cites }));
            } else if (eventType === 'error' && typeof payload.error === 'string') {
              updateAiMsg((m) => ({ ...m, error: String(payload.error) }));
            }
          }
        }

        if (voiceAutoSpeak && fullReply.trim()) {
          speakText(fullReply, aiMessageId);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          // User pressed Stop Generating — preserve partial response cleanly
        } else {
          const message = err instanceof Error ? err.message : 'Unable to reach AeroNexus AI.';
          setThreads((prev) =>
            prev.map((t) =>
              t.id === threadId
                ? {
                    ...t,
                    messages: t.messages.map((m) =>
                      m.id === aiMessageId ? { ...m, error: message } : m,
                    ),
                  }
                : t,
            ),
          );
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [
      attachments,
      isStreaming,
      activeThread,
      webSearch,
      thinkDeeper,
      imageMode,
      documentMode,
      language,
      plugins,
      voiceAutoSpeak,
      speakText,
      stopSpeaking,
    ],
  );

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRegenerate = (aiMessageIndex: number) => {
    if (!activeThread || isStreaming) return;
    // Find the user message right before this AI response
    const userIdx = aiMessageIndex - 1;
    if (userIdx < 0 || activeThread.messages[userIdx]?.role !== 'user') return;
    const promptToRetry = activeThread.messages[userIdx].text;
    const priorHistory = activeThread.messages.slice(0, userIdx);
    void sendMessage(promptToRetry, { overrideHistory: priorHistory, resendAttachments: [] });
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard denied
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  // Theme class helpers
  const bgMain = isDark ? 'bg-[#060D1A] text-slate-100' : 'bg-[#F6F8FB] text-slate-900';
  const bgSidebar = isDark
    ? 'bg-[#081222] border-slate-800/90 text-slate-200'
    : 'bg-white border-slate-200 text-slate-800';
  const bgHeader = isDark
    ? 'bg-[#060D1A]/95 border-slate-800/80'
    : 'bg-white/95 border-slate-200';
  const bgCard = isDark
    ? 'bg-[#0B1629] border-slate-700/70'
    : 'bg-white border-slate-200 shadow-sm';
  const bgInput = isDark
    ? 'bg-[#0B1629] border-slate-700/80 text-white placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 shadow-sm';
  const textMuted = isDark ? 'text-slate-400' : 'text-slate-500';
  const btnGhost = isDark
    ? 'text-slate-300 hover:text-white hover:bg-slate-800/80'
    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100';

  const hasMessages = Boolean(activeThread && activeThread.messages.length > 0);

  // Reusable Sidebar content for Desktop & Mobile Drawer
  const renderHistorySidebar = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div className={`px-3.5 py-3 border-b flex items-center gap-2 ${isDark ? 'border-slate-800/80' : 'border-slate-200'}`}>
        <button
          type="button"
          onClick={handleNewChat}
          className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors border ${
            isDark
              ? 'bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-200 border-cyan-400/30'
              : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
          }`}
        >
          <MessageSquarePlus className="w-4 h-4" />
          New Chat
        </button>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileHistoryOpen(false)}
            className={`p-2 rounded-lg ${btnGhost}`}
            aria-label="Close chat history"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Search conversations */}
      <div className="px-3 py-2.5">
        <div
          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
            isDark
              ? 'bg-[#060D1A] border-slate-800 text-slate-200'
              : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}
        >
          <Search className={`w-3.5 h-3.5 shrink-0 ${textMuted}`} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className="w-full bg-transparent outline-none placeholder:text-slate-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className={textMuted}
              aria-label="Clear search"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1">
        <div className={`px-2 py-1 text-[11px] font-medium uppercase tracking-wider ${textMuted}`}>
          Conversations ({filteredThreads.length})
        </div>
        {filteredThreads.length === 0 ? (
          <p className={`px-3 py-6 text-xs text-center ${textMuted}`}>
            No matching conversations.
          </p>
        ) : (
          filteredThreads.map((thread) => {
            const isSelected = thread.id === activeThread?.id;
            return (
              <div
                key={thread.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setActiveThreadId(thread.id);
                  setMobileHistoryOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveThreadId(thread.id);
                    setMobileHistoryOpen(false);
                  }
                }}
                className={`group flex items-start gap-2.5 px-2.5 py-2.5 rounded-xl cursor-pointer transition-colors border ${
                  isSelected
                    ? isDark
                      ? 'bg-slate-800/85 border-cyan-500/35 text-white'
                      : 'bg-blue-50 border-blue-200 text-slate-900'
                    : isDark
                      ? 'border-transparent hover:bg-slate-800/45 text-slate-300'
                      : 'border-transparent hover:bg-slate-100 text-slate-700'
                }`}
              >
                <MessageSquare
                  className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                    isSelected
                      ? isDark
                        ? 'text-cyan-300'
                        : 'text-blue-600'
                      : textMuted
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium truncate">{thread.title}</div>
                  <div className={`text-[11px] flex items-center gap-1.5 mt-0.5 ${textMuted}`}>
                    <span>{relativeTimeLabel(thread.updatedAt)}</span>
                    <span>·</span>
                    <span>{thread.messages.length} msg</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteThread(thread.id, e)}
                  className={`opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-md transition-opacity ${
                    isDark ? 'hover:bg-rose-500/20 text-slate-400 hover:text-rose-300' : 'hover:bg-rose-100 text-slate-400 hover:text-rose-600'
                  }`}
                  aria-label={`Delete conversation ${thread.title}`}
                  title="Delete conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Footer note */}
      <div className={`px-3.5 py-3 border-t text-[11px] leading-relaxed ${isDark ? 'border-slate-800/80 text-slate-500' : 'border-slate-200 text-slate-500'}`}>
        <div className="flex items-center gap-1.5 font-medium text-cyan-400 mb-0.5">
          <BookOpen className="w-3 h-3" />
          RAG Knowledge Active
        </div>
        AeroNexus docs, Aerospace, Aviation &amp; Space indexed locally on the server.
      </div>
    </div>
  );

  return (
    <div className={`flex h-[calc(100vh-4rem)] w-full overflow-hidden transition-colors duration-200 ${bgMain}`}>
      {/* Hidden File Inputs */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handlePhotosSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md,.csv,.json,image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraFallbackInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handlePhotosSelected(e.target.files);
          closeCameraModal();
          e.target.value = '';
        }}
      />

      {/* Desktop Conversation History Sidebar */}
      {sidebarOpen && (
        <aside className={`hidden md:flex w-68 shrink-0 flex-col border-r ${bgSidebar}`}>
          {renderHistorySidebar(false)}
        </aside>
      )}

      {/* Mobile Conversation History Drawer */}
      {mobileHistoryOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-slate-950/65 backdrop-blur-[1px]"
          onClick={() => setMobileHistoryOpen(false)}
        >
          <aside
            className={`w-76 max-w-[85vw] h-full border-r flex flex-col ${bgSidebar}`}
            onClick={(e) => e.stopPropagation()}
          >
            {renderHistorySidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Chat Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Top Chat Bar */}
        <div className={`h-14 shrink-0 px-3 sm:px-5 border-b flex items-center justify-between gap-2 z-20 ${bgHeader}`}>
          <div className="flex items-center gap-2 min-w-0">
            {/* Toggle history sidebar */}
            <button
              type="button"
              onClick={() => setSidebarOpen((s) => !s)}
              className={`hidden md:inline-flex p-2 rounded-lg transition-colors ${btnGhost}`}
              title={sidebarOpen ? 'Hide history' : 'Show history'}
              aria-label="Toggle conversation history"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              className={`md:hidden inline-flex p-2 rounded-lg transition-colors ${btnGhost}`}
              aria-label="Open conversation history"
            >
              <Menu className="w-4 h-4" />
            </button>

            <AeroNexusAiLogo size={26} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[15px] tracking-tight truncate">
                  AeroNexus AI
                </span>
                {thinkDeeper && (
                  <span
                    className={`hidden sm:inline-flex items-center gap-1 text-[10.5px] font-medium px-1.5 py-0.5 rounded-md border ${
                      isDark
                        ? 'bg-indigo-500/15 border-indigo-400/35 text-indigo-200'
                        : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    }`}
                  >
                    <Brain className="w-3 h-3" />
                    Deep
                  </span>
                )}
              </div>
              <p className={`text-[11px] truncate hidden sm:block ${textMuted}`}>
                Aerospace · Aviation · Airport Technology · Space Exploration
              </p>
            </div>
          </div>

          {/* Right Toolbar: Language, Voice, Theme, Clear */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Language Selector */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setLangMenuOpen((o) => !o);
                  setVoiceMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${btnGhost}`}
                title="Select response & voice language"
              >
                <Languages className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{activeLangOption.nativeLabel}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {langMenuOpen && (
                <div
                  className={`absolute right-0 mt-1.5 w-48 max-h-72 overflow-y-auto rounded-xl border py-1.5 shadow-xl z-40 ${bgCard}`}
                >
                  <div className={`px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider ${textMuted}`}>
                    Language
                  </div>
                  {LANGUAGES.map((opt) => {
                    const active = opt.code === language;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          setLanguage(opt.code);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-xs transition-colors ${
                          active
                            ? isDark
                              ? 'bg-cyan-500/15 text-cyan-200 font-medium'
                              : 'bg-blue-50 text-blue-700 font-medium'
                            : isDark
                              ? 'hover:bg-slate-800/70 text-slate-200'
                              : 'hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span>
                          {opt.label}
                          {opt.nativeLabel !== opt.label && (
                            <span className={`ml-1.5 ${textMuted}`}>{opt.nativeLabel}</span>
                          )}
                        </span>
                        {active && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Voice Output Settings */}
            <div className="relative" ref={voiceMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setVoiceMenuOpen((o) => !o);
                  setLangMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  voiceAutoSpeak
                    ? isDark
                      ? 'bg-cyan-500/18 text-cyan-200 border border-cyan-400/35'
                      : 'bg-blue-100 text-blue-700 border border-blue-200'
                    : btnGhost
                }`}
                title="AI voice options & conversation mode"
              >
                {voiceAutoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="hidden lg:inline">Voice</span>
              </button>
              {voiceMenuOpen && (
                <div className={`absolute right-0 mt-1.5 w-72 rounded-xl border p-3.5 shadow-xl z-40 space-y-3 ${bgCard}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Voice Settings</span>
                    <button
                      type="button"
                      onClick={() => setVoiceAutoSpeak((v) => !v)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                        voiceAutoSpeak
                          ? isDark
                            ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40'
                            : 'bg-blue-600 text-white border-blue-600'
                          : isDark
                            ? 'border-slate-700 text-slate-300'
                            : 'border-slate-300 text-slate-600'
                      }`}
                    >
                      Auto-Speak: {voiceAutoSpeak ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className={`text-[11px] block ${textMuted}`}>AI Voice</label>
                    <select
                      value={selectedVoiceUri}
                      onChange={(e) => setSelectedVoiceUri(e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${bgInput}`}
                    >
                      {voices.length === 0 ? (
                        <option value="">System Default Voice</option>
                      ) : (
                        voices.slice(0, 40).map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <div className={`flex justify-between text-[11px] ${textMuted}`}>
                      <span>Speed</span>
                      <span>{speechRate.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.8"
                      max="1.35"
                      step="0.05"
                      value={speechRate}
                      onChange={(e) => setSpeechRate(Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        'Hello, I am AeroNexus AI, your intelligent assistant for aerospace, aviation, and space exploration.',
                      )
                    }
                    className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      isDark
                        ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                        : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Test Voice
                  </button>
                </div>
              )}
            </div>

            {/* Dark / Light Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className={`p-2 rounded-lg transition-colors ${btnGhost}`}
              title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
              aria-label="Toggle Dark or Light theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Clear Conversation */}
            {hasMessages && (
              <button
                type="button"
                onClick={handleClearCurrentConversation}
                className={`p-2 rounded-lg transition-colors ${btnGhost}`}
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Transient Voice/Upload Notice */}
        {voiceNotice && (
          <div className="px-4 py-2 text-xs bg-amber-500/15 border-b border-amber-400/30 text-amber-200 flex items-center justify-between gap-3">
            <span>{voiceNotice}</span>
            <button type="button" onClick={() => setVoiceNotice(null)} aria-label="Dismiss notice">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Messages / Welcome Screen Scroll Area */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-6">
          {!hasMessages ? (
            <div className="max-w-3xl mx-auto h-full flex flex-col items-center justify-center py-10 text-center">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-5 border ${
                  isDark
                    ? 'bg-cyan-500/10 border-cyan-400/30 shadow-[0_0_40px_rgba(34,211,238,0.14)]'
                    : 'bg-blue-50 border-blue-200 shadow-sm'
                }`}
              >
                <AeroNexusAiLogo size={42} animated />
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-3 font-display">
                Welcome to AeroNexus AI!
              </h1>
              <p className={`text-[15px] sm:text-base max-w-xl leading-relaxed mb-2 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                Your intelligent assistant for aerospace, aviation, airport technology, and space exploration.
              </p>
              <p className={`text-sm max-w-xl leading-relaxed mb-8 ${textMuted}`}>
                Ask anything about AeroNexus, aircraft, airports, aerospace engineering, or space technology. I&apos;m here to help you explore the world of aerospace intelligence.
              </p>

              {/* All 7 Exact Quick Prompts */}
              <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {QUICK_PROMPTS.map((prompt, idx) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className={`group flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-[13.5px] font-medium transition-all ${
                      idx === QUICK_PROMPTS.length - 1 ? 'sm:col-span-2' : ''
                    } ${
                      isDark
                        ? 'bg-[#0B1629]/85 hover:bg-[#10203A] border-slate-800 hover:border-cyan-400/45 text-slate-200'
                        : 'bg-white hover:bg-blue-50/70 border-slate-200 hover:border-blue-300 text-slate-800 shadow-sm'
                    }`}
                  >
                    <span>{prompt}</span>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                        isDark ? 'text-cyan-400/80' : 'text-blue-500'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto py-6 space-y-6">
              {activeThread?.messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const ragExpanded = Boolean(expandedRagIds[msg.id]);
                const isSpeaking = speakingMessageId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 sm:gap-4 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div
                        className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border mt-0.5 ${
                          isDark
                            ? 'bg-cyan-500/10 border-cyan-400/30'
                            : 'bg-blue-50 border-blue-200'
                        }`}
                      >
                        <AeroNexusAiLogo size={20} animated={isStreaming && idx === activeThread.messages.length - 1} />
                      </div>
                    )}

                    <div className={`min-w-0 ${isUser ? 'max-w-[82%] sm:max-w-[74%]' : 'flex-1'}`}>
                      {/* Attachments on user bubble */}
                      {isUser && msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap justify-end gap-2 mb-2">
                          {msg.attachments.map((att, aIdx) =>
                            att.isImage && att.thumbnailUrl ? (
                              <img
                                key={aIdx}
                                src={att.thumbnailUrl}
                                alt={att.name}
                                className="max-h-40 rounded-xl border border-cyan-400/30 object-cover"
                              />
                            ) : (
                              <div
                                key={aIdx}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border ${
                                  isDark
                                    ? 'bg-slate-800 border-slate-700 text-slate-200'
                                    : 'bg-white border-slate-300 text-slate-700'
                                }`}
                              >
                                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                                <span className="truncate max-w-[180px]">{att.name}</span>
                              </div>
                            ),
                          )}
                        </div>
                      )}

                      {isUser ? (
                        <div
                          className={`px-4 py-2.5 rounded-2xl rounded-tr-sm text-[14.5px] leading-relaxed whitespace-pre-wrap ${
                            isDark
                              ? 'bg-[#162B4D] text-white border border-cyan-400/20'
                              : 'bg-blue-600 text-white shadow-sm'
                          }`}
                        >
                          {msg.text}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold">AeroNexus AI</span>
                            {msg.webSearchUsed && (
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] ${
                                  isDark ? 'bg-cyan-500/12 text-cyan-300' : 'bg-blue-50 text-blue-700'
                                }`}
                              >
                                <Globe className="w-2.5 h-2.5" />
                                Web
                              </span>
                            )}
                            {msg.thinkDeeperUsed && (
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] ${
                                  isDark ? 'bg-indigo-500/15 text-indigo-300' : 'bg-indigo-50 text-indigo-700'
                                }`}
                              >
                                <Brain className="w-2.5 h-2.5" />
                                Deep Thinking
                              </span>
                            )}
                          </div>

                          {/* Tool invocation badge (e.g. Live Open-Meteo Weather) */}
                          {msg.tools && msg.tools.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {msg.tools.map((tool, tIdx) => (
                                <div
                                  key={tIdx}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] border ${
                                    isDark
                                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  }`}
                                >
                                  <CloudSun className="w-3.5 h-3.5" />
                                  <span>{tool.label}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Response body */}
                          {msg.error ? (
                            <div
                              className={`p-3.5 rounded-xl border text-sm ${
                                isDark
                                  ? 'bg-rose-500/10 border-rose-400/35 text-rose-200'
                                  : 'bg-rose-50 border-rose-200 text-rose-700'
                              }`}
                            >
                              <p>{msg.error}</p>
                              <button
                                type="button"
                                onClick={() => handleRegenerate(idx)}
                                className={`mt-2 inline-flex items-center gap-1.5 text-xs font-medium underline ${
                                  isDark ? 'text-rose-100' : 'text-rose-800'
                                }`}
                              >
                                <RefreshCw className="w-3 h-3" />
                                Retry
                              </button>
                            </div>
                          ) : msg.text ? (
                            <MarkdownMessage content={msg.text} isDark={isDark} />
                          ) : (
                            <div className={`flex items-center gap-2 py-2 text-sm ${textMuted}`}>
                              <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
                              <span>{thinkDeeper ? 'Reasoning deeply...' : 'Thinking...'}</span>
                            </div>
                          )}

                          {/* Web Search Citations */}
                          {msg.citations && msg.citations.length > 0 && (
                            <div className="pt-1.5">
                              <div className={`text-[11px] font-medium mb-1.5 flex items-center gap-1 ${textMuted}`}>
                                <Globe className="w-3 h-3" />
                                Web Sources
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {msg.citations.slice(0, 6).map((cite, cIdx) => (
                                  <a
                                    key={cIdx}
                                    href={cite.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11.5px] transition-colors max-w-[260px] ${
                                      isDark
                                        ? 'bg-[#0B1629] border-slate-700/80 hover:border-cyan-400/50 text-cyan-200'
                                        : 'bg-white border-slate-200 hover:border-blue-400 text-blue-700'
                                    }`}
                                  >
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{cite.title || getDomain(cite.url)}</span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* RAG Knowledge Sources (Collapsible) */}
                          {msg.ragSources && msg.ragSources.length > 0 && (
                            <div className="pt-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRagIds((prev) => ({
                                    ...prev,
                                    [msg.id]: !prev[msg.id],
                                  }))
                                }
                                className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium transition-colors ${
                                  isDark ? 'text-slate-400 hover:text-cyan-300' : 'text-slate-500 hover:text-blue-600'
                                }`}
                              >
                                <BookOpen className="w-3 h-3" />
                                <span>
                                  {msg.ragSources.length} AeroNexus knowledge{' '}
                                  {msg.ragSources.length === 1 ? 'source' : 'sources'}
                                </span>
                                <ChevronDown
                                  className={`w-3 h-3 transition-transform ${ragExpanded ? 'rotate-180' : ''}`}
                                />
                              </button>
                              {ragExpanded && (
                                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {msg.ragSources.map((src) => (
                                    <div
                                      key={src.id}
                                      className={`p-2.5 rounded-lg border text-[11.5px] ${
                                        isDark
                                          ? 'bg-[#091324] border-slate-800 text-slate-300'
                                          : 'bg-slate-50 border-slate-200 text-slate-700'
                                      }`}
                                    >
                                      <div className="font-medium flex items-center justify-between gap-2 mb-1">
                                        <span className="truncate">{src.title}</span>
                                        <span className={`text-[10px] uppercase ${textMuted}`}>
                                          {src.category}
                                        </span>
                                      </div>
                                      <p className={`text-[11px] leading-relaxed line-clamp-2 ${textMuted}`}>
                                        {src.excerpt}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Per-Message Action Row */}
                          {msg.text && !msg.error && (
                            <div className="flex items-center gap-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => void handleCopyMessage(msg.id, msg.text)}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] transition-colors ${btnGhost}`}
                                title="Copy response"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => speakText(msg.text, msg.id)}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] transition-colors ${
                                  isSpeaking
                                    ? isDark
                                      ? 'text-cyan-300 bg-cyan-500/15'
                                      : 'text-blue-700 bg-blue-100'
                                    : btnGhost
                                }`}
                                title={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
                              >
                                {isSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                                <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRegenerate(idx)}
                                disabled={isStreaming}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] transition-colors disabled:opacity-40 ${btnGhost}`}
                                title="Regenerate response"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Regenerate</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Sticky Composer Dock */}
        <div className="shrink-0 px-3 sm:px-6 pb-3 sm:pb-4 pt-2">
          <div className="max-w-3xl mx-auto">
            {/* Active Modes & Attachment Previews */}
            {(webSearch || thinkDeeper || imageMode || documentMode || attachments.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                {webSearch && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] border ${
                      isDark
                        ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
                        : 'bg-blue-50 border-blue-200 text-blue-700'
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    Web Search
                    <button type="button" onClick={() => setWebSearch(false)} aria-label="Disable web search">
                      <X className="w-3 h-3 ml-0.5" />
                    </button>
                  </span>
                )}
                {thinkDeeper && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] border ${
                      isDark
                        ? 'bg-indigo-500/15 border-indigo-400/35 text-indigo-200'
                        : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    }`}
                  >
                    <Brain className="w-3 h-3" />
                    Think Deeper
                    <button type="button" onClick={() => setThinkDeeper(false)} aria-label="Disable think deeper">
                      <X className="w-3 h-3 ml-0.5" />
                    </button>
                  </span>
                )}
                {imageMode && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] border ${
                      isDark
                        ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                        : 'bg-sky-50 border-sky-200 text-sky-700'
                    }`}
                  >
                    <ImagePlus className="w-3 h-3" />
                    Image Understanding
                    <button type="button" onClick={() => setImageMode(false)} aria-label="Disable image mode">
                      <X className="w-3 h-3 ml-0.5" />
                    </button>
                  </span>
                )}
                {documentMode && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] border ${
                      isDark
                        ? 'bg-teal-500/15 border-teal-400/35 text-teal-200'
                        : 'bg-teal-50 border-teal-200 text-teal-700'
                    }`}
                  >
                    <FileSearch className="w-3 h-3" />
                    Document Analysis
                    <button type="button" onClick={() => setDocumentMode(false)} aria-label="Disable document mode">
                      <X className="w-3 h-3 ml-0.5" />
                    </button>
                  </span>
                )}

                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className={`inline-flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg border text-[11.5px] ${bgCard}`}
                  >
                    {att.isImage && att.previewUrl ? (
                      <img src={att.previewUrl} alt={att.name} className="w-6 h-6 rounded object-cover" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-cyan-400 ml-1" />
                    )}
                    <span className="truncate max-w-[140px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                      aria-label={`Remove ${att.name}`}
                      className={textMuted}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Main Input Shell */}
            <div className={`relative flex items-end gap-1.5 p-2 rounded-2xl border transition-colors focus-within:border-cyan-400/70 ${bgInput}`}>
              {/* Plus (+) Menu Button & Popover */}
              <div className="relative shrink-0" ref={plusMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen((o) => !o);
                    setPluginsSubmenuOpen(false);
                  }}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                    plusMenuOpen
                      ? isDark
                        ? 'bg-cyan-500/20 text-cyan-200'
                        : 'bg-blue-100 text-blue-700'
                      : btnGhost
                  }`}
                  title="Tools, uploads & modes"
                  aria-label="Open tools menu"
                >
                  <Plus className={`w-5 h-5 transition-transform ${plusMenuOpen ? 'rotate-45' : ''}`} />
                </button>

                {plusMenuOpen && (
                  <div
                    className={`absolute bottom-12 left-0 w-68 rounded-2xl border py-2 shadow-2xl z-40 ${bgCard}`}
                  >
                    {/* 1. Upload Photos */}
                    <button
                      type="button"
                      onClick={() => {
                        setPlusMenuOpen(false);
                        photoInputRef.current?.click();
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <ImagePlus className="w-4 h-4 text-sky-400 shrink-0" />
                      <span>Upload Photos</span>
                    </button>

                    {/* 2. Upload Files */}
                    <button
                      type="button"
                      onClick={() => {
                        setPlusMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Paperclip className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Upload Files</span>
                    </button>

                    {/* 3. Camera */}
                    <button
                      type="button"
                      onClick={() => void openCameraModal()}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Camera className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>Camera</span>
                    </button>

                    <div className={`my-1.5 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`} />

                    {/* 4. Image Understanding */}
                    <button
                      type="button"
                      onClick={() => {
                        const next = !imageMode;
                        setImageMode(next);
                        setPlusMenuOpen(false);
                        if (next && !attachments.some((a) => a.isImage)) {
                          photoInputRef.current?.click();
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                        Image Understanding
                      </span>
                      {imageMode && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                    </button>

                    {/* 5. Document Analysis */}
                    <button
                      type="button"
                      onClick={() => {
                        const next = !documentMode;
                        setDocumentMode(next);
                        setPlusMenuOpen(false);
                        if (next && !attachments.some((a) => !a.isImage)) {
                          fileInputRef.current?.click();
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <FileSearch className="w-4 h-4 text-teal-400 shrink-0" />
                        Document Analysis
                      </span>
                      {documentMode && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                    </button>

                    {/* 6. Web Search */}
                    <button
                      type="button"
                      onClick={() => {
                        setWebSearch((w) => !w);
                        setPlusMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                        Web Search
                      </span>
                      {webSearch && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                    </button>

                    {/* 7. Plugins (inline expandable list) */}
                    <button
                      type="button"
                      onClick={() => setPluginsSubmenuOpen((p) => !p)}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Puzzle className="w-4 h-4 text-amber-400 shrink-0" />
                        Plugins
                      </span>
                      <span className={`inline-flex items-center gap-1 text-[11px] ${textMuted}`}>
                        {activePluginCount}/4
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${pluginsSubmenuOpen ? 'rotate-180' : ''}`} />
                      </span>
                    </button>
                    {pluginsSubmenuOpen && (
                      <div
                        className={`mx-2 my-1 p-1.5 rounded-xl border space-y-1 ${
                          isDark ? 'bg-[#060D1A] border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {PLUGIN_DEFS.map((plug) => {
                          const enabled = plugins[plug.key];
                          return (
                            <button
                              key={plug.key}
                              type="button"
                              onClick={() =>
                                setPlugins((prev) => ({ ...prev, [plug.key]: !prev[plug.key] }))
                              }
                              className={`w-full flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                                isDark ? 'hover:bg-slate-800/70' : 'hover:bg-white'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-[12px] font-medium">{plug.name}</div>
                                <div className={`text-[10.5px] leading-snug ${textMuted}`}>
                                  {plug.description}
                                </div>
                              </div>
                              <div
                                className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                  enabled
                                    ? 'bg-cyan-500 border-cyan-500 text-slate-950'
                                    : isDark
                                      ? 'border-slate-600'
                                      : 'border-slate-400'
                                }`}
                              >
                                {enabled && <Check className="w-3 h-3" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* 8. Think Deeper */}
                    <button
                      type="button"
                      onClick={() => {
                        setThinkDeeper((d) => !d);
                        setPlusMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Brain className="w-4 h-4 text-indigo-400 shrink-0" />
                        Think Deeper
                      </span>
                      {thinkDeeper && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                    </button>

                    {/* 9. Voice Input */}
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 text-[13px] transition-colors ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Mic className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>{isListening ? 'Stop Voice Input' : 'Voice Input'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Message Textarea */}
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                rows={1}
                placeholder={
                  isListening
                    ? 'Listening... speak now'
                    : 'Ask AeroNexus AI about aerospace, aviation, airports, or space...'
                }
                className="flex-1 bg-transparent resize-none outline-none py-2 px-1.5 text-[14.5px] leading-relaxed max-h-44"
              />

              {/* Microphone Button */}
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  isListening
                    ? 'bg-rose-500 text-white animate-pulse'
                    : btnGhost
                }`}
                title={isListening ? 'Stop voice input' : 'Voice input (speech-to-text)'}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              {/* Send / Stop Generating Button */}
              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isDark
                      ? 'bg-slate-100 hover:bg-white text-slate-950'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                  title="Stop generating"
                  aria-label="Stop generating"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendMessage(input)}
                  disabled={!input.trim() && attachments.length === 0}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                    isDark
                      ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                  title="Send message"
                  aria-label="Send message"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.4]" />
                </button>
              )}
            </div>

            <p className={`text-[11px] text-center mt-2 ${textMuted}`}>
              AeroNexus AI verifies platform docs via RAG. Live schedules and fares are shown as labeled demo data unless connected to an airline provider.
            </p>
          </div>
        </div>
      </div>

      {/* Camera Capture Modal */}
      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          onClick={closeCameraModal}
        >
          <div
            className={`w-full max-w-lg rounded-2xl border overflow-hidden shadow-2xl ${bgCard}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-4 py-3 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Camera className="w-4 h-4 text-cyan-400" />
                Capture Photo for AeroNexus AI
              </div>
              <button type="button" onClick={closeCameraModal} className={`p-1 rounded-lg ${btnGhost}`} aria-label="Close camera">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {cameraError ? (
                <div className="py-8 text-center space-y-3">
                  <p className={`text-sm ${textMuted}`}>{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => cameraFallbackInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl text-sm font-medium bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition-colors"
                  >
                    Choose or Take Photo
                  </button>
                </div>
              ) : capturedDataUrl ? (
                <img
                  src={capturedDataUrl}
                  alt="Captured preview"
                  className="w-full max-h-80 object-contain rounded-xl bg-black"
                />
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-80 object-cover rounded-xl bg-black"
                />
              )}

              {!cameraError && (
                <div className="flex items-center justify-end gap-2">
                  {capturedDataUrl ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setCapturedDataUrl(null)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-medium border ${
                          isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Retake
                      </button>
                      <button
                        type="button"
                        onClick={attachCapturedPhoto}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition-colors"
                      >
                        Use Photo
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={closeCameraModal}
                        className={`px-3.5 py-2 rounded-xl text-xs font-medium border ${
                          isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={snapCameraPhoto}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition-colors"
                      >
                        Snap Photo
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

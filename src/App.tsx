import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Cloud,
  Cpu,
  HardDrive,
  LogIn,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArcReactor } from './components/ArcReactor';
import { BottomTabBar } from './components/BottomTabBar';
import { BuildView } from './components/BuildView';
import { CameraView } from './components/CameraView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { DriveView } from './components/DriveView';
import { MapView } from './components/MapView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PlansView } from './components/PlansView';
import { SettingsView } from './components/SettingsView';
import { StudyView } from './components/StudyView';
import { TalkView } from './components/TalkView';
import type { UtilSubTab } from './components/UtilitiesPanel';
import { WaveformVisualizer } from './components/WaveformVisualizer';
import { useAudioAnalyzer } from './hooks/useAudioAnalyzer';
import { useFirestoreSync } from './hooks/useFirestoreSync';
import { useLiveVoice } from './hooks/useLiveVoice';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSpeech } from './hooks/useSpeech';
import { useSystemTelemetry } from './hooks/useSystemTelemetry';
import { streamChatMessage } from './services/api';
import { formatTaskDueLabel, type GoogleTaskItem } from './services/googleTasks';
import type {
  CapturedPhoto,
  ChatMessage,
  JarvisSettings,
  NoteItem,
  ReactorState,
  ReminderItem,
  TabId,
  TimerItem,
  TodoItem,
} from './types/jarvis';
import { launchTargetInBrowser, parseQuickOpenCommand, resolveTarget } from './utils/appTargets';
import { clampHumorBalance } from './utils/prompts';
import { detectLocalVoiceIntent, formatDuration } from './utils/utilities';

const DEFAULT_SETTINGS: JarvisSettings = {
  deepThink: false,
  wakeWordEnabled: false,
  autoSpeak: true,
  voiceGender: 'male',
  voiceRate: 1.0,
  voicePitch: 0.95,
  language: 'en',
  humorLevel: 'high',
  humorBalance: 75,
};

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome-1',
  role: 'assistant',
  content:
    'All systems online, boss. My arc reactor is humming at peak efficiency—though sadly it still cannot brew coffee. Ask me anything, launch an app, solve STEM problems, or tap the mic to talk.',
  timestamp: Date.now(),
  modelLabel: 'J.A.R.V.I.S Core',
};

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // Ignore audio errors
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('talk');
  const [settings, setSettings] = useLocalStorage<JarvisSettings>(
    'jarvis_settings_v1',
    DEFAULT_SETTINGS,
  );
  const [messages, setMessages] = useLocalStorage<ChatMessage[]>('jarvis_chat_v1', [
    WELCOME_MESSAGE,
  ]);
  const [photos, setPhotos] = useLocalStorage<CapturedPhoto[]>('jarvis_photos_v1', []);
  const [timers, setTimers] = useLocalStorage<TimerItem[]>('jarvis_timers_v1', []);
  const [reminders, setReminders] = useLocalStorage<ReminderItem[]>('jarvis_reminders_v1', []);
  const [todos, setTodos] = useLocalStorage<TodoItem[]>('jarvis_todos_v1', []);
  const [notes, setNotes] = useLocalStorage<NoteItem[]>('jarvis_notes_v1', []);

  const [isThinking, setIsThinking] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [showMicExplain, setShowMicExplain] = useState(false);
  const [pendingCaptureRequest, setPendingCaptureRequest] = useState<{
    facingMode: 'user' | 'environment';
    nonce: number;
  } | null>(null);
  const [requestedUtilityTab, setRequestedUtilityTab] = useState<{
    tab: UtilSubTab;
    nonce: number;
  } | null>(null);

  const lastUserPromptRef = useRef<string>('');
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleRemoteSettings = useCallback(
    (remote: JarvisSettings) => {
      setSettings(remote);
    },
    [setSettings],
  );
  const handleRemoteMessages = useCallback(
    (remote: ChatMessage[]) => {
      setMessages(remote);
    },
    [setMessages],
  );
  const handleRemoteTodos = useCallback(
    (remote: TodoItem[]) => {
      setTodos(remote);
    },
    [setTodos],
  );
  const handleRemoteNotes = useCallback(
    (remote: NoteItem[]) => {
      setNotes(remote);
    },
    [setNotes],
  );
  const handleRemoteReminders = useCallback(
    (remote: ReminderItem[]) => {
      setReminders(remote);
    },
    [setReminders],
  );

  const cloud = useFirestoreSync({
    onRemoteSettings: handleRemoteSettings,
    onRemoteMessages: handleRemoteMessages,
    onRemoteTodos: handleRemoteTodos,
    onRemoteNotes: handleRemoteNotes,
    onRemoteReminders: handleRemoteReminders,
  });

  const setTodosSynced: React.Dispatch<React.SetStateAction<TodoItem[]>> = useCallback(
    (updater) => {
      setTodos((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        cloud.syncTodosDiff(prev, next);
        return next;
      });
    },
    [cloud, setTodos],
  );

  const setNotesSynced: React.Dispatch<React.SetStateAction<NoteItem[]>> = useCallback(
    (updater) => {
      setNotes((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        cloud.syncNotesDiff(prev, next);
        return next;
      });
    },
    [cloud, setNotes],
  );

  const setRemindersSynced: React.Dispatch<React.SetStateAction<ReminderItem[]>> = useCallback(
    (updater) => {
      setReminders((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        cloud.syncRemindersDiff(prev, next);
        return next;
      });
    },
    [cloud, setReminders],
  );

  const telemetry = useSystemTelemetry();
  const audioAnalyzer = useAudioAnalyzer();

  // Keep a ref to latest sendCommand so speech hook stays stable
  const handleCommandRef = useRef<(text: string) => void>(() => {});

  const speech = useSpeech({
    language: settings.language,
    wakeWordEnabled: settings.wakeWordEnabled,
    voiceGender: settings.voiceGender,
    voiceRate: settings.voiceRate,
    voicePitch: settings.voicePitch,
    onCommand: (cmd) => handleCommandRef.current(cmd),
  });

  const handleLiveTurnCommitted = useCallback(
    (userText: string, modelText: string) => {
      const batch: ChatMessage[] = [];
      const now = Date.now();
      if (userText) {
        const uMsg: ChatMessage = {
          id: `u-live-${now}`,
          role: 'user',
          content: userText,
          timestamp: now,
          modelLabel: 'Live Voice',
        };
        batch.push(uMsg);
        cloud.persistMessage(uMsg);
      }
      if (modelText) {
        const aMsg: ChatMessage = {
          id: `a-live-${now + 1}`,
          role: 'assistant',
          content: modelText,
          timestamp: now + 1,
          modelLabel: 'Gemini 3.8 Live',
        };
        batch.push(aMsg);
        cloud.persistMessage(aMsg);
      }
      if (batch.length > 0) {
        setMessages((prev) => [...prev.slice(-40), ...batch]);
      }
    },
    [cloud, setMessages],
  );

  const effectiveHumorBalance = clampHumorBalance(
    settings.humorBalance,
    settings.humorLevel,
  );

  const liveVoice = useLiveVoice({
    language: settings.language,
    humorLevel: settings.humorLevel,
    humorBalance: effectiveHumorBalance,
    voiceGender: settings.voiceGender,
    onTurnCommitted: handleLiveTurnCommitted,
  });

  // Countdown timer ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      setTimers((prev) => {
        let changed = false;
        const next = prev.map((t) => {
          if (!t.running || t.completed) return t;
          changed = true;
          if (t.remainingSec <= 1) {
            playChime();
            if (settings.autoSpeak && !liveVoice.isLiveActive) {
              speech.speak(`Timer complete, boss: ${t.label}.`);
            }
            return { ...t, remainingSec: 0, running: false, completed: true };
          }
          return { ...t, remainingSec: t.remainingSec - 1 };
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [liveVoice.isLiveActive, setTimers, settings.autoSpeak, speech]);

  const appendAssistantMessage = useCallback(
    (msg: Omit<ChatMessage, 'id' | 'role' | 'timestamp'>) => {
      const full: ChatMessage = {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        timestamp: Date.now(),
        ...msg,
      };
      setMessages((prev) => [...prev.slice(-40), full]);
      cloud.persistMessage(full);
      if (settings.autoSpeak && msg.content && !msg.isError && !liveVoice.isLiveActive) {
        speech.speak(msg.content);
      }
      return full.id;
    },
    [cloud, liveVoice.isLiveActive, setMessages, settings.autoSpeak, speech],
  );

  const handleSendCommand = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      lastUserPromptRef.current = text;
      setErrorBanner(null);
      speech.stopSpeaking();

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev.slice(-40), userMsg]);
      cloud.persistMessage(userMsg);

      // 1. Check fast local intents (camera, timers, todos, notes, quick open)
      const localIntent = detectLocalVoiceIntent(text);
      if (localIntent) {
        if (localIntent.type === 'camera') {
          setActiveTab('camera');
          setPendingCaptureRequest({
            facingMode: localIntent.selfie ? 'user' : 'environment',
            nonce: Date.now(),
          });
          appendAssistantMessage({
            content: localIntent.selfie
              ? 'Switching to front optical sensor for a selfie, boss. Smile in 3, 2, 1.'
              : 'Activating camera sensor for your photo, boss. Hold steady for the countdown.',
            modelLabel: 'Optical Sensor',
          });
          return;
        }
        if (localIntent.type === 'tab') {
          setActiveTab(localIntent.tab);
          appendAssistantMessage({
            content: `Opening the ${localIntent.tab} module now, boss.`,
            modelLabel: 'HUD Router',
          });
          return;
        }
        if (localIntent.type === 'timer') {
          setTimers((prev) => [
            {
              id: `${Date.now()}`,
              label: localIntent.label,
              durationSec: localIntent.seconds,
              remainingSec: localIntent.seconds,
              running: true,
              completed: false,
            },
            ...prev,
          ]);
          appendAssistantMessage({
            content: `Timer set for ${formatDuration(localIntent.seconds)}, boss. I will chime when time is up.`,
            modelLabel: 'Chronometer',
          });
          return;
        }
        if (localIntent.type === 'todo_add') {
          setTodosSynced((prev) => [
            { id: `${Date.now()}`, text: localIntent.text, done: false },
            ...prev,
          ]);
          appendAssistantMessage({
            content: `Added "${localIntent.text}" to your mission to-do list, boss.`,
            modelLabel: 'Task Matrix',
          });
          return;
        }
        if (localIntent.type === 'note_add') {
          setNotesSynced((prev) => [
            {
              id: `${Date.now()}`,
              title: localIntent.title,
              body: localIntent.body,
              updatedAt: Date.now(),
            },
            ...prev,
          ]);
          appendAssistantMessage({
            content: `Note saved in memory, sir: "${localIntent.body}".`,
            modelLabel: 'Memory Bank',
          });
          return;
        }
        if (localIntent.type === 'reminder_add') {
          setRemindersSynced((prev) => [
            {
              id: `${Date.now()}`,
              text: localIntent.text,
              timeLabel: localIntent.timeLabel,
              triggered: false,
            },
            ...prev,
          ]);
          appendAssistantMessage({
            content: `Reminder logged for ${localIntent.timeLabel}: "${localIntent.text}", boss.`,
            modelLabel: 'Scheduler',
          });
          return;
        }
        if (localIntent.type === 'calculate') {
          appendAssistantMessage({
            content: `Easy math for an arc-powered brain, boss: \`${localIntent.expression} = ${localIntent.value}\`.`,
            modelLabel: 'Math Unit',
          });
          return;
        }
      }

      const quickOpen = parseQuickOpenCommand(text);
      if (quickOpen) {
        const target = resolveTarget(quickOpen.name, quickOpen.query);
        launchTargetInBrowser(target);
        appendAssistantMessage({
          content: target.query
            ? `Opening ${target.displayName} for "${target.query}", boss.`
            : `Opening ${target.displayName}, boss.`,
          targetAction: target,
          modelLabel: 'App Launcher',
        });
        return;
      }

      // 2. Check offline state before calling Gemini
      if (!telemetry.isOnline) {
        const offlineMsg =
          'No internet connection detected, boss. Local timers, notes, calculator, and saved history still work while offline.';
        setErrorBanner(offlineMsg);
        appendAssistantMessage({ content: offlineMsg, isError: true });
        return;
      }

      // 3. Stream from Gemini backend
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsThinking(true);
      const assistantId = `a-${Date.now()}`;
      const modelLabel = settings.deepThink ? 'Deep Think' : 'Hydrogen Fast';

      const initialAssistantMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        modelLabel,
      };
      setMessages((prev) => [...prev.slice(-40), initialAssistantMsg]);

      let fullReply = '';

      try {
        await streamChatMessage(
          {
            message: text,
            history: messages.slice(-12).map((m) => ({ role: m.role, content: m.content })),
            deepThink: settings.deepThink,
            humorLevel: settings.humorLevel,
            humorBalance: effectiveHumorBalance,
            language: settings.language,
          },
          {
            onDelta: (delta) => {
              fullReply += delta;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: fullReply } : m)),
              );
            },
            onTarget: (target) => {
              launchTargetInBrowser(target);
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, targetAction: target } : m)),
              );
            },
            onSources: (sources) => {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, sources } : m)),
              );
            },
            onDone: () => {
              setIsThinking(false);
              if (fullReply.trim()) {
                cloud.persistMessage({
                  ...initialAssistantMsg,
                  content: fullReply,
                });
              }
              if (settings.autoSpeak && fullReply.trim() && !liveVoice.isLiveActive) {
                speech.speak(fullReply);
              }
            },
            onError: (errMsg) => {
              setIsThinking(false);
              setErrorBanner(errMsg);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: errMsg, isError: true }
                    : m,
                ),
              );
            },
          },
          controller.signal,
        );
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Unable to reach J.A.R.V.I.S server.';
        setIsThinking(false);
        setErrorBanner(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: msg, isError: true } : m,
          ),
        );
      }
    },
    [
      appendAssistantMessage,
      cloud,
      liveVoice.isLiveActive,
      messages,
      setMessages,
      setNotesSynced,
      setRemindersSynced,
      setTimers,
      setTodosSynced,
      settings.autoSpeak,
      settings.deepThink,
      settings.humorLevel,
      effectiveHumorBalance,
      settings.language,
      speech,
      telemetry.isOnline,
    ],
  );

  handleCommandRef.current = handleSendCommand;

  const handleToggleMic = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(18);
    }

    if (liveVoice.isLiveActive) {
      liveVoice.stopLive();
      return;
    }

    if (speech.isSpeaking) {
      speech.stopSpeaking();
    }

    if (speech.isListening) {
      speech.stopListening();
      audioAnalyzer.stopMicAnalyzer();
      return;
    }

    setShowMicExplain(false);
    const audioOk = await audioAnalyzer.startMicAnalyzer();
    const recOk = speech.startListening(settings.wakeWordEnabled);
    if (!audioOk && !recOk) {
      setShowMicExplain(true);
    }
  };

  const handleToggleLiveVoice = () => {
    if (liveVoice.isLiveActive) {
      liveVoice.stopLive();
      return;
    }
    if (speech.isListening) {
      speech.stopListening();
      audioAnalyzer.stopMicAnalyzer();
    }
    if (speech.isSpeaking) {
      speech.stopSpeaking();
    }
    void liveVoice.startLive();
  };

  const reactorState: ReactorState = isThinking
    ? 'thinking'
    : liveVoice.isModelSpeaking || speech.isSpeaking
    ? 'speaking'
    : liveVoice.isLiveActive || speech.isListening
    ? 'listening'
    : 'idle';

  const reactorIntensity =
    reactorState === 'speaking'
      ? liveVoice.isModelSpeaking
        ? 0.72
        : speech.speakingPulse
      : reactorState === 'listening'
      ? liveVoice.isLiveActive
        ? Math.max(0.28, liveVoice.micLevel * 2.2)
        : Math.max(0.25, audioAnalyzer.volumeLevel * 1.8)
      : 0.2;

  const updateSettings = (patch: Partial<JarvisSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      cloud.persistSettings(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    cloud.clearCloudData({
      messages: messages.map((m) => m.id),
      todos: todos.map((t) => t.id),
      notes: notes.map((n) => n.id),
      reminders: reminders.map((r) => r.id),
    });
    setMessages([WELCOME_MESSAGE]);
    setPhotos([]);
    setTimers([]);
    setReminders([]);
    setTodos([]);
    setNotes([]);
  };

  return (
    <div className="min-h-screen bg-black hud-grid-bg text-[#E6FAFF] flex flex-col pb-20">
      {/* TOP HUD BAR */}
      <header className="w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3 pb-2 flex flex-wrap items-center justify-between gap-3 border-b border-[#00B8D4]/25">
        {/* Top-left: J.A.R.V.I.S + animated loading bar */}
        <div className="min-w-[140px]">
          <h1 className="font-hud text-xl sm:text-2xl font-bold tracking-[0.24em] text-[#7DF9FF] hud-glow-text">
            J.A.R.V.I.S
          </h1>
          <div className="relative h-1.5 w-36 bg-[#041822] border border-[#00B8D4]/40 overflow-hidden mt-1">
            <span className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-[#7DF9FF] to-transparent animate-hud-sweep" />
          </div>
        </div>

        {/* Top-center: • SYSTEM ONLINE • in angled frame */}
        <div
          className={`hud-frame px-5 py-1.5 text-center ${
            telemetry.isOnline ? 'text-[#7DF9FF]' : 'text-amber-300 border-amber-400/50'
          }`}
        >
          <span className="font-hud text-xs sm:text-sm tracking-[0.2em] uppercase whitespace-nowrap">
            • {telemetry.isOnline ? 'SYSTEM ONLINE' : 'OFFLINE MODE'} •
          </span>
        </div>

        {/* Top-right: Cloud Sync / Sign-In + live day, date, 12-hour clock */}
        <div className="flex items-center gap-3">
          {cloud.user ? (
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              title={`Signed in as ${cloud.user.displayName || cloud.user.email}`}
              className="min-h-[38px] px-2.5 inline-flex items-center gap-1.5 bg-[#031018] border border-[#00B8D4]/45 text-xs font-hud text-[#7DF9FF] hud-chamfer-sm"
            >
              <Cloud className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {cloud.user.displayName?.split(' ')[0] || 'Synced'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void cloud.signInWithGoogle()}
              disabled={cloud.isSigningIn}
              data-testid="header-signin-btn"
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 bg-[#041822] hover:bg-[#082B3D] border border-[#00B8D4]/55 text-xs font-hud uppercase text-[#7DF9FF] hud-chamfer-sm whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              {cloud.isSigningIn ? 'Signing in...' : 'Sign In'}
            </button>
          )}

          <div className="text-right font-mono-hud leading-tight">
            <p className="text-[11px] tracking-[0.18em] text-[#7DF9FF]">
              {telemetry.day} · {telemetry.dateStr}
            </p>
            <p className="text-sm sm:text-base font-semibold text-[#E6FAFF]" data-testid="hud-clock">
              {telemetry.timeStr}
            </p>
          </div>
        </div>
      </header>

      {/* MAIN HUD WORKSPACE */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-3">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_260px] gap-4 items-start">
          {/* LEFT PANEL: Desktop Hero Callout + Large Mic Button */}
          <aside className="order-3 lg:order-1 flex flex-col gap-3">
            <div className="hud-frame p-4 space-y-4">
              <div className="space-y-1">
                <p className="font-hud text-[11px] tracking-[0.2em] text-[#00B8D4] uppercase">
                  Make Your Own
                </p>
                <p className="font-hud text-2xl font-bold tracking-[0.16em] text-[#7DF9FF] hud-glow-text">
                  JARVIS
                </p>
                <p className="font-hud text-xs tracking-[0.22em] text-[#B9F2FF] uppercase">
                  Voice Assistant
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleToggleMic()}
                aria-label={
                  liveVoice.isLiveActive
                    ? 'Stop Live Voice'
                    : speech.isListening
                    ? 'Stop voice listening'
                    : 'Activate voice microphone'
                }
                data-testid="primary-mic-button"
                className={`w-full min-h-[64px] px-4 py-3 flex items-center justify-center gap-3 font-hud text-sm tracking-widest uppercase hud-chamfer-sm border transition-all active:scale-[0.98] ${
                  liveVoice.isLiveActive || speech.isListening
                    ? 'bg-[#7DF9FF]/25 border-[#7DF9FF] text-white shadow-[0_0_24px_rgba(125,249,255,0.45)]'
                    : 'bg-[#041C28] hover:bg-[#082B3D] border-[#00B8D4]/70 text-[#7DF9FF]'
                }`}
              >
                {liveVoice.isLiveActive || speech.isListening ? (
                  <>
                    <MicOff className="w-6 h-6 text-[#7DF9FF]" aria-hidden="true" />
                    {liveVoice.isLiveActive ? 'Live Active...' : 'Listening...'}
                  </>
                ) : (
                  <>
                    <Mic className="w-6 h-6 text-[#7DF9FF]" aria-hidden="true" />
                    Tap to Speak
                  </>
                )}
              </button>

              <p className="text-xs text-[#8AD8E8]">
                {liveVoice.isLiveActive
                  ? 'Gemini 3.8 Live bidirectional audio connected.'
                  : settings.wakeWordEnabled
                  ? 'Wake phrase active: say "Hey Jarvis" anytime.'
                  : 'Tap mic to speak, start Live Voice, or type below.'}
              </p>

              {(showMicExplain || audioAnalyzer.micPermissionError || speech.speechError) && (
                <div role="alert" className="bg-amber-950/50 border border-amber-400/50 p-2.5 text-xs text-amber-100 space-y-2">
                  <div className="flex items-start gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <span>
                      {audioAnalyzer.micPermissionError ||
                        speech.speechError ||
                        'Microphone access lets J.A.R.V.I.S hear your voice and animate the live waveform. Allow mic access in Chrome or type commands below.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleMic()}
                    className="min-h-[34px] px-2.5 inline-flex items-center gap-1 border border-amber-300/60 font-hud text-[10px] uppercase"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry Mic
                  </button>
                </div>
              )}

              <div className="pt-1 border-t border-[#00B8D4]/20">
                <PWAInstallButton compact />
              </div>
            </div>
          </aside>

          {/* CENTER STAGE: Arc Reactor + Active Module */}
          <section className="order-1 lg:order-2 space-y-4 min-w-0">
            <div className="flex flex-col items-center justify-center py-2">
              <ArcReactor
                state={reactorState}
                intensity={reactorIntensity}
                size={activeTab === 'talk' ? 'lg' : 'sm'}
                onTap={() => void handleToggleMic()}
              />
            </div>

            {/* Mobile Portrait Status Chips (visible < lg) */}
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 lg:hidden"
              aria-label="Compact system status"
            >
              <div className="hud-frame px-2.5 py-1.5 flex items-center justify-between text-xs font-mono-hud">
                <span className="text-[#8AD8E8]">PWR</span>
                <span className="text-[#7DF9FF]">
                  {telemetry.batteryPct}%{telemetry.batteryEstimated ? ' est.' : ''}
                </span>
              </div>
              <div className="hud-frame px-2.5 py-1.5 flex items-center justify-between text-xs font-mono-hud">
                <span className="text-[#8AD8E8]">SYS</span>
                <span className="text-[#7DF9FF]">Nominal</span>
              </div>
              <div className="hud-frame px-2.5 py-1.5 flex items-center justify-between text-xs font-mono-hud">
                <span className="text-[#8AD8E8]">NET</span>
                <span className={telemetry.isOnline ? 'text-[#7DF9FF]' : 'text-amber-300'}>
                  {telemetry.isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              <div className="hud-frame px-2.5 py-1.5 flex items-center justify-between text-xs font-mono-hud">
                <span className="text-[#8AD8E8]">MIC</span>
                <span className="text-[#7DF9FF]">
                  {liveVoice.isLiveActive || speech.isListening || speech.isSpeaking
                    ? 'Active'
                    : 'Idle'}
                </span>
              </div>
            </div>

            {activeTab === 'talk' && (
              <TalkView
                messages={messages}
                isThinking={isThinking}
                isSpeaking={speech.isSpeaking}
                interimCaption={speech.interimCaption}
                deepThink={settings.deepThink}
                language={settings.language}
                liveStatus={liveVoice.status}
                isLiveActive={liveVoice.isLiveActive}
                isLiveSpeaking={liveVoice.isModelSpeaking}
                liveUserTranscript={liveVoice.userTranscript}
                liveModelTranscript={liveVoice.modelTranscript}
                liveError={liveVoice.error}
                onToggleLiveVoice={handleToggleLiveVoice}
                onToggleDeepThink={() => updateSettings({ deepThink: !settings.deepThink })}
                onSendMessage={(txt) => void handleSendCommand(txt)}
                onStopSpeaking={speech.stopSpeaking}
                errorBanner={errorBanner}
                onRetryLast={() => {
                  if (lastUserPromptRef.current) {
                    void handleSendCommand(lastUserPromptRef.current);
                  }
                }}
                timers={timers}
                setTimers={setTimers}
                reminders={reminders}
                setReminders={setRemindersSynced}
                todos={todos}
                setTodos={setTodosSynced}
                notes={notes}
                setNotes={setNotesSynced}
                authUser={cloud.user}
                workspaceAccessToken={cloud.driveAccessToken}
                isSigningIn={cloud.isSigningIn}
                authError={cloud.authError}
                onAuthorizeWorkspace={() => void cloud.signInWithGoogle()}
                requestedUtilityTab={requestedUtilityTab}
                onAskJarvisWithTasks={(listTitle, taskItems: GoogleTaskItem[]) => {
                  const formatted = taskItems
                    .slice(0, 30)
                    .map((t) => {
                      const status = t.status === 'completed' ? '[Done]' : '[Pending]';
                      const due = formatTaskDueLabel(t.due);
                      const duePart = due ? ` (Due ${due})` : '';
                      const notesPart = t.notes ? ` — ${t.notes}` : '';
                      return `- ${status} ${t.title}${duePart}${notesPart}`;
                    })
                    .join('\n');
                  void handleSendCommand(
                    `Review my Google Tasks list "${listTitle}" and give me a prioritized tactical briefing:\n\n${formatted}`,
                  );
                }}
              />
            )}

            {activeTab === 'study' && (
              <StudyView language={settings.language} deepThink={settings.deepThink} />
            )}

            {activeTab === 'build' && <BuildView deepThink={settings.deepThink} />}

            {activeTab === 'camera' && (
              <CameraView
                photos={photos}
                setPhotos={setPhotos}
                pendingCaptureRequest={pendingCaptureRequest}
                onCaptureHandled={() => setPendingCaptureRequest(null)}
                humorLevel={settings.humorLevel}
                humorBalance={effectiveHumorBalance}
                language={settings.language}
                deepThink={settings.deepThink}
                onSpeakFeedback={(txt) => {
                  if (settings.autoSpeak && !liveVoice.isLiveActive) speech.speak(txt);
                }}
              />
            )}

            {activeTab === 'plans' && <PlansView deepThink={settings.deepThink} />}

            {activeTab === 'drive' && (
              <DriveView
                authUser={cloud.user}
                driveAccessToken={cloud.driveAccessToken}
                isSigningIn={cloud.isSigningIn}
                authError={cloud.authError}
                notes={notes}
                onAuthorizeDrive={() => void cloud.signInWithGoogle()}
                onAskJarvisWithFile={(fileName, content) => {
                  setActiveTab('talk');
                  const snippet = content.slice(0, 6000);
                  void handleSendCommand(
                    `Summarize and highlight the key points from my Google Drive file "${fileName}":\n\n${snippet}`,
                  );
                }}
              />
            )}

            {activeTab === 'map' && <MapView />}

            {activeTab === 'diagnostic' && (
              <DiagnosticsView
                authUser={cloud.user}
                accessToken={cloud.driveAccessToken}
                notesCount={notes.length}
                todosCount={todos.length}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                onUpdateSettings={updateSettings}
                onTestVoice={() =>
                  speech.speak(
                    'Voice synthesis calibrated and ready for your command, boss.',
                  )
                }
                onClearHistory={handleClearHistory}
                authUser={cloud.user}
                driveAccessToken={cloud.driveAccessToken}
                isSigningIn={cloud.isSigningIn}
                authError={cloud.authError}
                cloudSynced={cloud.cloudSynced}
                onSignIn={() => void cloud.signInWithGoogle()}
                onSignOut={() => void cloud.signOutUser()}
                onOpenDrive={() => setActiveTab('drive')}
                onOpenTasks={() => {
                  setActiveTab('talk');
                  setRequestedUtilityTab({ tab: 'gtasks', nonce: Date.now() });
                }}
              />
            )}
          </section>

          {/* RIGHT PANEL: SYSTEM STATUS */}
          <aside className="hidden lg:block order-3">
            <div className="hud-frame p-4 space-y-3" data-testid="system-status-panel">
              <h2 className="font-hud text-xs tracking-[0.2em] uppercase text-[#7DF9FF] border-b border-[#00B8D4]/30 pb-2">
                System Status
              </h2>

              <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5 text-sm">
                <div className="flex items-center justify-between bg-[#031018] border border-[#00B8D4]/25 px-3 py-2">
                  <span className="flex items-center gap-2 text-[#8AD8E8]">
                    <BatteryCharging className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
                    Power Core
                  </span>
                  <span className="font-mono-hud text-[#7DF9FF]">
                    {telemetry.batteryPct}%{telemetry.batteryEstimated ? ' est.' : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-[#031018] border border-[#00B8D4]/25 px-3 py-2">
                  <span className="flex items-center gap-2 text-[#8AD8E8]">
                    <Activity className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
                    Systems
                  </span>
                  <span className="font-mono-hud text-[#7DF9FF]">Nominal</span>
                </div>

                <div className="flex items-center justify-between bg-[#031018] border border-[#00B8D4]/25 px-3 py-2">
                  <span className="flex items-center gap-2 text-[#8AD8E8]">
                    <Wifi className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
                    Network
                  </span>
                  <span
                    className={`font-mono-hud ${
                      telemetry.isOnline ? 'text-[#7DF9FF]' : 'text-amber-300'
                    }`}
                  >
                    {telemetry.isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-[#031018] border border-[#00B8D4]/25 px-3 py-2">
                  <span className="flex items-center gap-2 text-[#8AD8E8]">
                    <Radio className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
                    Voice Module
                  </span>
                  <span className="font-mono-hud text-[#7DF9FF]">
                    {liveVoice.isLiveActive
                      ? 'Live 3.8'
                      : speech.isListening || speech.isSpeaking
                      ? 'Active'
                      : 'Idle'}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* BOTTOM HUD TELEMETRY BAR (CPU/RAM/NET · Audio Waveform · CONNECTED) */}
        <footer className="mt-4 pt-3 border-t border-[#00B8D4]/25 flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Bottom-left: CPU, RAM, NET */}
          <div
            className="hud-frame px-3.5 py-2 flex flex-wrap items-center gap-4 text-xs font-mono-hud text-[#8AD8E8]"
            data-testid="hardware-telemetry"
          >
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#7DF9FF]" aria-hidden="true" />
              CPU: <strong className="text-[#7DF9FF]">{telemetry.cpuPct}% est.</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-[#7DF9FF]" aria-hidden="true" />
              RAM: <strong className="text-[#7DF9FF]">{telemetry.ramLabel}</strong>
            </span>
            <span>
              NET: <strong className="text-[#7DF9FF]">{telemetry.netLabel}</strong>
            </span>
          </div>

          {/* Bottom-center: Live Audio Waveform */}
          <WaveformVisualizer
            frequencyData={audioAnalyzer.frequencyData}
            isActive={audioAnalyzer.micActive || liveVoice.isLiveActive}
            isSpeaking={speech.isSpeaking || liveVoice.isModelSpeaking}
          />

          {/* Bottom-right: CONNECTED + Wifi Icon */}
          <div className="hud-frame px-4 py-2 inline-flex items-center gap-2">
            {telemetry.isOnline ? (
              <Wifi className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-300" aria-hidden="true" />
            )}
            <span
              className={`font-hud text-xs tracking-[0.18em] ${
                telemetry.isOnline ? 'text-[#7DF9FF]' : 'text-amber-300'
              }`}
            >
              {telemetry.isOnline ? 'CONNECTED' : 'OFFLINE'}
            </span>
          </div>
        </footer>
      </main>

      <BottomTabBar activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}

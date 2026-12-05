import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  AudioLines,
  ExternalLink,
  FileAudio,
  ListTodo,
  Loader2,
  Mic,
  PhoneOff,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { LiveConnectionStatus } from '../hooks/useLiveVoice';
import { transcribeAudioClip } from '../services/api';
import type { GoogleTaskItem } from '../services/googleTasks';
import type {
  ChatMessage,
  LanguageCode,
  NoteItem,
  ReminderItem,
  TimerItem,
  TodoItem,
} from '../types/jarvis';
import { launchTargetInBrowser } from '../utils/appTargets';
import { MarkdownMathRenderer } from './MarkdownMathRenderer';
import { UtilitiesPanel, type UtilSubTab } from './UtilitiesPanel';

interface TalkViewProps {
  messages: ChatMessage[];
  isThinking: boolean;
  isSpeaking: boolean;
  interimCaption: string;
  deepThink: boolean;
  language: LanguageCode;
  liveStatus: LiveConnectionStatus;
  isLiveActive: boolean;
  isLiveSpeaking: boolean;
  liveUserTranscript: string;
  liveModelTranscript: string;
  liveError: string | null;
  onToggleLiveVoice: () => void;
  onToggleDeepThink: () => void;
  onSendMessage: (text: string) => void;
  onStopSpeaking: () => void;
  errorBanner: string | null;
  onRetryLast: () => void;
  timers: TimerItem[];
  setTimers: React.Dispatch<React.SetStateAction<TimerItem[]>>;
  reminders: ReminderItem[];
  setReminders: React.Dispatch<React.SetStateAction<ReminderItem[]>>;
  todos: TodoItem[];
  setTodos: React.Dispatch<React.SetStateAction<TodoItem[]>>;
  notes: NoteItem[];
  setNotes: React.Dispatch<React.SetStateAction<NoteItem[]>>;
  authUser: User | null;
  workspaceAccessToken: string | null;
  isSigningIn: boolean;
  authError: string | null;
  onAuthorizeWorkspace: () => void;
  onAskJarvisWithTasks: (listTitle: string, tasks: GoogleTaskItem[]) => void;
  requestedUtilityTab?: { tab: UtilSubTab; nonce: number } | null;
}

const QUICK_PROMPTS = [
  'Open YouTube',
  'Click a photo',
  'Solve 2x + 6 = 14',
  'Set a timer for 2 minutes',
];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read audio data.'));
    reader.readAsDataURL(blob);
  });
}

export const TalkView: React.FC<TalkViewProps> = ({
  messages,
  isThinking,
  isSpeaking,
  interimCaption,
  deepThink,
  language,
  liveStatus,
  isLiveActive,
  isLiveSpeaking,
  liveUserTranscript,
  liveModelTranscript,
  liveError,
  onToggleLiveVoice,
  onToggleDeepThink,
  onSendMessage,
  onStopSpeaking,
  errorBanner,
  onRetryLast,
  timers,
  setTimers,
  reminders,
  setReminders,
  todos,
  setTodos,
  notes,
  setNotes,
  authUser,
  workspaceAccessToken,
  isSigningIn,
  authError,
  onAuthorizeWorkspace,
  onAskJarvisWithTasks,
  requestedUtilityTab,
}) => {
  const [inputText, setInputText] = useState('');
  const [showUtilities, setShowUtilities] = useState(false);
  const [utilityTabRequest, setUtilityTabRequest] = useState<{
    tab: UtilSubTab;
    nonce: number;
  } | null>(null);
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (requestedUtilityTab) {
      setShowUtilities(true);
      setUtilityTabRequest(requestedUtilityTab);
    }
  }, [requestedUtilityTab]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isThinking) return;
    setInputText('');
    onSendMessage(trimmed);
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const runAudioTranscription = async (blob: Blob, mimeType: string) => {
    setIsTranscribing(true);
    setTranscribeError(null);
    try {
      const dataUrl = await blobToBase64(blob);
      const transcript = await transcribeAudioClip({
        audioBase64: dataUrl,
        mimeType: mimeType || blob.type || 'audio/webm',
        language,
      });
      if (transcript) {
        setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
      } else {
        setTranscribeError('No clear speech detected in the audio clip.');
      }
    } catch (err) {
      setTranscribeError(
        err instanceof Error ? err.message : 'Audio transcription failed.',
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleToggleRecordTranscribe = async () => {
    setTranscribeError(null);
    if (isRecordingClip) {
      mediaRecorderRef.current?.stop();
      setIsRecordingClip(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setTranscribeError('Audio recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeCandidate = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mimeCandidate
        ? new MediaRecorder(stream, { mimeType: mimeCandidate })
        : new MediaRecorder(stream);

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size > 0) {
          void runAudioTranscription(blob, recorder.mimeType || 'audio/webm');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingClip(true);
    } catch (err) {
      setTranscribeError(
        err instanceof Error ? err.message : 'Could not access microphone for recording.',
      );
    }
  };

  const handleUploadAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await runAudioTranscription(file, file.type || 'audio/mp3');
  };

  const latestAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="space-y-3">
      {/* Live Voice Real-Time Session Panel */}
      {(isLiveActive || liveError) && (
        <div
          className={`hud-frame px-4 py-3 space-y-2 border ${
            liveError ? 'border-rose-400/60 bg-rose-950/35' : 'border-[#7DF9FF]/70 bg-[#041D2A]/85'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AudioLines
                className={`w-4 h-4 shrink-0 ${
                  liveError
                    ? 'text-rose-300'
                    : isLiveSpeaking
                    ? 'text-[#7DF9FF] animate-pulse'
                    : 'text-emerald-300'
                }`}
                aria-hidden="true"
              />
              <span className="font-hud text-xs uppercase tracking-wider text-[#7DF9FF]">
                {liveStatus === 'connecting'
                  ? 'Connecting Live Voice...'
                  : liveStatus === 'connected'
                  ? isLiveSpeaking
                    ? 'Live Voice · J.A.R.V.I.S Speaking'
                    : 'Live Voice · Listening (Bidirectional)'
                  : 'Live Voice'}
              </span>
            </div>
            {isLiveActive && (
              <button
                type="button"
                onClick={onToggleLiveVoice}
                className="min-h-[36px] px-3 inline-flex items-center gap-1.5 bg-rose-950/60 border border-rose-400/60 text-rose-100 text-xs font-hud uppercase hud-chamfer-sm"
              >
                <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                End Live
              </button>
            )}
          </div>

          {liveError && <p className="text-xs text-rose-200 break-words">{liveError}</p>}

          {isLiveActive && (liveUserTranscript || liveModelTranscript) && (
            <div className="space-y-1 text-xs border-t border-[#00B8D4]/25 pt-2">
              {liveUserTranscript && (
                <p className="text-[#B9F2FF] break-words">
                  <strong className="font-hud uppercase text-[#7DF9FF] mr-1.5">You:</strong>
                  {liveUserTranscript}
                </p>
              )}
              {liveModelTranscript && (
                <p className="text-[#E6FAFF] break-words">
                  <strong className="font-hud uppercase text-[#7DF9FF] mr-1.5">J.A.R.V.I.S:</strong>
                  {liveModelTranscript}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Standard Voice Captions Bar */}
      {!isLiveActive && (interimCaption || isSpeaking) && (
        <div className="hud-frame px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-hud tracking-widest text-[#00B8D4] uppercase">
              {interimCaption ? 'Live Voice Input' : 'J.A.R.V.I.S Speaking'}
            </p>
            <p className="text-sm text-[#E6FAFF] truncate">
              {interimCaption || latestAssistant?.content || ''}
            </p>
          </div>
          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="min-h-[40px] px-3 inline-flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/60 text-amber-200 text-xs font-hud uppercase hud-chamfer-sm shrink-0"
            >
              <VolumeX className="w-4 h-4" aria-hidden="true" />
              Interrupt
            </button>
          )}
        </div>
      )}

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => onSendMessage(qp)}
              className="min-h-[38px] px-3 py-1 bg-[#04141D] hover:bg-[#082433] border border-[#00B8D4]/35 text-[#8BE8F7] text-xs font-medium hud-chamfer-sm transition-colors whitespace-nowrap"
            >
              {qp}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleLiveVoice}
            aria-pressed={isLiveActive}
            data-testid="live-voice-toggle"
            className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-hud uppercase hud-chamfer-sm border [border-style:groove] transition-colors whitespace-nowrap ${
              isLiveActive
                ? 'bg-emerald-500/20 border-emerald-300 text-emerald-100 shadow-[0_0_16px_rgba(52,211,153,0.3)]'
                : 'bg-[#176392] hover:bg-[#1E7BB3] border-[#00B8D4]/45 text-[#7DF9FF]'
            }`}
          >
            {isLiveActive ? (
              <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {liveStatus === 'connecting'
              ? 'Connecting...'
              : isLiveActive
              ? 'Live Voice: ON'
              : 'Live Voice'}
          </button>

          <button
            type="button"
            onClick={onToggleDeepThink}
            aria-pressed={deepThink}
            className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-hud uppercase hud-chamfer-sm border transition-colors whitespace-nowrap ${
              deepThink
                ? 'bg-[#7DF9FF]/20 border-[#7DF9FF] text-[#7DF9FF]'
                : 'bg-[#031018] border-[#00B8D4]/35 text-[#7CB7C5]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Deep Think: {deepThink ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (showUtilities && utilityTabRequest?.tab === 'gtasks') {
                setShowUtilities(false);
              } else {
                setShowUtilities(true);
                setUtilityTabRequest({ tab: 'gtasks', nonce: Date.now() });
              }
            }}
            aria-expanded={showUtilities && utilityTabRequest?.tab === 'gtasks'}
            data-testid="talk-tasks-toggle"
            className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-hud uppercase hud-chamfer-sm border transition-colors whitespace-nowrap ${
              showUtilities && utilityTabRequest?.tab === 'gtasks'
                ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
                : 'bg-[#031018] hover:bg-[#06202E] border-[#00B8D4]/40 text-[#7DF9FF]'
            }`}
          >
            <ListTodo className="w-3.5 h-3.5" aria-hidden="true" />
            Google Tasks
          </button>

          <button
            type="button"
            onClick={() => setShowUtilities((v) => !v)}
            aria-expanded={showUtilities}
            className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-hud uppercase hud-chamfer-sm border transition-colors whitespace-nowrap ${
              showUtilities
                ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
                : 'bg-[#031018] border-[#00B8D4]/35 text-[#7CB7C5]'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
            Utilities
          </button>
        </div>
      </div>

      {showUtilities && (
        <UtilitiesPanel
          timers={timers}
          setTimers={setTimers}
          reminders={reminders}
          setReminders={setReminders}
          todos={todos}
          setTodos={setTodos}
          notes={notes}
          setNotes={setNotes}
          authUser={authUser}
          workspaceAccessToken={workspaceAccessToken}
          isSigningIn={isSigningIn}
          authError={authError}
          onAuthorizeWorkspace={onAuthorizeWorkspace}
          onAskJarvisWithTasks={onAskJarvisWithTasks}
          requestedSubTab={utilityTabRequest}
        />
      )}

      {/* Friendly Error Banner with Retry */}
      {errorBanner && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 bg-rose-950/50 border border-rose-400/50 px-4 py-3 text-sm text-rose-100 hud-chamfer-sm"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={onRetryLast}
            className="min-h-[40px] px-3 inline-flex items-center gap-1.5 bg-rose-500/20 border border-rose-300/60 text-rose-100 text-xs font-hud uppercase hud-chamfer-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {transcribeError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 bg-amber-950/50 border border-amber-400/50 px-3.5 py-2.5 text-xs text-amber-100 hud-chamfer-sm"
        >
          <span>{transcribeError}</span>
          <button
            type="button"
            onClick={() => setTranscribeError(null)}
            className="font-hud uppercase text-[10px] underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Conversation Log */}
      <div
        className="hud-frame p-3 sm:p-4 max-h-[340px] lg:max-h-[380px] overflow-y-auto space-y-3"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="text-center py-6 space-y-1">
            <p className="font-hud text-sm text-[#7DF9FF]">Awaiting directive, boss.</p>
            <p className="text-sm text-[#84C9D9]">
              Say &ldquo;Hey Jarvis&rdquo;, tap the Arc Reactor, or type a command below.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`p-3 border ${
                msg.role === 'user'
                  ? 'ml-6 sm:ml-12 bg-[#061D29]/80 border-[#7DF9FF]/40'
                  : msg.isError
                  ? 'mr-4 bg-rose-950/35 border-rose-400/40'
                  : 'mr-4 sm:mr-10 bg-[#020B11]/90 border-[#00B8D4]/30'
              } hud-chamfer-sm`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-hud text-[10px] tracking-widest uppercase text-[#7DF9FF]">
                  {msg.role === 'user' ? 'Boss' : 'J.A.R.V.I.S'}
                  {msg.modelLabel ? ` · ${msg.modelLabel}` : ''}
                </span>
                <span className="font-mono-hud text-[10px] text-[#6DB3C4]">
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {msg.role === 'assistant' ? (
                <MarkdownMathRenderer content={msg.content || (isThinking ? 'Processing...' : '')} />
              ) : (
                <p className="text-[15px] text-[#E6FAFF]">{msg.content}</p>
              )}

              {msg.targetAction && (
                <div className="mt-2.5 pt-2 border-t border-[#00B8D4]/25 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono-hud text-[#8BE8F7]">
                    Target Ready: {msg.targetAction.displayName}
                    {msg.targetAction.query ? ` (${msg.targetAction.query})` : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => launchTargetInBrowser(msg.targetAction!)}
                      className="min-h-[38px] px-3 inline-flex items-center gap-1.5 bg-[#00B8D4]/25 border border-[#7DF9FF]/60 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      Launch {msg.targetAction.displayName}
                    </button>
                  </div>
                </div>
              )}

              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-[#00B8D4]/20 space-y-1">
                  <p className="text-[10px] font-hud uppercase tracking-wider text-[#6DB3C4]">
                    Verified Sources
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {msg.sources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#7DF9FF] underline underline-offset-2 hover:text-white"
                      >
                        {src.title}
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {/* Text & Audio Transcription Input Bar */}
      <form onSubmit={handleSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <label htmlFor="jarvis-command-input" className="sr-only">
          Message J.A.R.V.I.S
        </label>
        <input
          id="jarvis-command-input"
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={
            isTranscribing
              ? 'Transcribing audio clip...'
              : 'Ask Jarvis, open an app, or transcribe audio...'
          }
          className="flex-1 min-w-[200px] min-h-[48px] bg-[#031018] border border-[#00B8D4]/45 px-4 text-[15px] text-[#E6FAFF] placeholder:text-[#5E99A8] focus:outline-none focus:border-[#7DF9FF] hud-chamfer-sm"
        />

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleToggleRecordTranscribe()}
            disabled={isTranscribing || isLiveActive}
            aria-label={isRecordingClip ? 'Stop recording audio' : 'Record audio to transcribe'}
            title={isRecordingClip ? 'Stop & Transcribe' : 'Record & Transcribe'}
            data-testid="transcribe-record-btn"
            className={`min-h-[48px] min-w-[48px] px-3 flex items-center justify-center border hud-chamfer-sm transition-colors ${
              isRecordingClip
                ? 'bg-rose-500/25 border-rose-400 text-rose-100 animate-pulse'
                : 'bg-[#031018] hover:bg-[#07202D] border-[#00B8D4]/45 text-[#7DF9FF] disabled:opacity-45'
            }`}
          >
            {isTranscribing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : isRecordingClip ? (
              <Square className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Mic className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <label
            title="Upload audio file to transcribe"
            aria-label="Upload audio file to transcribe"
            className="min-h-[48px] min-w-[48px] px-3 flex items-center justify-center bg-[#031018] hover:bg-[#07202D] border border-[#00B8D4]/45 text-[#7DF9FF] hud-chamfer-sm cursor-pointer"
          >
            <FileAudio className="w-4 h-4" aria-hidden="true" />
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => void handleUploadAudioFile(e)}
              disabled={isTranscribing}
              className="hidden"
            />
          </label>

          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              aria-label="Stop speaking"
              className="min-h-[48px] min-w-[48px] flex items-center justify-center bg-amber-500/20 border border-amber-400/60 text-amber-200 hud-chamfer-sm"
            >
              <Volume2 className="w-5 h-5" aria-hidden="true" />
            </button>
          )}

          <button
            type="submit"
            disabled={isThinking || !inputText.trim()}
            aria-label="Send command"
            className="min-h-[48px] px-5 inline-flex items-center gap-2 bg-[#00B8D4]/25 hover:bg-[#00B8D4]/40 disabled:opacity-45 border border-[#7DF9FF]/70 text-[#7DF9FF] font-hud text-xs tracking-wider uppercase hud-chamfer-sm transition-colors"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
};

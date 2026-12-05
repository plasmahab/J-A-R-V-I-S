import { useCallback, useEffect, useRef, useState } from 'react';
import type { HumorLevel, LanguageCode, VoiceGender } from '../types/jarvis';
import {
  base64ToFloat32FromPcm16,
  computeRmsLevel,
  float32ToPcm16Base64,
} from '../utils/audioPcm';

export type LiveConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

interface UseLiveVoiceOptions {
  language: LanguageCode;
  humorLevel: HumorLevel;
  humorBalance: number;
  voiceGender: VoiceGender;
  onTurnCommitted?: (userText: string, modelText: string) => void;
}

export function useLiveVoice({
  language,
  humorLevel,
  humorBalance,
  voiceGender,
  onTurnCommitted,
}: UseLiveVoiceOptions) {
  const [status, setStatus] = useState<LiveConnectionStatus>('disconnected');
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [userTranscript, setUserTranscript] = useState('');
  const [modelTranscript, setModelTranscript] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const userTranscriptRef = useRef('');
  const modelTranscriptRef = useRef('');
  const onTurnCommittedRef = useRef(onTurnCommitted);
  onTurnCommittedRef.current = onTurnCommitted;

  const clearScheduledPlayback = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setIsModelSpeaking(false);
  }, []);

  const stopLive = useCallback(() => {
    clearScheduledPlayback();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      const socket = wsRef.current;
      wsRef.current = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close(1000, 'Live session ended');
      }
    }

    userTranscriptRef.current = '';
    modelTranscriptRef.current = '';
    setUserTranscript('');
    setModelTranscript('');
    setMicLevel(0);
    setStatus('disconnected');
  }, [clearScheduledPlayback]);

  const schedulePcm24kChunk = useCallback((base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    const floatSamples = base64ToFloat32FromPcm16(base64Audio);
    if (floatSamples.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, floatSamples.length, 24000);
    audioBuffer.copyToChannel(floatSamples, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(source);
    setIsModelSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsModelSpeaking(false);
      }
    };

    source.start(startAt);
  }, []);

  const startLive = useCallback(async () => {
    if (status === 'connecting' || status === 'connected') return;
    setError(null);
    setStatus('connecting');
    userTranscriptRef.current = '';
    modelTranscriptRef.current = '';
    setUserTranscript('');
    setModelTranscript('');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Microphone capture is not supported in this browser.');
      setStatus('error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        language,
        humor: humorLevel,
        humorBalance: String(humorBalance),
        voiceGender,
      });
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live?${params.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!inputCtxRef.current || !streamRef.current) return;
        const source = inputCtxRef.current.createMediaStreamSource(streamRef.current);
        const processor = inputCtxRef.current.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        source.connect(processor);
        processor.connect(inputCtxRef.current.destination);

        processor.onaudioprocess = (event) => {
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
          const channel = event.inputBuffer.getChannelData(0);
          setMicLevel(computeRmsLevel(channel));
          const b64 = float32ToPcm16Base64(channel);
          wsRef.current.send(JSON.stringify({ audio: b64 }));
        };

        setStatus('connected');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            turnComplete?: boolean;
            error?: string;
          };

          if (msg.type === 'ready') {
            setStatus('connected');
          }
          if (msg.audio) {
            schedulePcm24kChunk(msg.audio);
          }
          if (msg.inputTranscript) {
            userTranscriptRef.current = `${userTranscriptRef.current} ${msg.inputTranscript}`.trim();
            setUserTranscript(userTranscriptRef.current);
          }
          if (msg.outputTranscript) {
            modelTranscriptRef.current = `${modelTranscriptRef.current}${msg.outputTranscript}`;
            setModelTranscript(modelTranscriptRef.current);
          }
          if (msg.interrupted) {
            clearScheduledPlayback();
          }
          if (msg.turnComplete) {
            const committedUser = userTranscriptRef.current.trim();
            const committedModel = modelTranscriptRef.current.trim();
            if (committedUser || committedModel) {
              onTurnCommittedRef.current?.(committedUser, committedModel);
            }
            userTranscriptRef.current = '';
            modelTranscriptRef.current = '';
          }
          if (msg.error) {
            setError(msg.error);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        setError('Live Voice WebSocket connection failed.');
        setStatus('error');
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          stopLive();
        }
      };
    } catch (err) {
      stopLive();
      setError(
        err instanceof Error ? err.message : 'Unable to initialize real-time Live Voice.',
      );
      setStatus('error');
    }
  }, [clearScheduledPlayback, humorBalance, humorLevel, language, schedulePcm24kChunk, status, stopLive, voiceGender]);

  const prevLiveToneRef = useRef<number>(humorBalance);
  useEffect(() => {
    if (prevLiveToneRef.current === humorBalance) return;
    prevLiveToneRef.current = humorBalance;
    if (status === 'connected' && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'tone_update',
          humorBalance,
          humorLevel,
        }),
      );
    }
  }, [humorBalance, humorLevel, status]);

  useEffect(() => {
    return () => {
      stopLive();
    };
  }, [stopLive]);

  return {
    status,
    isLiveActive: status === 'connected' || status === 'connecting',
    isModelSpeaking,
    userTranscript,
    modelTranscript,
    micLevel,
    error,
    startLive,
    stopLive,
  };
}

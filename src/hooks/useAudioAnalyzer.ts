import { useCallback, useEffect, useRef, useState } from 'react';

export function useAudioAnalyzer() {
  const [micActive, setMicActive] = useState(false);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [frequencyData, setFrequencyData] = useState<number[]>(() => new Array(32).fill(6));
  const [volumeLevel, setVolumeLevel] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopMicAnalyzer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setMicActive(false);
    setVolumeLevel(0);
    setFrequencyData(new Array(32).fill(6));
  }, []);

  const startMicAnalyzer = useCallback(async (): Promise<boolean> => {
    setMicPermissionError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermissionError('Microphone access is not supported in this browser.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyserRef.current = analyser;

      const buffer = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);

      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(buffer);
        const bars: number[] = [];
        let sum = 0;
        for (let i = 0; i < 32; i++) {
          const val = buffer[i] ?? 0;
          sum += val;
          bars.push(Math.max(5, Math.round((val / 255) * 100)));
        }
        setFrequencyData(bars);
        setVolumeLevel(sum / (32 * 255));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
      return true;
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow microphone access in Chrome site settings.'
          : 'Could not initialize microphone audio stream.';
      setMicPermissionError(msg);
      return false;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopMicAnalyzer();
    };
  }, [stopMicAnalyzer]);

  return {
    micActive,
    micPermissionError,
    frequencyData,
    volumeLevel,
    startMicAnalyzer,
    stopMicAnalyzer,
  };
}

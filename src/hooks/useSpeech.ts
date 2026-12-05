import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode, VoiceGender } from '../types/jarvis';
import { parseWakePhrase } from '../utils/utilities';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

export function useSpeech(options: {
  language: LanguageCode;
  wakeWordEnabled: boolean;
  voiceGender: VoiceGender;
  voiceRate: number;
  voicePitch: number;
  onCommand: (commandText: string) => void;
}) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingPulse, setSpeakingPulse] = useState(0);
  const [interimCaption, setInterimCaption] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wantContinuousRef = useRef(false);
  const onCommandRef = useRef(options.onCommand);
  onCommandRef.current = options.onCommand;

  const wakeWordRef = useRef(options.wakeWordEnabled);
  wakeWordRef.current = options.wakeWordEnabled;

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition,
    );

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, []);

  useEffect(() => {
    if (!isSpeaking) {
      setSpeakingPulse(0);
      return;
    }
    const id = window.setInterval(() => {
      setSpeakingPulse(0.35 + Math.random() * 0.65);
    }, 110);
    return () => window.clearInterval(id);
  }, [isSpeaking]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (rawText: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const cleanText = rawText
        .replace(/```[\s\S]*?```/g, ' Code snippet generated. ')
        .replace(/[*_`#>$]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleanText) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      const targetLang = options.language === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.lang = targetLang;
      utterance.rate = options.voiceRate;
      utterance.pitch =
        options.voiceGender === 'male'
          ? Math.max(0.6, options.voicePitch - 0.1)
          : Math.min(1.6, options.voicePitch + 0.15);

      const langPrefix = options.language === 'hi' ? 'hi' : 'en';
      const matchingLang = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
      const pool = matchingLang.length > 0 ? matchingLang : voices;
      const preferred = pool.find((v) => {
        const name = v.name.toLowerCase();
        if (options.voiceGender === 'female') {
          return /female|samantha|victoria|karen|zira|google.*hindi|heera|kalpana/i.test(name);
        }
        return /male|daniel|alex|david|rishi|george|oliver|google uk english male/i.test(name);
      });
      if (preferred) {
        utterance.voice = preferred;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [options.language, options.voiceGender, options.voicePitch, options.voiceRate, voices],
  );

  const stopListening = useCallback(() => {
    wantContinuousRef.current = false;
    setIsListening(false);
    setInterimCaption('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, []);

  const startListening = useCallback(
    (continuousMode = options.wakeWordEnabled) => {
      setSpeechError(null);
      // Interrupt Jarvis mid-speech when user initiates voice input
      stopSpeaking();

      const Ctor =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
          .webkitSpeechRecognition;

      if (!Ctor) {
        setSpeechError(
          'Speech recognition is unavailable in this browser. Use the text command bar below, boss.',
        );
        return false;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }

      const rec = new Ctor();
      rec.continuous = continuousMode;
      rec.interimResults = true;
      rec.lang = options.language === 'hi' ? 'hi-IN' : 'en-IN';
      wantContinuousRef.current = continuousMode;

      rec.onresult = (event) => {
        let interim = '';
        let finalStr = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalStr += text + ' ';
          } else {
            interim += text;
          }
        }
        if (interim.trim()) {
          stopSpeaking();
          setInterimCaption(interim.trim());
        }
        const finalClean = finalStr.trim();
        if (finalClean) {
          setInterimCaption('');
          if (wakeWordRef.current && wantContinuousRef.current) {
            const parsed = parseWakePhrase(finalClean);
            if (parsed.hasWakePhrase && parsed.command) {
              onCommandRef.current(parsed.command);
            } else if (parsed.hasWakePhrase && !parsed.command) {
              setInterimCaption('Listening for your command, boss...');
            } else if (!continuousMode) {
              onCommandRef.current(finalClean);
            }
          } else {
            onCommandRef.current(finalClean);
          }
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setSpeechError('Microphone permission denied. Please enable mic access in browser settings.');
          wantContinuousRef.current = false;
          setIsListening(false);
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setSpeechError(`Voice recognition error: ${event.error}`);
        }
      };

      rec.onend = () => {
        if (wantContinuousRef.current) {
          try {
            rec.start();
          } catch {
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      try {
        rec.start();
        recognitionRef.current = rec;
        setIsListening(true);
        return true;
      } catch {
        setSpeechError('Unable to start microphone recognition.');
        setIsListening(false);
        return false;
      }
    },
    [options.language, options.wakeWordEnabled, stopSpeaking],
  );

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    speechSupported,
    isListening,
    isSpeaking,
    speakingPulse,
    interimCaption,
    speechError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}

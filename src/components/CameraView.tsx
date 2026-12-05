import {
  AlertTriangle,
  Camera,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  Share2,
  SwitchCamera,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeImageVision } from '../services/api';
import type { CapturedPhoto, HumorLevel, LanguageCode } from '../types/jarvis';
import { MarkdownMathRenderer } from './MarkdownMathRenderer';

interface CameraViewProps {
  photos: CapturedPhoto[];
  setPhotos: React.Dispatch<React.SetStateAction<CapturedPhoto[]>>;
  pendingCaptureRequest: { facingMode: 'user' | 'environment'; nonce: number } | null;
  onCaptureHandled: () => void;
  humorLevel: HumorLevel;
  humorBalance: number;
  language: LanguageCode;
  deepThink: boolean;
  onSpeakFeedback: (text: string) => void;
}

function playShutterSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } catch {
    // Ignore audio errors
  }
}

export const CameraView: React.FC<CameraViewProps> = ({
  photos,
  setPhotos,
  pendingCaptureRequest,
  onCaptureHandled,
  humorLevel,
  humorBalance,
  language,
  deepThink,
  onSpeakFeedback,
}) => {
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [streamActive, setStreamActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [visionError, setVisionError] = useState<string | null>(null);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setStreamActive(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment' = facingMode): Promise<boolean> => {
      setCameraError(null);
      stopCamera();
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API is unavailable on this browser. You can still upload an image below.');
        return false;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStreamActive(true);
        return true;
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access in Chrome site settings and tap Retry.'
            : 'No live camera detected or camera is busy. You can upload an image below to inspect it.';
        setCameraError(msg);
        return false;
      }
    },
    [facingMode, stopCamera],
  );

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const captureFrameNow = useCallback(
    (modeUsed: 'user' | 'environment'): CapturedPhoto | null => {
      const video = videoRef.current;
      if (!video || !video.videoWidth || !video.videoHeight) return null;
      const maxW = 1024;
      const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      playShutterSound();
      const photo: CapturedPhoto = {
        id: `${Date.now()}`,
        dataUrl,
        createdAt: Date.now(),
        facingMode: modeUsed,
      };
      setPhotos((prev) => [photo, ...prev].slice(0, 12));
      setSelectedPhotoId(photo.id);
      return photo;
    },
    [setPhotos],
  );

  const handleAnalyzePhoto = useCallback(
    async (photo: CapturedPhoto, customPrompt?: string) => {
      setAnalyzingId(photo.id);
      setVisionError(null);
      try {
        const text = await analyzeImageVision({
          imageBase64: photo.dataUrl,
          mimeType: 'image/jpeg',
          prompt:
            customPrompt ||
            'What is this? Describe clearly what you see. If there is handwritten math, physics, or text, solve or transcribe it cleanly.',
          humorLevel,
          humorBalance,
          language,
          deepThink,
        });
        setPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, analysis: text } : p)));
        onSpeakFeedback(text);
      } catch (err) {
        setVisionError(err instanceof Error ? err.message : 'Vision analysis failed.');
      } finally {
        setAnalyzingId(null);
      }
    },
    [deepThink, humorBalance, humorLevel, language, onSpeakFeedback, setPhotos],
  );

  const runCountdownCapture = useCallback(
    async (modeOverride?: 'user' | 'environment', analyzeImmediately = false) => {
      const modeToUse = modeOverride ?? facingMode;
      if (!streamActive) {
        const ok = await startCamera(modeToUse);
        if (!ok) return;
      }
      for (let c = 3; c >= 1; c--) {
        setCountdown(c);
        await new Promise((r) => setTimeout(r, 750));
      }
      setCountdown(null);
      const saved = captureFrameNow(modeToUse);
      if (saved) {
        onSpeakFeedback(
          modeToUse === 'user'
            ? 'Selfie captured and stored in your gallery, boss.'
            : 'Photo captured and saved to your gallery, boss.',
        );
        if (analyzeImmediately) {
          void handleAnalyzePhoto(saved);
        }
      }
    },
    [captureFrameNow, facingMode, handleAnalyzePhoto, onSpeakFeedback, startCamera, streamActive],
  );

  useEffect(() => {
    if (!pendingCaptureRequest) return;
    setFacingMode(pendingCaptureRequest.facingMode);
    onCaptureHandled();
    void runCountdownCapture(pendingCaptureRequest.facingMode);
  }, [onCaptureHandled, pendingCaptureRequest, runCountdownCapture]);

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('Failed to load image'));
      r.readAsDataURL(file);
    });
    const photo: CapturedPhoto = {
      id: `${Date.now()}`,
      dataUrl,
      createdAt: Date.now(),
      facingMode: 'environment',
    };
    setPhotos((prev) => [photo, ...prev].slice(0, 20));
    setSelectedPhotoId(photo.id);
  };

  const handleDownload = (photo: CapturedPhoto) => {
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    a.download = `jarvis-capture-${photo.id}.jpg`;
    a.click();
  };

  const handleShare = async (photo: CapturedPhoto) => {
    try {
      const blob = await (await fetch(photo.dataUrl)).blob();
      const file = new File([blob], `jarvis-${photo.id}.jpg`, { type: 'image/jpeg' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: 'J.A.R.V.I.S Capture',
          files: [file],
        });
        return;
      }
    } catch {
      // Fallback to download
    }
    handleDownload(photo);
  };

  const selectedPhoto = photos.find((p) => p.id === selectedPhotoId) ?? photos[0] ?? null;

  return (
    <div className="space-y-4">
      <div className="hud-frame p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-hud text-sm text-[#7DF9FF] uppercase">Optical Sensor &amp; Vision</h2>
            <p className="text-xs text-[#8AD8E8]">
              Say &ldquo;click a photo&rdquo; or &ldquo;take a selfie&rdquo;, or inspect any image with Gemini Vision.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = facingMode === 'environment' ? 'user' : 'environment';
                setFacingMode(next);
                if (streamActive) void startCamera(next);
              }}
              className="min-h-[42px] px-3 inline-flex items-center gap-1.5 bg-[#031018] border border-[#00B8D4]/45 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
            >
              <SwitchCamera className="w-4 h-4" aria-hidden="true" />
              {facingMode === 'user' ? 'Front' : 'Back'}
            </button>
            {!streamActive ? (
              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
                className="min-h-[42px] px-4 inline-flex items-center gap-1.5 bg-[#00B8D4]/25 border border-[#7DF9FF]/70 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                Enable Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[42px] px-3 bg-[#031018] border border-[#00B8D4]/45 text-[#8AD8E8] text-xs font-hud uppercase hud-chamfer-sm"
              >
                Stop Feed
              </button>
            )}
          </div>
        </div>

        {/* Camera Viewport */}
        <div className="relative bg-[#02080D] border border-[#00B8D4]/35 aspect-video max-h-[340px] w-full overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${streamActive ? 'block' : 'hidden'} ${
              facingMode === 'user' ? '-scale-x-100' : ''
            }`}
          />

          {!streamActive && (
            <div className="text-center p-6 space-y-3 max-w-md">
              <Camera className="w-10 h-10 text-[#00B8D4] mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#D8F6FF]">
                J.A.R.V.I.S uses your camera only when you tap Enable Camera or request a photo so it can save snapshots or solve visual problems.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  className="min-h-[44px] px-4 bg-[#00B8D4]/25 border border-[#7DF9FF] text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
                >
                  Allow &amp; Start Camera
                </button>
                <label className="min-h-[44px] px-4 inline-flex items-center gap-1.5 bg-[#031018] border border-[#00B8D4]/45 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm cursor-pointer">
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  Upload Image
                  <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
                </label>
              </div>
            </div>
          )}

          {countdown !== null && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
              <span className="font-hud text-6xl text-[#7DF9FF] hud-glow-text">
                {countdown}
              </span>
            </div>
          )}
        </div>

        {cameraError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 bg-rose-950/50 border border-rose-400/50 p-3 text-sm text-rose-100">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-300" aria-hidden="true" />
              {cameraError}
            </span>
            <button
              type="button"
              onClick={() => void startCamera(facingMode)}
              className="min-h-[38px] px-3 inline-flex items-center gap-1 border border-rose-300/60 text-xs font-hud uppercase"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={countdown !== null}
            onClick={() => void runCountdownCapture(facingMode, false)}
            className="min-h-[44px] px-4 inline-flex items-center gap-2 bg-[#00B8D4]/25 hover:bg-[#00B8D4]/40 border border-[#7DF9FF]/70 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            Click Photo (3-2-1)
          </button>
          <button
            type="button"
            disabled={countdown !== null}
            onClick={() => void runCountdownCapture(facingMode, true)}
            className="min-h-[44px] px-4 inline-flex items-center gap-2 bg-[#031018] hover:bg-[#07202D] border border-[#00B8D4]/55 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            Snap &amp; &ldquo;What is this?&rdquo;
          </button>
        </div>
      </div>

      {visionError && (
        <div role="alert" className="bg-rose-950/50 border border-rose-400/50 p-3 text-sm text-rose-100">
          {visionError}
        </div>
      )}

      {/* Selected Photo & Vision Analysis */}
      {selectedPhoto && (
        <div className="hud-frame p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-hud text-xs uppercase text-[#7DF9FF]">
              Captured Frame · {new Date(selectedPhoto.createdAt).toLocaleTimeString()}
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={analyzingId === selectedPhoto.id}
                onClick={() => void handleAnalyzePhoto(selectedPhoto)}
                className="min-h-[40px] px-3 inline-flex items-center gap-1.5 bg-[#00B8D4]/25 border border-[#7DF9FF]/60 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
              >
                {analyzingId === selectedPhoto.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                What is this?
              </button>
              <button
                type="button"
                onClick={() => handleDownload(selectedPhoto)}
                aria-label="Download photo"
                className="min-h-[40px] px-3 inline-flex items-center gap-1.5 bg-[#031018] border border-[#00B8D4]/40 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </button>
              <button
                type="button"
                onClick={() => void handleShare(selectedPhoto)}
                aria-label="Share photo"
                className="min-h-[40px] px-3 inline-flex items-center gap-1.5 bg-[#031018] border border-[#00B8D4]/40 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>
              <button
                type="button"
                onClick={() =>
                  setPhotos((prev) => prev.filter((p) => p.id !== selectedPhoto.id))
                }
                aria-label="Delete photo"
                className="min-h-[40px] px-3 inline-flex items-center gap-1 bg-rose-950/40 border border-rose-400/40 text-rose-200 text-xs font-hud uppercase hud-chamfer-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 items-start">
            <img
              src={selectedPhoto.dataUrl}
              alt="Captured by JARVIS camera"
              className="w-full max-h-64 object-contain bg-black border border-[#00B8D4]/30"
            />
            <div className="bg-[#031018] border border-[#00B8D4]/25 p-3 min-h-[120px]">
              {selectedPhoto.analysis ? (
                <MarkdownMathRenderer content={selectedPhoto.analysis} />
              ) : (
                <p className="text-sm text-[#84C9D9]">
                  Tap &ldquo;What is this?&rdquo; to identify objects, read text, or solve handwritten problems in this photo.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* In-App Gallery Strip */}
      {photos.length > 0 && (
        <div className="hud-frame p-3">
          <p className="font-hud text-xs uppercase text-[#7DF9FF] mb-2">
            In-App Gallery ({photos.length})
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {photos.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPhotoId(p.id)}
                className={`shrink-0 w-20 h-20 border overflow-hidden ${
                  selectedPhoto?.id === p.id
                    ? 'border-[#7DF9FF] ring-1 ring-[#7DF9FF]'
                    : 'border-[#00B8D4]/35'
                }`}
              >
                <img
                  src={p.dataUrl}
                  alt={`Snapshot ${new Date(p.createdAt).toLocaleTimeString()}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

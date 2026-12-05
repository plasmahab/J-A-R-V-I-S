import React from 'react';

interface WaveformVisualizerProps {
  frequencyData: number[];
  isActive: boolean;
  isSpeaking: boolean;
}

export const WaveformVisualizer: React.FC<WaveformVisualizerProps> = ({
  frequencyData,
  isActive,
  isSpeaking,
}) => {
  return (
    <div
      className="flex items-end justify-center gap-[3px] h-10 px-3 py-1.5 hud-frame min-w-[180px] sm:min-w-[240px]"
      aria-label={isActive ? 'Live microphone audio waveform' : 'Audio waveform monitor'}
      data-testid="audio-waveform"
    >
      {frequencyData.map((val, idx) => {
        const heightPct = isActive
          ? Math.max(12, Math.min(100, val))
          : isSpeaking
          ? 24 + ((idx * 19 + Math.round(Date.now() / 90)) % 62)
          : 12 + Math.round(Math.sin(idx * 0.45) * 8 + 8);
        return (
          <span
            key={idx}
            className="w-[3px] sm:w-1 rounded-t-sm transition-[height] duration-75"
            style={{
              height: `${heightPct}%`,
              background:
                isActive || isSpeaking
                  ? 'linear-gradient(to top, #00B8D4, #7DF9FF)'
                  : 'rgba(0, 184, 212, 0.42)',
              boxShadow:
                isActive || isSpeaking ? '0 0 6px rgba(125,249,255,0.6)' : 'none',
            }}
          />
        );
      })}
    </div>
  );
};

import React from 'react';
import type { ReactorState } from '../types/jarvis';

interface ArcReactorProps {
  state: ReactorState;
  intensity: number; // 0 to 1
  size?: 'sm' | 'md' | 'lg';
  onTap?: () => void;
}

export const ArcReactor: React.FC<ArcReactorProps> = ({
  state,
  intensity,
  size = 'lg',
  onTap,
}) => {
  const clamped = Math.min(1, Math.max(0, intensity));
  const scale =
    state === 'listening'
      ? 1.04 + clamped * 0.08
      : state === 'speaking'
      ? 1 + clamped * 0.1
      : state === 'thinking'
      ? 1.02
      : 1;

  const glowOpacity =
    state === 'idle'
      ? 0.35
      : state === 'listening'
      ? 0.65 + clamped * 0.3
      : state === 'thinking'
      ? 0.72
      : 0.55 + clamped * 0.4;

  const dimensions =
    size === 'sm'
      ? 'w-32 h-32'
      : size === 'md'
      ? 'w-44 h-44 sm:w-52 sm:h-52'
      : 'w-48 h-48 sm:w-64 sm:h-64 lg:w-72 lg:h-72';

  const outerSpinClass =
    state === 'thinking'
      ? 'animate-hud-spin-fast'
      : 'animate-hud-spin';
  const innerSpinClass =
    state === 'thinking'
      ? 'animate-hud-spin-rev-fast'
      : 'animate-hud-spin-rev';

  const stateLabel =
    state === 'listening'
      ? 'LISTENING'
      : state === 'thinking'
      ? 'PROCESSING'
      : state === 'speaking'
      ? 'SPEAKING'
      : 'STANDBY';

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`Arc Reactor Core — Status ${stateLabel}. Tap to toggle voice or interrupt.`}
      data-testid="arc-reactor"
      data-reactor-state={state}
      className={`relative flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#7DF9FF] transition-transform duration-150 active:scale-95 cursor-pointer select-none ${dimensions}`}
      style={{ transform: `scale(${scale})` }}
    >
      {/* Ambient radial core glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full transition-opacity duration-200"
        style={{
          opacity: glowOpacity,
          background:
            'radial-gradient(circle, rgba(125,249,255,0.55) 0%, rgba(0,184,212,0.22) 45%, rgba(0,0,0,0) 72%)',
          filter: 'blur(14px)',
        }}
      />

      <svg
        viewBox="0 0 320 320"
        className="relative z-10 w-full h-full drop-shadow-[0_0_16px_rgba(0,184,212,0.55)]"
        aria-hidden="true"
      >
        {/* Outer static telemetry ring */}
        <circle
          cx="160"
          cy="160"
          r="150"
          fill="none"
          stroke="rgba(0,184,212,0.28)"
          strokeWidth="1.5"
        />
        <circle
          cx="160"
          cy="160"
          r="142"
          fill="none"
          stroke="rgba(125,249,255,0.2)"
          strokeWidth="1"
          strokeDasharray="4 8"
        />

        {/* Rotating segmented coil ring */}
        <g className={`origin-center ${outerSpinClass}`} style={{ transformOrigin: '160px 160px' }}>
          <circle
            cx="160"
            cy="160"
            r="128"
            fill="none"
            stroke="#00B8D4"
            strokeWidth="7"
            strokeDasharray="24 12"
            opacity="0.75"
          />
          <circle
            cx="160"
            cy="160"
            r="114"
            fill="none"
            stroke="#7DF9FF"
            strokeWidth="2.5"
            strokeDasharray="44 16 10 16"
          />
        </g>

        {/* Counter-rotating inner precision ring */}
        <g className={`origin-center ${innerSpinClass}`} style={{ transformOrigin: '160px 160px' }}>
          <circle
            cx="160"
            cy="160"
            r="94"
            fill="none"
            stroke="#7DF9FF"
            strokeWidth="4"
            strokeDasharray="14 10"
            opacity="0.88"
          />
          <circle
            cx="160"
            cy="160"
            r="76"
            fill="rgba(3, 25, 36, 0.72)"
            stroke="#00B8D4"
            strokeWidth="2"
          />
        </g>

        {/* Inner Stark reactor housing */}
        <circle
          cx="160"
          cy="160"
          r="62"
          fill="rgba(2, 16, 26, 0.9)"
          stroke="#7DF9FF"
          strokeWidth="2.5"
        />
        <polygon
          points="160,114 202,186 118,186"
          fill="rgba(0,184,212,0.18)"
          stroke="#7DF9FF"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle
          cx="160"
          cy="160"
          r={state === 'speaking' ? 20 + clamped * 6 : 20}
          fill="#7DF9FF"
          opacity={state === 'idle' ? 0.78 : 0.96}
        />
        <circle cx="160" cy="160" r="10" fill="#FFFFFF" />
      </svg>

      {/* Core status micro-readout */}
      <span className="pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 bg-black/90 px-3 py-0.5 text-[10px] font-hud tracking-[0.22em] text-[#7DF9FF] border border-[#00B8D4]/45 hud-chamfer-sm whitespace-nowrap">
        {stateLabel}
      </span>
    </button>
  );
};

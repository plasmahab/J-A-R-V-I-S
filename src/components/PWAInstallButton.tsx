import { Download, Smartphone } from 'lucide-react';
import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-mono-hud text-[#7DF9FF]">
        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
        Installed as Standalone App
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 bg-[#00B8D4]/20 hover:bg-[#00B8D4]/35 border border-[#7DF9FF]/60 text-[#7DF9FF] font-hud text-xs tracking-wider uppercase hud-chamfer-sm transition-colors whitespace-nowrap"
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        {compact ? 'Install App' : 'Install JARVIS to Home Screen'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 bg-[#00B8D4]/15 hover:bg-[#00B8D4]/30 border border-[#00B8D4]/50 text-[#7DF9FF] font-hud text-xs tracking-wider uppercase hud-chamfer-sm transition-colors whitespace-nowrap"
        >
          <Smartphone className="w-4 h-4" aria-hidden="true" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-sm hud-frame p-6 space-y-4">
              <h3 className="font-hud text-base text-[#7DF9FF]">Install J.A.R.V.I.S on iPhone</h3>
              <p className="text-sm text-[#D8F6FF]">
                1. Tap the <strong>Share</strong> button in Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] bg-[#00B8D4]/25 border border-[#7DF9FF]/60 text-[#7DF9FF] font-hud text-xs tracking-wider uppercase hud-chamfer-sm"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <span className="text-xs text-[#8AD8E8]">
      Use Chrome menu &ldquo;Add to Home screen&rdquo; on Android to launch full-screen.
    </span>
  );
};

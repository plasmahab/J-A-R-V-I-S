import type { User } from 'firebase/auth';
import { Cloud, CloudOff, HardDrive, ListTodo, LogOut, Trash2, Volume2 } from 'lucide-react';
import React from 'react';
import type { HumorLevel, JarvisSettings, LanguageCode, VoiceGender } from '../types/jarvis';
import {
  clampHumorBalance,
  deriveHumorLevelFromBalance,
  getHumorBalanceDescriptor,
  humorLevelToDefaultBalance,
} from '../utils/prompts';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: JarvisSettings;
  onUpdateSettings: (patch: Partial<JarvisSettings>) => void;
  onTestVoice: () => void;
  onClearHistory: () => void;
  authUser: User | null;
  driveAccessToken: string | null;
  isSigningIn: boolean;
  authError: string | null;
  cloudSynced: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenDrive: () => void;
  onOpenTasks: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onTestVoice,
  onClearHistory,
  authUser,
  driveAccessToken,
  isSigningIn,
  authError,
  cloudSynced,
  onSignIn,
  onSignOut,
  onOpenDrive,
  onOpenTasks,
}) => {
  const effectiveBalance = clampHumorBalance(settings.humorBalance, settings.humorLevel);
  const balanceInfo = getHumorBalanceDescriptor(effectiveBalance);

  return (
    <div className="space-y-4">
      <div className="hud-frame p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00B8D4]/25 pb-2">
          <h2 className="font-hud text-sm uppercase text-[#7DF9FF] flex items-center gap-2">
            {cloudSynced ? (
              <Cloud className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            ) : (
              <CloudOff className="w-4 h-4 text-[#8AD8E8]" aria-hidden="true" />
            )}
            Cloud Account &amp; Google Workspace
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {cloudSynced && (
              <span className="font-mono-hud text-[11px] text-emerald-300">
                Firestore Sync Active
              </span>
            )}
            {driveAccessToken && (
              <span className="font-mono-hud text-[11px] text-[#7DF9FF]">
                · Drive &amp; Tasks Connected
              </span>
            )}
          </div>
        </div>

        {authUser ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {authUser.photoURL && (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || 'User avatar'}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full border border-[#7DF9FF]/60 object-cover shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#E6FAFF] truncate">
                    {authUser.displayName || 'Boss'}
                  </p>
                  <p className="text-xs text-[#8AD8E8] truncate">{authUser.email}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenDrive}
                  className="min-h-[42px] px-3.5 inline-flex items-center gap-1.5 bg-[#00B8D4]/20 hover:bg-[#00B8D4]/35 border border-[#7DF9FF]/65 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
                >
                  <HardDrive className="w-4 h-4" aria-hidden="true" />
                  Open Drive Vault
                </button>
                <button
                  type="button"
                  onClick={onOpenTasks}
                  data-testid="settings-open-tasks-btn"
                  className="min-h-[42px] px-3.5 inline-flex items-center gap-1.5 bg-[#00B8D4]/20 hover:bg-[#00B8D4]/35 border border-[#7DF9FF]/65 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
                >
                  <ListTodo className="w-4 h-4" aria-hidden="true" />
                  Open Google Tasks
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[42px] px-4 inline-flex items-center gap-2 bg-[#031018] hover:bg-[#082230] border border-[#00B8D4]/50 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            </div>

            {!driveAccessToken && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#031018] border border-[#00B8D4]/30 px-3 py-2.5">
                <p className="text-xs text-[#8AD8E8] max-w-md">
                  Google Workspace access tokens stay strictly in memory. Click below to authorize Google Drive &amp; Tasks for this browser session.
                </p>
                <GoogleSignInButton
                  onClick={onSignIn}
                  loading={isSigningIn}
                  label="Authorize Google Workspace"
                />
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#8AD8E8] max-w-md">
              Sign in with Google to sync J.A.R.V.I.S settings, conversation history, notes, Google Drive Vault, and Google Tasks.
            </p>
            <GoogleSignInButton
              onClick={onSignIn}
              loading={isSigningIn}
              testId="settings-signin-btn"
              label="Sign in with Google"
            />
          </div>
        )}

        {authError && (
          <p className="text-xs text-rose-200 bg-rose-950/50 border border-rose-400/40 px-3 py-2">
            {authError}
          </p>
        )}
      </div>

      <div className="hud-frame p-4 space-y-4">
        <h2 className="font-hud text-sm uppercase text-[#7DF9FF] border-b border-[#00B8D4]/25 pb-2">
          Voice &amp; Speech Synthesis
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-xs font-hud uppercase text-[#8AD8E8]">Voice Persona</span>
            <div className="flex gap-2">
              {(['male', 'female'] as VoiceGender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onUpdateSettings({ voiceGender: g })}
                  className={`flex-1 min-h-[44px] font-hud text-xs uppercase hud-chamfer-sm border ${
                    settings.voiceGender === g
                      ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
                      : 'bg-[#031018] border-[#00B8D4]/30 text-[#7CB7C5]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-hud uppercase text-[#8AD8E8]">Language</span>
            <div className="flex gap-2">
              {(
                [
                  { id: 'en', label: 'English' },
                  { id: 'hi', label: 'Hindi' },
                  { id: 'hinglish', label: 'Hinglish' },
                ] as Array<{ id: LanguageCode; label: string }>
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onUpdateSettings({ language: lang.id })}
                  className={`flex-1 min-h-[44px] font-hud text-xs uppercase hud-chamfer-sm border ${
                    settings.language === lang.id
                      ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
                      : 'bg-[#031018] border-[#00B8D4]/30 text-[#7CB7C5]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 block">
            <div className="flex justify-between text-xs font-hud uppercase text-[#8AD8E8]">
              <span>Speech Speed</span>
              <span className="font-mono-hud text-[#7DF9FF]">{settings.voiceRate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.7"
              max="1.5"
              step="0.05"
              value={settings.voiceRate}
              onChange={(e) => onUpdateSettings({ voiceRate: parseFloat(e.target.value) })}
              className="w-full accent-[#00B8D4]"
            />
          </label>

          <label className="space-y-1.5 block">
            <div className="flex justify-between text-xs font-hud uppercase text-[#8AD8E8]">
              <span>Voice Pitch</span>
              <span className="font-mono-hud text-[#7DF9FF]">{settings.voicePitch.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.6"
              max="1.5"
              step="0.05"
              value={settings.voicePitch}
              onChange={(e) => onUpdateSettings({ voicePitch: parseFloat(e.target.value) })}
              className="w-full accent-[#00B8D4]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onTestVoice}
            className="min-h-[44px] px-4 inline-flex items-center gap-2 bg-[#00B8D4]/20 border border-[#7DF9FF]/60 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
          >
            <Volume2 className="w-4 h-4" />
            Test Voice Output
          </button>
        </div>
      </div>

      <div className="hud-frame p-4 space-y-4">
        <h2 className="font-hud text-sm uppercase text-[#7DF9FF] border-b border-[#00B8D4]/25 pb-2">
          Personality &amp; Intelligence
        </h2>

        {/* Real-Time Aggression / Humor Slider */}
        <div className="bg-[#031018] border border-[#00B8D4]/35 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="aggression-humor-slider"
              className="text-xs font-hud uppercase text-[#8AD8E8]"
            >
              Aggression / Humor Balance (Real-Time)
            </label>
            <span
              data-testid="humor-balance-readout"
              className="font-mono-hud text-xs text-[#7DF9FF]"
            >
              {effectiveBalance}% · {balanceInfo.label}
            </span>
          </div>

          <input
            id="aggression-humor-slider"
            data-testid="humor-balance-slider"
            type="range"
            min="0"
            max="100"
            step="5"
            value={effectiveBalance}
            onChange={(e) => {
              const nextVal = parseInt(e.target.value, 10);
              onUpdateSettings({
                humorBalance: nextVal,
                humorLevel: deriveHumorLevelFromBalance(nextVal),
              });
            }}
            className="w-full accent-[#00B8D4] cursor-pointer"
          />

          <div className="flex items-center justify-between text-[11px] font-mono-hud text-[#6DB3C4]">
            <span>Aggression (0%)</span>
            <span>Balanced (50%)</span>
            <span>Humor (100%)</span>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-hud uppercase text-[#8AD8E8]">Quick Tone Presets</span>
          <div className="grid grid-cols-3 gap-2">
            {(['off', 'low', 'high'] as HumorLevel[]).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    humorLevel: h,
                    humorBalance: humorLevelToDefaultBalance(h),
                  })
                }
                className={`min-h-[44px] font-hud text-xs uppercase hud-chamfer-sm border ${
                  settings.humorLevel === h
                    ? 'bg-[#00B8D4]/25 border-[#7DF9FF] text-[#7DF9FF]'
                    : 'bg-[#031018] border-[#00B8D4]/30 text-[#7CB7C5]'
                }`}
              >
                {h === 'off' ? 'Tactical (Off)' : h === 'low' ? 'Balanced (Low)' : 'Witty (High)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex items-center justify-between gap-2 bg-[#031018] border border-[#00B8D4]/30 px-3 py-2.5 cursor-pointer min-h-[48px]">
            <span className="text-sm">Wake Phrase (&ldquo;Hey Jarvis&rdquo;)</span>
            <input
              type="checkbox"
              checked={settings.wakeWordEnabled}
              onChange={(e) => onUpdateSettings({ wakeWordEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#00B8D4]"
            />
          </label>
          <label className="flex items-center justify-between gap-2 bg-[#031018] border border-[#00B8D4]/30 px-3 py-2.5 cursor-pointer min-h-[48px]">
            <span className="text-sm">Auto-Speak Replies</span>
            <input
              type="checkbox"
              checked={settings.autoSpeak}
              onChange={(e) => onUpdateSettings({ autoSpeak: e.target.checked })}
              className="w-4 h-4 accent-[#00B8D4]"
            />
          </label>
          <label className="flex items-center justify-between gap-2 bg-[#031018] border border-[#00B8D4]/30 px-3 py-2.5 cursor-pointer min-h-[48px]">
            <span className="text-sm">Deep Think Mode</span>
            <input
              type="checkbox"
              checked={settings.deepThink}
              onChange={(e) => onUpdateSettings({ deepThink: e.target.checked })}
              className="w-4 h-4 accent-[#00B8D4]"
            />
          </label>
        </div>
      </div>

      <div className="hud-frame p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-hud text-sm uppercase text-[#7DF9FF]">App Installation &amp; Memory</h2>
          <p className="text-xs text-[#8AD8E8] mt-0.5">
            Install as a full-screen Android PWA or clear saved chat &amp; gallery history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onClearHistory}
            className="min-h-[44px] px-4 inline-flex items-center gap-2 bg-rose-950/50 hover:bg-rose-900/50 border border-rose-400/50 text-rose-100 text-xs font-hud uppercase hud-chamfer-sm"
          >
            <Trash2 className="w-4 h-4" />
            Clear History
          </button>
        </div>
      </div>
    </div>
  );
};

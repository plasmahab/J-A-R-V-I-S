import {
  Activity,
  Camera,
  Code2,
  Compass,
  GitBranch,
  GraduationCap,
  HardDrive,
  Mic,
  Settings,
} from 'lucide-react';
import React from 'react';
import type { TabId } from '../types/jarvis';

interface BottomTabBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'talk', label: 'Talk', icon: Mic },
  { id: 'study', label: 'Study', icon: GraduationCap },
  { id: 'build', label: 'Build', icon: Code2 },
  { id: 'camera', label: 'Camera', icon: Camera },
  { id: 'plans', label: 'Plans', icon: GitBranch },
  { id: 'drive', label: 'Drive', icon: HardDrive },
  { id: 'map', label: 'Map', icon: Compass },
  { id: 'diagnostic', label: 'Health', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = ({ activeTab, onSelectTab }) => {
  const handleSelect = (id: TabId) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
    onSelectTab(id);
  };

  return (
    <nav
      aria-label="Primary sections"
      className="fixed bottom-0 left-0 right-0 z-40 bg-black/95 backdrop-blur-md border-t border-[#00B8D4]/40 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-5xl mx-auto grid grid-cols-9 h-16">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelect(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[48px] px-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#7DF9FF] ${
                isActive
                  ? 'text-[#7DF9FF] bg-[#00B8D4]/15'
                  : 'text-[#6DB3C4] hover:text-[#B9F2FF]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1.5 right-1.5 h-[2px] bg-[#7DF9FF] shadow-[0_0_8px_#7DF9FF]"
                />
              )}
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] sm:text-[11px] font-hud tracking-tight sm:tracking-wider mt-1 whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

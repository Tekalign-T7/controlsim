import React from 'react';
import { Sun, Moon, Gauge } from 'lucide-react';

interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onLaunchPlayground: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isDark,
  onToggleTheme,
  onLaunchPlayground,
}) => {
  return (
    <header className="sticky top-0 z-50 w-full backdrop-blur-md bg-slate-950/80 dark:bg-slate-950/80 border-b border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="/"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-sky-400 transition-colors"
        >
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <Gauge className="w-4 h-4" />
          </div>
          <span>ControlSim</span>
        </a>

        {/* Zone 2: 4-5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
          <a
            href="#playground"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Playground
          </a>
          <a
            href="#models"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Physical Plants
          </a>
          <a
            href="#architecture"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Feedback Loop
          </a>
          <a
            href="#curriculum"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Curriculum
          </a>
          <a
            href="#comparison"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Comparison
          </a>
        </nav>

        {/* Zone 3: 1 primary action + theme toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onToggleTheme}
            aria-label="Toggle visual theme"
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onLaunchPlayground}
            className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg shadow-sm shadow-sky-600/30 transition-all hover:scale-[1.02] whitespace-nowrap shrink-0"
          >
            Launch Playground
          </button>
        </div>
      </div>
    </header>
  );
};

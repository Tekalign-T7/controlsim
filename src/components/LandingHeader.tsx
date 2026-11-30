import React, { useState } from 'react';
import { Menu, X, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface LandingHeaderProps {
  onLoginClick?: () => void;
  onNavigateToProjects?: () => void;
}

export const LandingHeader: React.FC<LandingHeaderProps> = ({
  onLoginClick,
  onNavigateToProjects,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();

  return (
    <header className="w-full bg-white/95 dark:bg-[#0B0B0E]/95 backdrop-blur-md border-b border-[#D2D2D7]/60 dark:border-[#242429] sticky top-0 z-40 transition-colors">
      <div className="max-w-7xl mx-auto px-6 lg:px-12 h-20 flex items-center justify-between">
        {/* Brand with signal icon */}
        <a
          href="/"
          className="flex items-center gap-3 text-lg font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#007AFF] dark:hover:text-[#007AFF] transition-colors whitespace-nowrap"
        >
          <img
            src="/assets/aistudio/controlsim_logo_transparent.png"
            alt="ControlSim Logo"
            className="w-7 h-7 object-contain dark:invert transition-all"
          />
          <span>ControlSim</span>
        </a>

        {/* Center Navigation Links (Academic Control Systems Course focus) */}
        <nav className="hidden md:flex items-center gap-9 text-xs font-medium tracking-wide text-[#1D1D1F]/70 dark:text-[#A1A1AA]">
          <a
            href="#projects"
            onClick={(e) => {
              e.preventDefault();
              onNavigateToProjects?.();
            }}
            className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
          >
            Simulations
          </a>
          <a
            href="#projects"
            onClick={(e) => {
              e.preventDefault();
              onNavigateToProjects?.();
            }}
            className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
          >
            Lab Projects
          </a>
          <a
            href="#projects"
            onClick={(e) => {
              e.preventDefault();
              onNavigateToProjects?.();
            }}
            className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
          >
            Equations &amp; Models
          </a>
        </nav>

        {/* Right Action: Theme Toggle + Clean Blue Pill Button */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-9 h-9 rounded-full bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] text-[#1D1D1F] dark:text-[#F5F5F7] hover:border-[#007AFF]/50 hover:text-[#007AFF] dark:hover:text-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onLoginClick}
            className="px-6 py-2.5 bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold rounded-full transition-all shadow-sm hover:shadow-md active:scale-95 whitespace-nowrap cursor-pointer"
          >
            Run Simulator
          </button>

          {/* Mobile menu trigger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#E5E5EA] dark:hover:bg-[#18181D] rounded-lg transition-colors"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white dark:bg-[#0B0B0E] border-b border-[#D2D2D7] dark:border-[#242429] px-6 py-5 flex flex-col gap-4 text-xs font-medium text-[#1D1D1F]/80 dark:text-[#A1A1AA]">
          <a
            href="#projects"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigateToProjects?.();
            }}
            className="py-1 hover:text-[#1D1D1F] dark:hover:text-white"
          >
            Simulations
          </a>
          <a
            href="#projects"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigateToProjects?.();
            }}
            className="py-1 hover:text-[#1D1D1F] dark:hover:text-white"
          >
            Lab Projects
          </a>
          <a
            href="#projects"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigateToProjects?.();
            }}
            className="py-1 hover:text-[#1D1D1F] dark:hover:text-white"
          >
            Equations &amp; Models
          </a>
        </div>
      )}
    </header>
  );
};

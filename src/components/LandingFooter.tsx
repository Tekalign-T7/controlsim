import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { DashboardTab } from './Dashboard/ControlSimDashboard';

interface LandingFooterProps {
  onOpenDashboard?: (tab?: DashboardTab) => void;
  onNavigateToProjects?: () => void;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({
  onOpenDashboard,
  onNavigateToProjects,
}) => {
  return (
    <footer className="w-full bg-white dark:bg-[#0B0B0E] px-6 lg:px-12 pt-10 pb-6 text-[#1D1D1F] dark:text-[#F5F5F7] font-sans transition-colors">
      <div className="max-w-7xl mx-auto">
        {/* Main Rounded Soft-Gray Footer Surface (Matching Reference Layout) */}
        <div className="bg-[#F5F5F7] dark:bg-[#141418] rounded-[36px] sm:rounded-[44px] border border-[#E5E5EA]/80 dark:border-[#26262C] overflow-hidden flex flex-col justify-between transition-colors">
          {/* Upper 4-Column Content Grid */}
          <div className="px-7 sm:px-12 lg:px-16 pt-12 sm:pt-14 pb-8 sm:pb-10 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
            {/* Column 1: App Logo & Name */}
            <div className="md:col-span-4 flex flex-col justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/controlsim_logo_transparent.png"
                  alt="ControlSim Logo"
                  className="w-7 h-7 object-contain dark:invert"
                />
                <span className="text-lg font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  ControlSim
                </span>
              </div>
            </div>

            {/* Column 2: Explore Links */}
            <div className="md:col-span-2 flex flex-col gap-2.5 text-xs">
              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">Explore</span>
              <button
                onClick={() => onNavigateToProjects?.()}
                className="text-left text-[#86868B] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white transition-colors cursor-pointer"
              >
                Simulations
              </button>
              <button
                onClick={() => onOpenDashboard?.('overview')}
                className="text-left text-[#86868B] dark:text-[#9CA3AF] hover:text-[#1D1D1F] dark:hover:text-white transition-colors cursor-pointer"
              >
                Workspace Overview
              </button>
            </div>

            {/* Column 3: Built By Micro-Badges */}
            <div className="md:col-span-3 flex flex-col gap-2.5 text-xs">
              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">Built by</span>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 bg-white dark:bg-[#1C1C22] px-2.5 py-1.5 rounded-lg border border-[#E5E5EA] dark:border-[#2E2E36] text-[11px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs">
                  <span className="w-4 h-4 rounded bg-[#007AFF]/12 text-[#007AFF] font-mono font-bold text-[10px] flex items-center justify-center">
                    T
                  </span>
                  Tekalign T.
                </span>
                <span className="inline-flex items-center gap-2 bg-white dark:bg-[#1C1C22] px-2.5 py-1.5 rounded-lg border border-[#E5E5EA] dark:border-[#2E2E36] text-[11px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs">
                  <span className="w-4 h-4 rounded bg-[#1D1D1F]/10 dark:bg-white/10 text-[#1D1D1F] dark:text-white font-mono font-bold text-[10px] flex items-center justify-center">
                    S
                  </span>
                  Solomon D.
                </span>
                <span className="inline-flex items-center gap-2 bg-white dark:bg-[#1C1C22] px-2.5 py-1.5 rounded-lg border border-[#E5E5EA] dark:border-[#2E2E36] text-[11px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs">
                  <img
                    src="/assets/aistudio/controlsim_logo_transparent.png"
                    alt=""
                    className="w-3.5 h-3.5 object-contain dark:invert"
                  />
                  ControlSim Lab
                </span>
              </div>
            </div>

            {/* Column 4: Large Action Links with Circular Arrow Badges */}
            <div className="md:col-span-3 flex flex-col">
              <button
                onClick={() => onOpenDashboard?.('overview')}
                className="group flex items-start justify-between gap-3 text-left pb-3.5 cursor-pointer"
              >
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-base sm:text-lg font-semibold text-[#007AFF] group-hover:underline">
                      Launch Studio
                    </span>
                    <span className="w-5 h-5 rounded-full bg-[#007AFF] text-white flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-3 h-3 stroke-[2.5]" />
                    </span>
                  </div>
                  <span className="text-[11px] text-[#86868B] dark:text-[#9CA3AF]">
                    Open interactive dashboard
                  </span>
                </div>
              </button>

              <div className="border-t border-[#E5E5EA] dark:border-[#26262C]" />

              <button
                onClick={() => onNavigateToProjects?.()}
                className="group flex items-start justify-between gap-3 text-left pt-3.5 cursor-pointer"
              >
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-base sm:text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:underline">
                      Lab Projects
                    </span>
                    <span className="w-5 h-5 rounded-full bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-3 h-3 stroke-[2.5]" />
                    </span>
                  </div>
                  <span className="text-[11px] text-[#86868B] dark:text-[#9CA3AF]">
                    Assigned dynamic models
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Giant Cropped Oversized Brand Wordmark at Bottom Edge */}
          <div className="w-full overflow-hidden select-none pointer-events-none px-4 sm:px-8 pt-2">
            <div className="font-sans font-extrabold text-[#1D1D1F] dark:text-[#F5F5F7] text-[17vw] sm:text-[138px] md:text-[172px] lg:text-[212px] leading-[0.74] tracking-[-0.055em] lowercase text-center whitespace-nowrap translate-y-[8%]">
              controlsim
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Credit Strip */}
        <div className="px-2 pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#86868B] dark:text-[#9CA3AF]">
          <div className="flex items-center gap-3">
            <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">ControlSim ©2026</span>
            <span>·</span>
            <span>Made by Tekalign T. &amp; Solomon D.</span>
          </div>
          <div>Control Systems Engineering</div>
        </div>
      </div>
    </footer>
  );
};

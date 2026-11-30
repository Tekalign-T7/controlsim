import React from 'react';
import { ArrowDown, Play, Sliders, Sparkles } from 'lucide-react';

interface HeroProps {
  onExploreClick: () => void;
  onTryCartPole: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onExploreClick, onTryCartPole }) => {
  return (
    <section className="relative pt-8 pb-14 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left Column: Proposition & CTAs */}
        <div className="lg:col-span-7 flex flex-col justify-center gap-6">
          {/* Metadata Kicker (Zero-Pill Rule) */}
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-sky-400 font-semibold">Control System Concepts &amp; Simulations</span>
            <span aria-hidden="true">·</span>
            <span>Zero Installation</span>
            <span aria-hidden="true">·</span>
            <span>Browser-Native Physics</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.15] text-balance">
            A Collection of Control System Concepts and Their Simulations
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
            Explore core control engineering concepts through interactive simulations. Test non-linear physical plants, tune PID loops in real-time, and inspect live time-domain and frequency-domain stability curves directly in your browser.
          </p>

          {/* Action Triggers */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={onExploreClick}
              className="flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-xl shadow-lg shadow-sky-600/25 transition-all hover:scale-[1.02] whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Explore Live Simulations</span>
            </button>

            <button
              onClick={onTryCartPole}
              className="flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-200 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-xl transition-all whitespace-nowrap"
            >
              <Sliders className="w-4 h-4 text-sky-400" />
              <span>Try Cart-Pole Balancing</span>
            </button>
          </div>

          {/* Technical Scope Indicators */}
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 pt-3">
            <span>RK4 Numerical Integration</span>
            <span aria-hidden="true">·</span>
            <span>Frequency-Domain Bode Analyzer</span>
            <span aria-hidden="true">·</span>
            <span>Complex s-Plane Pole Mapping</span>
          </div>
        </div>

        {/* Right Column: Hero Visual Asset Carrier */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-2xl group lg:h-full min-h-[340px]">
            <img
              src="/src/assets/images/hero_control_engineering_1795711120676.jpg"
              alt="Modern robotics and aerospace control engineering test laboratory"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
              referrerPolicy="no-referrer"
            />
            {/* Scrim Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent flex flex-col justify-end p-6">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-mono text-sky-400 font-semibold">
                  AEROSPACE & ROBOTICS LAB RIGS
                </span>
                <p className="text-sm font-medium text-slate-200">
                  Hardware-in-the-loop numerical dynamics modeled with real physical parameters.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4-Column KPI Metric Strip (Rule 13: Full-width row below hero split) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-12 pt-8 border-t border-slate-800/80">
        <div className="flex flex-col gap-1 p-4 bg-slate-900/60 border border-slate-800/60 rounded-xl">
          <span className="text-xs font-mono text-slate-400">Physics Solver</span>
          <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">60 FPS RK4</span>
          <span className="text-[11px] text-slate-400">Runge-Kutta 4th order integrator</span>
        </div>

        <div className="flex flex-col gap-1 p-4 bg-slate-900/60 border border-slate-800/60 rounded-xl">
          <span className="text-xs font-mono text-slate-400">Benchmark Plants</span>
          <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-sky-400">4 Systems</span>
          <span className="text-[11px] text-slate-400">Cart-Pole, Bode, Drone, 2-DOF Resonator</span>
        </div>

        <div className="flex flex-col gap-1 p-4 bg-slate-900/60 border border-slate-800/60 rounded-xl">
          <span className="text-xs font-mono text-slate-400">Tuning Feedback</span>
          <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-400">&lt; 16 ms</span>
          <span className="text-[11px] text-slate-400">Continuous instantaneous response</span>
        </div>

        <div className="flex flex-col gap-1 p-4 bg-slate-900/60 border border-slate-800/60 rounded-xl">
          <span className="text-xs font-mono text-slate-400">Analysis Duality</span>
          <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-purple-400">Time + Bode</span>
          <span className="text-[11px] text-slate-400">Step response &amp; open/closed loop margins</span>
        </div>
      </div>
    </section>
  );
};

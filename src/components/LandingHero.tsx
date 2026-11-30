import React from 'react';
import { Play, BookOpen } from 'lucide-react';

interface LandingHeroProps {
  onPrimaryClick: () => void;
  onSecondaryClick: () => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({
  onPrimaryClick,
  onSecondaryClick,
}) => {
  return (
    <section className="relative w-full pt-5 md:pt-8 pb-0 overflow-hidden flex flex-col justify-between min-h-[440px] lg:min-h-[480px] border-b border-[#E5E5EA] dark:border-[#242429] bg-white dark:bg-[#0B0B0E] transition-colors">
      {/* Background Vector Lines (Replicating the reference orbital lines) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
        <svg
          viewBox="0 0 1440 680"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full opacity-60 dark:opacity-75"
        >
          {/* Orbital ellipses & circles */}
          <ellipse
            cx="680"
            cy="210"
            rx="560"
            ry="420"
            className="stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.08"
            strokeWidth="1.2"
          />
          <ellipse
            cx="640"
            cy="270"
            rx="700"
            ry="520"
            className="stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.06"
            strokeWidth="1.2"
          />
          <circle
            cx="800"
            cy="150"
            r="340"
            className="stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.07"
            strokeWidth="1.2"
          />
          <circle
            cx="500"
            cy="360"
            r="440"
            className="stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.06"
            strokeWidth="1.2"
          />

          {/* Sweeping intersecting curved vector arcs (draw in on load) */}
          <path
            d="M 120 -50 C 340 180, 560 480, 1100 520"
            className="hero-path-draw stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.1"
            strokeWidth="1.4"
          />
          <path
            d="M 280 -80 C 480 120, 840 260, 1480 320"
            className="hero-path-draw stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.08"
            strokeWidth="1.2"
            style={{ animationDelay: '0.15s' }}
          />
          <path
            d="M -40 420 C 380 440, 720 310, 1080 -40"
            className="hero-path-draw stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.08"
            strokeWidth="1.3"
            style={{ animationDelay: '0.28s' }}
          />
          <path
            d="M 180 680 C 420 520, 890 420, 1340 120"
            className="hero-path-draw stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.1"
            strokeWidth="1.2"
            style={{ animationDelay: '0.4s' }}
          />

          {/* Tangent rays & flowing dashed signal chords */}
          <line
            x1="80"
            y1="140"
            x2="1360"
            y2="460"
            stroke="#007AFF"
            strokeOpacity="0.18"
            strokeWidth="1.2"
            strokeDasharray="6 8"
            className="hero-dash-flow"
          />
          <line
            x1="480"
            y1="-20"
            x2="960"
            y2="660"
            className="stroke-[#1D1D1F] dark:stroke-white"
            strokeOpacity="0.06"
            strokeWidth="1"
          />

          {/* Traveling control signal pulses along curved trajectories */}
          <g>
            <circle r="9" fill="#007AFF" fillOpacity="0.18">
              <animateMotion
                dur="8.5s"
                repeatCount="indefinite"
                path="M 120 -50 C 340 180, 560 480, 1100 520"
              />
            </circle>
            <circle r="3.5" fill="#007AFF" fillOpacity="0.85">
              <animateMotion
                dur="8.5s"
                repeatCount="indefinite"
                path="M 120 -50 C 340 180, 560 480, 1100 520"
              />
            </circle>
          </g>
          <g>
            <circle r="8" fill="#007AFF" fillOpacity="0.16">
              <animateMotion
                dur="10.5s"
                begin="-3.5s"
                repeatCount="indefinite"
                path="M 180 680 C 420 520, 890 420, 1340 120"
              />
            </circle>
            <circle r="3" fill="#007AFF" fillOpacity="0.8">
              <animateMotion
                dur="10.5s"
                begin="-3.5s"
                repeatCount="indefinite"
                path="M 180 680 C 420 520, 890 420, 1340 120"
              />
            </circle>
          </g>

          {/* Pulsing Intersection Node Points */}
          <g>
            <circle cx="560" cy="285" r="4" fill="none" stroke="#007AFF" strokeWidth="1.2">
              <animate attributeName="r" values="3;16;3" dur="3.6s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.65;0;0.65" dur="3.6s" repeatCount="indefinite" />
            </circle>
            <circle cx="560" cy="285" r="3.2" fill="#007AFF" fillOpacity="0.55" />
          </g>
          <g>
            <circle cx="780" cy="220" r="4" fill="none" stroke="#007AFF" strokeWidth="1.2">
              <animate attributeName="r" values="3;15;3" dur="4.2s" begin="-1.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.6;0;0.6" dur="4.2s" begin="-1.4s" repeatCount="indefinite" />
            </circle>
            <circle cx="780" cy="220" r="3.2" fill="#007AFF" fillOpacity="0.55" />
          </g>
          <g>
            <circle cx="895" cy="340" r="3" fill="none" className="stroke-[#1D1D1F] dark:stroke-white" strokeWidth="1">
              <animate attributeName="r" values="2.5;13;2.5" dur="4.8s" begin="-2.2s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.4;0;0.4" dur="4.8s" begin="-2.2s" repeatCount="indefinite" />
            </circle>
            <circle cx="895" cy="340" r="2.6" className="fill-[#1D1D1F] dark:fill-white" fillOpacity="0.35" />
          </g>
        </svg>
      </div>

      {/* Hero Layout: Proposition & Controls (Left) + Anchored Bottom-Right Engraved Robotic Arm (Right) */}
      <div className="max-w-7xl mx-auto px-6 lg:px-12 w-full flex-1 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-stretch">
        {/* Left Column: Staggered Editorial Entrance */}
        <div className="lg:col-span-7 flex flex-col justify-center items-center lg:items-start text-center lg:text-left pb-8 lg:pb-12 pt-0">
          {/* Editorial Headline */}
          <h1
            className="animate-hero-fade-up font-serif text-4xl sm:text-5xl lg:text-[58px] text-[#1D1D1F] dark:text-[#F5F5F7] font-normal tracking-tight leading-[1.12] text-balance"
            style={{ animationDelay: '0.05s' }}
          >
            A collection of control system concepts and their simulations.
          </h1>

          {/* Subtitle */}
          <p
            className="animate-hero-fade-up mt-5 text-base sm:text-lg text-[#1D1D1F]/75 dark:text-[#A1A1AA] max-w-xl font-sans leading-relaxed text-balance"
            style={{ animationDelay: '0.18s' }}
          >
            Explore core control engineering principles through interactive simulations. Test physical plants, tune PID
            controllers and state feedback in real time, and investigate transient response and stability
            margins.
          </p>

          {/* Action Buttons */}
          <div
            className="animate-hero-fade-up mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-3.5"
            style={{ animationDelay: '0.3s' }}
          >
            <button
              onClick={onPrimaryClick}
              className="flex items-center gap-2 px-7 py-3.5 bg-[#1D1D1F] hover:bg-[#000000] dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#111318] text-xs font-bold tracking-widest uppercase rounded-sm transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>LAUNCH CONTROLSIM</span>
            </button>

            <button
              onClick={onSecondaryClick}
              className="flex items-center gap-2 px-7 py-3.5 bg-white dark:bg-[#141418] hover:bg-slate-50 dark:hover:bg-[#1C1C22] border border-[#AAAAAA]/80 dark:border-[#2E2E36] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-bold tracking-widest uppercase rounded-sm transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#007AFF]" />
              <span>VIEW LAB PROJECTS</span>
            </button>
          </div>
        </div>

        {/* Right Column: Transparent Robotic Arm with smooth entrance + subtle live servo float */}
        <div className="lg:col-span-5 flex justify-center lg:justify-end items-end relative self-end">
          <div className="animate-hero-arm relative w-full max-w-[340px] sm:max-w-[390px] lg:max-w-[440px] lg:-mr-6 xl:-mr-10 flex items-end justify-end">
            <img
              src="/assets/aistudio/robot_arm_transparent.png"
              alt="ControlSim 6-DOF precision robotic manipulator arm"
              className="w-full h-auto max-h-[420px] lg:max-h-[470px] object-contain object-bottom select-none pointer-events-none block dark:invert dark:brightness-95 transition-[filter]"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

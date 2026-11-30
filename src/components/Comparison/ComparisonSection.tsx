import React from 'react';
import { Check, X, Shield, Cpu, Zap, Globe } from 'lucide-react';

export const ComparisonSection: React.FC = () => {
  const comparisonRows = [
    {
      feature: 'Startup & Setup Time',
      controlSim: 'Instantaneous (< 1 sec in browser)',
      legacy: '10–45 minute desktop installer + license manager',
      highlight: true,
    },
    {
      feature: 'Real-Time Tactile Tuning',
      controlSim: 'Fluid 60 FPS slider manipulation with immediate physical feedback',
      legacy: 'Stop simulation → edit m-file → recompile → rerun batch',
      highlight: true,
    },
    {
      feature: 'Accessibility & Cross-Platform',
      controlSim: 'Runs on Chromebooks, macOS, Linux, Windows, tablets',
      legacy: 'Requires high-end desktop workstation and OS-specific toolkits',
      highlight: false,
    },
    {
      feature: 'Telemetry & Signal Export',
      controlSim: 'Instant 1-click CSV download & oscilloscope PNG captures',
      legacy: 'Complex workspace extraction and plotting scripts',
      highlight: false,
    },
    {
      feature: 'Cost & Licensing',
      controlSim: 'Free open playground for students, engineers, and educators',
      legacy: 'Expensive commercial seat licenses ($2,000+ / seat / year)',
      highlight: true,
    },
  ];

  return (
    <section id="comparison" className="flex flex-col gap-10 py-16 border-t border-slate-800/80">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Heading and Laboratory Hardware Image */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="flex items-center gap-2 text-xs font-mono text-sky-400">
            <Zap className="w-4 h-4" />
            <span>MODERN SIMULATION BENCHMARK</span>
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-white">
            Engineered for Intuitive Physical Insight
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Traditional desktop tools are indispensable for deep numerical analysis, but their batch
            workflow decouples mathematical intuition from physical movement. ControlSim bridges the gap
            with zero latency, zero installation, and real-time physical reaction.
          </p>

          <div className="relative rounded-2xl overflow-hidden border border-slate-800 group shadow-lg">
            <img
              src="/src/assets/images/mechatronics_cartpole_rig_1795711122829.jpg"
              alt="Mechatronics cart-pole physical dynamic test apparatus in university robotics laboratory"
              className="w-full h-56 object-cover object-center group-hover:scale-105 transition-transform duration-500"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent flex items-end p-4">
              <span className="text-xs font-mono text-slate-300">
                Validated against physical mechatronics linear encoder test rigs
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Comparative Matrix */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            <span className="font-semibold text-white text-sm">Feature Comparison</span>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-sky-400 font-bold">ControlSim</span>
              <span className="text-slate-500">Legacy Desktop Suites</span>
            </div>
          </div>

          <div className="divide-y divide-slate-800/80">
            {comparisonRows.map((row, idx) => (
              <div
                key={idx}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                  row.highlight ? 'bg-slate-950/30' : ''
                }`}
              >
                <div className="font-medium text-slate-200 sm:w-1/3">{row.feature}</div>

                <div className="flex items-start gap-2 sm:w-1/3 text-sky-300 font-mono">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{row.controlSim}</span>
                </div>

                <div className="flex items-start gap-2 sm:w-1/3 text-slate-400 font-mono">
                  <X className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                  <span>{row.legacy}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-400 gap-3">
            <span>Perfect companion for control courses, robotics labs, and interview prep.</span>
            <a
              href="#playground"
              className="text-sky-400 hover:text-sky-300 font-mono font-medium"
            >
              Start Simulating →
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

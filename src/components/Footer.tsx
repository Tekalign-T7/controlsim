import React from 'react';
import { Gauge, Keyboard, BookOpen, ExternalLink, Terminal } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full bg-slate-950 border-t border-slate-800/80 pt-12 pb-8 text-xs text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Brand & Mission */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <div className="w-6 h-6 rounded bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400">
                <Gauge className="w-3.5 h-3.5" />
              </div>
              <span>ControlSim</span>
            </div>
            <p className="text-slate-400 leading-relaxed max-w-sm">
              An interactive, browser-native simulation studio for modern control engineering, dynamic
              systems modeling, and tactile parameter tuning.
            </p>
            <div className="text-[11px] font-mono text-slate-400 pt-2">
              Runge-Kutta 4th Order Physics · HTML5 Canvas 60 FPS · Zero Telemetry
            </div>
          </div>

          {/* Keyboard Shortcuts Reference */}
          <div className="md:col-span-4 flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
              <Keyboard className="w-3.5 h-3.5 text-sky-400" />
              <span>Interactive Controls &amp; Shortcuts</span>
            </div>
            <div className="flex flex-col gap-1.5 font-mono text-[11px] text-slate-400">
              <div className="flex items-center justify-between border-b border-slate-900 pb-1">
                <span>Spacebar</span>
                <span className="text-slate-300">Pause / Resume Simulation</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-900 pb-1">
                <span>R Key</span>
                <span className="text-slate-300">Reset Initial Conditions</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-900 pb-1">
                <span>D Key</span>
                <span className="text-slate-300">Inject 10N Disturbance</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Mouse Click / Drag</span>
                <span className="text-slate-300">Perturb Pendulum, Altitude, Mass</span>
              </div>
            </div>
          </div>

          {/* Academic & Reference Resources */}
          <div className="md:col-span-3 flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
              <BookOpen className="w-3.5 h-3.5 text-sky-400" />
              <span>Classical References</span>
            </div>
            <ul className="flex flex-col gap-1.5 text-[11px] text-slate-400">
              <li>Franklin, Powell, Emami-Naeini — Feedback Control of Dynamic Systems</li>
              <li>Ogata, K. — Modern Control Engineering</li>
              <li>Åström &amp; Murray — Feedback Systems: An Introduction for Scientists &amp; Engineers</li>
              <li>Ziegler, J. G., &amp; Nichols, N. B. — Optimum Settings for Automatic Controllers</li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Zero-Pill Links */}
        <div className="pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
          <div>
            © {new Date().getFullYear()} ControlSim Project. Free and open educational simulation software.
          </div>
          <div className="flex items-center gap-4">
            <a href="#playground" className="hover:text-slate-300 transition-colors">Playground</a>
            <span>·</span>
            <a href="#models" className="hover:text-slate-300 transition-colors">Physical Models</a>
            <span>·</span>
            <a href="#architecture" className="hover:text-slate-300 transition-colors">Architecture</a>
            <span>·</span>
            <a href="#curriculum" className="hover:text-slate-300 transition-colors">Curriculum</a>
          </div>
        </div>
      </div>
    </footer>
  );
};

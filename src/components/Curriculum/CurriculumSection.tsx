import React from 'react';
import { ArrowUpRight, BookOpen, CheckCircle2 } from 'lucide-react';
import { SimulationModelType } from '../../types/controls';

interface CurriculumSectionProps {
  onLoadExperiment: (model: SimulationModelType, presetName: string) => void;
}

export const CurriculumSection: React.FC<CurriculumSectionProps> = ({ onLoadExperiment }) => {
  const experiments = [
    {
      index: '01',
      title: 'Transient Response & Damping Dynamics',
      system: 'transfer-function' as SimulationModelType,
      preset: 'tf-underdamped',
      formula: 'ζ = c / (2√(k·m)), ωn = √(k/m)',
      description:
        'Explore how damping ratio ζ dictates system overshoot and oscillation. Transition from underdamped ringing to critical damping without unwanted delay.',
      takeaways: [
        'Underdamped (ζ < 1) causes high overshoot and ringing',
        'Critically damped (ζ = 1) achieves the fastest non-oscillatory rise',
        'Overdamped (ζ > 1) induces sluggish, sluggish response',
      ],
      tag: 'Time-Domain Analysis',
    },
    {
      index: '02',
      title: 'Frequency-Domain Stability & Bode Margins',
      system: 'transfer-function' as SimulationModelType,
      preset: 'tf-critically-damped',
      formula: 'PM = 180° + ∠L(jωgc), GM = -20log10|L(jωpc)|',
      description:
        'Analyze closed-loop robustness using logarithmic Bode magnitude and phase curves. Detect instability thresholds before deploying to physical actuators.',
      takeaways: [
        'Phase Margin > 45° guarantees well-damped transient response',
        'Gain Crossover Frequency ωgc sets closed-loop control bandwidth',
        'Phase lag exceeding -180° turns negative feedback into destructive positive feedback',
      ],
      tag: 'Bode & Nyquist Criterion',
    },
    {
      index: '03',
      title: 'Disturbance Rejection & Integrator Windup',
      system: 'drone' as SimulationModelType,
      preset: 'drone-wind-resistant',
      formula: 'e_{ss} = lim_{s→0} s · E(s) = 0 with 1/s integrator',
      description:
        'Observe how constant wind loads on a quadcopter cause steady-state altitude droop unless integral gain Ki is engaged with anti-windup saturation clamping.',
      takeaways: [
        'Pure Proportional (P) control always suffers from steady-state error under load',
        'Integral action (I) ramps effort until error is strictly zero',
        'Anti-windup clamping prevents large overshoot after actuator saturation',
      ],
      tag: 'Robust Disturbance Rejection',
    },
    {
      index: '04',
      title: 'Inverted Pendulum Balancing & State Feedback',
      system: 'cartpole' as SimulationModelType,
      preset: 'cartpole-optimal',
      formula: 'u(t) = -K · x(t) = -[Kp_x, Kd_x, Kp_θ, Kd_θ] · x',
      description:
        'Master the benchmark non-linear benchmark problem of robotics: stabilizing an open-loop unstable inverted pendulum while regulating cart cartesian track position.',
      takeaways: [
        'Open-loop pole exists in the Right-Half Complex Plane (unstable)',
        'Cascade inner angle loop + outer position loop restores stability',
        'Survives direct horizontal impulse perturbations up to 15 Newtons',
      ],
      tag: 'Robotics & Inverted Systems',
    },
  ];

  return (
    <section id="curriculum" className="flex flex-col gap-8 py-16 border-t border-slate-800/80">
      <div className="flex flex-col gap-2 max-w-2xl">
        <div className="flex items-center gap-2 text-xs font-mono text-sky-400">
          <BookOpen className="w-4 h-4" />
          <span>CONTROL LAB CURRICULUM</span>
        </div>
        <h2 className="text-3xl font-bold tracking-tight text-white">
          Guided Control Engineering Modules
        </h2>
        <p className="text-sm text-slate-400 leading-relaxed">
          Four comprehensive experiments designed for engineering students, roboticists, and control
          practitioners. Click any experiment to load the exact plant and controller preset into the
          simulation playground.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {experiments.map((exp) => (
          <div
            key={exp.index}
            className="flex flex-col justify-between p-6 bg-slate-900 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all group"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                <span className="text-sky-400 font-bold">{exp.index}. EXPERIMENT</span>
                <span>{exp.tag}</span>
              </div>

              <h3 className="text-lg font-bold text-white group-hover:text-sky-300 transition-colors">
                {exp.title}
              </h3>

              <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 font-mono text-xs text-amber-300">
                {exp.formula}
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">{exp.description}</p>

              <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-800/60">
                {exp.takeaways.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-[11px] text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-6 mt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-mono">
                System: {exp.system.toUpperCase()}
              </span>
              <button
                onClick={() => {
                  onLoadExperiment(exp.system, exp.preset);
                  const el = document.getElementById('playground');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-800 hover:bg-sky-600 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Launch In Playground</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

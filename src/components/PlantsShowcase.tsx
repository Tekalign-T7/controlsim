import React from 'react';
import { Activity, Wind, Navigation, Radio, ArrowRight } from 'lucide-react';
import { SimulationModelType } from '../types/controls';

interface PlantsShowcaseProps {
  onSelectPlant: (model: SimulationModelType) => void;
}

export const PlantsShowcase: React.FC<PlantsShowcaseProps> = ({ onSelectPlant }) => {
  const plants = [
    {
      id: 'cartpole' as SimulationModelType,
      title: 'Inverted Pendulum (Cart-Pole)',
      icon: Activity,
      category: 'Non-Linear & Unstable',
      equation: 'θ̈ = (g·sinθ + cosθ·[-u - m·l·θ̇²·sinθ] / [M+m]) / (l·[4/3 - m·cos²θ / (M+m)])',
      description:
        'A canonical benchmark in robotics and aerospace control. Open-loop unstable with a positive real pole in the Right-Half Plane. Requires rapid continuous state feedback to prevent gravitational collapse.',
      highlights: ['Non-linear coupled dynamics', 'Cascade inner/outer loop PID', 'Impulse disturbance recovery'],
      accentColor: 'text-sky-400',
    },
    {
      id: 'transfer-function' as SimulationModelType,
      title: '2nd-Order Plant & Bode Analyzer',
      icon: Radio,
      category: 'Linear System & Frequency Domain',
      equation: 'G(s) = ωn² / (s² + 2ζωn·s + ωn²),  C(s) = Kp + Ki/s + Kd·s',
      description:
        'The fundamental workhorse of feedback control theory. Inspect transient step response metrics (Tr, Ts, Mp, ess) side-by-side with logarithmic Bode magnitude and phase curves.',
      highlights: ['Damping regimes (ζ < 1, ζ = 1, ζ > 1)', 'Gain Margin (GM) & Phase Margin (PM)', 'Complex s-Plane Pole Mapping'],
      accentColor: 'text-purple-400',
    },
    {
      id: 'drone' as SimulationModelType,
      title: 'Quadcopter Altitude Autopilot',
      icon: Navigation,
      category: 'Aerospace & Disturbance Rejection',
      equation: 'm·z̈ = T(t) - m·g - c_d·ż|ż| + F_wind(t),  τ·Ṫ + T = T_cmd',
      description:
        'Simulates vertical multi-rotor flight dynamics with realistic actuator motor delay (tau), aerodynamic quadratic drag, and sudden downward wind gusts requiring integral anti-windup control.',
      highlights: ['First-order motor delay lag', 'Gravity feed-forward compensation', 'Actuator thrust saturation [0, Tmax]'],
      accentColor: 'text-emerald-400',
    },
    {
      id: 'mass-spring' as SimulationModelType,
      title: '2-DOF Coupled Mass-Spring-Damper',
      icon: Wind,
      category: 'Structural Dynamics & Vibration Isolation',
      equation: 'M·Ẍ + C·Ẋ + K·X = F_base(ω) + U_active',
      description:
        'Vibration absorber and active skyhook damping. Explore mechanical resonance phenomena where driving frequencies coincide with structural eigenfrequencies, and neutralize vibration via tuned secondary mass.',
      highlights: ['Harmonic base shaker excitation', 'Tuned Mass Absorber (TMD)', 'Active velocity feedback skyhook damping'],
      accentColor: 'text-amber-400',
    },
  ];

  return (
    <section id="models" className="flex flex-col gap-8 py-16 border-t border-slate-800/80">
      <div className="flex flex-col gap-2 max-w-2xl">
        <span className="text-xs font-mono text-sky-400 uppercase tracking-wider font-semibold">
          PHYSICAL SYSTEM MODELS
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-white">
          Explore Classical Dynamic Plants
        </h2>
        <p className="text-sm text-slate-400 leading-relaxed">
          Each system is modeled with verified physical differential equations and integrated using 60 FPS
          Runge-Kutta solvers. Select any plant to immediately begin testing controllers.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {plants.map((plant) => {
          const IconComponent = plant.icon;
          return (
            <div
              key={plant.id}
              className="flex flex-col justify-between p-6 bg-slate-900 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all group"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-sky-400">
                      <IconComponent className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-mono text-slate-400">{plant.category}</span>
                  </div>
                </div>

                <h3 className="text-xl font-bold text-white group-hover:text-sky-300 transition-colors">
                  {plant.title}
                </h3>

                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[11px] text-amber-300 overflow-x-auto">
                  {plant.equation}
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">{plant.description}</p>

                <div className="flex flex-wrap gap-2 pt-2">
                  {plant.highlights.map((h, i) => (
                    <span
                      key={i}
                      className="text-[11px] font-mono text-slate-400 bg-slate-950/80 px-2.5 py-1 rounded border border-slate-800"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-6 mt-4 border-t border-slate-800 flex items-center justify-between">
                <button
                  onClick={() => {
                    onSelectPlant(plant.id);
                    const el = document.getElementById('playground');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-sky-600 rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>Simulate {plant.title.split(' ')[0]}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

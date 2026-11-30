import React, { useState } from 'react';
import { Layers, Activity, Cpu, ShieldAlert, Radio, HelpCircle } from 'lucide-react';

interface BlockDetail {
  id: string;
  name: string;
  symbol: string;
  description: string;
  equation: string;
  role: string;
  designRule: string;
}

const BLOCKS: Record<string, BlockDetail> = {
  comparator: {
    id: 'comparator',
    name: 'Summing Junction (Error Detector)',
    symbol: 'Σ',
    description: 'Computes the instantaneous deviation between the desired reference setpoint and measured plant output.',
    equation: 'e(t) = r(t) - y_{meas}(t)',
    role: 'Negative feedback subtraction ensures the controller acts in the direction that restores equilibrium.',
    designRule: 'Phase shift must not turn negative feedback into positive feedback at crossover frequency.',
  },
  controller: {
    id: 'controller',
    name: 'PID / State-Space Controller',
    symbol: 'C(s)',
    description: 'Generates the corrective control effort using proportional, integral, and derivative terms.',
    equation: 'u(t) = K_p e(t) + K_i \\int e(\\tau) d\\tau + K_d \\frac{de(t)}{dt}',
    role: 'Shapes transient rise time (Kp), eliminates steady-state droop (Ki), and injects velocity damping (Kd).',
    designRule: 'Include anti-windup clamping on integral term and derivative filtering to reject sensor noise.',
  },
  actuator: {
    id: 'actuator',
    name: 'Actuator Dynamics & Saturation',
    symbol: 'Sat(u)',
    description: 'Physical limitations of motors, hydraulic valves, and electrical amplifiers (voltage, current, torque).',
    equation: 'u_{sat}(t) = \\text{clamp}(u(t), -u_{max}, +u_{max})',
    role: 'Prevents non-linear destruction of mechanical components while setting upper limits on acceleration.',
    designRule: 'Ensure integrator anti-windup is active whenever |u(t)| exceeds saturation boundary.',
  },
  plant: {
    id: 'plant',
    name: 'Physical Dynamic Plant',
    symbol: 'G(s)',
    description: 'The real-world system being controlled (e.g., inverted pendulum cart, quadcopter, DC motor).',
    equation: 'G(s) = \\frac{Y(s)}{U(s)} = \\frac{\\omega_n^2}{s^2 + 2\\zeta \\omega_n s + \\omega_n^2}',
    role: 'Governs physical inertia, friction, aerodynamic drag, and natural resonant frequencies.',
    designRule: 'All poles must reside in open Left-Half Complex Plane (Re(p) < 0) for asymptotic stability.',
  },
  disturbance: {
    id: 'disturbance',
    name: 'External Disturbance Input',
    symbol: 'D(s)',
    description: 'Unmodeled external forces (e.g., wind gusts on a drone, road bumps on a car suspension).',
    equation: 'Y(s) = \\frac{G(s)C(s)}{1 + G(s)C(s)} R(s) + \\frac{G(s)}{1 + G(s)C(s)} D(s)',
    role: 'Closed-loop sensitivity function S(s) = 1/(1+GC) defines the attenuation factor for disturbances.',
    designRule: 'High low-frequency loop gain (|GC| >> 1) drives disturbance error toward zero.',
  },
  sensor: {
    id: 'sensor',
    name: 'Feedback Sensor / Transducer',
    symbol: 'H(s)',
    description: 'Optical encoders, IMU gyroscopes, and hall sensors measuring state variables with band-limited delay.',
    equation: 'H(s) = \\frac{1}{\\tau_{sensor} s + 1}',
    role: 'Converts physical quantities into digital or analog electrical feedback signals.',
    designRule: 'Sensor bandwidth must be at least 5x–10x higher than the closed-loop system bandwidth.',
  },
};

export const InteractiveBlockDiagram: React.FC = () => {
  const [selectedBlockId, setSelectedBlockId] = useState<string>('controller');
  const activeBlock = BLOCKS[selectedBlockId];

  return (
    <div className="flex flex-col gap-6 p-6 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 text-xs text-sky-400 font-mono">
          <Layers className="w-4 h-4" />
          <span>CLOSED-LOOP ANATOMY</span>
        </div>
        <h3 className="text-xl font-bold text-white tracking-tight">
          Interactive Feedback Architecture
        </h3>
        <p className="text-sm text-slate-400 max-w-2xl">
          Click any operational block in the negative feedback loop to inspect its mathematical transfer
          function, differential equations, and stabilization rules.
        </p>
      </div>

      {/* Visual Block Diagram Canvas */}
      <div className="w-full overflow-x-auto pb-2">
        <div className="min-w-[760px] p-6 bg-slate-950 rounded-xl border border-slate-800/80 relative flex flex-col items-center gap-6">
          {/* Main Forward Path */}
          <div className="flex items-center justify-between w-full relative z-10">
            {/* Reference Input */}
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-mono text-amber-400 font-semibold mb-1">r(t) Setpoint</span>
              <div className="w-8 h-8 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 text-xs font-mono">
                R(s)
              </div>
            </div>

            {/* Arrow to Comparator */}
            <div className="flex-1 flex items-center px-1">
              <div className="w-full h-0.5 bg-slate-700 relative">
                <span className="absolute right-0 top-1/2 -translate-y-1/2 border-solid border-l-slate-400 border-l-[6px] border-y-transparent border-y-[4px] border-r-0" />
              </div>
              <span className="text-xs font-mono text-slate-400 pl-1">+</span>
            </div>

            {/* Summing Junction */}
            <button
              onClick={() => setSelectedBlockId('comparator')}
              className={`w-12 h-12 rounded-full border-2 flex items-center justify-center font-bold text-base transition-all ${
                selectedBlockId === 'comparator'
                  ? 'border-sky-400 bg-sky-950 text-sky-300 shadow-md shadow-sky-500/20 scale-105'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              Σ
            </button>

            {/* Error signal */}
            <div className="flex-1 flex items-center px-1 relative">
              <div className="w-full h-0.5 bg-slate-700 relative">
                <span className="absolute right-0 top-1/2 -translate-y-1/2 border-solid border-l-slate-400 border-l-[6px] border-y-transparent border-y-[4px] border-r-0" />
              </div>
              <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-mono text-rose-400">
                e(t) Error
              </span>
            </div>

            {/* Controller Block */}
            <button
              onClick={() => setSelectedBlockId('controller')}
              className={`px-4 py-3 rounded-lg border-2 flex flex-col items-center min-w-[120px] transition-all ${
                selectedBlockId === 'controller'
                  ? 'border-sky-400 bg-sky-950 text-sky-300 shadow-md shadow-sky-500/20 scale-105'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Cpu className="w-4 h-4 mb-1 text-sky-400" />
              <span className="text-xs font-bold font-mono">C(s)</span>
              <span className="text-[10px] text-slate-400">PID Controller</span>
            </button>

            {/* Signal to Actuator */}
            <div className="flex-1 flex items-center px-1 relative">
              <div className="w-full h-0.5 bg-slate-700 relative">
                <span className="absolute right-0 top-1/2 -translate-y-1/2 border-solid border-l-slate-400 border-l-[6px] border-y-transparent border-y-[4px] border-r-0" />
              </div>
              <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-mono text-purple-400">
                u(t)
              </span>
            </div>

            {/* Saturation Block */}
            <button
              onClick={() => setSelectedBlockId('actuator')}
              className={`px-3 py-3 rounded-lg border-2 flex flex-col items-center min-w-[100px] transition-all ${
                selectedBlockId === 'actuator'
                  ? 'border-sky-400 bg-sky-950 text-sky-300 shadow-md shadow-sky-500/20 scale-105'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              <ShieldAlert className="w-4 h-4 mb-1 text-amber-400" />
              <span className="text-xs font-bold font-mono">Sat(u)</span>
              <span className="text-[10px] text-slate-400">Saturation</span>
            </button>

            {/* Signal to Plant */}
            <div className="flex-1 flex items-center px-1">
              <div className="w-full h-0.5 bg-slate-700 relative">
                <span className="absolute right-0 top-1/2 -translate-y-1/2 border-solid border-l-slate-400 border-l-[6px] border-y-transparent border-y-[4px] border-r-0" />
              </div>
            </div>

            {/* Plant Block */}
            <button
              onClick={() => setSelectedBlockId('plant')}
              className={`px-4 py-3 rounded-lg border-2 flex flex-col items-center min-w-[130px] transition-all ${
                selectedBlockId === 'plant'
                  ? 'border-sky-400 bg-sky-950 text-sky-300 shadow-md shadow-sky-500/20 scale-105'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Activity className="w-4 h-4 mb-1 text-emerald-400" />
              <span className="text-xs font-bold font-mono">G(s)</span>
              <span className="text-[10px] text-slate-400">Physical Plant</span>
            </button>

            {/* Output Path */}
            <div className="flex-1 flex items-center px-1">
              <div className="w-full h-0.5 bg-slate-700 relative">
                <span className="absolute right-0 top-1/2 -translate-y-1/2 border-solid border-l-slate-400 border-l-[6px] border-y-transparent border-y-[4px] border-r-0" />
              </div>
            </div>

            {/* Output y(t) */}
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-mono text-sky-400 font-semibold mb-1">y(t) Output</span>
              <div className="w-8 h-8 rounded-full bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 text-xs font-mono">
                Y(s)
              </div>
            </div>
          </div>

          {/* Feedback Path Loop Below */}
          <div className="w-full flex items-center justify-between px-20">
            {/* Left drop line from comparator */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-400">-</span>
              <div className="w-32 h-0.5 bg-slate-700" />
            </div>

            {/* Sensor Feedback Block */}
            <button
              onClick={() => setSelectedBlockId('sensor')}
              className={`px-4 py-2 rounded-lg border-2 flex items-center gap-2 transition-all ${
                selectedBlockId === 'sensor'
                  ? 'border-sky-400 bg-sky-950 text-sky-300 shadow-md shadow-sky-500/20'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Radio className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-xs font-mono font-bold">H(s) Sensor Feedback</span>
            </button>

            {/* Right return line from output */}
            <div className="w-32 h-0.5 bg-slate-700" />
          </div>

          {/* Disturbance Badge */}
          <div className="absolute top-2 right-40">
            <button
              onClick={() => setSelectedBlockId('disturbance')}
              className={`px-2.5 py-1 text-[11px] font-mono rounded border flex items-center gap-1.5 transition-all ${
                selectedBlockId === 'disturbance'
                  ? 'border-rose-400 bg-rose-950/80 text-rose-300'
                  : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>+ d(t) Disturbance Input</span>
            </button>
          </div>
        </div>
      </div>

      {/* Selected Block Detailed Dossier */}
      {activeBlock && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-950/80 rounded-xl border border-slate-800">
          <div className="flex flex-col gap-1 md:col-span-1 border-b md:border-b-0 md:border-r border-slate-800/80 pb-3 md:pb-0 md:pr-4">
            <span className="text-[11px] font-mono uppercase text-sky-400 font-semibold">
              Selected Subsystem
            </span>
            <h4 className="text-base font-bold text-white">{activeBlock.name}</h4>
            <p className="text-xs text-slate-400 leading-relaxed mt-1">{activeBlock.description}</p>
          </div>

          <div className="flex flex-col gap-1 md:col-span-1 border-b md:border-b-0 md:border-r border-slate-800/80 pb-3 md:pb-0 md:pr-4">
            <span className="text-[11px] font-mono uppercase text-slate-400 font-semibold">
              Governing Equation
            </span>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-800 font-mono text-xs text-amber-300 my-1 overflow-x-auto">
              {activeBlock.equation}
            </div>
            <p className="text-[11px] text-slate-400">{activeBlock.role}</p>
          </div>

          <div className="flex flex-col gap-1 md:col-span-1">
            <span className="text-[11px] font-mono uppercase text-emerald-400 font-semibold flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5" />
              Engineering Design Rule
            </span>
            <p className="text-xs text-slate-300 leading-relaxed mt-1">
              {activeBlock.designRule}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { Play, Pause, RotateCcw, FastForward, Zap, Wind } from 'lucide-react';
import {
  CartPoleParameters,
  DroneParameters,
  MassSpringParameters,
  SimulationModelType,
  TransferFunctionParameters,
} from '../../types/controls';

interface ControlPanelProps {
  modelType: SimulationModelType;
  isRunning: boolean;
  simSpeed: number;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onInjectDisturbance: (force: number) => void;

  cartPoleParams: CartPoleParameters;
  onUpdateCartPole: (p: Partial<CartPoleParameters>) => void;

  tfParams: TransferFunctionParameters;
  onUpdateTf: (p: Partial<TransferFunctionParameters>) => void;

  droneParams: DroneParameters;
  onUpdateDrone: (p: Partial<DroneParameters>) => void;

  massSpringParams: MassSpringParameters;
  onUpdateMassSpring: (p: Partial<MassSpringParameters>) => void;

  onApplyPreset: (name: string) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  modelType,
  isRunning,
  simSpeed,
  onTogglePlay,
  onStep,
  onReset,
  onChangeSpeed,
  onInjectDisturbance,

  cartPoleParams,
  onUpdateCartPole,

  tfParams,
  onUpdateTf,

  droneParams,
  onUpdateDrone,

  massSpringParams,
  onUpdateMassSpring,

  onApplyPreset,
}) => {
  return (
    <div className="flex flex-col gap-5 p-5 bg-slate-900/90 border border-slate-800 rounded-xl">
      {/* Simulation Master Transport Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <button
            onClick={onTogglePlay}
            className={`flex items-center gap-2 px-4 py-2 font-medium text-xs rounded-lg transition-colors whitespace-nowrap ${
              isRunning
                ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30'
                : 'bg-sky-600 text-white hover:bg-sky-500 shadow-sm'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Sim</span>
              </>
            )}
          </button>

          <button
            onClick={onStep}
            disabled={isRunning}
            title="Single step +0.05s forward"
            className="flex items-center gap-1 px-3 py-2 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Step</span>
          </button>

          <button
            onClick={onReset}
            title="Reset simulation to initial state"
            className="flex items-center gap-1 px-3 py-2 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {/* Speed Selector */}
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <span>Speed:</span>
          <div className="flex items-center bg-slate-800 rounded-lg p-0.5">
            {[0.5, 1.0, 2.0].map((s) => (
              <button
                key={s}
                onClick={() => onChangeSpeed(s)}
                className={`px-2 py-1 text-[11px] font-mono rounded ${
                  simSpeed === s ? 'bg-sky-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        {/* Disturbance Triggers */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onInjectDisturbance(10)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg transition-colors"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>+10N Impulse</span>
          </button>
          <button
            onClick={() => onInjectDisturbance(-10)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg transition-colors"
          >
            <Wind className="w-3.5 h-3.5" />
            <span>-10N Gust</span>
          </button>
        </div>
      </div>

      {/* Model-Specific Parameter Deck */}
      {modelType === 'cartpole' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Cart-Pole Controller & Plant Parameters
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Presets:</span>
              <button
                onClick={() => onApplyPreset('cartpole-optimal')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-sky-400 rounded"
              >
                Balanced
              </button>
              <button
                onClick={() => onApplyPreset('cartpole-aggressive')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 rounded"
              >
                Aggressive
              </button>
              <button
                onClick={() => onApplyPreset('cartpole-underdamped')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-amber-400 rounded"
              >
                Underdamped
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            {/* Angle Balancing Loop */}
            <div className="flex flex-col gap-2.5 p-3 bg-slate-950/60 rounded-lg border border-slate-800/60">
              <span className="text-[11px] font-semibold text-sky-400">Inner Loop: Angle Balancer (θ)</span>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Angle Kp</span>
                  <span className="text-slate-200">{cartPoleParams.angleKp.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="120"
                  step="1"
                  value={cartPoleParams.angleKp}
                  onChange={(e) => onUpdateCartPole({ angleKp: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Angle Kd</span>
                  <span className="text-slate-200">{cartPoleParams.angleKd.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="40"
                  step="0.5"
                  value={cartPoleParams.angleKd}
                  onChange={(e) => onUpdateCartPole({ angleKd: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Angle Ki</span>
                  <span className="text-slate-200">{cartPoleParams.angleKi.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="15"
                  step="0.2"
                  value={cartPoleParams.angleKi}
                  onChange={(e) => onUpdateCartPole({ angleKi: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>

            {/* Position Regulation Loop */}
            <div className="flex flex-col gap-2.5 p-3 bg-slate-950/60 rounded-lg border border-slate-800/60">
              <span className="text-[11px] font-semibold text-purple-400">Outer Loop: Cart Position (x)</span>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Target Position</span>
                  <span className="text-slate-200">{cartPoleParams.targetPosition.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  min="-1.8"
                  max="1.8"
                  step="0.05"
                  value={cartPoleParams.targetPosition}
                  onChange={(e) => onUpdateCartPole({ targetPosition: parseFloat(e.target.value) })}
                  className="w-full accent-purple-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Position Kp</span>
                  <span className="text-slate-200">{cartPoleParams.posKp.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.1"
                  value={cartPoleParams.posKp}
                  onChange={(e) => onUpdateCartPole({ posKp: parseFloat(e.target.value) })}
                  className="w-full accent-purple-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Position Kd</span>
                  <span className="text-slate-200">{cartPoleParams.posKd.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="15"
                  step="0.2"
                  value={cartPoleParams.posKd}
                  onChange={(e) => onUpdateCartPole({ posKd: parseFloat(e.target.value) })}
                  className="w-full accent-purple-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {modelType === 'transfer-function' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Plant &amp; PID Controller Parameters
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Presets:</span>
              <button
                onClick={() => onApplyPreset('tf-critically-damped')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-sky-400 rounded"
              >
                Crit. Damped (ζ=1.0)
              </button>
              <button
                onClick={() => onApplyPreset('tf-underdamped')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-amber-400 rounded"
              >
                Underdamped (ζ=0.3)
              </button>
              <button
                onClick={() => onApplyPreset('tf-overdamped')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 rounded"
              >
                Overdamped (ζ=2.0)
              </button>
              <button
                onClick={() => onApplyPreset('tf-ziegler')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded"
              >
                Ziegler-Nichols
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            {/* Plant Dynamics G(s) */}
            <div className="flex flex-col gap-2.5 p-3 bg-slate-950/60 rounded-lg border border-slate-800/60">
              <span className="text-[11px] font-semibold text-sky-400">
                Plant Dynamics: G(s) = ωn² / (s² + 2ζωn s + ωn²)
              </span>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Natural Frequency ωn</span>
                  <span className="text-slate-200">{tfParams.wn.toFixed(1)} rad/s</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="10"
                  step="0.1"
                  value={tfParams.wn}
                  onChange={(e) => onUpdateTf({ wn: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Damping Ratio ζ</span>
                  <span className="text-slate-200">{tfParams.zeta.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="2.5"
                  step="0.05"
                  value={tfParams.zeta}
                  onChange={(e) => onUpdateTf({ zeta: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Signal waveform */}
              <div className="pt-1">
                <span className="text-slate-400 block mb-1">Input Excitation Signal</span>
                <div className="flex items-center gap-1">
                  {(['step', 'square', 'sine', 'ramp'] as const).map((sig) => (
                    <button
                      key={sig}
                      onClick={() => onUpdateTf({ inputSignalType: sig })}
                      className={`px-2 py-1 text-[11px] capitalize rounded ${
                        tfParams.inputSignalType === sig
                          ? 'bg-sky-600 text-white font-medium'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sig}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* PID Controller C(s) */}
            <div className="flex flex-col gap-2.5 p-3 bg-slate-950/60 rounded-lg border border-slate-800/60">
              <span className="text-[11px] font-semibold text-emerald-400">
                PID Controller: C(s) = Kp + Ki/s + Kd·s
              </span>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Proportional Gain Kp</span>
                  <span className="text-slate-200">{tfParams.kp.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="25"
                  step="0.2"
                  value={tfParams.kp}
                  onChange={(e) => onUpdateTf({ kp: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Integral Gain Ki</span>
                  <span className="text-slate-200">{tfParams.ki.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  step="0.2"
                  value={tfParams.ki}
                  onChange={(e) => onUpdateTf({ ki: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Derivative Gain Kd</span>
                  <span className="text-slate-200">{tfParams.kd.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="8"
                  step="0.05"
                  value={tfParams.kd}
                  onChange={(e) => onUpdateTf({ kd: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {modelType === 'drone' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quadcopter Altitude &amp; Motor Dynamics
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Presets:</span>
              <button
                onClick={() => onApplyPreset('drone-snappy')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-sky-400 rounded"
              >
                Snappy Hover
              </button>
              <button
                onClick={() => onApplyPreset('drone-wind-resistant')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded"
              >
                Wind Resistant
              </button>
              <button
                onClick={() => onApplyPreset('drone-sluggish')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-amber-400 rounded"
              >
                High Motor Lag
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="flex flex-col gap-2.5 p-3 bg-slate-950/60 rounded-lg border border-slate-800/60">
              <span className="text-[11px] font-semibold text-sky-400">Flight Setpoint &amp; Vehicle Properties</span>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Target Altitude</span>
                  <span className="text-slate-200">{droneParams.targetAltitude.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="7.5"
                  step="0.1"
                  value={droneParams.targetAltitude}
                  onChange={(e) => onUpdateDrone({ targetAltitude: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Drone Mass (m)</span>
                  <span className="text-slate-200">{droneParams.mass.toFixed(2)} kg</span>
                </div>
                <input
                  type="range"
                  min="0.4"
                  max="3.0"
                  step="0.1"
                  value={droneParams.mass}
                  onChange={(e) => onUpdateDrone({ mass: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Motor Delay (τ)</span>
                  <span className="text-slate-200">{droneParams.motorTimeConstant.toFixed(2)} s</span>
                </div>
                <input
                  type="range"
                  min="0.02"
                  max="0.30"
                  step="0.02"
                  value={droneParams.motorTimeConstant}
                  onChange={(e) => onUpdateDrone({ motorTimeConstant: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2.5 p-3 bg-slate-950/60 rounded-lg border border-slate-800/60">
              <span className="text-[11px] font-semibold text-emerald-400">Altitude PID Autopilot</span>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Altitude Kp</span>
                  <span className="text-slate-200">{droneParams.kp.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="50"
                  step="1"
                  value={droneParams.kp}
                  onChange={(e) => onUpdateDrone({ kp: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Altitude Ki</span>
                  <span className="text-slate-200">{droneParams.ki.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  step="0.5"
                  value={droneParams.ki}
                  onChange={(e) => onUpdateDrone({ ki: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Altitude Kd</span>
                  <span className="text-slate-200">{droneParams.kd.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="25"
                  step="0.5"
                  value={droneParams.kd}
                  onChange={(e) => onUpdateDrone({ kd: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {modelType === 'mass-spring' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              2-DOF Resonator &amp; Active Damping
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Presets:</span>
              <button
                onClick={() => onApplyPreset('ms-resonance')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-rose-400 rounded"
              >
                Harmonic Resonance
              </button>
              <button
                onClick={() => onApplyPreset('ms-tuned-absorber')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-sky-400 rounded"
              >
                Tuned Absorber
              </button>
              <button
                onClick={() => onApplyPreset('ms-active-skyhook')}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded"
              >
                Active Skyhook
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="flex flex-col gap-2.5 p-3 bg-slate-950/60 rounded-lg border border-slate-800/60">
              <span className="text-[11px] font-semibold text-sky-400">Base Excitation Shaker</span>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Excitation Frequency ω</span>
                  <span className="text-slate-200">
                    {massSpringParams.excitationFrequency.toFixed(1)} rad/s (
                    {(massSpringParams.excitationFrequency / (2 * Math.PI)).toFixed(2)} Hz)
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="20"
                  step="0.2"
                  value={massSpringParams.excitationFrequency}
                  onChange={(e) => onUpdateMassSpring({ excitationFrequency: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Excitation Amplitude</span>
                  <span className="text-slate-200">
                    {(massSpringParams.excitationAmplitude * 100).toFixed(1)} cm
                  </span>
                </div>
                <input
                  type="range"
                  min="0.005"
                  max="0.05"
                  step="0.005"
                  value={massSpringParams.excitationAmplitude}
                  onChange={(e) => onUpdateMassSpring({ excitationAmplitude: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2.5 p-3 bg-slate-950/60 rounded-lg border border-slate-800/60">
              <span className="text-[11px] font-semibold text-emerald-400">Active Vibration Control Gain</span>
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Active Damping Feedback Gain</span>
                  <span className="text-slate-200">{massSpringParams.activeControlGain.toFixed(1)} Ns/m</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="35"
                  step="0.5"
                  value={massSpringParams.activeControlGain}
                  onChange={(e) => onUpdateMassSpring({ activeControlGain: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Absorber Stiffness k2</span>
                  <span className="text-slate-200">{massSpringParams.k2.toFixed(0)} N/m</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="150"
                  step="5"
                  value={massSpringParams.k2}
                  onChange={(e) => onUpdateMassSpring({ k2: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

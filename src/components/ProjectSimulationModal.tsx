import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Play, Pause, RotateCcw, Zap } from 'lucide-react';
import { DroneState, initialDroneState, stepDrone } from '../simulations/drone';
import { initialMassSpringState, MassSpringState, stepMassSpring } from '../simulations/massSpring';
import { DroneCanvas } from './Playground/DroneCanvas';
import { MassSpringCanvas } from './Playground/MassSpringCanvas';
import {
  LtiParameters,
  LtiTimeDomainCanvas,
  simulateLtiResponse,
} from './Playground/LtiTimeDomainCanvas';
import { DroneParameters, MassSpringParameters } from '../types/controls';

interface ProjectSimulationModalProps {
  projectId: string | null;
  onClose: () => void;
}

export const ProjectSimulationModal: React.FC<ProjectSimulationModalProps> = ({
  projectId,
  onClose,
}) => {
  const [isRunning, setIsRunning] = useState(true);

  // 1st-, 2nd-, 3rd-order LTI Simulator parameters & animated cursor
  const [ltiParams, setLtiParams] = useState<LtiParameters>({
    order: 2,
    gain: 1.0,
    tau: 0.6,
    wn: 3.0,
    zeta: 0.35,
    inputType: 'step',
  });
  const [ltiCursorTime, setLtiCursorTime] = useState<number>(0);

  const ltiResponseData = useMemo(() => simulateLtiResponse(ltiParams, 10, 0.01), [ltiParams]);

  // Drone parameters & state
  const [droneParams, setDroneParams] = useState<DroneParameters>({
    mass: 1.0,
    motorTimeConstant: 0.05,
    dragCoefficient: 0.2,
    gravity: 9.81,
    targetAltitude: 3.5,
    kp: 18.0,
    ki: 4.0,
    kd: 8.5,
    maxThrust: 28.0,
  });
  const droneStateRef = useRef<DroneState>(initialDroneState);
  const [droneState, setDroneState] = useState<DroneState>(initialDroneState);

  // Resonator parameters & state
  const [resonatorParams, setResonatorParams] = useState<MassSpringParameters>({
    m1: 2.0,
    m2: 0.5,
    k1: 50.0,
    k2: 25.0,
    c1: 1.2,
    c2: 0.8,
    excitationFrequency: 4.5,
    excitationAmplitude: 0.02,
    activeControlGain: 8.0,
  });
  const resonatorStateRef = useRef<MassSpringState>(initialMassSpringState);
  const [resonatorState, setResonatorState] = useState<MassSpringState>(initialMassSpringState);

  const disturbanceRef = useRef<number>(0);

  // Physics animation loop
  useEffect(() => {
    if (!projectId) return;

    let frameId: number;
    let lastTime = performance.now();

    const loop = (time: number) => {
      const elapsed = (time - lastTime) / 1000;
      lastTime = time;

      if (isRunning) {
        if (projectId === 'time-domain') {
          setLtiCursorTime((prev) => (prev + Math.min(0.05, elapsed) * 1.5) % 10);
        } else {
          const totalSimTime = Math.min(0.08, elapsed);
          const subSteps = 4;
          const dt = totalSimTime / subSteps;
          const dist = disturbanceRef.current;
          disturbanceRef.current = 0;

          for (let s = 0; s < subSteps; s++) {
            const d = s === 0 ? dist : 0;
            if (projectId === 'drone') {
              const { nextState } = stepDrone(droneStateRef.current, droneParams, dt, d);
              droneStateRef.current = nextState;
            } else if (projectId === 'resonator') {
              const { nextState } = stepMassSpring(resonatorStateRef.current, resonatorParams, dt, d);
              resonatorStateRef.current = nextState;
            }
          }

          if (projectId === 'drone') setDroneState({ ...droneStateRef.current });
          else if (projectId === 'resonator') setResonatorState({ ...resonatorStateRef.current });
        }
      }

      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [projectId, isRunning, droneParams, resonatorParams]);

  if (!projectId) return null;

  const handleReset = () => {
    setLtiCursorTime(0);
    droneStateRef.current = { ...initialDroneState };
    resonatorStateRef.current = { ...initialMassSpringState };
    setDroneState({ ...initialDroneState });
    setResonatorState({ ...initialMassSpringState });
  };

  const handlePerturb = (force: number) => {
    if (projectId === 'time-domain') {
      setLtiParams((p) => ({
        ...p,
        inputType: p.inputType === 'step' ? 'impulse' : 'step',
      }));
      setLtiCursorTime(0);
    } else {
      disturbanceRef.current += force;
    }
  };

  const getTitle = () => {
    if (projectId === 'time-domain') return 'Time-Domain Response Simulator';
    if (projectId === 'drone') return 'The Drone Autopilot';
    return 'The Coupled Resonator';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#121318] text-white w-full max-w-4xl rounded-[28px] border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#007AFF]">
              SIMULATION RUNTIME
            </span>
            <h2 className="font-serif text-2xl font-normal text-white">{getTitle()}</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsRunning(!isRunning)}
              className="p-2 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
              title={isRunning ? 'Pause' : 'Play'}
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            </button>
            <button
              onClick={handleReset}
              className="p-2 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
              title="Reset initial state"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            {projectId !== 'time-domain' && (
              <button
                onClick={() => handlePerturb(12)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 rounded-xl transition-colors cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Perturb</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-xl transition-colors ml-2 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Canvas & Sliders */}
        <div className="p-6 flex flex-col gap-5">
          {projectId === 'time-domain' && (
            <div className="flex flex-col gap-4">
              {/* System Order & Input Signal Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-xl border border-white/10">
                  {([1, 2, 3] as const).map((ord) => (
                    <button
                      key={ord}
                      onClick={() => setLtiParams((p) => ({ ...p, order: ord }))}
                      className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                        ltiParams.order === ord
                          ? 'bg-[#007AFF] text-white font-semibold'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {ord === 1 ? '1st-Order' : ord === 2 ? '2nd-Order' : '3rd-Order'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-xl border border-white/10">
                  {(['step', 'impulse'] as const).map((sig) => (
                    <button
                      key={sig}
                      onClick={() => {
                        setLtiParams((p) => ({ ...p, inputType: sig }));
                        setLtiCursorTime(0);
                      }}
                      className={`px-3 py-1.5 rounded-lg capitalize transition-colors cursor-pointer ${
                        ltiParams.inputType === sig
                          ? 'bg-white/15 text-sky-300 font-semibold'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {sig} Input
                    </button>
                  ))}
                </div>
              </div>

              {/* Dual s-Plane & Transient Step/Impulse Plot */}
              <LtiTimeDomainCanvas
                params={ltiParams}
                cursorTime={ltiCursorTime}
                responseData={ltiResponseData}
              />

              {/* Live Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
                <div className="p-2.5 bg-black/40 rounded-xl border border-white/5">
                  <span className="text-white/50 block text-[10px]">Rise Time (Tr)</span>
                  <span className="text-white font-bold tabular-nums">
                    {ltiResponseData.metrics.riseTime !== null
                      ? `${ltiResponseData.metrics.riseTime.toFixed(2)} s`
                      : '—'}
                  </span>
                </div>
                <div className="p-2.5 bg-black/40 rounded-xl border border-white/5">
                  <span className="text-white/50 block text-[10px]">Overshoot (Mp)</span>
                  <span className="text-amber-300 font-bold tabular-nums">
                    {ltiResponseData.metrics.overshootPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="p-2.5 bg-black/40 rounded-xl border border-white/5">
                  <span className="text-white/50 block text-[10px]">Settling (Ts 2%)</span>
                  <span className="text-white font-bold tabular-nums">
                    {ltiResponseData.metrics.settlingTime !== null
                      ? `${ltiResponseData.metrics.settlingTime.toFixed(2)} s`
                      : '—'}
                  </span>
                </div>
                <div className="p-2.5 bg-black/40 rounded-xl border border-white/5">
                  <span className="text-white/50 block text-[10px]">Stability</span>
                  <span
                    className={`font-bold ${
                      ltiResponseData.metrics.isStable ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {ltiResponseData.metrics.isStable ? 'ASYMPTOTIC STABLE' : 'UNSTABLE (RHP)'}
                  </span>
                </div>
              </div>

              {/* Parameter Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                  <div className="flex justify-between text-white/60 mb-1">
                    <span>DC Gain K</span>
                    <span className="text-white font-bold">{ltiParams.gain.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.5"
                    step="0.1"
                    value={ltiParams.gain}
                    onChange={(e) => setLtiParams((p) => ({ ...p, gain: parseFloat(e.target.value) }))}
                    className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                  />
                </div>

                {(ltiParams.order === 1 || ltiParams.order === 3) && (
                  <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                    <div className="flex justify-between text-white/60 mb-1">
                      <span>Time Const τ</span>
                      <span className="text-white font-bold">{ltiParams.tau.toFixed(2)} s</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="3.0"
                      step="0.05"
                      value={ltiParams.tau}
                      onChange={(e) => setLtiParams((p) => ({ ...p, tau: parseFloat(e.target.value) }))}
                      className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                    />
                  </div>
                )}

                {ltiParams.order >= 2 && (
                  <>
                    <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                      <div className="flex justify-between text-white/60 mb-1">
                        <span>Nat. Freq ωn</span>
                        <span className="text-white font-bold">{ltiParams.wn.toFixed(1)} rad/s</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="8.0"
                        step="0.1"
                        value={ltiParams.wn}
                        onChange={(e) => setLtiParams((p) => ({ ...p, wn: parseFloat(e.target.value) }))}
                        className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                      />
                    </div>

                    <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                      <div className="flex justify-between text-white/60 mb-1">
                        <span>Damping ζ</span>
                        <span className="text-white font-bold">{ltiParams.zeta.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min="-0.2"
                        max="2.0"
                        step="0.05"
                        value={ltiParams.zeta}
                        onChange={(e) => setLtiParams((p) => ({ ...p, zeta: parseFloat(e.target.value) }))}
                        className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {projectId === 'drone' && (
            <div className="flex flex-col gap-4">
              <DroneCanvas
                state={droneState}
                params={droneParams}
                onPerturb={handlePerturb}
                onSetAltitude={(z) => setDroneParams((p) => ({ ...p, targetAltitude: z }))}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                  <div className="flex justify-between text-white/60 mb-1">
                    <span>Altitude Kp</span>
                    <span className="text-white font-bold">{droneParams.kp}</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="40"
                    value={droneParams.kp}
                    onChange={(e) => setDroneParams((p) => ({ ...p, kp: parseFloat(e.target.value) }))}
                    className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                  />
                </div>
                <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                  <div className="flex justify-between text-white/60 mb-1">
                    <span>Altitude Kd</span>
                    <span className="text-white font-bold">{droneParams.kd}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="20"
                    step="0.5"
                    value={droneParams.kd}
                    onChange={(e) => setDroneParams((p) => ({ ...p, kd: parseFloat(e.target.value) }))}
                    className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                  />
                </div>
                <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                  <div className="flex justify-between text-white/60 mb-1">
                    <span>Target Alt</span>
                    <span className="text-white font-bold">{droneParams.targetAltitude.toFixed(1)}m</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="7"
                    step="0.2"
                    value={droneParams.targetAltitude}
                    onChange={(e) => setDroneParams((p) => ({ ...p, targetAltitude: parseFloat(e.target.value) }))}
                    className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {projectId === 'resonator' && (
            <div className="flex flex-col gap-4">
              <MassSpringCanvas
                state={resonatorState}
                params={resonatorParams}
                onPerturb={handlePerturb}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                  <div className="flex justify-between text-white/60 mb-1">
                    <span>Excitation Frequency ω</span>
                    <span className="text-white font-bold">{resonatorParams.excitationFrequency.toFixed(1)} rad/s</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="15"
                    step="0.2"
                    value={resonatorParams.excitationFrequency}
                    onChange={(e) => setResonatorParams((p) => ({ ...p, excitationFrequency: parseFloat(e.target.value) }))}
                    className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                  />
                </div>
                <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                  <div className="flex justify-between text-white/60 mb-1">
                    <span>Active Damping Gain</span>
                    <span className="text-white font-bold">{resonatorParams.activeControlGain.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="30"
                    step="0.5"
                    value={resonatorParams.activeControlGain}
                    onChange={(e) => setResonatorParams((p) => ({ ...p, activeControlGain: parseFloat(e.target.value) }))}
                    className="w-full accent-[#007AFF] h-1.5 bg-white/10 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

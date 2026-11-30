import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  CartPoleParameters,
  DroneParameters,
  MassSpringParameters,
  PerformanceMetrics,
  SimulationModelType,
  SimulationStatePoint,
  TransferFunctionParameters,
} from '../../types/controls';
import { initialCartPoleState, stepCartPole, CartPoleState } from '../../simulations/cartpole';
import {
  initialSecondOrderState,
  stepSecondOrderSystem,
  SecondOrderState,
} from '../../simulations/transferFunction';
import { initialDroneState, stepDrone, DroneState } from '../../simulations/drone';
import { initialMassSpringState, stepMassSpring, MassSpringState } from '../../simulations/massSpring';
import { CartPoleCanvas } from './CartPoleCanvas';
import { DroneCanvas } from './DroneCanvas';
import { MassSpringCanvas } from './MassSpringCanvas';
import { TransferFunctionVisualizer } from './TransferFunctionVisualizer';
import { OscilloscopeChart } from './OscilloscopeChart';
import { BodePlotViewer } from './BodePlotViewer';
import { ControlPanel } from './ControlPanel';

interface PlaygroundStageProps {
  initialModel?: SimulationModelType;
}

export const PlaygroundStage: React.FC<PlaygroundStageProps> = ({ initialModel = 'cartpole' }) => {
  const [modelType, setModelType] = useState<SimulationModelType>(initialModel);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [simSpeed, setSimSpeed] = useState<number>(1.0);
  const [viewMode, setViewMode] = useState<'time-domain' | 'bode-frequency'>('time-domain');

  // Simulation parameters for each model
  const [cartPoleParams, setCartPoleParams] = useState<CartPoleParameters>({
    cartMass: 1.2,
    poleMass: 0.25,
    poleLength: 0.6,
    frictionCart: 0.15,
    gravity: 9.81,
    angleKp: 55.0,
    angleKi: 2.5,
    angleKd: 12.0,
    posKp: 1.8,
    posKi: 0.1,
    posKd: 4.2,
    targetPosition: 0,
  });

  const [tfParams, setTfParams] = useState<TransferFunctionParameters>({
    wn: 3.5,
    zeta: 0.45,
    gain: 1.0,
    inputSignalType: 'step',
    inputFrequency: 0.2,
    inputAmplitude: 1.0,
    kp: 4.0,
    ki: 3.0,
    kd: 0.8,
  });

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

  const [massSpringParams, setMassSpringParams] = useState<MassSpringParameters>({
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

  // State instances
  const cartPoleStateRef = useRef<CartPoleState>(initialCartPoleState);
  const tfStateRef = useRef<SecondOrderState>(initialSecondOrderState);
  const droneStateRef = useRef<DroneState>(initialDroneState);
  const massSpringStateRef = useRef<MassSpringState>(initialMassSpringState);

  // Reactive state triggers for canvas rendering
  const [cartPoleState, setCartPoleState] = useState<CartPoleState>(initialCartPoleState);
  const [tfState, setTfState] = useState<SecondOrderState>(initialSecondOrderState);
  const [droneState, setDroneState] = useState<DroneState>(initialDroneState);
  const [massSpringState, setMassSpringState] = useState<MassSpringState>(initialMassSpringState);

  // Telemetry History (last 1200 points)
  const historyRef = useRef<SimulationStatePoint[]>([]);
  const [history, setHistory] = useState<SimulationStatePoint[]>([]);

  // Performance metrics
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    riseTime: null,
    settlingTime: null,
    overshootPercent: 0,
    steadyStateError: 0,
    isStable: true,
    isOscillating: false,
  });

  // Manual disturbance buffer
  const disturbanceBufferRef = useRef<number>(0);

  // Compute performance metrics from recent history
  const updateMetrics = useCallback((points: SimulationStatePoint[]) => {
    if (points.length < 15) return;
    const windowPoints = points.slice(-300);
    const target = windowPoints[windowPoints.length - 1].setpoint;
    const initialY = windowPoints[0].output;
    const stepMag = Math.abs(target - initialY) || 1;

    let riseTime: number | null = null;
    let maxVal = initialY;
    let minVal = initialY;

    for (let i = 0; i < windowPoints.length; i++) {
      const p = windowPoints[i];
      if (p.output > maxVal) maxVal = p.output;
      if (p.output < minVal) minVal = p.output;

      if (riseTime === null && Math.abs(p.output - initialY) >= 0.9 * stepMag) {
        riseTime = p.time - windowPoints[0].time;
      }
    }

    const overshootPercent = Math.max(0, ((maxVal - target) / (stepMag || 1)) * 100);
    const finalPoint = windowPoints[windowPoints.length - 1];
    const steadyStateError = Math.abs(finalPoint.setpoint - finalPoint.output);

    // Settling time within 2% band
    let settlingTime: number | null = null;
    const band = 0.02 * (stepMag || 1);
    for (let i = windowPoints.length - 1; i >= 0; i--) {
      if (Math.abs(windowPoints[i].output - target) > band) {
        settlingTime = windowPoints[i].time - windowPoints[0].time;
        break;
      }
    }

    setMetrics({
      riseTime,
      settlingTime,
      overshootPercent,
      steadyStateError,
      isStable: steadyStateError < 5.0 && !Number.isNaN(steadyStateError),
      isOscillating: overshootPercent > 30,
    });
  }, []);

  // Main 60 FPS physics integration loop
  useEffect(() => {
    let animationFrameId: number;
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const elapsed = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      if (isRunning) {
        // Run physics sub-steps for high accuracy (dt = 0.01s)
        const totalSimTime = Math.min(0.08, elapsed) * simSpeed;
        const subSteps = 4;
        const dt = totalSimTime / subSteps;
        const dist = disturbanceBufferRef.current;
        disturbanceBufferRef.current = 0; // consume disturbance

        let latestPoint: SimulationStatePoint | null = null;

        for (let s = 0; s < subSteps; s++) {
          const stepDist = s === 0 ? dist : 0;

          if (modelType === 'cartpole') {
            const { nextState, point } = stepCartPole(
              cartPoleStateRef.current,
              cartPoleParams,
              dt,
              stepDist
            );
            cartPoleStateRef.current = nextState;
            latestPoint = point;
          } else if (modelType === 'transfer-function') {
            const { nextState, point } = stepSecondOrderSystem(
              tfStateRef.current,
              tfParams,
              dt,
              stepDist
            );
            tfStateRef.current = nextState;
            latestPoint = point;
          } else if (modelType === 'drone') {
            const { nextState, point } = stepDrone(
              droneStateRef.current,
              droneParams,
              dt,
              stepDist
            );
            droneStateRef.current = nextState;
            latestPoint = point;
          } else if (modelType === 'mass-spring') {
            const { nextState, point } = stepMassSpring(
              massSpringStateRef.current,
              massSpringParams,
              dt,
              stepDist
            );
            massSpringStateRef.current = nextState;
            latestPoint = point;
          }
        }

        if (latestPoint) {
          const nextHist = [...historyRef.current, latestPoint];
          if (nextHist.length > 800) {
            nextHist.splice(0, nextHist.length - 800);
          }
          historyRef.current = nextHist;

          // Sync rendering state
          if (modelType === 'cartpole') setCartPoleState({ ...cartPoleStateRef.current });
          else if (modelType === 'transfer-function') setTfState({ ...tfStateRef.current });
          else if (modelType === 'drone') setDroneState({ ...droneStateRef.current });
          else if (modelType === 'mass-spring') setMassSpringState({ ...massSpringStateRef.current });

          setHistory([...nextHist]);
          updateMetrics(nextHist);
        }
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [
    isRunning,
    simSpeed,
    modelType,
    cartPoleParams,
    tfParams,
    droneParams,
    massSpringParams,
    updateMetrics,
  ]);

  // Keyboard shortcuts (Space = Pause/Play, R = Reset, D = Disturbance)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is focused inside an input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsRunning((prev) => !prev);
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        handleReset();
      } else if (e.code === 'KeyD') {
        e.preventDefault();
        handleInjectDisturbance(10);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleReset = () => {
    cartPoleStateRef.current = { ...initialCartPoleState };
    tfStateRef.current = { ...initialSecondOrderState };
    droneStateRef.current = { ...initialDroneState };
    massSpringStateRef.current = { ...initialMassSpringState };

    setCartPoleState({ ...initialCartPoleState });
    setTfState({ ...initialSecondOrderState });
    setDroneState({ ...initialDroneState });
    setMassSpringState({ ...initialMassSpringState });

    historyRef.current = [];
    setHistory([]);
  };

  const handleStep = () => {
    const dt = 0.05;
    if (modelType === 'cartpole') {
      const { nextState, point } = stepCartPole(cartPoleStateRef.current, cartPoleParams, dt, 0);
      cartPoleStateRef.current = nextState;
      setCartPoleState({ ...nextState });
      historyRef.current.push(point);
    } else if (modelType === 'transfer-function') {
      const { nextState, point } = stepSecondOrderSystem(tfStateRef.current, tfParams, dt, 0);
      tfStateRef.current = nextState;
      setTfState({ ...nextState });
      historyRef.current.push(point);
    } else if (modelType === 'drone') {
      const { nextState, point } = stepDrone(droneStateRef.current, droneParams, dt, 0);
      droneStateRef.current = nextState;
      setDroneState({ ...nextState });
      historyRef.current.push(point);
    } else if (modelType === 'mass-spring') {
      const { nextState, point } = stepMassSpring(massSpringStateRef.current, massSpringParams, dt, 0);
      massSpringStateRef.current = nextState;
      setMassSpringState({ ...nextState });
      historyRef.current.push(point);
    }
    setHistory([...historyRef.current]);
  };

  const handleInjectDisturbance = (force: number) => {
    disturbanceBufferRef.current += force;
  };

  // Presets applicator
  const handleApplyPreset = (presetName: string) => {
    switch (presetName) {
      case 'cartpole-optimal':
        setCartPoleParams((p) => ({
          ...p,
          angleKp: 55,
          angleKi: 2.5,
          angleKd: 12,
          posKp: 1.8,
          posKi: 0.1,
          posKd: 4.2,
          targetPosition: 0,
        }));
        break;
      case 'cartpole-aggressive':
        setCartPoleParams((p) => ({
          ...p,
          angleKp: 90,
          angleKi: 5.0,
          angleKd: 20,
          posKp: 4.0,
          posKi: 0.5,
          posKd: 8.0,
        }));
        break;
      case 'cartpole-underdamped':
        setCartPoleParams((p) => ({
          ...p,
          angleKp: 30,
          angleKi: 0.2,
          angleKd: 3.0,
          posKp: 0.8,
          posKd: 1.2,
        }));
        break;

      case 'tf-critically-damped':
        setTfParams((p) => ({
          ...p,
          zeta: 1.0,
          wn: 3.5,
          kp: 4.0,
          ki: 2.0,
          kd: 1.5,
        }));
        break;
      case 'tf-underdamped':
        setTfParams((p) => ({
          ...p,
          zeta: 0.25,
          wn: 4.0,
          kp: 6.0,
          ki: 1.0,
          kd: 0.4,
        }));
        break;
      case 'tf-overdamped':
        setTfParams((p) => ({
          ...p,
          zeta: 2.2,
          wn: 2.5,
          kp: 2.0,
          ki: 0.5,
          kd: 2.5,
        }));
        break;
      case 'tf-ziegler':
        setTfParams((p) => ({
          ...p,
          zeta: 0.6,
          wn: 3.0,
          kp: 8.2,
          ki: 5.4,
          kd: 1.8,
        }));
        break;

      case 'drone-snappy':
        setDroneParams((p) => ({
          ...p,
          motorTimeConstant: 0.03,
          kp: 25,
          ki: 6.0,
          kd: 12,
        }));
        break;
      case 'drone-wind-resistant':
        setDroneParams((p) => ({
          ...p,
          kp: 22,
          ki: 12.0, // High Ki rejects constant wind
          kd: 10,
        }));
        break;
      case 'drone-sluggish':
        setDroneParams((p) => ({
          ...p,
          motorTimeConstant: 0.22,
          kp: 10,
          ki: 1.5,
          kd: 5,
        }));
        break;

      case 'ms-resonance':
        setMassSpringParams((p) => ({
          ...p,
          excitationFrequency: Math.sqrt(p.k1 / p.m1), // Natural resonance
          activeControlGain: 0, // No absorber damping
        }));
        break;
      case 'ms-tuned-absorber':
        setMassSpringParams((p) => ({
          ...p,
          activeControlGain: 12,
        }));
        break;
      case 'ms-active-skyhook':
        setMassSpringParams((p) => ({
          ...p,
          activeControlGain: 25,
        }));
        break;
    }
  };

  return (
    <div id="playground" className="flex flex-col gap-6 py-6">
      {/* Playground Header & Model Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs font-mono text-sky-400">
            <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
            <span>REAL-TIME SIMULATION SANDBOX</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Dynamic Systems Workbench
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
            Switch between classical benchmark plants, manipulate state feedback in real-time,
            and inspect live time-domain and frequency-domain stability curves.
          </p>
        </div>

        {/* System Model Selector Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto">
          {[
            { id: 'cartpole' as SimulationModelType, label: 'Cart-Pole Balancer' },
            { id: 'transfer-function' as SimulationModelType, label: 'PID Step & Bode' },
            { id: 'drone' as SimulationModelType, label: 'Quadcopter Altitude' },
            { id: 'mass-spring' as SimulationModelType, label: '2-DOF Resonator' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setModelType(tab.id);
                handleReset();
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                modelType === tab.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Sandbox Grid: Stage Canvas (Left) + Interactive Control Deck (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Interactive Simulation Stage Canvas */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {modelType === 'cartpole' && (
            <CartPoleCanvas
              state={cartPoleState}
              params={cartPoleParams}
              onPerturb={handleInjectDisturbance}
              onSetCartPosition={(targetX) => setCartPoleParams((p) => ({ ...p, targetPosition: targetX }))}
            />
          )}

          {modelType === 'transfer-function' && (
            <TransferFunctionVisualizer
              state={tfState}
              params={tfParams}
              onPerturb={handleInjectDisturbance}
            />
          )}

          {modelType === 'drone' && (
            <DroneCanvas
              state={droneState}
              params={droneParams}
              onPerturb={handleInjectDisturbance}
              onSetAltitude={(targetZ) => setDroneParams((p) => ({ ...p, targetAltitude: targetZ }))}
            />
          )}

          {modelType === 'mass-spring' && (
            <MassSpringCanvas
              state={massSpringState}
              params={massSpringParams}
              onPerturb={handleInjectDisturbance}
            />
          )}

          {/* Time Domain vs Bode Plot Selector (Available for Transfer Function) */}
          {modelType === 'transfer-function' ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400">Analysis Mode:</span>
                <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                  <button
                    onClick={() => setViewMode('time-domain')}
                    className={`px-3 py-1 text-xs rounded-md transition-colors ${
                      viewMode === 'time-domain'
                        ? 'bg-slate-800 text-sky-400 font-medium'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Time-Domain Scope
                  </button>
                  <button
                    onClick={() => setViewMode('bode-frequency')}
                    className={`px-3 py-1 text-xs rounded-md transition-colors ${
                      viewMode === 'bode-frequency'
                        ? 'bg-slate-800 text-sky-400 font-medium'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Bode Frequency Analysis
                  </button>
                </div>
              </div>

              {viewMode === 'time-domain' ? (
                <OscilloscopeChart
                  history={history}
                  metrics={metrics}
                  modelType={modelType}
                  onClear={handleReset}
                />
              ) : (
                <BodePlotViewer params={tfParams} />
              )}
            </div>
          ) : (
            /* Oscilloscope Chart for physical systems */
            <OscilloscopeChart
              history={history}
              metrics={metrics}
              modelType={modelType}
              onClear={handleReset}
            />
          )}
        </div>

        {/* Right Column: Comprehensive Control Deck */}
        <div className="lg:col-span-5">
          <ControlPanel
            modelType={modelType}
            isRunning={isRunning}
            simSpeed={simSpeed}
            onTogglePlay={() => setIsRunning(!isRunning)}
            onStep={handleStep}
            onReset={handleReset}
            onChangeSpeed={setSimSpeed}
            onInjectDisturbance={handleInjectDisturbance}
            cartPoleParams={cartPoleParams}
            onUpdateCartPole={(p) => setCartPoleParams((prev) => ({ ...prev, ...p }))}
            tfParams={tfParams}
            onUpdateTf={(p) => setTfParams((prev) => ({ ...prev, ...p }))}
            droneParams={droneParams}
            onUpdateDrone={(p) => setDroneParams((prev) => ({ ...prev, ...p }))}
            massSpringParams={massSpringParams}
            onUpdateMassSpring={(p) => setMassSpringParams((prev) => ({ ...prev, ...p }))}
            onApplyPreset={handleApplyPreset}
          />
        </div>
      </div>
    </div>
  );
};

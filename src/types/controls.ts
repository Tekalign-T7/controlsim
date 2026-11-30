/**
 * Types and interfaces for ControlSim simulations and analysis.
 */

export type SimulationModelType = 'cartpole' | 'transfer-function' | 'drone' | 'mass-spring';

export interface PIDParameters {
  kp: number;
  ki: number;
  kd: number;
  integralLimit?: number;
  outputLimit?: number;
}

export interface SimulationStatePoint {
  time: number;
  setpoint: number;
  output: number;
  error: number;
  controlEffort: number;
  // Specific model state diagnostics
  secondaryOutput?: number; // e.g. cart position or second mass
  disturbance?: number;
}

export interface PerformanceMetrics {
  riseTime: number | null; // time to reach 90% of setpoint
  settlingTime: number | null; // time to stay within 2% of setpoint
  overshootPercent: number; // peak percentage above setpoint
  steadyStateError: number; // |setpoint - finalValue|
  isStable: boolean;
  isOscillating: boolean;
}

export interface CartPoleParameters {
  cartMass: number; // M in kg
  poleMass: number; // m in kg
  poleLength: number; // l in meters (half-length)
  frictionCart: number; // b
  gravity: number; // g (9.81 m/s^2)
  angleKp: number;
  angleKi: number;
  angleKd: number;
  posKp: number;
  posKi: number;
  posKd: number;
  targetPosition: number;
}

export interface TransferFunctionParameters {
  wn: number; // natural frequency (rad/s)
  zeta: number; // damping ratio
  gain: number; // static DC gain K
  inputSignalType: 'step' | 'square' | 'sine' | 'ramp';
  inputFrequency: number; // for sine / square
  inputAmplitude: number;
  kp: number;
  ki: number;
  kd: number;
}

export interface DroneParameters {
  mass: number; // kg
  motorTimeConstant: number; // motor delay tau in seconds
  dragCoefficient: number;
  gravity: number;
  targetAltitude: number;
  kp: number;
  ki: number;
  kd: number;
  maxThrust: number;
}

export interface MassSpringParameters {
  m1: number; // kg
  m2: number; // kg
  k1: number; // N/m
  k2: number; // N/m
  c1: number; // Ns/m
  c2: number; // Ns/m
  excitationFrequency: number; // rad/s
  excitationAmplitude: number;
  activeControlGain: number;
}

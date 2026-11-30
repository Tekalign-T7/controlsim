/**
 * Two-Degree-of-Freedom (2-DOF) Coupled Mass-Spring-Damper System.
 * Simulates vibration isolation and active vibration absorption.
 * Base excitation: x0(t) = A * sin(omega * t)
 * Mass 1: Primary structure
 * Mass 2: Secondary tuned mass absorber with active control force u(t)
 */

import { MassSpringParameters, SimulationStatePoint } from '../types/controls';

export interface MassSpringState {
  x1: number; // Mass 1 displacement (m)
  v1: number; // Mass 1 velocity (m/s)
  x2: number; // Mass 2 displacement (m)
  v2: number; // Mass 2 velocity (m/s)
  time: number;
  activeForce: number;
}

export const initialMassSpringState: MassSpringState = {
  x1: 0,
  v1: 0,
  x2: 0,
  v2: 0,
  time: 0,
  activeForce: 0,
};

export function stepMassSpring(
  currentState: MassSpringState,
  params: MassSpringParameters,
  dt: number,
  manualDisturbance: number = 0
): { nextState: MassSpringState; point: SimulationStatePoint } {
  const { m1, m2, k1, k2, c1, c2, excitationFrequency, excitationAmplitude, activeControlGain } = params;

  // Base motion
  const x0 = excitationAmplitude * Math.sin(excitationFrequency * currentState.time);
  const v0 = excitationAmplitude * excitationFrequency * Math.cos(excitationFrequency * currentState.time);

  // Active control force to damp mass 1 using mass 2 actuation (skyhook / active damping):
  // u = -gain * v1
  const u = -activeControlGain * currentState.v1 + manualDisturbance;

  // Forces on Mass 1:
  // F_base = -k1 * (x1 - x0) - c1 * (v1 - v0)
  // F_coupling = k2 * (x2 - x1) + c2 * (v2 - v1)
  // m1 * a1 = F_base + F_coupling - u
  const fBase = -k1 * (currentState.x1 - x0) - c1 * (currentState.v1 - v0);
  const fCoupling = k2 * (currentState.x2 - currentState.x1) + c2 * (currentState.v2 - currentState.v1);
  const a1 = (fBase + fCoupling - u) / m1;

  // Forces on Mass 2:
  // m2 * a2 = -F_coupling + u
  const a2 = (-fCoupling + u) / m2;

  // Euler-Cromer integration
  const newV1 = currentState.v1 + a1 * dt;
  const newX1 = currentState.x1 + newV1 * dt;

  const newV2 = currentState.v2 + a2 * dt;
  const newX2 = currentState.x2 + newV2 * dt;

  const nextState: MassSpringState = {
    x1: newX1,
    v1: newV1,
    x2: newX2,
    v2: newV2,
    time: currentState.time + dt,
    activeForce: u,
  };

  const point: SimulationStatePoint = {
    time: nextState.time,
    setpoint: 0, // Target is zero vibration for mass 1
    output: newX1 * 100, // cm for display
    error: -newX1 * 100,
    controlEffort: u,
    secondaryOutput: newX2 * 100, // Mass 2 motion
    disturbance: x0 * 100, // Base motion in cm
  };

  return { nextState, point };
}

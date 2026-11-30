/**
 * Quadcopter 1D Altitude Dynamics with motor lag and wind gust disturbances.
 * Dynamic equation: m * zDDot = Thrust - m * g - drag * zDot + WindDisturbance
 * Motor model: tau * ThrustDot + Thrust = ThrustCommand
 */

import { DroneParameters, SimulationStatePoint } from '../types/controls';

export interface DroneState {
  altitude: number; // z in meters
  velocity: number; // zDot in m/s
  thrust: number; // actual instantaneous thrust in Newtons
  integralError: number;
  lastError: number;
  time: number;
  windForce: number; // current external wind force
  throttlePercent: number;
}

export const initialDroneState: DroneState = {
  altitude: 0.1,
  velocity: 0,
  thrust: 0,
  integralError: 0,
  lastError: 0,
  time: 0,
  windForce: 0,
  throttlePercent: 0,
};

export function stepDrone(
  currentState: DroneState,
  params: DroneParameters,
  dt: number,
  manualDisturbance: number = 0
): { nextState: DroneState; point: SimulationStatePoint } {
  const target = params.targetAltitude;
  const error = target - currentState.altitude;

  // D-term uses negative velocity (derivative on measurement) to avoid derivative kick
  const dError = -currentState.velocity;

  // Integral with anti-windup clamping
  const nextIntegral = Math.max(
    -5.0,
    Math.min(5.0, currentState.integralError + error * dt)
  );

  // Equilibrium gravity feed-forward compensation
  const gravityFeedForward = params.mass * params.gravity;

  // Commanded thrust
  let thrustCmd =
    gravityFeedForward +
    params.kp * error +
    params.ki * nextIntegral +
    params.kd * dError;

  // Thrust limit [0, maxThrust]
  thrustCmd = Math.max(0, Math.min(params.maxThrust, thrustCmd));

  // Motor first-order lag: ThrustDot = (ThrustCmd - Thrust) / tau
  const tau = Math.max(0.02, params.motorTimeConstant);
  const thrustDot = (thrustCmd - currentState.thrust) / tau;
  const newThrust = Math.max(0, currentState.thrust + thrustDot * dt);

  // External wind force decay + manual disturbance
  const windForce = currentState.windForce * 0.9 + manualDisturbance;

  // Vertical acceleration:
  // zDDot = (Thrust - mass*g - drag*zDot*|zDot| + windForce) / mass
  const dragForce =
    params.dragCoefficient * currentState.velocity * Math.abs(currentState.velocity);
  const netForce = newThrust - params.mass * params.gravity - dragForce + windForce;
  const zDDot = netForce / params.mass;

  // Numerical Euler-Cromer integration
  let newVelocity = currentState.velocity + zDDot * dt;
  let newAltitude = currentState.altitude + newVelocity * dt;

  // Ground collision restitution
  if (newAltitude < 0) {
    newAltitude = 0;
    if (newVelocity < 0) {
      newVelocity = -0.2 * newVelocity; // slight bounce
      if (Math.abs(newVelocity) < 0.05) newVelocity = 0;
    }
  }

  // Ceiling ceiling limit
  if (newAltitude > 10.0) {
    newAltitude = 10.0;
    newVelocity = 0;
  }

  const throttlePct = (newThrust / params.maxThrust) * 100;

  const nextState: DroneState = {
    altitude: newAltitude,
    velocity: newVelocity,
    thrust: newThrust,
    integralError: nextIntegral,
    lastError: error,
    time: currentState.time + dt,
    windForce: Math.abs(windForce) < 0.05 ? 0 : windForce,
    throttlePercent: throttlePct,
  };

  const point: SimulationStatePoint = {
    time: nextState.time,
    setpoint: target,
    output: newAltitude,
    error: error,
    controlEffort: newThrust,
    disturbance: windForce,
  };

  return { nextState, point };
}

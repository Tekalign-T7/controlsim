/**
 * Inverted Pendulum on a Cart (Cart-Pole) physics engine.
 * Solves non-linear dynamic equations using 4th-order Runge-Kutta (RK4) integration.
 */

import { CartPoleParameters, SimulationStatePoint } from '../types/controls';

export interface CartPoleState {
  x: number; // Cart position (meters)
  xDot: number; // Cart velocity (m/s)
  theta: number; // Pole angle in radians (0 = upright)
  thetaDot: number; // Pole angular velocity (rad/s)
  integralAngle: number;
  integralPos: number;
  time: number;
  lastForce: number;
  disturbanceForce: number;
}

export const initialCartPoleState: CartPoleState = {
  x: 0,
  xDot: 0,
  theta: 0.08, // slight initial perturbation ~4.5 degrees
  thetaDot: 0,
  integralAngle: 0,
  integralPos: 0,
  time: 0,
  lastForce: 0,
  disturbanceForce: 0,
};

// Compute derivatives [xDot, xDDot, thetaDot, thetaDDot]
function computeDerivatives(
  state: [number, number, number, number],
  force: number,
  params: CartPoleParameters
): [number, number, number, number] {
  const [, xDot, theta, thetaDot] = state;
  const M = params.cartMass;
  const m = params.poleMass;
  const l = params.poleLength;
  const g = params.gravity;
  const b = params.frictionCart;

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // Common denominator
  // Non-linear equations of motion:
  // (M + m) * xDDot + b*xDot - m*l*thetaDot^2 * sinT + m*l*thetaDDot * cosT = force
  // m*l*xDDot * cosT + (4/3)*m*l^2 * thetaDDot - m*g*l*sinT = 0
  //
  // Solving for xDDot and thetaDDot:
  const totalMass = M + m;
  const poleInertiaTerm = 4 / 3 - (m * cosT * cosT) / totalMass;

  // Angular acceleration:
  const thetaDDot =
    (g * sinT +
      cosT *
        ((-force - m * l * thetaDot * thetaDot * sinT + b * xDot) / totalMass)) /
    (l * poleInertiaTerm);

  // Linear acceleration:
  const xDDot =
    (force -
      b * xDot +
      m * l * (thetaDot * thetaDot * sinT - thetaDDot * cosT)) /
    totalMass;

  return [xDot, xDDot, thetaDot, thetaDDot];
}

/**
 * Step the cart-pole simulation forward by dt seconds using RK4.
 */
export function stepCartPole(
  currentState: CartPoleState,
  params: CartPoleParameters,
  dt: number,
  manualDisturbance: number = 0
): { nextState: CartPoleState; point: SimulationStatePoint } {
  // Controller: Cascade PID for Angle and Cart Position
  const posError = params.targetPosition - currentState.x;
  const angleTarget = Math.max(-0.25, Math.min(0.25, -params.posKp * posError - params.posKd * (-currentState.xDot)));
  
  const angleError = angleTarget - currentState.theta;
  const nextIntegralAngle = Math.max(
    -1.0,
    Math.min(1.0, currentState.integralAngle + angleError * dt)
  );
  const nextIntegralPos = Math.max(
    -2.0,
    Math.min(2.0, currentState.integralPos + posError * dt)
  );

  // Control force calculation
  // Upright balancing: u = -Kp*theta - Kd*thetaDot + Kp_x*(x_target - x) - Kd_x*xDot
  let controlForce =
    params.angleKp * angleError +
    params.angleKi * nextIntegralAngle -
    params.angleKd * currentState.thetaDot +
    params.posKp * posError +
    params.posKi * nextIntegralPos -
    params.posKd * currentState.xDot;

  // Motor saturation limit +/- 35 N
  controlForce = Math.max(-35, Math.min(35, controlForce));

  const totalForce = controlForce + manualDisturbance + currentState.disturbanceForce;

  // RK4 Integration
  const y: [number, number, number, number] = [
    currentState.x,
    currentState.xDot,
    currentState.theta,
    currentState.thetaDot,
  ];

  const k1 = computeDerivatives(y, totalForce, params);

  const y_k2: [number, number, number, number] = [
    y[0] + 0.5 * dt * k1[0],
    y[1] + 0.5 * dt * k1[1],
    y[2] + 0.5 * dt * k1[2],
    y[3] + 0.5 * dt * k1[3],
  ];
  const k2 = computeDerivatives(y_k2, totalForce, params);

  const y_k3: [number, number, number, number] = [
    y[0] + 0.5 * dt * k2[0],
    y[1] + 0.5 * dt * k2[1],
    y[2] + 0.5 * dt * k2[2],
    y[3] + 0.5 * dt * k2[3],
  ];
  const k3 = computeDerivatives(y_k3, totalForce, params);

  const y_k4: [number, number, number, number] = [
    y[0] + dt * k3[0],
    y[1] + dt * k3[1],
    y[2] + dt * k3[2],
    y[3] + dt * k3[3],
  ];
  const k4 = computeDerivatives(y_k4, totalForce, params);

  let newX = y[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
  let newXDot = y[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
  let newTheta = y[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
  let newThetaDot = y[3] + (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);

  // Track boundary bounce (-2.2m to 2.2m)
  const trackLimit = 2.2;
  if (Math.abs(newX) > trackLimit) {
    newX = Math.sign(newX) * trackLimit;
    newXDot = -0.3 * newXDot; // inelastic bounce
  }

  // Decay disturbance force
  const decayedDisturbance = currentState.disturbanceForce * 0.85;

  const nextState: CartPoleState = {
    x: newX,
    xDot: newXDot,
    theta: newTheta,
    thetaDot: newThetaDot,
    integralAngle: nextIntegralAngle,
    integralPos: nextIntegralPos,
    time: currentState.time + dt,
    lastForce: controlForce,
    disturbanceForce: Math.abs(decayedDisturbance) < 0.05 ? 0 : decayedDisturbance,
  };

  const point: SimulationStatePoint = {
    time: nextState.time,
    setpoint: 0, // 0 rad is vertical
    output: (newTheta * 180) / Math.PI, // degrees for readability
    error: ((-newTheta) * 180) / Math.PI,
    controlEffort: controlForce,
    secondaryOutput: newX,
    disturbance: totalForce - controlForce,
  };

  return { nextState, point };
}

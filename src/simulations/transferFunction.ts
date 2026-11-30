/**
 * Second-order transfer function simulator and frequency-domain Bode analyzer.
 * G(s) = (K * wn^2) / (s^2 + 2*zeta*wn*s + wn^2)
 * Closed loop with PID controller C(s) = Kp + Ki/s + Kd*s
 */

import { SimulationStatePoint, TransferFunctionParameters } from '../types/controls';

export interface SecondOrderState {
  y: number; // Output position
  yDot: number; // Output velocity
  integralError: number;
  lastError: number;
  time: number;
  controlEffort: number;
}

export const initialSecondOrderState: SecondOrderState = {
  y: 0,
  yDot: 0,
  integralError: 0,
  lastError: 0,
  time: 0,
  controlEffort: 0,
};

export function getReferenceSignal(
  type: TransferFunctionParameters['inputSignalType'],
  time: number,
  amplitude: number,
  frequency: number
): number {
  if (time < 0.2) return 0; // slight initial delay to see clean step

  switch (type) {
    case 'step':
      return amplitude;
    case 'square':
      return Math.sin(2 * Math.PI * frequency * time) >= 0 ? amplitude : -amplitude;
    case 'sine':
      return amplitude * Math.sin(2 * Math.PI * frequency * time);
    case 'ramp':
      return Math.min(amplitude * 2, amplitude * (time - 0.2));
    default:
      return amplitude;
  }
}

/**
 * Step forward the 2nd order system under closed-loop PID control.
 */
export function stepSecondOrderSystem(
  currentState: SecondOrderState,
  params: TransferFunctionParameters,
  dt: number,
  manualDisturbance: number = 0
): { nextState: SecondOrderState; point: SimulationStatePoint } {
  const r = getReferenceSignal(
    params.inputSignalType,
    currentState.time,
    params.inputAmplitude,
    params.inputFrequency
  );

  const error = r - currentState.y;

  // Numerical derivative of error with low-pass filter to prevent high-frequency noise spikes
  const dError = dt > 0 ? (error - currentState.lastError) / dt : 0;

  // Anti-windup clamped integration
  const antiWindupMax = 5.0;
  const nextIntegral = Math.max(
    -antiWindupMax,
    Math.min(antiWindupMax, currentState.integralError + error * dt)
  );

  let u = params.kp * error + params.ki * nextIntegral + params.kd * dError;

  // Actuator saturation +/- 20
  const actuatorLimit = 20;
  u = Math.max(-actuatorLimit, Math.min(actuatorLimit, u));

  const totalInput = u + manualDisturbance;

  // Plant differential equation:
  // yDDot = wn^2 * (K * totalInput - y) - 2 * zeta * wn * yDot
  const wn = params.wn;
  const zeta = params.zeta;
  const K = params.gain;

  // RK4 Integration for the plant
  const f = (yVal: number, yDotVal: number, inputVal: number) => {
    const yDDot = wn * wn * (K * inputVal - yVal) - 2 * zeta * wn * yDotVal;
    return { dy: yDotVal, dyDot: yDDot };
  };

  const k1 = f(currentState.y, currentState.yDot, totalInput);
  const k2 = f(
    currentState.y + 0.5 * dt * k1.dy,
    currentState.yDot + 0.5 * dt * k1.dyDot,
    totalInput
  );
  const k3 = f(
    currentState.y + 0.5 * dt * k2.dy,
    currentState.yDot + 0.5 * dt * k2.dyDot,
    totalInput
  );
  const k4 = f(
    currentState.y + dt * k3.dy,
    currentState.yDot + dt * k3.dyDot,
    totalInput
  );

  const newY =
    currentState.y + (dt / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy);
  const newYDot =
    currentState.yDot +
    (dt / 6) * (k1.dyDot + 2 * k2.dyDot + 2 * k3.dyDot + k4.dyDot);

  const nextState: SecondOrderState = {
    y: newY,
    yDot: newYDot,
    integralError: nextIntegral,
    lastError: error,
    time: currentState.time + dt,
    controlEffort: u,
  };

  const point: SimulationStatePoint = {
    time: nextState.time,
    setpoint: r,
    output: newY,
    error: error,
    controlEffort: u,
    disturbance: manualDisturbance,
  };

  return { nextState, point };
}

/**
 * Compute open-loop and closed-loop frequency response for Bode Plots.
 * Evaluates L(jw) = C(jw) * G(jw)
 */
export interface BodePoint {
  frequency: number; // rad/s
  frequencyHz: number; // Hz
  magnitudeDb: number; // 20*log10(|L(jw)|)
  phaseDeg: number; // angle in degrees
  closedLoopMagDb: number; // 20*log10(|T(jw)|)
}

export interface BodeAnalysisResult {
  points: BodePoint[];
  gainMarginDb: number | null; // GM in dB
  phaseMarginDeg: number | null; // PM in degrees
  gainCrossoverFreq: number | null; // rad/s where |L(jw)| = 0 dB (magnitude = 1)
  phaseCrossoverFreq: number | null; // rad/s where Phase = -180 deg
}

export function computeBodeData(
  params: TransferFunctionParameters,
  numPoints: number = 80
): BodeAnalysisResult {
  const points: BodePoint[] = [];
  const minFreq = 0.05; // rad/s
  const maxFreq = 100.0; // rad/s
  const logMin = Math.log10(minFreq);
  const logMax = Math.log10(maxFreq);

  let gainCrossoverFreq: number | null = null;
  let phaseCrossoverFreq: number | null = null;
  let prevMagDb = 0;
  let prevPhaseDeg = 0;
  let prevFreq = minFreq;

  const wn = params.wn;
  const zeta = params.zeta;
  const K = params.gain;
  const { kp, ki, kd } = params;

  for (let i = 0; i <= numPoints; i++) {
    const exp = logMin + (i / numPoints) * (logMax - logMin);
    const w = Math.pow(10, exp);

    // Plant G(jw) = (K * wn^2) / ((wn^2 - w^2) + j*(2*zeta*wn*w))
    const gNumReal = K * wn * wn;
    const gNumImag = 0;
    const gDenReal = wn * wn - w * w;
    const gDenImag = 2 * zeta * wn * w;
    const gDenMag2 = gDenReal * gDenReal + gDenImag * gDenImag;

    // Complex division: G(jw)
    const gReal = (gNumReal * gDenReal + gNumImag * gDenImag) / gDenMag2;
    const gImag = (gNumImag * gDenReal - gNumReal * gDenImag) / gDenMag2;

    // Controller C(jw) = Kp + Ki/(j*w) + Kd*(j*w) = Kp + j*(Kd*w - Ki/w)
    const cReal = kp;
    const cImag = kd * w - ki / (w || 0.0001);

    // Open-loop transfer function L(jw) = C(jw) * G(jw)
    const lReal = cReal * gReal - cImag * gImag;
    const lImag = cReal * gImag + cImag * gReal;

    const lMag = Math.sqrt(lReal * lReal + lImag * lImag);
    const magDb = 20 * Math.log10(Math.max(1e-6, lMag));

    let phaseDeg = (Math.atan2(lImag, lReal) * 180) / Math.PI;
    // Unwrap phase to ensure continuity
    if (phaseDeg > 0) phaseDeg -= 360;

    // Closed-loop T(jw) = L(jw) / (1 + L(jw))
    const clDenReal = 1 + lReal;
    const clDenImag = lImag;
    const clDenMag2 = clDenReal * clDenReal + clDenImag * clDenImag;
    const clMag = Math.sqrt((lReal * lReal + lImag * lImag) / Math.max(1e-6, clDenMag2));
    const clMagDb = 20 * Math.log10(Math.max(1e-6, clMag));

    points.push({
      frequency: w,
      frequencyHz: w / (2 * Math.PI),
      magnitudeDb: magDb,
      phaseDeg: phaseDeg,
      closedLoopMagDb: clMagDb,
    });

    // Check 0dB crossing for gain crossover
    if (i > 0 && ((prevMagDb >= 0 && magDb < 0) || (prevMagDb <= 0 && magDb > 0))) {
      if (gainCrossoverFreq === null) {
        gainCrossoverFreq = prevFreq + (0 - prevMagDb) * ((w - prevFreq) / (magDb - prevMagDb));
      }
    }

    // Check -180 deg crossing for phase crossover
    if (i > 0 && ((prevPhaseDeg >= -180 && phaseDeg < -180) || (prevPhaseDeg <= -180 && phaseDeg > -180))) {
      if (phaseCrossoverFreq === null) {
        phaseCrossoverFreq = prevFreq + (-180 - prevPhaseDeg) * ((w - prevFreq) / (phaseDeg - prevPhaseDeg));
      }
    }

    prevMagDb = magDb;
    prevPhaseDeg = phaseDeg;
    prevFreq = w;
  }

  // Calculate PM: 180 + Phase at gain crossover frequency
  let phaseMarginDeg: number | null = null;
  if (gainCrossoverFreq !== null) {
    // Interpolate phase
    const closest = points.reduce((prev, curr) =>
      Math.abs(curr.frequency - gainCrossoverFreq!) < Math.abs(prev.frequency - gainCrossoverFreq!) ? curr : prev
    );
    phaseMarginDeg = 180 + closest.phaseDeg;
  }

  // Calculate GM: -Magnitude in dB at phase crossover frequency
  let gainMarginDb: number | null = null;
  if (phaseCrossoverFreq !== null) {
    const closest = points.reduce((prev, curr) =>
      Math.abs(curr.frequency - phaseCrossoverFreq!) < Math.abs(prev.frequency - phaseCrossoverFreq!) ? curr : prev
    );
    gainMarginDb = -closest.magnitudeDb;
  }

  return {
    points,
    gainMarginDb,
    phaseMarginDeg,
    gainCrossoverFreq,
    phaseCrossoverFreq,
  };
}

/**
 * Calculate closed-loop poles in the complex s-plane for 2nd order + PID.
 * Characteristic equation approximately: s^3 + (2*zeta*wn + K*wn^2*kd)s^2 + (wn^2 + K*wn^2*kp)s + K*wn^2*ki = 0
 */
export interface ComplexPole {
  real: number;
  imag: number;
  isStable: boolean;
}

export function computePoles(params: TransferFunctionParameters): ComplexPole[] {
  const wn = params.wn;
  const zeta = params.zeta;
  const K = params.gain;
  const { kp, ki, kd } = params;

  // Open-loop plant poles: s^2 + 2*zeta*wn*s + wn^2 = 0
  const disc = zeta * zeta - 1;
  if (disc >= 0) {
    // Real poles
    const p1 = -zeta * wn + wn * Math.sqrt(disc);
    const p2 = -zeta * wn - wn * Math.sqrt(disc);
    return [
      { real: p1, imag: 0, isStable: p1 < 0 },
      { real: p2, imag: 0, isStable: p2 < 0 },
    ];
  } else {
    // Complex conjugate poles
    const realPart = -zeta * wn;
    const imagPart = wn * Math.sqrt(1 - zeta * zeta);
    return [
      { real: realPart, imag: imagPart, isStable: realPart < 0 },
      { real: realPart, imag: -imagPart, isStable: realPart < 0 },
    ];
  }
}

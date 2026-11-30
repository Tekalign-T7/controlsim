import React, { useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export type LtiInputSignal = 'impulse' | 'step' | 'ramp' | 'parabolic';
export type LtiParameterMode = 'standard' | 'poles';

export interface LtiParameters {
  order: 1 | 2 | 3;
  parameterMode?: LtiParameterMode;
  gain: number; // DC / scalar gain K
  tau: number; // Real pole time constant T / tau (s) -> p = -1/T
  wn: number; // Undamped natural frequency ωn (rad/s)
  zeta: number; // Damping ratio ζ
  pole1?: number; // Real pole p (1st-order pole or 3rd-order extra pole)
  polyA1?: number; // Coefficient a1 in (s^2 + a1*s + a0)
  polyA0?: number; // Coefficient a0 in (s^2 + a1*s + a0)
  inputType: LtiInputSignal;
  inputAmplitude?: number; // Signal amplitude / slope A (default 1.0)
  durationSec?: number;
  settlingTolerance?: 0.02 | 0.05; // 2% or 5% criterion (Lecture 5 p. 32)
  showReference?: boolean;
  showMilestones?: boolean; // 1T..5T markers & td/tr/tp/Mp/ts
  showEnvelope?: boolean; // Exponential decay envelope
}

export interface LtiMetrics {
  delayTime: number | null; // td: 50% of final value
  riseTime: number | null; // tr: 0-100% underdamped, 10-90% overdamped (Lecture 5 p. 29)
  overshootPercent: number; // %Mp
  overshootAbs: number; // Mp peak above steady state
  settlingTime: number | null; // ts (2% or 5%)
  peakTime: number | null; // tp
  peakValue: number | null;
  steadyState: number | null;
  steadyStateError: number | null;
  isStable: boolean;
  stabilityStatus: 'stable' | 'marginal' | 'unstable';
  dampingRegime: 'overdamped' | 'underdamped' | 'undamped' | 'critically-damped' | 'first-order' | 'unstable';
  dominantSigma: number;
  dampedFreqWd: number;
  dampingAngleDeg: number | null;
  poles: { real: number; imag: number }[];
  effectiveZeta: number;
  effectiveWn: number;
  effectiveTau: number;
}

export function resolveLtiCoefficients(params: LtiParameters) {
  const mode: LtiParameterMode = params.parameterMode ?? 'standard';
  const gain = Number.isFinite(params.gain) ? params.gain : 1.0;
  const amplitude = Number.isFinite(params.inputAmplitude) ? (params.inputAmplitude as number) : 1.0;

  let realPole: number;
  if (mode === 'poles' && params.pole1 !== undefined && Number.isFinite(params.pole1)) {
    realPole = params.pole1;
  } else {
    const safeTau = Math.abs(params.tau) < 0.05 ? (params.tau < 0 ? -0.05 : 0.05) : params.tau;
    realPole = -1 / safeTau;
  }

  let a1: number;
  let a0: number;
  if (
    mode === 'poles' &&
    params.polyA1 !== undefined &&
    params.polyA0 !== undefined &&
    Number.isFinite(params.polyA1) &&
    Number.isFinite(params.polyA0)
  ) {
    a1 = params.polyA1;
    a0 = params.polyA0;
  } else {
    const wn = Math.max(0.1, Number.isFinite(params.wn) ? params.wn : 3.0);
    const zeta = Number.isFinite(params.zeta) ? params.zeta : 0.35;
    a1 = 2 * zeta * wn;
    a0 = wn * wn;
  }

  const effectiveWn = a0 > 0 ? Math.sqrt(a0) : 0;
  const effectiveZeta = effectiveWn > 0 ? a1 / (2 * effectiveWn) : 0;
  const effectiveTau = Math.abs(realPole) > 1e-4 ? -1 / realPole : 0;

  return { gain, amplitude, realPole, a1, a0, effectiveWn, effectiveZeta, effectiveTau };
}

export function computeLtiPoles(params: LtiParameters): { real: number; imag: number }[] {
  const { realPole, a1, a0 } = resolveLtiCoefficients(params);
  const poles: { real: number; imag: number }[] = [];

  if (params.order === 1) {
    poles.push({ real: realPole, imag: 0 });
    return poles;
  }

  const disc = a1 * a1 - 4 * a0;
  if (disc >= 0) {
    const sq = Math.sqrt(disc);
    poles.push({ real: (-a1 + sq) / 2, imag: 0 });
    poles.push({ real: (-a1 - sq) / 2, imag: 0 });
  } else {
    const imag = Math.sqrt(-disc) / 2;
    poles.push({ real: -a1 / 2, imag });
    poles.push({ real: -a1 / 2, imag: -imag });
  }

  if (params.order === 3) {
    poles.push({ real: realPole, imag: 0 });
  }

  return poles;
}

export function simulateLtiResponse(
  params: LtiParameters,
  durationOverride?: number,
  dt: number = 0.01
): { points: { t: number; y: number; r: number }[]; metrics: LtiMetrics } {
  const durationSec = durationOverride ?? params.durationSec ?? 10;
  const tol = params.settlingTolerance ?? 0.02;
  const { gain, amplitude, realPole, a1, a0, effectiveWn, effectiveZeta, effectiveTau } =
    resolveLtiCoefficients(params);
  const poles = computeLtiPoles(params);

  const maxReal = Math.max(...poles.map((p) => p.real));
  const stabilityStatus: 'stable' | 'marginal' | 'unstable' =
    maxReal < -1e-4 ? 'stable' : maxReal <= 1e-4 ? 'marginal' : 'unstable';
  const isStable = stabilityStatus === 'stable';

  let dampingRegime: LtiMetrics['dampingRegime'] = 'first-order';
  if (stabilityStatus === 'unstable') {
    dampingRegime = 'unstable';
  } else if (params.order >= 2) {
    if (Math.abs(effectiveZeta) < 1e-3 && stabilityStatus === 'marginal') {
      dampingRegime = 'undamped';
    } else if (Math.abs(effectiveZeta - 1) < 1e-2) {
      dampingRegime = 'critically-damped';
    } else if (effectiveZeta > 1) {
      dampingRegime = 'overdamped';
    } else if (effectiveZeta > 0) {
      dampingRegime = 'underdamped';
    }
  }

  const dampedFreqWd = Math.max(0, ...poles.map((p) => Math.abs(p.imag)));
  const complexPole = poles.find((p) => p.imag > 1e-4);
  let dampingAngleDeg: number | null = null;
  if (complexPole) {
    const mag = Math.hypot(complexPole.real, complexPole.imag);
    if (mag > 1e-6) {
      dampingAngleDeg = (Math.acos(Math.max(-1, Math.min(1, -complexPole.real / mag))) * 180) / Math.PI;
    }
  }

  const steps = Math.floor(durationSec / dt);
  const { order, inputType } = params;

  const realNum = Math.abs(realPole) > 1e-3 ? Math.abs(realPole) : 1.0;
  const secondNum = Math.abs(a0) > 1e-3 ? Math.abs(a0) : 1.0;

  // Lecture-5 Standard Test Signals scaled by amplitude A:
  // Impulse: A * delta(t), Step: A * u(t), Ramp: A * t * u(t), Parabolic: (A/2) * t^2 * u(t)
  const getReference = (t: number) => {
    switch (inputType) {
      case 'impulse':
        return 0;
      case 'step':
        return amplitude;
      case 'ramp':
        return amplitude * t;
      case 'parabolic':
        return 0.5 * amplitude * t * t;
    }
  };

  let y = 0;
  let yDot = 0;
  let x1 = 0;
  let x1Dot = 0;

  if (inputType === 'impulse') {
    if (order === 1) {
      y = amplitude * gain * realNum;
    } else if (order === 2) {
      yDot = amplitude * gain * secondNum;
    } else {
      x1Dot = amplitude * gain * secondNum;
    }
  }

  const getDrive = (t: number) => (inputType === 'impulse' ? 0 : getReference(t));
  const points: { t: number; y: number; r: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    points.push({ t, y, r: getReference(t) });

    if (order === 1) {
      const f1 = (time: number, val: number) => realPole * val + gain * realNum * getDrive(time);
      const k1 = f1(t, y);
      const k2 = f1(t + 0.5 * dt, y + 0.5 * dt * k1);
      const k3 = f1(t + 0.5 * dt, y + 0.5 * dt * k2);
      const k4 = f1(t + dt, y + dt * k3);
      y += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    } else if (order === 2) {
      const f2 = (time: number, val: number, vel: number) => ({
        dy: vel,
        dvel: gain * secondNum * getDrive(time) - a1 * vel - a0 * val,
      });
      const k1 = f2(t, y, yDot);
      const k2 = f2(t + 0.5 * dt, y + 0.5 * dt * k1.dy, yDot + 0.5 * dt * k1.dvel);
      const k3 = f2(t + 0.5 * dt, y + 0.5 * dt * k2.dy, yDot + 0.5 * dt * k2.dvel);
      const k4 = f2(t + dt, y + dt * k3.dy, yDot + dt * k3.dvel);
      y += (dt / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy);
      yDot += (dt / 6) * (k1.dvel + 2 * k2.dvel + 2 * k3.dvel + k4.dvel);
    } else {
      const f3 = (time: number, sX1: number, sX1Dot: number, sY: number) => ({
        dx1: sX1Dot,
        dx1Dot: gain * secondNum * getDrive(time) - a1 * sX1Dot - a0 * sX1,
        dy: realPole * sY + realNum * sX1,
      });
      const k1 = f3(t, x1, x1Dot, y);
      const k2 = f3(
        t + 0.5 * dt,
        x1 + 0.5 * dt * k1.dx1,
        x1Dot + 0.5 * dt * k1.dx1Dot,
        y + 0.5 * dt * k1.dy
      );
      const k3 = f3(
        t + 0.5 * dt,
        x1 + 0.5 * dt * k2.dx1,
        x1Dot + 0.5 * dt * k2.dx1Dot,
        y + 0.5 * dt * k2.dy
      );
      const k4 = f3(t + dt, x1 + dt * k3.dx1, x1Dot + dt * k3.dx1Dot, y + dt * k3.dy);
      x1 += (dt / 6) * (k1.dx1 + 2 * k2.dx1 + 2 * k3.dx1 + k4.dx1);
      x1Dot += (dt / 6) * (k1.dx1Dot + 2 * k2.dx1Dot + 2 * k3.dx1Dot + k4.dx1Dot);
      y += (dt / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy);
    }

    if (!Number.isFinite(y) || Math.abs(y) > 400) {
      y = Math.sign(y || 1) * 400;
      yDot = 0;
    }
  }

  let delayTime: number | null = null;
  let riseTime: number | null = null;
  let overshootPercent = 0;
  let overshootAbs = 0;
  let settlingTime: number | null = null;
  let peakTime: number | null = null;
  let peakValue: number | null = null;

  const lastPt = points[points.length - 1];
  const stepTarget = inputType === 'step' ? amplitude * gain : 0;

  if (inputType === 'step' && isStable && a0 > 0 && realPole < 0 && Math.abs(stepTarget) > 1e-4) {
    let t10: number | null = null;
    let t90: number | null = null;
    let t100: number | null = null;
    let maxY = -Infinity;
    let maxT = 0;

    for (const pt of points) {
      if (pt.y > maxY) {
        maxY = pt.y;
        maxT = pt.t;
      }
      if (delayTime === null && pt.y >= 0.5 * stepTarget) delayTime = pt.t;
      if (t10 === null && pt.y >= 0.1 * stepTarget) t10 = pt.t;
      if (t90 === null && pt.y >= 0.9 * stepTarget) t90 = pt.t;
      if (t100 === null && pt.y >= stepTarget) t100 = pt.t;
    }

    // Lecture 5 p. 29: 0->100% for underdamped systems, 10->90% for overdamped/1st-order
    if (dampingRegime === 'underdamped' && t100 !== null) {
      riseTime = t100;
    } else if (t10 !== null && t90 !== null) {
      riseTime = Math.max(0, t90 - t10);
    }

    if (maxY > stepTarget * 1.001) {
      overshootAbs = maxY - stepTarget;
      overshootPercent = (overshootAbs / Math.abs(stepTarget)) * 100;
      peakTime = maxT;
      peakValue = maxY;
    }

    const band = tol * Math.abs(stepTarget);
    for (let i = points.length - 1; i >= 0; i--) {
      if (Math.abs(points[i].y - stepTarget) > band) {
        settlingTime = points[i].t;
        break;
      }
    }
  } else if (inputType === 'impulse' && isStable) {
    let maxAbs = 0;
    let maxT = 0;
    let maxSigned = 0;
    for (const pt of points) {
      if (Math.abs(pt.y) > maxAbs) {
        maxAbs = Math.abs(pt.y);
        maxSigned = pt.y;
        maxT = pt.t;
      }
    }
    peakTime = maxT;
    peakValue = maxSigned;
    const band = Math.max(1e-3, tol * maxAbs);
    for (let i = points.length - 1; i >= 0; i--) {
      if (Math.abs(points[i].y) > band) {
        settlingTime = points[i].t;
        break;
      }
    }
  }

  let steadyState: number | null = null;
  let steadyStateError: number | null = null;
  if (isStable) {
    if (inputType === 'step') {
      steadyState = stepTarget;
      steadyStateError = Math.abs(amplitude - lastPt.y);
    } else if (inputType === 'impulse') {
      steadyState = 0;
      steadyStateError = Math.abs(lastPt.y);
    } else {
      steadyState = lastPt.y;
      steadyStateError = Math.abs(lastPt.r - lastPt.y);
    }
  }

  return {
    points,
    metrics: {
      delayTime,
      riseTime,
      overshootPercent,
      overshootAbs,
      settlingTime,
      peakTime,
      peakValue,
      steadyState,
      steadyStateError,
      isStable,
      stabilityStatus,
      dampingRegime,
      dominantSigma: maxReal,
      dampedFreqWd,
      dampingAngleDeg,
      poles,
      effectiveZeta,
      effectiveWn,
      effectiveTau,
    },
  };
}

interface LtiTimeDomainCanvasProps {
  params: LtiParameters;
  cursorTime: number;
  responseData: { points: { t: number; y: number; r?: number }[]; metrics: LtiMetrics };
  durationSec?: number;
  showReference?: boolean;
  showMilestones?: boolean;
  showEnvelope?: boolean;
  settlingTolerance?: 0.02 | 0.05;
  onExpand?: () => void;
  fullHeight?: boolean;
}

export const LtiTimeDomainCanvas: React.FC<LtiTimeDomainCanvasProps> = ({
  params,
  cursorTime,
  responseData,
  durationSec = 10,
  showReference = true,
  showMilestones = true,
  showEnvelope = true,
  settlingTolerance = 0.02,
  onExpand,
  fullHeight = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [resizeTick, setResizeTick] = useState(0);
  const { isDark } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      setResizeTick((t) => t + 1);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Canvas background
    ctx.fillStyle = isDark ? '#0F1115' : '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    const { points, metrics } = responseData;
    const { gain, amplitude } = resolveLtiCoefficients(params);

    // =========================================
    // TIME RESPONSE c(t) & r(t) (Dedicated Full-Width Chart)
    // =========================================
    const rPadL = 54;
    const rPadR = 24;
    const rPadT = 42;
    const rPadB = 38;
    const rW = width - rPadL - rPadR;
    const rH = height - rPadT - rPadB;
    const maxTime = durationSec;

    const stepTarget = params.inputType === 'step' ? amplitude * gain : 0;

    let minY = 0;
    let maxY = params.inputType === 'step' ? Math.max(1.2, stepTarget * 1.45, amplitude * 1.15) : 1.5;
    points.forEach((p) => {
      if (p.y < minY) minY = Math.max(-400, Math.floor(p.y * 10) / 10);
      if (p.y > maxY) maxY = Math.min(400, Math.ceil(p.y * 10) / 10);
      if (showReference && p.r !== undefined && p.r > maxY) {
        maxY = Math.min(400, Math.ceil(p.r * 10) / 10);
      }
    });
    const ySpan = maxY - minY || 1;

    const toX = (t: number) => rPadL + (t / maxTime) * rW;
    const toY = (val: number) =>
      rPadT + rH - ((Math.max(minY, Math.min(maxY, val)) - minY) / ySpan) * rH;

    // Gridlines
    ctx.strokeStyle = isDark ? '#1E222D' : '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';

    for (let i = 0; i <= 4; i++) {
      const yVal = minY + (i / 4) * ySpan;
      const sy = toY(yVal);
      ctx.beginPath();
      ctx.moveTo(rPadL, sy);
      ctx.lineTo(width - rPadR, sy);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.fillText(Math.abs(yVal) >= 100 ? yVal.toFixed(0) : yVal.toFixed(1), rPadL - 6, sy + 3);
    }

    ctx.textAlign = 'center';
    for (let i = 0; i <= 5; i++) {
      const t = (i / 5) * maxTime;
      const sx = toX(t);
      ctx.beginPath();
      ctx.moveTo(sx, rPadT);
      ctx.lineTo(sx, height - rPadB);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.fillText(`${t.toFixed(0)}s`, sx, height - rPadB + 15);
    }

    // Plot Border Box & Axes
    ctx.strokeStyle = isDark ? '#475569' : '#94A3B8';
    ctx.lineWidth = 1;
    ctx.strokeRect(rPadL, rPadT, rW, rH);

    // Lecture-5 Slide 11 & 28: Settling Tolerance Band (±2% or ±5%) + Transient/Steady-State Region Split
    if (params.inputType === 'step' && metrics.isStable && stepTarget > 0) {
      const bandTop = toY(stepTarget * (1 + settlingTolerance));
      const bandBot = toY(stepTarget * (1 - settlingTolerance));
      ctx.fillStyle = isDark ? 'rgba(0, 122, 255, 0.11)' : 'rgba(0, 122, 255, 0.06)';
      ctx.fillRect(rPadL, bandTop, rW, Math.max(2, bandBot - bandTop));

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rPadL, bandTop);
      ctx.lineTo(width - rPadR, bandTop);
      ctx.moveTo(rPadL, bandBot);
      ctx.lineTo(width - rPadR, bandBot);
      ctx.stroke();
      ctx.restore();

      // Steady-state line c(∞) = K*A
      const ssY = toY(stepTarget);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(rPadL, ssY);
      ctx.lineTo(width - rPadR, ssY);
      ctx.stroke();
      ctx.restore();
    }

    // Exponential Decay Envelope for underdamped 2nd-order step response
    if (
      showEnvelope &&
      params.inputType === 'step' &&
      params.order === 2 &&
      metrics.dampingRegime === 'underdamped' &&
      metrics.effectiveZeta > 0 &&
      metrics.effectiveZeta < 1 &&
      stepTarget > 0
    ) {
      const envScale = 1 / Math.sqrt(1 - metrics.effectiveZeta * metrics.effectiveZeta);
      const decay = metrics.effectiveZeta * metrics.effectiveWn;
      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.38)';
      ctx.lineWidth = 1.2;

      for (const sign of [1, -1]) {
        ctx.beginPath();
        points.forEach((p, idx) => {
          const val = stepTarget * (1 + sign * envScale * Math.exp(-decay * p.t));
          const sx = toX(p.t);
          const sy = toY(val);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
      }
      ctx.restore();
    }

    // Lecture-5 Slide 18: 1st-Order Step Milestones (T, 2T, 3T, 4T, 5T) & Initial Tangent
    if (
      showMilestones &&
      params.order === 1 &&
      params.inputType === 'step' &&
      metrics.isStable &&
      metrics.effectiveTau > 0 &&
      stepTarget > 0
    ) {
      const T = metrics.effectiveTau;
      // Tangent line from (0,0) with slope K*A/T reaching stepTarget at t = T
      if (T <= maxTime) {
        ctx.save();
        ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(T), toY(stepTarget));
        ctx.stroke();
        ctx.restore();
      }

      const pctLabels = ['63.2%', '86.5%', '95%', '98.2%', '99.3%'];
      [1, 2, 3, 4, 5].forEach((mult, idx) => {
        const tm = mult * T;
        if (tm <= maxTime) {
          const val = stepTarget * (1 - Math.exp(-mult));
          const mx = toX(tm);
          const my = toY(val);
          ctx.save();
          ctx.setLineDash([2, 3]);
          ctx.strokeStyle = 'rgba(0, 122, 255, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(mx, toY(0));
          ctx.lineTo(mx, my);
          ctx.lineTo(rPadL, my);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#007AFF';
          ctx.beginPath();
          ctx.arc(mx, my, 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = '9px "IBM Plex Mono", monospace';
          ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
          ctx.textAlign = 'center';
          ctx.fillText(`${mult}T`, mx, height - rPadB - 5);
          if (idx === 0 || idx === 2 || idx === 4) {
            ctx.fillStyle = '#007AFF';
            ctx.fillText(pctLabels[idx], mx, my - 7);
          }
        }
      });
    }

    // Lecture-5 Slide 28: Underdamped / Stable Step Timing Markers (td, tr, tp, Mp, ts)
    if (
      showMilestones &&
      params.order >= 2 &&
      params.inputType === 'step' &&
      metrics.isStable &&
      stepTarget > 0
    ) {
      // Settling time vertical boundary + Transient vs Steady-State label (Slide 11)
      if (metrics.settlingTime !== null && metrics.settlingTime < maxTime) {
        const tsX = toX(metrics.settlingTime);
        ctx.save();
        ctx.strokeStyle = isDark ? 'rgba(243, 244, 246, 0.35)' : 'rgba(29, 29, 31, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tsX, rPadT);
        ctx.lineTo(tsX, height - rPadB);
        ctx.stroke();
        ctx.font = '9px "IBM Plex Mono", monospace';
        ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.textAlign = 'left';
        ctx.fillText(`ts=${metrics.settlingTime.toFixed(2)}s`, Math.min(width - rPadR - 55, tsX + 4), rPadT + 12);
        ctx.restore();
      }

      // Peak time tp & Overshoot Mp arrow
      if (metrics.peakTime !== null && metrics.peakValue !== null && metrics.peakTime <= maxTime) {
        const tpX = toX(metrics.peakTime);
        const tpY = toY(metrics.peakValue);
        const ssY = toY(stepTarget);
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(tpX, toY(0));
        ctx.lineTo(tpX, tpY);
        ctx.stroke();

        // Overshoot vertical bar
        ctx.setLineDash([]);
        ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tpX, ssY);
        ctx.lineTo(tpX, tpY);
        ctx.stroke();

        ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.beginPath();
        ctx.arc(tpX, tpY, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `Mp=${metrics.overshootPercent.toFixed(1)}% (tp=${metrics.peakTime.toFixed(2)}s)`,
          Math.min(width - rPadR - 120, tpX + 6),
          Math.max(rPadT + 12, tpY - 5)
        );
        ctx.restore();
      }

      // Delay time td & Rise time tr dots
      if (metrics.delayTime !== null && metrics.delayTime <= maxTime) {
        ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.beginPath();
        ctx.arc(toX(metrics.delayTime), toY(0.5 * stepTarget), 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (metrics.riseTime !== null && metrics.riseTime <= maxTime) {
        const riseLevel = metrics.dampingRegime === 'underdamped' ? stepTarget : 0.9 * stepTarget;
        ctx.fillStyle = '#007AFF';
        ctx.beginPath();
        ctx.arc(toX(metrics.riseTime), toY(riseLevel), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Reference Excitation r(t)
    if (showReference) {
      if (params.inputType === 'impulse') {
        // Draw vertical impulse arrow at t = 0 (Lecture 5 p. 6 / 14)
        const arrowTop = toY(Math.min(maxY * 0.85, Math.max(1.0, amplitude)));
        const arrowBot = toY(0);
        ctx.save();
        ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rPadL, arrowBot);
        ctx.lineTo(rPadL, arrowTop);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(rPadL, arrowTop - 2);
        ctx.lineTo(rPadL - 4, arrowTop + 7);
        ctx.lineTo(rPadL + 4, arrowTop + 7);
        ctx.closePath();
        ctx.fill();
        ctx.font = '9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`δ(t), A=${amplitude.toFixed(1)}`, rPadL + 6, arrowTop + 6);
        ctx.restore();
      } else {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        points.forEach((p, idx) => {
          const sx = toX(p.t);
          const sy = toY(p.r ?? 0);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        ctx.restore();
      }
    }

    // Output Curve c(t)
    const curveColor =
      metrics.stabilityStatus === 'stable'
        ? '#007AFF'
        : isDark
        ? '#F3F4F6'
        : '#1D1D1F';
    ctx.save();
    ctx.strokeStyle = curveColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    points.forEach((p, idx) => {
      const sx = toX(p.t);
      const sy = toY(p.y);
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
    ctx.restore();

    // Animated Live Probe Cursor
    const probeT = cursorTime % maxTime;
    const closestPt = points.reduce((prev, curr) =>
      Math.abs(curr.t - probeT) < Math.abs(prev.t - probeT) ? curr : prev
    );
    if (closestPt) {
      const px = toX(closestPt.t);
      const py = toY(closestPt.y);

      ctx.save();
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(px, rPadT);
      ctx.lineTo(px, height - rPadB);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#0F1115' : '#FFFFFF';
      ctx.strokeStyle = curveColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Right Pane Header & Legend
    const signalLabel =
      params.inputType === 'parabolic'
        ? 'PARABOLIC (½At²)'
        : params.inputType.toUpperCase();
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
    ctx.textAlign = 'left';
    ctx.fillText(
      `TIME RESPONSE c(t) · ${signalLabel}`,
      rPadL,
      22
    );

    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    const legendRight = width - rPadR - (onExpand ? 28 : 0);
    ctx.fillStyle = curveColor;
    ctx.fillText('— c(t) output', legendRight - (showReference ? 88 : 0), 22);
    if (showReference) {
      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.fillText('--- r(t) input', legendRight, 22);
    }

    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.textAlign = 'center';
    ctx.fillText('Time t (s)', rPadL + rW / 2, height - 8);
  }, [
    params,
    cursorTime,
    responseData,
    durationSec,
    showReference,
    showMilestones,
    showEnvelope,
    settlingTolerance,
    onExpand,
    resizeTick,
    isDark,
  ]);

  return (
    <div
      className={`relative w-full ${
        fullHeight ? 'h-full min-h-[420px]' : 'h-[380px]'
      } rounded-2xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] p-2.5 sm:p-3 overflow-hidden shadow-xs flex flex-col transition-colors`}
    >
      <div className="relative w-full flex-1 min-h-0 bg-white dark:bg-[#0F1115] rounded-xl overflow-hidden border border-[#E5E5EA]/80 dark:border-[#26262C] transition-colors">
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            title="Expand chart to full page"
            aria-label="Expand chart to full page"
            className="absolute top-2 right-2 z-10 w-7 h-7 rounded-lg bg-white/95 dark:bg-[#18181D]/95 hover:bg-[#007AFF] dark:hover:bg-[#007AFF] text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-white border border-[#E2E8F0] dark:border-[#2E3039] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
        <canvas ref={canvasRef} className="w-full h-full block bg-white dark:bg-[#0F1115]" />
      </div>
    </div>
  );
};

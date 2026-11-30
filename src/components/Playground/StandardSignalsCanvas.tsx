import React, { useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export type StandardSignalType = 'impulse' | 'step' | 'ramp' | 'parabolic' | 'sinusoid';

export interface StandardSignalParams {
  signalType: StandardSignalType;
  amplitude: number; // A (or slope / acceleration / peak)
  delaySec: number; // t0 application time
  omega: number; // rad/s (for sinusoid)
  durationSec: number;
  showUnitReference: boolean;
  showDerivative: boolean;
  showIntegral: boolean;
  showSampleMarkers: boolean;
}

interface StandardSignalsCanvasProps {
  params: StandardSignalParams;
  cursorTime: number;
  onExpand?: () => void;
  fullHeight?: boolean;
}

export function evaluateStandardSignal(
  type: StandardSignalType,
  t: number,
  A: number,
  t0: number,
  omega: number
): { val: number; deriv: number; integ: number } {
  const tau = t - t0;
  if (tau < 0) {
    return { val: 0, deriv: 0, integ: 0 };
  }

  switch (type) {
    case 'impulse': {
      // Impulse at tau = 0, integral is step A * u(tau)
      const isHit = Math.abs(tau) < 0.025;
      return {
        val: isHit ? A : 0,
        deriv: 0,
        integ: A,
      };
    }
    case 'step':
      return {
        val: A,
        deriv: Math.abs(tau) < 0.025 ? A : 0,
        integ: A * tau,
      };
    case 'ramp':
      return {
        val: A * tau,
        deriv: A,
        integ: 0.5 * A * tau * tau,
      };
    case 'parabolic':
      return {
        val: 0.5 * A * tau * tau,
        deriv: A * tau,
        integ: (A * tau * tau * tau) / 6,
      };
    case 'sinusoid':
      return {
        val: A * Math.sin(omega * tau),
        deriv: A * omega * Math.cos(omega * tau),
        integ: (A / Math.max(0.1, omega)) * (1 - Math.cos(omega * tau)),
      };
  }
}

export const StandardSignalsCanvas: React.FC<StandardSignalsCanvasProps> = ({
  params,
  cursorTime,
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
    const width = Math.max(320, rect.width);
    const height = Math.max(320, rect.height);

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Canvas Background
    ctx.fillStyle = isDark ? '#0F1115' : '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    const padL = 58;
    const padR = 28;
    const padT = 36;
    const padB = 44;
    const plotW = Math.max(120, width - padL - padR);
    const plotH = Math.max(120, height - padT - padB);

    // Include negative pre-trigger region [-1s, durationSec] like Lecture-5 Slides 6-9
    const tMin = -1.0;
    const tMax = Math.max(2, params.durationSec);
    const tSpan = tMax - tMin;

    const { signalType, amplitude, delaySec, omega } = params;
    const sampleStep = Math.max(0.01, tSpan / 500);

    let yMin = 0;
    let yMax = Math.max(1.5, Math.abs(amplitude) * 1.3);

    const samples: {
      t: number;
      val: number;
      unitVal: number;
      deriv: number;
      integ: number;
    }[] = [];

    for (let t = tMin; t <= tMax + 1e-6; t += sampleStep) {
      const main = evaluateStandardSignal(signalType, t, amplitude, delaySec, omega);
      const unit = evaluateStandardSignal(signalType, t, 1.0, delaySec, omega);
      samples.push({
        t,
        val: main.val,
        unitVal: unit.val,
        deriv: main.deriv,
        integ: main.integ,
      });

      const candidates = [main.val];
      if (params.showUnitReference) candidates.push(unit.val);
      if (params.showDerivative && signalType !== 'impulse' && signalType !== 'step') {
        candidates.push(main.deriv);
      }
      if (params.showIntegral && signalType !== 'parabolic') {
        candidates.push(main.integ);
      }
      for (const c of candidates) {
        if (Number.isFinite(c)) {
          yMin = Math.min(yMin, c);
          yMax = Math.max(yMax, c);
        }
      }
    }

    const padY = Math.max(0.4, (yMax - yMin) * 0.14);
    const domYMin = yMin < -1e-3 ? yMin - padY : -0.35 * Math.max(1, yMax);
    const domYMax = yMax + padY;
    const domYSpan = Math.max(0.5, domYMax - domYMin);

    const toX = (t: number) => padL + ((t - tMin) / tSpan) * plotW;
    const toY = (y: number) => padT + plotH - ((y - domYMin) / domYSpan) * plotH;

    // 1. Chart Grid
    ctx.strokeStyle = isDark ? '#1E222D' : '#E2E8F0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const gy = padT + (i / 5) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();
    }
    const tickStep = tMax <= 6 ? 1 : tMax <= 12 ? 2 : 5;
    for (let tTick = Math.ceil(tMin); tTick <= tMax; tTick += tickStep) {
      const gx = toX(tTick);
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + plotH);
      ctx.stroke();
    }

    // Plot Border
    ctx.strokeStyle = isDark ? '#1E222D' : '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.strokeRect(padL, padT, plotW, plotH);

    // 2. Origin Axes (t = 0 and y = 0)
    const zeroX = toX(0);
    const zeroY = toY(0);

    ctx.strokeStyle = isDark ? '#475569' : '#94A3B8';
    ctx.lineWidth = 1.4;
    // Horizontal t-axis (y = 0)
    ctx.beginPath();
    ctx.moveTo(padL, zeroY);
    ctx.lineTo(padL + plotW, zeroY);
    ctx.stroke();

    // Vertical y-axis (t = 0)
    if (zeroX >= padL && zeroX <= padL + plotW) {
      ctx.beginPath();
      ctx.moveTo(zeroX, padT);
      ctx.lineTo(zeroX, padT + plotH);
      ctx.stroke();
    }

    // 3. Unit Reference Curve (A = 1)
    if (params.showUnitReference && signalType !== 'impulse') {
      ctx.strokeStyle = '#9CA3AF';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      samples.forEach((pt, idx) => {
        const px = toX(pt.t);
        const py = Math.max(padT, Math.min(padT + plotH, toY(pt.unitVal)));
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Integral Curve
    if (params.showIntegral) {
      ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      samples.forEach((pt, idx) => {
        const px = toX(pt.t);
        const py = Math.max(padT, Math.min(padT + plotH, toY(pt.integ)));
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 5. Derivative Curve (Slate Grey Dotted)
    if (params.showDerivative) {
      if (signalType === 'step') {
        // Derivative of Step is Impulse at t = delaySec
        const impX = toX(delaySec);
        const impTop = toY(amplitude);
        ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(impX, zeroY);
        ctx.lineTo(impX, impTop);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(impX - 4, impTop + 6);
        ctx.lineTo(impX, impTop);
        ctx.lineTo(impX + 4, impTop + 6);
        ctx.stroke();
      } else if (signalType !== 'impulse') {
        ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        samples.forEach((pt, idx) => {
          const px = toX(pt.t);
          const py = Math.max(padT, Math.min(padT + plotH, toY(pt.deriv)));
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 6. Primary Signal x(t)
    if (signalType === 'impulse') {
      // Zero baseline before and after t0
      ctx.strokeStyle = '#007AFF';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(padL, zeroY);
      ctx.lineTo(padL + plotW, zeroY);
      ctx.stroke();

      // Dirac Arrow at t = delaySec
      const impX = toX(delaySec);
      const impTop = toY(amplitude);
      ctx.strokeStyle = '#007AFF';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(impX, zeroY);
      ctx.lineTo(impX, impTop);
      ctx.stroke();

      // Arrowhead
      const dir = amplitude >= 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(impX - 5, impTop + dir * 9);
      ctx.lineTo(impX, impTop);
      ctx.lineTo(impX + 5, impTop + dir * 9);
      ctx.stroke();

      ctx.fillStyle = '#007AFF';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`A = ${amplitude.toFixed(1)}`, impX + 8, impTop + dir * 4);
    } else {
      // Full signal path
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      samples.forEach((pt, idx) => {
        const px = toX(pt.t);
        const py = Math.max(padT, Math.min(padT + plotH, toY(pt.val)));
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // Active animated trace up to cursorTime
      const activePts = samples.filter((pt) => pt.t <= cursorTime);
      if (activePts.length > 0) {
        ctx.strokeStyle = '#007AFF';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        activePts.forEach((pt, idx) => {
          const px = toX(pt.t);
          const py = Math.max(padT, Math.min(padT + plotH, toY(pt.val)));
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    }

    // 7. Sample Coordinate Guides (Slide 8: t=1,2; Slide 9: t=1,2,3)
    if (params.showSampleMarkers && (signalType === 'ramp' || signalType === 'parabolic' || signalType === 'step')) {
      const sampleTimes = signalType === 'parabolic' ? [1, 2, 3] : [1, 2];
      sampleTimes.forEach((dtSample) => {
        const tSample = delaySec + dtSample;
        if (tSample > tMax) return;
        const ev = evaluateStandardSignal(signalType, tSample, amplitude, delaySec, omega);
        const sx = toX(tSample);
        const sy = toY(ev.val);
        if (sy < padT || sy > padT + plotH) return;

        ctx.strokeStyle = isDark ? '#475569' : '#94A3B8';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, zeroY);
        ctx.lineTo(sx, sy);
        ctx.lineTo(zeroX, sy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#007AFF';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(ev.val.toFixed(2).replace(/\.00$/, ''), Math.max(padL + 4, zeroX + 4), sy - 4);
      });
    }

    // 8. Live Moving Probe Cursor
    const currentEv = evaluateStandardSignal(signalType, cursorTime, amplitude, delaySec, omega);
    const cx = toX(cursorTime);
    const cy = Math.max(padT, Math.min(padT + plotH, toY(currentEv.val)));

    ctx.strokeStyle = 'rgba(0, 122, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, padT);
    ctx.lineTo(cx, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = '#007AFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 122, 255, 0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();

    // 9. Axis Ticks & Labels
    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const val = domYMin + (i / 4) * domYSpan;
      const gy = toY(val);
      ctx.fillText(val.toFixed(1), padL - 7, gy + 3);
    }

    ctx.textAlign = 'center';
    for (let tTick = 0; tTick <= tMax; tTick += tickStep) {
      const gx = toX(tTick);
      ctx.fillText(`${tTick}s`, gx, padT + plotH + 16);
    }

    ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
    ctx.font = 'bold 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    const titleLabel =
      signalType === 'impulse'
        ? 'Impulse Signal  δ(t − t₀)'
        : signalType === 'step'
        ? 'Step Signal  u(t − t₀)'
        : signalType === 'ramp'
        ? 'Ramp Signal  r(t)'
        : signalType === 'parabolic'
        ? 'Parabolic Signal  p(t)'
        : 'Sinusoidal Signal  A sin(ω(t − t₀))';
    ctx.fillText(titleLabel, padL, 20);

    // Compact Canvas Legend
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'right';
    let lx = padL + plotW - (onExpand ? 26 : 0);
    const ly = 20;

    if (params.showIntegral) {
      ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
      ctx.fillText('— ∫x(t)dt', lx, ly);
      lx -= 72;
    }
    if (params.showDerivative) {
      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.fillText('— dx/dt', lx, ly);
      lx -= 62;
    }
    if (params.showUnitReference && signalType !== 'impulse') {
      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.fillText('-- Unit (A=1)', lx, ly);
      lx -= 86;
    }
    ctx.fillStyle = '#007AFF';
    ctx.fillText('— x(t)', lx, ly);

    ctx.restore();
  }, [params, cursorTime, onExpand, resizeTick, isDark]);

  return (
    <div
      className={`relative w-full bg-[#F5F5F7] dark:bg-[#18181D] rounded-2xl border border-[#E5E5EA] dark:border-[#26262C] p-2.5 sm:p-3 overflow-hidden shadow-xs transition-colors ${
        fullHeight ? 'h-full min-h-[380px] flex flex-col' : ''
      }`}
    >
      <div
        className={`relative w-full bg-white dark:bg-[#0F1115] rounded-xl overflow-hidden border border-[#E5E5EA]/80 dark:border-[#26262C] transition-colors ${
          fullHeight ? 'flex-1 min-h-0' : ''
        }`}
      >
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
        <canvas
          ref={canvasRef}
          className={`w-full block bg-white dark:bg-[#0F1115] ${
            fullHeight ? 'h-full' : 'h-[340px] sm:h-[400px]'
          }`}
        />
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, RotateCcw } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { RouthStepSimulationData } from '../../simulations/routh';

interface RouthPhysicalSimCanvasProps {
  simData: RouthStepSimulationData;
  stabilityStatus: 'Stable' | 'Marginally Stable' | 'Unstable';
  gainK: number;
  onExpand?: () => void;
  fullHeight?: boolean;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r = 2.8) {
  ctx.fillStyle = '#E5E5EA';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6E6E73';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function sampleSimAtTime(
  points: { t: number; y: number; r: number }[],
  tQuery: number
): { t: number; y: number; r: number } {
  if (points.length === 0) return { t: 0, y: 0, r: 1 };
  if (tQuery <= points[0].t) return points[0];
  const last = points[points.length - 1];
  if (tQuery >= last.t) return last;

  for (let i = 1; i < points.length; i++) {
    const p1 = points[i];
    if (p1.t >= tQuery) {
      const p0 = points[i - 1];
      const dt = Math.max(1e-6, p1.t - p0.t);
      const frac = (tQuery - p0.t) / dt;
      return {
        t: tQuery,
        y: p0.y + (p1.y - p0.y) * frac,
        r: p0.r + (p1.r - p0.r) * frac,
      };
    }
  }
  return last;
}

export const RouthPhysicalSimCanvas: React.FC<RouthPhysicalSimCanvasProps> = ({
  simData,
  stabilityStatus,
  gainK,
  onExpand,
  fullHeight = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [resizeTick, setResizeTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [simTime, setSimTime] = useState(0);
  const lastTsRef = useRef<number | null>(null);
  const { isDark } = useTheme();
  const durationSec = 10;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setResizeTick((t) => t + 1));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  // Reset clock slightly when system parameters change so transient motion is immediately visible
  useEffect(() => {
    setSimTime(0);
    lastTsRef.current = null;
  }, [simData]);

  useEffect(() => {
    if (!isPlaying) {
      lastTsRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (ts: number) => {
      if (lastTsRef.current !== null) {
        const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
        setSimTime((prev) => (prev + dt) % durationSec);
      }
      lastTsRef.current = ts;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(320, rect.width);
    const height = Math.max(250, rect.height);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = isDark ? '#0F1115' : '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Subtle engineering grid
    ctx.strokeStyle = isDark ? '#1E222D' : '#EEF2F6';
    ctx.lineWidth = 0.8;
    for (let gx = 24; gx < width; gx += 36) {
      ctx.beginPath();
      ctx.moveTo(gx, 12);
      ctx.lineTo(gx, height - 12);
      ctx.stroke();
    }
    for (let gy = 24; gy < height; gy += 36) {
      ctx.beginPath();
      ctx.moveTo(12, gy);
      ctx.lineTo(width - 12, gy);
      ctx.stroke();
    }

    const current = sampleSimAtTime(simData.points, simTime);
    const splitX = width * 0.48;
    const rigW = splitX - 24;
    const rigCx = 16 + rigW / 2;
    const rigCy = height / 2 - 4;

    // Divider line between physical plant (left) and time-domain trace (right)
    ctx.strokeStyle = isDark ? '#242429' : '#E5E5EA';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, 14);
    ctx.lineTo(splitX, height - 14);
    ctx.stroke();

    // Normalized output scaling for hardware travel
    const span = Math.max(1.2, simData.yMax - simData.yMin);
    const domMin = Math.min(-0.25, simData.yMin - span * 0.08);
    const domMax = Math.max(1.4, simData.yMax + span * 0.12);
    const normY = Math.max(0, Math.min(1, (current.y - domMin) / (domMax - domMin)));
    const normRef = Math.max(
      0,
      Math.min(1, (current.r - domMin) / (domMax - domMin))
    );

    const activeColor =
      stabilityStatus === 'Unstable'
        ? isDark
          ? '#F5F5F7'
          : '#1D1D1F'
        : stabilityStatus === 'Marginally Stable'
        ? isDark
          ? '#9CA3AF'
          : '#6E6E73'
        : '#007AFF';

    // =========================================================
    // LEFT STAGE: PHYSICAL PLANT RIG (1st Fluid Tank, 2nd Servo, 3rd+ MagLev)
    // =========================================================
    if (simData.order === 1) {
      // 1st-Order Calibrated Fluid Tank
      const tankW = Math.min(112, rigW * 0.56);
      const tankH = Math.min(165, height - 70);
      const tankX = rigCx - tankW / 2;
      const tankY = rigCy - tankH / 2 + 6;

      // Tank fluid fill
      const fillH = Math.max(2, normY * (tankH - 8));
      const fillY = tankY + tankH - 4 - fillH;
      ctx.fillStyle =
        stabilityStatus === 'Unstable'
          ? isDark
            ? 'rgba(245, 245, 247, 0.25)'
            : 'rgba(29, 29, 31, 0.2)'
          : 'rgba(0, 122, 255, 0.28)';
      ctx.fillRect(tankX + 4, fillY, tankW - 8, fillH);

      // Meniscus line
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tankX + 4, fillY);
      ctx.lineTo(tankX + tankW - 4, fillY);
      ctx.stroke();

      // Target level dashed line
      const refY = tankY + tankH - 4 - normRef * (tankH - 8);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tankX - 10, refY);
      ctx.lineTo(tankX + tankW + 10, refY);
      ctx.stroke();
      ctx.restore();

      // Glass vessel frame
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, tankX, tankY, tankW, tankH, 8);
      ctx.stroke();

      drawHexBolt(ctx, tankX + 6, tankY + 6);
      drawHexBolt(ctx, tankX + tankW - 6, tankY + 6);
    } else if (simData.order === 2) {
      // 2nd-Order Torsional Servo-Dial
      const dialR = Math.min(78, rigW * 0.38, (height - 70) * 0.44);
      const startAng = Math.PI * 0.78;
      const sweepSpan = Math.PI * 1.44;
      const mapAngle = (val: number) => {
        const clamped = Math.max(-0.2, Math.min(1.25, (val - domMin) / (domMax - domMin)));
        return startAng + clamped * sweepSpan;
      };

      // Dial housing
      ctx.fillStyle = isDark ? '#18181D' : '#F5F5F7';
      ctx.beginPath();
      ctx.arc(rigCx, rigCy, dialR + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isDark ? '#2E2E36' : '#CBD5E1';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Graduated track arc
      ctx.strokeStyle = isDark ? '#3F4454' : '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rigCx, rigCy, dialR - 4, startAng, startAng + sweepSpan);
      ctx.stroke();

      // Target notch
      const refAng = mapAngle(current.r);
      ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(
        rigCx + Math.cos(refAng) * (dialR - 14),
        rigCy + Math.sin(refAng) * (dialR - 14)
      );
      ctx.lineTo(
        rigCx + Math.cos(refAng) * (dialR + 4),
        rigCy + Math.sin(refAng) * (dialR + 4)
      );
      ctx.stroke();

      // Active swept arc
      const pointerAng = mapAngle(current.y);
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(rigCx, rigCy, dialR - 10, startAng, pointerAng);
      ctx.stroke();

      // Needle
      ctx.save();
      ctx.translate(rigCx, rigCy);
      ctx.rotate(pointerAng);
      ctx.fillStyle = activeColor;
      ctx.beginPath();
      ctx.moveTo(-14, -3);
      ctx.lineTo(dialR - 8, -1);
      ctx.lineTo(dialR - 2, 0);
      ctx.lineTo(dialR - 8, 1);
      ctx.lineTo(-14, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Rotor hub
      ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
      ctx.beginPath();
      ctx.arc(rigCx, rigCy, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 3rd+ Order Electromagnetic Levitation (MagLev) Rig
      const frameW = Math.min(138, rigW * 0.68);
      const frameH = Math.min(170, height - 66);
      const frameX = rigCx - frameW / 2;
      const frameY = rigCy - frameH / 2 + 4;

      // C-Frame bracket (left spine + top coil bar + bottom base)
      ctx.fillStyle = isDark ? '#18181D' : '#F5F5F7';
      ctx.strokeStyle = isDark ? '#3F4454' : '#CBD5E1';
      ctx.lineWidth = 1.6;
      drawRoundedRectPath(ctx, frameX, frameY, 16, frameH, 4);
      ctx.fill();
      ctx.stroke();
      drawRoundedRectPath(ctx, frameX, frameY, frameW, 20, 4);
      ctx.fill();
      ctx.stroke();
      drawRoundedRectPath(ctx, frameX, frameY + frameH - 16, frameW, 16, 4);
      ctx.fill();
      ctx.stroke();

      drawHexBolt(ctx, frameX + 8, frameY + 10);
      drawHexBolt(ctx, frameX + frameW - 10, frameY + 10);
      drawHexBolt(ctx, frameX + 8, frameY + frameH - 8);

      // Electromagnet coil core
      const coilX = rigCx + 10 - 22;
      const coilY = frameY + 20;
      ctx.fillStyle = isDark ? '#26262C' : '#E2E8F0';
      drawRoundedRectPath(ctx, coilX, coilY, 44, 22, 3);
      ctx.fill();
      ctx.strokeStyle = '#007AFF';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(coilX + 6 + i * 10, coilY + 3);
        ctx.lineTo(coilX + 6 + i * 10, coilY + 19);
        ctx.stroke();
      }

      // Vertical gap travel region
      const travelTop = coilY + 38;
      const travelBot = frameY + frameH - 32;
      const travelSpan = Math.max(30, travelBot - travelTop);

      // Target equilibrium line
      const eqY = travelBot - normRef * travelSpan;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(frameX + 24, eqY);
      ctx.lineTo(frameX + frameW - 6, eqY);
      ctx.stroke();
      ctx.restore();

      // Levitated sphere
      const sphereY = travelBot - normY * travelSpan;
      const sphereX = rigCx + 10;

      // Magnetic field flux rings
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sphereX, sphereY, 20, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      // Contact shadow on lower plate
      ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(29, 29, 31, 0.14)';
      ctx.beginPath();
      ctx.ellipse(sphereX, frameY + frameH - 18, 14, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Steel sphere with radial highlight
      const grad = ctx.createRadialGradient(
        sphereX - 5,
        sphereY - 5,
        2,
        sphereX,
        sphereY,
        14
      );
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.4, activeColor);
      grad.addColorStop(1, isDark ? '#18181D' : '#1D1D1F');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sphereX, sphereY, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Left bottom hardware label
    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    const rigLabel =
      simData.order === 1
        ? '1st-Order Fluid Tank'
        : simData.order === 2
        ? '2nd-Order Servo Dial'
        : `${simData.order}th-Order MagLev Rig`;
    ctx.fillText(rigLabel, rigCx, height - 14);

    // =========================================================
    // RIGHT STAGE: SYNCHRONIZED TIME-DOMAIN RESPONSE PLOT y(t)
    // =========================================================
    const pL = splitX + 34;
    const pR = width - 16;
    const pT = 22;
    const pB = height - 34;
    const pW = Math.max(80, pR - pL);
    const pH = Math.max(80, pB - pT);

    const toPx = (t: number) => pL + (t / durationSec) * pW;
    const toPy = (val: number) => {
      const f = (val - domMin) / (domMax - domMin);
      return pB - Math.max(0, Math.min(1, f)) * pH;
    };

    // Plot background box
    ctx.fillStyle = isDark ? '#14161D' : '#F8FAFC';
    drawRoundedRectPath(ctx, pL, pT, pW, pH, 6);
    ctx.fill();
    ctx.strokeStyle = isDark ? '#26262C' : '#E5E5EA';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Target reference dashed line r(t)
    const refPy = toPy(current.r);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = isDark ? '#64748B' : '#94A3B8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pL, refPy);
    ctx.lineTo(pR, refPy);
    ctx.stroke();
    ctx.restore();

    // Full preview faint trace
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(110, 110, 115, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    simData.points.forEach((pt, idx) => {
      const sx = toPx(pt.t);
      const sy = toPy(pt.y);
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();

    // Active trace up to simTime
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    let started = false;
    for (const pt of simData.points) {
      if (pt.t > simTime) break;
      const sx = toPx(pt.t);
      const sy = toPy(pt.y);
      if (!started) {
        ctx.moveTo(sx, sy);
        started = true;
      } else {
        ctx.lineTo(sx, sy);
      }
    }
    if (started) {
      ctx.lineTo(toPx(simTime), toPy(current.y));
      ctx.stroke();
    }

    // Active playhead marker
    const curX = toPx(simTime);
    const curY = toPy(current.y);
    ctx.fillStyle = activeColor;
    ctx.beginPath();
    ctx.arc(curX, curY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isDark ? '#0F1115' : '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Axis annotations
    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.font = '9.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`y(t)=${current.y.toFixed(2)}`, pL + 6, pT + 14);
    ctx.textAlign = 'right';
    ctx.fillText(`t=${simTime.toFixed(1)}s`, pR - 6, pT + 14);

    ctx.textAlign = 'center';
    ctx.fillText(`Step Response · K=${gainK.toFixed(2)}`, pL + pW / 2, height - 14);
  }, [simData, simTime, stabilityStatus, gainK, resizeTick, isDark]);

  return (
    <div
      className={`relative w-full ${
        fullHeight ? 'h-full min-h-[340px]' : 'h-[310px]'
      } rounded-2xl bg-white dark:bg-[#121216] border border-[#E5E5EA] dark:border-[#26262C] p-3.5 sm:p-4 overflow-hidden flex flex-col gap-2.5 transition-colors`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            Physical Plant Simulation &amp; Live Step Response
          </h3>
          <p className="text-[11px] font-mono text-[#6E6E73] dark:text-[#9CA3AF] truncate">
            Real-time ODE hardware response for active polynomial / gain K
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border flex items-center gap-1 transition-colors cursor-pointer ${
              isPlaying
                ? 'bg-[#007AFF] text-white border-[#007AFF]'
                : 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#1D1D1F] dark:text-[#F5F5F7] border-[#E5E5EA] dark:border-[#26262C]'
            }`}
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'Pause' : 'Run'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSimTime(0);
              setIsPlaying(true);
            }}
            title="Restart transient"
            aria-label="Restart physical simulation"
            className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#18181D] hover:bg-[#007AFF] hover:text-white text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title="Expand simulation"
              aria-label="Expand simulation"
              className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#18181D] hover:bg-[#007AFF] hover:text-white text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="relative w-full flex-1 min-h-0 bg-white dark:bg-[#0F1115] rounded-xl overflow-hidden border border-[#E5E5EA] dark:border-[#26262C] transition-colors">
        <canvas ref={canvasRef} className="w-full h-full block bg-white dark:bg-[#0F1115]" />
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  LtiMetrics,
  LtiParameters,
  resolveLtiCoefficients,
} from './LtiTimeDomainCanvas';

interface LtiRealLifeCanvasProps {
  params: LtiParameters;
  cursorTime: number;
  responseData: { points: { t: number; y: number; r?: number }[]; metrics: LtiMetrics };
  durationSec?: number;
  showMilestones?: boolean;
  settlingTolerance?: 0.02 | 0.05;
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

function drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r = 3) {
  ctx.fillStyle = '#E5E5EA';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6E6E73';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.5, y);
  ctx.lineTo(x + r * 0.5, y);
  ctx.stroke();
}

function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry = 4,
  alpha = 0.13,
  isDark = false
) {
  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
  const shadowColor = isDark ? `rgba(0, 0, 0, ${Math.min(0.45, alpha * 2.4)})` : `rgba(29, 29, 31, ${alpha})`;
  const shadowEdge = isDark ? 'rgba(0, 0, 0, 0)' : 'rgba(29, 29, 31, 0)';
  grad.addColorStop(0, shadowColor);
  grad.addColorStop(1, shadowEdge);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTelemetryBadge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  isDark = false
) {
  ctx.save();
  ctx.font = '600 10.5px ui-monospace, SFMono-Regular, monospace';
  const textW = ctx.measureText(text).width;
  const maxBadgeW = Math.max(120, width - 24);
  const badgeW = Math.min(maxBadgeW, textW + 24);
  const badgeH = 22;
  const badgeX = (width - badgeW) / 2;
  const badgeY = height - 30;

  ctx.fillStyle = isDark ? '#181A22' : '#F6F6F8';
  drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 6);
  ctx.fill();
  ctx.strokeStyle = isDark ? '#2A2E39' : '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
  ctx.textAlign = 'center';
  ctx.fillText(text, width / 2, badgeY + 14.5, badgeW - 16);
  ctx.restore();
}

function sampleAtTime(
  points: { t: number; y: number; r?: number }[],
  tQuery: number
): { t: number; y: number; r: number } {
  if (points.length === 0) return { t: 0, y: 0, r: 0 };
  if (tQuery <= points[0].t) {
    return { t: points[0].t, y: points[0].y, r: points[0].r ?? 0 };
  }
  const last = points[points.length - 1];
  if (tQuery >= last.t) {
    return { t: last.t, y: last.y, r: last.r ?? 0 };
  }
  for (let i = 1; i < points.length; i++) {
    const p1 = points[i];
    if (p1.t >= tQuery) {
      const p0 = points[i - 1];
      const dt = Math.max(1e-6, p1.t - p0.t);
      const frac = (tQuery - p0.t) / dt;
      return {
        t: tQuery,
        y: p0.y + (p1.y - p0.y) * frac,
        r: (p0.r ?? 0) + ((p1.r ?? 0) - (p0.r ?? 0)) * frac,
      };
    }
  }
  return { t: last.t, y: last.y, r: last.r ?? 0 };
}

export const LtiRealLifeCanvas: React.FC<LtiRealLifeCanvasProps> = ({
  params,
  cursorTime,
  responseData,
  durationSec = 10,
  showMilestones = true,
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

    // Faint uniform engineering grid
    ctx.strokeStyle = isDark ? '#1E222D' : '#E2E8F0';
    ctx.lineWidth = 0.7;
    for (let gx = 28; gx < width; gx += 36) {
      ctx.beginPath();
      ctx.moveTo(gx, 36);
      ctx.lineTo(gx, height - 34);
      ctx.stroke();
    }
    for (let gy = 48; gy < height - 30; gy += 36) {
      ctx.beginPath();
      ctx.moveTo(16, gy);
      ctx.lineTo(width - 16, gy);
      ctx.stroke();
    }

    const { points, metrics } = responseData;
    const { gain, amplitude } = resolveLtiCoefficients(params);
    const maxTime = Math.max(2, durationSec);
    const probeT = cursorTime % maxTime;
    const current = sampleAtTime(points, probeT);
    const active = probeT > 0.03;

    // Top-Right Status Badge
    const badgeText = active
      ? `ACTIVE · t=${probeT.toFixed(2)}s`
      : `STANDBY · t=0.00s`;
    ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
    const textW = ctx.measureText(badgeText).width;
    const badgeW = textW + 24;
    const badgeH = 20;
    const rightMargin = onExpand ? 44 : 16;
    const badgeX = width - rightMargin - badgeW;
    const badgeY = 8;

    ctx.fillStyle = active ? '#007AFF' : isDark ? '#27272A' : '#1D1D1F';
    drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 6);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(badgeX + 9, badgeY + badgeH / 2, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(badgeText, badgeX + 16, badgeY + 13.5);

    // Top-Left Title
    ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
    ctx.font = 'bold 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    const headerTitle =
      params.order === 1
        ? 'Physical Model: First-Order Fluid Tank'
        : params.order === 2
        ? 'Physical Model: Torsional Servo-Dial'
        : 'Physical Model: 3rd-Order MagLev Rig';
    ctx.fillText(headerTitle, 18, 22, Math.max(120, badgeX - 28));

    const stageTop = 44;
    const stageBottom = height - 42;
    const stageH = stageBottom - stageTop;
    const centerY = stageTop + stageH * 0.5;

    // =========================================================================
    // 1. FIRST-ORDER SYSTEM: Calibrated Fluid Tank with Inlet Valve & Drain
    // =========================================================================
    if (params.order === 1) {
      const T = Math.max(0.05, metrics.effectiveTau);
      const stepTarget = gain * amplitude;
      const maxObserved = points.reduce((m, p) => Math.max(m, Math.abs(p.y)), 0);
      const maxScale = Math.max(
        1.2,
        params.inputType === 'step' ? Math.abs(stepTarget) * 1.22 : maxObserved * 1.15
      );

      const tankW = Math.min(156, width * 0.36);
      const tankH = Math.min(176, stageH * 0.64);
      const tankX = Math.max(78, width * 0.43 - tankW * 0.5);
      const tankY = centerY - tankH * 0.42;
      const tankBottom = tankY + tankH;

      // Ground contact shadow
      drawContactShadow(ctx, tankX + tankW / 2, tankBottom + 14, tankW * 0.68, 5, 0.14, isDark);

      // Left Inlet Pipe + Valve Assembly
      const pipeY = tankY - 24;
      const inletX = tankX + 30;
      const valveOpen =
        params.inputType === 'impulse'
          ? probeT < 0.25
          : current.r > 0.01;

      const hardwareEdge = isDark ? '#52525B' : '#1D1D1F';

      // Pipe body from left edge to elbow above tank
      const pipeGrad = ctx.createLinearGradient(0, pipeY - 7, 0, pipeY + 7);
      pipeGrad.addColorStop(0, isDark ? '#52525B' : '#E5E5EA');
      pipeGrad.addColorStop(0.5, isDark ? '#A1A1AA' : '#FFFFFF');
      pipeGrad.addColorStop(1, isDark ? '#3F3F46' : '#AEAEB2');
      ctx.fillStyle = pipeGrad;
      ctx.strokeStyle = hardwareEdge;
      ctx.lineWidth = 1.5;

      const pipeStartX = Math.max(22, tankX - 88);
      drawRoundedRectPath(ctx, pipeStartX, pipeY - 7, inletX - pipeStartX + 7, 14, 3);
      ctx.fill();
      ctx.stroke();

      // Downward spout into tank
      ctx.fillStyle = isDark ? '#71717A' : '#D1D1D6';
      drawRoundedRectPath(ctx, inletX - 7, pipeY + 5, 14, 18, 2);
      ctx.fill();
      ctx.stroke();

      // Proportional Control Valve on Inlet Pipe
      const valveX = pipeStartX + (inletX - pipeStartX) * 0.48;
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      ctx.strokeStyle = hardwareEdge;
      ctx.lineWidth = 1.2;
      drawRoundedRectPath(ctx, valveX - 11, pipeY - 11, 22, 22, 5);
      ctx.fill();
      if (isDark) ctx.stroke();
      // Valve indicator bar (horizontal = open, vertical = closed)
      ctx.save();
      ctx.translate(valveX, pipeY);
      ctx.rotate(valveOpen ? 0 : Math.PI / 2);
      ctx.fillStyle = valveOpen ? '#007AFF' : '#8E8E93';
      drawRoundedRectPath(ctx, -14, -3, 28, 6, 3);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        params.inputType === 'step'
          ? `INLET r=${amplitude.toFixed(1)}`
          : `INLET r(t)=${current.r.toFixed(1)}`,
        valveX,
        pipeY - 17
      );

      // Tank Pedestal Base
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      ctx.strokeStyle = hardwareEdge;
      ctx.lineWidth = 1.2;
      drawRoundedRectPath(ctx, tankX - 10, tankBottom, tankW + 20, 14, 5);
      ctx.fill();
      if (isDark) ctx.stroke();
      drawHexBolt(ctx, tankX - 1, tankBottom + 7, 2.5);
      drawHexBolt(ctx, tankX + tankW + 1, tankBottom + 7, 2.5);

      // Glass Tank Interior
      ctx.fillStyle = isDark ? '#151922' : '#F8FAFC';
      drawRoundedRectPath(ctx, tankX, tankY, tankW, tankH, 6);
      ctx.fill();

      // Fluid Fill inside Tank
      const fillRatio = Math.max(0, Math.min(1, current.y / maxScale));
      const fluidH = fillRatio * (tankH - 8);
      const fluidTop = tankBottom - fluidH;

      // Pouring Inlet Water Jet from spout down to fluid surface
      if (valveOpen && current.r > 0.01) {
        const jetW = Math.min(8, Math.max(2.5, (Math.abs(current.r) / Math.max(1, amplitude)) * 5.5));
        ctx.fillStyle = 'rgba(0, 122, 255, 0.72)';
        ctx.fillRect(inletX - jetW / 2, pipeY + 23, jetW, Math.max(6, fluidTop - (pipeY + 23)));
      }

      if (fluidH > 1) {
        ctx.save();
        drawRoundedRectPath(ctx, tankX + 2, tankY + 2, tankW - 4, tankH - 4, 4);
        ctx.clip();

        const waterGrad = ctx.createLinearGradient(0, fluidTop, 0, tankBottom);
        waterGrad.addColorStop(0, 'rgba(0, 122, 255, 0.85)');
        waterGrad.addColorStop(1, 'rgba(0, 88, 204, 0.96)');
        ctx.fillStyle = waterGrad;

        ctx.beginPath();
        ctx.moveTo(tankX, tankBottom);
        ctx.lineTo(tankX, fluidTop);
        // Gentle live surface ripple
        const waveAmp = valveOpen ? 1.8 : 0.6;
        for (let wx = 0; wx <= tankW; wx += 8) {
          const wy =
            fluidTop +
            Math.sin((wx / tankW) * Math.PI * 3 + probeT * 8) * waveAmp;
          ctx.lineTo(tankX + wx, wy);
        }
        ctx.lineTo(tankX + tankW, tankBottom);
        ctx.closePath();
        ctx.fill();

        // Crisp bright meniscus highlight line
        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let wx = 4; wx <= tankW - 4; wx += 8) {
          const wy =
            fluidTop +
            Math.sin((wx / tankW) * Math.PI * 3 + probeT * 8) * waveAmp +
            1.5;
          if (wx === 4) ctx.moveTo(tankX + wx, wy);
          else ctx.lineTo(tankX + wx, wy);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      // Tank Outer Machined Frame
      ctx.strokeStyle = isDark ? '#71717A' : '#1D1D1F';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, tankX, tankY, tankW, tankH, 6);
      ctx.stroke();

      // Top Rim Cap (open center for spout)
      ctx.fillStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.fillRect(tankX - 5, tankY - 3, 22, 6);
      ctx.fillRect(tankX + 46, tankY - 3, tankW - 41, 6);

      // Right Bottom Drain Pipe + Proportional Outflow Stream
      const drainY = tankBottom - 16;
      const drainStartX = tankX + tankW;
      const drainLen = 40;
      ctx.fillStyle = isDark ? '#71717A' : '#D1D1D6';
      ctx.strokeStyle = hardwareEdge;
      ctx.lineWidth = 1.4;
      drawRoundedRectPath(ctx, drainStartX, drainY - 5, drainLen, 10, 2);
      ctx.fill();
      ctx.stroke();

      if (fillRatio > 0.02) {
        const outW = Math.min(7, Math.max(1.5, fillRatio * 6));
        ctx.fillStyle = 'rgba(0, 122, 255, 0.72)';
        ctx.beginPath();
        ctx.moveTo(drainStartX + drainLen - 2, drainY - outW / 2);
        ctx.quadraticCurveTo(
          drainStartX + drainLen + 14,
          drainY,
          drainStartX + drainLen + 16,
          tankBottom + 14
        );
        ctx.lineTo(drainStartX + drainLen + 16 - outW, tankBottom + 14);
        ctx.quadraticCurveTo(
          drainStartX + drainLen + 10 - outW,
          drainY + 3,
          drainStartX + drainLen - 2,
          drainY + outW / 2
        );
        ctx.closePath();
        ctx.fill();
      }

      // Calibrated Level Scale & First-Order Milestones (Target K·A, 63.2% at t=T, 99.3% at 5T)
      const scaleX = tankX + tankW + 18;
      ctx.strokeStyle = isDark ? '#475569' : '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(scaleX, tankY + 4);
      ctx.lineTo(scaleX, tankBottom);
      ctx.stroke();

      if (params.inputType === 'step' && stepTarget > 0) {
        const targetY = tankBottom - (stepTarget / maxScale) * (tankH - 8);
        const tau632Y = tankBottom - ((stepTarget * 0.632) / maxScale) * (tankH - 8);

        // 100% Target (DC Gain K·A) dashed reference across tank
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tankX + 3, targetY);
        ctx.lineTo(scaleX + 6, targetY);
        ctx.stroke();
        ctx.restore();

        const labelMaxW = Math.max(60, width - (scaleX + 16));
        ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`100% Target (${stepTarget.toFixed(1)})`, scaleX + 10, targetY + 3, labelMaxW);

        // 63.2% Time Constant T marker
        if (showMilestones) {
          const reachedT = probeT >= T;
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = reachedT ? '#007AFF' : isDark ? '#9CA3AF' : '#6E6E73';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(tankX + 3, tau632Y);
          ctx.lineTo(scaleX + 6, tau632Y);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = reachedT ? '#007AFF' : isDark ? '#9CA3AF' : '#6E6E73';
          ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`63.2% (t=T=${T.toFixed(2)}s)`, scaleX + 10, tau632Y + 3, labelMaxW);

          // Settling note 5T
          const reached5T = probeT >= 5 * T;
          ctx.fillStyle = reached5T ? '#007AFF' : isDark ? '#9CA3AF' : '#8E8E93';
          ctx.font = '9px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText(`~99.3% at 5T=${(5 * T).toFixed(2)}s`, scaleX + 10, targetY + 16, labelMaxW);
        }
      }

      // Live Meniscus Pointer Triangle
      ctx.fillStyle = '#007AFF';
      ctx.beginPath();
      ctx.moveTo(scaleX - 2, fluidTop);
      ctx.lineTo(scaleX - 9, fluidTop - 4.5);
      ctx.lineTo(scaleX - 9, fluidTop + 4.5);
      ctx.closePath();
      ctx.fill();

      drawTelemetryBadge(
        ctx,
        width,
        height,
        params.inputType === 'step'
          ? `Level h(t) = ${current.y.toFixed(2)}  ·  DC Gain K = ${gain.toFixed(1)}  ·  T = ${T.toFixed(2)}s`
          : `Level h(t) = ${current.y.toFixed(2)}  ·  Input r(t) = ${current.r.toFixed(2)}  ·  T = ${T.toFixed(2)}s`,
        isDark
      );
    }

    // =========================================================================
    // 2. SECOND-ORDER SYSTEM: Precision Torsional Servo-Dial Positioner
    // =========================================================================
    else if (params.order === 2) {
      const wn = Math.max(0.5, metrics.effectiveWn);
      const zeta = Math.max(0, metrics.effectiveZeta);
      const stepTarget = gain * amplitude;

      let minVal = 0;
      let maxVal = Math.max(1.2, Math.abs(stepTarget) * 1.45);
      for (const p of points) {
        if (p.y < minVal) minVal = p.y;
        if (p.y > maxVal) maxVal = p.y;
      }
      const span = Math.max(1.2, maxVal - minVal);
      const domMin = minVal - span * 0.08;
      const domMax = maxVal + span * 0.14;

      const arcStart = Math.PI * 0.88;
      const arcEnd = Math.PI * 2.12;
      const arcSpan = arcEnd - arcStart;
      const mapAngle = (val: number) => {
        const norm = (val - domMin) / Math.max(0.01, domMax - domMin);
        return arcStart + Math.max(-0.04, Math.min(1.04, norm)) * arcSpan;
      };

      const dialR = Math.min(126, width * 0.34, stageH * 0.56);
      const cx = width * 0.5;
      const cy = centerY + dialR * 0.28;

      // Regime Pill near top-left under header
      const regimeLabel =
        metrics.dampingRegime === 'undamped'
          ? 'Undamped (ζ = 0)'
          : metrics.dampingRegime === 'underdamped'
          ? 'Underdamped (0 < ζ < 1)'
          : metrics.dampingRegime === 'critically-damped'
          ? 'Critically Damped (ζ = 1)'
          : metrics.dampingRegime === 'overdamped'
          ? 'Overdamped (ζ > 1)'
          : 'Unstable';

      ctx.save();
      ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
      const rW = ctx.measureText(regimeLabel).width + 18;
      ctx.fillStyle = isDark ? '#181A22' : '#F6F6F8';
      drawRoundedRectPath(ctx, 18, stageTop + 2, rW, 20, 6);
      ctx.fill();
      ctx.strokeStyle = isDark ? '#2A2E39' : '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle =
        metrics.dampingRegime === 'underdamped' || metrics.dampingRegime === 'undamped'
          ? '#007AFF'
          : isDark
          ? '#F3F4F6'
          : '#1D1D1F';
      ctx.textAlign = 'left';
      ctx.fillText(regimeLabel, 27, stageTop + 15.5);
      ctx.restore();

      // Ground Pedestal & Contact Shadow
      drawContactShadow(ctx, cx, cy + 44, dialR * 0.72, 5, 0.14, isDark);
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.2;
      drawRoundedRectPath(ctx, cx - dialR * 0.55, cy + 28, dialR * 1.1, 14, 5);
      ctx.fill();
      if (isDark) ctx.stroke();
      drawHexBolt(ctx, cx - dialR * 0.44, cy + 35, 2.3);
      drawHexBolt(ctx, cx + dialR * 0.44, cy + 35, 2.3);

      // Outer Machined Bezel Arc & Crisp Instrument Face
      ctx.fillStyle = isDark ? '#161922' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, dialR, arcStart - 0.08, arcEnd + 0.08);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, dialR, arcStart - 0.06, arcEnd + 0.06);
      ctx.stroke();

      // Inner subtle track ring
      ctx.strokeStyle = isDark ? '#2A2E39' : '#E2E8F0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, dialR - 18, arcStart, arcEnd);
      ctx.stroke();

      // Fine Graduations along Arc
      for (let i = 0; i <= 20; i++) {
        const a = arcStart + (i / 20) * arcSpan;
        const isMajor = i % 5 === 0;
        const rIn = dialR - (isMajor ? 14 : 9);
        const rOut = dialR - 2;
        ctx.strokeStyle = isMajor ? (isDark ? '#F3F4F6' : '#1D1D1F') : isDark ? '#475569' : '#94A3B8';
        ctx.lineWidth = isMajor ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.stroke();
      }

      // Zero Equilibrium Tick
      const zeroAng = mapAngle(0);
      ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(zeroAng) * (dialR - 18), cy + Math.sin(zeroAng) * (dialR - 18));
      ctx.lineTo(cx + Math.cos(zeroAng) * (dialR + 4), cy + Math.sin(zeroAng) * (dialR + 4));
      ctx.stroke();
      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('0', cx + Math.cos(zeroAng) * (dialR + 12), cy + Math.sin(zeroAng) * (dialR + 12) + 3);

      if (params.inputType === 'step' && stepTarget > 0) {
        const targetAng = mapAngle(stepTarget);
        const tolLowAng = mapAngle(stepTarget * (1 - settlingTolerance));
        const tolHighAng = mapAngle(stepTarget * (1 + settlingTolerance));

        // ±2% or ±5% Settling Sector Band
        if (showMilestones && tolHighAng - tolLowAng > 0.01) {
          ctx.fillStyle = 'rgba(0, 122, 255, 0.14)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, dialR - 2, tolLowAng, tolHighAng);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(0, 122, 255, 0.45)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(cx, cy, dialR - 6, tolLowAng, tolHighAng);
          ctx.stroke();
        }

        // Target Dashed Radial Guide & Outer Label
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(targetAng) * 28, cy + Math.sin(targetAng) * 28);
        ctx.lineTo(cx + Math.cos(targetAng) * (dialR + 5), cy + Math.sin(targetAng) * (dialR + 5));
        ctx.stroke();
        ctx.restore();

        const txPos = cx + Math.cos(targetAng) * (dialR + 15);
        const tyPos = cy + Math.sin(targetAng) * (dialR + 15);
        ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = Math.cos(targetAng) >= 0 ? 'left' : 'right';
        ctx.fillText(`Target (${stepTarget.toFixed(1)})`, txPos, tyPos);

        // 50% (td) Arc Tick
        if (showMilestones) {
          const halfAng = mapAngle(stepTarget * 0.5);
          ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(halfAng) * (dialR - 17), cy + Math.sin(halfAng) * (dialR - 17));
          ctx.lineTo(cx + Math.cos(halfAng) * (dialR + 3), cy + Math.sin(halfAng) * (dialR + 3));
          ctx.stroke();

          ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
          ctx.font = '8.5px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = Math.cos(halfAng) >= 0 ? 'left' : 'right';
          ctx.fillText(
            '50%(td)',
            cx + Math.cos(halfAng) * (dialR + 10),
            cy + Math.sin(halfAng) * (dialR + 10)
          );
        }

        // Peak Overshoot Mp Flag on Outer Rim
        if (
          showMilestones &&
          metrics.overshootPercent > 0.2 &&
          metrics.peakValue !== null &&
          metrics.peakTime !== null
        ) {
          const peakAng = mapAngle(metrics.peakValue);
          const reachedPeak = probeT >= metrics.peakTime;
          ctx.strokeStyle = reachedPeak ? '#007AFF' : isDark ? '#475569' : '#94A3B8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(peakAng) * (dialR - 16), cy + Math.sin(peakAng) * (dialR - 16));
          ctx.lineTo(cx + Math.cos(peakAng) * (dialR + 7), cy + Math.sin(peakAng) * (dialR + 7));
          ctx.stroke();

          ctx.fillStyle = reachedPeak ? '#007AFF' : isDark ? '#9CA3AF' : '#6E6E73';
          ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = Math.cos(peakAng) >= 0 ? 'left' : 'right';
          ctx.fillText(
            `Mp +${metrics.overshootPercent.toFixed(0)}%`,
            cx + Math.cos(peakAng) * (dialR + 13),
            cy + Math.sin(peakAng) * (dialR + 13) + 10
          );
        }
      } else {
        // Non-step reference tracking marker r(t)
        const refAng = mapAngle(current.r);
        ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(refAng) * (dialR - 14), cy + Math.sin(refAng) * (dialR - 14));
        ctx.lineTo(cx + Math.cos(refAng) * (dialR + 4), cy + Math.sin(refAng) * (dialR + 4));
        ctx.stroke();
      }

      // Live Swept Arc Trail from 0 to current pointer angle
      const pointerAng = mapAngle(current.y);
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.28)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      if (pointerAng >= zeroAng) {
        ctx.arc(cx, cy, dialR - 12, zeroAng, pointerAng);
      } else {
        ctx.arc(cx, cy, dialR - 12, pointerAng, zeroAng);
      }
      ctx.stroke();

      // Eddy-Current / Torsional Damper Ring around Rotor Hub (scales with ζ)
      const damperRingR = 30;
      if (zeta <= 0.02) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = isDark ? '#475569' : '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, damperRingR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(0, 122, 255, ${Math.min(0.28, 0.06 + zeta * 0.12)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, damperRingR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Sleek Tapered Servo Pointer Needle
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(pointerAng);
      ctx.fillStyle = '#007AFF';
      ctx.beginPath();
      ctx.moveTo(-18, -3.5);
      ctx.lineTo(dialR - 12, -1.2);
      ctx.lineTo(dialR - 4, 0);
      ctx.lineTo(dialR - 12, 1.2);
      ctx.lineTo(-18, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isDark ? '#0F1115' : '#1D1D1F';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();

      // Machined Center Servo Rotor Hub
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      if (isDark) {
        ctx.strokeStyle = '#52525B';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.fillStyle = '#E5E5EA';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      // Stiffness & Damping micro readout inside dial
      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`ωn=${wn.toFixed(1)} · ζ=${zeta.toFixed(2)}`, cx, cy - 40);

      drawTelemetryBadge(
        ctx,
        width,
        height,
        `θ(t) = ${current.y.toFixed(2)}  ·  ζ = ${zeta.toFixed(2)}  ·  ωₙ = ${wn.toFixed(1)} rad/s  ·  %Mp = ${metrics.overshootPercent.toFixed(1)}%`,
        isDark
      );
    }

    // =========================================================================
    // 3. THIRD-ORDER SYSTEM: C-Frame Electromagnetic Levitation Rig
    //    Stage-1 RL Coil Current Lag (T) + Stage-2 Vertical Sphere Dynamics (ωn, ζ)
    // =========================================================================
    else {
      const wn = Math.max(0.5, metrics.effectiveWn);
      const zeta = Math.max(0, metrics.effectiveZeta);
      const T = Math.max(0.05, metrics.effectiveTau);
      const stepTarget = gain * amplitude;
      const isUnboundedInput =
        params.inputType === 'ramp' || params.inputType === 'parabolic';

      let minVal = 0;
      let maxVal = Math.max(1.2, Math.abs(stepTarget) * 1.38);

      if (isUnboundedInput) {
        // Track visible window up to current time so unbounded signals remain dynamic and readable
        const windowLimitT = Math.max(2.5, probeT * 1.15);
        maxVal = Math.max(2.0, Math.abs(current.y) * 1.3, Math.abs(current.r) * 1.3);
        for (const p of points) {
          if (p.t > windowLimitT) break;
          if (p.y < minVal) minVal = p.y;
          if (p.y > maxVal) maxVal = p.y;
          if ((p.r ?? 0) > maxVal) maxVal = (p.r ?? 0) * 1.15;
        }
      } else {
        for (const p of points) {
          if (p.y < minVal) minVal = p.y;
          if (p.y > maxVal) maxVal = p.y;
        }
      }

      const span = Math.max(1.2, maxVal - minVal);
      const domMin = minVal - span * 0.05;
      const domMax = maxVal + span * 0.14;

      // Stage 1: First-Order RL Coil Current (0..1 normalized)
      const coilCurrent =
        params.inputType === 'impulse'
          ? Math.exp(-probeT / T)
          : params.inputType === 'step'
          ? 1 - Math.exp(-probeT / T)
          : Math.min(
              1,
              Math.max(
                0,
                (Math.abs(current.r) / Math.max(0.5, amplitude)) * (1 - Math.exp(-probeT / T))
              )
            );

      // Regime Pill at top-left
      const regimeLabel =
        metrics.dampingRegime === 'undamped'
          ? 'Undamped (ζ = 0)'
          : metrics.dampingRegime === 'underdamped'
          ? 'Underdamped (0 < ζ < 1)'
          : metrics.dampingRegime === 'critically-damped'
          ? 'Critically Damped (ζ = 1)'
          : metrics.dampingRegime === 'overdamped'
          ? 'Overdamped (ζ > 1)'
          : 'Unstable';

      ctx.save();
      ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
      const rW = ctx.measureText(regimeLabel).width + 18;
      ctx.fillStyle = isDark ? '#181A22' : '#F6F6F8';
      drawRoundedRectPath(ctx, 18, stageTop + 2, rW, 20, 6);
      ctx.fill();
      ctx.strokeStyle = isDark ? '#2A2E39' : '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle =
        metrics.dampingRegime === 'underdamped' || metrics.dampingRegime === 'undamped'
          ? '#007AFF'
          : isDark
          ? '#F3F4F6'
          : '#1D1D1F';
      ctx.textAlign = 'left';
      ctx.fillText(regimeLabel, 27, stageTop + 15.5);
      ctx.restore();

      // Geometry of Unified C-Frame MagLev Rig
      const frameLeft = Math.max(24, width * 0.14);
      const magX = width * 0.47;
      const baseTop = stageBottom - 16;
      const armTop = stageTop + 30;
      const coilBottom = armTop + 42;
      const airGapTop = coilBottom + 16;
      const airGapBottom = baseTop - 20;
      const airGapH = Math.max(96, airGapBottom - airGapTop);
      const frameEdge = isDark ? '#52525B' : '#1D1D1F';

      const mapY = (val: number) => {
        const norm = (val - domMin) / Math.max(0.01, domMax - domMin);
        return airGapBottom - Math.max(0, Math.min(1.03, norm)) * airGapH;
      };

      // Ground contact shadow
      drawContactShadow(ctx, magX - 18, baseTop + 13, Math.min(150, width * 0.34), 4.5, 0.14, isDark);

      // Base Platen
      const baseLeft = frameLeft - 10;
      const baseW = Math.max(180, magX + 86 - baseLeft);
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      ctx.strokeStyle = frameEdge;
      ctx.lineWidth = 1.2;
      drawRoundedRectPath(ctx, baseLeft, baseTop, baseW, 12, 5);
      ctx.fill();
      if (isDark) ctx.stroke();
      drawHexBolt(ctx, baseLeft + 12, baseTop + 6, 2.3);
      drawHexBolt(ctx, baseLeft + baseW - 12, baseTop + 6, 2.3);

      // Left Vertical Structural Column + Top Cantilever Bridge
      const colW = 14;
      const colGrad = ctx.createLinearGradient(frameLeft, 0, frameLeft + colW, 0);
      colGrad.addColorStop(0, isDark ? '#27272A' : '#1D1D1F');
      colGrad.addColorStop(0.55, isDark ? '#3F3F46' : '#3A3A3C');
      colGrad.addColorStop(1, isDark ? '#27272A' : '#1D1D1F');
      ctx.fillStyle = colGrad;
      ctx.strokeStyle = frameEdge;
      ctx.lineWidth = 1.2;
      drawRoundedRectPath(ctx, frameLeft, armTop, colW, baseTop - armTop + 2, 4);
      ctx.fill();
      if (isDark) ctx.stroke();

      // Top Cantilever Beam extending from column to electromagnet
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      drawRoundedRectPath(ctx, frameLeft, armTop, magX - frameLeft + 38, 12, 4);
      ctx.fill();
      if (isDark) ctx.stroke();
      drawHexBolt(ctx, frameLeft + 7, armTop + 6, 2.2);

      // Integrated Stage-1 Coil Excitation Gauge on Left Column
      const gaugeX = frameLeft + colW + 12;
      const gaugeY = armTop + 34;
      const gaugeW = 12;
      const gaugeH = Math.max(76, airGapH * 0.62);

      ctx.fillStyle = isDark ? '#151922' : '#F8FAFC';
      ctx.strokeStyle = frameEdge;
      ctx.lineWidth = 1.4;
      drawRoundedRectPath(ctx, gaugeX, gaugeY, gaugeW, gaugeH, 4);
      ctx.fill();
      ctx.stroke();

      const currFillH = Math.max(0, Math.min(1, coilCurrent)) * (gaugeH - 4);
      if (currFillH > 1) {
        ctx.fillStyle = '#007AFF';
        drawRoundedRectPath(
          ctx,
          gaugeX + 2,
          gaugeY + gaugeH - 2 - currFillH,
          gaugeW - 4,
          currFillH,
          2.5
        );
        ctx.fill();
      }
      // Wire bus connecting gauge up into the electromagnet bridge
      ctx.strokeStyle = '#007AFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gaugeX + gaugeW / 2, gaugeY);
      ctx.lineTo(gaugeX + gaugeW / 2, armTop + 12);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.font = 'bold 8.5px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('COIL I(t)', gaugeX + gaugeW / 2 + 10, gaugeY + gaugeH + 12);
      ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
      ctx.fillText(`T=${T.toFixed(2)}s`, gaugeX + gaugeW / 2 + 10, gaugeY + gaugeH + 22);

      // Overhead Electromagnet Solenoid Yoke & Windings
      const coilW = 68;
      const coilH = 30;
      const coilX = magX - coilW / 2;
      const coilY = armTop + 11;

      // Winding Bobbin
      ctx.fillStyle = isDark ? '#151922' : '#F8FAFC';
      ctx.strokeStyle = frameEdge;
      ctx.lineWidth = 1.8;
      drawRoundedRectPath(ctx, coilX, coilY, coilW, coilH, 6);
      ctx.fill();
      ctx.stroke();

      // Energized Windings (6 #007AFF coil wraps whose intensity reflects coilCurrent)
      const coilAlpha = 0.22 + Math.min(1, coilCurrent) * 0.78;
      for (let i = 0; i < 6; i++) {
        const wx = coilX + 8 + i * 9;
        ctx.fillStyle = `rgba(0, 122, 255, ${coilAlpha})`;
        drawRoundedRectPath(ctx, wx, coilY + 4, 5.5, coilH - 8, 2.5);
        ctx.fill();
      }

      // Iron Core Pole Shoe
      ctx.fillStyle = isDark ? '#3F3F46' : '#1D1D1F';
      drawRoundedRectPath(ctx, magX - 16, coilY + coilH, 32, 7, 3);
      ctx.fill();

      // Rest Pedestal Pad below the sphere at bottom Datum
      const zeroY = mapY(0);
      ctx.fillStyle = isDark ? '#27272A' : '#E2E8F0';
      ctx.strokeStyle = isDark ? '#52525B' : '#6E6E73';
      ctx.lineWidth = 1.2;
      drawRoundedRectPath(ctx, magX - 24, baseTop - 5, 48, 5, 2.5);
      ctx.fill();
      ctx.stroke();

      // Subtle Optical Axis Hairline
      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = isDark ? '#334155' : '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(magX, coilBottom + 5);
      ctx.lineTo(magX, baseTop - 6);
      ctx.stroke();
      ctx.restore();

      // Calibrated Vertical Optical Scale on Right
      const scaleX = magX + 64;
      const labelMaxW = Math.max(60, width - (scaleX + 16));
      ctx.strokeStyle = isDark ? '#475569' : '#94A3B8';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(scaleX, airGapTop);
      ctx.lineTo(scaleX, airGapBottom + 6);
      ctx.stroke();

      // Zero Datum Tick
      ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
      ctx.beginPath();
      ctx.moveTo(scaleX - 4, zeroY);
      ctx.lineTo(scaleX + 4, zeroY);
      ctx.stroke();
      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.font = '9px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('0', scaleX + 8, zeroY + 3);

      if (params.inputType === 'step' && stepTarget > 0) {
        const targetY = mapY(stepTarget);
        const tolHighY = mapY(stepTarget * (1 + settlingTolerance));
        const tolLowY = mapY(stepTarget * (1 - settlingTolerance));

        // ±2% / ±5% Settling Band
        if (showMilestones && tolLowY - tolHighY >= 2) {
          ctx.fillStyle = 'rgba(0, 122, 255, 0.13)';
          ctx.fillRect(magX - 44, tolHighY, 88, Math.max(4, tolLowY - tolHighY));
          ctx.fillStyle = 'rgba(0, 122, 255, 0.30)';
          ctx.fillRect(scaleX - 4, tolHighY, 8, Math.max(4, tolLowY - tolHighY));
        }

        // Target Dashed Line & Label
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(magX - 46, targetY);
        ctx.lineTo(scaleX + 4, targetY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`Target (${stepTarget.toFixed(1)})`, scaleX + 8, targetY + 3, labelMaxW);

        // 50% (td) Milestone Tick
        if (showMilestones) {
          const halfY = mapY(stepTarget * 0.5);
          ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
          ctx.beginPath();
          ctx.moveTo(scaleX - 4, halfY);
          ctx.lineTo(scaleX + 4, halfY);
          ctx.stroke();
          ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
          ctx.font = '8.5px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText('50%(td)', scaleX + 8, halfY + 3, labelMaxW);
        }

        // Peak Overshoot Mp Marker
        if (
          showMilestones &&
          metrics.overshootPercent > 0.2 &&
          metrics.peakValue !== null &&
          metrics.peakTime !== null
        ) {
          const peakY = mapY(metrics.peakValue);
          const reachedPeak = probeT >= metrics.peakTime;
          ctx.strokeStyle = reachedPeak ? '#007AFF' : isDark ? '#475569' : '#94A3B8';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(scaleX - 5, peakY);
          ctx.lineTo(scaleX + 5, peakY);
          ctx.stroke();

          ctx.fillStyle = reachedPeak ? '#007AFF' : isDark ? '#9CA3AF' : '#6E6E73';
          ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText(
            `Mp +${metrics.overshootPercent.toFixed(0)}%`,
            scaleX + 8,
            peakY - 4,
            labelMaxW
          );
        }
      } else if (isUnboundedInput) {
        // Live Command Reference r(t) reticle for Ramp / Parabolic tracking
        const refY = Math.max(airGapTop, Math.min(airGapBottom, mapY(current.r)));
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(magX - 42, refY);
        ctx.lineTo(scaleX + 4, refY);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`r(t) ${current.r.toFixed(1)}`, scaleX + 8, refY + 3, labelMaxW);
      }

      // Levitated Precision Steel-Blue Sphere at height y(t)
      const sphereR = 17;
      const sphereY = Math.max(
        airGapTop + sphereR,
        Math.min(airGapBottom, mapY(current.y))
      );

      // Live Magnetic Flux Field Lines from Coil Pole Shoe to Sphere
      if (coilCurrent > 0.03) {
        const gapSpan = Math.max(12, sphereY - sphereR - (coilY + coilH + 6));
        for (let f = -1; f <= 1; f++) {
          const offset = f * 11;
          ctx.strokeStyle = `rgba(0, 122, 255, ${0.14 + coilCurrent * 0.34})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(magX + offset * 0.7, coilY + coilH + 7);
          ctx.quadraticCurveTo(
            magX + offset * 1.9,
            coilY + coilH + 7 + gapSpan * 0.5,
            magX + offset * 0.7,
            sphereY - sphereR - 2
          );
          ctx.stroke();
        }
      }

      // Subtle Eddy-Current Damping Halo around Sphere (scales with ζ)
      if (zeta <= 0.02) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(magX, sphereY, sphereR + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = `rgba(0, 122, 255, ${Math.min(0.45, 0.14 + zeta * 0.18)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(magX, sphereY, sphereR + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Sphere Radial Shading (#60A5FA -> #007AFF -> #0051B3)
      const sphGrad = ctx.createRadialGradient(
        magX - 5,
        sphereY - 6,
        2,
        magX,
        sphereY,
        sphereR
      );
      sphGrad.addColorStop(0, '#93C5FD');
      sphGrad.addColorStop(0.45, '#007AFF');
      sphGrad.addColorStop(1, '#004B9E');
      ctx.fillStyle = sphGrad;
      ctx.beginPath();
      ctx.arc(magX, sphereY, sphereR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Machined Equatorial Ring on Sphere
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(magX, sphereY, sphereR - 1, 4.5, 0, 0, Math.PI);
      ctx.stroke();

      // Optical Laser Height Beam from Sphere to Right Scale Pointer
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.38)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(magX + sphereR + 2, sphereY);
      ctx.lineTo(scaleX - 9, sphereY);
      ctx.stroke();

      ctx.fillStyle = '#007AFF';
      ctx.beginPath();
      ctx.moveTo(scaleX - 2, sphereY);
      ctx.lineTo(scaleX - 9, sphereY - 4.5);
      ctx.lineTo(scaleX - 9, sphereY + 4.5);
      ctx.closePath();
      ctx.fill();

      drawTelemetryBadge(
        ctx,
        width,
        height,
        `y(t) = ${current.y.toFixed(2)}  ·  T = ${T.toFixed(2)}s  ·  ζ = ${zeta.toFixed(2)}  ·  ωₙ = ${wn.toFixed(1)}  ·  %Mp = ${metrics.overshootPercent.toFixed(1)}%`,
        isDark
      );
    }

    ctx.restore();
  }, [
    params,
    cursorTime,
    responseData,
    durationSec,
    showMilestones,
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
            title="Expand physical simulation with chart to full page"
            aria-label="Expand physical simulation with chart to full page"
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

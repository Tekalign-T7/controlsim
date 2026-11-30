import React, { useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { StandardSignalParams } from './StandardSignalsCanvas';
import { useTheme } from '../../context/ThemeContext';

interface StandardSignalRealLifeCanvasProps {
  params: StandardSignalParams;
  cursorTime: number;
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

function drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r = 3.2) {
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

function drawContactShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry = 4, alpha = 0.14, isDark = false) {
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

function drawAnalogGauge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  value: number,
  maxValue: number,
  label: string,
  unit: string,
  accentColor = '#007AFF',
  isDark = false
) {
  const bezelGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  bezelGrad.addColorStop(0, isDark ? '#52525B' : '#3A3A3C');
  bezelGrad.addColorStop(1, isDark ? '#27272A' : '#1D1D1F');
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDark ? '#161922' : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  const startAng = Math.PI * 0.8;
  const endAng = Math.PI * 2.2;
  const spanAng = endAng - startAng;

  ctx.strokeStyle = isDark ? '#2A2E39' : '#E5E5EA';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 6, startAng, endAng);
  ctx.stroke();

  for (let i = 0; i <= 10; i++) {
    const a = startAng + (i / 10) * spanAng;
    const isMajor = i % 2 === 0;
    const rIn = radius - (isMajor ? 10 : 7);
    const rOut = radius - 3;
    ctx.strokeStyle = isMajor ? (isDark ? '#F3F4F6' : '#1D1D1F') : isDark ? '#64748B' : '#8E8E93';
    ctx.lineWidth = isMajor ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.stroke();
  }

  const ratio = Math.max(0, Math.min(1, Math.abs(value) / Math.max(0.1, maxValue)));
  if (ratio > 0.01) {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 5.5, startAng, startAng + ratio * spanAng);
    ctx.stroke();
  }

  const needleAng = startAng + ratio * spanAng;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needleAng) * (radius - 9), cy + Math.sin(needleAng) * (radius - 9));
  ctx.stroke();
  ctx.lineCap = 'butt';

  ctx.fillStyle = isDark ? '#3F3F46' : '#1D1D1F';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
  ctx.font = 'bold 8px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + radius * 0.42);
  ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
  ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`${value.toFixed(1)} ${unit}`, cx, cy + radius * 0.72);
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

export const StandardSignalRealLifeCanvas: React.FC<StandardSignalRealLifeCanvasProps> = ({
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

    // Faint uniform engineering grid across the full workspace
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

    const { signalType, amplitude, delaySec, omega } = params;
    const tau = cursorTime - delaySec;
    const triggered = tau >= 0;
    const absA = Math.abs(amplitude);
    const signA = amplitude >= 0 ? 1 : -1;

    // Header Title & Active/Standby Badge
    const badgeText = triggered
      ? `ACTIVE · t−t₀=${tau.toFixed(2)}s`
      : `STANDBY · t₀=${delaySec.toFixed(1)}s`;
    ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
    const textW = ctx.measureText(badgeText).width;
    const badgeW = textW + 24;
    const badgeH = 20;
    const rightMargin = onExpand ? 44 : 16;
    const badgeX = width - rightMargin - badgeW;
    const badgeY = 8;

    ctx.fillStyle = triggered ? '#007AFF' : isDark ? '#27272A' : '#1D1D1F';
    drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 6);
    ctx.fill();

    // Small crisp status dot inside badge
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(badgeX + 9, badgeY + badgeH / 2, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(badgeText, badgeX + 16, badgeY + 13.5);

    ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
    ctx.font = 'bold 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    const headerTitle =
      signalType === 'impulse'
        ? 'Real-World Model: Hammer Strike on Pendulum'
        : signalType === 'step'
        ? 'Real-World Model: Quarter-Turn Control Valve'
        : signalType === 'ramp'
        ? 'Real-World Model: Constant-Speed Conveyor'
        : signalType === 'parabolic'
        ? 'Real-World Model: Constant-Acceleration Vehicle'
        : 'Real-World Model: Precision Scotch-Yoke Oscillator';
    ctx.fillText(headerTitle, 18, 22, Math.max(120, badgeX - 28));

    // Vertical center bounds for all centered scenes (leaving top header & bottom telemetry clear)
    const stageTop = 44;
    const stageBottom = height - 42;
    const stageH = stageBottom - stageTop;
    const centerY = stageTop + stageH * 0.5;

    // =========================================================================
    // 1. IMPULSE: Centered Machined Steel Gantry Pendulum + Striker Hammer
    // =========================================================================
    if (signalType === 'impulse') {
      const baseY = centerY + Math.min(118, stageH * 0.41);
      const rigCenterX = width * 0.5;
      const rigW = Math.min(296, width * 0.72);
      const pivotX = rigCenterX + signA * 22;
      const pivotY = centerY - Math.min(106, stageH * 0.36);
      const rodLen = Math.max(115, baseY - pivotY - 52);
      const bobR = 22;

      let theta = 0;
      let angularVel = 0;
      const maxTheta = absA > 0 ? Math.min(0.82, 0.16 * amplitude) : 0;
      if (triggered && absA > 0) {
        const wn = 4.5;
        const zeta = 0.13;
        const wd = wn * Math.sqrt(1 - zeta * zeta);
        const env = Math.exp(-zeta * wn * tau);
        theta = maxTheta * env * Math.sin(wd * tau);
        angularVel = maxTheta * env * (wd * Math.cos(wd * tau) - zeta * wn * Math.sin(wd * tau));
      }

      const bobX = pivotX + rodLen * Math.sin(theta);
      const bobY = pivotY + rodLen * Math.cos(theta);

      // Subtle grounded contact shadow
      drawContactShadow(ctx, rigCenterX, baseY + 2, rigW * 0.54, 6, 0.13, isDark);

      // 1. Calibrated Semicircular Protractor Dial at Top Pivot
      const dialR = 46;
      const dialStart = Math.PI * 0.5 - 0.92;
      const dialEnd = Math.PI * 0.5 + 0.92;

      // Dark outer bezel arc
      ctx.fillStyle = '#2C2C2E';
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.arc(pivotX, pivotY, dialR + 6, dialStart - 0.08, dialEnd + 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Precision dial sector
      ctx.fillStyle = isDark ? '#161922' : '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.arc(pivotX, pivotY, dialR, dialStart - 0.04, dialEnd + 0.04);
      ctx.closePath();
      ctx.fill();

      // Radial degree ticks (-45° to +45°)
      for (let deg = -45; deg <= 45; deg += 15) {
        const a = Math.PI * 0.5 - (deg * Math.PI) / 180;
        const isMajor = deg % 30 === 0 || deg === 0;
        const rIn = dialR - (isMajor ? 10 : 6);
        const rOut = dialR - 1.5;
        ctx.strokeStyle =
          deg === 0
            ? isDark
              ? '#F3F4F6'
              : '#1D1D1F'
            : isMajor
            ? isDark
              ? '#9CA3AF'
              : '#6E6E73'
            : isDark
            ? '#334155'
            : '#C7C7CC';
        ctx.lineWidth = isMajor ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(pivotX + Math.cos(a) * rIn, pivotY + Math.sin(a) * rIn);
        ctx.lineTo(pivotX + Math.cos(a) * rOut, pivotY + Math.sin(a) * rOut);
        ctx.stroke();
      }

      // Active swept deflection arc on protractor dial
      if (Math.abs(theta) > 0.005) {
        const a0 = Math.PI * 0.5;
        const aCur = Math.PI * 0.5 - theta;
        ctx.strokeStyle = '#007AFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, dialR - 4, Math.min(a0, aCur), Math.max(a0, aCur));
        ctx.stroke();
      }

      // Peak deflection marker on dial
      if (triggered && absA > 0) {
        const peakAng = Math.PI * 0.5 - maxTheta * 0.84;
        ctx.fillStyle = '#007AFF';
        ctx.beginPath();
        ctx.arc(pivotX + Math.cos(peakAng) * (dialR - 4), pivotY + Math.sin(peakAng) * (dialR - 4), 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer Swing Reference Arc & Equilibrium Axis
      ctx.strokeStyle = isDark ? '#2A2E39' : '#E5E5EA';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, rodLen, Math.PI * 0.5 - 0.82, Math.PI * 0.5 + 0.82);
      ctx.stroke();

      ctx.strokeStyle = isDark ? '#334155' : '#D2D2D7';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY + dialR + 6);
      ctx.lineTo(pivotX, baseY - 12);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Tapered Brushed-Steel A-Frame Gantry Columns (Behind Bob)
      const leftFootX = pivotX - 78;
      const rightFootX = pivotX + 78;
      [
        { footX: leftFootX, topX: pivotX - 18 },
        { footX: rightFootX, topX: pivotX + 18 },
      ].forEach(({ footX, topX }) => {
        const colGrad = ctx.createLinearGradient(footX - 10, baseY - 12, topX + 10, pivotY);
        colGrad.addColorStop(0, isDark ? '#52525B' : '#D2D2D7');
        colGrad.addColorStop(0.5, isDark ? '#71717A' : '#F5F5F7');
        colGrad.addColorStop(1, isDark ? '#3F3F46' : '#AEAEB2');
        ctx.fillStyle = colGrad;
        ctx.strokeStyle = isDark ? '#71717A' : '#1D1D1F';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(footX - 10, baseY - 11);
        ctx.lineTo(footX + 10, baseY - 11);
        ctx.lineTo(topX + 6, pivotY);
        ctx.lineTo(topX - 6, pivotY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Foot mounting flange
        ctx.fillStyle = isDark ? '#3F3F46' : '#2C2C2E';
        drawRoundedRectPath(ctx, footX - 14, baseY - 16, 28, 6, 2);
        ctx.fill();
      });

      // 3. Unified Machined Optical Bench Baseplate
      const baseGrad = ctx.createLinearGradient(0, baseY - 12, 0, baseY);
      baseGrad.addColorStop(0, isDark ? '#3F3F46' : '#3A3A3C');
      baseGrad.addColorStop(1, isDark ? '#27272A' : '#1D1D1F');
      ctx.fillStyle = baseGrad;
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.4;
      drawRoundedRectPath(ctx, rigCenterX - rigW / 2, baseY - 12, rigW, 12, 4);
      ctx.fill();
      ctx.stroke();
      drawHexBolt(ctx, rigCenterX - rigW / 2 + 12, baseY - 6, 2.5);
      drawHexBolt(ctx, rigCenterX + rigW / 2 - 12, baseY - 6, 2.5);

      // 4. Top Bearing Bridge Housing
      const bridgeGrad = ctx.createLinearGradient(pivotX - 34, pivotY - 11, pivotX + 34, pivotY + 11);
      bridgeGrad.addColorStop(0, '#C7C7CC');
      bridgeGrad.addColorStop(0.45, '#FFFFFF');
      bridgeGrad.addColorStop(1, '#AEAEB2');
      ctx.fillStyle = bridgeGrad;
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.6;
      drawRoundedRectPath(ctx, pivotX - 34, pivotY - 11, 68, 22, 7);
      ctx.fill();
      ctx.stroke();
      drawHexBolt(ctx, pivotX - 24, pivotY, 2.8);
      drawHexBolt(ctx, pivotX + 24, pivotY, 2.8);

      // 5. Trailing Swing Ribbon
      if (triggered && absA > 0) {
        ctx.strokeStyle = 'rgba(0, 122, 255, 0.24)';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const tStart = Math.max(0, tau - 0.35);
        for (let k = 0; k <= 20; k++) {
          const ts = tStart + (k / 20) * (tau - tStart);
          const th =
            maxTheta *
            Math.exp(-0.13 * 4.5 * ts) *
            Math.sin(4.5 * Math.sqrt(1 - 0.13 * 0.13) * ts);
          const tx = pivotX + rodLen * Math.sin(th);
          const ty = pivotY + rodLen * Math.cos(th);
          if (k === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.stroke();
        ctx.lineCap = 'butt';
      }

      // 6. Chrome Steel Pendulum Rod & Collar Clamp
      const dx = (bobX - pivotX) / rodLen;
      const dy = (bobY - pivotY) / rodLen;
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();
      ctx.strokeStyle = '#D2D2D7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(pivotX - dy * 1.1, pivotY + dx * 1.1);
      ctx.lineTo(bobX - dy * 1.1, bobY + dx * 1.1);
      ctx.stroke();

      // Top Ball-Bearing Center Axle
      ctx.fillStyle = '#2C2C2E';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E5E5EA';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1D1D1F';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 2, 0, Math.PI * 2);
      ctx.fill();

      // Pendulum Bob Shadow on Baseplate
      const bobElev = Math.max(0, baseY - 12 - (bobY + bobR));
      const shadowScale = Math.max(0.45, 1 - bobElev / 160);
      ctx.fillStyle = `rgba(29, 29, 31, ${0.2 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(bobX, baseY - 12, 21 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // 7. Precision Machined Pendulum Mass Bob + Brass Strike Anvil
      ctx.save();
      ctx.translate(bobX, bobY);
      ctx.rotate(-theta);

      // Machined collar neck joining rod to bob
      ctx.fillStyle = '#2C2C2E';
      drawRoundedRectPath(ctx, -6, -bobR - 6, 12, 8, 2);
      ctx.fill();

      // Brushed alloy strike anvil pad facing striker hammer
      ctx.fillStyle = '#E5E5EA';
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.4;
      drawRoundedRectPath(ctx, signA > 0 ? -bobR - 4 : bobR - 3, -8, 7, 16, 2);
      ctx.fill();
      ctx.stroke();

      // Outer dark machined rim
      ctx.fillStyle = '#2C2C2E';
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, bobR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Vibrant Electric-Blue Anodized Core
      const bobGrad = ctx.createRadialGradient(-5, -6, 2, 0, 0, bobR - 4);
      bobGrad.addColorStop(0, '#60A5FA');
      bobGrad.addColorStop(0.55, '#007AFF');
      bobGrad.addColorStop(1, '#004999');
      ctx.fillStyle = bobGrad;
      ctx.beginPath();
      ctx.arc(0, 0, bobR - 4, 0, Math.PI * 2);
      ctx.fill();

      // Brushed alloy center cap & hex bolt
      ctx.fillStyle = '#E5E5EA';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      drawHexBolt(ctx, 0, 0, 2.5);
      ctx.restore();

      // 8. Torsion-Spring Striker Hammer Turret
      const eqBobX = pivotX;
      const eqBobY = pivotY + rodLen;
      const hammerPivotX = eqBobX - signA * 98;
      const hammerPivotY = baseY - 12;
      const armLen = Math.max(50, hammerPivotY - eqBobY + 12);

      const dtHit = cursorTime - delaySec;
      const reachAngle = Math.asin(Math.min(0.95, (98 - bobR - 18) / armLen));
      const cockAngle = -0.68;
      const parkAngle = -0.58;
      let swingAngle = cockAngle;
      if (dtHit >= -0.32 && dtHit <= 0) {
        const u = (dtHit + 0.32) / 0.32;
        swingAngle = cockAngle + (reachAngle - cockAngle) * (u * u);
      } else if (dtHit > 0 && dtHit < 0.38) {
        const u = dtHit / 0.38;
        swingAngle = reachAngle + (parkAngle - reachAngle) * Math.sin(u * Math.PI * 0.5);
      } else if (dtHit >= 0.38) {
        swingAngle = parkAngle;
      }

      // Tapered Turret Pedestal
      const turretGrad = ctx.createLinearGradient(hammerPivotX - 16, hammerPivotY - 26, hammerPivotX + 16, hammerPivotY);
      turretGrad.addColorStop(0, isDark ? '#52525B' : '#48484A');
      turretGrad.addColorStop(1, isDark ? '#27272A' : '#1D1D1F');
      ctx.fillStyle = turretGrad;
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hammerPivotX - 10, hammerPivotY - 22);
      ctx.lineTo(hammerPivotX + 10, hammerPivotY - 22);
      ctx.lineTo(hammerPivotX + 18, hammerPivotY);
      ctx.lineTo(hammerPivotX - 18, hammerPivotY);
      ctx.closePath();
      ctx.fill();
      if (isDark) ctx.stroke();

      // Torsion Spring Coils behind Hammer Pivot
      ctx.strokeStyle = '#AEAEB2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hammerPivotX, hammerPivotY - 16, 13, Math.PI * 0.9, Math.PI * 2.1);
      ctx.stroke();

      // Hammer Arm & Two-Tone Mallet Head
      ctx.save();
      ctx.translate(hammerPivotX, hammerPivotY - 16);
      ctx.rotate(signA * swingAngle);

      const armGrad = ctx.createLinearGradient(-3, 0, 3, 0);
      armGrad.addColorStop(0, '#AEAEB2');
      armGrad.addColorStop(0.5, '#FFFFFF');
      armGrad.addColorStop(1, '#8E8E93');
      ctx.fillStyle = armGrad;
      drawRoundedRectPath(ctx, -3.5, -armLen, 7, armLen, 3);
      ctx.fill();
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Steel Mallet Head + Electric-Blue Impact Tip
      ctx.fillStyle = '#2C2C2E';
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, -16, -armLen - 12, 32, 20, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#007AFF';
      drawRoundedRectPath(ctx, signA > 0 ? 10 : -18, -armLen - 11, 8, 18, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Turret Pivot Bearing Cap
      ctx.fillStyle = '#E5E5EA';
      ctx.beginPath();
      ctx.arc(hammerPivotX, hammerPivotY - 16, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      drawHexBolt(ctx, hammerPivotX, hammerPivotY - 16, 2.4);

      // Impulse Impact Shockwave & Force Callout
      if (dtHit >= 0 && dtHit < 0.35 && absA > 0) {
        const k = dtHit / 0.35;
        const impactX = eqBobX - signA * (bobR + 4);
        ctx.strokeStyle = `rgba(0, 122, 255, ${(1 - k) * 0.9})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(impactX, eqBobY, 6 + k * 28, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#007AFF';
        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`δ(t−t₀) · A=${amplitude.toFixed(1)}`, impactX - signA * 22, eqBobY - 34);
      }

      drawTelemetryBadge(
        ctx,
        width,
        height,
        `Angle θ(t) = ${((theta * 180) / Math.PI).toFixed(1)}°   ·   Angular Vel ω(t) = ${angularVel.toFixed(2)} rad/s`,
        isDark
      );
    }

    // =========================================================================
    // 2. STEP: Centered Pressurized Stainless Pipe + Ball Valve + Flow Gauge + Basin
    // =========================================================================
    else if (signalType === 'step') {
      const pipeY = centerY + 12;
      const pipeH = 38;
      const baseLineY = pipeY + 84;
      const pipeLeft = 32;
      const pipeRight = width - 92;
      const valveX = width * 0.33;
      const impellerX = width * 0.6;
      const activeFlow = triggered ? amplitude : 0;

      // Soft contact shadows under saddle stands & tank
      drawContactShadow(ctx, pipeLeft + 46, baseLineY + 2, 26, 4, 0.14, isDark);
      drawContactShadow(ctx, pipeRight - 54, baseLineY + 2, 26, 4, 0.14, isDark);
      drawContactShadow(ctx, pipeRight + 17, baseLineY + 2, 36, 4.5, 0.15, isDark);

      // Cast-iron pipe saddle supports
      [pipeLeft + 46, pipeRight - 54].forEach((sx) => {
        ctx.fillStyle = isDark ? '#3F3F46' : '#2C2C2E';
        drawRoundedRectPath(ctx, sx - 9, pipeY + pipeH / 2 - 2, 18, baseLineY - (pipeY + pipeH / 2) + 2, 3);
        ctx.fill();
        ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
        ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
        ctx.lineWidth = 1;
        drawRoundedRectPath(ctx, sx - 19, baseLineY - 8, 38, 8, 2);
        ctx.fill();
        if (isDark) ctx.stroke();
        drawHexBolt(ctx, sx - 12, baseLineY - 4, 2.5);
        drawHexBolt(ctx, sx + 12, baseLineY - 4, 2.5);
      });

      // Collection glass basin on right
      const tankX = pipeRight - 14;
      const tankW = 62;
      const tankH = 74;
      ctx.fillStyle = isDark ? '#151922' : '#F8FAFC';
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.8;
      drawRoundedRectPath(ctx, tankX, baseLineY - tankH, tankW, tankH, 6);
      ctx.fill();
      ctx.stroke();

      if (triggered && absA > 0) {
        const fillH = Math.min(tankH - 12, 12 + tau * absA * 10);
        const waterGrad = ctx.createLinearGradient(0, baseLineY - fillH, 0, baseLineY);
        waterGrad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
        waterGrad.addColorStop(1, 'rgba(0, 122, 255, 0.85)');
        ctx.fillStyle = waterGrad;
        drawRoundedRectPath(ctx, tankX + 2, baseLineY - fillH, tankW - 4, fillH - 2, 4);
        ctx.fill();
      }

      // Stainless Pipe Shell
      const pipeShellGrad = ctx.createLinearGradient(0, pipeY - pipeH / 2, 0, pipeY + pipeH / 2);
      pipeShellGrad.addColorStop(0, isDark ? '#52525B' : '#E5E5EA');
      pipeShellGrad.addColorStop(0.25, isDark ? '#A1A1AA' : '#FFFFFF');
      pipeShellGrad.addColorStop(0.75, isDark ? '#52525B' : '#D2D2D7');
      pipeShellGrad.addColorStop(1, isDark ? '#3F3F46' : '#8E8E93');
      ctx.fillStyle = pipeShellGrad;
      ctx.strokeStyle = isDark ? '#71717A' : '#1D1D1F';
      ctx.lineWidth = 1.8;
      drawRoundedRectPath(ctx, pipeLeft, pipeY - pipeH / 2, pipeRight - pipeLeft, pipeH, 4);
      ctx.fill();
      ctx.stroke();

      // Sight Chamber
      const sightLeft = pipeLeft + 8;
      const sightW = pipeRight - pipeLeft - 16;
      ctx.fillStyle = isDark ? '#151922' : '#F8FAFC';
      drawRoundedRectPath(ctx, sightLeft, pipeY - pipeH / 2 + 5, sightW, pipeH - 10, 3);
      ctx.fill();

      const upGrad = ctx.createLinearGradient(0, pipeY - 14, 0, pipeY + 14);
      upGrad.addColorStop(0, '#60A5FA');
      upGrad.addColorStop(0.5, '#007AFF');
      upGrad.addColorStop(1, '#0051A8');
      ctx.fillStyle = upGrad;
      ctx.fillRect(sightLeft, pipeY - pipeH / 2 + 5, valveX - sightLeft, pipeH - 10);

      if (triggered && absA > 0) {
        ctx.fillStyle = upGrad;
        ctx.fillRect(valveX, pipeY - pipeH / 2 + 5, pipeRight - 8 - valveX, pipeH - 10);

        const streamSpeed = absA * 120;
        const shift = (tau * streamSpeed) % 30;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let sx = valveX + 14 + shift; sx < pipeRight - 14; sx += 30) {
          ctx.beginPath();
          ctx.moveTo(sx, pipeY - 6);
          ctx.lineTo(sx + 11, pipeY - 6);
          ctx.moveTo(sx - 8, pipeY + 6);
          ctx.lineTo(sx + 3, pipeY + 6);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';

        ctx.fillStyle = 'rgba(0, 122, 255, 0.78)';
        ctx.beginPath();
        ctx.moveTo(pipeRight, pipeY - 8);
        ctx.quadraticCurveTo(pipeRight + 22, pipeY - 4, pipeRight + 24, baseLineY - 8);
        ctx.lineTo(pipeRight + 10, baseLineY - 8);
        ctx.quadraticCurveTo(pipeRight + 10, pipeY + 8, pipeRight, pipeY + 8);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(sightLeft, pipeY - pipeH / 2 + 7, sightW, 4);

      [pipeLeft + 2, valveX - 24, valveX + 24, pipeRight - 4].forEach((fx) => {
        ctx.fillStyle = '#3A3A3C';
        ctx.strokeStyle = '#1D1D1F';
        ctx.lineWidth = 1.4;
        drawRoundedRectPath(ctx, fx - 4, pipeY - pipeH / 2 - 5, 8, pipeH + 10, 2);
        ctx.fill();
        ctx.stroke();
      });

      // Quarter-Turn Ball Valve
      ctx.fillStyle = '#1D1D1F';
      drawRoundedRectPath(ctx, valveX - 20, pipeY - 24, 40, 48, 8);
      ctx.fill();

      ctx.fillStyle = '#F5F5F7';
      ctx.beginPath();
      ctx.arc(valveX, pipeY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = triggered ? '#007AFF' : '#6E6E73';
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (triggered) {
        ctx.moveTo(valveX - 11, pipeY);
        ctx.lineTo(valveX + 11, pipeY);
      } else {
        ctx.moveTo(valveX, pipeY - 11);
        ctx.lineTo(valveX, pipeY + 11);
      }
      ctx.stroke();

      ctx.fillStyle = '#AEAEB2';
      ctx.fillRect(valveX - 4, pipeY - 46, 8, 22);
      ctx.fillStyle = triggered ? '#007AFF' : '#2C2C2E';
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.5;
      if (triggered) {
        drawRoundedRectPath(ctx, valveX - 8, pipeY - 54, 52, 11, 5);
      } else {
        drawRoundedRectPath(ctx, valveX - 5.5, pipeY - 82, 11, 44, 5);
      }
      ctx.fill();
      ctx.stroke();

      // Spinning Impeller (chrome blades for high contrast inside blue water)
      const impAngle = triggered ? tau * amplitude * 5.0 : 0;
      ctx.save();
      ctx.translate(impellerX, pipeY);
      ctx.rotate(impAngle);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      for (let b = 0; b < 6; b++) {
        const a = (b * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.stroke();
      }
      ctx.fillStyle = '#1D1D1F';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.lineCap = 'butt';

      // Mounted Flow Gauge
      const gaugeX = impellerX;
      const gaugeY = pipeY - 74;
      ctx.fillStyle = '#8E8E93';
      ctx.fillRect(gaugeX - 3, gaugeY + 26, 6, pipeY - pipeH / 2 - (gaugeY + 26));
      drawAnalogGauge(ctx, gaugeX, gaugeY, 32, activeFlow, Math.max(2, absA * 1.25), 'FLOW Q', 'L/s', '#007AFF', isDark);

      drawTelemetryBadge(
        ctx,
        width,
        height,
        `Valve: ${triggered ? 'OPEN (1)' : 'CLOSED (0)'}   ·   Flow Rate Q(t) = ${activeFlow.toFixed(2)} L/s`,
        isDark
      );
    }

    // =========================================================================
    // 3. RAMP: Centered Industrial Motorized Conveyor Belt + Cargo Crate
    // =========================================================================
    else if (signalType === 'ramp') {
      const convY = centerY + 8;
      const baseLineY = convY + 58;
      const convLeft = 42;
      const convRight = width - 42;
      const convW = convRight - convLeft;

      const maxDur = Math.max(1, params.durationSec - delaySec);
      const maxDist = Math.max(4, absA * maxDur);
      const pos = triggered ? absA * tau : 0;
      const vel = triggered ? amplitude : 0;
      const frac = Math.min(1, pos / maxDist);

      const crateW = 52;
      const crateH = 44;
      const travelSpan = convW - crateW - 26;
      const crateX = convLeft + 13 + frac * travelSpan;

      // Support Legs & Shadows
      [convLeft + 34, convRight - 34].forEach((lx) => {
        drawContactShadow(ctx, lx, baseLineY + 2, 22, 4, 0.14, isDark);
        ctx.fillStyle = isDark ? '#3F3F46' : '#2C2C2E';
        ctx.fillRect(lx - 6, convY + 22, 12, baseLineY - (convY + 22) - 4);
        ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
        ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
        ctx.lineWidth = 1;
        drawRoundedRectPath(ctx, lx - 14, baseLineY - 6, 28, 6, 2);
        ctx.fill();
        if (isDark) ctx.stroke();
      });

      // Drive Motor Box
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.2;
      drawRoundedRectPath(ctx, convLeft + 10, convY + 30, 34, 20, 4);
      ctx.fill();
      if (isDark) ctx.stroke();
      ctx.fillStyle = '#007AFF';
      ctx.fillRect(convLeft + 14, convY + 34, 18, 3);
      ctx.fillRect(convLeft + 14, convY + 40, 18, 3);

      // Conveyor Belt Track
      const beltThick = 24;
      ctx.fillStyle = '#27272A';
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, convLeft, convY, convW, beltThick, beltThick / 2);
      ctx.fill();
      ctx.stroke();

      const frameGrad = ctx.createLinearGradient(0, convY + 4, 0, convY + beltThick - 4);
      frameGrad.addColorStop(0, isDark ? '#71717A' : '#E5E5EA');
      frameGrad.addColorStop(1, isDark ? '#52525B' : '#AEAEB2');
      ctx.fillStyle = frameGrad;
      drawRoundedRectPath(ctx, convLeft + 14, convY + 5, convW - 28, beltThick - 10, 6);
      ctx.fill();

      // Animated Cleats
      const cleatSpacing = 22;
      const shift = triggered ? (tau * signA * absA * 38) % cleatSpacing : 0;
      ctx.fillStyle = '#007AFF';
      for (
        let cx = convLeft + 16 + ((shift + cleatSpacing) % cleatSpacing);
        cx < convRight - 16;
        cx += cleatSpacing
      ) {
        ctx.fillRect(cx, convY - 2, 5, 3);
      }

      // Rotating Rollers
      const drumRot = triggered ? tau * amplitude * 2.5 : 0;
      for (let i = 0; i < 6; i++) {
        const rx = convLeft + 13 + (i / 5) * (convW - 26);
        const ry = convY + beltThick / 2;
        const rRad = i === 0 || i === 5 ? 9.5 : 5.5;
        ctx.fillStyle = isDark ? '#E5E7EB' : '#FFFFFF';
        ctx.strokeStyle = '#1D1D1F';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, ry, rRad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#007AFF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + Math.cos(drumRot) * (rRad - 2), ry + Math.sin(drumRot) * (rRad - 2));
        ctx.stroke();
      }

      // Distance Scale underneath
      const rulerY = baseLineY + 14;
      ctx.strokeStyle = isDark ? '#334155' : '#D2D2D7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(convLeft + 13, rulerY);
      ctx.lineTo(convRight - 13, rulerY);
      ctx.stroke();

      if (triggered && absA > 0) {
        const wholeSec = Math.floor(tau);
        for (let s = 0; s <= wholeSec; s++) {
          const mf = Math.min(1, (absA * s) / maxDist);
          const mx = convLeft + 13 + crateW / 2 + mf * travelSpan;
          ctx.strokeStyle = '#007AFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(mx, rulerY - 6);
          ctx.lineTo(mx, rulerY + 5);
          ctx.stroke();

          ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
          ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${s}s`, mx, rulerY + 15);
        }
      }

      // Cargo Crate
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(crateX + 4, convY - 3, crateW - 6, 3);

      const boxGrad = ctx.createLinearGradient(crateX, convY - crateH, crateX, convY);
      boxGrad.addColorStop(0, '#38BDF8');
      boxGrad.addColorStop(0.2, '#007AFF');
      boxGrad.addColorStop(1, '#0051A8');
      ctx.fillStyle = boxGrad;
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1.8;
      drawRoundedRectPath(ctx, crateX, convY - crateH, crateW, crateH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      drawRoundedRectPath(ctx, crateX - 2, convY - crateH - 3, crateW + 4, 8, 3);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      drawRoundedRectPath(ctx, crateX + 10, convY - crateH + 14, crateW - 20, 16, 3);
      ctx.fill();
      ctx.fillStyle = '#1D1D1F';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('v·t', crateX + crateW / 2, convY - crateH + 25);

      if (triggered && absA > 0) {
        const vLen = Math.min(58, 22 + absA * 8);
        const ay = convY - crateH - 18;
        ctx.strokeStyle = '#007AFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(crateX + crateW / 2, ay);
        ctx.lineTo(crateX + crateW / 2 + vLen, ay);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(crateX + crateW / 2 + vLen - 6, ay - 4);
        ctx.lineTo(crateX + crateW / 2 + vLen, ay);
        ctx.lineTo(crateX + crateW / 2 + vLen - 6, ay + 4);
        ctx.stroke();

        ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`v=${absA.toFixed(1)} m/s`, crateX + crateW / 2, ay - 8);
      }

      drawAnalogGauge(ctx, width - 58, stageTop + 42, 32, Math.abs(vel), Math.max(2, absA * 1.25), 'SPEED v', 'm/s', '#007AFF', isDark);

      drawTelemetryBadge(
        ctx,
        width,
        height,
        `x(t) = ${(signA * pos).toFixed(2)} m   ·   Const Speed v = ${vel.toFixed(1)} m/s`,
        isDark
      );
    }

    // =========================================================================
    // 4. PARABOLIC: Centered Electric Test Vehicle on Proving Track
    // =========================================================================
    else if (signalType === 'parabolic') {
      const roadY = centerY + 34;
      const trackLeft = 36;
      const trackRight = width - 36;
      const trackW = trackRight - trackLeft;

      const maxDur = Math.max(1, params.durationSec - delaySec);
      const maxDist = Math.max(2, 0.5 * absA * maxDur * maxDur);
      const pos = triggered ? 0.5 * absA * tau * tau : 0;
      const vel = triggered ? absA * tau : 0;
      const accel = triggered ? amplitude : 0;
      const frac = Math.min(1, pos / maxDist);

      const carW = 92;
      const travelSpan = trackW - carW - 18;
      const carX = trackLeft + 8 + frac * travelSpan;

      // Slim Asphalt Track Strip centered in view
      drawContactShadow(ctx, width / 2, roadY + 12, trackW * 0.48, 5, 0.1, isDark);
      ctx.fillStyle = '#27272A';
      ctx.strokeStyle = isDark ? '#3F3F46' : '#27272A';
      ctx.lineWidth = 1;
      drawRoundedRectPath(ctx, trackLeft - 10, roadY, trackW + 20, 10, 4);
      ctx.fill();
      if (isDark) ctx.stroke();
      ctx.fillStyle = '#007AFF';
      ctx.fillRect(trackLeft - 8, roadY, trackW + 16, 2.5);

      if (triggered && absA > 0) {
        const wholeSec = Math.floor(tau);
        for (let s = 0; s <= wholeSec; s++) {
          const mf = Math.min(1, (0.5 * absA * s * s) / maxDist);
          const mx = trackLeft + 8 + carW * 0.5 + mf * travelSpan;
          ctx.strokeStyle = '#007AFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(mx, roadY - 5);
          ctx.lineTo(mx, roadY + 15);
          ctx.stroke();

          ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
          ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${s}s`, mx, roadY + 27);
        }
      }

      drawContactShadow(ctx, carX + carW / 2, roadY, carW * 0.46, 4, 0.22, isDark);

      if (triggered && absA > 0) {
        const jetLen = 16 + Math.min(34, absA * 6);
        const jetGrad = ctx.createLinearGradient(carX, 0, carX - jetLen, 0);
        jetGrad.addColorStop(0, 'rgba(0, 122, 255, 0.85)');
        jetGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = jetGrad;
        ctx.beginPath();
        ctx.moveTo(carX + 2, roadY - 19);
        ctx.lineTo(carX - jetLen, roadY - 14);
        ctx.lineTo(carX + 2, roadY - 9);
        ctx.closePath();
        ctx.fill();
      }

      // Fastback Car Body
      const carGrad = ctx.createLinearGradient(carX, roadY - 38, carX, roadY - 8);
      carGrad.addColorStop(0, '#38BDF8');
      carGrad.addColorStop(0.45, '#007AFF');
      carGrad.addColorStop(1, '#004999');
      ctx.fillStyle = carGrad;
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(carX + 4, roadY - 10);
      ctx.lineTo(carX + 2, roadY - 21);
      ctx.quadraticCurveTo(carX + 6, roadY - 26, carX + 18, roadY - 28);
      ctx.bezierCurveTo(carX + 28, roadY - 40, carX + 54, roadY - 40, carX + 68, roadY - 26);
      ctx.quadraticCurveTo(carX + 86, roadY - 24, carX + 91, roadY - 14);
      ctx.lineTo(carX + 88, roadY - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1D1D1F';
      ctx.beginPath();
      ctx.moveTo(carX + 22, roadY - 26);
      ctx.bezierCurveTo(carX + 30, roadY - 36, carX + 52, roadY - 36, carX + 64, roadY - 25);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(carX + 33, roadY - 33);
      ctx.lineTo(carX + 45, roadY - 27);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      drawRoundedRectPath(ctx, carX + 85, roadY - 19, 5, 4, 1.5);
      ctx.fill();
      ctx.fillStyle = '#6E6E73';
      drawRoundedRectPath(ctx, carX + 2, roadY - 20, 4, 4, 1.5);
      ctx.fill();

      const wheelRot = (pos / maxDist) * 26;
      [carX + 21, carX + 71].forEach((wx) => {
        const wy = roadY - 9;
        ctx.fillStyle = '#1D1D1F';
        ctx.beginPath();
        ctx.arc(wx, wy, 11.5, Math.PI, 0);
        ctx.fill();

        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.arc(wx, wy, 9.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#E5E5EA';
        ctx.beginPath();
        ctx.arc(wx, wy, 5.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#1D1D1F';
        ctx.lineWidth = 1.3;
        for (let k = 0; k < 3; k++) {
          const a = wheelRot + (k * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + Math.cos(a) * 5.2, wy + Math.sin(a) * 5.2);
          ctx.stroke();
        }
      });

      if (triggered && absA > 0) {
        const vLen = Math.min(72, 12 + vel * 5.5);
        const ay = roadY - 52;
        ctx.strokeStyle = '#007AFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(carX + carW / 2, ay);
        ctx.lineTo(carX + carW / 2 + vLen, ay);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(carX + carW / 2 + vLen - 6, ay - 4);
        ctx.lineTo(carX + carW / 2 + vLen, ay);
        ctx.lineTo(carX + carW / 2 + vLen - 6, ay + 4);
        ctx.stroke();

        ctx.fillStyle = '#007AFF';
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`v(t)=${vel.toFixed(1)} m/s`, carX + carW / 2, ay - 8);
      }

      drawAnalogGauge(ctx, width - 58, stageTop + 42, 32, vel, Math.max(4, absA * maxDur), 'VEL v(t)', 'm/s', '#007AFF', isDark);

      drawTelemetryBadge(
        ctx,
        width,
        height,
        `x(t) = ${(signA * pos).toFixed(2)} m   ·   Const Accel a = ${accel.toFixed(1)} m/s²`,
        isDark
      );
    }

    // =========================================================================
    // 5. SINUSOID: Centered Precision Scotch-Yoke Flywheel + Slotted Raceway + Calibrated Scale
    // =========================================================================
    else {
      const cx = width * 0.34;
      const cy = centerY - 6;
      const radius = Math.min(64, Math.max(30, 22 * absA));
      const wheelOuterR = radius + 14;
      const angle = triggered ? omega * tau : 0;
      const effectiveR = signA * radius;
      const pinX = cx + effectiveR * Math.cos(angle);
      const pinY = cy - effectiveR * Math.sin(angle);
      const disp = triggered ? amplitude * Math.sin(angle) : 0;

      const sliderX = width * 0.68;
      const rulerX = sliderX + 46;
      const standBottomY = cy + wheelOuterR + 46;
      const railTopY = cy - wheelOuterR - 20;
      const railBottomY = standBottomY;

      // Subtle grounded contact shadows
      drawContactShadow(ctx, cx, standBottomY + 2, 46, 5, 0.13, isDark);
      drawContactShadow(ctx, sliderX, standBottomY + 2, 38, 4.5, 0.13, isDark);

      // Tapered Steel A-Frame Pedestal behind Flywheel
      const pedGrad = ctx.createLinearGradient(cx - 28, cy, cx + 28, standBottomY);
      pedGrad.addColorStop(0, isDark ? '#52525B' : '#48484A');
      pedGrad.addColorStop(1, isDark ? '#27272A' : '#1D1D1F');
      ctx.fillStyle = pedGrad;
      ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.lineTo(cx + 30, standBottomY - 8);
      ctx.lineTo(cx - 30, standBottomY - 8);
      ctx.closePath();
      ctx.fill();
      if (isDark) ctx.stroke();

      // Pedestal mounting foot plate with hex bolts
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      drawRoundedRectPath(ctx, cx - 38, standBottomY - 10, 76, 10, 3);
      ctx.fill();
      if (isDark) ctx.stroke();
      drawHexBolt(ctx, cx - 28, standBottomY - 5, 2.5);
      drawHexBolt(ctx, cx + 28, standBottomY - 5, 2.5);

      // Right Guide Column Base & Top Bearing Cap
      ctx.fillStyle = isDark ? '#27272A' : '#1D1D1F';
      drawRoundedRectPath(ctx, sliderX - 30, railBottomY - 10, 60, 10, 3);
      ctx.fill();
      if (isDark) ctx.stroke();
      drawRoundedRectPath(ctx, sliderX - 28, railTopY - 8, 56, 10, 3);
      ctx.fill();
      if (isDark) ctx.stroke();
      drawHexBolt(ctx, sliderX - 20, railBottomY - 5, 2.3);
      drawHexBolt(ctx, sliderX + 20, railBottomY - 5, 2.3);

      // Twin Polished Chrome Linear Guide Rods
      [sliderX - 16, sliderX + 16].forEach((gx) => {
        const rodGrad = ctx.createLinearGradient(gx - 3, 0, gx + 3, 0);
        rodGrad.addColorStop(0, '#8E8E93');
        rodGrad.addColorStop(0.4, '#FFFFFF');
        rodGrad.addColorStop(1, '#6E6E73');
        ctx.fillStyle = rodGrad;
        ctx.fillRect(gx - 3, railTopY + 2, 6, railBottomY - railTopY - 12);
        ctx.strokeStyle = isDark ? '#52525B' : '#1D1D1F';
        ctx.lineWidth = 1;
        ctx.strokeRect(gx - 3, railTopY + 2, 6, railBottomY - railTopY - 12);
      });

      // Machined Spoked Flywheel Assembly
      // 1. Dark anodized outer rim
      ctx.fillStyle = '#2C2C2E';
      ctx.strokeStyle = isDark ? '#71717A' : '#1D1D1F';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, wheelOuterR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 2. Brushed alloy inner recessed face
      const innerRimR = wheelOuterR - 7;
      const fwGrad = ctx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, innerRimR);
      fwGrad.addColorStop(0, isDark ? '#D4D4D8' : '#FFFFFF');
      fwGrad.addColorStop(0.7, isDark ? '#A1A1AA' : '#E5E5EA');
      fwGrad.addColorStop(1, isDark ? '#71717A' : '#C7C7CC');
      ctx.fillStyle = fwGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, innerRimR, 0, Math.PI * 2);
      ctx.fill();

      // 3. Rotating Flywheel Spokes (4 machined cutouts)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-angle);
      ctx.fillStyle = isDark ? '#181A22' : '#F5F5F7';
      ctx.strokeStyle = isDark ? '#52525B' : '#AEAEB2';
      ctx.lineWidth = 1.2;
      for (let s = 0; s < 4; s++) {
        const a0 = (s * Math.PI) / 2 + 0.22;
        const a1 = ((s + 1) * Math.PI) / 2 - 0.22;
        ctx.beginPath();
        ctx.arc(0, 0, innerRimR - 6, a0, a1);
        ctx.arc(0, 0, 14, a1, a0, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // 4. Phase Angle Arc & Radius Guide
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx - innerRimR, cy);
      ctx.lineTo(cx + innerRimR, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crank Arm
      ctx.strokeStyle = '#007AFF';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(pinX, pinY);
      ctx.stroke();
      ctx.lineCap = 'butt';

      // Center Axle Hub
      ctx.fillStyle = '#1D1D1F';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E5E5EA';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Slotted Scotch-Yoke Carrier Frame (Brushed Steel with Visible Recessed Slot!)
      const slotSpan = radius * 2 + 24;
      const yokeLeft = cx - slotSpan / 2;
      const yokeFrameH = 26;

      // Connecting Pushrod Shaft from Yoke Slot to Piston Head
      const rodGradH = ctx.createLinearGradient(0, pinY - 4, 0, pinY + 4);
      rodGradH.addColorStop(0, '#E5E5EA');
      rodGradH.addColorStop(0.5, '#FFFFFF');
      rodGradH.addColorStop(1, '#8E8E93');
      ctx.fillStyle = rodGradH;
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.4;
      ctx.fillRect(yokeLeft + slotSpan - 2, pinY - 4.5, sliderX - (yokeLeft + slotSpan) + 4, 9);
      ctx.strokeRect(yokeLeft + slotSpan - 2, pinY - 4.5, sliderX - (yokeLeft + slotSpan) + 4, 9);

      // Slotted Yoke Block
      const yokeGrad = ctx.createLinearGradient(0, pinY - yokeFrameH / 2, 0, pinY + yokeFrameH / 2);
      yokeGrad.addColorStop(0, '#F5F5F7');
      yokeGrad.addColorStop(0.5, '#D2D2D7');
      yokeGrad.addColorStop(1, '#AEAEB2');
      ctx.fillStyle = yokeGrad;
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.6;
      drawRoundedRectPath(ctx, yokeLeft, pinY - yokeFrameH / 2, slotSpan, yokeFrameH, 8);
      ctx.fill();
      ctx.stroke();

      // Dark Inner Recessed Raceway Slot inside the Yoke Block
      ctx.fillStyle = '#27272A';
      drawRoundedRectPath(ctx, yokeLeft + 7, pinY - 6, slotSpan - 14, 12, 6);
      ctx.fill();

      // Chrome Bearing Roller Pin sliding inside the Slot
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(pinX, pinY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#007AFF';
      ctx.beginPath();
      ctx.arc(pinX, pinY, 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Anodized Blue Linear Bearing Crosshead on Guide Rails
      const pGrad = ctx.createLinearGradient(sliderX - 23, pinY - 16, sliderX + 23, pinY + 16);
      pGrad.addColorStop(0, '#38BDF8');
      pGrad.addColorStop(0.4, '#007AFF');
      pGrad.addColorStop(1, '#0051A8');
      ctx.fillStyle = pGrad;
      ctx.strokeStyle = '#1D1D1F';
      ctx.lineWidth = 1.6;
      drawRoundedRectPath(ctx, sliderX - 23, pinY - 15, 46, 30, 6);
      ctx.fill();
      ctx.stroke();

      // Machined center clamp line & bolts on Crosshead
      drawHexBolt(ctx, sliderX - 14, pinY, 2.5);
      drawHexBolt(ctx, sliderX + 14, pinY, 2.5);

      // Calibrated Vertical Displacement Ruler (+A / 0 / -A) next to Crosshead
      if (rulerX < width - 22) {
        ctx.strokeStyle = isDark ? '#475569' : '#C7C7CC';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rulerX, cy - radius);
        ctx.lineTo(rulerX, cy + radius);
        ctx.stroke();

        [
          { y: cy - radius, label: `+${absA.toFixed(1)}` },
          { y: cy, label: '0' },
          { y: cy + radius, label: `-${absA.toFixed(1)}` },
        ].forEach((tick) => {
          ctx.strokeStyle = tick.label === '0' ? (isDark ? '#F3F4F6' : '#1D1D1F') : isDark ? '#9CA3AF' : '#8E8E93';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(rulerX - 5, tick.y);
          ctx.lineTo(rulerX + 4, tick.y);
          ctx.stroke();

          ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
          ctx.font = '600 9px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(tick.label, rulerX + 7, tick.y + 3);
        });

        // Live Pointer Needle from Crosshead to Ruler
        ctx.fillStyle = '#007AFF';
        ctx.beginPath();
        ctx.moveTo(sliderX + 24, pinY);
        ctx.lineTo(rulerX - 3, pinY - 4);
        ctx.lineTo(rulerX - 3, pinY + 4);
        ctx.closePath();
        ctx.fill();
      }

      drawTelemetryBadge(
        ctx,
        width,
        height,
        `x(t) = ${disp.toFixed(2)}   ·   ω = ${omega.toFixed(1)} rad/s   ·   θ = ${(((angle % (Math.PI * 2)) * 180) / Math.PI).toFixed(0)}°`,
        isDark
      );
    }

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
            title="Expand simulation with signal to full page"
            aria-label="Expand simulation with signal to full page"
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

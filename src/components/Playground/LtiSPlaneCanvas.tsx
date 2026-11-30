import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  LtiMetrics,
  LtiParameters,
  computeLtiPoles,
  resolveLtiCoefficients,
} from './LtiTimeDomainCanvas';

interface LtiSPlaneCanvasProps {
  params: LtiParameters;
  metrics: LtiMetrics;
  onChangeParams: (next: LtiParameters) => void;
  onExpand?: () => void;
  fullHeight?: boolean;
}

interface SPlaneGeometry {
  sPad: number;
  sTop: number;
  sWidth: number;
  sHeight: number;
  sOriginX: number;
  sOriginY: number;
  sScale: number;
  coordRange: number;
}

export const LtiSPlaneCanvas: React.FC<LtiSPlaneCanvasProps> = ({
  params,
  metrics,
  onChangeParams,
  onExpand,
  fullHeight = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [resizeTick, setResizeTick] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const { isDark } = useTheme();

  // Lock coordinate scale during drag so poles never jump under cursor
  const lockedRangeRef = useRef<number | null>(null);
  // Track drag mode for 2nd/3rd order real vs complex pole transitions
  const dragContextRef = useRef<{
    idx: number;
    anchorRealPole: number;
    wasRealSplit: boolean;
  } | null>(null);

  const geometryRef = useRef<SPlaneGeometry | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      setResizeTick((t) => t + 1);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const getCanvasPoint = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { mx: 0, my: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      mx: e.clientX - rect.left,
      my: e.clientY - rect.top,
    };
  }, []);

  const hitTestPole = useCallback(
    (mx: number, my: number): number | null => {
      const geom = geometryRef.current;
      if (!geom) return null;
      const { sOriginX, sOriginY, sScale } = geom;
      let bestIdx: number | null = null;
      let bestDist = 24;
      metrics.poles.forEach((pole, idx) => {
        const px = sOriginX + pole.real * sScale;
        const py = sOriginY - pole.imag * sScale;
        const dist = Math.hypot(mx - px, my - py);
        if (dist <= bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      return bestIdx;
    },
    [metrics.poles]
  );

  const applyDraggedPolePosition = useCallback(
    (mx: number, my: number) => {
      const geom = geometryRef.current;
      const ctxInfo = dragContextRef.current;
      if (!geom || !ctxInfo) return;

      const { sOriginX, sOriginY, sScale, coordRange } = geom;
      const rawReal = (mx - sOriginX) / sScale;
      const rawImag = (sOriginY - my) / sScale;

      const minReal = -coordRange * 1.15;
      const maxReal = coordRange * 0.42;
      const maxImag = coordRange * 0.85;

      let real = Math.max(minReal, Math.min(maxReal, rawReal));
      let imag = Math.max(-maxImag, Math.min(maxImag, rawImag));

      // Gentle snap to imaginary axis (Undamped ζ = 0)
      if (Math.abs(real) < 0.09) {
        real = 0;
      }

      const round2 = (v: number) => Math.round(v * 100) / 100;
      const idx = ctxInfo.idx;

      // 1st-Order: Single real pole p1 on σ axis
      if (params.order === 1) {
        const clampedReal = Math.abs(real) < 0.05 ? -0.05 : real;
        onChangeParams({
          ...params,
          parameterMode: 'poles',
          pole1: round2(clampedReal),
          tau: clampedReal < -0.05 ? round2(-1 / clampedReal) : params.tau,
        });
        return;
      }

      // 3rd-Order Extra Pole (index 2)
      if (params.order === 3 && idx === 2) {
        const clampedReal = Math.abs(real) < 0.05 ? -0.05 : real;
        onChangeParams({
          ...params,
          parameterMode: 'poles',
          pole1: round2(clampedReal),
          tau: clampedReal < -0.05 ? round2(-1 / clampedReal) : params.tau,
        });
        return;
      }

      // 2nd-Order pair (poles 0 and 1, also core pair for 3rd-order)
      const imagSnapThreshold = 0.2;
      if (Math.abs(imag) >= imagSnapThreshold) {
        // Complex-conjugate pair σ ± jωd
        const wd = Math.abs(imag);
        const a1 = -2 * real;
        const a0 = real * real + wd * wd;
        const wn = Math.sqrt(Math.max(0.01, a0));
        const zeta = a1 / (2 * wn);

        onChangeParams({
          ...params,
          parameterMode: 'poles',
          polyA1: round2(a1),
          polyA0: round2(a0),
          wn: round2(Math.max(0.2, wn)),
          zeta: round2(Math.max(0, zeta)),
        });
      } else {
        // Snapped onto real axis: either two split real poles or double real pole
        if (ctxInfo.wasRealSplit) {
          const pA = real;
          const pB = ctxInfo.anchorRealPole;
          const a1 = -(pA + pB);
          const a0 = pA * pB;
          const wn = a0 > 0 ? Math.sqrt(a0) : params.wn;
          const zeta = wn > 0 ? a1 / (2 * wn) : params.zeta;

          onChangeParams({
            ...params,
            parameterMode: 'poles',
            polyA1: round2(a1),
            polyA0: round2(a0),
            wn: round2(Math.max(0.2, wn)),
            zeta: round2(Math.max(0, zeta)),
          });
        } else {
          // Critically damped double pole at (real, 0)
          const p = Math.abs(real) < 0.05 ? -0.1 : real;
          const a1 = -2 * p;
          const a0 = p * p;
          onChangeParams({
            ...params,
            parameterMode: 'poles',
            polyA1: round2(a1),
            polyA0: round2(a0),
            wn: round2(Math.max(0.2, Math.abs(p))),
            zeta: p <= 0 ? 1.0 : 0,
          });
        }
      }
    },
    [onChangeParams, params]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { mx, my } = getCanvasPoint(e);
    const hit = hitTestPole(mx, my);
    if (hit === null) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const currentPoles = computeLtiPoles(params);
    const otherIdx = hit === 0 ? 1 : 0;
    const isRealPair =
      params.order >= 2 &&
      hit < 2 &&
      Math.abs(currentPoles[0]?.imag ?? 0) < 0.05 &&
      Math.abs(currentPoles[1]?.imag ?? 0) < 0.05;

    lockedRangeRef.current = geometryRef.current?.coordRange ?? 6;
    dragContextRef.current = {
      idx: hit,
      anchorRealPole: currentPoles[otherIdx]?.real ?? -2,
      wasRealSplit: isRealPair && Math.abs((currentPoles[0]?.real ?? 0) - (currentPoles[1]?.real ?? 0)) > 0.12,
    };
    setDraggingIdx(hit);
    setHoveredIdx(hit);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { mx, my } = getCanvasPoint(e);
    if (draggingIdx !== null) {
      applyDraggedPolePosition(mx, my);
      return;
    }
    const hit = hitTestPole(mx, my);
    if (hit !== hoveredIdx) {
      setHoveredIdx(hit);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIdx !== null) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
    lockedRangeRef.current = null;
    dragContextRef.current = null;
    setDraggingIdx(null);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(320, rect.width);
    const height = Math.max(240, rect.height);

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Canvas Background
    ctx.fillStyle = isDark ? '#0F1115' : '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    const sPad = 24;
    const sTop = 48;
    const sBottom = 20;
    const sWidth = Math.max(220, width - sPad * 2);
    const sHeight = Math.max(180, height - sTop - sBottom);

    const computedRange = Math.max(
      6,
      ...metrics.poles.map((p) =>
        Math.ceil(Math.max(Math.abs(p.real) * 1.25, Math.abs(p.imag) * 1.35))
      )
    );
    const coordRange = lockedRangeRef.current ?? computedRange;

    const sOriginX = sPad + sWidth * 0.68;
    const sOriginY = sTop + sHeight / 2;
    const sScale = Math.min(
      (sOriginX - sPad) / coordRange,
      (sPad + sWidth - sOriginX) / (coordRange * 0.45),
      (sHeight / 2) / (coordRange * 0.85)
    );

    geometryRef.current = {
      sPad,
      sTop,
      sWidth,
      sHeight,
      sOriginX,
      sOriginY,
      sScale,
      coordRange,
    };

    // Soft LHP & RHP shading
    ctx.fillStyle = isDark ? 'rgba(0, 122, 255, 0.06)' : 'rgba(0, 122, 255, 0.035)';
    ctx.fillRect(sPad, sTop, sOriginX - sPad, sHeight);

    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(29, 29, 31, 0.035)';
    ctx.fillRect(sOriginX, sTop, sPad + sWidth - sOriginX, sHeight);

    // Light orthogonal gridlines
    const tickStep = sScale < 16 ? 2 : 1;
    ctx.strokeStyle = isDark ? '#1E222D' : '#E2E8F0';
    ctx.lineWidth = 1;

    const minSig = -Math.floor((sOriginX - sPad) / sScale);
    const maxSig = Math.floor((sPad + sWidth - sOriginX) / sScale);
    for (let sig = minSig; sig <= maxSig; sig += tickStep) {
      if (sig === 0) continue;
      const gx = sOriginX + sig * sScale;
      ctx.beginPath();
      ctx.moveTo(gx, sTop);
      ctx.lineTo(gx, sTop + sHeight);
      ctx.stroke();
    }

    const maxOmg = Math.floor((sHeight / 2) / sScale);
    for (let omg = -maxOmg; omg <= maxOmg; omg += tickStep) {
      if (omg === 0) continue;
      const gy = sOriginY - omg * sScale;
      ctx.beginPath();
      ctx.moveTo(sPad, gy);
      ctx.lineTo(sPad + sWidth, gy);
      ctx.stroke();
    }

    // Real axis (σ) & Imaginary axis (jω)
    ctx.strokeStyle = isDark ? '#475569' : '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sPad, sOriginY);
    ctx.lineTo(sPad + sWidth, sOriginY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sOriginX, sTop);
    ctx.lineTo(sOriginX, sTop + sHeight);
    ctx.stroke();

    // Axis ticks & labels
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.textAlign = 'center';
    const labelStep = sScale < 16 ? 4 : sScale < 30 ? 2 : 1;
    for (let sig = minSig; sig <= maxSig; sig += labelStep) {
      if (sig === 0) continue;
      const gx = sOriginX + sig * sScale;
      if (gx > sPad + 12 && gx < sPad + sWidth - 12) {
        ctx.beginPath();
        ctx.moveTo(gx, sOriginY - 3);
        ctx.lineTo(gx, sOriginY + 3);
        ctx.stroke();
        ctx.fillText(`${sig}`, gx, sOriginY + 14);
      }
    }

    ctx.textAlign = 'left';
    for (let omg = -maxOmg; omg <= maxOmg; omg += labelStep) {
      if (omg === 0) continue;
      const gy = sOriginY - omg * sScale;
      if (gy > sTop + 12 && gy < sTop + sHeight - 10) {
        ctx.beginPath();
        ctx.moveTo(sOriginX - 3, gy);
        ctx.lineTo(sOriginX + 3, gy);
        ctx.stroke();
        ctx.fillText(`${omg > 0 ? '+' : ''}j${omg}`, sOriginX + 6, gy + 3);
      }
    }

    // Lecture-5 Geometry: ωn circle, damping angle θ ray, -σ & ±jωd guides
    const complexUpper = metrics.poles.find((p) => p.imag > 0.05);
    if (complexUpper) {
      const cpx = sOriginX + complexUpper.real * sScale;
      const cpy = sOriginY - complexUpper.imag * sScale;
      const cpyLower = sOriginY + complexUpper.imag * sScale;
      const radius = Math.hypot(cpx - sOriginX, cpy - sOriginY);

      ctx.save();
      ctx.beginPath();
      ctx.rect(sPad, sTop, sWidth, sHeight);
      ctx.clip();

      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isDark ? 'rgba(243, 244, 246, 0.22)' : 'rgba(29, 29, 31, 0.22)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sOriginX, sOriginY, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Projections to σ and ±jωd axes
      ctx.strokeStyle = isDark ? 'rgba(156, 163, 175, 0.45)' : 'rgba(110, 110, 115, 0.5)';
      ctx.beginPath();
      ctx.moveTo(cpx, sOriginY);
      ctx.lineTo(cpx, cpy);
      ctx.moveTo(cpx, cpy);
      ctx.lineTo(sOriginX, cpy);
      ctx.moveTo(cpx, sOriginY);
      ctx.lineTo(cpx, cpyLower);
      ctx.moveTo(cpx, cpyLower);
      ctx.lineTo(sOriginX, cpyLower);
      ctx.stroke();

      // Radial ωn vector from origin to upper pole
      ctx.setLineDash([]);
      ctx.strokeStyle = isDark ? '#F3F4F6' : '#1D1D1F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sOriginX, sOriginY);
      ctx.lineTo(cpx, cpy);
      ctx.stroke();
      ctx.restore();

      // Arc for damping angle θ near origin
      if (metrics.dampingAngleDeg !== null && complexUpper.real < 0) {
        ctx.save();
        ctx.strokeStyle = '#007AFF';
        ctx.lineWidth = 1.4;
        const arcR = Math.min(28, radius * 0.35);
        const angle = Math.atan2(sOriginY - cpy, sOriginX - cpx);
        ctx.beginPath();
        ctx.arc(sOriginX, sOriginY, arcR, Math.PI, Math.PI + angle, false);
        ctx.stroke();
        ctx.font = '10px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#007AFF';
        ctx.textAlign = 'right';
        ctx.fillText(`θ=${metrics.dampingAngleDeg.toFixed(0)}°`, sOriginX - arcR - 5, sOriginY - 5);
        ctx.restore();
      }
    }

    // Plot Interactive Poles ('×') with grab handles
    metrics.poles.forEach((pole, idx) => {
      const px = Math.max(sPad + 10, Math.min(sPad + sWidth - 10, sOriginX + pole.real * sScale));
      const py = Math.max(sTop + 10, Math.min(sTop + sHeight - 10, sOriginY - pole.imag * sScale));
      const isActive = draggingIdx === idx || hoveredIdx === idx;
      const isPoleStable = pole.real < -1e-4;

      ctx.save();

      // Subtle interactive grab halo around pole
      ctx.fillStyle = isActive
        ? 'rgba(0, 122, 255, 0.16)'
        : 'rgba(0, 122, 255, 0.06)';
      ctx.beginPath();
      ctx.arc(px, py, isActive ? 15 : 11, 0, Math.PI * 2);
      ctx.fill();

      if (isActive) {
        ctx.strokeStyle = '#007AFF';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.strokeStyle = isPoleStable
        ? idx === 2
          ? isDark
            ? '#9CA3AF'
            : '#6E6E73'
          : '#007AFF'
        : isDark
        ? '#F3F4F6'
        : '#1D1D1F';
      ctx.lineWidth = isActive ? 3 : 2.6;
      const sz = isActive ? 7.5 : 6.5;
      ctx.beginPath();
      ctx.moveTo(px - sz, py - sz);
      ctx.lineTo(px + sz, py + sz);
      ctx.moveTo(px + sz, py - sz);
      ctx.lineTo(px - sz, py + sz);
      ctx.stroke();

      ctx.font = '600 10.5px "IBM Plex Mono", monospace';
      if (pole.imag >= 0) {
        const text =
          Math.abs(pole.imag) > 0.05
            ? `${pole.real.toFixed(2)}±j${pole.imag.toFixed(2)}`
            : `s${idx + 1}=${pole.real.toFixed(2)}`;
        const placeLeft = px < sOriginX + 4 && px > sPad + 115;
        const labelX = placeLeft
          ? px - 14
          : Math.min(sPad + sWidth - 110, px + 14);
        const labelY = Math.max(sTop + 18, py - 9);
        const textW = ctx.measureText(text).width;
        const bgX = placeLeft ? labelX - textW - 4 : labelX - 4;
        ctx.fillStyle = isDark ? 'rgba(15, 17, 21, 0.92)' : 'rgba(255, 255, 255, 0.9)';
        ctx.fillRect(bgX, labelY - 10, textW + 8, 13);
        ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
        ctx.textAlign = placeLeft ? 'right' : 'left';
        ctx.fillText(text, labelX, labelY);
      }
      ctx.restore();
    });

    // Header & Interactive Hint
    ctx.font = 'bold 12px Inter, system-ui, sans-serif';
    ctx.fillStyle = isDark ? '#F3F4F6' : '#1D1D1F';
    ctx.textAlign = 'left';
    ctx.fillText('s-Plane Pole Map (Interactive)', sPad, 22);

    const { effectiveWn, effectiveZeta } = resolveLtiCoefficients(params);
    const hintText =
      params.order === 1
        ? `Drag pole × along σ  ·  p₁ = ${metrics.poles[0]?.real.toFixed(2) ?? '-'}  ·  T = ${metrics.effectiveTau.toFixed(2)}s`
        : `Drag poles × freely  ·  ζ = ${effectiveZeta.toFixed(2)}  ·  ωₙ = ${effectiveWn.toFixed(1)} rad/s`;

    ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.textAlign = 'right';
    ctx.fillText(hintText, sPad + sWidth - (onExpand ? 32 : 0), 22);

    // Region & Axis Labels
    ctx.font = '600 9.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#007AFF';
    ctx.textAlign = 'left';
    ctx.fillText('LHP (Stable)', sPad + 8, sTop + 15);

    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.textAlign = 'right';
    ctx.fillText('RHP (Unstable)', sPad + sWidth - 8, sTop + 15);

    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.fillText('σ (Real)', sPad + sWidth - 6, sOriginY - 7);
    ctx.textAlign = 'right';
    ctx.fillText('jω (Imag)', sOriginX - 8, sTop + 14);

    ctx.restore();
  }, [params, metrics, hoveredIdx, draggingIdx, onExpand, resizeTick, isDark]);

  return (
    <div
      className={`relative w-full ${
        fullHeight ? 'h-full min-h-[420px]' : 'h-[390px]'
      } rounded-2xl bg-[#F5F5F7] dark:bg-[#18181D] border border-[#E5E5EA] dark:border-[#26262C] p-2.5 sm:p-3 overflow-hidden shadow-xs flex flex-col transition-colors`}
    >
      <div className="relative w-full flex-1 min-h-0 bg-white dark:bg-[#0F1115] rounded-xl overflow-hidden border border-[#E5E5EA]/80 dark:border-[#26262C] transition-colors">
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            title="Expand s-Plane Pole Map to full page"
            aria-label="Expand s-Plane Pole Map to full page"
            className="absolute top-2 right-2 z-10 w-7 h-7 rounded-lg bg-white/95 dark:bg-[#18181D]/95 hover:bg-[#007AFF] dark:hover:bg-[#007AFF] text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-white border border-[#E2E8F0] dark:border-[#2E3039] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            if (draggingIdx === null) setHoveredIdx(null);
          }}
          className={`w-full h-full block bg-white dark:bg-[#0F1115] touch-none ${
            draggingIdx !== null
              ? 'cursor-grabbing'
              : hoveredIdx !== null
              ? 'cursor-grab'
              : 'cursor-default'
          }`}
        />
      </div>
    </div>
  );
};

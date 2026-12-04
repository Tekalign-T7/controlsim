import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  buildUpdatedRootsForDrag,
  ComplexRoot,
  DragPartnerInfo,
  findDragPartnerIndex,
} from '../../simulations/routh';

interface RouthSPlaneCanvasProps {
  poles: ComplexRoot[];
  openLoopZeros?: ComplexRoot[];
  stabilityStatus: 'Stable' | 'Marginally Stable' | 'Unstable';
  onDragPoles?: (nextPoles: ComplexRoot[]) => void;
  onDragZeros?: (nextZeros: ComplexRoot[]) => void;
  onExpand?: () => void;
  fullHeight?: boolean;
}

interface SPlaneGeom {
  originX: number;
  originY: number;
  scale: number;
  coordRange: number;
}

type MarkerRef = { kind: 'pole' | 'zero'; index: number };

interface DragSession {
  kind: 'pole' | 'zero';
  primaryIdx: number;
  partnerInfo: DragPartnerInfo;
  snapshotRoots: ComplexRoot[];
}

function formatPoleCoord(p: ComplexRoot): string {
  const reZero = Math.abs(p.real) < 1e-3;
  const imZero = Math.abs(p.imag) < 1e-3;
  const fmt = (v: number) => Number(v.toFixed(3)).toString();

  if (reZero && imZero) return '0';
  if (reZero) return `${p.imag >= 0 ? 'j' : '-j'}${fmt(Math.abs(p.imag))}`;
  if (imZero) return fmt(p.real);
  return `${fmt(p.real)}${p.imag >= 0 ? '+j' : '-j'}${fmt(Math.abs(p.imag))}`;
}

export const RouthSPlaneCanvas: React.FC<RouthSPlaneCanvasProps> = ({
  poles,
  openLoopZeros = [],
  onDragPoles,
  onDragZeros,
  onExpand,
  fullHeight = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const geomRef = useRef<SPlaneGeom | null>(null);
  const lockedRangeRef = useRef<number | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);

  const [resizeTick, setResizeTick] = useState(0);
  const [showZetaGrid, setShowZetaGrid] = useState(true);
  const [zoomFactor, setZoomFactor] = useState(1);
  const [hoveredMarker, setHoveredMarker] = useState<MarkerRef | null>(null);
  const [draggingMarker, setDraggingMarker] = useState<MarkerRef | null>(null);
  const { isDark } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setResizeTick((t) => t + 1));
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

  const hitTestMarker = useCallback(
    (mx: number, my: number): MarkerRef | null => {
      const geom = geomRef.current;
      if (!geom) return null;
      const { originX, originY, scale } = geom;

      let best: MarkerRef | null = null;
      let bestDist = 20;

      if (onDragPoles) {
        poles.forEach((p, index) => {
          const sx = originX + p.real * scale;
          const sy = originY - p.imag * scale;
          const d = Math.hypot(mx - sx, my - sy);
          if (d <= bestDist) {
            bestDist = d;
            best = { kind: 'pole', index };
          }
        });
      }

      if (onDragZeros) {
        openLoopZeros.forEach((z, index) => {
          const sx = originX + z.real * scale;
          const sy = originY - z.imag * scale;
          const d = Math.hypot(mx - sx, my - sy);
          if (d <= bestDist) {
            bestDist = d;
            best = { kind: 'zero', index };
          }
        });
      }

      return best;
    },
    [poles, openLoopZeros, onDragPoles, onDragZeros]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { mx, my } = getCanvasPoint(e);
    const hit = hitTestMarker(mx, my);
    if (!hit) return;

    const list = hit.kind === 'pole' ? poles : openLoopZeros;
    if (!list[hit.index]) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    lockedRangeRef.current = geomRef.current?.coordRange ?? null;
    dragSessionRef.current = {
      kind: hit.kind,
      primaryIdx: hit.index,
      partnerInfo: findDragPartnerIndex(list, hit.index),
      snapshotRoots: list.map((r) => ({ ...r })),
    };
    setDraggingMarker(hit);
    setHoveredMarker(hit);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { mx, my } = getCanvasPoint(e);
    const session = dragSessionRef.current;
    const geom = geomRef.current;

    if (session && geom) {
      const rawReal = Math.max(
        -geom.coordRange * 1.12,
        Math.min(geom.coordRange * 0.88, (mx - geom.originX) / geom.scale)
      );
      const rawImag = Math.max(
        -geom.coordRange * 0.92,
        Math.min(geom.coordRange * 0.92, (geom.originY - my) / geom.scale)
      );

      const updated = buildUpdatedRootsForDrag(
        session.snapshotRoots,
        session.primaryIdx,
        session.partnerInfo,
        rawReal,
        rawImag
      );

      if (session.kind === 'pole') {
        onDragPoles?.(updated);
      } else {
        onDragZeros?.(updated);
      }
      return;
    }

    const hit = hitTestMarker(mx, my);
    if (
      hit?.kind !== hoveredMarker?.kind ||
      hit?.index !== hoveredMarker?.index
    ) {
      setHoveredMarker(hit);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragSessionRef.current) {
      dragSessionRef.current = null;
      lockedRangeRef.current = null;
      setDraggingMarker(null);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, rect.width);
    const height = Math.max(260, rect.height);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear canvas background
    ctx.fillStyle = isDark ? '#0F1115' : '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Compute coordinate bounds based on poles & zeros (locked during active drag)
    const allPts = [...poles, ...openLoopZeros];
    let maxCoord = 3.5;
    for (const p of allPts) {
      maxCoord = Math.max(maxCoord, Math.abs(p.real) * 1.4, Math.abs(p.imag) * 1.4);
    }
    const baseRange = Math.min(24, Math.ceil(maxCoord * 2) / 2);
    const coordRange = lockedRangeRef.current ?? Math.max(1, baseRange / zoomFactor);

    const padL = 40;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const minRe = -coordRange * 1.15;
    const maxRe = coordRange * 0.9;
    const spanRe = maxRe - minRe;
    const maxIm = coordRange * 0.95;
    const spanIm = 2 * maxIm;

    const scale = Math.min(plotW / spanRe, plotH / spanIm);
    const originX = padL + (-minRe / spanRe) * plotW;
    const originY = padT + plotH / 2;

    geomRef.current = { originX, originY, scale, coordRange };

    const toX = (re: number) => originX + re * scale;
    const toY = (im: number) => originY - im * scale;

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    // Subtle LHP and RHP shading (strictly theme colors)
    ctx.fillStyle = isDark ? 'rgba(0, 122, 255, 0.06)' : 'rgba(0, 122, 255, 0.035)';
    ctx.fillRect(padL, padT, Math.max(0, originX - padL), plotH);

    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.025)' : 'rgba(29, 29, 31, 0.03)';
    ctx.fillRect(originX, padT, Math.max(0, padL + plotW - originX), plotH);

    // Cartesian Grid
    const rawStep = coordRange / 4;
    const step = rawStep <= 0.5 ? 0.5 : rawStep <= 1 ? 1 : rawStep <= 2 ? 2 : Math.ceil(rawStep);
    ctx.strokeStyle = isDark ? '#1E222D' : '#F1F5F9';
    ctx.lineWidth = 1;

    for (let x = -Math.ceil(coordRange * 2); x <= Math.ceil(coordRange * 2); x += step) {
      const sx = toX(x);
      if (sx >= padL && sx <= padL + plotW) {
        ctx.beginPath();
        ctx.moveTo(sx, padT);
        ctx.lineTo(sx, padT + plotH);
        ctx.stroke();
      }
    }
    for (let y = -Math.ceil(coordRange * 2); y <= Math.ceil(coordRange * 2); y += step) {
      const sy = toY(y);
      if (sy >= padT && sy <= padT + plotH) {
        ctx.beginPath();
        ctx.moveTo(padL, sy);
        ctx.lineTo(padL + plotW, sy);
        ctx.stroke();
      }
    }

    // Damping Ratio (ζ) Radial Rays & Constant ωn Concentric Circles
    if (showZetaGrid) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(110, 110, 115, 0.22)';
      ctx.lineWidth = 1;

      const maxRadius = coordRange * 2.2;
      const zetas = [0.2, 0.4, 0.6, 0.8];
      for (const z of zetas) {
        const angle = Math.acos(z);
        const dx = -Math.cos(angle) * maxRadius;
        const dy = Math.sin(angle) * maxRadius;
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.lineTo(toX(dx), toY(dy));
        ctx.moveTo(originX, originY);
        ctx.lineTo(toX(dx), toY(-dy));
        ctx.stroke();
      }

      for (let r = step; r <= coordRange * 1.6; r += step) {
        ctx.beginPath();
        ctx.arc(originX, originY, r * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Real & Imaginary Axes
    ctx.strokeStyle = isDark ? '#475569' : '#64748B';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padL, originY);
    ctx.lineTo(padL + plotW, originY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(originX, padT);
    ctx.lineTo(originX, padT + plotH);
    ctx.stroke();

    // Open-loop / Optional Zeros (○)
    openLoopZeros.forEach((z, idx) => {
      const sx = toX(z.real);
      const sy = toY(z.imag);
      const isActive =
        (draggingMarker?.kind === 'zero' && draggingMarker.index === idx) ||
        (hoveredMarker?.kind === 'zero' && hoveredMarker.index === idx);

      if (isActive) {
        ctx.fillStyle = isDark ? 'rgba(0, 122, 255, 0.22)' : 'rgba(0, 122, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(sx, sy, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = isActive ? '#007AFF' : isDark ? '#9CA3AF' : '#6E6E73';
      ctx.lineWidth = isActive ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`z:${formatPoleCoord(z)}`, sx + 10, sy + 12);
    });

    // Closed-loop Poles (× with dashed ring + coordinate label)
    poles.forEach((p, idx) => {
      const sx = toX(p.real);
      const sy = toY(p.imag);
      const isRhp = p.real > 1e-4;
      const isJw = Math.abs(p.real) <= 1e-4;
      const isActive =
        (draggingMarker?.kind === 'pole' && draggingMarker.index === idx) ||
        (hoveredMarker?.kind === 'pole' && hoveredMarker.index === idx);

      const poleColor = isRhp
        ? isDark
          ? '#F5F5F7'
          : '#1D1D1F'
        : isJw
        ? isDark
          ? '#9CA3AF'
          : '#6E6E73'
        : '#007AFF';

      if (isActive) {
        ctx.fillStyle = isDark ? 'rgba(0, 122, 255, 0.2)' : 'rgba(0, 122, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(sx, sy, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dashed circle ring around pole
      ctx.save();
      ctx.setLineDash([2.5, 2]);
      ctx.strokeStyle = poleColor;
      ctx.lineWidth = isActive ? 1.8 : 1.4;
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Bold X marker
      ctx.strokeStyle = poleColor;
      ctx.lineWidth = isActive ? 2.8 : 2.4;
      const r = 5;
      ctx.beginPath();
      ctx.moveTo(sx - r, sy - r);
      ctx.lineTo(sx + r, sy + r);
      ctx.moveTo(sx - r, sy + r);
      ctx.lineTo(sx + r, sy - r);
      ctx.stroke();

      const yOffset = idx % 2 === 0 ? -11 : 14;
      ctx.fillStyle = isDark ? '#E5E7EB' : '#1D1D1F';
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(formatPoleCoord(p), sx + 12, sy + yOffset * 0.35);
    });

    ctx.restore();

    // LHP / RHP Region labels
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#007AFF';
    ctx.fillText('LHP (σ < 0)', padL + 8, padT + 14);

    ctx.textAlign = 'right';
    ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
    ctx.fillText('RHP (σ > 0)', padL + plotW - 8, padT + 14);

    // Axis ticks (X & Y)
    ctx.fillStyle = isDark ? '#71717A' : '#86868B';
    ctx.font = '9px "IBM Plex Mono", monospace';

    ctx.textAlign = 'center';
    for (let x = -Math.ceil(coordRange * 2); x <= Math.ceil(coordRange * 2); x += step) {
      if (Math.abs(x) < 1e-6) continue;
      const sx = toX(x);
      if (sx > padL + 12 && sx < padL + plotW - 12) {
        const lbl = Number.isInteger(x) ? `${x}` : x.toFixed(1);
        ctx.fillText(lbl, sx, padT + plotH + 14);
      }
    }

    ctx.textAlign = 'right';
    for (let y = -Math.ceil(coordRange * 2); y <= Math.ceil(coordRange * 2); y += step) {
      if (Math.abs(y) < 1e-6) continue;
      const sy = toY(y);
      if (sy > padT + 10 && sy < padT + plotH - 8) {
        const lbl = Number.isInteger(y) ? `${y}j` : `${y.toFixed(1)}j`;
        ctx.fillText(lbl, padL - 5, sy + 3);
      }
    }

    // Y-axis vertical label
    ctx.save();
    ctx.translate(12, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillText('Imaginary Axis jω (rad/s)', 0, 0);
    ctx.restore();
  }, [poles, openLoopZeros, showZetaGrid, zoomFactor, hoveredMarker, draggingMarker, resizeTick, isDark]);

  return (
    <div
      className={`relative w-full ${
        fullHeight ? 'h-full min-h-[380px]' : 'h-[410px]'
      } rounded-2xl bg-white dark:bg-[#121216] border border-[#E5E5EA] dark:border-[#26262C] p-3.5 sm:p-4 overflow-hidden flex flex-col gap-2.5 transition-colors`}
    >
      {/* Header & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            Complex s-Plane (Poles &amp; Zeros)
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowZetaGrid((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
              showZetaGrid
                ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] border-[#1D1D1F] dark:border-white'
                : 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#6E6E73] dark:text-[#9CA3AF] border-[#E5E5EA] dark:border-[#26262C]'
            }`}
          >
            ζ Grid
          </button>
          <button
            type="button"
            onClick={() => setZoomFactor((z) => Math.min(4, +(z * 1.25).toFixed(2)))}
            title="Zoom in"
            aria-label="Zoom in s-plane"
            className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#18181D] hover:bg-[#007AFF] hover:text-white text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomFactor((z) => Math.max(0.35, +(z / 1.25).toFixed(2)))}
            title="Zoom out"
            aria-label="Zoom out s-plane"
            className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#18181D] hover:bg-[#007AFF] hover:text-white text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomFactor(1)}
            title="Reset zoom"
            aria-label="Reset s-plane zoom"
            className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#18181D] hover:bg-[#007AFF] hover:text-white text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title="Expand planes vertically"
              aria-label="Expand planes vertically"
              className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#18181D] hover:bg-[#007AFF] hover:text-white text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Canvas Container */}
      <div className="relative w-full flex-1 min-h-0 bg-white dark:bg-[#0F1115] rounded-xl overflow-hidden border border-[#E5E5EA] dark:border-[#26262C] transition-colors">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            if (!dragSessionRef.current) setHoveredMarker(null);
          }}
          style={{
            cursor: draggingMarker ? 'grabbing' : hoveredMarker ? 'grab' : 'default',
          }}
          className="w-full h-full block touch-none bg-white dark:bg-[#0F1115]"
        />
      </div>
    </div>
  );
};

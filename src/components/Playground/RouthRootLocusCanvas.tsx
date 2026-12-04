import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  buildUpdatedRootsForDrag,
  ComplexRoot,
  DragPartnerInfo,
  findDragPartnerIndex,
  RootLocusDiagramData,
} from '../../simulations/routh';

interface RouthRootLocusCanvasProps {
  locusData: RootLocusDiagramData;
  activePoles: ComplexRoot[];
  onDragOpenLoopPoles?: (nextPoles: ComplexRoot[]) => void;
  onDragOpenLoopZeros?: (nextZeros: ComplexRoot[]) => void;
  onDragClosedLoopPoles?: (nextPoles: ComplexRoot[]) => void;
  onExpand?: () => void;
  fullHeight?: boolean;
}

interface LocusGeom {
  originX: number;
  originY: number;
  scale: number;
  coordRange: number;
}

type LocusMarkerRef = { kind: 'ol-pole' | 'ol-zero' | 'cl-pole'; index: number };

interface LocusDragSession {
  kind: 'ol-pole' | 'ol-zero' | 'cl-pole';
  primaryIdx: number;
  partnerInfo: DragPartnerInfo;
  snapshotRoots: ComplexRoot[];
}

export const RouthRootLocusCanvas: React.FC<RouthRootLocusCanvasProps> = ({
  locusData,
  activePoles,
  onDragOpenLoopPoles,
  onDragOpenLoopZeros,
  onDragClosedLoopPoles,
  onExpand,
  fullHeight = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const geomRef = useRef<LocusGeom | null>(null);
  const lockedRangeRef = useRef<number | null>(null);
  const dragSessionRef = useRef<LocusDragSession | null>(null);

  const [resizeTick, setResizeTick] = useState(0);
  const [showAsymptotes, setShowAsymptotes] = useState(true);
  const [zoomFactor, setZoomFactor] = useState(1);
  const [hoveredMarker, setHoveredMarker] = useState<LocusMarkerRef | null>(null);
  const [draggingMarker, setDraggingMarker] = useState<LocusMarkerRef | null>(null);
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
    (mx: number, my: number): LocusMarkerRef | null => {
      const geom = geomRef.current;
      if (!geom) return null;
      const { originX, originY, scale } = geom;

      let best: LocusMarkerRef | null = null;
      let bestDist = 20;

      if (onDragClosedLoopPoles) {
        activePoles.forEach((p, index) => {
          const sx = originX + p.real * scale;
          const sy = originY - p.imag * scale;
          const d = Math.hypot(mx - sx, my - sy);
          if (d <= bestDist) {
            bestDist = d;
            best = { kind: 'cl-pole', index };
          }
        });
      }

      if (onDragOpenLoopPoles) {
        locusData.openLoopPoles.forEach((p, index) => {
          const sx = originX + p.real * scale;
          const sy = originY - p.imag * scale;
          const d = Math.hypot(mx - sx, my - sy);
          if (d <= bestDist) {
            bestDist = d;
            best = { kind: 'ol-pole', index };
          }
        });
      }

      if (onDragOpenLoopZeros) {
        locusData.openLoopZeros.forEach((z, index) => {
          const sx = originX + z.real * scale;
          const sy = originY - z.imag * scale;
          const d = Math.hypot(mx - sx, my - sy);
          if (d <= bestDist) {
            bestDist = d;
            best = { kind: 'ol-zero', index };
          }
        });
      }

      return best;
    },
    [
      activePoles,
      locusData.openLoopPoles,
      locusData.openLoopZeros,
      onDragClosedLoopPoles,
      onDragOpenLoopPoles,
      onDragOpenLoopZeros,
    ]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { mx, my } = getCanvasPoint(e);
    const hit = hitTestMarker(mx, my);
    if (!hit) return;

    const list =
      hit.kind === 'ol-pole'
        ? locusData.openLoopPoles
        : hit.kind === 'ol-zero'
        ? locusData.openLoopZeros
        : activePoles;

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
        Math.min(geom.coordRange * 0.92, (mx - geom.originX) / geom.scale)
      );
      const rawImag = Math.max(
        -geom.coordRange * 0.95,
        Math.min(geom.coordRange * 0.95, (geom.originY - my) / geom.scale)
      );

      const updated = buildUpdatedRootsForDrag(
        session.snapshotRoots,
        session.primaryIdx,
        session.partnerInfo,
        rawReal,
        rawImag
      );

      if (session.kind === 'ol-pole') {
        onDragOpenLoopPoles?.(updated);
      } else if (session.kind === 'ol-zero') {
        onDragOpenLoopZeros?.(updated);
      } else {
        onDragClosedLoopPoles?.(updated);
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

    // Clear canvas
    ctx.fillStyle = isDark ? '#0F1115' : '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    const finiteCrossings = locusData.jwCrossings.filter(
      (c) => Math.abs(c.imag) < 30
    );
    const allPts = [
      ...activePoles,
      ...locusData.openLoopPoles,
      ...locusData.openLoopZeros,
      ...finiteCrossings,
    ];
    let maxCoord = 4;
    for (const p of allPts) {
      if (Number.isFinite(p.real) && Number.isFinite(p.imag)) {
        maxCoord = Math.max(maxCoord, Math.abs(p.real) * 1.25, Math.abs(p.imag) * 1.25);
      }
    }
    const baseRange = Math.min(28, Math.ceil(maxCoord * 2) / 2);
    const coordRange = lockedRangeRef.current ?? Math.max(1, baseRange / zoomFactor);

    const padL = 40;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const minRe = -coordRange * 1.15;
    const maxRe = coordRange * 0.95;
    const spanRe = maxRe - minRe;
    const maxIm = coordRange;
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

    // Subtle LHP and RHP shading (theme-only colors)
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

    // Asymptotes (dashed theme slate lines from centroid σa)
    if (showAsymptotes && locusData.excessPoles > 0) {
      const cx = toX(locusData.asymptoteCentroid);
      const cy = toY(0);
      const rayLen = coordRange * 4;

      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = isDark ? '#64748B' : '#94A3B8';
      ctx.lineWidth = 1.2;

      for (const theta of locusData.asymptoteAnglesRad) {
        const endRe = locusData.asymptoteCentroid + rayLen * Math.cos(theta);
        const endIm = rayLen * Math.sin(theta);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(toX(endRe), toY(endIm));
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = isDark ? '#9CA3AF' : '#6E6E73';
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      const sigStr = Number(locusData.asymptoteCentroid.toFixed(2)).toString();
      ctx.fillText(`σa=${sigStr}`, cx, cy + 14);
    }

    // Connected Root Locus Branches (theme shades)
    const branchColors = isDark
      ? ['#007AFF', '#60A5FA', '#9CA3AF', '#F5F5F7', '#3B82F6']
      : ['#007AFF', '#1D1D1F', '#6E6E73', '#0051B3', '#475569'];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    locusData.branches.forEach((branch, bIdx) => {
      if (branch.length < 2) return;
      ctx.strokeStyle = branchColors[bIdx % branchColors.length];
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      branch.forEach((pt, pIdx) => {
        const sx = toX(pt.real);
        const sy = toY(pt.imag);
        if (pIdx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
    });
    ctx.restore();

    // Imaginary-Axis (jω) Crossing Markers
    locusData.jwCrossings.forEach((cross) => {
      const sx = toX(0);
      const sy = toY(cross.imag);
      if (sy < padT || sy > padT + plotH) return;

      ctx.fillStyle = isDark ? '#0F1115' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#007AFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.stroke();

      if (Math.abs(cross.imag) > 0.025) {
        ctx.fillStyle = '#007AFF';
        ctx.font = '600 9.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        const lbl = `${cross.imag >= 0 ? 'j' : '-j'}${Math.abs(cross.imag).toFixed(2)}`;
        ctx.fillText(lbl, sx + 7, sy + 3);
      }
    });

    // Open-loop Zeros (○)
    locusData.openLoopZeros.forEach((z, idx) => {
      const sx = toX(z.real);
      const sy = toY(z.imag);
      const isActive =
        (draggingMarker?.kind === 'ol-zero' && draggingMarker.index === idx) ||
        (hoveredMarker?.kind === 'ol-zero' && hoveredMarker.index === idx);

      if (isActive) {
        ctx.fillStyle = isDark ? 'rgba(0, 122, 255, 0.22)' : 'rgba(0, 122, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = isActive ? '#007AFF' : isDark ? '#9CA3AF' : '#6E6E73';
      ctx.lineWidth = isActive ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Open-loop Poles (×)
    locusData.openLoopPoles.forEach((p, idx) => {
      const sx = toX(p.real);
      const sy = toY(p.imag);
      const isActive =
        (draggingMarker?.kind === 'ol-pole' && draggingMarker.index === idx) ||
        (hoveredMarker?.kind === 'ol-pole' && hoveredMarker.index === idx);

      if (isActive) {
        ctx.fillStyle = isDark ? 'rgba(0, 122, 255, 0.22)' : 'rgba(0, 122, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = isActive ? '#007AFF' : isDark ? '#9CA3AF' : '#6E6E73';
      ctx.lineWidth = isActive ? 2.4 : 1.8;
      const r = 4.8;
      ctx.beginPath();
      ctx.moveTo(sx - r, sy - r);
      ctx.lineTo(sx + r, sy + r);
      ctx.moveTo(sx - r, sy + r);
      ctx.lineTo(sx + r, sy - r);
      ctx.stroke();
    });

    // Active Closed-Loop Poles at current gain/a0 (bold diamond markers)
    activePoles.forEach((p, idx) => {
      const sx = toX(p.real);
      const sy = toY(p.imag);
      const isRhp = p.real > 1e-4;
      const isJw = Math.abs(p.real) <= 1e-4;
      const isActive =
        (draggingMarker?.kind === 'cl-pole' && draggingMarker.index === idx) ||
        (hoveredMarker?.kind === 'cl-pole' && hoveredMarker.index === idx);

      const markerFill = isRhp
        ? isDark
          ? '#F5F5F7'
          : '#1D1D1F'
        : isJw
        ? isDark
          ? '#9CA3AF'
          : '#6E6E73'
        : '#007AFF';

      if (isActive) {
        ctx.fillStyle = isDark ? 'rgba(0, 122, 255, 0.24)' : 'rgba(0, 122, 255, 0.16)';
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fill();
      }

      const d = isActive ? 6.5 : 5.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy - d);
      ctx.lineTo(sx + d, sy);
      ctx.lineTo(sx, sy + d);
      ctx.lineTo(sx - d, sy);
      ctx.closePath();
      ctx.fillStyle = markerFill;
      ctx.fill();
      ctx.strokeStyle = isDark ? '#0F1115' : '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });

    ctx.restore();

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
  }, [
    locusData,
    activePoles,
    showAsymptotes,
    zoomFactor,
    hoveredMarker,
    draggingMarker,
    resizeTick,
    isDark,
  ]);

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
            Interactive Root Locus (0 ≤ K → ∞)
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAsymptotes((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
              showAsymptotes
                ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#111318] border-[#1D1D1F] dark:border-white'
                : 'bg-[#F5F5F7] dark:bg-[#18181D] text-[#6E6E73] dark:text-[#9CA3AF] border-[#E5E5EA] dark:border-[#26262C]'
            }`}
          >
            Asymptotes
          </button>
          <button
            type="button"
            onClick={() => setZoomFactor((z) => Math.min(4, +(z * 1.25).toFixed(2)))}
            title="Zoom in"
            aria-label="Zoom in root locus"
            className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#18181D] hover:bg-[#007AFF] hover:text-white text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomFactor((z) => Math.max(0.35, +(z / 1.25).toFixed(2)))}
            title="Zoom out"
            aria-label="Zoom out root locus"
            className="w-7 h-7 rounded-lg bg-[#F5F5F7] dark:bg-[#18181D] hover:bg-[#007AFF] hover:text-white text-[#1D1D1F] dark:text-[#F5F5F7] border border-[#E5E5EA] dark:border-[#26262C] hover:border-[#007AFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomFactor(1)}
            title="Reset zoom"
            aria-label="Reset root locus zoom"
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
